"""A record's dated figures and its one undated one (MA-217), read once for its return (`wealth/returns.py`), a home's
path (`wealth/trail.py`) and a pension's growth (`wealth/pension.py`, MA-471). Pure."""

from collections.abc import Sequence
from datetime import date
from decimal import Decimal
from typing import Final, NamedTuple

from mypaisa_agent.domain.home import Holding
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.money import Money
from mypaisa_agent.domain.records import Event
from mypaisa_agent.wealth.ledger import NOTE, amount_of, is_read_off, target_of

# The events whose figure is a dated valuation: an opening with a figure, a valuation, a balance checkpoint.
DATED_FIGURES: Final = frozenset({EventType.OPENING, EventType.VALUATION, EventType.BALANCE_CHECKPOINT})
# Of those, the ones someone dated themselves: an opening's day is only when the record was made.
WITH_A_DAY: Final = frozenset({EventType.VALUATION, EventType.BALANCE_CHECKPOINT})
A_VALUATION: Final = "a valuation"  # a valuation's note when neither the event nor the record names it
NO_DATE: Final = "a figure with no date"  # the undated figure's note when the record names none
VALUE_NOTE: Final = "value_note"
VALUED: Final = "valued"
UNDATED_VALUE: Final = "undated_value"
UNDATED_NOTE: Final = "undated_note"


class Valuation(NamedTuple):
    """One of a record's figures: its day (None for the one undated earlier value, Q1 b), its amount and its note.
    `read_off` says the event's own note opens "Read off" and nobody has corrected it since (MA-471)."""

    day: date | None
    amount: Decimal
    note: str | None
    read_off: bool = False


def _text(value: object) -> str | None:
    return value if isinstance(value, str) and value else None


def dated_valuations(holding: Holding, events: Sequence[Event]) -> tuple[Valuation, ...]:
    """The record's dated figures, oldest first: an opening with a figure (an empty opening is none), a valuation or a
    balance checkpoint; one dated the same day as another replaces it, as the fold lets the later one stand; a
    correction of the figure replaces the amount of the valuation it corrects, the one in force, and an amendment the
    amount and the day of the one it names (MA-471). The newest's note is
    the record's `value_note`, else its own; any other's, its own; with neither, "a valuation"."""
    held: list[tuple[date, int, Decimal, str | None, bool]] = []
    for event in sorted(events, key=lambda e: e.seq):
        if event.type is EventType.AMENDMENT:
            seq, day = target_of(event), event.effective_date
            held = [(day, seq, amount_of(event), v[3], False) if v[1] == seq else v for v in held]
            continue
        figure = event.figure
        if figure is None:
            continue
        if event.type is EventType.CORRECTION:
            if held:
                day, seq, _, note, _ = max(held, key=lambda v: (v[0], v[1]))
                held = [v for v in held if (v[0], v[1]) != (day, seq)]
                held.append((day, seq, figure.amount, note, False))
            continue
        if event.type not in DATED_FIGURES or (event.type is EventType.OPENING and figure.amount.is_zero()):
            continue
        held = [v for v in held if v[0] != event.effective_date]
        note = _text(event.payload.get(NOTE))
        held.append((event.effective_date, event.seq, figure.amount, note, is_read_off(note)))
    held.sort(key=lambda v: (v[0], v[1]))
    newest_note = _text(holding.state.attrs.get(VALUE_NOTE))
    out: list[Valuation] = []
    for i, (day, _, amount, note, read_off) in enumerate(held):
        newest = i == len(held) - 1
        said = (newest_note or note) if newest else note
        out.append(Valuation(day, amount, said or A_VALUATION, read_off))
    return tuple(out)


def is_dated(holding: Holding, events: Sequence[Event]) -> bool:
    """Whether the record says when it was valued, and not only when its figure was put on record."""
    return _text(holding.state.attrs.get(VALUED)) is not None or any(e.type in WITH_A_DAY for e in events)


def figure_day(holding: Holding, events: Sequence[Event]) -> date:
    """The day the figure in force went on record: its newest dated figure's, else the day the record is as of."""
    dated = dated_valuations(holding, events)
    day = dated[-1].day if dated else None
    return holding.state.as_of if day is None else day


def undated_valuation(holding: Holding) -> Valuation | None:
    """A record's one undated earlier value (Q1 b), when it holds one."""
    value = holding.state.attrs.get(UNDATED_VALUE)
    if not isinstance(value, Money):
        return None
    return Valuation(None, value.amount, _text(holding.state.attrs.get(UNDATED_NOTE)) or NO_DATE)
