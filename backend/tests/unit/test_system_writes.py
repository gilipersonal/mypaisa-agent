"""MA-110: who writes as whom, on the in-memory fakes. The system writes as `system:migration`, `via: migration`, and
nothing else; a member never writes as migration or system; only the system adds a member (stamped with when it
joined, MA-388), sets the household's settings or writes a day's rates (MA-388); and the owner-or-admin check on a
member's write is as MA-27 left it. Each refusal is proved by what it refuses and by the store staying as it was: no
item, no audit row, no idempotency key, and, where the rule says "before anything is read", no read of the
household's members."""

from dataclasses import dataclass, field
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from typing import Any, cast, override

import pytest

from mypaisa_agent.core.errors import (
    ConflictError,
    DuplicateIdempotencyKeyError,
    ForbiddenError,
    InvalidInputError,
    NotAWriterError,
    SystemOnlyError,
)
from mypaisa_agent.domain.audit import AuditAction, AuditEntity, AuditVia
from mypaisa_agent.domain.household import HouseholdSettings
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.members import Member, Principal, Role
from mypaisa_agent.domain.rates import DayRates
from mypaisa_agent.domain.records import EventDraft, EventSource, RecordDraft
from mypaisa_agent.domain.system import SystemActor, Writer
from mypaisa_agent.services.records import RecordWriteService, request_hash
from tests.fakes import (
    CountingIds,
    FakeKinds,
    FakeMembers,
    FakeRates,
    FakeRecords,
    FakeSettings,
    FakeStore,
    FakeUnitOfWork,
    FixedClock,
    TickingClock,
)
from tests.household import (
    ARUN,
    FIXED_DEPOSIT,
    GUEST,
    HOUSEHOLD,
    KABIR,
    KINDS,
    MEERA,
    PID,
    PRIYA,
    SAVINGS,
    T0,
    as_principal,
    gbp,
    savings_draft,
)

pytestmark = pytest.mark.anyio

SYSTEM = SystemActor(portfolio_id=PID)
SETTINGS = HouseholdSettings(default_growth_pct=Decimal(6), property_cagr_pct=Decimal("7.05"))
NEWCOMER = Member(member_id="newcomer", role=Role.ADMIN, display_name="Newcomer")
RATES = DayRates(
    day=date(2026, 12, 1),
    per_pound={"GBP": Decimal(1), "INR": Decimal("110.18"), "USD": Decimal("1.2485"), "EUR": Decimal("1.17")},
    source="made-up rates for a test",
    prices_close=date(2026, 12, 1),
)
MEMBER_SOURCES = (EventSource.CHAT, EventSource.INLINE_EDIT, EventSource.IMPORT)


@dataclass
class ReadCountingMembers(FakeMembers):
    """The household's members, counting every read, so a test can prove a refusal came before any."""

    reads: list[str] = field(default_factory=list[str])

    @override
    async def get(self, portfolio_id: str, member_id: str) -> Member | None:
        self.reads.append(f"get {member_id}")
        return await super().get(portfolio_id, member_id)

    @override
    async def all(self, portfolio_id: str) -> list[Member]:
        self.reads.append("all")
        return await super().all(portfolio_id)


@dataclass
class World:
    store: FakeStore
    members: ReadCountingMembers
    clock: FixedClock
    writes: RecordWriteService

    def audit(self) -> list[tuple[str, AuditVia, AuditAction, AuditEntity, str]]:
        return [(a.actor, a.via, a.action, a.entity, a.entity_id) for a in self.store.of(PID).audit]

    def unchanged(self, *, records: int = 0) -> None:
        """Nothing written past what the test made first: no new record, member, settings, audit row or key."""
        household = self.store.of(PID)
        assert len(household.records) == records
        assert set(household.members) == {m.member_id for m in HOUSEHOLD}
        assert household.settings is None
        assert household.rates == {}
        assert len(household.audit) == records
        assert len(household.requests) == records


@pytest.fixture
def world() -> World:
    store = FakeStore()
    for member in HOUSEHOLD:
        store.add_member(PID, member)
    for spec in KINDS:
        store.of(PID).kinds[spec.kind, spec.version] = spec
    members = ReadCountingMembers(store)
    writes = RecordWriteService(
        kinds=FakeKinds(store),
        records=FakeRecords(store),
        members=members,
        uow=FakeUnitOfWork(store),
        clock=FixedClock(T0),  # 2026-12-02 in London
        ids=CountingIds(),
    )
    return World(store, members, FixedClock(T0), writes)


def opening_as(source: EventSource) -> RecordDraft:
    draft = savings_draft()
    return draft.model_copy(update={"opening": draft.opening.model_copy(update={"source": source})})


def valuation_as(source: EventSource) -> EventDraft:
    return EventDraft(
        type=EventType.VALUATION, effective_date=date(2026, 6, 1), payload={"value": gbp("2100.00")}, source=source
    )


async def test_the_system_defines_kinds_registers_and_appends_as_system_migration_via_migration(world: World) -> None:
    """MA-110 AC5: the seed writes through the one write service as the system, every write with its audit row."""
    world.store.of(PID).kinds.clear()
    for spec in KINDS:
        await world.writes.define_kind(SYSTEM, spec, f"seed:kind:{spec.kind}:{spec.version}")
    done = await world.writes.register(SYSTEM, opening_as(EventSource.MIGRATION), "seed:record:r1")
    rid = done.record.record_id
    valued = await world.writes.append_event(SYSTEM, rid, valuation_as(EventSource.MIGRATION), 1, "seed:event:r1:2")
    assert done.record.created_by == "system:migration"
    assert (done.event.actor, done.event.source) == ("system:migration", EventSource.MIGRATION)
    assert (valued.event.actor, valued.event.source) == ("system:migration", EventSource.MIGRATION)
    assert world.audit() == [
        ("system:migration", EventSource.MIGRATION, AuditAction.CREATE, AuditEntity.KIND, "savings:1"),
        ("system:migration", EventSource.MIGRATION, AuditAction.CREATE, AuditEntity.KIND, "fixed_deposit:1"),
        ("system:migration", EventSource.MIGRATION, AuditAction.CREATE, AuditEntity.RECORD, rid),
        ("system:migration", EventSource.MIGRATION, AuditAction.UPDATE, AuditEntity.RECORD, rid),
    ]
    assert not [r for r in world.members.reads if r.startswith("get ")], "the system is never looked up as a member"


async def test_a_members_kind_is_still_written_via_chat(world: World) -> None:
    world.store.of(PID).kinds.clear()
    await world.writes.define_kind(as_principal(ARUN), SAVINGS, "k1")
    assert world.store.of(PID).kinds["savings", 1] == SAVINGS
    assert world.audit() == [("arun", EventSource.CHAT, AuditAction.CREATE, AuditEntity.KIND, "savings:1")]


@pytest.mark.parametrize("source", [EventSource.MIGRATION, EventSource.SYSTEM])
@pytest.mark.parametrize("who", [ARUN, PRIYA])
async def test_a_member_cannot_write_as_migration_or_system(world: World, who: Member, source: EventSource) -> None:
    """MA-110 AC5: a member's write that says migration or system is refused, before anything is read or written."""
    with pytest.raises(SystemOnlyError, match="Only the system"):
        await world.writes.register(as_principal(who), opening_as(source), "k1")
    assert world.members.reads == []
    world.unchanged()
    done = await world.writes.register(as_principal(who), savings_draft(), "k2")
    with pytest.raises(SystemOnlyError):
        await world.writes.append_event(as_principal(who), done.record.record_id, valuation_as(source), 1, "k3")
    world.unchanged(records=1)


@pytest.mark.parametrize("source", MEMBER_SOURCES)
async def test_a_member_writes_as_any_source_of_their_own(world: World, source: EventSource) -> None:
    done = await world.writes.register(as_principal(ARUN), opening_as(source), "k1")
    await world.writes.append_event(as_principal(ARUN), done.record.record_id, valuation_as(source), 1, "k2")
    assert [a[:2] for a in world.audit()] == [("arun", source), ("arun", source)]


@pytest.mark.parametrize("source", [*MEMBER_SOURCES, EventSource.SYSTEM])
async def test_the_system_writes_only_as_migration(world: World, source: EventSource) -> None:
    with pytest.raises(InvalidInputError, match="The system writes as migration"):
        await world.writes.register(SYSTEM, opening_as(source), "k1")
    world.unchanged()
    done = await world.writes.register(SYSTEM, opening_as(EventSource.MIGRATION), "k2")
    with pytest.raises(InvalidInputError, match="The system writes as migration"):
        await world.writes.append_event(SYSTEM, done.record.record_id, valuation_as(source), 1, "k3")
    world.unchanged(records=1)


async def test_only_the_system_adds_a_member_and_its_audit_row_says_entity_member(world: World) -> None:
    """MA-110 AC5: only the system adds a member; a member's attempt, the owner's included, writes nothing."""
    for who in (ARUN, PRIYA):
        with pytest.raises(SystemOnlyError, match="join by invite"):
            await world.writes.add_member(cast("Any", as_principal(who)), NEWCOMER, "seed:member:newcomer")
    world.unchanged()
    assert world.members.reads == []
    joined = NEWCOMER.model_copy(update={"joined_at": T0})  # stamped by the write service (MA-388)
    assert await world.writes.add_member(SYSTEM, NEWCOMER, "seed:member:newcomer") == joined
    household = world.store.of(PID)
    assert household.members["newcomer"] == joined
    (row,) = household.audit
    assert (row.actor, row.via, row.action, row.entity, row.entity_id) == (
        "system:migration",
        EventSource.MIGRATION,
        AuditAction.CREATE,
        AuditEntity.MEMBER,
        "newcomer",
    )
    assert row.after == {
        "role": "admin",
        "share_detail": False,
        "display_name": "Newcomer",
        "joined_at": "2026-12-02T09:00:00+00:00",
    }
    change = household.requests["seed:member:newcomer"]
    assert change.request_hash == request_hash("add_member", NEWCOMER.model_dump_json())


async def test_a_member_with_no_display_name_is_added_without_one(world: World) -> None:
    await world.writes.add_member(SYSTEM, Member(member_id="quiet", role=Role.VIEWER), "seed:member:quiet")
    (row,) = world.store.of(PID).audit
    assert row.after == {"role": "viewer", "share_detail": False, "joined_at": T0.isoformat()}


async def test_ma388_a_member_given_with_when_they_joined_keeps_it(world: World) -> None:
    """MA-388 (S3): `joined_at` is the clock's now only when the member given has none."""
    earlier = datetime(2025, 4, 6, 8, 30, tzinfo=UTC)
    given = Member(member_id="early", role=Role.MEMBER, joined_at=earlier)
    assert await world.writes.add_member(SYSTEM, given, "seed:member:early") == given
    assert world.store.of(PID).members["early"].joined_at == earlier
    (row,) = world.store.of(PID).audit
    assert row.after is not None
    assert row.after["joined_at"] == "2025-04-06T08:30:00+00:00"


async def test_ma388_members_added_one_after_another_are_ordered_by_when_they_joined() -> None:
    """MA-388 (S3): on a clock that moves, each member is stamped apart, in the order the write service added them,
    whatever their ids' order."""
    store = FakeStore()
    writes = RecordWriteService(
        kinds=FakeKinds(store),
        records=FakeRecords(store),
        members=FakeMembers(store),
        uow=FakeUnitOfWork(store),
        clock=TickingClock(T0),
        ids=CountingIds(),
    )
    for member_id in ("zed", "amy", "max"):
        await writes.add_member(SYSTEM, Member(member_id=member_id, role=Role.MEMBER), f"seed:member:{member_id}")
    stamped = {m.member_id: m.joined_at for m in store.of(PID).members.values()}
    assert stamped == {
        "zed": T0,
        "amy": T0 + timedelta(milliseconds=1),
        "max": T0 + timedelta(milliseconds=2),
    }
    by_joining = sorted(store.of(PID).members.values(), key=lambda m: (m.joined_at, m.member_id))
    assert [m.member_id for m in by_joining] == ["zed", "amy", "max"]


async def test_ma388_only_the_system_writes_a_days_rates_once_with_an_audit_row(world: World) -> None:
    """MA-388: the rates are the system's to write (the seed's), once a day, with an audit row saying `entity: rates`,
    the day as its id and every rate as its exact decimal text."""
    for who in (ARUN, PRIYA):
        with pytest.raises(SystemOnlyError, match="Only the seed sets the household's rates"):
            await world.writes.set_rates(cast("Any", as_principal(who)), RATES, "seed:rates:2026-12-01")
    world.unchanged()
    assert world.members.reads == []
    assert await world.writes.set_rates(SYSTEM, RATES, "seed:rates:2026-12-01") == RATES
    assert await FakeRates(world.store).latest(PID) == RATES
    (row,) = world.store.of(PID).audit
    assert (row.actor, row.via, row.action, row.entity, row.entity_id) == (
        "system:migration",
        EventSource.MIGRATION,
        AuditAction.CREATE,
        AuditEntity.RATES,
        "2026-12-01",
    )
    assert row.after == {
        "day": "2026-12-01",
        "GBP": "1",
        "INR": "110.18",
        "USD": "1.2485",
        "EUR": "1.17",
        "source": "made-up rates for a test",
        "prices_close": "2026-12-01",
    }
    assert list(row.after or {}) == ["day", "GBP", "INR", "USD", "EUR", "source", "prices_close"]
    change = world.store.of(PID).requests["seed:rates:2026-12-01"]
    assert change.request_hash == request_hash("set_rates", RATES.model_dump_json())
    assert change.result == {"rates": "2026-12-01"}
    with pytest.raises(ConflictError):
        await world.writes.set_rates(SYSTEM, RATES, "seed:rates:again")
    with pytest.raises(DuplicateIdempotencyKeyError):
        await world.writes.set_rates(SYSTEM, RATES, "seed:rates:2026-12-01")
    assert len(world.store.of(PID).audit) == 1


async def test_ma388_rates_with_no_close_leave_it_out_of_the_row_and_the_newest_day_is_read(world: World) -> None:
    later = RATES.model_copy(update={"day": date(2026, 12, 2), "prices_close": None})
    await world.writes.set_rates(SYSTEM, later, "seed:rates:2026-12-02")
    await world.writes.set_rates(SYSTEM, RATES, "seed:rates:2026-12-01")
    first = world.store.of(PID).audit[0]
    assert first.after is not None
    assert "prices_close" not in first.after
    assert await FakeRates(world.store).latest(PID) == later
    assert await FakeRates(FakeStore()).latest(PID) is None


async def test_a_member_already_there_or_a_second_owner_is_refused(world: World) -> None:
    with pytest.raises(ConflictError, match="already in the household"):
        await world.writes.add_member(SYSTEM, MEERA, "seed:member:meera")
    with pytest.raises(ConflictError, match="already has its owner"):
        await world.writes.add_member(SYSTEM, Member(member_id="owner2", role=Role.OWNER), "seed:member:owner2")
    world.unchanged()


async def test_a_second_owner_is_refused(world: World) -> None:
    world.store.of(PID).members.clear()
    await world.writes.add_member(SYSTEM, ARUN, "seed:member:arun")
    with pytest.raises(ConflictError, match="already has its owner"):
        await world.writes.add_member(SYSTEM, Member(member_id="other", role=Role.OWNER), "seed:member:other")
    assert set(world.store.of(PID).members) == {"arun"}
    assert len(world.store.of(PID).audit) == 1


async def test_only_the_system_sets_the_households_settings_once(world: World) -> None:
    """MA-110 AC5: only the system sets the household's settings, and only once."""
    for who in (ARUN, PRIYA):
        with pytest.raises(SystemOnlyError, match="Only the seed"):
            await world.writes.set_household(cast("Any", as_principal(who)), SETTINGS, "seed:household")
    world.unchanged()
    assert await world.writes.set_household(SYSTEM, SETTINGS, "seed:household") == SETTINGS
    assert await FakeSettings(world.store).get(PID) == SETTINGS
    (row,) = world.store.of(PID).audit
    assert (row.actor, row.via, row.entity, row.entity_id) == (
        "system:migration",
        EventSource.MIGRATION,
        AuditEntity.HOUSEHOLD,
        PID,
    )
    assert row.after == {"default_growth_pct": Decimal(6), "property_cagr_pct": Decimal("7.05")}
    with pytest.raises(ConflictError):
        await world.writes.set_household(SYSTEM, SETTINGS, "seed:household:again")
    with pytest.raises(DuplicateIdempotencyKeyError):
        await world.writes.set_household(SYSTEM, SETTINGS, "seed:household")
    assert len(world.store.of(PID).audit) == 1


async def test_anything_but_a_member_or_the_system_is_refused_as_neither(world: World) -> None:
    stranger = cast("Writer", object())
    with pytest.raises(TypeError, match="member or by the system"):
        await world.writes.define_kind(stranger, FIXED_DEPOSIT, "k1")
    with pytest.raises(SystemOnlyError):
        await world.writes.add_member(cast("Any", None), NEWCOMER, "k2")


@pytest.mark.parametrize("who", [MEERA, KABIR, GUEST])
async def test_a_member_or_viewer_is_still_refused_every_write(world: World, who: Member) -> None:
    """MA-110 AC5: the owner-or-admin check is unchanged on all three of a member's writes."""
    world.store.of(PID).kinds.pop(("fixed_deposit", 1))
    with pytest.raises(NotAWriterError):
        await world.writes.define_kind(as_principal(who), FIXED_DEPOSIT, "k1")
    with pytest.raises(NotAWriterError):
        await world.writes.register(as_principal(who), savings_draft(who), "k2")
    rid = (await world.writes.register(as_principal(ARUN), opening_as(EventSource.CHAT), "k3")).record.record_id
    with pytest.raises(NotAWriterError):
        await world.writes.append_event(as_principal(who), rid, valuation_as(EventSource.CHAT), 1, "k4")
    assert len(world.store.of(PID).audit) == 1


async def test_a_stranger_is_still_not_a_member(world: World) -> None:
    with pytest.raises(ForbiddenError, match="not a member"):
        await world.writes.register(Principal(portfolio_id=PID, member_id="stranger"), savings_draft(), "k1")
    world.unchanged()
