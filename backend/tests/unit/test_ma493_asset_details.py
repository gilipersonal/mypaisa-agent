"""MA-493: three faults of an asset's details, over household-v5 and changes to it. A loan in another currency is never
taken from a value; a fund or a home that fell says so, with one sign; and a value with no valuation day says when it
went on record, a day that stays where it is. Every name and amount is made up."""

from datetime import date
from decimal import Decimal

import pytest

from mypaisa_agent.domain.asset_sheet import AssetSheet
from mypaisa_agent.domain.assets import AssetFigures
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.services.masking import mask_asset
from mypaisa_agent.wealth.asset_page import compose_asset_page
from tests.unit.test_wealth_accounts import plain
from tests.unit.test_wealth_asset_sheet import (
    FLAT,
    changed,
    chart_of,
    event,
    events_of,
    gbp,
    inr,
    on_day,
    read,
    stat,
    stats_of,
    with_history,
)
from tests.unit.test_wealth_pictures_homes import valued_at

TITLES = {"property_1": "The property", "property_2": "The property", FLAT: "The flat"}
LATER = date(2027, 2, 9)  # past the day household-v5's records went on record, Wed 2 Dec 2026


def page(a: AssetFigures, record_id: str, member: str = "akash", currency: Currency = "INR") -> AssetSheet:
    return compose_asset_page(a, read(member)[0], record_id, currency)


def picture_said(s: AssetSheet, key: str) -> str:
    assert s.picture is not None
    return next(plain(x.text) for x in s.picture.says if x.key == key)


# ---------- a loan in another currency ----------


def loan_on(record_id: str) -> str:
    """The id of the debt household-v5 has drawn against the record."""
    holdings = read()[1].figures.holdings
    return next(x.record.record_id for x in holdings if x.state.attrs.get("linked") == record_id)


def with_a_pound_loan(record_id: str) -> AssetFigures:
    loan = loan_on(record_id)
    return valued_at(changed(read()[1], loan, ccy="GBP", attrs={"sanctioned": None}), loan, gbp("21000"))


@pytest.mark.parametrize(("record_id", "stat_id"), [("property_1", "mortgage"), (FLAT, "loan")])
def test_ma493_a_loan_in_another_currency_is_in_its_own_and_no_equity_is_shown(record_id: str, stat_id: str) -> None:
    s = page(with_a_pound_loan(record_id), record_id)
    stats = stats_of(s, TITLES[record_id])
    assert stat(stats, stat_id).fig == Fig(amount=Decimal(21_000), currency="GBP")
    assert "equity" not in {x.id for x in stats.stats}
    # The picture on the same page leaves it out too.
    assert s.picture is not None
    assert "owned" not in {x.id for x in s.picture.facts}


@pytest.mark.parametrize(("record_id", "stat_id"), [("property_1", "mortgage"), (FLAT, "loan")])
def test_ma493_a_loan_in_the_records_own_currency_still_leaves_an_equity(record_id: str, stat_id: str) -> None:
    s = page(read()[1], record_id)
    stats = stats_of(s, TITLES[record_id])
    loan, equity = stat(stats, stat_id).fig, stat(stats, "equity").fig
    assert loan is not None
    assert equity == Fig(amount=s.value.amount - loan.amount, currency="INR")


def test_ma493_a_home_with_no_loan_is_still_all_equity() -> None:
    stats = stats_of(page(read()[1], "property_2"), "The property")
    assert stat(stats, "mortgage").fig == Fig(amount=Decimal(0), currency="INR")
    assert stat(stats, "equity").fig == Fig(amount=Decimal(3_570_000), currency="INR")


# ---------- a fund, or a home, below what went in ----------


def fund_gain(value: str, invested: str = "400000") -> tuple[str, Fig | None, bool | None, str]:
    a = changed(valued_at(read()[1], "ppfas", inr(value)), "ppfas", attrs={"invested": inr(invested)})
    x = stat(stats_of(page(on_day(a, LATER), "ppfas")), "gain")
    return x.label, x.fig, x.up, x.note


def rupees(n: int, pre: str | None = None) -> Fig:
    return Fig(amount=Decimal(n), currency="INR", pre=pre)


def test_ma493_a_fund_that_fell_is_a_loss_with_a_down_arrow_and_no_minus() -> None:
    assert fund_gain("350000") == ("Loss", rupees(50_000, "▼ "), False, "▼ 12.5% on what went in")


def test_ma493_a_fund_that_rose_is_still_a_gain() -> None:
    assert fund_gain("450000") == ("Gain", rupees(50_000, "▲ "), True, "▲ 12.5% on what went in")


@pytest.mark.parametrize("value", ["400000", "400000.30", "399999.70"])
def test_ma493_a_fund_level_with_what_went_in_wears_no_arrow(value: str) -> None:
    assert fund_gain(value) == ("Gain", rupees(0), None, "worth what went in")


def test_ma493_a_fund_with_nothing_paid_in_has_no_per_cent() -> None:
    assert fund_gain("5000", "0") == ("Gain", rupees(5_000, "▲ "), True, "more than what went in")
    assert fund_gain("0", "0") == ("Gain", rupees(0), None, "worth what went in")


def test_ma493_a_home_below_its_price_says_a_loss_once() -> None:
    a = changed(read()[1], "home", attrs={"bought_for": gbp("500000")})
    x = stat(stats_of(page(a, "home"), "The property"), "gain")
    fell = Fig(amount=Decimal(85_000), currency="GBP", pre="▼ ")
    assert (x.label, x.fig, x.up, x.note) == ("Loss on paper", fell, False, "▼ 17.0% on the price")


def test_ma493_a_home_at_its_price_wears_no_arrow() -> None:
    a = changed(read()[1], "home", attrs={"bought_for": gbp("415000")})
    x = stat(stats_of(page(a, "home"), "The property"), "gain")
    level = Fig(amount=Decimal(0), currency="GBP")
    assert (x.label, x.fig, x.up, x.note) == ("Gain on paper", level, None, "worth the price")


# ---------- a value with no valuation day ----------


def undated(record_id: str, day: date, **attrs: object) -> AssetFigures:
    return on_day(changed(read()[1], record_id, attrs={"valued": None, **attrs}), day)


def test_ma493_a_home_with_no_valuation_day_says_when_it_went_on_record_and_the_day_stays() -> None:
    for day in (date(2026, 12, 2), LATER, date(2028, 1, 5)):
        s = page(undated("property_2", day), "property_2")
        assert (s.value_note, s.sub) == ("on record since Wed 2 Dec", "On record since Wed 2 Dec")
        x = stat(stats_of(s, "The property"), "valued")
        assert (x.label, x.text, x.note) == ("On record since", "Wed 2 Dec", "when it was valued is not on record")
        assert [(r.id, r.title) for r in events_of(s).rows] == [("valued", "Went on record · Wed 2 Dec 2026")]
        assert picture_said(s, "value") == "It went on record at 3570000 INR on Wed 2 Dec 2026."


def test_ma493_a_flat_being_built_with_no_valuation_day_says_the_same() -> None:
    for day in (date(2026, 12, 2), LATER):
        s = page(undated(FLAT, day), FLAT)
        assert s.value_note == "on record since Wed 2 Dec 2026"
        x = stat(stats_of(s, "The flat"), "valued")
        assert (x.label, x.text, x.note) == ("On record since", "Wed 2 Dec", "when it was valued is not on record")
        assert [r.title for r in events_of(s).rows] == ["Went on record · Wed 2 Dec 2026"]
        assert picture_said(s, "value") == "The whole flat went on record at 3413684 INR on Wed 2 Dec 2026."


@pytest.mark.parametrize("record_id", ["property_2", FLAT])
def test_ma493_an_undated_value_still_says_when_its_next_valuation_is_due(record_id: str) -> None:
    s = page(undated(record_id, LATER, valuation_due="2027-01-04"), record_id)
    x = stat(stats_of(s, TITLES[record_id]), "valued")
    assert (x.label, x.text, x.note) == ("On record since", "Wed 2 Dec", "overdue since Mon 4 Jan")


def test_ma493_an_undated_value_and_a_price_are_still_one_value_on_record() -> None:
    a = undated("home", LATER)
    s = page(with_history(a, "home", a.history["home"][:1]), "home")  # its opening alone, with no valuation after it
    assert s.sections[0].kind == "single"


def test_ma493_a_valuation_event_gives_the_day_and_draws_the_chart() -> None:
    a = undated("property_2", LATER, bought_for=inr("2500000"), bought_on="2019-07-01")
    valued = event("property_2", 9, EventType.VALUATION, date(2027, 1, 20), value=inr("3570000"))
    s = page(with_history(a, "property_2", (*a.history["property_2"], valued)), "property_2")
    x = stat(stats_of(s, "The property"), "valued")
    assert (s.value_note, x.label, x.text) == ("valued Wed 20 Jan", "Last valued", "Wed 20 Jan")
    assert events_of(s).rows[0].title == "Valuation · Wed 20 Jan 2027"
    # The step stands on the valuation's day, not at the chart's end, which is today.
    line = chart_of(s).chart.value
    assert line[1][0] == line[2][0] < line[3][0] == 1


def test_ma493_a_valuation_with_its_day_on_record_is_as_it_was() -> None:
    s = page(on_day(read()[1], LATER), "home", currency="GBP")
    x = stat(stats_of(s, "The property"), "valued")
    assert (s.value_note, s.sub) == ("valued Thu 30 Apr", "Valued Thu 30 Apr")
    assert (x.label, x.text, x.note) == ("Last valued", "Thu 30 Apr", "overdue since Sun 6 Dec")
    assert events_of(s).rows[1].title == "Valuation · Thu 30 Apr 2026"


# ---------- a viewer (lesson 71) ----------


def test_ma493_a_viewer_is_sent_the_same_with_three_times_the_money() -> None:
    def fund(times: int) -> AssetFigures:
        a = valued_at(read()[1], "ppfas", inr(str(350_000 * times)))
        return changed(a, "ppfas", attrs={"invested": inr(str(400_000 * times))})

    def flat(record_id: str, times: int) -> AssetFigures:
        a = with_a_pound_loan(record_id)
        held = next(x.state.value for x in a.figures.holdings if x.record.record_id == record_id)
        assert held is not None
        return valued_at(a, record_id, inr(str(held.amount * times)))

    assert page(fund(1), "ppfas").sections[1] != page(fund(3), "ppfas").sections[1]  # a member's own copy moves
    assert mask_asset(page(fund(1), "ppfas")).sections[1] == mask_asset(page(fund(3), "ppfas")).sections[1]
    for record_id in ("property_1", FLAT):
        once, thrice = (mask_asset(page(flat(record_id, n), record_id)).sections for n in (1, 3))
        assert once[1:3] == thrice[1:3]
