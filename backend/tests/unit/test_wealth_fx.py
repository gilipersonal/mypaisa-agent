"""MA-388: money from one currency into another at the day's rates (home-slice-design §6.1), as `fx.ts` converts it:
one exact fraction of whole numbers, rounded once, half away from zero; and the rate as the hero writes it."""

from datetime import date
from decimal import Decimal

import pytest

from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.rates import DayRates
from mypaisa_agent.wealth.fx import CURRENCY_SYMBOL, MONEY_WORDS, convert, rate_pair, rate_text, to_gbp
from mypaisa_agent.wealth.rounding import WIDE

RATES = DayRates(
    day=date(2026, 12, 1),
    per_pound={"GBP": Decimal(1), "INR": Decimal("110.18"), "USD": Decimal("1.2485"), "EUR": Decimal("1.17")},
    source="made-up rates for the figure set",
)


@pytest.mark.parametrize(
    ("amount", "frm", "to", "places", "shown"),
    [
        ("859224", "GBP", "EUR", 0, "1005292"),  # the board's own: £859,224 at €1.17
        ("859224", "GBP", "INR", 0, "94669300"),
        ("859224", "GBP", "USD", 0, "1072741"),
        ("444951", "GBP", "INR", 0, "49024701"),
        ("94669300", "INR", "GBP", 0, "859224"),
        ("100", "USD", "EUR", 2, "93.71"),
        ("0.5", "GBP", "GBP", 0, "1"),  # half away from zero
        ("-0.5", "GBP", "GBP", 0, "-1"),
        ("-0.4", "GBP", "GBP", 0, "0"),  # a zero has no sign
        ("1.005", "GBP", "GBP", 2, "1.01"),
        ("0", "INR", "USD", 2, "0.00"),
        ("1E+3", "GBP", "INR", 0, "110180"),
    ],
)
def test_ma388_ac2_convert_is_fx_ts(amount: str, frm: Currency, to: Currency, places: int, shown: str) -> None:
    got = convert(Decimal(amount), frm, to, RATES, places)
    assert str(got) == shown


def test_ma388_ac2_to_gbp_is_unrounded_in_sixty_digits() -> None:
    assert to_gbp(Decimal(415000), "GBP", RATES) == 415000
    assert to_gbp(Decimal(11000000), "INR", RATES) == WIDE.divide(Decimal(11000000), Decimal("110.18"))
    assert len(to_gbp(Decimal(11000000), "INR", RATES).as_tuple().digits) == 60


def test_ma388_ac2_a_figure_that_is_not_finite_or_a_rate_that_is_not_above_zero_is_refused() -> None:
    with pytest.raises(ValueError, match="finite"):
        convert(Decimal("Infinity"), "GBP", "INR", RATES)
    broken = DayRates.model_construct(
        day=RATES.day, per_pound={**RATES.per_pound, "EUR": Decimal(0)}, source="x", prices_close=None
    )
    with pytest.raises(ValueError, match="no rate for EUR"):
        convert(Decimal(1), "GBP", "EUR", broken)


def test_ma388_ac2_the_rate_reads_to_two_places_at_least() -> None:
    assert rate_text("GBP", RATES) == "£1.00"
    assert rate_text("INR", RATES) == "₹110.18"
    assert rate_text("USD", RATES) == "$1.2485"
    assert rate_text("EUR", RATES) == "€1.17"
    assert rate_pair("INR", RATES) == "£1 = ₹110.18"
    assert rate_pair("USD", RATES) == "£1 = $1.2485"


def test_ma388_ac2_each_currency_has_its_sign_and_its_words() -> None:
    assert set(CURRENCY_SYMBOL) == set(MONEY_WORDS) == {"GBP", "INR", "USD", "EUR"}
    assert MONEY_WORDS["INR"] == ("rupees", "rupee")
