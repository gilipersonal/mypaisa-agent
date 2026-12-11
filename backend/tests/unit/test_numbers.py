"""MA-27 review, R2-f1: a number's written form is exact at every number of digits the table stores, and no number of
28 significant digits or fewer is written otherwise than before, so no hash already in a chain moves."""

import random
from decimal import Context, Decimal

import pytest

from mypaisa_agent.domain.numbers import decimal_text
from mypaisa_agent.registry.uow import GENESIS, canonical_json, chain_hash


def before(number: Decimal) -> str:
    """The text both copies of `_decimal_text` wrote until R2-f1: normalized under the default 28-digit context."""
    return "0" if number.is_zero() else format(number.normalize(Context()), "f")


def numbers_of_28_digits_or_fewer(count: int) -> list[Decimal]:
    """Numbers across the table's range with 1 to 28 significant digits, some with trailing zeros on the coefficient
    up to 38 digits (4.000...0 is still one significant digit), both signs, from a fixed seed."""
    rng = random.Random(27)  # noqa: S311 - test data, not a secret
    found: list[Decimal] = []
    for _ in range(count):
        digits = rng.randint(1, 28)
        coefficient = [rng.randint(1, 9)] + [rng.randint(0, 9) for _ in range(digits - 1)]
        coefficient += [0] * rng.choice((0, 0, rng.randint(1, 38 - digits)))
        exponent = rng.randint(-130 - len(coefficient) + 1, 125 - len(coefficient) + 1)
        found.append(Decimal((rng.randint(0, 1), tuple(coefficient), exponent)))
    return found


EDGES = [
    Decimal(0),
    Decimal("-0"),
    Decimal("0.00"),
    Decimal("0E+5"),
    Decimal("2050.00"),
    Decimal(2050),
    Decimal("1E+3"),
    Decimal(100),
    Decimal("10.0"),
    Decimal("-1.50"),
    Decimal("0.001"),
    Decimal("1E-130"),
    Decimal("9" * 28 + "E+97"),
    Decimal("1." + "2" * 27),
    Decimal("4." + "0" * 40),
]


@pytest.mark.parametrize("number", EDGES)
def test_every_number_of_28_digits_or_fewer_is_written_as_before(number: Decimal) -> None:
    assert decimal_text(number) == before(number)


def test_twenty_thousand_numbers_of_28_digits_or_fewer_are_written_as_before() -> None:
    moved = [n for n in numbers_of_28_digits_or_fewer(20_000) if decimal_text(n) != before(n)]
    assert moved == []


def test_a_number_of_29_to_38_digits_is_written_exactly_not_rounded() -> None:
    for digits in range(29, 39):
        number = Decimal("1." + "0" * (digits - 2) + "1")
        assert decimal_text(number) == str(number)
        assert decimal_text(number) != before(number) == "1"
    assert decimal_text(Decimal("9." + "9" * 37 + "E+125")) == "9" * 38 + "0" * 88
    assert decimal_text(Decimal("1.230E-5")) == "0.0000123"


def test_a_number_that_is_not_finite_is_refused() -> None:
    for number in (Decimal("Infinity"), Decimal("NaN")):
        with pytest.raises(ValueError, match="finite"):
            decimal_text(number)


def test_a_38_digit_attribute_hashes_apart_from_its_28_digit_rounding() -> None:
    exact = Decimal("1234567890.1234567890123456789012345678")  # 38 significant digits
    rounded = Context().plus(exact)  # 28
    assert rounded != exact
    assert canonical_json({"attr.x": exact}) != canonical_json({"attr.x": rounded})
    assert chain_hash(GENESIS, {"attr.x": exact}) != chain_hash(GENESIS, {"attr.x": rounded})
    assert canonical_json({"n": int("9" * 38)}) == '{"n":"' + "9" * 38 + '"}'
