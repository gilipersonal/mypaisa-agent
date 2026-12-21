"""Kinds are data (ARCHITECTURE §4.8, MA-27): a versioned spec says what a record of the kind holds, how it is valued,
which events it accepts and where it sits on the dashboard. A new kind, or a new field on one, is a new spec: no table,
no store code and no migration.

The valuation methods and the event types are a fixed, tested library (`wealth/`); a spec only combines them. Every
value a record or an event holds is one of four shapes, `AttrValue`, so it goes to the table and comes back as it went:
money is `Money`, a decimal, a rate or an int is a `Decimal`, a date is its ISO string, text is a `str`."""

import re
from collections.abc import Mapping
from datetime import date, datetime
from decimal import Clamped, Context, Decimal, DecimalException, Inexact, Overflow, Rounded, Underflow
from enum import StrEnum
from typing import NoReturn

from pydantic import Field, model_validator

from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.inside import InsideError, inside_text, read_inside
from mypaisa_agent.domain.money import Currency, Money

NAME_PATTERN = r"^[a-z][a-z0-9_]{0,63}$"
COUNTRY_PATTERN = r"^[A-Z]{2}$"  # ISO 3166-1 alpha-2, by its shape
MAX_TEXT = 500
MAX_RATE = Decimal(100)
MONTH_PATTERN = re.compile(r"[0-9]{4}-(0[1-9]|1[0-2])")  # "YYYY-MM", ASCII digits only, matched in full

# The figure is not a field of the kind: an opening, a valuation or a correction carries it as `value`, and a
# correction names the field it corrects in `field`.
FIGURE = "value"
RESERVED_FIELDS = frozenset({FIGURE, "field", "amount", "units", "note", "status"})

type AttrValue = Money | Decimal | bool | str
type DraftValue = Money | Decimal | int | bool | str | date

# What a DynamoDB number holds: 38 significant digits, and a magnitude from 1E-130 to 9.99...E+125 (38 nines), or zero.
# The context is the one boto3's serializer writes through, so a number the serializer would fail on is refused here
# first. The serializer's exponent range is wider than the table's (it lets through 1E+126 to 9.99...E+126 and 1E-131
# down to 1E-165, which the table then refuses as a ValidationException, a 500), so the magnitude is checked as well.
_STORABLE = Context(prec=38, Emin=-128, Emax=126, traps=[Clamped, Overflow, Inexact, Rounded, Underflow])
SMALLEST_EXPONENT = -130  # 1E-130, the smallest magnitude the table stores
LARGEST_EXPONENT = 125  # 9.99...E+125, the largest


def storable(number: Decimal) -> bool:
    """Whether `number` goes to the table as it is: finite, at most 38 significant digits, and zero or of a magnitude
    from 1E-130 to 9.99...E+125, DynamoDB's own range; and no digit below 1E-165, the serializer's own floor (so fewer
    digits below 1E-128); a zero's exponent within the serializer's range."""
    if not number.is_finite():
        return False
    try:
        number = _STORABLE.create_decimal(number)
    except DecimalException:
        return False
    return number.is_zero() or SMALLEST_EXPONENT <= number.adjusted() <= LARGEST_EXPONENT


class KindViolation(ValueError):  # noqa: N818 - a ValueError, named for what it is in the words of §4.8
    """A draft, an event or a spec that does not fit the rules of its kind. The services answer it as the caller's
    input (`InvalidInputError`); the message names the field, never its value."""


class Side(StrEnum):
    ASSET = "asset"
    DEBT = "debt"


class FieldType(StrEnum):
    MONEY = "money"
    DECIMAL = "decimal"
    RATE = "rate"  # a percentage a year, from 0 to 100
    DATE = "date"
    TEXT = "text"
    INT = "int"
    BOOL = "bool"
    MONTH = "month"  # a calendar month, "YYYY-MM": a loan's planned payoff, a BNPL's last month (MA-110)
    INSIDE = "inside"  # an account's parts, their names, values and units, as canonical JSON text (MA-459)


class ValuationMethod(StrEnum):
    """The methods built so far; accrual, amortising, revolving and market-priced come with their phases (§4.8)."""

    LAST_FIGURE = "last_figure"
    FIXED_MATURITY = "fixed_maturity"


class GrowthMethod(StrEnum):
    """How a kind's records grow (home-slice-design §12). Each kind names its method (MA-110); the household's rates
    for `xirr_or_default` and `valuation_cagr` are data, in its HOUSEHOLD item (`domain/household.py`). Planned
    (MA-217): `wealth/returns.py` works the growth out."""

    XIRR_OR_DEFAULT = "xirr_or_default"
    FIXED_MATURITY = "fixed_maturity"
    VALUATION_XIRR = "valuation_xirr"
    VALUATION_CAGR = "valuation_cagr"
    NONE = "none"


class Liquidity(StrEnum):
    LIQUID = "liquid"
    FIXED_TERM = "fixed_term"
    LOCKED = "locked"


class EventType(StrEnum):
    """Every event a kind may accept. A spec lists the ones its records take; a system event (`SYSTEM_EVENTS`) no spec
    lists, and only the write service's own migration writes one."""

    OPENING = "opening"
    BALANCE_CHECKPOINT = "balance_checkpoint"
    VALUATION = "valuation"
    CORRECTION = "correction"
    CONTRIBUTION = "contribution"
    WITHDRAWAL = "withdrawal"
    BUY = "buy"
    SELL = "sell"
    DIVIDEND = "dividend"
    FEE = "fee"
    INTEREST = "interest"
    RENT = "rent"
    REPAYMENT = "repayment"
    PREPAYMENT = "prepayment"
    RATE_CHANGE = "rate_change"
    MATURITY = "maturity"
    CLOSURE = "closure"
    AMENDMENT = "amendment"  # one payment or balance corrected, its amount and its day (MA-459): backdated kinds' alone
    KIND_UPGRADE = "kind_upgrade"  # the record moved to a newer version of its kind (MA-452): the system's alone


# The events no kind lists, so no caller appends one: the write service writes each through its own system-only method.
SYSTEM_EVENTS = frozenset({EventType.KIND_UPGRADE})


# A transaction is dated money moving: the events the questions on transactions read (§4.1's Transaction, folded in).
TRANSACTIONS = frozenset(
    {
        EventType.CONTRIBUTION,
        EventType.WITHDRAWAL,
        EventType.BUY,
        EventType.SELL,
        EventType.DIVIDEND,
        EventType.FEE,
        EventType.INTEREST,
        EventType.RENT,
        EventType.REPAYMENT,
        EventType.PREPAYMENT,
    }
)
# The events that set a record's figure, when they carry one.
FIGURES = frozenset({EventType.OPENING, EventType.BALANCE_CHECKPOINT, EventType.VALUATION, EventType.CORRECTION})


class FieldSpec(DomainModel):
    name: str = Field(pattern=NAME_PATTERN)
    type: FieldType
    required: bool = False
    editable: bool = False  # may be corrected in place (§4.10)

    @model_validator(mode="after")
    def _not_reserved(self) -> FieldSpec:
        if self.name in RESERVED_FIELDS:
            msg = f"a kind's field may not be named {self.name!r}: events use that name"
            raise ValueError(msg)
        return self

    def coerce(self, value: object, ccy: Currency) -> AttrValue:  # noqa: PLR0911 - one return per type
        """`value` in this field's stored shape, or a `KindViolation` naming the field. Money is in the record's
        currency; a rate is from 0 to 100; an int is whole; a date is a date or its ISO string; a month is "YYYY-MM"; an
        account's parts are their JSON text, stored in its one canonical form."""
        if value is None:
            msg = f"{self.name} has no value"
            raise KindViolation(msg)
        match self.type:
            case FieldType.MONEY:
                return self._money(value, ccy)
            case FieldType.DECIMAL | FieldType.RATE | FieldType.INT:
                return self._number(value)
            case FieldType.DATE:
                return self._date(value)
            case FieldType.TEXT:
                return self._text(value)
            case FieldType.BOOL:
                if not isinstance(value, bool):
                    self._refuse("true or false")
                return value
            case FieldType.MONTH:
                return self._month(value)
            case FieldType.INSIDE:
                return self._inside(value)

    def _refuse(self, what: str) -> NoReturn:
        msg = f"{self.name} is {what}"
        raise KindViolation(msg)

    def _text(self, value: object) -> str:
        if not isinstance(value, str) or not value.strip() or len(value) > MAX_TEXT:
            self._refuse("text of 1 to 500 characters")
        return value

    def _money(self, value: object, ccy: Currency) -> Money:
        if not isinstance(value, Money):
            self._refuse(f"money in {ccy}")
        if value.currency != ccy:
            msg = f"{self.name} is in {value.currency}, but the record is held in {ccy}"
            raise KindViolation(msg)
        return value

    def _number(self, value: object) -> Decimal:
        if isinstance(value, bool) or not isinstance(value, int | Decimal):
            self._refuse("a number")
        number = Decimal(value)
        if not number.is_finite():
            self._refuse("a finite number")
        if not storable(number):
            self._refuse("a number of at most 38 significant digits, in the range the table stores")
        if self.type is FieldType.INT and number != number.to_integral_value():
            self._refuse("a whole number")
        if self.type is FieldType.RATE and not Decimal(0) <= number <= MAX_RATE:
            self._refuse("a rate from 0 to 100")
        return number

    def _month(self, value: object) -> str:
        if not isinstance(value, str) or MONTH_PATTERN.fullmatch(value) is None:
            self._refuse("a month, YYYY-MM")
        return value

    def _inside(self, value: object) -> str:
        if not isinstance(value, str):
            self._refuse("the account's parts, as JSON text")
        try:
            return inside_text(read_inside(value))
        except InsideError as e:
            msg = f"{self.name}: {e}"
            raise KindViolation(msg) from e

    def _date(self, value: object) -> str:
        day: date | None = None
        if isinstance(value, date) and not isinstance(value, datetime):
            day = value
        elif isinstance(value, str):
            try:
                day = date.fromisoformat(value)
            except ValueError:
                day = None
        if day is None:
            self._refuse("a date, YYYY-MM-DD")
        return day.isoformat()


class Grouping(DomainModel):
    """Where the kind's records sit on the dashboard. `country` is set when every record of the kind is in one."""

    class_name: str = Field(pattern=NAME_PATTERN)
    liquidity: Liquidity
    country: str | None = Field(default=None, pattern=COUNTRY_PATTERN)


class KindSpec(DomainModel):
    """One version of one kind of asset or debt. `growth` defaults to `none`, so the specs MA-27 wrote still read.

    `backdated` (MA-459) says that the kind's payments and balances may be dated before its record's opening, and that
    one may be amended: an account whose history is entered after the account is. It is off for every kind written
    before it, and a spec with it off is written as it always was, without the key."""

    kind: str = Field(pattern=NAME_PATTERN)
    version: int = Field(ge=1)
    side: Side
    fields: tuple[FieldSpec, ...] = ()
    valuation: ValuationMethod
    events: tuple[EventType, ...]
    grouping: Grouping
    growth: GrowthMethod = GrowthMethod.NONE
    backdated: bool = Field(default=False, exclude_if=lambda on: on is False)

    @model_validator(mode="after")
    def _consistent(self) -> KindSpec:
        names = [f.name for f in self.fields]
        if len(set(names)) != len(names):
            msg = "a kind names each field once"
            raise ValueError(msg)
        if len(set(self.events)) != len(self.events):
            msg = "a kind names each event once"
            raise ValueError(msg)
        if EventType.OPENING not in self.events:
            msg = "every kind accepts its opening event"
            raise ValueError(msg)
        return self

    def field(self, name: str) -> FieldSpec | None:
        return next((f for f in self.fields if f.name == name), None)

    def accepts(self, event_type: EventType) -> bool:
        return event_type in self.events

    def coerce_attrs(self, given: Mapping[str, object], ccy: Currency) -> dict[str, AttrValue]:
        """A record's attributes in their stored shapes: every required field present, no field the kind does not
        know, each value of its field's type."""
        unknown = sorted(set(given) - {f.name for f in self.fields})
        if unknown:
            msg = f"{self.kind} has no field {', '.join(unknown)}"
            raise KindViolation(msg)
        missing = [f.name for f in self.fields if f.required and given.get(f.name) is None]
        if missing:
            msg = f"{self.kind} needs {', '.join(missing)}"
            raise KindViolation(msg)
        return {f.name: f.coerce(given[f.name], ccy) for f in self.fields if given.get(f.name) is not None}
