"""MA-270: Money is a Decimal and its currency, held to the currency's minor units; a float never gets in."""

from decimal import Decimal

import pytest
from pydantic import BaseModel, ValidationError

from mypaisa_agent.domain.money import MINOR_UNITS, Currency, Money, quantize


def test_every_currency_has_two_minor_units() -> None:
    assert dict(MINOR_UNITS) == {"GBP": 2, "INR": 2, "USD": 2, "EUR": 2}


@pytest.mark.parametrize(
    ("given", "held"),
    [
        ("2050", "2050.00"),
        ("2.345", "2.34"),  # half to even: down to the even 4
        ("2.355", "2.36"),  # half to even: up to the even 6
        ("-0.005", "0.00"),  # a zero has no sign (MA-270 R1-f12, fixed in MA-27)
        ("1E+3", "1000.00"),
    ],
)
def test_an_amount_is_held_to_its_minor_units_rounding_half_to_even(given: str, held: str) -> None:
    money = Money(amount=Decimal(given), currency="GBP")
    assert money.amount.as_tuple() == Decimal(held).as_tuple()


@pytest.mark.parametrize("given", ["-0.004", "-0", "-0.00", "0.004"])
def test_a_zero_is_never_negative(given: str) -> None:
    held = Money(amount=Decimal(given), currency="GBP").amount
    assert held.as_tuple() == Decimal("0.00").as_tuple()
    assert str(held) == "0.00"


def test_an_amount_read_back_without_its_pence_gets_them_again() -> None:
    """DynamoDB gives back 2050 for 2050.00 (MA-387's pinned fact)."""
    assert str(Money.model_validate({"amount": Decimal(2050), "currency": "INR"}).amount) == "2050.00"


def test_an_amount_may_come_as_a_string_or_an_int() -> None:
    assert Money(amount="10.5", currency="USD").amount == Decimal("10.50")  # pyright: ignore[reportArgumentType]
    assert Money.model_validate({"amount": 7, "currency": "EUR"}).amount == Decimal("7.00")


@pytest.mark.parametrize("bad", [1.0, 0.1, 2050.0, -3.0])
def test_a_float_is_refused_even_a_whole_one(bad: float) -> None:
    with pytest.raises(ValidationError, match="never a float"):
        Money.model_validate({"amount": bad, "currency": "GBP"})


def test_a_float_is_refused_inside_another_model_too() -> None:
    class Holding(BaseModel):
        value: Money

    with pytest.raises(ValidationError, match="never a float"):
        Holding.model_validate({"value": {"amount": 1.0, "currency": "GBP"}})


def test_a_json_number_is_refused_a_json_string_is_read() -> None:
    with pytest.raises(ValidationError, match="never a float"):
        Money.model_validate_json('{"amount": 1.5, "currency": "GBP"}')
    assert Money.model_validate_json('{"amount": "1.505", "currency": "GBP"}').amount == Decimal("1.50")


@pytest.mark.parametrize(
    "data",
    [
        {"amount": "NaN", "currency": "GBP"},
        {"amount": "Infinity", "currency": "GBP"},
        {"amount": "1E+40", "currency": "GBP"},  # more digits than a Decimal context holds once quantized
        {"amount": "1", "currency": "JPY"},
        {"currency": "GBP"},
    ],
)
def test_what_is_not_an_amount_in_a_known_currency_is_refused(data: dict[str, object]) -> None:
    with pytest.raises(ValidationError):
        Money.model_validate(data)


def test_money_is_frozen() -> None:
    money = Money(amount=Decimal(1), currency="GBP")
    with pytest.raises(ValidationError):
        money.amount = Decimal(2)


def test_an_existing_money_is_kept_as_it_is() -> None:
    class Holding(BaseModel):
        value: Money

    money = Money(amount=Decimal(5), currency="GBP")
    assert Holding(value=money).value == money


@pytest.mark.parametrize("currency", ["GBP", "INR", "USD", "EUR"])
def test_quantize_holds_every_currency_to_its_units(currency: Currency) -> None:
    assert quantize(Decimal("0.125"), currency) == Decimal("0.12")


def test_quantize_refuses_a_float_nan_and_too_many_digits() -> None:
    with pytest.raises(TypeError, match="never a float"):
        quantize(1.0, "GBP")  # pyright: ignore[reportArgumentType]
    with pytest.raises(ValueError, match="finite"):
        quantize(Decimal("NaN"), "GBP")
    with pytest.raises(ValueError, match="more digits"):
        quantize(Decimal("1E+40"), "GBP")
