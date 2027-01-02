"""MA-452: the system moves a record to a newer version of its kind, so a record written before the key details'
fields can hold them and be corrected in place. The move is a `kind_upgrade` event in the record's ledger, written as
`migration` with one audit row; it keeps the record's id, owners, figure, status, events and kept files, and moves
nothing in the fold. Refused for a member, for a version not newer than the record's, and for a version that drops or
retypes a field, stops taking an event, or that the record's attributes do not fit. On the in-memory fakes; the
household and its figures are made up."""

from dataclasses import dataclass
from datetime import date
from decimal import Decimal

import pytest

from mypaisa_agent.core.errors import (
    ConflictError,
    DoesNotFitKindError,
    DuplicateIdempotencyKeyError,
    OptimisticLockError,
    SystemOnlyError,
)
from mypaisa_agent.domain.audit import AuditAction, AuditEntity
from mypaisa_agent.domain.kinds import EventType, FieldSpec, FieldType, KindSpec, KindViolation
from mypaisa_agent.domain.records import EventDraft, EventSource, OpeningDraft, RecordDraft
from mypaisa_agent.domain.system import SystemActor
from mypaisa_agent.seed.catalogue import load_catalogue
from mypaisa_agent.services.records import RecordWriteService
from mypaisa_agent.wealth.valuation import check_kind, fold
from tests.fakes import CountingIds, FakeKinds, FakeMembers, FakeRecords, FakeStore, FakeUnitOfWork, FixedClock
from tests.household import ARUN, HOUSEHOLD, KINDS, PID, SAVINGS, T0, as_principal, gbp, savings_draft
from tests.unit.test_wealth_asset_sheet_files import link

pytestmark = pytest.mark.anyio

SYSTEM = SystemActor(portfolio_id=PID)
NUMBER = "556677001234"  # made up, never a household's
ACCOUNT = FieldSpec(name="account_number", type=FieldType.TEXT, editable=True)
SAVINGS_2 = SAVINGS.model_copy(update={"version": 2, "fields": (*SAVINGS.fields, ACCOUNT)})


def without(spec: KindSpec, name: str, version: int) -> KindSpec:
    return spec.model_copy(update={"version": version, "fields": tuple(f for f in spec.fields if f.name != name)})


def retyped(spec: KindSpec, name: str, to: FieldType, version: int) -> KindSpec:
    fields = tuple(f.model_copy(update={"type": to}) if f.name == name else f for f in spec.fields)
    return spec.model_copy(update={"version": version, "fields": fields})


@dataclass
class World:
    store: FakeStore
    writes: RecordWriteService

    def add(self, *specs: KindSpec) -> None:
        for spec in specs:
            self.store.of(PID).kinds[spec.kind, spec.version] = spec

    async def savings(self) -> str:
        draft = savings_draft().model_copy(update={"kind_version": 1})  # written before its kind's version 2
        done = await self.writes.register(as_principal(ARUN), draft, "r1")
        return done.record.record_id


@pytest.fixture
def world() -> World:
    store = FakeStore()
    for member in HOUSEHOLD:
        store.add_member(PID, member)
    w = World(
        store,
        RecordWriteService(
            kinds=FakeKinds(store),
            records=FakeRecords(store),
            members=FakeMembers(store),
            uow=FakeUnitOfWork(store),
            clock=FixedClock(T0),  # 2026-12-02 in London
            ids=CountingIds(),
        ),
    )
    w.add(*KINDS, SAVINGS_2)
    return w


def account_correction(source: EventSource = EventSource.INLINE_EDIT) -> EventDraft:
    return EventDraft(
        type=EventType.CORRECTION,
        effective_date=date(2026, 12, 1),
        payload={"field": "account_number", "value": NUMBER},
        source=source,
    )


async def test_ma452_the_system_moves_a_record_to_its_kinds_newer_version_keeping_everything_else(
    world: World,
) -> None:
    rid = await world.savings()
    household = world.store.of(PID)
    before, state_before = household.records[rid], household.states[rid]
    done = await world.writes.upgrade_kind(SYSTEM, rid, 2, 1, "upgrade:r1:2")
    record = household.records[rid]
    assert record == before.model_copy(update={"kind_version": 2, "version": 2})
    assert (done.event.type, done.event.seq, done.event.source, done.event.actor) == (
        EventType.KIND_UPGRADE,
        2,
        EventSource.MIGRATION,
        "system:migration",
    )
    assert done.event.effective_date == date(2026, 12, 2)  # the household's today
    assert done.event.payload == {"from_version": Decimal(1), "to_version": Decimal(2)}
    assert household.states[rid] == state_before.model_copy(update={"seq": 2})  # the fold moves nothing
    assert [e.type for e in household.events[rid]] == [EventType.OPENING, EventType.KIND_UPGRADE]
    assert fold(SAVINGS_2, household.events[rid]) == household.states[rid]  # rebuilt from the ledger, the same


async def test_ma452_the_upgrade_writes_one_audit_row_naming_the_version_before_and_after(world: World) -> None:
    rid = await world.savings()
    await world.writes.upgrade_kind(SYSTEM, rid, 2, 1, "upgrade:r1:2")
    audit = world.store.of(PID).audit
    assert len(audit) == 2  # the registration's, and the upgrade's
    row = audit[-1]
    assert (row.actor, row.via, row.action, row.entity, row.entity_id) == (
        "system:migration",
        EventSource.MIGRATION,
        AuditAction.UPDATE,
        AuditEntity.RECORD,
        rid,
    )
    assert row.before == {"kind": "savings", "kind_version": Decimal(1)}
    assert row.after == {
        "event": "kind_upgrade",
        "seq": Decimal(2),
        "effective_date": "2026-12-02",
        "from_version": Decimal(1),
        "to_version": Decimal(2),
        "kind": "savings",
        "kind_version": Decimal(2),
    }


async def test_ma452_after_the_upgrade_an_admin_corrects_the_account_number_in_place(world: World) -> None:
    rid = await world.savings()
    with pytest.raises(DoesNotFitKindError):  # version 1 has no account number to correct
        await world.writes.append_event(as_principal(ARUN), rid, account_correction(), 1, "c0")
    await world.writes.upgrade_kind(SYSTEM, rid, 2, 1, "upgrade:r1:2")
    done = await world.writes.append_event(as_principal(ARUN), rid, account_correction(), 2, "c1")
    assert done.state.attrs["account_number"] == NUMBER
    assert done.record.kind_version == 2
    assert done.record.attrs["account_number"] == NUMBER


async def test_ma452_a_member_is_refused_and_nothing_is_written(world: World) -> None:
    rid = await world.savings()
    household = world.store.of(PID)
    before = (household.records[rid], len(household.audit), len(household.requests))
    with pytest.raises(SystemOnlyError):
        await world.writes.upgrade_kind(as_principal(ARUN), rid, 2, 1, "upgrade:r1:2")  # pyright: ignore[reportArgumentType]
    assert (household.records[rid], len(household.audit), len(household.requests)) == before


@pytest.mark.parametrize("to_version", [1, 0])
async def test_ma452_a_version_not_newer_than_the_records_is_a_conflict(world: World, to_version: int) -> None:
    rid = await world.savings()
    with pytest.raises(ConflictError, match="already at version 1"):
        await world.writes.upgrade_kind(SYSTEM, rid, to_version, 1, "upgrade")
    await world.writes.upgrade_kind(SYSTEM, rid, 2, 1, "upgrade:r1:2")
    with pytest.raises(ConflictError, match="already at version 2"):
        await world.writes.upgrade_kind(SYSTEM, rid, 2, 2, "upgrade:again")
    assert len(world.store.of(PID).events[rid]) == 2


@pytest.mark.parametrize(
    ("newer", "says"),
    [
        (without(SAVINGS_2, "isa", 3), "drops or retypes isa"),
        (retyped(SAVINGS_2, "rate", FieldType.DECIMAL, 3), "drops or retypes rate"),
        (retyped(SAVINGS_2, "opened_on", FieldType.TEXT, 3), "drops or retypes opened_on"),
        (
            SAVINGS_2.model_copy(update={"version": 3, "events": tuple(e for e in SAVINGS_2.events if e != "fee")}),
            "no longer takes fee",
        ),
        (
            SAVINGS_2.model_copy(update={"version": 3, "valuation": "fixed_maturity"}),
            "same kind, side and valuation",
        ),
        (
            SAVINGS_2.model_copy(
                update={
                    "version": 3,
                    "fields": (*SAVINGS_2.fields, FieldSpec(name="branch", type=FieldType.TEXT, required=True)),
                }
            ),
            "needs branch",
        ),
    ],
)
async def test_ma452_a_version_that_drops_retypes_or_does_not_fit_is_refused(
    world: World, newer: KindSpec, says: str
) -> None:
    rid = await world.savings()
    world.add(newer)
    household = world.store.of(PID)
    before = (household.records[rid], len(household.audit), len(household.requests))
    with pytest.raises(DoesNotFitKindError, match=says):
        await world.writes.upgrade_kind(SYSTEM, rid, 3, 1, "upgrade:r1:3")
    assert (household.records[rid], len(household.audit), len(household.requests)) == before


async def test_ma452_a_version_the_household_does_not_hold_is_refused(world: World) -> None:
    rid = await world.savings()
    with pytest.raises(DoesNotFitKindError, match="no kind savings at version 7"):
        await world.writes.upgrade_kind(SYSTEM, rid, 7, 1, "upgrade:r1:7")


async def test_ma452_a_replayed_upgrade_is_refused_as_already_made_and_a_stale_one_as_moved(world: World) -> None:
    rid = await world.savings()
    await world.writes.upgrade_kind(SYSTEM, rid, 2, 1, "upgrade:r1:2")
    with pytest.raises(DuplicateIdempotencyKeyError):
        await world.writes.upgrade_kind(SYSTEM, rid, 2, 1, "upgrade:r1:2")
    world.add(SAVINGS_2.model_copy(update={"version": 3}))
    with pytest.raises(OptimisticLockError):
        await world.writes.upgrade_kind(SYSTEM, rid, 3, 1, "upgrade:r1:3")
    assert len(world.store.of(PID).events[rid]) == 2
    assert len(world.store.of(PID).audit) == 2


async def test_ma452_the_upgrade_leaves_the_records_kept_files_with_it(world: World) -> None:
    rid = await world.savings()
    kept = link(b"a statement", T0, record_id=rid)
    household = world.store.of(PID)
    household.links[rid, kept.document_id] = kept
    await world.writes.upgrade_kind(SYSTEM, rid, 2, 1, "upgrade:r1:2")
    assert household.links == {(rid, kept.document_id): kept}


async def test_ma452_no_one_appends_a_kind_upgrade_as_an_event_and_no_kind_lists_one(world: World) -> None:
    rid = await world.savings()
    draft = EventDraft(type=EventType.KIND_UPGRADE, effective_date=date(2026, 12, 1), source=EventSource.MIGRATION)
    with pytest.raises(DoesNotFitKindError):
        await world.writes.append_event(SYSTEM, rid, draft, 1, "e2")
    with pytest.raises(KindViolation, match="does not handle kind_upgrade"):
        check_kind(SAVINGS.model_copy(update={"events": (*SAVINGS.events, EventType.KIND_UPGRADE)}))
    assert world.store.of(PID).records[rid].version == 1


async def test_ma503_a_property_moves_to_the_version_that_says_what_it_is_and_only_then_can_be_told(
    world: World,
) -> None:
    """The catalogue's own two versions: one moved holds no word it was not told."""
    world.add(*(s for s in load_catalogue() if s.kind == "property" and s.version in {4, 5}))
    draft = RecordDraft(
        kind="property",
        kind_version=4,
        for_member="arun",
        country="GB",
        ccy="GBP",
        attrs={"name": "Made up cottage"},
        opening=OpeningDraft(effective_date=date(2026, 6, 1), value=gbp("200000")),
    )
    rid = (await world.writes.register(as_principal(ARUN), draft, "home")).record.record_id
    told = EventDraft(
        type=EventType.CORRECTION,
        effective_date=date(2026, 12, 1),
        payload={"field": "form", "value": "villa"},
        source=EventSource.INLINE_EDIT,
    )
    with pytest.raises(DoesNotFitKindError):
        await world.writes.append_event(as_principal(ARUN), rid, told, 1, "c0")
    before = world.store.of(PID).states[rid]
    await world.writes.upgrade_kind(SYSTEM, rid, 5, 1, "upgrade:home:5")
    assert world.store.of(PID).states[rid] == before.model_copy(update={"seq": 2})
    done = await world.writes.append_event(as_principal(ARUN), rid, told, 2, "c1")
    assert done.state.attrs["form"] == "villa"
