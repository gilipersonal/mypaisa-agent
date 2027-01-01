"""MA-459 (docs/backend/investments-design.md §9.2): which figures a correction in place may name, the day each is
dated, what each may become, and the event it makes. Every figure here is made up."""

from datetime import date, timedelta
from decimal import Decimal

import pytest

from mypaisa_agent.domain.kinds import AttrValue, EventType, FieldType, KindSpec, KindViolation
from mypaisa_agent.domain.money import Money
from mypaisa_agent.domain.records import Event, EventSource, RecordState, RecordStatus
from mypaisa_agent.seed.catalogue import load_catalogue, newest
from mypaisa_agent.wealth.corrections import (
    ALIASES,
    FIRST_DAY,
    LAST_DAY,
    NEVER,
    Figure,
    FigureFollows,
    NotCorrectable,
    current_text,
    draft_of,
    figure_of,
    reads_ledger,
    value_for,
)
from mypaisa_agent.wealth.valuation import fold
from tests.household import T0, gbp, money

SPECS = newest(load_catalogue())
ACCOUNT = SPECS["investment_account"]
TODAY = date(2026, 12, 21)
OPENED = date(2026, 6, 1)
AS_OF = date(2026, 12, 5)


def state_of(**changes: object) -> RecordState:
    fields: dict[str, object] = {
        "record_id": "made_up",
        "value": gbp("2050"),
        "as_of": AS_OF,
        "status": RecordStatus.OPEN,
        "attrs": {"name": "Made up"},
        "seq": 3,
        "opened_on": OPENED,
        "attrs_as_of": {"name": OPENED},
    }
    return RecordState.model_validate(fields | changes)


def event(seq: int, kind: EventType, day: date, **payload: AttrValue) -> Event:
    return Event(
        record_id="made_up",
        seq=seq,
        type=kind,
        effective_date=day,
        payload=payload,
        source=EventSource.CHAT,
        actor="arun",
        recorded_at=T0,
    )


# an account opened with a balance, a payment before the opening, and a later balance
LEDGER = (
    event(1, EventType.OPENING, OPENED, name="Made up", value=gbp("1000")),
    event(2, EventType.CONTRIBUTION, date(2025, 3, 4), amount=gbp("500")),
    event(3, EventType.VALUATION, AS_OF, value=gbp("1700.50")),
)
ACCOUNT_STATE = fold(ACCOUNT, LEDGER)


def text_figure(name: str = "held_with") -> Figure:
    return Figure(FieldType.TEXT, name, None, OPENED)


# ---------- which figure ----------


@pytest.mark.parametrize("kind", ["property", "cash", "savings_account"])
def test_ma459_value_is_corrected_on_a_home_and_cash_on_the_figure_s_own_day(kind: str) -> None:
    figure = figure_of(SPECS[kind], state_of(), "value")
    assert figure == Figure(FieldType.MONEY, "value", gbp("2050"), AS_OF)
    draft = draft_of(figure, gbp("2100"), "GBP")
    assert (draft.type, draft.effective_date, draft.source) == (EventType.CORRECTION, AS_OF, EventSource.INLINE_EDIT)
    assert draft.payload == {"field": "value", "value": gbp("2100")}


@pytest.mark.parametrize(
    "kind",
    [
        k
        for k, s in SPECS.items()
        if (s.grouping.class_name not in {"property", "pensions", "cash"} and k != "investment_account")
        or k == "property_under_construction"
    ],
)
def test_ma459_value_is_not_corrected_on_any_other_kind(kind: str) -> None:
    with pytest.raises(NotCorrectable):
        figure_of(SPECS[kind], state_of(), "value")


def test_ma459_value_on_an_account_amends_the_balance_in_force_on_its_own_day() -> None:
    figure = figure_of(ACCOUNT, ACCOUNT_STATE, "value", LEDGER)
    assert (figure.stands, figure.day) == (gbp("1700.50"), AS_OF)
    draft = draft_of(figure, gbp("1712.37"), "GBP")
    assert (draft.type, draft.effective_date) == (EventType.AMENDMENT, AS_OF)
    assert draft.payload == {"target": 3, "amount": gbp("1712.37")}


@pytest.mark.parametrize("kind", ["workplace_pension", "sipp", "nps"])
def test_ma471_ac1_value_on_a_pension_amends_its_newest_value_on_its_own_day(kind: str) -> None:
    """A pension lists its values by date, as an account does its balances: the pencil on the value corrects the newest
    of them, and leaves the older ones as they are."""
    draft = draft_of(figure_of(SPECS[kind], ACCOUNT_STATE, "value", LEDGER), gbp("1712.37"), "GBP")
    assert (draft.type, draft.effective_date) == (EventType.AMENDMENT, AS_OF)
    assert draft.payload == {"target": 3, "amount": gbp("1712.37")}


def test_ma459_a_payment_s_amount_keeps_its_day_and_its_day_keeps_its_amount() -> None:
    amount = figure_of(ACCOUNT, ACCOUNT_STATE, "event.2.amount", LEDGER)
    draft = draft_of(amount, gbp("512.37"), "GBP")
    assert (draft.effective_date, draft.payload) == (date(2025, 3, 4), {"target": 2, "amount": gbp("512.37")})
    day = figure_of(ACCOUNT, ACCOUNT_STATE, "event.2.day", LEDGER)
    assert current_text(day.type, day.stands) == "2025-03-04"
    draft = draft_of(day, "2025-04-03", "GBP")
    assert (draft.effective_date, draft.payload) == (date(2025, 4, 3), {"target": 2, "amount": gbp("500")})


@pytest.mark.parametrize(
    "field",
    [
        "event.4.amount",  # past the ledger
        "event.0.amount",
        "event.02.amount",
        "event.-2.amount",
        "event.2",
        "event.2.type",
        "event.2.amount.x",
        "event.2.amount\n",
        "event.\u0662.amount",  # an Arabic-Indic 2
        "event.99999999999999999999.amount",
    ],
)
def test_ma459_an_entry_that_does_not_stand_or_is_not_named_so_is_not_correctable(field: str) -> None:
    with pytest.raises(NotCorrectable):
        figure_of(ACCOUNT, ACCOUNT_STATE, field, LEDGER)


def test_ma459_a_balance_replaced_on_its_day_no_longer_stands() -> None:
    events = (*LEDGER, event(4, EventType.VALUATION, AS_OF, value=gbp("1800")))
    with pytest.raises(NotCorrectable):
        figure_of(ACCOUNT, fold(ACCOUNT, events), "event.3.amount", events)


def test_ma459_no_entry_is_corrected_on_a_kind_that_takes_no_amendment() -> None:
    for spec in SPECS.values():
        if spec.accepts(EventType.AMENDMENT):
            continue
        assert not reads_ledger(spec, "event.2.amount"), spec.kind
        assert not reads_ledger(spec, "value"), spec.kind
        with pytest.raises(NotCorrectable):
            figure_of(spec, state_of(), "event.2.amount", LEDGER)
    assert [reads_ledger(ACCOUNT, f) for f in ("value", "event.2.day", "invested")] == [True, True, False]


def everything_named() -> list[tuple[KindSpec, str]]:
    return [(s, f.name) for s in SPECS.values() for f in s.fields]


def test_ma459_only_a_field_the_kind_marks_editable_is_taken_and_never_a_file_or_the_parts() -> None:
    for spec, name in everything_named():
        held = spec.field(name)
        assert held is not None
        try:
            figure = figure_of(spec, state_of(), name)
        except FigureFollows:
            assert held.editable, (spec.kind, name)
            continue
        except NotCorrectable:
            assert not held.editable or name in NEVER, (spec.kind, name)
            continue
        assert held.editable, (spec.kind, name)
        assert name not in NEVER
        assert (figure.name, figure.type) == (name, held.type)


@pytest.mark.parametrize(
    "field",
    [
        "",
        "owners",
        "status",
        "kind",
        "kind_version",
        "ccy",
        "currency",
        "country",
        "attrs",
        "as_of",
        "parent_id",
        "record_id",
        "version",
        "field",
        "note",
        "amount",
        "__class__",
        "attrs.rate",
        "details_from",
        "inside",
        "name",
    ],
)
def test_ma459_nothing_else_about_a_record_can_be_named(field: str) -> None:
    for spec in SPECS.values():
        with pytest.raises(NotCorrectable):
            figure_of(spec, state_of(), field)


def test_ma459_bought_is_bought_for_and_a_kind_without_the_field_does_not_take_the_name() -> None:
    state = state_of(attrs={"bought_for": gbp("330000")}, attrs_as_of={"bought_for": date(2026, 7, 1)})
    figure = figure_of(SPECS["property"], state, "bought")
    assert figure == Figure(FieldType.MONEY, "bought_for", gbp("330000"), date(2026, 7, 1))
    for alias in ALIASES:
        with pytest.raises(NotCorrectable):
            figure_of(SPECS["cash"], state_of(), alias)


def test_ma459_a_field_s_correction_is_dated_the_field_s_own_day_or_the_opening_where_it_has_none() -> None:
    state = state_of(attrs={"rate": Decimal("4.1")}, attrs_as_of={"rate": date(2026, 9, 9)})
    assert figure_of(SPECS["cash"], state, "rate").day == date(2026, 9, 9)
    assert figure_of(SPECS["cash"], state, "nominee").day == OPENED


# ---------- held back ----------


HOLDINGS = [k for k, s in SPECS.items() if s.field("units_held") is not None]


@pytest.mark.parametrize("kind", HOLDINGS)
@pytest.mark.parametrize("field", ["units", "units_held"])
def test_ma459_a_holding_s_units_are_held_back_by_either_name(kind: str, field: str) -> None:
    with pytest.raises(FigureFollows, match="follows the units"):
        figure_of(SPECS[kind], state_of(attrs={"units_held": Decimal(12)}), field)


def test_ma459_an_mis_holds_back_its_principal_alone() -> None:
    with pytest.raises(FigureFollows, match="follows the principal"):
        figure_of(SPECS["mis"], state_of(), "principal")
    for field in ("rate", "opened", "maturity_date"):
        assert figure_of(SPECS["mis"], state_of(), field).name == field


def test_ma459_a_compounding_deposit_holds_back_its_terms_and_another_does_not() -> None:
    compounding = state_of(attrs={"compounding": "quarterly"})
    for field in ("principal", "rate", "opened", "maturity_date"):
        with pytest.raises(FigureFollows, match="deposit's terms"):
            figure_of(SPECS["fixed_deposit"], compounding, field)
        assert figure_of(SPECS["fixed_deposit"], state_of(), field).name == field
    assert figure_of(SPECS["fixed_deposit"], compounding, "nominee").name == "nominee"


# ---------- a figure as a correction sends it ----------


@pytest.mark.parametrize(
    ("kind", "stands", "text"),
    [
        (FieldType.MONEY, gbp("415000.00"), "415000"),
        (FieldType.MONEY, gbp("500.50"), "500.5"),
        (FieldType.RATE, Decimal("4.390"), "4.39"),
        (FieldType.RATE, Decimal("4.385"), "4.39"),
        (FieldType.RATE, None, "0"),
        (FieldType.DATE, "2026-12-05", "2026-12-05"),
        (FieldType.DATE, None, ""),
        (FieldType.TEXT, "Elm Invest", "Elm Invest"),
        (FieldType.TEXT, None, ""),
    ],
)
def test_ma459_current_text_is_the_figure_as_its_pencil_shows_it(
    kind: FieldType, stands: AttrValue | None, text: str
) -> None:
    assert current_text(kind, stands) == text


# ---------- what it may become ----------


MONEY = Figure(FieldType.MONEY, "value", gbp("1"), AS_OF)
RATE = Figure(FieldType.RATE, "rate", None, AS_OF)


@pytest.mark.parametrize("typed", ["0.01", "512.37", "512.3", "0512", "999999999999.99"])
def test_ma459_an_amount_above_zero_is_taken_in_the_record_s_currency(typed: str) -> None:
    taken = value_for(MONEY, typed, state_of(value=money("1", "INR")), TODAY)
    assert taken == Money(amount=Decimal(typed), currency="INR")


@pytest.mark.parametrize(
    "typed",
    [
        "",
        " ",
        "0",
        "0.00",
        "-1",
        "+1",
        "1.",
        ".5",
        "1.005",
        "1,000",
        "1_000",
        "1e3",
        "NaN",
        "Infinity",
        " 1",
        "1\n",
        "\u0661",  # an Arabic-Indic 1
        "\uff11",  # a fullwidth 1
        "£5",
        "0x10",
        "1000000000000",
        "9" * 400,
    ],
)
def test_ma459_an_amount_written_any_other_way_is_refused(typed: str) -> None:
    with pytest.raises(KindViolation, match="above zero"):
        value_for(MONEY, typed, state_of(), TODAY)


@pytest.mark.parametrize("typed", ["0", "4.39", "100", "100.00"])
def test_ma459_a_rate_from_0_to_100_is_taken(typed: str) -> None:
    assert value_for(RATE, typed, state_of(), TODAY) == Decimal(typed)


@pytest.mark.parametrize("typed", ["", "100.01", "101", "4.395", "-1", "4%", "NaN", "1e1", "\u0664"])
def test_ma459_a_rate_written_any_other_way_is_refused(typed: str) -> None:
    with pytest.raises(KindViolation, match="0 to 100"):
        value_for(RATE, typed, state_of(), TODAY)


def day_figure(name: str) -> Figure:
    return Figure(FieldType.DATE, name, None, OPENED)


@pytest.mark.parametrize("name", ["opened", "bought_on", "started"])
def test_ma459_what_has_happened_is_dated_today_or_earlier(name: str) -> None:
    assert value_for(day_figure(name), TODAY.isoformat(), state_of(), TODAY) == TODAY.isoformat()
    with pytest.raises(KindViolation, match="never in the future"):
        value_for(day_figure(name), (TODAY + timedelta(days=1)).isoformat(), state_of(), TODAY)


def test_ma459_a_payment_s_day_is_today_or_earlier() -> None:
    figure = figure_of(ACCOUNT, ACCOUNT_STATE, "event.2.day", LEDGER)
    with pytest.raises(KindViolation, match="never in the future"):
        value_for(figure, (TODAY + timedelta(days=1)).isoformat(), ACCOUNT_STATE, TODAY)


def test_ma459_a_record_opens_on_or_before_it_matures_whichever_is_corrected() -> None:
    state = state_of(attrs={"opened": "2025-01-10", "maturity_date": "2026-01-10"})
    assert value_for(day_figure("opened"), "2026-01-10", state, TODAY) == "2026-01-10"
    assert value_for(day_figure("maturity_date"), "2025-01-10", state, TODAY) == "2025-01-10"
    for name, day in (("opened", "2026-01-11"), ("maturity_date", "2025-01-09")):
        with pytest.raises(KindViolation, match="on or before the day it matures"):
            value_for(day_figure(name), day, state, TODAY)


@pytest.mark.parametrize(
    "typed", ["", "2026-02-30", "20261205", "2026-W49-6", "2026-12-5", "5 Dec 2026", "2026-12-05T00:00", "0000-01-01"]
)
def test_ma459_a_day_not_on_the_calendar_or_written_another_way_is_refused(typed: str) -> None:
    with pytest.raises(KindViolation, match="on the calendar"):
        value_for(day_figure("ends"), typed, state_of(), TODAY)


def test_ma459_a_day_past_any_record_s_is_refused_so_no_schedule_runs_off_the_calendar() -> None:
    for day in (FIRST_DAY, LAST_DAY):
        assert value_for(day_figure("ends"), day.isoformat(), state_of(), TODAY) == day.isoformat()
    for day in (FIRST_DAY - timedelta(days=1), LAST_DAY + timedelta(days=1), date.max, date.min):
        with pytest.raises(KindViolation, match="too far"):
            value_for(day_figure("ends"), day.isoformat(), state_of(), TODAY)


def test_ma459_words_are_trimmed_and_hold_one_line_of_200_characters_at_most() -> None:
    assert value_for(text_figure(), "  Elm Invest ", state_of(), TODAY) == "Elm Invest"
    assert value_for(text_figure(), "x" * 200, state_of(), TODAY) == "x" * 200
    names = "\u0905\u0915\u093e\u0936 and Zo\u00eb"
    assert value_for(text_figure("holders"), names, state_of(), TODAY) == names
    for typed in ("", "   ", "x" * 201, "a\nb", "a\x00b", "a\x1bb", "a\u2028b", "a\ud800b"):
        with pytest.raises(KindViolation, match="one line"):
            value_for(text_figure(), typed, state_of(), TODAY)


def test_ma459_an_account_number_is_6_to_34_digits_and_nothing_else() -> None:
    figure = text_figure("account_number")
    for typed in ("556677", "0" * 34):
        assert value_for(figure, typed, state_of(), TODAY) == typed
    for typed in ("55667", "0" * 35, "5566 7700", "GB29NWBK", "\u0661" * 8, "556677\n", ""):
        with pytest.raises(KindViolation, match="6 to 34 digits"):
            value_for(figure, typed, state_of(), TODAY)


def test_ma471_ac1_a_number_with_letters_on_record_is_corrected_as_it_is_written() -> None:
    """MA-459 takes digits alone, so that a letter typed for a digit is caught; a pension's number has letters in it."""
    figure = text_figure("account_number")._replace(stands="NG 4410 2277")
    for typed in ("NG 4410 2278", "HB-77120-4", "D/12345678-9", "GB29NWBK", "556677"):
        assert value_for(figure, typed, state_of(), TODAY) == typed
    refused = ("NG441", "NORTHGATE", "NG  4410", " NG4410", "NG4410 ", "NG4410\n", "NG-/4410", "NG4410<b>")
    for typed in (*refused, "N\u00c9 4410", "NG" + "0" * 33, "------", ""):
        with pytest.raises(KindViolation, match="digits or letters"):
            value_for(figure, typed, state_of(), TODAY)


# ---------- what a home is (MA-503) ----------


@pytest.mark.parametrize(
    ("typed", "kept"),
    [("house", "house"), ("Flat", "flat"), (" VILLA ", "villa"), ("pLoT\n", "plot")],
)
def test_ma503_a_home_is_one_of_its_four_words_in_any_case(typed: str, kept: str) -> None:
    figure = figure_of(SPECS["property"], state_of(), "form")
    assert figure == Figure(FieldType.TEXT, "form", None, OPENED)
    assert current_text(figure.type, figure.stands) == "", "a home told nothing yet has a pencil that is empty"
    assert value_for(figure, typed, state_of(), TODAY) == kept


@pytest.mark.parametrize(
    "typed", ["", " ", "bungalow", "apartment", "building", "silver", "flats", "flat villa", "fl\u00e4t"]
)
def test_ma503_any_other_word_is_refused_and_not_said_back(typed: str) -> None:
    figure = figure_of(SPECS["property"], state_of(), "form")
    with pytest.raises(KindViolation) as refused:
        value_for(figure, typed, state_of(), TODAY)
    assert str(refused.value) == "A home is one of these: house, flat, villa or plot."


def test_ma503_only_a_property_that_has_the_field_takes_it() -> None:
    for spec in load_catalogue():
        if (spec.kind, spec.version) == ("property", 5):
            continue
        with pytest.raises(NotCorrectable):
            figure_of(spec, state_of(), "form")
