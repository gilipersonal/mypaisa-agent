"""MA-27, MA-33: the one write service and the reads under §4.5's rule, on the in-memory fakes."""

import itertools
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from decimal import Context, Decimal, Inexact, Rounded
from typing import override

import pytest
from pydantic import ValidationError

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
from mypaisa_agent.domain.kinds import EventType, KindSpec, storable
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.records import EventDraft, EventSource, Owner, RecordDraft, RecordStatus
from mypaisa_agent.registry.serde import attributes
from mypaisa_agent.registry.uow import GENESIS, chain_hash
from mypaisa_agent.repositories.records import DEFAULT_PAGE, EventPage
from mypaisa_agent.repositories.system import RandomIds, SystemClock
from mypaisa_agent.services import record_queries
from mypaisa_agent.services.record_queries import RecordQueryService
from mypaisa_agent.services.records import RecordWriteService, RecordWritten, owners_text, request_hash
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
    rate_change,
    savings_draft,
    txn,
    valuation,
)
from tests.paging import EVER, events_of, questions, token_words, walk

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
    assert audit.after == {
        "event": "correction",
        "seq": Decimal(2),
        "effective_date": "2026-12-02",
        "field": "value",
        "value": gbp("2005.00"),
    }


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


async def test_a_viewer_reads_a_sharers_records_and_transactions_and_nothing_else(
    world: World, filled: dict[str, str]
) -> None:
    """§4.5: a viewer reads "whatever members share; nothing else", not even a record of their own they do not share."""
    guests = (await register(world, savings_draft(GUEST), "reg-guest")).record.record_id
    world.clock.tick()
    await world.writes.append_event(as_principal(ARUN), guests, txn(EventType.DIVIDEND, "9", date(2026, 11, 4)), 1, "g")
    viewer = as_principal(GUEST)
    assert {r.record_id for r in await world.reads.records(viewer)} == {filled["kabir"]}
    assert (await world.reads.record(viewer, filled["kabir"])).record_id == filled["kabir"]
    assert [e.type for e in (await world.reads.record_transactions(viewer, filled["kabir"])).events] == [
        EventType.DIVIDEND
    ]
    for hidden in (filled["meera"], filled["joint"], filled["arun"], guests):
        with pytest.raises(NotFoundError):
            await world.reads.record(viewer, hidden)
        with pytest.raises(NotFoundError):
            await world.reads.record_transactions(viewer, hidden)
    nov = (date(2026, 11, 1), date(2026, 11, 30))
    assert {e.record_id for e in (await world.reads.household_transactions(viewer, *nov)).events} == {filled["kabir"]}
    assert {e.record_id for e in (await world.reads.member_transactions(viewer, "kabir", *nov)).events} == {
        filled["kabir"]
    }
    assert (await world.reads.member_transactions(viewer, "meera", *nov)).events == ()
    dividends = await world.reads.transactions_of_type(viewer, EventType.DIVIDEND, *nov)
    assert {e.record_id for e in dividends.events} == {filled["kabir"]}
    assert {e.record_id for e in (await world.reads.changes_by(viewer, "arun")).events} == {filled["kabir"]}


async def test_a_viewer_who_shares_reads_their_own_record(world: World) -> None:
    sharing = GUEST.model_copy(update={"share_detail": True})
    world.store.add_member(PID, sharing)
    rid = (await register(world, savings_draft(sharing), "reg-guest")).record.record_id
    assert (await world.reads.record(as_principal(sharing), rid)).record_id == rid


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


# ---------- dates: nothing in the future, nothing before the opening (MA-27 review) ----------


@pytest.mark.parametrize(
    ("now", "today"),
    [
        (datetime(2026, 12, 2, 9, 0, tzinfo=UTC), date(2026, 12, 2)),  # winter: London is UTC
        (datetime(2026, 7, 1, 23, 30, tzinfo=UTC), date(2026, 7, 2)),  # summer, after London's midnight, before UTC's
        (datetime(2026, 7, 1, 22, 30, tzinfo=UTC), date(2026, 7, 1)),  # summer, before London's midnight
    ],
)
async def test_nothing_is_dated_after_the_households_today_on_london_time(
    world: World, now: datetime, today: date
) -> None:
    world.clock.at = now
    tomorrow = today + timedelta(days=1)
    for day in (tomorrow, today + timedelta(days=365 * 36)):
        with pytest.raises(DoesNotFitKindError, match="never in the future"):
            await world.writes.register(as_principal(ARUN), savings_draft(opened=day), f"open-{day}")
    rid = (await world.writes.register(as_principal(ARUN), savings_draft(opened=today), "open")).record.record_id
    for day in (tomorrow, date(2062, 1, 1)):
        with pytest.raises(DoesNotFitKindError, match="never in the future"):
            await world.writes.append_event(as_principal(ARUN), rid, valuation("9", day), 1, f"v-{day}")
    done = await world.writes.append_event(as_principal(ARUN), rid, valuation("2100", today), 1, "v-today")
    assert (done.state.value, done.state.as_of) == (gbp("2100.00"), today)
    assert [e.seq for e in world.store.of(PID).events[rid]] == [1, 2]
    assert len(world.store.of(PID).audit) == 2


async def test_a_valuation_far_in_the_future_cannot_freeze_the_figure(world: World) -> None:
    """The fault the review found: a valuation dated 2062 won, and every later one was kept but never won."""
    rid = (await register(world, savings_draft(), "k1")).record.record_id
    with pytest.raises(DoesNotFitKindError):
        await world.writes.append_event(as_principal(ARUN), rid, valuation("1", date(2062, 1, 1)), 1, "k2")
    done = await world.writes.append_event(as_principal(ARUN), rid, valuation("2200", DAY0), 1, "k3")
    assert done.state.value == gbp("2200.00")


async def test_an_event_dated_before_its_records_opening_is_refused(world: World) -> None:
    rid = (await register(world, savings_draft(opened=date(2026, 6, 1)), "k1")).record.record_id
    for draft in (
        valuation("1", date(2026, 5, 31)),
        txn(EventType.FEE, "1", date(2025, 1, 1)),
        correction("value", gbp("1"), date(2026, 5, 31)),
    ):
        with pytest.raises(DoesNotFitKindError, match="on or after its record's opening"):
            await world.writes.append_event(as_principal(ARUN), rid, draft, 1, "k2")
    assert len(world.store.of(PID).events[rid]) == 1
    done = await world.writes.append_event(as_principal(ARUN), rid, valuation("1", date(2026, 6, 1)), 1, "k3")
    assert done.state.opened_on == date(2026, 6, 1)


async def test_a_correction_dated_before_the_figure_still_wins(world: World) -> None:
    rid = (await register(world, savings_draft(), "k1")).record.record_id
    await world.writes.append_event(as_principal(ARUN), rid, valuation("2300", date(2026, 12, 1)), 1, "k2")
    fixed = await world.writes.append_event(
        as_principal(ARUN), rid, correction("value", gbp("2290.00"), date(2026, 3, 1)), 2, "k3"
    )
    assert (fixed.state.value, fixed.state.as_of, fixed.state.figure_seq) == (gbp("2290.00"), date(2026, 12, 1), 3)


async def test_a_rate_changes_by_date_not_by_the_order_it_was_recorded(world: World) -> None:
    rid = (await register(world, savings_draft(), "k1")).record.record_id
    later = await world.writes.append_event(as_principal(ARUN), rid, rate_change("4.5", date(2026, 9, 1)), 1, "k2")
    assert later.record.attrs["rate"] == Decimal("4.5")
    back = await world.writes.append_event(as_principal(ARUN), rid, rate_change("3.0", date(2026, 3, 1)), 2, "k3")
    assert back.record.attrs["rate"] == Decimal("4.5")
    assert back.state.attrs_as_of["rate"] == date(2026, 9, 1)
    assert [e.payload.get("rate") for e in world.store.of(PID).events[rid]][1:] == [Decimal("4.5"), Decimal("3.0")]


# ---------- the audit rows hold what the change made (MA-27 review) ----------


async def test_a_registrations_audit_row_holds_everything_that_makes_the_record(world: World) -> None:
    parent = (await register(world, savings_draft(), "k0")).record.record_id
    draft = savings_draft(ARUN, owners=joint(ARUN, "60", MEERA, "40")).model_copy(
        update={"parent_id": parent, "instrument_id": "ins-1"}
    )
    await register(world, draft, "k1")
    after = world.store.of(PID).audit[-1].after
    assert after == {
        "kind": "savings",
        "kind_version": Decimal(1),
        "owners": '[["arun","60"],["meera","40"]]',
        "ccy": "GBP",
        "country": "GB",
        "liquidity": "liquid",
        "parent_id": parent,
        "instrument_id": "ins-1",
        "opening_date": "2026-01-01",
        "attr.institution": "Monzo",
        "attr.rate": Decimal("4.1"),
        "attr.opened_on": "2024-04-06",
        "value": gbp("2050.00"),
    }


def test_the_owners_read_one_way_only_whatever_their_ids_hold() -> None:
    tricky = (Owner(member="a:1,b", share_pct=Decimal(50)), Owner(member="c", share_pct=Decimal("50.0")))
    plain = (Owner(member="a", share_pct=Decimal(1)), Owner(member="b", share_pct=Decimal(99)))
    assert owners_text(tricky) == '[["a:1,b","50"],["c","50"]]'
    assert owners_text(tricky) != owners_text(plain)
    assert owners_text(tuple(reversed(tricky))) == owners_text(tricky)


async def test_a_different_owner_share_gives_a_different_audit_hash(world: World) -> None:
    for pct, key in (("60", "k1"), ("50", "k2")):
        world.clock.at = T0
        await world.writes.register(
            as_principal(ARUN), savings_draft(owners=joint(ARUN, pct, MEERA, f"{100 - int(pct)}")), key
        )
    first, second = world.store.of(PID).audit
    assert first.model_copy(update={"entity_id": "x"}) != second.model_copy(update={"entity_id": "x"})
    hashed = [
        chain_hash(GENESIS, {**attributes(a.model_copy(update={"entity_id": "x"})), "seq": 1}) for a in (first, second)
    ]
    assert hashed[0] != hashed[1]


async def test_an_appended_events_audit_row_holds_its_seq_date_and_type(world: World) -> None:
    rid = (await register(world, savings_draft(), "k1")).record.record_id
    await world.writes.append_event(as_principal(ARUN), rid, txn(EventType.BUY, "10", date(2026, 11, 3)), 1, "k2")
    assert world.store.of(PID).audit[-1].after == {
        "event": "buy",
        "seq": Decimal(2),
        "effective_date": "2026-11-03",
        "amount": gbp("10.00"),
    }


# ---------- a lost race, and numbers the table cannot store (MA-27 review) ----------


async def test_a_view_that_moved_between_the_reads_is_a_lost_race_not_a_crash(world: World) -> None:
    rid = (await register(world, savings_draft(), "k1")).record.record_id
    household = world.store.of(PID)
    household.states[rid] = household.states[rid].model_copy(update={"seq": 2})
    with pytest.raises(OptimisticLockError, match="changed since it was read"):
        await world.writes.append_event(as_principal(ARUN), rid, valuation("1", DAY0), 1, "k2")
    assert len(household.events[rid]) == 1
    assert "k2" not in household.requests


TOO_MANY_DIGITS = Decimal("1." + "1" * 38)  # 39 significant digits


@pytest.mark.parametrize(
    "attrs",
    [
        {"institution": "Monzo", "rate": TOO_MANY_DIGITS},
        {"institution": "Monzo", "rate": Decimal("1E-200")},
    ],
)
async def test_a_number_the_table_cannot_store_is_the_callers_fault_not_a_500(
    world: World, attrs: dict[str, object]
) -> None:
    with pytest.raises(DoesNotFitKindError, match="38 significant digits"):
        await register(world, savings_draft().model_copy(update={"attrs": attrs}), "k1")
    rid = (await register(world, savings_draft(), "k2")).record.record_id
    buy = EventDraft(type=EventType.BUY, effective_date=DAY0, payload={"amount": gbp("1"), "units": Decimal("1E+200")})
    with pytest.raises(DoesNotFitKindError, match="38 significant digits"):
        await world.writes.append_event(as_principal(ARUN), rid, buy, 1, "k3")
    assert len(world.store.of(PID).audit) == 1


# ---------- a member's page tokens tell nothing of what they may not see (MA-27 review) ----------


@pytest.fixture
async def interleaved(world: World) -> dict[str, str]:
    """Pots for meera (unshared), kabir (shared), a joint one of arun's and meera's, arun alone and the guest, each
    with dividends and fees whose dates interleave, recorded by arun and by priya in turn."""
    ids: dict[str, str] = {}
    owners = {
        "meera": savings_draft(MEERA),
        "kabir": savings_draft(KABIR),
        "joint": savings_draft(ARUN, owners=joint(ARUN, "50", MEERA, "50")),
        "arun": savings_draft(ARUN),
        "guest": savings_draft(GUEST),
    }
    for i, (name, draft) in enumerate(owners.items()):
        rid = (await register(world, draft, f"reg-{name}")).record.record_id
        ids[name] = rid
        for version, month in enumerate((2, 5, 8, 11), start=1):
            world.clock.tick()
            kind = EventType.DIVIDEND if version % 2 else EventType.FEE
            who = PRIYA if (i + version) % 2 else ARUN
            day = date(2026, month, 1 + i)
            await world.writes.append_event(as_principal(who), rid, txn(kind, "3", day), version, f"{name}-{version}")
    return ids


@pytest.mark.parametrize("asker", [MEERA, KABIR, GUEST], ids=lambda m: m.member_id)
async def test_a_members_pages_hold_exactly_what_they_see_and_tokens_tell_nothing_else(
    world: World, interleaved: dict[str, str], asker: Member
) -> None:
    seen = {r.record_id for r in await world.reads.records(as_principal(asker))}
    hidden = set(interleaved.values()) - seen
    assert seen
    assert hidden
    members = tuple(m.member_id for m in HOUSEHOLD)
    every = questions(world.reads, as_principal(PRIYA), members)
    mine = questions(world.reads, as_principal(asker), members)
    total_seen = 0
    for name, question in mine.items():
        pages = await walk(question)
        total_seen += len(events_of(pages))
        whole = events_of(await walk(every[name], limit=1000))
        assert events_of(pages) == [e for e in whole if e.record_id in seen], name
        for page in pages:
            assert page.events or page.cursor is None, name
            assert page.marks == (), name
            if page.cursor is not None:
                assert not token_words(page.cursor) & hidden, name
    assert total_seen > len(mine)  # the walk read something, so the comparison above is not vacuous


@pytest.mark.parametrize(("read_by", "limit"), [(1, 1), (2, 1), (2, 2), (3, 2), (3, 3)])
async def test_a_members_page_gathers_across_short_reads_and_resumes_where_it_stopped(
    world: World, interleaved: dict[str, str], monkeypatch: pytest.MonkeyPatch, read_by: int, limit: int
) -> None:
    """The reads beneath a member's page are short here, so a page is gathered across several and may end on the last
    event of one: the token is then that read's own cursor, still at an event the member may see."""
    whole = events_of(await walk(questions(world.reads, as_principal(PRIYA), ())["household_transactions"], 20))
    seen = {r.record_id for r in await world.reads.records(as_principal(MEERA))}
    hidden = set(interleaved.values()) - seen
    monkeypatch.setattr(record_queries, "MAX_PAGE", read_by)
    question = questions(world.reads, as_principal(MEERA), ())["household_transactions"]
    pages = await walk(question, limit=limit)
    assert events_of(pages) == [e for e in whole if e.record_id in seen]
    assert all(len(page.events) == limit for page in pages[:-1])
    for page in pages:
        assert page.events or page.cursor is None
        assert page.cursor is None or not token_words(page.cursor) & hidden


async def test_an_owners_pages_are_one_query_each_and_carry_no_marks(world: World, interleaved: dict[str, str]) -> None:
    world.events.asked.clear()
    pages = await walk(questions(world.reads, as_principal(ARUN), ())["household_transactions"], limit=7)
    assert len(world.events.asked) == len(pages)
    assert all(page.marks == () for page in pages)
    assert len(events_of(pages)) == 20
    assert set(interleaved.values()) == {e.record_id for e in events_of(pages)}


async def test_a_records_own_questions_hand_back_no_marks(world: World, interleaved: dict[str, str]) -> None:
    me = as_principal(KABIR)
    rid = interleaved["kabir"]
    pages = await walk(lambda n, at: world.reads.record_transactions(me, rid, limit=n, cursor=at))
    assert len(events_of(pages)) == 4
    assert all(page.marks == () for page in pages)
    figures = await world.reads.valuation_history(me, rid)
    assert (figures.marks, len(figures.events)) == ((), 1)


class UnmarkedQueries(FakeEventQueries):
    """A port that drops its marks: what the query service must refuse to page through."""

    @override
    async def household_transactions(
        self, portfolio_id: str, start: date, end: date, *, limit: int = DEFAULT_PAGE, cursor: str | None = None
    ) -> EventPage:
        page = await super().household_transactions(portfolio_id, start, end, limit=limit, cursor=cursor)
        return EventPage(page.events, page.cursor)


async def test_a_page_with_no_mark_for_an_event_is_a_loud_failure(world: World, interleaved: dict[str, str]) -> None:
    reads = RecordQueryService(
        kinds=FakeKinds(world.store),
        records=FakeRecords(world.store),
        members=FakeMembers(world.store),
        events=UnmarkedQueries(world.store),
    )
    with pytest.raises(RuntimeError, match="one mark for each"):
        await reads.household_transactions(as_principal(MEERA), *EVER, limit=1)
    assert len((await reads.household_transactions(as_principal(ARUN), *EVER, limit=3)).events) == 3
    assert interleaved


# ---------- numbers written exactly, numbers in the table's range, a view behind its record (MA-27 round 2) ----------

FINE_SPLIT = ("50." + "0" * 29 + "1", "49." + "9" * 30)  # 32 significant digits each, summing to exactly 100


async def test_a_32_digit_share_pair_is_written_and_hashed_apart_from_50_50(world: World) -> None:
    fine, even = joint(ARUN, FINE_SPLIT[0], MEERA, FINE_SPLIT[1]), joint(ARUN, "50", MEERA, "50")
    assert owners_text(fine) == f'[["arun","{FINE_SPLIT[0]}"],["meera","{FINE_SPLIT[1]}"]]'
    assert owners_text(fine) != owners_text(even) == '[["arun","50"],["meera","50"]]'
    for owners, key in ((fine, "k1"), (even, "k2")):
        world.clock.at = T0
        await world.writes.register(as_principal(ARUN), savings_draft(owners=owners), key)
    rows = [a.model_copy(update={"entity_id": "x"}) for a in world.store.of(PID).audit]
    assert rows[0].after is not None
    assert rows[0].after["owners"] == owners_text(fine)
    hashed = [chain_hash(GENESIS, {**attributes(a), "seq": 1}) for a in rows]
    assert hashed[0] != hashed[1]


LARGEST = Decimal("9." + "9" * 37 + "E+125")  # the table's largest magnitude
SMALLEST = Decimal("1E-130")  # and its smallest
TOO_LARGE, TOO_SMALL = Decimal("1E+126"), Decimal("1E-131")
TABLES_RANGE = "in the range the table stores"

FACTORS = KindSpec.model_validate(
    {
        **SAVINGS.model_dump(),
        "kind": "factors",
        "fields": (*SAVINGS.model_dump()["fields"], {"name": "factor", "type": "decimal"}),
    }
)


@pytest.fixture
def factors(world: World) -> World:
    world.store.of(PID).kinds[FACTORS.kind, FACTORS.version] = FACTORS
    return world


def factors_draft(factor: Decimal) -> RecordDraft:
    return savings_draft().model_copy(update={"kind": "factors", "attrs": {"institution": "Monzo", "factor": factor}})


@pytest.mark.parametrize("number", [LARGEST, SMALLEST])
async def test_a_field_value_at_the_tables_edges_is_kept(factors: World, number: Decimal) -> None:
    done = await register(factors, factors_draft(number), "k1")
    assert done.record.attrs["factor"] == number
    after = factors.store.of(PID).audit[-1].after
    assert after is not None
    assert after["attr.factor"] == number


@pytest.mark.parametrize("number", [TOO_LARGE, TOO_SMALL])
async def test_a_field_value_past_the_tables_edges_is_the_callers_fault(factors: World, number: Decimal) -> None:
    with pytest.raises(DoesNotFitKindError, match=TABLES_RANGE):
        await register(factors, factors_draft(number), "k1")
    assert factors.store.of(PID).audit == []


def buy_units(units: Decimal) -> EventDraft:
    return EventDraft(type=EventType.BUY, effective_date=DAY0, payload={"amount": gbp("1"), "units": units})


@pytest.mark.parametrize("units", [LARGEST, SMALLEST])
async def test_units_at_the_tables_edges_are_kept(world: World, units: Decimal) -> None:
    rid = (await register(world, savings_draft(), "k1")).record.record_id
    done = await world.writes.append_event(as_principal(ARUN), rid, buy_units(units), 1, "k2")
    assert done.event.payload["units"] == units


@pytest.mark.parametrize("units", [TOO_LARGE, TOO_SMALL])
async def test_units_past_the_tables_edges_are_the_callers_fault(world: World, units: Decimal) -> None:
    rid = (await register(world, savings_draft(), "k1")).record.record_id
    with pytest.raises(DoesNotFitKindError, match=TABLES_RANGE):
        await world.writes.append_event(as_principal(ARUN), rid, buy_units(units), 1, "k2")
    assert len(world.store.of(PID).events[rid]) == 1


async def test_a_rate_at_the_tables_smallest_is_kept_and_past_either_edge_is_the_callers_fault(world: World) -> None:
    rid = (await register(world, savings_draft(), "k1")).record.record_id
    world.clock.tick()
    done = await world.writes.append_event(as_principal(ARUN), rid, rate_change("1E-130", DAY0), 1, "k2")
    assert done.state.attrs["rate"] == SMALLEST
    for i, rate in enumerate((TOO_SMALL, TOO_LARGE)):
        with pytest.raises(DoesNotFitKindError, match=TABLES_RANGE):
            await world.writes.append_event(as_principal(ARUN), rid, rate_change(str(rate), DAY0), 2, f"r{i}")
    with pytest.raises(DoesNotFitKindError, match="a rate from 0 to 100"):  # the largest edge is no rate either
        await world.writes.append_event(as_principal(ARUN), rid, rate_change(str(LARGEST), DAY0), 2, "r2")
    assert len(world.store.of(PID).events[rid]) == 2


def test_a_share_past_the_tables_edges_is_refused_where_the_caller_sends_it() -> None:
    """A share is read where the draft is built, at the boundary, so the service never sees one; the caller's answer,
    the chat's draft tool refusing it on its card, is Planned (MA-197, MA-201). The smallest edge is a share the table
    stores (the next test sums five storable shares that hold it to exactly 100); the largest edges are past 100."""
    for share, says in ((TOO_SMALL, TABLES_RANGE), (TOO_LARGE, "less than or equal"), (LARGEST, "less than or equal")):
        with pytest.raises(ValidationError, match=says):
            RecordDraft.model_validate(
                {
                    **savings_draft().model_dump(),
                    "owners": [{"member": "arun", "share_pct": share}, {"member": "meera", "share_pct": Decimal(50)}],
                }
            )
    assert Owner(member="arun", share_pct=SMALLEST).share_pct == SMALLEST


def test_five_storable_shares_holding_the_smallest_edge_sum_to_exactly_100() -> None:
    """100 - 1E-36, 1E-36 - 1E-74, 1E-74 - 1E-112, 1E-112 - 1E-130 and 1E-130: each at most 38 digits, together 100."""
    cuts = [Decimal(1).scaleb(e) for e in (2, -36, -74, -112, -130)]
    exact = Context(prec=200, traps=[Inexact, Rounded])
    shares = [exact.subtract(hi, lo) for hi, lo in itertools.pairwise(cuts)] + [cuts[-1]]
    assert all(storable(s) for s in shares)
    assert shares[-1] == SMALLEST
    members = ["arun", "meera", "kabir", "priya", "guest"]
    draft = RecordDraft.model_validate(
        {
            **savings_draft().model_dump(),
            "owners": [{"member": m, "share_pct": s} for m, s in zip(members, shares, strict=True)],
        }
    )
    assert draft.owners is not None
    assert [o.share_pct for o in draft.owners] == shares


async def test_a_view_behind_its_record_is_corruption_not_a_lost_race(world: World) -> None:
    rid = (await register(world, savings_draft(), "k1")).record.record_id
    await world.writes.append_event(as_principal(ARUN), rid, valuation("1", DAY0), 1, "k2")
    household = world.store.of(PID)
    household.states[rid] = household.states[rid].model_copy(update={"seq": 1})
    with pytest.raises(RuntimeError, match=f"record {rid} is at version 2 but its view has read only 1"):
        await world.writes.append_event(as_principal(ARUN), rid, valuation("2", DAY0), 2, "k3")
    assert len(household.events[rid]) == 2
    assert "k3" not in household.requests
