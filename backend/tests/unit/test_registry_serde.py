"""MA-270: models go to the table as DynamoDB attributes with Decimal at the wire, and come back as they went, Money
held to its minor units; a float is refused wherever it sits."""

from datetime import UTC, date, datetime, timedelta, timezone
from decimal import Decimal
from enum import StrEnum
from typing import TYPE_CHECKING, cast

import pytest
from pydantic import BaseModel, ConfigDict, Field

from mypaisa_agent.domain.kinds import storable
from mypaisa_agent.domain.money import Money
from mypaisa_agent.registry.errors import FloatNotAllowedError
from mypaisa_agent.registry.keys import key
from mypaisa_agent.registry.serde import attributes, from_attributes, from_item, number, plain, to_attribute, to_item

if TYPE_CHECKING:
    from mypy_boto3_dynamodb.type_defs import AttributeValueTypeDef

KEY = key("PORTFOLIO#p1", "RECORD#r1")


class Status(StrEnum):
    OPEN = "open"
    CLOSED = "closed"


class Owner(BaseModel):
    model_config = ConfigDict(frozen=True)

    member: str
    share_pct: Decimal


class Record(BaseModel):
    model_config = ConfigDict(frozen=True)

    record_id: str
    status: Status
    value: Money
    owners: tuple[Owner, ...]
    attrs: dict[str, Decimal | list[str]]
    limits: dict[str, Money]
    opened_on: date
    updated_at: datetime
    note: str | None = None
    version: int = 1


def a_record(**changes: object) -> Record:
    base = Record(
        record_id="r1",
        status=Status.OPEN,
        value=Money(amount=Decimal("2050.00"), currency="GBP"),
        owners=(Owner(member="m1", share_pct=Decimal(60)), Owner(member="m2", share_pct=Decimal(40))),
        attrs={"rate": Decimal("4.15"), "tags": ["joint", "isa"]},
        limits={"cap": Money(amount=Decimal(1), currency="INR")},
        opened_on=date(2024, 4, 6),
        updated_at=datetime(2026, 12, 2, 9, 0, tzinfo=UTC),
    )
    return base.model_copy(update=changes)


def test_an_item_carries_its_key_and_typed_attributes() -> None:
    item = to_item(a_record(), KEY)
    assert item["pk"] == {"S": "PORTFOLIO#p1"}
    assert item["sk"] == {"S": "RECORD#r1"}
    assert item["status"] == {"S": "open"}
    assert item["value"] == {"M": {"amount": {"N": "2050.00"}, "currency": {"S": "GBP"}}}
    assert item["opened_on"] == {"S": "2024-04-06"}
    assert item["updated_at"] == {"S": "2026-12-02T09:00:00+00:00"}
    assert item["version"] == {"N": "1"}
    assert "note" not in item  # a None field is left out


def test_a_nested_model_comes_back_equal_through_a_round_trip() -> None:
    record = a_record(note="kept")
    assert from_item(to_item(record, KEY), Record) == record


def test_money_comes_back_quantized_when_the_table_drops_its_trailing_zeros() -> None:
    """DynamoDB keeps a number's value, not its digits: the stored 2050.00 reads back as 2050."""
    item = to_item(a_record(), KEY)
    item["value"] = {"M": {"amount": {"N": "2050"}, "currency": {"S": "GBP"}}}
    item["limits"] = {"M": {"cap": {"M": {"amount": {"N": "1"}, "currency": {"S": "INR"}}}}}
    back = from_item(item, Record)
    assert str(back.value.amount) == "2050.00"
    assert str(back.limits["cap"].amount) == "1.00"
    assert isinstance(back.value.amount, Decimal)


def test_money_nested_in_a_list_of_models_comes_back_quantized() -> None:
    class Ledger(BaseModel):
        lines: list[Money]

    item = {"lines": {"L": [{"M": {"amount": {"N": "5"}, "currency": {"S": "EUR"}}}]}}
    assert str(from_item(item, Ledger).lines[0].amount) == "5.00"  # pyright: ignore[reportArgumentType]


def test_a_number_stays_a_decimal_both_ways() -> None:
    back = from_item(to_item(a_record(), KEY), Record)
    assert back.attrs["rate"] == Decimal("4.15")
    assert isinstance(back.attrs["rate"], Decimal)
    assert isinstance(back.owners[0].share_pct, Decimal)


# How DynamoDB writes a top-level number back: in full, so 1E+38 is 39 digits and the largest 126 (MA-27 R3-f1).
WRITTEN_OUT = [
    ("1" + "0" * 38, Decimal("1E+38")),
    ("9" * 38 + "0" * 88, Decimal("9." + "9" * 37 + "E+125")),
    ("0." + "0" * 129 + "1", Decimal("1E-130")),
    ("0." + "0" * 127 + "1" + "2" * 37, Decimal("1." + "2" * 37 + "E-128")),
]


@pytest.mark.parametrize(("text", "expected"), WRITTEN_OUT)
def test_a_number_the_table_writes_out_in_full_is_read_exactly(text: str, expected: Decimal) -> None:
    item: dict[str, AttributeValueTypeDef] = {
        "pk": {"S": "p"},
        "sk": {"S": "s"},
        "n": {"N": text},
        "ns": {"NS": [text]},
        "l": {"L": [{"N": text}]},
        "m": {"M": {"x": {"N": text}}},
    }
    values = from_attributes(item)
    assert values == {"n": expected, "ns": {expected}, "l": [expected], "m": {"x": expected}}


@pytest.mark.parametrize(("text", "expected"), WRITTEN_OUT)
def test_a_number_read_in_full_is_storable_and_written_back(text: str, expected: Decimal) -> None:
    """A number the table spells in full, in each shape it can sit in, reads back as a value `storable` passes and
    the serializer writes again, so a record read back can be written again (MA-27 R4-f1): 1E+38 read as its 39
    digits was refused by both."""
    item: dict[str, AttributeValueTypeDef] = {
        "n": {"N": text},
        "ns": {"NS": [text]},
        "l": {"L": [{"N": text}]},
        "m": {"M": {"x": {"N": text}}},
    }
    values = from_attributes(item)
    n, ns, lst, m = values["n"], values["ns"], values["l"], values["m"]
    assert isinstance(ns, set)
    assert isinstance(lst, list)
    assert isinstance(m, dict)
    read = [n, *cast("set[Decimal]", ns), *cast("list[Decimal]", lst), *cast("dict[str, Decimal]", m).values()]
    assert read == [expected] * 4
    for value in read:
        assert isinstance(value, Decimal)
        assert storable(value)
        assert to_attribute(value) == {"N": str(expected)}
    assert {k: to_attribute(v) for k, v in values.items()} == {
        "n": {"N": str(expected)},
        "ns": {"L": [{"N": str(expected)}]},  # serde writes a set as a list
        "l": {"L": [{"N": str(expected)}]},
        "m": {"M": {"x": {"N": str(expected)}}},
    }


def test_a_datetime_in_another_zone_is_stored_in_utc() -> None:
    india = timezone(timedelta(hours=5, minutes=30))
    item = to_item(a_record(updated_at=datetime(2026, 12, 2, 14, 30, tzinfo=india)), KEY)
    assert item["updated_at"] == {"S": "2026-12-02T09:00:00+00:00"}
    assert from_item(item, Record).updated_at == datetime(2026, 12, 2, 9, 0, tzinfo=UTC)


def test_a_datetime_with_no_zone_is_refused() -> None:
    with pytest.raises(ValueError, match="no time zone"):
        to_item(a_record(updated_at=datetime(2026, 12, 2, 9, 0)), KEY)  # noqa: DTZ001 - the naive time is the point


class Loose(BaseModel):
    data: object


@pytest.mark.parametrize(
    ("value", "where"),
    [
        (1.0, "$.data"),
        ({"a": {"b": [Decimal(1), 2.5]}}, "$.data.a.b[1]"),
        ([{"x": 0.1}], "$.data[0].x"),
        ((1, 2.0), "$.data[1]"),
    ],
)
def test_a_float_is_refused_at_any_depth_naming_where_not_what(value: object, where: str) -> None:
    with pytest.raises(FloatNotAllowedError) as raised:
        to_item(Loose(data=value), KEY)
    assert where in str(raised.value)
    assert "2.5" not in str(raised.value)
    assert "0.1" not in str(raised.value)


def test_a_float_field_is_refused_too() -> None:
    class Bad(BaseModel):
        price: float

    with pytest.raises(FloatNotAllowedError):
        to_item(Bad(price=1.0), KEY)


def test_a_field_named_like_a_key_is_refused() -> None:
    class Clash(BaseModel):
        pk: str

    with pytest.raises(ValueError, match="table's keys"):
        to_item(Clash(pk="x"), KEY)


def test_enums_are_stored_by_value_even_as_map_keys() -> None:
    assert plain({Status.OPEN: [Status.CLOSED]}) == {"open": ["closed"]}


def test_a_map_key_that_is_not_a_string_is_refused() -> None:
    with pytest.raises(TypeError, match="not a string"):
        plain({1: "a"})


def test_sets_and_tuples_are_stored_as_lists() -> None:
    assert plain((1, 2)) == [1, 2]
    assert plain(frozenset({"a"})) == ["a"]


def test_attributes_leave_out_none_fields_at_every_depth() -> None:
    class Inner(BaseModel):
        x: int | None = None
        y: int = 1

    class Outer(BaseModel):
        inner: Inner
        z: str | None = None

    assert attributes(Outer(inner=Inner())) == {"inner": {"y": 1}}


def test_a_none_whose_default_is_not_none_reads_back_as_none() -> None:
    """MA-270 R1-f12: leaving the field out would read back its default."""

    class Defaulted(BaseModel):
        limit: Decimal | None = Decimal(5)
        tags: list[str] | None = Field(default_factory=lambda: ["a"])
        required: str | None

    stored = to_item(Defaulted(limit=None, tags=None, required=None), KEY)
    assert stored["limit"] == {"NULL": True}
    assert stored["tags"] == {"NULL": True}
    assert stored["required"] == {"NULL": True}
    assert from_item(stored, Defaulted) == Defaulted(limit=None, tags=None, required=None)
    assert from_item(to_item(Defaulted(required="x"), KEY), Defaulted) == Defaulted(required="x")


def test_from_item_leaves_out_the_key() -> None:
    class Bare(BaseModel):
        model_config = ConfigDict(extra="forbid")
        name: str

    assert from_item(to_item(Bare(name="n"), KEY), Bare) == Bare(name="n")


def test_to_attribute_and_number_write_single_values() -> None:
    assert to_attribute(Status.OPEN) == {"S": "open"}
    assert number(3) == {"N": "3"}
    assert number(Decimal("1.50")) == {"N": "1.50"}
    with pytest.raises(FloatNotAllowedError):
        number(1.0)  # pyright: ignore[reportArgumentType]
    with pytest.raises(FloatNotAllowedError):
        number(True)  # noqa: FBT003 - a bool is the case refused
