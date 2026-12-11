"""Pydantic models to DynamoDB items and back, with `Decimal` at the wire (ARCHITECTURE §4.8).

Going out, a model is dumped and every value normalised: a `float` anywhere is refused, a datetime becomes an ISO-8601
UTC string, an enum its value, a set or tuple a list, and a `None` field whose default is `None` is left out (one
whose default is anything else is stored as a null, so it reads back as `None` and not as its default; MA-270
R1-f12, fixed in MA-27). Coming back, numbers are
`Decimal`s and the model validates them; every `Money` in it, nested or not, is quantized to its currency's minor units
again by `Money` itself, since DynamoDB keeps a number's value and not its digits (2050.00 comes back as 2050).
A number is read exactly, as the value as stored, in its shortest form past 38 digits: DynamoDB Local spells a
top-level N and an NS in full (1E+38 comes back as a 1 and 38 zeros, 39 digits), which boto3's own 38-digit context
refuses as a rounding (MA-27 R3-f1); the spelling inside a map or list is not relied on (MA-27 R4-f2). The table never
holds more than 38 significant digits, so a number spelled with more has only trailing zeros past them, and those are
dropped exactly (MA-27 R4-f1): the value read is the one stored, in a form `domain/kinds.storable` and the serializer
accept, so a record read back can be written again."""

from collections.abc import Mapping
from datetime import UTC, date, datetime
from decimal import Context, Decimal
from enum import Enum
from typing import TYPE_CHECKING, cast

from boto3.dynamodb.types import TypeDeserializer, TypeSerializer
from pydantic import BaseModel

from mypaisa_agent.registry.errors import FloatNotAllowedError
from mypaisa_agent.registry.keys import Key

if TYPE_CHECKING:
    from mypy_boto3_dynamodb.type_defs import AttributeValueTypeDef

KEY_ATTRIBUTES = frozenset({"pk", "sk"})
STORED_DIGITS = 38  # the most significant digits the table holds


class _ExactDeserializer(TypeDeserializer):
    """boto3's deserializer, with every number read exactly, never through boto3's 38-digit context."""

    def _deserialize_n(self, value: str) -> Decimal:
        """`value` exactly; spelled with more than 38 significant digits, its trailing zeros dropped exactly, in a
        context as wide as its own digits (so nothing rounds)."""
        number = Decimal(value)
        digits = len(number.as_tuple().digits)
        if digits > STORED_DIGITS:
            return number.normalize(Context(prec=digits))
        return number


_serializer = TypeSerializer()
_deserializer = _ExactDeserializer()


def plain(value: object, where: str = "$") -> object:
    """`value` as the plain values DynamoDB stores: str, bool, int, Decimal, None, bytes, lists and string-keyed
    dicts. `where` names the path in an error, never the value."""
    match value:
        case float():
            msg = f"a float at {where}: numbers go to the table as Decimal"
            raise FloatNotAllowedError(msg)
        case Enum():
            return plain(value.value, where)
        case date():
            return _iso(value, where)
        case BaseModel():
            return _plain_model(value, where)
        case Mapping():
            return _plain_map(cast("Mapping[object, object]", value), where)
        case list() | tuple() | set() | frozenset():
            seq = cast("list[object] | tuple[object, ...] | set[object] | frozenset[object]", value)
            return [plain(v, f"{where}[{i}]") for i, v in enumerate(seq)]
        case _:
            return value


def _iso(value: date, where: str) -> str:
    """A date as ISO-8601; a datetime as ISO-8601 in UTC, refused with no time zone."""
    if not isinstance(value, datetime):
        return value.isoformat()
    if value.tzinfo is None or value.utcoffset() is None:
        msg = f"a datetime with no time zone at {where}"
        raise ValueError(msg)
    return value.astimezone(UTC).isoformat()


def _plain_model(model: BaseModel, where: str) -> dict[str, object]:
    """A model's fields. A `None` is left out only where the field's default is `None`, so leaving it out reads back
    the same; any other `None` is kept, and stored as a null."""
    out: dict[str, object] = {}
    for name, info in type(model).model_fields.items():
        value: object = getattr(model, name)
        if value is None and info.default is None:
            continue
        out[name] = plain(value, f"{where}.{name}")
    return out


def _plain_map(items: Mapping[object, object], where: str) -> dict[str, object]:
    out: dict[str, object] = {}
    for k, v in items.items():
        name = k.value if isinstance(k, Enum) else k
        if not isinstance(name, str):
            msg = f"a map key at {where} is not a string"
            raise TypeError(msg)
        out[name] = plain(v, f"{where}.{name}")
    return out


def attributes(model: BaseModel) -> dict[str, object]:
    """The model's fields as plain values, its `None` fields left out."""
    return cast("dict[str, object]", plain(model))


def to_item(model: BaseModel, key: Key) -> dict[str, AttributeValueTypeDef]:
    """The item that stores `model` under `key`. A model may not hold a field named `pk` or `sk`."""
    values = attributes(model)
    clash = KEY_ATTRIBUTES & values.keys()
    if clash:
        msg = f"a model field may not be named {sorted(clash)}: those are the table's keys"
        raise ValueError(msg)
    item: dict[str, AttributeValueTypeDef] = {"pk": {"S": key["pk"]}, "sk": {"S": key["sk"]}}
    for name, value in values.items():
        item[name] = cast("AttributeValueTypeDef", _serializer.serialize(value))
    return item


def from_attributes(item: Mapping[str, AttributeValueTypeDef]) -> dict[str, object]:
    """An item's attributes as Python values (numbers as `Decimal`), its keys left out."""
    return {
        name: cast("object", _deserializer.deserialize(value))
        for name, value in item.items()
        if name not in KEY_ATTRIBUTES
    }


def from_item[M: BaseModel](item: Mapping[str, AttributeValueTypeDef], model_type: type[M]) -> M:
    """The model stored in `item`. Every `Money` comes back at its currency's minor units."""
    return model_type.model_validate(from_attributes(item))


def to_attribute(value: object) -> AttributeValueTypeDef:
    """One value as an attribute, normalised as a model's fields are."""
    return cast("AttributeValueTypeDef", _serializer.serialize(plain(value)))


def number(value: int | Decimal) -> AttributeValueTypeDef:
    """A number attribute, for the conditions and updates that write one by hand."""
    if isinstance(value, bool) or not isinstance(value, int | Decimal):  # pyright: ignore[reportUnnecessaryIsInstance]
        msg = "a number attribute is an int or a Decimal"
        raise FloatNotAllowedError(msg)
    return cast("AttributeValueTypeDef", _serializer.serialize(value))
