"""One figure corrected in place: which it is, how it stands, and what it may become (MA-459,
docs/backend/investments-design.md §9.2). `services/corrections.py` does the reading and the writing. Pure.

**What a correction names** (`figure_of`). Three things and nothing else, so owners, status, kind, currency and files
cannot be reached:

- `value`: a home's, a pension's or cash's figure; on a kind that takes an amendment (an investment account), the
  balance in force.
- `event.<seq>.amount` and `event.<seq>.day`: one payment or balance as it stands (`wealth/ledger.py`), only on a kind
  that takes an amendment.
- a field the record's own version of its kind marks `editable`, of a type a correction is typed as. `bought` is
  `bought_for`. `details_from`, `inside` and `forecast_age` are never taken.

**Held back** (`FigureFollows`): the pencils whose value has to follow and that nothing works out again yet, so saving
one would leave the record at odds with itself. A holding's units; an MIS's principal; a compounding deposit's
principal, rate, opening and maturity. They stay on the page and say why (Arun, 21 Dec 2026).

**The day of a correction** is the day of what it corrects: the figure's `as_of`, a field's `attrs_as_of`, an entry's
own day. So a typo put right never re-dates a figure or a return.

**`current_text`** is a figure as a correction sends it: a pencil's `current`, and what `seen` is held to. A message
names no amount, no field and nothing the caller sent."""

from collections.abc import Mapping, Sequence
from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from typing import Final, NamedTuple

from mypaisa_agent.domain.kinds import FIGURE, AttrValue, EventType, FieldType, KindSpec, KindViolation
from mypaisa_agent.domain.money import Currency, Money
from mypaisa_agent.domain.numbers import decimal_text
from mypaisa_agent.domain.records import Event, EventDraft, EventSource, RecordState
from mypaisa_agent.wealth.ledger import AMOUNT, TARGET, Entry, entries, newest_balance
from mypaisa_agent.wealth.record_words import BEING_BUILT
from mypaisa_agent.wealth.rounding import WIDE
from mypaisa_agent.wealth.rows import EDITABLE_CLASSES
from mypaisa_agent.wealth.valuation import FORM, FORM_SAYS, FORMS
from mypaisa_agent.wealth.words import CENTS, day_of

ALIASES: Final[Mapping[str, str]] = {"bought": "bought_for", "units": "units_held"}
# A file's id is set by the reading of that file, the parts inside an account by a statement, and the age a forecast is
# for with that forecast (MA-474): never by hand.
NEVER: Final = frozenset({"details_from", "inside", "forecast_age"})
ACCOUNT_NUMBER: Final = "account_number"
OPENED: Final = "opened"
MATURES: Final = "maturity_date"
NOT_AHEAD: Final = frozenset({OPENED, "bought_on", "started"})  # what has happened, so not after today
TYPED: Final = frozenset({FieldType.MONEY, FieldType.RATE, FieldType.DATE, FieldType.TEXT})
MAX_WORDS: Final = 200
MAX_RATE: Final = Decimal(100)
# The days a correction may give: past any the household could mean, and near enough that a schedule drawn to one ends.
FIRST_DAY: Final = date(1900, 1, 1)
LAST_DAY: Final = date(2199, 12, 31)

DAY: Final = "day"
SEQ_DIGITS: Final = 9
AMOUNT_DIGITS: Final = 12  # before the point, as the editor takes
RATE_DIGITS: Final = 3
PLACES: Final = 2
ISO_LENGTH: Final = len("2026-12-05")
ACCOUNT_LENGTHS: Final = range(6, 35)
IN_NUMBERS: Final = frozenset(" -/")  # what a number with letters is broken up with: "NG 4410 2278", "HB-77120-4"
# What one line of words never holds: a control character, a line or a paragraph separator, half a character.
NOT_WORDS: Final = (("\x00", "\x1f"), ("\x7f", "\x9f"), ("\u2028", "\u2029"), ("\ud800", "\udfff"))

UNITS_FOLLOW = "The value follows the units, and MyPaisa cannot work it out again from here yet, so nothing was saved."
MIS_FOLLOWS = (
    "The value in the household's totals follows the principal, and MyPaisa cannot work it out again from here yet, "
    "so nothing was saved."
)
DEPOSIT_FOLLOWS = (
    "The value today and at maturity follow from the deposit's terms, and MyPaisa cannot work them out again from "
    "here yet, so nothing was saved."
)
DEPOSIT_TERMS: Final = frozenset({"principal", "rate", OPENED, MATURES})


class NotCorrectable(KindViolation):
    """The record corrects no such field in place."""

    def __init__(self) -> None:
        super().__init__("This record corrects no such figure in place.")


class FigureFollows(KindViolation):
    """A figure held back: the record's value has to follow it, and nothing works that out yet."""


class Figure(NamedTuple):
    """One figure as it stands: its type, the field its correction names, what it holds (`None` while the record has
    none), the day a correction of it carries and, for a payment or a balance, its entry."""

    type: FieldType
    name: str
    stands: AttrValue | None
    day: date
    entry: Entry | None = None


def current_text(kind: FieldType, stands: AttrValue | None) -> str:
    """A figure as a correction sends it: "415000", "4.39", "2026-12-05", "Elm Invest". A rate is written to two
    places, as every sheet writes it, and one the record lacks is "0", as the pencil of a rate nobody recorded
    offers it (MA-505: the sheet itself says it is not on record); anything else the record lacks is ""."""
    match stands:
        case Money():
            return decimal_text(stands.amount)
        case bool():
            msg = "a correction in place is never of a yes or no"
            raise TypeError(msg)
        case Decimal():
            return decimal_text(stands.quantize(CENTS, rounding=ROUND_HALF_UP, context=WIDE))
        case str():
            return stands
        case None:
            return "0" if kind is FieldType.RATE else ""


def _digits(text: str, most: int) -> bool:
    """Whether `text` is 1 to `most` of the digits 0 to 9, and nothing else."""
    return text.isascii() and text.isdigit() and len(text) <= most


def _named_entry(field: str) -> tuple[int, str] | None:
    """The event and the part `event.<seq>.amount` or `event.<seq>.day` names; `None` for anything else."""
    match field.split("."):
        case ["event", seq, ("amount" | "day") as part] if _digits(seq, SEQ_DIGITS) and not seq.startswith("0"):
            return int(seq), part
        case _:
            return None


def reads_ledger(spec: KindSpec, field: str) -> bool:
    """Whether `figure_of` needs the record's events: for a payment or a balance, on a kind that takes an amendment."""
    return spec.accepts(EventType.AMENDMENT) and (field == FIGURE or _named_entry(field) is not None)


def figure_of(spec: KindSpec, state: RecordState, field: str, events: Sequence[Event] = ()) -> Figure:
    """The figure `field` names on a record in `state`, as it stands; `events` are the record's own, given when
    `reads_ledger` asks for them. Raises `NotCorrectable`, or `FigureFollows` for one held back."""
    if field == FIGURE:
        return _value(spec, state, events)
    if (named := _named_entry(field)) is not None:
        return _entry(spec, state, *named, events)
    name = ALIASES.get(field, field)
    held = spec.field(name)
    if held is None or not held.editable or name in NEVER:
        raise NotCorrectable
    _held_back(spec, state, name)
    if held.type not in TYPED:
        raise NotCorrectable
    return Figure(held.type, name, state.attrs.get(name), state.attrs_as_of.get(name, state.opened_on))


def _value(spec: KindSpec, state: RecordState, events: Sequence[Event]) -> Figure:
    if spec.accepts(EventType.AMENDMENT):
        balance = newest_balance(entries(events))
        if balance is None:
            raise NotCorrectable
        return Figure(FieldType.MONEY, AMOUNT, _money(balance.amount, state), balance.day, balance)
    if spec.kind in BEING_BUILT or spec.grouping.class_name not in EDITABLE_CLASSES:
        raise NotCorrectable
    return Figure(FieldType.MONEY, FIGURE, state.value, state.as_of)


def _entry(spec: KindSpec, state: RecordState, seq: int, part: str, events: Sequence[Event]) -> Figure:
    if not spec.accepts(EventType.AMENDMENT):
        raise NotCorrectable
    entry = next((e for e in entries(events) if e.seq == seq), None)
    if entry is None:
        raise NotCorrectable
    if part == AMOUNT:
        return Figure(FieldType.MONEY, AMOUNT, _money(entry.amount, state), entry.day, entry)
    return Figure(FieldType.DATE, DAY, entry.day.isoformat(), entry.day, entry)


def _money(amount: Decimal, state: RecordState) -> Money:
    return Money(amount=amount, currency=state.value.currency)


def _held_back(spec: KindSpec, state: RecordState, name: str) -> None:
    if name == ALIASES["units"]:
        raise FigureFollows(UNITS_FOLLOW)
    if spec.kind == "mis" and name == "principal":
        raise FigureFollows(MIS_FOLLOWS)
    if spec.kind == "fixed_deposit" and state.attrs.get("compounding") is not None and name in DEPOSIT_TERMS:
        raise FigureFollows(DEPOSIT_FOLLOWS)


# ---------- what it may become ----------


def value_for(figure: Figure, typed: str, state: RecordState, today: date) -> AttrValue:
    """What `typed` says the figure is, in its stored shape, or a `KindViolation` saying what it has to be: money above
    0 and a rate from 0 to 100, each with two places at most; a day on the calendar; words, trimmed; an account
    number's digits, or its digits and letters; and what a home is, one of its four words in any case (MA-503)."""
    match figure.type:
        case FieldType.MONEY:
            return _amount(typed, state.value.currency)
        case FieldType.RATE:
            return _rate(typed)
        case FieldType.DATE:
            return _day(figure, typed, state, today).isoformat()
        case _ if figure.name == ACCOUNT_NUMBER:
            return _account_number(typed, figure.stands)
        case _:
            return _form(typed) if figure.name == FORM else _words(typed)


def _number(typed: str, most: int) -> bool:
    """Whether `typed` is a plain number: up to `most` digits, then at most two places. No sign, comma or exponent."""
    whole, point, places = typed.partition(".")
    return _digits(whole, most) and (not point or _digits(places, PLACES))


def _amount(typed: str, ccy: Currency) -> Money:
    if not _number(typed, AMOUNT_DIGITS) or Decimal(typed) <= 0:
        msg = "An amount is a number above zero, with two decimal places at most."
        raise KindViolation(msg)
    return Money(amount=Decimal(typed), currency=ccy)


def _rate(typed: str) -> Decimal:
    if not _number(typed, RATE_DIGITS) or Decimal(typed) > MAX_RATE:
        msg = "A rate is a number from 0 to 100, with two decimal places at most."
        raise KindViolation(msg)
    return Decimal(typed)


def _day(figure: Figure, typed: str, state: RecordState, today: date) -> date:
    msg = "A day is a date on the calendar, written year, month, day."
    if len(typed) != ISO_LENGTH:  # a month alone is no day
        raise KindViolation(msg)
    try:
        day = day_of(typed)
    except ValueError as e:
        raise KindViolation(msg) from e
    if not FIRST_DAY <= day <= LAST_DAY:
        msg = "The day is too far from today to be this record's."
        raise KindViolation(msg)
    if day > today and (figure.entry is not None or figure.name in NOT_AHEAD):
        msg = "The day is today or earlier, never in the future."
        raise KindViolation(msg)
    opened = day if figure.name == OPENED else _held_day(state, OPENED)
    matures = day if figure.name == MATURES else _held_day(state, MATURES)
    if figure.name in {OPENED, MATURES} and opened is not None and matures is not None and opened > matures:
        msg = "A record opens on or before the day it matures."
        raise KindViolation(msg)
    return day


def _held_day(state: RecordState, name: str) -> date | None:
    held = state.attrs.get(name)
    return date.fromisoformat(held) if isinstance(held, str) else None


def _words(typed: str) -> str:
    text = typed.strip()
    if not 1 <= len(text) <= MAX_WORDS or any(a <= c <= z for c in text for a, z in NOT_WORDS):
        msg = "A detail is one line of 1 to 200 characters."
        raise KindViolation(msg)
    return text


def _form(typed: str) -> str:
    """What a home is, as its record keeps it: " Flat" is "flat". Any other word has no picture."""
    word = typed.strip().lower()
    if word not in FORMS:
        raise KindViolation(FORM_SAYS)
    return word


def _account_number(typed: str, held: AttrValue | None) -> str:
    """An account's, a policy's or a pension's number: 6 to 34 digits; or, where the one on record has letters in it, 6
    to 34 characters as it is written (MA-471). Letters are no typing slip there alone: "O" for "0" is one elsewhere."""
    lettered = isinstance(held, str) and any(c.isalpha() for c in held)
    if len(typed) in ACCOUNT_LENGTHS and (_digits(typed, len(typed)) or (lettered and _is_written(typed))):
        return typed
    msg = f"An account number is 6 to 34 digits{' or letters' if lettered else ''}."
    raise KindViolation(msg)


def _is_written(typed: str) -> bool:
    """Whether it is a number as a provider writes one: letters and digits, with a digit among them, and one space,
    hyphen or slash at most between any two."""
    parts = "".join(" " if c in IN_NUMBERS else c for c in typed).split(" ")
    return all(p.isascii() and p.isalnum() for p in parts) and any(c.isdigit() for c in typed)


# ---------- the event ----------


def draft_of(figure: Figure, value: AttrValue, ccy: Currency) -> EventDraft:
    """The event that corrects `figure` to `value`, dated on the day of what it corrects: a `correction` of the figure
    or the field; for an entry, an `amendment` that states the whole of it, the amount or the day as corrected and the
    other as it stands."""
    entry = figure.entry
    if entry is None:
        return EventDraft(
            type=EventType.CORRECTION,
            effective_date=figure.day,
            payload={"field": figure.name, FIGURE: value},
            source=EventSource.INLINE_EDIT,
        )
    moved = figure.name == DAY
    return EventDraft(
        type=EventType.AMENDMENT,
        effective_date=date.fromisoformat(str(value)) if moved else entry.day,
        payload={TARGET: entry.seq, AMOUNT: Money(amount=entry.amount, currency=ccy) if moved else value},
        source=EventSource.INLINE_EDIT,
    )
