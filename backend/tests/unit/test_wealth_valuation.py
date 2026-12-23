"""MA-27: the valuation library. Each event type is checked against its kind, and a record's state is the fold of its
events: built one event at a time as they are written, and rebuilt from nothing, the two always the same."""

from datetime import date, timedelta
from decimal import Decimal

import pytest

from mypaisa_agent.domain.kinds import EventType, FieldSpec, FieldType, KindSpec, KindViolation
from mypaisa_agent.domain.records import Event, EventSource, RecordState, RecordStatus
from mypaisa_agent.wealth.valuation import apply, check_date, check_event, check_kind, fold, opening_payload
from tests.household import DAY0, FIXED_DEPOSIT, SAVINGS, T0, gbp, money


def event(seq: int, event_type: EventType, payload: dict[str, object], day: date = DAY0, rid: str = "r1") -> Event:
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


def opened_savings(value: str = "2050.00", day: date = DAY0) -> Event:
    return event(1, EventType.OPENING, {"institution": "Monzo", "value": gbp(value)}, day)


def opened_deposit() -> Event:
    payload = opening_payload(
        FIXED_DEPOSIT,
        {"principal": money("100000", "INR"), "rate": Decimal("7.25"), "maturity_date": "2028-03-31"},
        None,
        "INR",
    )
    return event(1, EventType.OPENING, dict(payload), date(2025, 3, 31))


def incremental(spec: KindSpec, events: list[Event]) -> RecordState:
    state: RecordState | None = None
    for e in events:
        state = apply(spec, state, e)
    assert state is not None
    return state


# ---------- what a spec may combine ----------


def test_the_households_kinds_combine_only_what_the_library_has() -> None:
    check_kind(SAVINGS)
    check_kind(FIXED_DEPOSIT)


def test_a_last_figure_kind_takes_a_maturity_only_when_it_carries_a_maturity_date() -> None:
    """MA-110 reverses MA-27's `test_a_last_figure_kind_cannot_take_a_maturity` for the kinds that carry a maturity
    date (Arun's answer A5, 11 Dec 2026: "Status matured"): their maturity marks the record matured and keeps its last
    figure, the maturity value. A last_figure kind with no maturity date, or with one that is not a date, still
    refuses it."""
    no_date = SAVINGS.model_copy(update={"events": (EventType.OPENING, EventType.VALUATION, EventType.MATURITY)})
    with pytest.raises(KindViolation, match="does not handle maturity"):
        check_kind(no_date)
    as_text = no_date.model_copy(
        update={"fields": (*SAVINGS.fields, FieldSpec(name="maturity_date", type=FieldType.TEXT))}
    )
    with pytest.raises(KindViolation, match="does not handle maturity"):
        check_kind(as_text)
    deposit = no_date.model_copy(
        update={"fields": (*SAVINGS.fields, FieldSpec(name="maturity_date", type=FieldType.DATE))}
    )
    check_kind(deposit)
    matured_on = DAY0 + timedelta(days=30)
    opened = opened_savings("2050.00")
    assert (
        check_event(deposit, apply(deposit, None, opened), EventType.MATURITY, {}, "GBP", day=date(2026, 12, 2)) == {}
    )
    valued = event(2, EventType.VALUATION, {"value": gbp("2100.00")}, matured_on)
    state = fold(deposit, [opened, valued, event(3, EventType.MATURITY, {}, matured_on)])
    assert state.status is RecordStatus.MATURED
    assert (state.value, state.as_of, state.figure_seq) == (gbp("2100.00"), matured_on, 2)
    with pytest.raises(KindViolation, match="only a correction"):
        check_event(deposit, state, EventType.VALUATION, {"value": gbp("1.00")}, "GBP", day=date(2026, 12, 2))


def test_a_fixed_maturity_kind_declares_its_principal_rate_and_maturity_date() -> None:
    no_rate = FIXED_DEPOSIT.model_copy(update={"fields": tuple(f for f in FIXED_DEPOSIT.fields if f.name != "rate")})
    with pytest.raises(KindViolation, match="named rate"):
        check_kind(no_rate)
    optional = FIXED_DEPOSIT.model_copy(
        update={"fields": (FieldSpec(name="principal", type=FieldType.MONEY), *FIXED_DEPOSIT.fields[1:])}
    )
    with pytest.raises(KindViolation, match="named principal"):
        check_kind(optional)


def test_a_kind_that_takes_a_rate_change_has_a_rate() -> None:
    spec = SAVINGS.model_copy(update={"fields": SAVINGS.fields[:1]})
    with pytest.raises(KindViolation, match="rate field"):
        check_kind(spec)


# ---------- the opening ----------


def test_a_last_figure_record_opens_with_its_figure() -> None:
    assert opening_payload(SAVINGS, {"institution": "Monzo"}, gbp("1"), "GBP") == {
        "institution": "Monzo",
        "value": gbp("1"),
    }
    with pytest.raises(KindViolation, match="opens with its figure"):
        opening_payload(SAVINGS, {"institution": "Monzo"}, None, "GBP")
    with pytest.raises(KindViolation, match="held in GBP"):
        opening_payload(SAVINGS, {"institution": "Monzo"}, money("1", "INR"), "GBP")


def test_a_deposit_opens_at_its_principal() -> None:
    state = apply(FIXED_DEPOSIT, None, opened_deposit())
    assert state.value == money("100000", "INR")
    assert state.as_of == date(2025, 3, 31)
    assert state.figure_seq is None
    assert state.attrs["maturity_date"] == "2028-03-31"


def test_the_first_event_is_the_opening_at_seq_1() -> None:
    with pytest.raises(ValueError, match="opening"):
        apply(SAVINGS, None, event(1, EventType.VALUATION, {"value": gbp("1")}))
    with pytest.raises(ValueError, match="opening"):
        apply(SAVINGS, None, event(2, EventType.OPENING, {"value": gbp("1")}))
    with pytest.raises(ValueError, match="carries its figure"):
        apply(SAVINGS, None, event(1, EventType.OPENING, {"institution": "Monzo"}))


def test_a_deposit_whose_principal_is_not_money_cannot_be_folded() -> None:
    with pytest.raises(TypeError, match="principal"):
        apply(FIXED_DEPOSIT, None, event(1, EventType.OPENING, {"principal": "lots"}))


# ---------- checking an event ----------


@pytest.fixture
def savings() -> RecordState:
    return apply(SAVINGS, None, opened_savings())


def test_an_event_the_kind_does_not_take_is_refused(savings: RecordState) -> None:
    with pytest.raises(KindViolation, match="does not take maturity"):
        check_event(SAVINGS, savings, EventType.MATURITY, {}, "GBP", day=date(2026, 12, 2))
    with pytest.raises(KindViolation, match="opens once"):
        check_event(SAVINGS, savings, EventType.OPENING, {"value": gbp("1")}, "GBP", day=date(2026, 12, 2))


@pytest.mark.parametrize(
    ("event_type", "payload", "says"),
    [
        (EventType.VALUATION, {}, "needs value"),
        (EventType.VALUATION, {"value": gbp("1"), "extra": "x"}, "takes no extra"),
        (EventType.VALUATION, {"value": Decimal(1)}, "money in GBP"),
        (EventType.CORRECTION, {"field": 5, "value": gbp("1")}, "names its field"),
        (EventType.CORRECTION, {"field": "colour", "value": "blue"}, "no field colour"),
        (EventType.CORRECTION, {"field": "opened_on", "value": "2024-01-01"}, "not corrected in place"),
        (EventType.CORRECTION, {"field": "rate", "value": Decimal(101)}, "0 to 100"),
        (EventType.FEE, {"amount": gbp("0")}, "more than zero"),
        (EventType.FEE, {"amount": money("1", "INR")}, "held in GBP"),
        (EventType.BUY, {"amount": gbp("1"), "units": Decimal(0)}, "units"),
        (EventType.BUY, {"amount": gbp("1"), "units": True}, "units"),
        (EventType.FEE, {"amount": gbp("1"), "note": 5}, "note"),
        (EventType.VALUATION, {"value": gbp("1"), "note": 5}, "a note is text"),
        (EventType.VALUATION, {"value": gbp("1"), "note": "n" * 501}, "at most 500"),
        (EventType.BALANCE_CHECKPOINT, {"value": gbp("1"), "note": "a statement"}, "takes no note"),
        (EventType.CLOSURE, {"status": "deleted"}, "closed or sold"),
        (EventType.RATE_CHANGE, {"rate": "high"}, "a number"),
    ],
)
def test_a_payload_that_does_not_fit_is_refused(
    savings: RecordState, event_type: EventType, payload: dict[str, object], says: str
) -> None:
    with pytest.raises(KindViolation, match=says):
        check_event(SAVINGS, savings, event_type, payload, "GBP", day=date(2026, 12, 2))


def test_payloads_that_fit_come_back_in_their_stored_shapes(savings: RecordState) -> None:
    assert check_event(
        SAVINGS, savings, EventType.CORRECTION, {"field": "rate", "value": 5}, "GBP", day=date(2026, 12, 2)
    ) == {
        "field": "rate",
        "value": Decimal(5),
    }
    assert check_event(
        SAVINGS, savings, EventType.CORRECTION, {"field": "value", "value": gbp("9")}, "GBP", day=date(2026, 12, 2)
    ) == {
        "field": "value",
        "value": gbp("9"),
    }
    assert check_event(
        SAVINGS,
        savings,
        EventType.BUY,
        {"amount": gbp("10"), "units": 3, "note": "monthly"},
        "GBP",
        day=date(2026, 12, 2),
    ) == {"amount": gbp("10"), "units": Decimal(3), "note": "monthly"}
    assert check_event(
        SAVINGS, savings, EventType.RATE_CHANGE, {"rate": Decimal("4.5")}, "GBP", day=date(2026, 12, 2)
    ) == {"rate": Decimal("4.5")}
    assert check_event(SAVINGS, savings, EventType.CLOSURE, {"status": "sold"}, "GBP", day=date(2026, 12, 2)) == {
        "status": "sold"
    }
    deposit = apply(FIXED_DEPOSIT, None, opened_deposit())
    assert check_event(FIXED_DEPOSIT, deposit, EventType.MATURITY, {}, "INR", day=date(2026, 12, 2)) == {}


def test_ma217_a_valuation_says_what_it_was_and_the_fold_reads_only_its_figure(savings: RecordState) -> None:
    """MA-217 (Arun's Q1 b): a valuation takes an optional note, text of at most 500 characters, stored as sent; the
    fold leaves the state as the same valuation with no note leaves it."""
    noted: dict[str, object] = {"value": gbp("2100.00"), "note": "n" * 500}
    assert check_event(SAVINGS, savings, EventType.VALUATION, noted, "GBP", day=date(2026, 12, 2)) == noted
    assert check_event(SAVINGS, savings, EventType.VALUATION, {"value": gbp("1")}, "GBP", day=date(2026, 12, 2)) == {
        "value": gbp("1")
    }
    with_note = fold(SAVINGS, [opened_savings(), event(2, EventType.VALUATION, noted)])
    without = fold(SAVINGS, [opened_savings(), event(2, EventType.VALUATION, {"value": gbp("2100.00")})])
    assert with_note == without
    assert "note" not in with_note.attrs


def test_a_rate_change_on_a_kind_written_without_a_rate_is_refused(savings: RecordState) -> None:
    spec = SAVINGS.model_copy(update={"fields": SAVINGS.fields[:1]})  # what check_kind now refuses
    with pytest.raises(KindViolation, match="has no rate"):
        check_event(spec, savings, EventType.RATE_CHANGE, {"rate": Decimal(1)}, "GBP", day=date(2026, 12, 2))


def test_a_closed_record_takes_only_a_correction(savings: RecordState) -> None:
    closed = savings.model_copy(update={"status": RecordStatus.CLOSED})
    with pytest.raises(KindViolation, match="only a correction"):
        check_event(SAVINGS, closed, EventType.VALUATION, {"value": gbp("1")}, "GBP", day=date(2026, 12, 2))
    assert check_event(
        SAVINGS, closed, EventType.CORRECTION, {"field": "institution", "value": "Chase"}, "GBP", day=date(2026, 12, 2)
    )


# ---------- the fold: last_figure ----------


def test_the_latest_dated_figure_wins_whatever_order_it_was_recorded_in() -> None:
    events = [
        opened_savings("100.00", date(2026, 1, 1)),
        event(2, EventType.VALUATION, {"value": gbp("300.00")}, date(2026, 3, 1)),
        event(3, EventType.VALUATION, {"value": gbp("200.00")}, date(2026, 2, 1)),  # back-dated: history only
        event(4, EventType.BALANCE_CHECKPOINT, {"value": gbp("310.00")}, date(2026, 3, 1)),  # same day, later
    ]
    state = fold(SAVINGS, events)
    assert (state.value, state.as_of, state.figure_seq, state.seq) == (gbp("310.00"), date(2026, 3, 1), 4, 4)


def test_money_moving_is_kept_and_moves_no_figure_until_the_next_one() -> None:
    events = [
        opened_savings("100.00"),
        event(2, EventType.CONTRIBUTION, {"amount": gbp("50.00")}),
        event(3, EventType.FEE, {"amount": gbp("1.00")}),
    ]
    assert fold(SAVINGS, events).value == gbp("100.00")


def test_a_correction_appends_and_wins_and_the_old_figure_stays_in_the_history() -> None:
    opening = opened_savings("2050.00")
    fixed = event(2, EventType.CORRECTION, {"field": "value", "value": gbp("2005.00")})
    state = fold(SAVINGS, [opening, fixed])
    assert state.value == gbp("2005.00")
    assert opening.payload["value"] == gbp("2050.00")


def test_a_correction_of_a_field_changes_the_attributes_not_the_figure() -> None:
    state = fold(
        SAVINGS,
        [opened_savings(), event(2, EventType.CORRECTION, {"field": "institution", "value": "Chase"})],
    )
    assert state.attrs["institution"] == "Chase"
    assert state.value == gbp("2050.00")


def test_a_rate_change_and_a_closure() -> None:
    state = fold(
        SAVINGS,
        [
            opened_savings(),
            event(2, EventType.RATE_CHANGE, {"rate": Decimal("4.5")}),
            event(3, EventType.CLOSURE, {"status": "closed"}),
        ],
    )
    assert state.attrs["rate"] == Decimal("4.5")
    assert state.status is RecordStatus.CLOSED


# ---------- the fold: fixed_maturity ----------


def test_a_deposit_follows_its_principal_until_a_figure_is_recorded_then_the_figure_wins() -> None:
    events = [
        opened_deposit(),
        event(2, EventType.CORRECTION, {"field": "principal", "value": money("120000", "INR")}, date(2025, 4, 1)),
        event(3, EventType.INTEREST, {"amount": money("2000", "INR")}, date(2025, 6, 30)),
        event(4, EventType.VALUATION, {"value": money("125000", "INR")}, date(2025, 12, 31)),
        event(5, EventType.CORRECTION, {"field": "principal", "value": money("1", "INR")}, date(2026, 1, 1)),
        event(6, EventType.MATURITY, {}, date(2028, 3, 31)),
    ]
    states = [fold(FIXED_DEPOSIT, events[: i + 1]) for i in range(len(events))]
    assert [s.value for s in states] == [
        money("100000", "INR"),
        money("120000", "INR"),
        money("120000", "INR"),
        money("125000", "INR"),
        money("125000", "INR"),  # a figure was recorded: the principal no longer moves it
        money("125000", "INR"),
    ]
    assert states[1].as_of == date(2025, 4, 1)
    assert states[-1].status is RecordStatus.MATURED
    assert states[-1].attrs["principal"] == money("1", "INR")


# ---------- built as written equals rebuilt from nothing ----------


def test_the_view_built_event_by_event_is_the_view_rebuilt_from_nothing() -> None:
    events = [
        opened_savings("100.00", date(2026, 1, 1)),
        event(2, EventType.CONTRIBUTION, {"amount": gbp("50.00")}, date(2026, 1, 5)),
        event(3, EventType.VALUATION, {"value": gbp("160.00")}, date(2026, 2, 1)),
        event(4, EventType.CORRECTION, {"field": "rate", "value": Decimal("4.4")}, date(2026, 2, 2)),
        event(5, EventType.VALUATION, {"value": gbp("120.00")}, date(2026, 1, 15)),
        event(6, EventType.CORRECTION, {"field": "value", "value": gbp("161.00")}, date(2026, 2, 1)),
    ]
    shuffled = [events[i] for i in (3, 0, 5, 1, 4, 2)]
    assert incremental(SAVINGS, events) == fold(SAVINGS, shuffled)


def test_an_event_out_of_order_or_from_another_record_is_refused() -> None:
    opened = apply(SAVINGS, None, opened_savings())
    with pytest.raises(ValueError, match="does not follow"):
        apply(SAVINGS, opened, event(3, EventType.FEE, {"amount": gbp("1")}))
    with pytest.raises(ValueError, match="does not follow"):
        apply(SAVINGS, opened, event(2, EventType.FEE, {"amount": gbp("1")}, rid="r2"))
    with pytest.raises(ValueError, match="opens once"):
        apply(SAVINGS, opened, event(2, EventType.OPENING, {"value": gbp("1")}))
    with pytest.raises(ValueError, match="at least its opening"):
        fold(SAVINGS, [])


# ---------- dates (MA-27 review): nothing in the future or before the opening; figures and rates by date ----------


def test_an_event_is_dated_no_later_than_today_and_no_earlier_than_the_opening() -> None:
    check_date(DAY0, today=DAY0, opened_on=DAY0)
    with pytest.raises(KindViolation, match="never in the future"):
        check_date(DAY0 + timedelta(days=1), today=DAY0)
    with pytest.raises(KindViolation, match="never in the future"):
        check_date(date(2062, 1, 1), today=DAY0, opened_on=date(2020, 1, 1))
    with pytest.raises(KindViolation, match="on or after its record's opening"):
        check_date(DAY0 - timedelta(days=1), today=DAY0, opened_on=DAY0)


def test_the_fold_refuses_an_event_dated_before_the_opening() -> None:
    opened = apply(SAVINGS, None, opened_savings("100.00", date(2026, 6, 1)))
    assert (opened.opened_on, opened.attrs_as_of) == (date(2026, 6, 1), {"institution": date(2026, 6, 1)})
    with pytest.raises(ValueError, match="before its record's opening"):
        apply(SAVINGS, opened, event(2, EventType.FEE, {"amount": gbp("1")}, date(2026, 5, 31)))


def test_a_correction_of_the_figure_wins_whatever_its_date_and_keeps_the_later_as_of() -> None:
    events = [
        opened_savings("100.00", date(2026, 1, 1)),
        event(2, EventType.VALUATION, {"value": gbp("300.00")}, date(2026, 3, 1)),
        event(3, EventType.CORRECTION, {"field": "value", "value": gbp("290.00")}, date(2026, 2, 1)),
    ]
    state = fold(SAVINGS, events)
    assert (state.value, state.as_of, state.figure_seq) == (gbp("290.00"), date(2026, 3, 1), 3)
    later = fold(SAVINGS, [*events, event(4, EventType.VALUATION, {"value": gbp("1.00")}, date(2026, 2, 15))])
    assert (later.value, later.figure_seq) == (gbp("290.00"), 3)  # a dated figure before as_of still loses
    ahead = fold(SAVINGS, [*events[:2], event(3, EventType.CORRECTION, {"field": "value", "value": gbp("5.00")})])
    assert (ahead.value, ahead.as_of) == (gbp("5.00"), DAY0)


def test_a_back_dated_rate_change_is_kept_and_moves_nothing_and_a_later_one_moves_the_rate() -> None:
    opening = event(
        1, EventType.OPENING, {"institution": "Monzo", "rate": Decimal(4), "value": gbp("1")}, date(2026, 1, 1)
    )
    later = event(2, EventType.RATE_CHANGE, {"rate": Decimal("4.5")}, date(2026, 6, 1))
    back = event(3, EventType.RATE_CHANGE, {"rate": Decimal(3)}, date(2026, 3, 1))
    same_day = event(4, EventType.RATE_CHANGE, {"rate": Decimal("4.7")}, date(2026, 6, 1))
    states = [fold(SAVINGS, [opening, later, back, same_day][: i + 1]) for i in range(4)]
    assert [s.attrs["rate"] for s in states] == [Decimal(4), Decimal("4.5"), Decimal("4.5"), Decimal("4.7")]
    assert [s.attrs_as_of["rate"] for s in states] == [date(2026, 1, 1), *[date(2026, 6, 1)] * 3]
    assert incremental(SAVINGS, [opening, later, back, same_day]) == states[-1]


def test_a_correction_of_a_field_always_applies_and_dates_it_at_the_later_of_the_two() -> None:
    opening = event(
        1, EventType.OPENING, {"institution": "Monzo", "rate": Decimal(4), "value": gbp("1")}, date(2026, 1, 1)
    )
    raised = event(2, EventType.RATE_CHANGE, {"rate": Decimal(5)}, date(2026, 6, 1))
    fixed = event(3, EventType.CORRECTION, {"field": "rate", "value": Decimal("4.9")}, date(2026, 2, 1))
    state = fold(SAVINGS, [opening, raised, fixed])
    assert (state.attrs["rate"], state.attrs_as_of["rate"]) == (Decimal("4.9"), date(2026, 6, 1))
    unset = fold(
        SAVINGS,
        [
            opened_savings("1.00", date(2026, 1, 1)),
            event(2, EventType.RATE_CHANGE, {"rate": Decimal(2)}, date(2026, 1, 1)),
        ],
    )
    assert (unset.attrs["rate"], unset.attrs_as_of["rate"]) == (Decimal(2), date(2026, 1, 1))
    named = fold(
        SAVINGS,
        [
            opened_savings("1.00", date(2026, 1, 1)),
            event(2, EventType.CORRECTION, {"field": "rate", "value": Decimal(3)}, date(2026, 4, 1)),
        ],
    )
    assert named.attrs_as_of["rate"] == date(2026, 4, 1)


def test_units_the_table_cannot_store_are_refused(savings: RecordState) -> None:
    with pytest.raises(KindViolation, match="38 significant digits"):
        check_event(
            SAVINGS,
            savings,
            EventType.BUY,
            {"amount": gbp("1"), "units": Decimal("1." + "1" * 38)},
            "GBP",
            day=date(2026, 12, 2),
        )
