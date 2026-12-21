"""MA-459 (investments-design §1.2, §9.1): the write service takes an account's past and amends one entry of it, each
with its audit row, and refuses what does not stand, writing nothing."""

from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal
from typing import override

import pytest

from mypaisa_agent.core.errors import DoesNotFitKindError, ForbiddenError, NotAWriterError, OptimisticLockError
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.members import Member
from mypaisa_agent.domain.records import Event, EventDraft, EventSource, OpeningDraft, RecordDraft
from mypaisa_agent.seed.catalogue import load_catalogue
from mypaisa_agent.services.records import RecordWriteService, RecordWritten
from mypaisa_agent.wealth.valuation import fold
from tests.fakes import CountingIds, FakeKinds, FakeMembers, FakeRecords, FakeStore, FakeUnitOfWork, FixedClock
from tests.household import (
    ARUN,
    DAY0,
    GUEST,
    HOUSEHOLD,
    MEERA,
    OTHER_PID,
    PID,
    PRIYA,
    T0,
    as_principal,
    correction,
    gbp,
    txn,
    valuation,
)

pytestmark = pytest.mark.anyio

SPECS = {s.kind: s for s in load_catalogue()}  # each kind's newest version: the last one listed
ACCOUNT = SPECS["investment_account"]
OPENED = date(2026, 11, 30)


@dataclass
class ShortRecords(FakeRecords):
    """A read of the ledger that comes back without its newest event, as one that lost a race would."""

    short: bool = field(default=False)

    @override
    async def events(self, portfolio_id: str, record_id: str) -> list[Event]:
        found = await super().events(portfolio_id, record_id)
        return found[:-1] if self.short else found


@dataclass
class World:
    store: FakeStore
    records: ShortRecords
    writes: RecordWriteService
    made: int = 0

    async def register(self, kind: str = "investment_account", value: str = "1000") -> str:
        draft = RecordDraft(
            kind=kind,
            for_member="arun",
            country="GB",
            ccy="GBP",
            attrs={"name": "ISA"},
            opening=OpeningDraft(effective_date=OPENED, value=gbp(value)),
        )
        return (await self.writes.register(as_principal(ARUN), draft, "k1")).record.record_id

    async def add(self, rid: str, draft: EventDraft, by: Member = ARUN) -> RecordWritten:
        self.made += 1
        version = self.store.of(PID).records[rid].version
        return await self.writes.append_event(as_principal(by), rid, draft, version, f"e{self.made}")


@pytest.fixture
def world() -> World:
    store = FakeStore()
    for member in HOUSEHOLD:
        store.add_member(PID, member)
    for spec in load_catalogue():
        store.of(PID).kinds[spec.kind, spec.version] = spec
    records = ShortRecords(store)
    writes = RecordWriteService(
        kinds=FakeKinds(store),
        records=records,
        members=FakeMembers(store),
        uow=FakeUnitOfWork(store),
        clock=FixedClock(T0),
        ids=CountingIds(),
    )
    return World(store, records, writes)


def amend(target: int, amount: str, day: date) -> EventDraft:
    return EventDraft(
        type=EventType.AMENDMENT,
        effective_date=day,
        payload={"target": target, "amount": gbp(amount)},
        source=EventSource.INLINE_EDIT,
    )


def view_is_the_rebuild(world: World, rid: str) -> bool:
    household = world.store.of(PID)
    return household.states[rid] == fold(ACCOUNT, household.events[rid])


async def test_ma459_a_list_of_past_payments_leaves_the_recorded_balance_as_it_is(world: World) -> None:
    """Test 1 and 2: 24 payments and two balances, all before the opening, through the service."""
    rid = await world.register()
    before = world.store.of(PID).states[rid]
    for month in range(24):
        day = date(2023 + month // 12, month % 12 + 1, 3)
        await world.add(rid, txn(EventType.CONTRIBUTION, "500", day))
    await world.add(rid, valuation("900", date(2024, 4, 5)))
    await world.add(rid, txn(EventType.WITHDRAWAL, "50", date(2022, 5, 5)))
    after = world.store.of(PID).states[rid]
    assert (after.value, after.as_of, after.figure_seq) == (before.value, before.as_of, before.figure_seq)
    assert after.seq == 27
    assert view_is_the_rebuild(world, rid)


@pytest.mark.parametrize("kind", ["share", "savings_account"])
async def test_ma459_every_other_kind_still_refuses_its_past(world: World, kind: str) -> None:
    rid = await world.register(kind)
    for early in (txn(EventType.CONTRIBUTION, "5", date(2026, 11, 29)), valuation("5", date(2026, 11, 29))):
        with pytest.raises(DoesNotFitKindError, match="on or after its record's opening"):
            await world.add(rid, early)
    with pytest.raises(DoesNotFitKindError, match="does not take amendment"):
        await world.add(rid, amend(1, "5", OPENED))
    assert len(world.store.of(PID).events[rid]) == 1


async def test_ma459_an_early_correction_or_closure_of_an_account_is_still_refused(world: World) -> None:
    rid = await world.register()
    early = date(2026, 11, 29)
    closed = EventDraft(type=EventType.CLOSURE, effective_date=early, payload={"status": "closed"})
    for draft in (correction("value", gbp("5"), early), correction("held_with", "Elm", early), closed):
        with pytest.raises(DoesNotFitKindError, match="on or after its record's opening"):
            await world.add(rid, draft)


async def test_ma459_an_amended_payment_keeps_the_figure_and_its_audit_row_holds_both(world: World) -> None:
    rid = await world.register()
    await world.add(rid, txn(EventType.CONTRIBUTION, "500", date(2024, 1, 2)))
    done = await world.add(rid, amend(2, "512.37", date(2024, 1, 5)), by=PRIYA)
    assert (done.state.value, done.state.as_of, done.state.figure_seq, done.state.seq) == (gbp("1000"), OPENED, 1, 3)
    assert view_is_the_rebuild(world, rid)
    row = world.store.of(PID).audit[-1]
    assert (row.actor, row.via, row.entity_id) == ("priya", EventSource.INLINE_EDIT, rid)
    assert row.before == {"target": Decimal(2), "effective_date": "2024-01-02", "amount": gbp("500")}
    assert row.after == {
        "event": "amendment",
        "seq": Decimal(3),
        "effective_date": "2024-01-05",
        "target": Decimal(2),
        "amount": gbp("512.37"),
    }
    paid = world.store.of(PID).events[rid][1]
    assert (paid.effective_date, paid.payload) == (date(2024, 1, 2), {"amount": gbp("500")})  # as first recorded


async def test_ma459_amendments_follow_a_correction_and_each_other_each_row_saying_what_stood(world: World) -> None:
    """Test 18 and 19: the balance in force, corrected, then amended twice, the last making an older one the newest."""
    rid = await world.register()
    await world.add(rid, valuation("900", date(2026, 6, 1)))
    await world.add(rid, correction("value", gbp("1010"), date(2026, 12, 1)))
    first = await world.add(rid, amend(1, "1011", date(2026, 12, 1)))
    assert (first.state.value, first.state.as_of, first.state.figure_seq) == (gbp("1011"), date(2026, 12, 1), 4)
    second = await world.add(rid, amend(1, "1011", date(2026, 1, 1)))
    assert (second.state.value, second.state.as_of, second.state.figure_seq) == (gbp("900"), date(2026, 6, 1), 2)
    assert view_is_the_rebuild(world, rid)
    rows = world.store.of(PID).audit[-2:]
    assert [r.before for r in rows] == [
        {"target": Decimal(1), "effective_date": "2026-12-01", "amount": gbp("1010")},
        {"target": Decimal(1), "effective_date": "2026-12-01", "amount": gbp("1011")},
    ]


@pytest.mark.parametrize(
    ("draft", "why"),
    [
        (amend(9, "5", OPENED), "that stands"),
        (amend(3, "5", OPENED), "that stands"),  # a field's correction
        (amend(2, "5", OPENED), "already on that day"),
        (amend(2, "5", date(2026, 12, 3)), "never in the future"),
        (amend(2, "0", date(2026, 6, 1)), "more than zero"),
        (amend(2, "-5", date(2026, 6, 1)), "more than zero"),
    ],
)
async def test_ma459_each_amendment_refused_writes_nothing_and_names_no_amount(
    world: World, draft: EventDraft, why: str
) -> None:
    rid = await world.register()
    await world.add(rid, valuation("900", date(2026, 6, 1)))
    await world.add(rid, correction("held_with", "Elm Invest"))
    held, rows = list(world.store.of(PID).events[rid]), len(world.store.of(PID).audit)
    with pytest.raises(DoesNotFitKindError, match=why) as refused:
        await world.add(rid, draft)
    assert not any(c.isdigit() for c in str(refused.value))
    assert world.store.of(PID).events[rid] == held
    assert len(world.store.of(PID).audit) == rows


async def test_ma459_an_amendment_read_from_part_of_the_ledger_is_a_stale_refusal(world: World) -> None:
    rid = await world.register()
    await world.add(rid, txn(EventType.CONTRIBUTION, "500", date(2024, 1, 2)))
    world.records.short = True
    with pytest.raises(OptimisticLockError, match="read it again"):
        await world.add(rid, amend(1, "5", OPENED))
    await world.add(rid, txn(EventType.CONTRIBUTION, "500", date(2024, 2, 2)))  # nothing else reads the ledger
    world.records.short = False
    assert (await world.add(rid, amend(1, "5", OPENED))).state.value == gbp("5")


async def test_ma459_a_closed_account_takes_an_amendment_and_its_status_stays(world: World) -> None:
    rid = await world.register()
    await world.add(rid, EventDraft(type=EventType.CLOSURE, effective_date=DAY0, payload={"status": "closed"}))
    done = await world.add(rid, amend(1, "990", OPENED))
    assert (done.state.value, done.record.status) == (gbp("990"), "closed")


async def test_ma459_who_may_write_is_asked_before_any_record_is_read(world: World) -> None:
    for writer in (ARUN, PRIYA):
        await world.writes.check_writer(as_principal(writer))
    for reader in (MEERA, GUEST):
        with pytest.raises(NotAWriterError):
            await world.writes.check_writer(as_principal(reader))
    with pytest.raises(ForbiddenError, match="not a member"):
        await world.writes.check_writer(as_principal(ARUN, OTHER_PID))
