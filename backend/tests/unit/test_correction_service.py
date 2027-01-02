"""MA-459 (docs/backend/investments-design.md §9.2): `CorrectionService.correct` on the in-memory fakes: who may, the
order of its checks, one Save writing once, a stale figure refused, and a lost race tried again. Every figure is made
up. The race between two real transactions is `tests/integration/test_corrections.py`'s."""

import uuid
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field, replace
from datetime import date
from decimal import Decimal
from typing import override

import pytest

from mypaisa_agent.core.errors import (
    AuditChainMismatchError,
    ConflictError,
    DoesNotFitKindError,
    FigureFollowsError,
    FigureMovedError,
    NotAMemberError,
    NotAWriterError,
    NotCorrectableError,
    NotFoundError,
    OptimisticLockError,
    RecordUnreadableError,
)
from mypaisa_agent.domain.audit import AuditAction, AuditEntity, AuditEvent
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.members import Member, Principal, Role
from mypaisa_agent.domain.records import (
    Event,
    EventDraft,
    EventSource,
    OpeningDraft,
    Record,
    RecordDraft,
    RecordState,
    RecordStatus,
)
from mypaisa_agent.repositories.records import Change
from mypaisa_agent.seed.catalogue import load_catalogue, newest
from mypaisa_agent.services.corrections import TRIES, Correction, CorrectionService, Kept, request_key
from mypaisa_agent.services.records import RecordWriteService
from mypaisa_agent.wealth.valuation import fold
from tests.fakes import CountingIds, FakeKinds, FakeMembers, FakeRecords, FakeStore, FakeUnitOfWork, FixedClock
from tests.household import ARUN, GUEST, HOUSEHOLD, KABIR, MEERA, OTHER_PID, PID, PRIYA, T0, as_principal, gbp

pytestmark = pytest.mark.anyio

SPECS = newest(load_catalogue())
PROPERTIES = tuple(s for s in load_catalogue() if s.kind == "property" and s.version in {4, 5})
OPENED = date(2026, 6, 1)
LOST = OptimisticLockError("Another change landed first.")


@dataclass
class ReadLog(FakeRecords):
    """The records, with every read of them written down."""

    reads: list[str] = field(default_factory=list[str])

    @override
    async def get(self, portfolio_id: str, record_id: str) -> Record | None:
        self.reads.append("record")
        return await super().get(portfolio_id, record_id)

    @override
    async def state(self, portfolio_id: str, record_id: str) -> RecordState | None:
        self.reads.append("state")
        return await super().state(portfolio_id, record_id)

    @override
    async def events(self, portfolio_id: str, record_id: str) -> list[Event]:
        self.reads.append("events")
        return await super().events(portfolio_id, record_id)


@dataclass
class Racing(FakeUnitOfWork):
    """The unit of work, with another door's change run just before each of the next appends, or a refusal in place of
    one."""

    before: list[Callable[[], Awaitable[object]] | Exception] = field(
        default_factory=list[Callable[[], Awaitable[object]] | Exception]
    )

    @override
    async def append_event(
        self,
        portfolio_id: str,
        *,
        record: Record,
        event: Event,
        state: RecordState,
        audit: AuditEvent,
        change: Change,
    ) -> None:
        if self.before:
            first = self.before.pop(0)
            if isinstance(first, Exception):
                raise first
            await first()
        await super().append_event(portfolio_id, record=record, event=event, state=state, audit=audit, change=change)


@dataclass
class World:
    store: FakeStore
    uow: Racing
    records: ReadLog
    clock: FixedClock
    writes: RecordWriteService
    service: CorrectionService

    def events(self, record_id: str) -> list[Event]:
        return self.store.of(PID).events[record_id]

    @property
    def audit(self) -> list[AuditEvent]:
        return self.store.of(PID).audit

    def size(self) -> tuple[int, int, int]:
        """The events, the audit rows and the requests on file: what a refusal leaves as it was."""
        h = self.store.of(PID)
        return sum(len(e) for e in h.events.values()), len(h.audit), len(h.requests)

    async def cash(self) -> str:
        draft = RecordDraft(
            kind="cash",
            for_member="arun",
            country="GB",
            ccy="GBP",
            attrs={"name": "Made up pot", "rate": Decimal("4.1")},
            opening=OpeningDraft(effective_date=OPENED, value=gbp("2050")),
        )
        return (await self.writes.register(as_principal(ARUN), draft, "register-cash")).record.record_id

    async def account(self) -> str:
        """An account opened with a balance, then a payment before its opening and a later balance: events 1 to 3."""
        draft = RecordDraft(
            kind="investment_account",
            for_member="arun",
            country="GB",
            ccy="GBP",
            attrs={"name": "Made up ISA"},
            opening=OpeningDraft(effective_date=OPENED, value=gbp("1000")),
        )
        rid = (await self.writes.register(as_principal(ARUN), draft, "register-account")).record.record_id
        for seq, (kind, day, payload) in enumerate(
            (
                (EventType.CONTRIBUTION, date(2025, 3, 4), {"amount": gbp("500")}),
                (EventType.VALUATION, date(2026, 11, 30), {"value": gbp("1700.50")}),
            ),
            start=1,
        ):
            event = EventDraft(type=kind, effective_date=day, payload=dict(payload))
            await self.writes.append_event(as_principal(ARUN), rid, event, seq, f"event-{seq}")
        return rid

    async def home(self, version: int = 5, **attrs: str) -> str:
        draft = RecordDraft(
            kind="property",
            kind_version=version,
            for_member="arun",
            country="GB",
            ccy="GBP",
            attrs={"name": "Made up cottage", **attrs},
            opening=OpeningDraft(effective_date=OPENED, value=gbp("200000")),
        )
        return (await self.writes.register(as_principal(ARUN), draft, f"register-home-{version}")).record.record_id


@pytest.fixture
def world() -> World:
    store = FakeStore()
    for member in HOUSEHOLD:
        store.add_member(PID, member)
    for spec in (SPECS["cash"], SPECS["investment_account"], SPECS["share"], *PROPERTIES):
        store.of(PID).kinds[spec.kind, spec.version] = spec
    uow, records, clock = Racing(store), ReadLog(store), FixedClock(T0)
    kinds, members = FakeKinds(store), FakeMembers(store)
    writes = RecordWriteService(kinds=kinds, records=records, members=members, uow=uow, clock=clock, ids=CountingIds())
    service = CorrectionService(records=records, kinds=kinds, members=members, uow=uow, writes=writes, clock=clock)
    return World(store, uow, records, clock, writes, service)


def ask(name: str, value: str, seen: str, request_id: str | None = None) -> Correction:
    return Correction(field=name, value=value, seen=seen, request_id=request_id or str(uuid.uuid4()))


async def correct(w: World, rid: str, asked: Correction, by: Member = ARUN) -> Kept:
    return await w.service.correct(as_principal(by), rid, asked)


# ---------- what is written, and what is answered ----------


async def test_ma459_a_correction_is_one_event_and_one_audit_row_by_who_saved_it(world: World) -> None:
    rid = await world.cash()
    before = world.size()
    kept = await correct(world, rid, ask("value", "2005.25", "2050"), PRIYA)
    assert kept == Kept(record_id=rid, version=2, changed=True, by="priya", day="Wed 2 Dec", time="09:00")
    assert world.size() == tuple(n + 1 for n in before)
    event = world.events(rid)[-1]
    assert (event.type, event.source, event.actor) == (EventType.CORRECTION, EventSource.INLINE_EDIT, "priya")
    assert event.effective_date == OPENED  # the day of what it corrects, never the day it was saved
    row = world.audit[-1]
    assert (row.actor, row.via, row.action) == ("priya", EventSource.INLINE_EDIT, AuditAction.UPDATE)
    assert (row.entity, row.entity_id) == (AuditEntity.RECORD, rid)
    assert row.before == {"field": "value", "value": gbp("2050")}
    assert row.after is not None
    assert row.after["value"] == gbp("2005.25")
    state = world.store.of(PID).states[rid]
    assert (state.value, state.as_of) == (gbp("2005.25"), OPENED)


async def test_ma459_the_answer_names_who_saved_it_and_the_hour_in_london(world: World) -> None:
    world.store.add_member(PID, ARUN.model_copy(update={"display_name": "Akash"}))
    world.clock.at = T0.replace(month=7, day=20, hour=23, minute=30)
    rid = await world.cash()
    kept = await correct(world, rid, ask("rate", "4.25", "4.1"))
    assert (kept.by, kept.day, kept.time) == ("Akash", "Tue 21 Jul", "00:30")


async def test_ma459_an_amended_payment_and_balance_say_how_each_stood(world: World) -> None:
    rid = await world.account()
    await correct(world, rid, ask("event.2.amount", "512.37", "500"))
    await correct(world, rid, ask("event.2.day", "2025-03-05", "2025-03-04"))
    await correct(world, rid, ask("value", "1712.37", "1700.5"))
    rows = world.audit[-3:]
    assert [r.before for r in rows] == [
        {"target": Decimal(2), "effective_date": "2025-03-04", "amount": gbp("500")},
        {"target": Decimal(2), "effective_date": "2025-03-04", "amount": gbp("512.37")},
        {"target": Decimal(3), "effective_date": "2026-11-30", "amount": gbp("1700.50")},
    ]
    assert [e.type for e in world.events(rid)[-3:]] == [EventType.AMENDMENT] * 3
    state = world.store.of(PID).states[rid]
    assert (state.value, state.as_of) == (gbp("1712.37"), date(2026, 11, 30))
    assert state == fold(SPECS["investment_account"], world.events(rid))


async def test_ma459_a_figure_already_at_that_value_writes_nothing_whatever_was_seen(world: World) -> None:
    rid = await world.account()
    before = world.size()
    for name, value in (("value", "1700.50"), ("event.2.amount", "500.00"), ("event.2.day", "2025-03-04")):
        kept = await correct(world, rid, ask(name, value, "what another page showed"))
        assert (kept.version, kept.changed) == (3, False), name
    assert world.size() == before


# ---------- who may ----------


@pytest.mark.parametrize("member", [MEERA, KABIR, GUEST])
async def test_ma459_a_member_and_a_viewer_are_refused_before_any_record_is_read(world: World, member: Member) -> None:
    rid = await world.cash()
    before = world.size()
    world.records.reads.clear()
    answers: list[str] = []
    for record_id in (rid, "no_such_record"):
        with pytest.raises(NotAWriterError) as refused:
            await correct(world, record_id, ask("value", "1", "2050"), member)
        answers.append(refused.value.detail)
    assert answers[0] == answers[1]  # the same words, so neither says which is on record
    assert world.records.reads == []
    assert world.size() == before


async def test_ma459_a_stranger_is_not_a_member_and_nothing_is_read(world: World) -> None:
    rid = await world.cash()
    world.records.reads.clear()
    with pytest.raises(NotAMemberError):
        await world.service.correct(Principal(portfolio_id=PID, member_id="stranger"), rid, ask("value", "1", "2050"))
    assert world.records.reads == []


async def test_ma459_another_household_s_admin_finds_no_such_record_and_writes_nothing(world: World) -> None:
    rid = await world.cash()
    before = world.size()
    world.store.add_member(OTHER_PID, Member(member_id="zara", role=Role.OWNER))
    with pytest.raises(NotFoundError):
        await world.service.correct(Principal(portfolio_id=OTHER_PID, member_id="zara"), rid, ask("value", "1", "2050"))
    assert world.size() == before
    other = world.store.of(OTHER_PID)
    assert (other.audit, other.requests, other.records) == ([], {}, {})


async def test_ma459_who_is_demoted_between_the_check_and_the_write_is_refused(world: World) -> None:
    rid = await world.cash()
    before = world.size()

    async def demoted() -> None:
        world.store.add_member(PID, PRIYA.model_copy(update={"role": Role.VIEWER}))

    async def moved() -> None:
        await demoted()
        raise LOST  # so the next try finds the role gone

    world.uow.before = [moved]
    with pytest.raises(NotAWriterError):
        await correct(world, rid, ask("value", "2005", "2050"), PRIYA)
    assert world.size() == before


# ---------- one Save writes once ----------


async def test_ma459_the_same_save_sent_twice_writes_once_and_is_answered_as_first_kept(world: World) -> None:
    rid = await world.cash()
    asked = ask("value", "2005", "2050")
    first = await correct(world, rid, asked)
    after = world.size()
    world.clock.at = T0.replace(hour=11)
    again = await correct(world, rid, asked)
    assert again == replace(first, changed=False)  # when it was saved, not when it was asked again
    assert world.size() == after


async def test_ma459_a_save_sent_again_after_another_door_put_the_figure_back_is_not_made_again(world: World) -> None:
    rid = await world.cash()
    asked = ask("value", "2005", "2050")
    await correct(world, rid, asked)
    await correct(world, rid, ask("value", "2050", "2005"), PRIYA)  # so `seen` alone would let the first through
    after = world.size()
    kept = await correct(world, rid, asked)
    assert (kept.version, kept.changed) == (2, False)
    assert world.size() == after
    assert world.store.of(PID).states[rid].value == gbp("2050")


async def test_ma459_one_id_on_another_correction_member_or_record_is_another_request() -> None:
    asked = ask("value", "2005", "2050")
    keys = [request_key(as_principal(ARUN), "r1", asked)]
    keys += [request_key(as_principal(PRIYA), "r1", asked), request_key(as_principal(ARUN), "r2", asked)]
    changes: tuple[dict[str, str], ...] = (
        {"field": "rate"},
        {"value": "2006"},
        {"seen": "2051"},
        {"request_id": str(uuid.uuid4())},
    )
    keys += [request_key(as_principal(ARUN), "r1", replace(asked, **c)) for c in changes]
    assert len(set(keys)) == len(keys)
    one, other = replace(asked, value="5\x1f6", seen="7"), replace(asked, value="5", seen="6\x1f7")
    assert request_key(as_principal(ARUN), "r1", one) != request_key(as_principal(ARUN), "r1", other)
    assert all(k.startswith("inline:") and len(k) == len("inline:") + 64 for k in keys)


async def test_ma459_two_sends_of_one_save_racing_make_one_event_and_both_are_told_so(world: World) -> None:
    rid = await world.cash()
    asked = ask("value", "2005", "2050")
    before = world.size()
    twin: list[Kept] = []

    async def the_other_send() -> None:
        twin.append(await correct(world, rid, asked))
        await correct(world, rid, ask("value", "1999", "2005"), PRIYA)  # and a third door moves the figure on

    world.uow.before = [the_other_send]
    kept = await correct(world, rid, asked)
    assert [twin[0].changed, kept.changed, kept.version] == [True, False, 2]
    assert world.size() == tuple(n + 2 for n in before)  # the Save once, and the third door's


# ---------- the figure moved, and lost races ----------


async def test_ma459_a_stale_figure_is_refused_and_nothing_is_written(world: World) -> None:
    rid = await world.account()
    before = world.size()
    for name, value, seen in (
        ("value", "1712", "1700.50"),  # the figure, but not as the page is sent it
        ("value", "1712", "1000"),
        ("event.2.amount", "512", "499"),
        ("event.2.day", "2025-03-05", "2025-03-03"),
        ("held_with", "Elm Invest", "Oak Invest"),
        ("held_with", "Elm Invest", "Not applicable"),
    ):
        with pytest.raises(FigureMovedError) as refused:
            await correct(world, rid, ask(name, value, seen))
        assert not any(c.isdigit() for c in refused.value.detail), name
    assert world.size() == before


async def test_ma459_a_race_on_another_field_still_saves(world: World) -> None:
    rid = await world.cash()

    async def another_door() -> None:
        await correct(world, rid, ask("rate", "4.25", "4.1"), PRIYA)

    world.uow.before = [another_door]
    kept = await correct(world, rid, ask("value", "2005", "2050"))
    assert (kept.version, kept.changed) == (3, True)
    state = world.store.of(PID).states[rid]
    assert (state.value, state.attrs["rate"]) == (gbp("2005"), Decimal("4.25"))


async def test_ma459_a_race_on_the_same_figure_is_refused_not_overwritten(world: World) -> None:
    rid = await world.cash()

    async def another_door() -> None:
        await correct(world, rid, ask("value", "1999", "2050"), PRIYA)

    world.uow.before = [another_door]
    with pytest.raises(FigureMovedError):
        await correct(world, rid, ask("value", "2005", "2050"))
    assert world.store.of(PID).states[rid].value == gbp("1999")


@pytest.mark.parametrize("lost", [OptimisticLockError, AuditChainMismatchError, ConflictError])
async def test_ma459_a_race_lost_three_times_is_refused_as_it_was_lost(world: World, lost: type[ConflictError]) -> None:
    rid = await world.cash()
    before = world.size()
    world.uow.before = [lost("Another change landed first.") for _ in range(TRIES - 1)]
    assert (await correct(world, rid, ask("rate", "4.25", "4.1"))).changed
    world.uow.before = [lost("Another change landed first.") for _ in range(TRIES + 1)]
    with pytest.raises(lost):
        await correct(world, rid, ask("value", "2005", "2050"))
    assert len(world.uow.before) == 1  # three tries, and no fourth
    assert world.size() == tuple(n + 1 for n in before)


async def test_ma459_a_record_that_moves_between_its_reads_is_read_again(world: World) -> None:
    rid = await world.cash()
    h = world.store.of(PID)
    stale = h.records[rid]
    await correct(world, rid, ask("rate", "4.25", "4.1"))
    latest, reads = h.records[rid], 0

    async def get(portfolio_id: str, record_id: str) -> Record | None:
        nonlocal reads
        assert (portfolio_id, record_id) == (PID, rid)
        reads += 1
        return stale if reads == 1 else latest

    world.records.get = get
    assert (await correct(world, rid, ask("value", "2005", "2050"))).version == 3


# ---------- refused before anything is written ----------


async def test_ma459_a_record_deleted_or_never_there_is_not_found(world: World) -> None:
    rid = await world.cash()
    h = world.store.of(PID)
    h.states[rid] = h.states[rid].model_copy(update={"status": RecordStatus.DELETED})
    for record_id in (rid, "no_such_record"):
        with pytest.raises(NotFoundError):
            await correct(world, record_id, ask("value", "2005", "2050"))


async def test_ma459_a_closed_record_is_still_corrected(world: World) -> None:
    rid = await world.account()
    closing = EventDraft(type=EventType.CLOSURE, effective_date=date(2026, 12, 1), payload={"status": "closed"})
    await world.writes.append_event(as_principal(ARUN), rid, closing, 3, "close")
    assert (await correct(world, rid, ask("event.2.amount", "512", "500"))).version == 5
    assert (await correct(world, rid, ask("held_with", "Elm Invest", ""))).version == 6
    assert world.store.of(PID).states[rid].status is RecordStatus.CLOSED


async def test_ma459_a_record_whose_view_or_kind_is_gone_is_unreadable_never_guessed(world: World) -> None:
    rid = await world.cash()
    h = world.store.of(PID)
    state = h.states.pop(rid)
    with pytest.raises(RecordUnreadableError):
        await correct(world, rid, ask("value", "2005", "2050"))
    h.states[rid] = state
    h.kinds.clear()
    with pytest.raises(RecordUnreadableError):
        await correct(world, rid, ask("value", "2005", "2050"))


async def test_ma459_each_refusal_has_its_own_error_and_leaves_everything_as_it_was(world: World) -> None:
    rid = await world.account()
    before = world.size()
    cases: tuple[tuple[str, str, str, type[Exception]], ...] = (
        ("status", "closed", "open", NotCorrectableError),
        ("inside", "[]", "", NotCorrectableError),
        ("event.9.amount", "5", "4", NotCorrectableError),
        ("value", "0", "1700.5", DoesNotFitKindError),
        ("event.2.amount", "0", "500", DoesNotFitKindError),
        ("event.3.day", "2026-06-01", "2026-11-30", DoesNotFitKindError),  # the opening's balance is on that day
        ("event.2.day", "2026-12-03", "2025-03-04", DoesNotFitKindError),  # tomorrow
    )
    for name, value, seen, error in cases:
        with pytest.raises(error):
            await correct(world, rid, ask(name, value, seen))
    assert world.size() == before


async def test_ma459_a_holding_s_units_are_held_back(world: World) -> None:
    draft = RecordDraft(
        kind="share",
        for_member="arun",
        country="GB",
        ccy="GBP",
        attrs={"name": "Made up plc", "units_held": Decimal(12)},
        opening=OpeningDraft(effective_date=OPENED, value=gbp("240")),
    )
    rid = (await world.writes.register(as_principal(ARUN), draft, "share")).record.record_id
    with pytest.raises(FigureFollowsError):
        await correct(world, rid, ask("units", "13", "12"))
    assert len(world.events(rid)) == 1


# ---------- what a home is (MA-503) ----------


async def test_ma503_an_admin_says_what_a_home_is_through_the_one_route_and_it_is_kept_in_small_letters(
    world: World,
) -> None:
    rid = await world.home()
    before = world.size()
    kept = await correct(world, rid, ask("form", " Villa ", ""))
    assert world.store.of(PID).states[rid].attrs["form"] == "villa"
    assert kept.changed
    assert world.size() == tuple(n + 1 for n in before), "one event, one audit row and one request"
    assert not (await correct(world, rid, ask("form", "VILLA", "villa"))).changed
    assert world.size() == tuple(n + 1 for n in before), "the word it holds already writes nothing"
    await correct(world, rid, ask("form", "plot", "villa"))
    assert world.store.of(PID).states[rid].attrs["form"] == "plot"


async def test_ma503_another_word_a_member_and_a_property_without_the_field_write_nothing(world: World) -> None:
    rid, old = await world.home(), await world.home(version=4)
    before = world.size()
    with pytest.raises(DoesNotFitKindError, match="house, flat, villa or plot"):
        await correct(world, rid, ask("form", "castle", ""))
    with pytest.raises(NotAWriterError):
        await correct(world, rid, ask("form", "villa", ""), by=MEERA)
    with pytest.raises(NotCorrectableError):
        await correct(world, old, ask("form", "villa", ""))
    assert world.size() == before


async def test_ma503_a_home_is_never_opened_as_something_there_is_no_picture_of(world: World) -> None:
    with pytest.raises(DoesNotFitKindError, match="house, flat, villa or plot"):
        await world.home(form="castle")
    assert world.store.of(PID).records == {}
    rid = await world.home(form="flat")
    assert world.store.of(PID).states[rid].attrs["form"] == "flat"
