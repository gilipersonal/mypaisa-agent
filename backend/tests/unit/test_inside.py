"""MA-459 (investments-design §1.3): an account's parts are one field, read strictly and stored one way."""

import json
from decimal import Decimal

import pytest

from mypaisa_agent.domain.inside import MAX_INSIDE, InsideError, Part, inside_text, read_inside
from mypaisa_agent.domain.kinds import FieldSpec, FieldType, KindViolation

INSIDE = FieldSpec(name="inside", type=FieldType.INSIDE, editable=True)
STORED = '[["Global Index Fund","16500",null],["Example Ltd",null,"120"],["Cash","0","1.5"]]'


def test_ma459_parts_read_and_write_back_as_the_same_text() -> None:
    parts = read_inside(STORED)
    assert parts == (
        Part("Global Index Fund", Decimal(16500), None),
        Part("Example Ltd", None, Decimal(120)),
        Part("Cash", Decimal(0), Decimal("1.5")),
    )
    assert inside_text(parts) == STORED


def test_ma459_a_list_is_stored_in_one_form_however_it_was_written() -> None:
    said = '[ ["  Caf\\u00e9\\n Fund ", "16500.00", null], ["Example Ltd", null, "0120.500"] ]'
    assert INSIDE.coerce(said, "GBP") == '[["Café Fund","16500",null],["Example Ltd",null,"120.5"]]'


@pytest.mark.parametrize(
    ("said", "why"),
    [
        ("not json", "a list, as JSON"),
        ("{}", "a list of 1 to 100"),
        ("[]", "a list of 1 to 100"),
        (json.dumps([["a", "1", None]] * 101), "a list of 1 to 100"),
        ('["a"]', "a name, a value and units"),
        ('[["a","1"]]', "a name, a value and units"),
        ('[["","1",null]]', "a name of 1 to 120"),
        ('[[5,"1",null]]', "a name of 1 to 120"),
        ('[["a\\u0007","1",null]]', "a name of 1 to 120"),
        (json.dumps([["n" * 121, "1", None]]), "a name of 1 to 120"),
        ('[["a",null,null]]', "a value or units"),
        ('[["a",1,null]]', "an amount as text"),
        ('[["a","1.005",null]]', "two places at most"),
        ('[["a","-1",null]]', "an amount as text"),
        ('[["a","1e5",null]]', "an amount as text"),
        ('[["a","1_000",null]]', "an amount as text"),
        ('[["a","NaN",null]]', "an amount as text"),
        ('[["a","\\u0661",null]]', "an amount as text"),
        ('[["a",null,"0"]]', "more than zero"),
        ('[["a",null,"1.1234567890123456789"]]', "a number as text"),
        ("[" * 6000, "a list, as JSON"),
        ("x" * (MAX_INSIDE + 1), "12,000 characters"),
    ],
)
def test_ma459_a_list_outside_the_rules_is_refused_by_name_and_never_quoted(said: str, why: str) -> None:
    with pytest.raises(InsideError, match=why):
        read_inside(said)
    with pytest.raises(KindViolation, match=f"inside: .*{why}"):
        INSIDE.coerce(said, "GBP")


def test_ma459_a_list_that_is_not_text_is_refused() -> None:
    with pytest.raises(KindViolation, match="inside is the account's parts"):
        INSIDE.coerce(Decimal(1), "GBP")


def test_ma459_a_hundred_long_parts_still_fit_or_are_refused_whole() -> None:
    held = json.dumps([[f"{i:03}" + "n" * 90, "1", None] for i in range(100)])
    assert len(read_inside(held)) == 100
    with pytest.raises(InsideError, match="12,000"):
        read_inside(json.dumps([["n" * 120, "1", None]] * 100))
