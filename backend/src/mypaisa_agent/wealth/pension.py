"""How a pension grew (MA-471, docs/backend/pension-design.md §2): its values on record, and what of each was paid in.

**Money paid in is never growth.** A pension's value moves with what is paid in as well as with what investing did, so
growth is worked out only for a stretch whose payments are on record, and is not split out anywhere else.

- **The values** are the record's dated ones (`wealth/valuations.py`), and the newest is always the record's figure.
- **A payment** is a contribution or a withdrawal on its day. One with `since` is known only as a total between two
  days, and is spread evenly by days between them.
- **The told window** is the stretch for which what was paid in is on record. Contributions that each have their one day
  are a list that starts with the first of them, so the window runs from that one to the newest value and says nothing
  of the time before: one payment recorded last month never makes five years of pay-ins look like growth. Contributions
  known as totals between two days are the window themselves: the latest run of them that join up, a gap of up to 31
  days counting as joined. A dated contribution among totals is one more link of a run, and no proof that everything
  before the first total is listed. A withdrawal says nothing of what was paid in, so it makes no window.
- **A known day** is an end of a payment, or any day while payments are listed one by one; but never a day strictly
  inside a payment's own stretch, whose share by then is an estimate.
- **A stretch too long to spread** (over 762 days, two years and a month) is known only as a total: nobody can say when
  in it the money went in, and spreading it evenly would show early payments as growth. No day strictly inside it has a
  paid-in figure, and no yearly rate is worked out over one.
- **The yearly rate** (`rated`) is solved over the window: its first value as money in, each payment on its day or, one
  between two days, on the middle of them, and the newest value as money out. A payment is counted only for its part
  between the two values: what came before is in the first of them. Over less than about a year (334 days) there is
  none: a few months' growth, turned into a year's, would mislead.

Every sum is in `WIDE` and nothing is rounded here but by `Split`, which is what a page shows. Pure."""

from collections.abc import Sequence
from datetime import date, timedelta
from decimal import Decimal
from typing import Final, Literal, NamedTuple

from mypaisa_agent.domain.home import Holding
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.records import Event
from mypaisa_agent.wealth.deposits import months_before
from mypaisa_agent.wealth.ledger import NOTE, Entry, entries, is_read_off
from mypaisa_agent.wealth.rounding import ONE, WIDE, ZERO, js_round
from mypaisa_agent.wealth.rows import money_attr
from mypaisa_agent.wealth.valuation import SPREAD_EVENTS
from mypaisa_agent.wealth.valuations import dated_valuations
from mypaisa_agent.wealth.words import plural

type RangeId = Literal["3m", "1y", "3y", "5y", "all"]
type Untold = Literal["paid_unknown", "paid_too_broad", "paid_too_short"]

JOINED: Final = timedelta(days=31)  # a gap this long still joins two payments, and a known day speaks for one this near
TOO_LONG: Final = timedelta(days=762)  # two years and a month: past it a total is not spread
A_YEAR: Final = timedelta(days=334)  # a year less the 31 days a value may be from what it stands for
NEAR: Final = timedelta(days=45)  # how far a range's first value may be from its start
MONTHS_BACK: Final[tuple[tuple[RangeId, int], ...]] = (("3m", 3), ("1y", 12), ("3y", 36), ("5y", 60))
TWO_VALUES: Final = 2
MONTHS_A_YEAR: Final = 12
MONTH_DAYS: Final = Decimal("30.4375")  # 365.25 days a year


def yearly_income(holding: Holding, part: Decimal = ONE) -> Fig:
    """What a pension that pays an income pays a year, at a view's part of it: "£6,480 a year"."""
    paid = WIDE.multiply(money_attr(holding, "income_year") or ZERO, part)
    return Fig(amount=js_round(paid), currency=holding.record.ccy, post=" a year")


# ---------- what is on record ----------


class Value(NamedTuple):
    """What the pension was worth on a day; `read_off` when that was read off a graph's line."""

    day: date
    amount: Decimal
    read_off: bool = False


class Payment(NamedTuple):
    """Money paid in (above nothing) or taken out (below it), between `start` and `day`: one day when they are the
    same. `seq` is its event's."""

    start: date
    day: date
    amount: Decimal
    seq: int

    @property
    def is_total(self) -> bool:
        """Known only as a total between two days."""
        return self.start < self.day

    @property
    def is_too_long(self) -> bool:
        return self.day - self.start > TOO_LONG

    def holds(self, day: date) -> bool:
        """Whether `day` is strictly inside the payment's stretch, where nobody knows how much of it was made yet."""
        return self.start < day < self.day

    def _spread_to(self, day: date) -> Decimal:
        return WIDE.divide(
            WIDE.multiply(self.amount, Decimal((day - self.start).days)), Decimal((self.day - self.start).days)
        )

    def made_by(self, day: date) -> Decimal | None:
        """How much of it was made by the end of `day`, spread evenly by days; None inside a stretch too long to
        spread."""
        if day >= self.day:
            return self.amount
        if day <= self.start:
            return ZERO
        return None if self.is_too_long else self._spread_to(day)

    def made_before(self, day: date) -> Decimal:
        """How much was made by the first day of a told stretch. In one too long to spread, a day near its start counts
        none of it, so all of it is paid in since and none is left to growth; one near its end, its even share of the
        month left."""
        made = self.made_by(day)
        if made is None:
            return ZERO if day - self.start <= JOINED else self._spread_to(day)
        return made

    def made_at_last(self, day: date) -> Decimal:
        """How much was made by the last day of a told stretch. In one too long to spread, a day near its end counts
        all of it, for the same reason; one near its start, its even share of the month so far."""
        made = self.made_by(day)
        if made is None:
            return self.amount if self.day - day <= JOINED else self._spread_to(day)
        return made


class Window(NamedTuple):
    start: date
    end: date


class Part(NamedTuple):
    """A payment as the yearly rate counts it: its part between the two values, on `day`, the middle of `start` to
    `end` when it is a total."""

    day: date
    amount: Decimal
    start: date
    end: date
    seq: int

    @property
    def is_total(self) -> bool:
        return self.start < self.end


class Rated(NamedTuple):
    """What a yearly rate is solved over: the first value, the payments since in day order, and the newest value."""

    first: Value
    payments: tuple[Part, ...]
    newest: Value


class Split(NamedTuple):
    """A value and what it is made of, exact: what was there at the start of a stretch and what was paid in since.
    `is_estimate` when either end's paid-in figure is one. `grew` is worked out of the three as they are shown, whole,
    so they always add up."""

    base: Decimal
    paid: Decimal
    value: Decimal
    is_estimate: bool

    @property
    def grew(self) -> Decimal:
        return WIDE.subtract(js_round(self.value), WIDE.add(js_round(self.base), js_round(self.paid)))


class Stretch(NamedTuple):
    """A range: `start` the day it asks for, and its values from the one that stands for that day to the newest, none
    when it cannot be drawn. `is_told` when what was paid in is on record for all of it."""

    id: RangeId
    start: date
    values: tuple[Value, ...]
    is_told: bool = False


class Pension(NamedTuple):
    """A pension's values, oldest first, its payments in day order, and the window they tell."""

    values: tuple[Value, ...]
    payments: tuple[Payment, ...]
    window: Window | None
    is_listed: bool  # each contribution has its one day

    # ---------- what was paid in ----------

    def is_known(self, day: date) -> bool:
        """Whether what was paid in by `day` is on record, not worked out."""
        if self.window is None or any(p.holds(day) for p in self.payments):
            return False
        return self.is_listed or any(day in {p.start, p.day} for p in self.payments)

    def _is_near_known(self, day: date) -> bool:
        ends = {day, *(e for p in self.payments for e in (p.start, p.day))}
        return any(abs(e - day) <= JOINED and self.is_known(e) for e in ends)

    def is_told(self, start: date, end: date) -> bool:
        w = self.window
        if w is None or w.start - start > JOINED or end - w.end > JOINED:
            return False
        return self._is_near_known(start) and self._is_near_known(end)

    def paid_between(self, start: date, day: date, end: date) -> Decimal | None:
        """What was paid in, less what was taken out, after `start` and by `day`, in a told stretch from `start` to
        `end`; None on a day inside a stretch too long to spread."""
        out = ZERO
        if day == start:
            return out
        for p in self.payments:
            made = p.made_at_last(day) if day == end else p.made_by(day)
            if made is None:
                return None
            out = WIDE.add(out, WIDE.subtract(made, p.made_before(start)))
        return out

    def split(self, s: Stretch, value: Value) -> Split | None:
        """What `value`, one of a stretch's, is made of; None when that is not on record."""
        if not s.is_told:
            return None
        start, end = s.values[0], s.values[-1]
        paid = self.paid_between(start.day, value.day, end.day)
        if paid is None:
            return None
        known = value.day == start.day or (self.is_known(start.day) and self.is_known(value.day))
        return Split(start.amount, paid, value.amount, not known)

    def longest_total(self, start: date, end: date, past: timedelta = JOINED) -> Payment | None:
        """The longest of the payments too long to spread that a stretch crosses, by more than `past`: a value's own
        nearness, unless given."""
        crossed = [p for p in self.payments if p.is_too_long and min(p.day, end) - max(p.start, start) > past]
        return max(crossed, key=lambda p: p.day - p.start, default=None)

    # ---------- the ranges ----------

    def stretch(self, range_id: RangeId, start: date) -> Stretch:
        """The range from `start` to the newest value: its first value is the last within 45 days before that day or
        on it, else the first within 45 days after it."""
        before = [v for v in self.values if start - NEAR <= v.day <= start]
        after = [v for v in self.values if start < v.day <= start + NEAR]
        first = before[-1] if before else after[0] if after else None
        newest = self.values[-1]
        if first is None or first == newest:
            return Stretch(range_id, start, ())
        values = tuple(v for v in self.values if v.day >= first.day)
        return Stretch(range_id, start, values, self.is_told(first.day, newest.day))

    def stretches(self) -> tuple[Stretch, ...]:
        """3 months, 1, 3 and 5 years, then all of it when it reaches back over 45 days past 5 years or 5 years cannot
        be drawn. For a pension of two values or more."""
        first, newest = self.values[0].day, self.values[-1].day
        out = [self.stretch(range_id, months_before(newest, n)) for range_id, n in MONTHS_BACK]
        five = out[-1]
        if not five.values or five.start - first > NEAR:
            out.append(Stretch("all", first, self.values, self.is_told(first, newest)))
        return tuple(out)

    def grown(self) -> Split | None:
        """What the newest value is made of over the widest range that is told; None when none is."""
        if len(self.values) < TWO_VALUES:
            return None
        told = [s for s in self.stretches() if s.is_told]
        return self.split(told[-1], told[-1].values[-1]) if told else None

    # ---------- the yearly rate ----------

    def rated_from(self) -> Value | None:
        """The first value in the window, with another after it, when the window reaches the newest: what was paid in
        after its end would count as growth."""
        w = self.window
        if w is None or self.values[-1].day - w.end > JOINED:
            return None
        for since in (w.start, w.start - JOINED):
            inside = [v for v in self.values if v.day >= since]
            if len(inside) >= TWO_VALUES:
                return inside[0]
        return None

    def unplaced(self) -> Payment | None:
        """The payment, known only as a total over too long a stretch, that leaves the pension with no yearly rate."""
        first = self.rated_from()
        return None if first is None else self.longest_total(first.day, self.values[-1].day, timedelta(0))

    def rated(self) -> Rated | Untold:
        """What the yearly rate is solved over, or why there is none."""
        first, newest = self.rated_from(), self.values[-1]
        if first is None:
            return "paid_unknown"
        if self.unplaced() is not None:
            return "paid_too_broad"
        if newest.day - first.day < A_YEAR:
            return "paid_too_short"
        parts = [part for p in self.payments if (part := _between(p, first.day, newest.day)) is not None]
        return Rated(first, tuple(sorted(parts, key=lambda x: x.day)), newest)


def _between(p: Payment, first: date, newest: date) -> Part | None:
    """A payment's part between two values, or None when none of it is. One made on the first value's day is in that
    value already; one on the newest's day is in the newest."""
    if not p.is_total:
        return Part(p.day, p.amount, p.day, p.day, p.seq) if first < p.day <= newest else None
    start, end = max(p.start, first), min(p.day, newest)
    if start >= end:
        return None
    amount = p.amount
    if (start, end) != (p.start, p.day):
        days = Decimal((end - start).days)
        amount = WIDE.divide(WIDE.multiply(p.amount, days), Decimal((p.day - p.start).days))
    return Part(start + (end - start) // 2, amount, start, end, p.seq)


def months_apart(first: date, last: date) -> int:
    """Whole months from one day to another."""
    n = (last.year - first.year) * MONTHS_A_YEAR + last.month - first.month
    return n if months_before(last, n) >= first else n - 1


def short_text(first: date, last: date) -> str:
    """How short a stretch is, in whole months, or in days when it is under one: "3 months", "12 days"."""
    months = months_apart(first, last)
    return plural(months, "month") if months else plural((last - first).days, "day")


def span_text(p: Payment) -> str:
    """How long a payment's stretch is, in whole years or months: "5 years", "31 months"."""
    months = int(js_round(WIDE.divide(Decimal((p.day - p.start).days), MONTH_DAYS)))
    years, rest = divmod(months, MONTHS_A_YEAR)
    return plural(months, "month") if rest else plural(years, "year")


# ---------- reading a record ----------


def _values_of(holding: Holding, events: Sequence[Event], standing: Sequence[Entry]) -> tuple[Value, ...]:
    """The dated values, oldest first. The newest is the record's figure: where a correction dated after it was
    recorded keeps an earlier one in force (`wealth/valuation.py`), the ledger's own days say which that is."""
    held = [Value(v.day, v.amount, v.read_off) for v in dated_valuations(holding, events) if v.day is not None]
    if held and held[-1].amount != holding.state.value.amount:
        notes = {e.seq: e.payload.get(NOTE) for e in events}
        held = [
            Value(e.day, e.amount, e.set_by == e.seq and is_read_off(notes[e.seq]))
            for e in sorted(standing, key=lambda e: e.day)
            if e.is_balance and not e.is_empty
        ]
    return tuple(held)


def _window_of(paid_in: Sequence[Payment], values: Sequence[Value]) -> Window | None:
    """The stretch the contributions, in order of their first days, say what was paid in for."""
    if not paid_in or not values:
        return None
    if not any(p.is_total for p in paid_in):
        first, newest = paid_in[0].day, values[-1].day
        return Window(first, newest) if first <= newest else None
    runs: list[tuple[Window, bool]] = []
    for p in paid_in:
        if runs and p.start - runs[-1][0].end <= JOINED:
            run, has_total = runs[-1]
            runs[-1] = (Window(run.start, max(run.end, p.day)), has_total or p.is_total)
        else:
            runs.append((Window(p.start, p.day), p.is_total))
    return next(run for run, has_total in reversed(runs) if has_total)


def read_pension(holding: Holding, events: Sequence[Event]) -> Pension:
    """The pension's values and payments as they stand, and the window they tell."""
    standing = entries(events)
    values = _values_of(holding, events, standing)
    payments = tuple(
        sorted(
            Payment(e.since or e.day, e.day, e.amount if e.type is EventType.CONTRIBUTION else -e.amount, e.seq)
            for e in standing
            if e.type in SPREAD_EVENTS
        )
    )
    paid_in = [p for p in payments if p.amount > 0]
    return Pension(values, payments, _window_of(paid_in, values), not any(p.is_total for p in paid_in))
