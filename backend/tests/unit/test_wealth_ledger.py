"""MA-459 (investments-design §1.2, §9.1): a record's payments and balances as they stand, and the fold that agrees with
them. A backdated kind takes its past; an amendment changes one entry; and the figure is always the newest balance's."""

import random
from datetime import date, timedelta
from decimal import Decimal

import pytest

from mypaisa_agent.domain.kinds import EventType, KindSpec, KindViolation, ValuationMethod
from mypaisa_agent.domain.records import Event, EventSource, RecordState, RecordStatus
from mypaisa_agent.seed.catalogue import load_catalogue
from mypaisa_agent.wealth.ledger import Entry, amount_of, check_amendment, entries, newest_balance, target_of
from mypaisa_agent.wealth.valuation import (
    apply,
    check_event,
    check_kind,
    check_upgrade,
    floor_of,
    fold,
    opening_payload,
)
from tests.household import FIXED_DEPOSIT, SAVINGS, T0, gbp, money

ACCOUNT = next(s for s in load_catalogue() if s.kind == "investment_account")
OPENED = date(2026, 6, 1)


def event(seq: int, event_type: EventType, payload: dict[str, object], day: date, rid: str = "isa") -> Event:
    return Event.model_validate(
        {
            "record_id": rid,
            "seq": seq,
            "type": event_type,
            "effective_date": day,
            "payload": payload,
            "source": EventSource.CHAT,
            "actor": "arun",
            "recorded_at": T0 + timedelta(seconds=seq),
        }
    )


def opened(value: str = "1000", day: date = OPENED) -> Event:
    return event(1, EventType.OPENING, dict(opening_payload(ACCOUNT, {"name": "ISA"}, gbp(value), "GBP")), day)


def paid(seq: int, amount: str, day: date, way: EventType = EventType.CONTRIBUTION) -> Event:
    return event(seq, way, {"amount": gbp(amount)}, day)


def balance(seq: int, amount: str, day: date, how: EventType = EventType.BALANCE_CHECKPOINT) -> Event:
    return event(seq, how, {"value": gbp(amount)}, day)


def corrected(seq: int, amount: str, day: date) -> Event:
    return event(seq, EventType.CORRECTION, {"field": "value", "value": gbp(amount)}, day)


def amended(seq: int, target: int, amount: str, day: date) -> Event:
    return event(seq, EventType.AMENDMENT, {"target": Decimal(target), "amount": gbp(amount)}, day)


def built(events: list[Event], spec: KindSpec = ACCOUNT) -> RecordState:
    """The view as the service builds it: one event at a time, an amendment with the events before it."""
    state: RecordState | None = None
    for i, e in enumerate(events):
        state = apply(spec, state, e, events[:i] if e.type is EventType.AMENDMENT else ())
    assert state is not None
    return state


def figure(events: list[Event]) -> tuple[Decimal, date, int | None]:
    state = built(events)
    assert state == fold(ACCOUNT, events)
    return state.value.amount, state.as_of, state.figure_seq


# ---------- a backdated kind takes its past ----------


def test_ma459_backdated_payments_and_balances_move_neither_the_figure_nor_its_day() -> None:
    events = [
        opened(),
        paid(2, "500", date(2023, 7, 3)),
        paid(3, "100", date(2024, 1, 2), EventType.WITHDRAWAL),
        balance(4, "480", date(2024, 4, 5)),
        balance(5, "700", date(2025, 4, 5), EventType.VALUATION),
        paid(6, "50", date(2022, 1, 1)),
    ]
    assert figure(events) == (Decimal(1000), OPENED, 1)
    assert [(e.day, e.amount) for e in entries(events) if e.is_balance] == [
        (OPENED, Decimal(1000)),
        (date(2024, 4, 5), Decimal(480)),
        (date(2025, 4, 5), Decimal(700)),
    ]


def test_ma459_only_a_backdated_kinds_payments_balances_and_amendments_go_before_its_opening() -> None:
    state = built([opened()])
    free = {EventType.CONTRIBUTION, EventType.WITHDRAWAL, EventType.VALUATION, EventType.BALANCE_CHECKPOINT}
    free |= {EventType.AMENDMENT}
    for event_type in ACCOUNT.events:
        assert floor_of(ACCOUNT, event_type, state) == (None if event_type in free else OPENED), event_type
        assert floor_of(SAVINGS, event_type, state) == OPENED, event_type
    early = date(2026, 5, 31)
    with pytest.raises(ValueError, match="before its record's opening"):
        apply(ACCOUNT, state, corrected(2, "9", early))
    with pytest.raises(ValueError, match="before its record's opening"):
        apply(ACCOUNT, state, event(2, EventType.CLOSURE, {"status": "closed"}, early))


@pytest.mark.parametrize("kind", ["share", "savings_account"])
def test_ma459_every_other_kind_still_refuses_what_is_dated_before_its_opening(kind: str) -> None:
    spec = next(s for s in reversed(load_catalogue()) if s.kind == kind)
    opening = event(1, EventType.OPENING, {"name": "x", "value": gbp("1")}, OPENED)
    state = apply(spec, None, opening)
    for early in (paid(2, "5", date(2026, 5, 31)), balance(2, "5", date(2026, 5, 31), EventType.VALUATION)):
        with pytest.raises(ValueError, match="before its record's opening"):
            apply(spec, state, early)


def test_ma459_only_a_last_figure_kind_is_backdated_and_only_a_backdated_kind_takes_an_amendment() -> None:
    check_kind(ACCOUNT)
    with pytest.raises(KindViolation, match="nothing dated before the opening"):
        check_kind(FIXED_DEPOSIT.model_copy(update={"backdated": True}))
    with pytest.raises(KindViolation, match="does not handle amendment"):
        check_kind(ACCOUNT.model_copy(update={"backdated": False}))
    assert FIXED_DEPOSIT.valuation is ValuationMethod.FIXED_MATURITY
    with pytest.raises(KindViolation, match="does not handle amendment"):
        check_kind(FIXED_DEPOSIT.model_copy(update={"events": (*FIXED_DEPOSIT.events, EventType.AMENDMENT)}))


def test_ma459_every_kind_that_is_not_backdated_refuses_an_amendment() -> None:
    sent = {"target": 1, "amount": gbp("5")}
    for spec in load_catalogue():
        if spec.backdated:  # an investment account, and a pension's newest version (MA-471)
            continue
        state = apply(spec, None, event(1, EventType.OPENING, {"name": "x", "value": gbp("1")}, OPENED))
        with pytest.raises(KindViolation, match="does not take amendment"):
            check_event(spec, state, EventType.AMENDMENT, sent, "GBP", day=OPENED)


def test_ma459_a_later_version_keeps_the_past_open_and_keeps_taking_an_amendment() -> None:
    later = ACCOUNT.model_copy(update={"version": 2})
    check_upgrade(ACCOUNT, later)
    with pytest.raises(KindViolation, match="dated before its record's opening"):
        check_upgrade(ACCOUNT, later.model_copy(update={"backdated": False}))
    fewer = tuple(e for e in ACCOUNT.events if e is not EventType.AMENDMENT)
    with pytest.raises(KindViolation, match="no longer takes amendment"):
        check_upgrade(ACCOUNT, later.model_copy(update={"events": fewer}))


# ---------- entries ----------


def test_ma459_a_figure_on_a_day_that_has_one_replaces_it_and_a_payment_never_does() -> None:
    day = date(2025, 4, 5)
    events = [opened(), balance(2, "700", day), paid(3, "10", day), paid(4, "10", day), balance(5, "710", day)]
    assert entries(events) == (
        Entry(1, EventType.OPENING, OPENED, Decimal(1000), 1),
        Entry(3, EventType.CONTRIBUTION, day, Decimal(10), 3),
        Entry(4, EventType.CONTRIBUTION, day, Decimal(10), 4),
        Entry(5, EventType.BALANCE_CHECKPOINT, day, Decimal(710), 5),
    )
    assert entries(list(reversed(events))) == entries(events)


def test_ma459_a_correction_changes_the_balance_in_force_and_moves_its_day_only_later() -> None:
    events = [opened(), balance(2, "1200", date(2026, 9, 1)), balance(3, "700", date(2025, 4, 5))]
    early = [*events, corrected(4, "1210", date(2026, 7, 1))]
    assert figure(early) == (Decimal(1210), date(2026, 9, 1), 4)
    assert next(e for e in entries(early) if e.seq == 2) == Entry(
        2, EventType.BALANCE_CHECKPOINT, date(2026, 9, 1), Decimal(1210), 4
    )
    late = [*events, corrected(4, "1210", date(2026, 10, 1))]
    assert figure(late) == (Decimal(1210), date(2026, 10, 1), 4)
    field = event(5, EventType.CORRECTION, {"field": "held_with", "value": "Elm"}, OPENED)
    assert entries([*late, field]) == entries(late)


def test_ma459_a_ledger_read_wrong_is_refused_never_read_as_something_else() -> None:
    with pytest.raises(ValueError, match="the record has none"):
        entries([corrected(1, "5", OPENED)])
    with pytest.raises(TypeError, match="amount as money"):
        amount_of(event(2, EventType.CONTRIBUTION, {"amount": Decimal(5)}, OPENED))
    with pytest.raises(TypeError, match="names the event"):
        target_of(event(2, EventType.AMENDMENT, {"amount": gbp("5")}, OPENED))
    with pytest.raises(ValueError, match="cannot be amended"):
        entries([opened(), amended(2, 9, "5", OPENED)])
    assert newest_balance(()) is None


# ---------- an amendment ----------


def test_ma459_amending_a_payment_moves_neither_the_figure_nor_its_day() -> None:
    events = [opened(), paid(2, "500", date(2025, 1, 2)), amended(3, 2, "512.37", date(2025, 1, 5))]
    assert figure(events) == (Decimal(1000), OPENED, 1)
    assert entries(events)[1] == Entry(2, EventType.CONTRIBUTION, date(2025, 1, 5), Decimal("512.37"), 3)
    after = [*events, amended(4, 2, "20", date(2026, 11, 1))]  # even dated after the figure
    assert figure(after) == (Decimal(1000), OPENED, 1)


def test_ma459_amending_an_earlier_balance_moves_nothing_and_the_one_in_force_moves_the_figure() -> None:
    events = [opened(), balance(2, "700", date(2025, 4, 5))]
    assert figure([*events, amended(3, 2, "710", date(2025, 4, 6))]) == (Decimal(1000), OPENED, 1)
    assert figure([*events, amended(3, 1, "1010.50", OPENED)]) == (Decimal("1010.50"), OPENED, 3)


def test_ma459_amending_a_balances_day_can_make_another_the_newest() -> None:
    events = [opened(), balance(2, "700", date(2025, 4, 5))]
    back = [*events, amended(3, 1, "1000", date(2025, 1, 5))]
    assert figure(back) == (Decimal(700), date(2025, 4, 5), 2)
    assert built(back).opened_on == OPENED  # the record's own opening day is not the entry's
    forward = [*events, amended(3, 2, "700", date(2026, 7, 1))]
    assert figure(forward) == (Decimal(700), date(2026, 7, 1), 3)
    # what is recorded next is judged against the figure as amended
    assert figure([*back, balance(4, "720", date(2025, 6, 1))]) == (Decimal(720), date(2025, 6, 1), 4)


def test_ma459_amendments_stack_on_corrections_and_on_each_other() -> None:
    events = [
        opened(),
        corrected(2, "1100", date(2026, 7, 1)),
        amended(3, 1, "1105", date(2026, 7, 2)),
        amended(4, 1, "1106", date(2026, 6, 15)),
        corrected(5, "1107", date(2026, 6, 1)),
    ]
    assert [figure(events[:n]) for n in range(1, 6)] == [
        (Decimal(1000), OPENED, 1),
        (Decimal(1100), date(2026, 7, 1), 2),
        (Decimal(1105), date(2026, 7, 2), 3),
        (Decimal(1106), date(2026, 6, 15), 4),
        (Decimal(1107), date(2026, 6, 15), 5),
    ]


def test_ma459_an_opening_of_nothing_gives_way_to_a_balance_moved_onto_its_day() -> None:
    events = [opened("0"), balance(2, "700", date(2026, 7, 1)), amended(3, 2, "700", OPENED)]
    assert figure(events) == (Decimal(700), OPENED, 3)
    assert [e.seq for e in entries(events)] == [2]
    real = [opened("5"), balance(2, "700", date(2026, 7, 1))]
    with pytest.raises(KindViolation, match="already on that day"):
        check_amendment(entries(real), 2, OPENED)


def test_ma459_an_amendment_is_never_applied_without_every_event_before_it() -> None:
    events = [opened(), paid(2, "500", date(2025, 1, 2)), balance(3, "700", date(2025, 4, 5))]
    state, change = built(events), amended(4, 2, "501", date(2025, 1, 2))
    other = [*events[:2], event(3, EventType.CONTRIBUTION, {"amount": gbp("1")}, OPENED, rid="gia")]
    for part in ((), events[:2], events[1:], [events[0], events[2], events[1]], other):
        with pytest.raises(ValueError, match="every event before it"):
            apply(ACCOUNT, state, change, part)
    assert apply(ACCOUNT, state, change, events).seq == 4


@pytest.mark.parametrize(
    ("target", "day", "why"),
    [
        (9, OPENED, "that stands"),  # no such event
        (3, OPENED, "that stands"),  # a correction is no entry of its own
        (2, OPENED, "that stands"),  # a balance another replaced
        (4, OPENED, "already on that day"),
    ],
)
def test_ma459_a_target_that_does_not_stand_or_a_day_that_is_taken_is_refused(target: int, day: date, why: str) -> None:
    taken = date(2025, 4, 5)
    events = [opened(), balance(2, "700", taken), corrected(3, "1001", OPENED), balance(4, "710", taken)]
    with pytest.raises(KindViolation, match=why):
        check_amendment(entries(events), target, day)
    assert check_amendment(entries(events), 4, taken).amount == Decimal(710)  # its own day is its to keep


@pytest.mark.parametrize(
    ("payload", "why"),
    [
        ({"target": 1}, "needs amount"),
        ({"target": 1, "amount": gbp("1"), "note": "x"}, "takes no note"),
        ({"target": 1, "amount": gbp("0")}, "more than zero"),
        ({"target": 1, "amount": gbp("-5")}, "more than zero"),
        ({"target": 1, "amount": money("5", "INR")}, "held in GBP"),
        ({"target": True, "amount": gbp("5")}, "by its number"),
        ({"target": "1", "amount": gbp("5")}, "by its number"),
        ({"target": 0, "amount": gbp("5")}, "by its number"),
        ({"target": Decimal("1.5"), "amount": gbp("5")}, "by its number"),
        ({"target": Decimal("NaN"), "amount": gbp("5")}, "by its number"),
    ],
)
def test_ma459_an_amendment_that_does_not_say_which_and_how_much_is_refused(
    payload: dict[str, object], why: str
) -> None:
    with pytest.raises(KindViolation, match=why) as refused:
        check_event(ACCOUNT, built([opened()]), EventType.AMENDMENT, payload, "GBP", day=OPENED)
    assert "£" not in str(refused.value)


def test_ma459_a_closed_record_takes_an_amendment_as_it_takes_a_correction() -> None:
    closed = built([opened(), event(2, EventType.CLOSURE, {"status": "closed"}, OPENED)])
    assert closed.status is RecordStatus.CLOSED
    sent = {"target": 1, "amount": gbp("5")}
    assert check_event(ACCOUNT, closed, EventType.AMENDMENT, sent, "GBP", day=OPENED) == {
        "target": Decimal(1),
        "amount": gbp("5"),
    }
    with pytest.raises(KindViolation, match="only a correction"):
        check_event(ACCOUNT, closed, EventType.CONTRIBUTION, {"amount": gbp("5")}, "GBP", day=OPENED)


def test_ma459_whatever_is_recorded_the_view_is_the_rebuild_and_the_newest_balance() -> None:
    """300 made-up ledgers of 25 events in any order of days: the view built one event at a time equals the one
    rebuilt from nothing, no two balances share a day, and the newest is the record's figure."""
    rng = random.Random(459)  # noqa: S311 - a fixed seed, so a failure can be read again
    amendments = 0
    for _ in range(300):
        events = [opened(str(rng.choice([0, 900])))]
        while len(events) < 25:
            seq, amount = len(events) + 1, str(rng.randint(1, 99_999) / Decimal(100))
            day = date(2026, 1, 1) + timedelta(days=rng.randint(0, 40))
            match rng.choice(["paid", "taken", "balance", "corrected", "amended", "amended"]):
                case "paid":
                    events.append(paid(seq, amount, day))
                case "taken":
                    events.append(paid(seq, amount, day, EventType.WITHDRAWAL))
                case "balance":
                    events.append(balance(seq, amount, day))
                case "corrected":
                    events.append(corrected(seq, amount, OPENED + timedelta(days=rng.randint(0, 5))))
                case _:
                    target = rng.choice(entries(events)).seq
                    try:
                        check_amendment(entries(events), target, day)
                    except KindViolation:
                        continue
                    events.append(amended(seq, target, amount, day))
                    amendments += 1
        state, standing = built(events), entries(events)
        assert state == fold(ACCOUNT, events)
        days = [e.day for e in standing if e.is_balance]
        assert len(set(days)) == len(days)
        newest = newest_balance(standing)
        assert newest is not None
        assert (state.value.amount, state.as_of, state.figure_seq) == (newest.amount, newest.day, newest.set_by)
    assert amendments > 1000
