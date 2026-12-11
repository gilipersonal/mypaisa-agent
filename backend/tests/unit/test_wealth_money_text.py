"""MA-217 AC5: money in words, an exact port of the web's `formatMoney` (`web/src/lib/formatting/money.ts`) without
its compact form. The cases are the web's own (`money.test.ts`), so both doors write an amount the same."""

from decimal import Decimal

import pytest

from mypaisa_agent.domain.money import Currency
from mypaisa_agent.wealth.money_text import format_money


def money(amount: str, currency: Currency, *, whole: bool = False, signed: bool = False) -> str:
    return format_money(Decimal(amount), currency, whole=whole, signed=signed)


def test_ma217_ac5_pounds_dollars_and_euros_group_by_thousands() -> None:
    assert money("1234567.5", "GBP") == "£1,234,567.50"
    assert money("1234567.5", "USD") == "$1,234,567.50"
    assert money("1234567.5", "EUR") == "€1,234,567.50"
    assert money("578436", "USD", whole=True) == "$578,436"
    assert money("50056988", "USD", whole=True) == "$50,056,988"
    assert money("-1174", "EUR", whole=True) == "-€1,174"
    assert money("9007199254740993.25", "GBP") == "£9,007,199,254,740,993.25"


def test_ma217_ac5_rupees_group_by_lakh_and_crore_at_every_edge() -> None:
    def inr(amount: str) -> str:
        return money(amount, "INR", whole=True)

    assert [inr(a) for a in ("0", "999", "1000", "99999", "100000", "999999", "9999999", "10000000")] == [
        "₹0",
        "₹999",
        "₹1,000",
        "₹99,999",
        "₹1,00,000",
        "₹9,99,999",
        "₹99,99,999",
        "₹1,00,00,000",
    ]
    assert inr("1000000000") == "₹1,00,00,00,000"
    assert inr("123456789012") == "₹1,23,45,67,89,012"
    assert inr("52800620") == "₹5,28,00,620"
    assert money("1234567.5", "INR") == "₹12,34,567.50"


def test_ma217_ac5_a_half_rounds_away_from_zero_on_its_own_digits() -> None:
    assert money("1.005", "GBP") == "£1.01"
    assert money("-1.005", "GBP") == "-£1.01"
    assert money("0.995", "GBP", whole=True) == "£1"
    assert money("999.995", "INR") == "₹1,000.00"
    assert money("-12345678.905", "INR") == "-₹1,23,45,678.91"
    assert money("0.1", "GBP") == "£0.10"


def test_ma217_ac5_a_gain_is_signed_only_when_asked_and_a_zero_never() -> None:
    assert money("1513257", "INR", signed=True, whole=True) == "+₹15,13,257"
    assert money("1200", "GBP", signed=True) == "+£1,200.00"
    assert money("-1200", "GBP", signed=True) == "-£1,200.00"
    assert money("0", "GBP", signed=True) == "£0.00"
    assert money("-0", "GBP") == "£0.00"
    assert money("-0.001", "GBP") == "£0.00"


def test_ma217_ac5_a_number_that_is_not_finite_is_refused() -> None:
    for amount in ("NaN", "Infinity", "-Infinity"):
        with pytest.raises(ValueError, match="finite"):
            money(amount, "GBP")
