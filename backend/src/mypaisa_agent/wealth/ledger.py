"""A record's payments and balances as they stand (MA-459, docs/backend/investments-design.md §9.1): its events read
once more, in the order they were recorded, with every correction and every amendment taken in.

`entries` walks the events by `seq`:

- a payment (a transaction event) or a dated figure (an opening with its figure, a balance checkpoint, a valuation)
  adds an entry; a figure on a day that has a balance replaces that balance, as the fold lets the later one stand;
- a `correction` of the figure changes the balance in force, the newest by day, and moves its day to the later of the
  two, exactly as the fold does;
- an `amendment` replaces its target's amount and day. The target is the `seq` of the event that added the entry, so a
  payment keeps its name however often it is amended.

So no two balances share a day, and the newest one is always the record's figure: `wealth/valuation.py` reads the
figure back from here once a balance is amended. An opening of nothing (`is_empty`) is an entry, because it is the
record's figure until a balance is recorded, but it is no balance anyone read off a statement: a balance may be moved
onto its day and takes its place.

`check_amendment` is what an amendment is refused for, before it is written. A message names no amount."""

from collections.abc import Sequence
from datetime import date
from decimal import Decimal
from typing import Final, NamedTuple

from mypaisa_agent.domain.kinds import FIGURES, TRANSACTIONS, EventType, KindViolation
from mypaisa_agent.domain.money import Money
from mypaisa_agent.domain.records import Event

AMOUNT = "amount"
TARGET = "target"
NOTE: Final = "note"
SINCE: Final = "since"
FEE_WORDS: Final = frozenset({"fee", "fees"})  # the word a fee's note opens with
READ_OFF: Final = ["read", "off"]  # the words the note of a value read off a graph opens with (MA-471)
# The events that add a balance: a correction of the figure changes one, and adds none.
BALANCES = FIGURES - {EventType.CORRECTION}


class Entry(NamedTuple):
    """A payment or a balance as it stands: the `seq` and type of the event that added it, its day and its amount in
    the record's own currency, and `set_by`, the last event that set either. `is_fee` says a withdrawal was a fee: it is
    money withdrawn like any other, and is named for what it was (MA-468). `since` is on a pension's payment known only
    as a total between two days (MA-471): the first of them, `day` the last."""

    seq: int
    type: EventType
    day: date
    amount: Decimal
    set_by: int
    is_fee: bool = False
    since: date | None = None

    @property
    def is_balance(self) -> bool:
        return self.type in BALANCES

    @property
    def is_empty(self) -> bool:
        """An opening of nothing: a record opened before anyone read its balance."""
        return self.type is EventType.OPENING and self.amount.is_zero()


def amount_of(event: Event) -> Decimal:
    """What a payment or an amendment carries, in the record's own currency."""
    money = event.payload.get(AMOUNT)
    if not isinstance(money, Money):
        msg = f"a {event.type} event carries its amount as money"
        raise TypeError(msg)
    return money.amount


def _opening_words(note: str, n: int) -> list[str]:
    return [word.rstrip(":,.;") for word in note.lower().split()[:n]]


def is_fee(event: Event) -> bool:
    """A withdrawal whose note opens with "Fee" or "Fees": what the account took for itself."""
    note = event.payload.get(NOTE)
    return (
        event.type is EventType.WITHDRAWAL and isinstance(note, str) and "".join(_opening_words(note, 1)) in FEE_WORDS
    )


def is_read_off(note: object) -> bool:
    """Whether a value's note opens "Read off": it was read off a graph's line, not written as a figure (MA-471)."""
    return isinstance(note, str) and _opening_words(note, len(READ_OFF)) == READ_OFF


def since_of(event: Event) -> date | None:
    """The first of the two days a payment was made between, when it is known only as a total (MA-471)."""
    since = event.payload.get(SINCE)
    return date.fromisoformat(since) if isinstance(since, str) else None


def target_of(event: Event) -> int:
    """The `seq` of the entry an amendment replaces."""
    target = event.payload.get(TARGET)
    if not isinstance(target, Decimal):
        msg = "an amendment names the event it corrects"
        raise TypeError(msg)
    return int(target)


def newest_balance(standing: Sequence[Entry]) -> Entry | None:
    """The balance in force: the newest by day (no two share one), or None while there is none."""
    return max((e for e in standing if e.is_balance), key=lambda e: e.day, default=None)


def entries(events: Sequence[Event]) -> tuple[Entry, ...]:
    """The record's payments and balances as they stand after `events`, in the order their events were recorded. An
    amendment whose target does not stand, or whose balance lands on another's day, is a `ValueError`: the write
    service refuses both before they are written (`check_amendment`)."""
    standing: dict[int, Entry] = {}
    for event in sorted(events, key=lambda e: e.seq):
        if event.type is EventType.AMENDMENT:
            _amend(standing, event)
        elif event.type in TRANSACTIONS:
            standing[event.seq] = Entry(
                event.seq,
                event.type,
                event.effective_date,
                amount_of(event),
                event.seq,
                is_fee(event),
                since_of(event),
            )
        elif (figure := event.figure) is None:
            continue
        elif event.type is EventType.CORRECTION:
            _correct(standing, event, figure)
        else:
            for replaced in [e.seq for e in standing.values() if e.is_balance and e.day == event.effective_date]:
                del standing[replaced]
            standing[event.seq] = Entry(event.seq, event.type, event.effective_date, figure.amount, event.seq)
    return tuple(standing[seq] for seq in sorted(standing))


def _correct(standing: dict[int, Entry], event: Event, figure: Money) -> None:
    held = newest_balance(tuple(standing.values()))
    if held is None:
        msg = f"event {event.seq} corrects a balance, and the record has none"
        raise ValueError(msg)
    standing[held.seq] = held._replace(day=max(held.day, event.effective_date), amount=figure.amount, set_by=event.seq)


def _amend(standing: dict[int, Entry], event: Event) -> None:
    try:
        target = check_amendment(tuple(standing.values()), target_of(event), event.effective_date)
    except KindViolation as e:
        msg = f"event {event.seq} amends an entry that cannot be amended so: {e}"
        raise ValueError(msg) from e
    if target.is_balance:
        for empty in [e.seq for e in standing.values() if e.is_empty and e.day == event.effective_date]:
            del standing[empty]  # an opening of nothing gives way to the balance moved onto its day
    standing[target.seq] = target._replace(day=event.effective_date, amount=amount_of(event), set_by=event.seq)


def check_amendment(standing: Sequence[Entry], target: int, day: date) -> Entry:
    """The entry that an amendment of event `target`, dated `day`, corrects, as it stands; or a `KindViolation`: the
    target is no payment or balance that stands, a balance would move onto a day that already has one, or a payment made
    between two days (MA-471) would end on or before the first of them."""
    entry = next((e for e in standing if e.seq == target), None)
    if entry is None:
        msg = "an amendment names a payment or a balance that stands"
        raise KindViolation(msg)
    if entry.is_balance and any(e.is_balance and not e.is_empty and e.seq != target and e.day == day for e in standing):
        msg = "another balance is already on that day"
        raise KindViolation(msg)
    if entry.since is not None and day <= entry.since:
        msg = "a payment made between two days ends after the first of them"
        raise KindViolation(msg)
    return entry
