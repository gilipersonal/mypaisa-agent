"""MA-27, MA-33: the one write service and the reads under §4.5's rule, on the in-memory fakes."""

from dataclasses import dataclass
from datetime import date, timedelta
from decimal import Decimal

import pytest

from mypaisa_agent.core.errors import (
    AuditChainMismatchError,
    ConflictError,
    DoesNotFitKindError,
    DuplicateIdempotencyKeyError,
    ForbiddenError,
    InvalidInputError,
    NotAWriterError,
    NotFoundError,
    OptimisticLockError,
)
from mypaisa_agent.domain.audit import AuditAction, AuditEntity
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.records import EventDraft, EventSource, Owner, RecordDraft, RecordStatus
from mypaisa_agent.repositories.system import RandomIds, SystemClock
from mypaisa_agent.services.record_queries import RecordQueryService
from mypaisa_agent.services.records import RecordWriteService, RecordWritten, request_hash
from tests.fakes import (
    CountingIds,
    FakeEventQueries,
    FakeKinds,
    FakeMembers,
    FakeRecords,
    FakeStore,
    FakeUnitOfWork,
    FixedClock,
)
from tests.household import (
    ARUN,
    DAY0,
    FIXED_DEPOSIT,
    GUEST,
    HOUSEHOLD,
    KABIR,
    KINDS,
    MEERA,
    OTHER_PID,
    PID,
    PRIYA,
    SAVINGS,
    T0,
    as_principal,
    correction,
    deposit_draft,
    gbp,
    joint,
    money,
    savings_draft,
    txn,
    valuation,
)

pytestmark = pytest.mark.anyio


@dataclass
class World:
    store: FakeStore
    uow: FakeUnitOfWork
    clock: FixedClock
    writes: RecordWriteService
    reads: RecordQueryService
    events: FakeEventQueries


@pytest.fixture
def world() -> World:
    store = FakeStore()
    for member in HOUSEHOLD:
        store.add_member(PID, member)
    for spec in KINDS:
        store.of(PID).kinds[spec.kind, spec.version] = spec
    uow = FakeUnitOfWork(store)
    clock = FixedClock(T0)
    events = FakeEventQueries(store)
    writes = RecordWriteService(
        kinds=FakeKinds(store),
        records=FakeRecords(store),
        members=FakeMembers(store),
        uow=uow,
        clock=clock,
        ids=CountingIds(),
    )
    reads = RecordQueryService(
        kinds=FakeKinds(store), records=FakeRecords(store), members=FakeMembers(store), events=events
    )
    return World(store, uow, clock, writes, reads, events)


async def register(w: World, draft: RecordDraft, key: str, by: Member = ARUN) -> RecordWritten:
    w.clock.tick()
    return await w.writes.register(as_principal(by), draft, key)


# ---------- register ----------


async def test_a_record_registered_for_a_member_is_theirs_at_100_percent(world: World) -> None:
    done = await register(world, savings_draft(MEERA), "k1")
    assert done.record.owners == (Owner(member="meera", share_pct=Decimal(100)),)
    assert done.record.created_by == "arun"
    assert (done.record.version, done.event.seq, done.event.type) == (1, 1, EventType.OPENING)
    assert done.record.country == "GB"
    assert done.record.liquidity == SAVINGS.grouping.liquidity
    assert done.state.value == gbp("2050.00")
    household = world.store.of(PID)
    assert household.records[done.record.record_id] == done.record
    (audit,) = household.audit
    assert (audit.actor, audit.action, audit.entity, audit.entity_id) == (
        "arun",
        AuditAction.CREATE,
        AuditEntity.RECORD,
        done.record.record_id,
    )
    assert audit.after is not None
    assert audit.after["value"] == gbp("2050.00")
    change = household.requests["k1"]
    assert change.result == {"record_id": done.record.record_id, "version": Decimal(1)}
    assert change.request_hash == request_hash("register", savings_draft(MEERA).model_dump_json())


async def test_a_joint_record_keeps_both_owners_and_their_shares(world: World) -> None:
    done = await register(world, savings_draft(ARUN, owners=joint(ARUN, "60", MEERA, "40")), "k1")
    assert [(o.member, o.share_pct) for o in done.record.owners] == [("arun", Decimal(60)), ("meera", Decimal(40))]


async def test_a_deposit_takes_its_country_and_liquidity_from_its_kind(world: World) -> None:
    done = await register(world, deposit_draft(PRIYA), "k1")
    assert done.record.country == "IN"
    assert done.record.liquidity == FIXED_DEPOSIT.grouping.liquidity
    assert done.state.value == money("100000", "INR")
    assert done.record.attrs["term_months"] == Decimal(36)


@pytest.mark.parametrize("who", [MEERA, KABIR, GUEST])
async def test_only_an_owner_or_an_admin_writes(world: World, who: Member) -> None:
    with pytest.raises(NotAWriterError):
        await register(world, savings_draft(who), "k1", by=who)
    assert world.store.of(PID).records == {}


async def test_a_stranger_to_the_household_writes_nothing(world: World) -> None:
    with pytest.raises(ForbiddenError, match="not a member"):
        await world.writes.register(as_principal(ARUN, OTHER_PID), savings_draft(), "k1")
    assert world.store.of(OTHER_PID).records == {}


@pytest.mark.parametrize(
    ("draft", "error", "says"),
    [
        (savings_draft().model_copy(update={"kind": "crypto"}), DoesNotFitKindError, "no kind crypto"),
        (savings_draft().model_copy(update={"kind_version": 9}), DoesNotFitKindError, "at version 9"),
        (savings_draft().model_copy(update={"country": None}), DoesNotFitKindError, "names its country"),
        (deposit_draft().model_copy(update={"country": "GB"}), DoesNotFitKindError, "is in IN"),
        (savings_draft().model_copy(update={"parent_id": "nope"}), InvalidInputError, "parent"),
        (savings_draft().model_copy(update={"attrs": {"rate": Decimal(1)}}), DoesNotFitKindError, "institution"),
        (
            savings_draft().model_copy(update={"for_member": "stranger"}),
            InvalidInputError,
            "member of this household",
        ),
        (
            deposit_draft().model_copy(update={"attrs": {**deposit_draft().attrs, "principal": gbp("1")}}),
            DoesNotFitKindError,
            "held in INR",
        ),
    ],
)
async def test_a_draft_that_does_not_fit_is_refused_with_nothing_written(
    world: World, draft: RecordDraft, error: type[Exception], says: str
) -> None:
    with pytest.raises(error, match=says):
        await register(world, draft, "k1")
    assert world.store.of(PID).records == {}
    assert world.store.of(PID).audit == []


async def test_a_child_record_names_its_parent(world: World) -> None:
    isa = await register(world, savings_draft(), "k1")
    child = await register(world, savings_draft().model_copy(update={"parent_id": isa.record.record_id}), "k2")
    assert child.record.parent_id == isa.record.record_id


async def test_a_replayed_registration_is_refused(world: World) -> None:
    await register(world, savings_draft(), "k1")
    with pytest.raises(DuplicateIdempotencyKeyError):
        await register(world, savings_draft(), "k1")
    assert len(world.store.of(PID).records) == 1


# ---------- append an event, a correction in place included ----------


async def test_a_correction_appends_an_event_and_overwrites_nothing(world: World) -> None:
    done = await register(world, savings_draft(), "k1")
    rid = done.record.record_id
    world.clock.tick()
    fixed = await world.writes.append_event(as_principal(PRIYA), rid, correction("value", gbp("2005.00")), 1, "k2")
    assert (fixed.record.version, fixed.event.seq, fixed.event.source) == (2, 2, EventSource.INLINE_EDIT)
    assert fixed.state.value == gbp("2005.00")
    events = world.store.of(PID).events[rid]
    assert [e.payload["value"] for e in events] == [gbp("2050.00"), gbp("2005.00")]
    audit = world.store.of(PID).audit[-1]
    assert audit.action is AuditAction.UPDATE
    assert audit.before == {"field": "value", "value": gbp("2050.00")}
    assert audit.after == {"event": "correction", "field": "value", "value": gbp("2005.00")}


async def test_a_correction_of_a_field_moves_the_records_attributes(world: World) -> None:
    done = await register(world, savings_draft(), "k1")
    rid = done.record.record_id
    fixed = await world.writes.append_event(as_principal(ARUN), rid, correction("institution", "Chase"), 1, "k2")
    assert fixed.record.attrs["institution"] == "Chase"
    assert world.store.of(PID).records[rid].attrs["institution"] == "Chase"
    assert world.store.of(PID).audit[-1].before == {"field": "institution", "value": "Monzo"}


async def test_a_correction_of_a_field_with_no_value_yet_says_so_in_its_audit_row(world: World) -> None:
    draft = savings_draft().model_copy(update={"attrs": {"institution": "Monzo"}})
    rid = (await register(world, draft, "k1")).record.record_id
    await world.writes.append_event(as_principal(ARUN), rid, correction("rate", Decimal(4)), 1, "k2")
    assert world.store.of(PID).audit[-1].before == {"field": "rate"}


async def test_a_field_not_editable_in_place_is_refused(world: World) -> None:
    rid = (await register(world, savings_draft(), "k1")).record.record_id
    with pytest.raises(DoesNotFitKindError, match="not corrected in place"):
        await world.writes.append_event(as_principal(ARUN), rid, correction("opened_on", "2020-01-01"), 1, "k2")
    assert len(world.store.of(PID).events[rid]) == 1


async def test_transactions_and_figures_append_in_turn(world: World) -> None:
    rid = (await register(world, savings_draft(), "k1")).record.record_id
    paid = await world.writes.append_event(as_principal(ARUN), rid, txn(EventType.CONTRIBUTION, "200", DAY0), 1, "k2")
    assert paid.state.value == gbp("2050.00")
    done = await world.writes.append_event(as_principal(ARUN), rid, valuation("2300", DAY0), 2, "k3")
    assert done.state.value == gbp("2300.00")
    assert world.store.of(PID).audit[-1].before is None


async def test_a_stale_version_is_refused_with_nothing_written(world: World) -> None:
    rid = (await register(world, savings_draft(), "k1")).record.record_id
    await world.writes.append_event(as_principal(ARUN), rid, valuation("1", DAY0), 1, "k2")
    with pytest.raises(OptimisticLockError):
        await world.writes.append_event(as_principal(PRIYA), rid, valuation("2", DAY0), 1, "k3")
    assert len(world.store.of(PID).events[rid]) == 2
    assert "k3" not in world.store.of(PID).requests


async def test_a_replay_is_named_a_replay_not_a_stale_version(world: World) -> None:
    rid = (await register(world, savings_draft(), "k1")).record.record_id
    await world.writes.append_event(as_principal(ARUN), rid, valuation("1", DAY0), 1, "k2")
    with pytest.raises(DuplicateIdempotencyKeyError):
        await world.writes.append_event(as_principal(ARUN), rid, valuation("1", DAY0), 1, "k2")
    assert len(world.store.of(PID).events[rid]) == 2


async def test_appending_needs_a_writer_and_a_record(world: World) -> None:
    rid = (await register(world, savings_draft(MEERA), "k1")).record.record_id
    with pytest.raises(NotAWriterError):
        await world.writes.append_event(as_principal(MEERA), rid, valuation("1", DAY0), 1, "k2")
    with pytest.raises(NotFoundError):
        await world.writes.append_event(as_principal(ARUN), "nope", valuation("1", DAY0), 1, "k2")


async def test_a_record_that_lost_its_view_fails_loudly(world: World) -> None:
    rid = (await register(world, savings_draft(), "k1")).record.record_id
    del world.store.of(PID).states[rid]
    with pytest.raises(RuntimeError, match="lost its kind or its view"):
        await world.writes.append_event(as_principal(ARUN), rid, valuation("1", DAY0), 1, "k2")


async def test_a_moved_audit_chain_is_a_conflict_the_caller_may_retry(world: World) -> None:
    rid = (await register(world, savings_draft(), "k1")).record.record_id
    world.uow.fails = AuditChainMismatchError("Another change was recorded first; try again.")
    with pytest.raises(AuditChainMismatchError):
        await world.writes.append_event(as_principal(ARUN), rid, valuation("1", DAY0), 1, "k2")
    assert len(world.store.of(PID).events[rid]) == 1


async def test_an_event_the_kind_does_not_take_is_refused(world: World) -> None:
    rid = (await register(world, savings_draft(), "k1")).record.record_id
    maturity = EventDraft(type=EventType.MATURITY, effective_date=DAY0)
    with pytest.raises(DoesNotFitKindError, match="does not take maturity"):
        await world.writes.append_event(as_principal(ARUN), rid, maturity, 1, "k2")


# ---------- kinds are data: a new kind is a spec, and nothing else ----------


async def test_a_new_kind_is_added_as_data_and_takes_records_at_once(world: World) -> None:
    pension = SAVINGS.model_copy(update={"kind": "pension"})
    assert await world.writes.define_kind(as_principal(PRIYA), pension, "kind-1") == pension
    audit = world.store.of(PID).audit[-1]
    assert (audit.entity, audit.entity_id) == (AuditEntity.KIND, "pension:1")
    done = await register(world, savings_draft().model_copy(update={"kind": "pension"}), "k1")
    assert (done.record.kind, done.record.kind_version) == ("pension", 1)


async def test_a_kinds_next_version_is_the_next_number_and_records_take_the_newest(world: World) -> None:
    v2 = SAVINGS.model_copy(update={"version": 2, "events": (EventType.OPENING, EventType.VALUATION)})
    await world.writes.define_kind(as_principal(ARUN), v2, "kind-2")
    assert (await register(world, savings_draft(), "k1")).record.kind_version == 2
    older = await register(world, savings_draft().model_copy(update={"kind_version": 1}), "k2")
    assert older.record.kind_version == 1
    with pytest.raises(ConflictError, match="already at version 2"):
        await world.writes.define_kind(as_principal(ARUN), v2, "kind-3")
    with pytest.raises(DoesNotFitKindError, match="next version of savings is 3"):
        await world.writes.define_kind(as_principal(ARUN), v2.model_copy(update={"version": 5}), "kind-4")
    with pytest.raises(DoesNotFitKindError, match="is 1"):
        await world.writes.define_kind(as_principal(ARUN), v2.model_copy(update={"kind": "gold"}), "kind-5")


async def test_a_kind_the_library_cannot_value_is_refused_and_only_writers_add_kinds(world: World) -> None:
    bad = SAVINGS.model_copy(update={"kind": "odd", "events": (EventType.OPENING, EventType.MATURITY)})
    with pytest.raises(DoesNotFitKindError, match="does not handle"):
        await world.writes.define_kind(as_principal(ARUN), bad, "kind-1")
    with pytest.raises(NotAWriterError):
        await world.writes.define_kind(as_principal(MEERA), SAVINGS.model_copy(update={"kind": "x"}), "kind-2")


# ---------- reads under §4.5 ----------


@pytest.fixture
async def filled(world: World) -> dict[str, str]:
    """A record each for meera (unshared), kabir (shared) and a joint one of arun's and meera's, with history."""
    ids: dict[str, str] = {}
    for name, draft in [
        ("meera", savings_draft(MEERA)),
        ("kabir", savings_draft(KABIR)),
        ("joint", savings_draft(ARUN, owners=joint(ARUN, "50", MEERA, "50"))),
        ("arun", savings_draft(ARUN)),
    ]:
        rid = (await register(world, draft, f"reg-{name}")).record.record_id
        ids[name] = rid
        world.clock.tick()
        await world.writes.append_event(
            as_principal(ARUN), rid, txn(EventType.DIVIDEND, "5", date(2026, 11, 3)), 1, f"div-{name}"
        )
    return ids


async def test_an_admin_and_the_owner_read_every_record(world: World, filled: dict[str, str]) -> None:
    for who in (ARUN, PRIYA):
        assert {r.record_id for r in await world.reads.records(as_principal(who))} == set(filled.values())


async def test_a_member_reads_their_own_and_a_sharers_never_an_unshared_members(
    world: World, filled: dict[str, str]
) -> None:
    meera_sees = {r.record_id for r in await world.reads.records(as_principal(MEERA))}
    assert meera_sees == {filled["meera"], filled["kabir"], filled["joint"]}
    kabir_sees = {r.record_id for r in await world.reads.records(as_principal(KABIR))}
    assert kabir_sees == {filled["kabir"]}
    with pytest.raises(NotFoundError):
        await world.reads.record(as_principal(KABIR), filled["meera"])
    with pytest.raises(NotFoundError):
        await world.reads.state(as_principal(KABIR), filled["meera"])
    with pytest.raises(NotFoundError):
        await world.reads.valuation_history(as_principal(KABIR), filled["meera"])
    with pytest.raises(NotFoundError):
        await world.reads.record_transactions(as_principal(KABIR), filled["meera"])


async def test_a_viewer_reads_no_record_in_detail(world: World, filled: dict[str, str]) -> None:
    viewer = as_principal(GUEST)
    assert await world.reads.records(viewer) == []
    with pytest.raises(NotFoundError):
        await world.reads.record(viewer, filled["kabir"])
    nov = (date(2026, 11, 1), date(2026, 11, 30))
    assert (await world.reads.household_transactions(viewer, *nov)).events == ()
    assert (await world.reads.member_transactions(viewer, "kabir", *nov)).events == ()
    assert (await world.reads.transactions_of_type(viewer, EventType.DIVIDEND, *nov)).events == ()
    assert (await world.reads.changes_by(viewer, "arun")).events == ()
    assert world.events.asked == []


async def test_nobody_reads_another_household(world: World, filled: dict[str, str]) -> None:
    world.store.add_member(OTHER_PID, Member(member_id="zoe", role=Role.OWNER))
    zoe = as_principal(Member(member_id="zoe", role=Role.OWNER), OTHER_PID)
    assert await world.reads.records(zoe) == []
    with pytest.raises(NotFoundError):
        await world.reads.record(zoe, filled["arun"])
    assert (await world.reads.household_transactions(zoe, date(2026, 1, 1), date(2026, 12, 31))).events == ()
    with pytest.raises(ForbiddenError, match="not a member"):
        await world.reads.records(as_principal(ARUN, OTHER_PID))


async def test_the_households_transactions_are_filtered_to_what_the_asker_may_see(
    world: World, filled: dict[str, str]
) -> None:
    nov = (date(2026, 11, 1), date(2026, 11, 30))
    every = await world.reads.household_transactions(as_principal(PRIYA), *nov)
    assert {e.record_id for e in every.events} == set(filled.values())
    kabir = await world.reads.household_transactions(as_principal(KABIR), *nov)
    assert {e.record_id for e in kabir.events} == {filled["kabir"]}
    dividends = await world.reads.transactions_of_type(as_principal(MEERA), EventType.DIVIDEND, *nov)
    assert {e.record_id for e in dividends.events} == {filled["meera"], filled["kabir"], filled["joint"]}
    mine = await world.reads.my_transactions(as_principal(MEERA), *nov)
    assert {e.record_id for e in mine.events} == {filled["meera"], filled["joint"]}
    arun_as_meera_sees = await world.reads.member_transactions(as_principal(MEERA), "arun", *nov)
    assert {e.record_id for e in arun_as_meera_sees.events} == {filled["joint"]}
    changes = await world.reads.changes_by(as_principal(KABIR), "arun")
    assert {e.record_id for e in changes.events} == {filled["kabir"]}


async def test_a_record_the_asker_sees_answers_its_own_questions(world: World, filled: dict[str, str]) -> None:
    me = as_principal(MEERA)
    assert [e.type for e in (await world.reads.record_transactions(me, filled["joint"])).events] == [EventType.DIVIDEND]
    assert [e.seq for e in (await world.reads.valuation_history(me, filled["joint"])).events] == [1]
    assert (await world.reads.state(me, filled["joint"])) == (await world.reads.rebuilt_state(me, filled["joint"]))


async def test_a_question_with_a_bad_range_or_page_is_the_callers_fault(world: World) -> None:
    me = as_principal(ARUN)
    with pytest.raises(InvalidInputError, match="start comes before"):
        await world.reads.household_transactions(me, date(2026, 2, 1), date(2026, 1, 1))
    with pytest.raises(InvalidInputError, match="from 1 to 1000"):
        await world.reads.record_transactions(me, "r1", limit=0)
    with pytest.raises(InvalidInputError, match="not a transaction"):
        await world.reads.transactions_of_type(me, EventType.VALUATION, DAY0, DAY0)
    with pytest.raises(InvalidInputError, match="start comes before"):
        await world.reads.changes_by(me, "arun", since=T0, until=T0 - timedelta(days=1))


async def test_a_view_or_kind_lost_is_a_loud_failure_not_an_empty_answer(world: World, filled: dict[str, str]) -> None:
    del world.store.of(PID).states[filled["arun"]]
    with pytest.raises(RuntimeError, match="no view"):
        await world.reads.state(as_principal(ARUN), filled["arun"])
    del world.store.of(PID).kinds["savings", 1]
    with pytest.raises(RuntimeError, match="lost its kind"):
        await world.reads.rebuilt_state(as_principal(ARUN), filled["joint"])


async def test_a_closed_record_is_still_read_with_its_status(world: World, filled: dict[str, str]) -> None:
    closure = EventDraft(type=EventType.CLOSURE, effective_date=DAY0, payload={"status": "closed"})
    await world.writes.append_event(as_principal(ARUN), filled["arun"], closure, 2, "close")
    assert (await world.reads.state(as_principal(ARUN), filled["arun"])).status is RecordStatus.CLOSED


def test_the_system_clock_is_utc_and_ids_are_fresh() -> None:
    assert SystemClock().now().utcoffset() == timedelta(0)
    ids = RandomIds()
    assert ids.new_id() != ids.new_id()
