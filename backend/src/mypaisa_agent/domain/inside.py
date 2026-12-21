"""What an investment account holds inside it (MA-459, docs/backend/investments-design.md §1.3): its funds, shares and
cash as one field of the record, `inside`, never as records of their own, which would count the account twice.

It is stored as text, canonical JSON, so every shape a record holds stays what it was: a list of
`[name, value, units]`, the value and the units as decimal text and `null` where a part gives none:
`[["Global Index Fund","16500",null],["Example Ltd",null,"120"]]`. A value is in the account's own currency. Text that
means the same list is stored as the same text. The whole list is corrected at once, dated the statement's day. Pure."""

import json
import re
from collections.abc import Sequence
from decimal import Decimal
from typing import NamedTuple, cast

from mypaisa_agent.domain.numbers import decimal_text

MAX_PARTS = 100
MAX_NAME = 120
MAX_INSIDE = 12_000
_FIELDS = 3  # a name, a value and units
# Plain ASCII digits: no sign, no exponent, no underscore, no other script's digits. Units keep within the 38 digits
# the table's numbers hold, a value within the two places money has.
_VALUE = re.compile(r"[0-9]{1,16}(\.[0-9]{1,2})?")
_UNITS = re.compile(r"[0-9]{1,20}(\.[0-9]{1,18})?")


class InsideError(ValueError):
    """A list of parts that cannot be read. The message names the rule, never what was sent."""


class Part(NamedTuple):
    """One thing inside the account: what it is called, and its value, its units, or both."""

    name: str
    value: Decimal | None
    units: Decimal | None


def _number(text: object, pattern: re.Pattern[str], what: str) -> Decimal | None:
    if text is None:
        return None
    if not isinstance(text, str) or pattern.fullmatch(text) is None:
        raise InsideError(what)
    return Decimal(text)


def _part(item: object) -> Part:
    fields = cast("list[object]", item) if isinstance(item, list) else []
    if len(fields) != _FIELDS:
        msg = "each part is a name, a value and units"
        raise InsideError(msg)
    name = " ".join(fields[0].split()) if isinstance(fields[0], str) else ""
    if not 1 <= len(name) <= MAX_NAME or not name.isprintable():
        msg = f"each part has a name of 1 to {MAX_NAME} characters"
        raise InsideError(msg)
    value = _number(fields[1], _VALUE, "a part's value is an amount as text, two places at most")
    units = _number(fields[2], _UNITS, "a part's units are a number as text")
    if value is None and units is None:
        msg = "each part has a value or units"
        raise InsideError(msg)
    if units is not None and units.is_zero():
        msg = "a part's units are more than zero"
        raise InsideError(msg)
    return Part(name, value, units)


def read_inside(text: str) -> tuple[Part, ...]:
    """The parts `text` holds, in its own order, or an `InsideError` saying which rule it breaks."""
    if len(text) > MAX_INSIDE:
        msg = f"the parts take {MAX_INSIDE:,} characters at most"
        raise InsideError(msg)
    try:
        items: object = json.loads(text)
    except (ValueError, RecursionError) as e:
        msg = "the parts are a list, as JSON"
        raise InsideError(msg) from e
    if not isinstance(items, list) or not 1 <= len(cast("list[object]", items)) <= MAX_PARTS:
        msg = f"the parts are a list of 1 to {MAX_PARTS}"
        raise InsideError(msg)
    return tuple(_part(item) for item in cast("list[object]", items))


def inside_text(parts: Sequence[Part]) -> str:
    """The parts as they are stored: one way only to write a list."""
    rows = [
        [p.name, *(None if number is None else decimal_text(number) for number in (p.value, p.units))] for p in parts
    ]
    return json.dumps(rows, separators=(",", ":"), ensure_ascii=False)
