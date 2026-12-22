"""A record's growth (MA-217, home-slice-design §12; ARCHITECTURE §6): the XIRR over its dated flows, the XIRR over a
pension's dated valuations, or the household's default rate, each with the method that gave it and what was solved.

**XIRR, exactly as the stub solves it** (`web/src/lib/stub/loans.ts` `xirr`), in exact Decimal: years are whole days
from the first flow ÷ 365.25; Newton's method from 8%, at most 50 steps, each `r - npv(r) ÷ npv'(r)`, stopping when a
step moves less than 1E-9; a step that is not a number, or that falls to -99% or below, gives way to 200 halvings of
[-99%, 1,000%], whose midpoint is the step. Every step is kept, so the working can show them.

**No rate** (Q4 c, the lead's rule of 11 Dec 2026, the same at both doors): flows that all go one way have none
(`one_sided`); nor do flows that meet at no rate from -99% to 1,000% (`no_root`): a converged rate outside that range
(the board's made-up allotment meets only at 361,491% a year), a bisection whose two ends have the same sign (no root
in the bracket), or 50 steps that end unconverged. The words then say why no XIRR is shown.

Every quotient and power is taken in `WIDE`, 60 significant digits (lesson 68); `(1 + r)^y` is Decimal's own power,
never a float. No rate is written in code: the default is the household's setting (S12).

**Which method, by the kind's growth** (§6.2's table): `xirr_or_default` solves its transaction events (a contribution
or buy put in, a withdrawal or sell taken out) with its value on its day as the closing flow, or else takes the default;
`valuation_xirr` solves its first and newest dated valuations, or with fewer than two takes the default; the kinds that
take no XIRR (`fixed_maturity`, `valuation_cagr`, `none`) carry only their method (Q4 a)."""

from collections.abc import Sequence
from datetime import date
from decimal import ROUND_HALF_UP, Decimal, Overflow
from typing import Literal, NamedTuple

from mypaisa_agent.domain.assets import PaymentWay, ShownMethod
from mypaisa_agent.domain.home import Holding
from mypaisa_agent.domain.household import HouseholdSettings
from mypaisa_agent.domain.kinds import EventType, GrowthMethod
from mypaisa_agent.domain.money import Money
from mypaisa_agent.domain.records import Event
from mypaisa_agent.wealth.ledger import NOTE, Entry, amount_of, entries, is_fee
from mypaisa_agent.wealth.rounding import ONE, WIDE, ZERO

YEAR_DAYS = Decimal("365.25")
NEWTON_FROM = Decimal("0.08")
STEP_LIMIT = 50
CONVERGED = Decimal("1E-9")
LOW = Decimal("-0.99")
HIGH = Decimal(10)
HALVINGS = 200
HUNDRED = Decimal(100)
TWO = Decimal(2)
YEAR_PLACES = Decimal("0.01")

# The events that move money in or out of a record, and which way (in is money put in, a negative flow).
MONEY_IN = frozenset({EventType.CONTRIBUTION, EventType.BUY})
MONEY_OUT = frozenset({EventType.WITHDRAWAL, EventType.SELL})
# The events whose figure is a dated valuation: an opening with a figure, a valuation, a balance checkpoint.
DATED_FIGURES = frozenset({EventType.OPENING, EventType.VALUATION, EventType.BALANCE_CHECKPOINT})
A_VALUATION = "a valuation"  # a valuation's note when neither the event nor the record names it
NO_DATE = "a figure with no date"  # the undated figure's note when the record names none
VALUE_NOTE = "value_note"
UNDATED_VALUE = "undated_value"
UNDATED_NOTE = "undated_note"

type Reason = Literal["one_sided", "no_root"]
# The kinds that take no XIRR carry only their method (Q4 a).
NO_XIRR: dict[GrowthMethod, ShownMethod] = {
    GrowthMethod.FIXED_MATURITY: "fixed_maturity",
    GrowthMethod.VALUATION_CAGR: "valuation_cagr",
    GrowthMethod.NONE: "none",
}


class Flow(NamedTuple):
    """A dated flow: money put `in` (negative), taken `out` (positive), or the `value` that closes them (positive)."""

    day: date
    amount: Decimal
    what: Literal["in", "out", "value"]


class Solve(NamedTuple):
    """The rate the flows net to nothing at (a fraction a year), every step from 8% on, or no rate and why."""

    rate: Decimal | None
    steps: tuple[Decimal, ...]
    reason: Reason | None


class Valuation(NamedTuple):
    """One of a valuation kind's figures: its day (None for the one undated earlier value, Q1 b), amount and note."""

    day: date | None
    amount: Decimal
    note: str | None


class Growth(NamedTuple):
    """How a record grows. `rate_pct` is a percentage a year: the solve's rate x 100, or the household's default; None
    for a kind that takes no XIRR (Q4 a) and for an XIRR that could not be worked out. `flows` is what was solved, the
    closing figure last; `valuations` a valuation kind's dated figures, oldest first; `undated` its undated one."""

    method: ShownMethod
    rate_pct: Decimal | None
    flows: tuple[Flow, ...]
    valuations: tuple[Valuation, ...]
    undated: Valuation | None
    solve: Solve | None


def years_between(first: date, day: date) -> Decimal:
    """Whole days from `first` to `day` ÷ 365.25, exactly (negative before `first`)."""
    return WIDE.divide(Decimal((day - first).days), YEAR_DAYS)


def year_text(years: Decimal) -> str:
    """Years as the working writes them: two places, a half rounded up (`toFixed(2)`): "0.00", "1.65"."""
    return f"{years.quantize(YEAR_PLACES, rounding=ROUND_HALF_UP, context=WIDE):f}"


class _Npv:
    """The flows' net present value and its slope at a rate, each term `amount ÷ (1 + r)^years`."""

    def __init__(self, flows: Sequence[Flow]) -> None:
        first = flows[0].day
        self._terms = [(years_between(first, f.day), f.amount) for f in flows]

    def at(self, r: Decimal) -> Decimal:
        base = WIDE.add(ONE, r)
        out = ZERO
        for years, amount in self._terms:
            out = WIDE.add(out, WIDE.divide(amount, WIDE.power(base, years)))
        return out

    def slope(self, r: Decimal) -> Decimal:
        base = WIDE.add(ONE, r)
        out = ZERO
        for years, amount in self._terms:
            term = WIDE.divide(WIDE.multiply(-years, amount), WIDE.power(base, WIDE.add(years, ONE)))
            out = WIDE.add(out, term)
        return out


def _bisect(npv: _Npv) -> Decimal:
    """200 halvings of [-99%, 1,000%], keeping the half where the value changes sign, and the midpoint of what is
    left. The caller has checked that the ends differ in sign."""
    lo, hi = LOW, HIGH
    at_lo = npv.at(lo)
    for _ in range(HALVINGS):
        mid = WIDE.divide(WIDE.add(lo, hi), TWO)
        at_mid = npv.at(mid)
        if WIDE.multiply(at_lo, at_mid) <= 0:
            hi = mid
        else:
            lo, at_lo = mid, at_mid
    return WIDE.divide(WIDE.add(lo, hi), TWO)


def _newton_step(npv: _Npv, r: Decimal) -> Decimal | None:
    """`r - npv(r) / npv'(r)`, or None where JavaScript's would not be a finite number: a slope of nothing, or a rate
    so large that `(1 + r)^years` overflows (the stub's terms are then 0 and its step infinite)."""
    try:
        slope = npv.slope(r)
        return None if slope.is_zero() else WIDE.subtract(r, WIDE.divide(npv.at(r), slope))
    except Overflow:
        return None


def xirr(flows: Sequence[Flow]) -> Solve:
    """The yearly rate at which `flows` net to nothing, with every step (`loans.ts` `xirr`), or no rate and why."""
    if not any(f.amount < 0 for f in flows) or not any(f.amount > 0 for f in flows):
        return Solve(None, (), "one_sided")
    npv = _Npv(flows)
    r = NEWTON_FROM
    steps = [r]
    for _ in range(STEP_LIMIT):
        step = _newton_step(npv, r)
        if step is None or step <= LOW:
            if WIDE.multiply(npv.at(LOW), npv.at(HIGH)) > 0:  # no root in the bracket to halve
                return Solve(None, tuple(steps), "no_root")
            step = _bisect(npv)
        steps.append(step)
        if abs(WIDE.subtract(step, r)) < CONVERGED:
            in_range = LOW <= step <= HIGH
            return Solve(step if in_range else None, tuple(steps), None if in_range else "no_root")
        r = step
    return Solve(None, tuple(steps), "no_root")


def flow_events(events: Sequence[Event]) -> list[Event]:
    """The record's transaction events that move money in or out, in the order they were recorded: what an XIRR over
    pay-ins solves, before its closing value."""
    return [e for e in events if e.type in MONEY_IN or e.type in MONEY_OUT]


def moves_of(events: Sequence[Event]) -> list[Entry]:
    """An account's every pay-in and pay-out as it stands (`wealth/ledger.py`: an amended one as corrected), by day and
    then as recorded (MA-459)."""
    return sorted(
        (e for e in entries(events) if e.type in MONEY_IN or e.type in MONEY_OUT), key=lambda e: (e.day, e.seq)
    )


def counted_flows(holding: Holding, events: Sequence[Event]) -> list[Entry]:
    """The pay-ins and pay-outs that count toward the record's return. A backdated kind's (MA-459) go by day, whatever
    order they were recorded in, and one made after the balance's own day is left out: the balance does not hold it
    yet, so counting it would read as a loss. Every other kind's are as they always were, each one, as recorded."""
    if holding.spec.backdated:
        return [e for e in moves_of(events) if e.day <= holding.state.as_of]
    return [Entry(e.seq, e.type, e.effective_date, amount_of(e), e.seq, is_fee(e)) for e in flow_events(events)]


def way_of(entry: Entry) -> PaymentWay:
    """What a payment was: put in, withdrawn, or a fee, which is money withdrawn that went to the account (MA-468)."""
    if entry.type in MONEY_IN:
        return "in"
    return "fee" if entry.is_fee else "out"


def flow_of(entry: Entry) -> Flow:
    """A pay-in as a negative flow, a pay-out as a positive one."""
    if entry.type in MONEY_IN:
        return Flow(entry.day, -entry.amount, "in")
    return Flow(entry.day, entry.amount, "out")


def _text(value: object) -> str | None:
    return value if isinstance(value, str) and value else None


def _flows_of(holding: Holding, events: Sequence[Event]) -> tuple[Flow, ...]:
    """Each pay-in or pay-out that counts, then the value on its day: empty when there is no pay-in or pay-out."""
    moved = counted_flows(holding, events)
    if not moved:
        return ()
    flows = [flow_of(e) for e in moved]
    flows.append(Flow(holding.state.as_of, holding.state.value.amount, "value"))
    return tuple(flows)


def _dated_valuations(holding: Holding, events: Sequence[Event]) -> tuple[Valuation, ...]:
    """The record's dated figures, oldest first: an opening with a figure (an empty opening is none), a valuation or a
    balance checkpoint; one dated the same day as another replaces it, as the fold lets the later one stand; a
    correction of the figure replaces the amount of the valuation it corrects, the one in force. The newest's note is
    the record's `value_note`, else its own; any other's, its own; with neither, "a valuation"."""
    held: list[tuple[date, int, Decimal, str | None]] = []
    for event in sorted(events, key=lambda e: e.seq):
        figure = event.figure
        if figure is None:
            continue
        if event.type is EventType.CORRECTION:
            if held:
                day, seq, _, note = max(held, key=lambda v: (v[0], v[1]))
                held = [v for v in held if (v[0], v[1]) != (day, seq)]
                held.append((day, seq, figure.amount, note))
            continue
        if event.type not in DATED_FIGURES or (event.type is EventType.OPENING and figure.amount.is_zero()):
            continue
        held = [v for v in held if v[0] != event.effective_date]
        held.append((event.effective_date, event.seq, figure.amount, _text(event.payload.get(NOTE))))
    held.sort(key=lambda v: (v[0], v[1]))
    newest_note = _text(holding.state.attrs.get(VALUE_NOTE))
    out: list[Valuation] = []
    for i, (day, _, amount, note) in enumerate(held):
        newest = i == len(held) - 1
        said = (newest_note or note) if newest else note
        out.append(Valuation(day, amount, said or A_VALUATION))
    return tuple(out)


def _undated(holding: Holding) -> Valuation | None:
    """A valuation kind's one undated earlier value (Q1 b), when the record holds one."""
    value = holding.state.attrs.get(UNDATED_VALUE)
    if not isinstance(value, Money):
        return None
    return Valuation(None, value.amount, _text(holding.state.attrs.get(UNDATED_NOTE)) or NO_DATE)


def _measured(
    method: ShownMethod, flows: tuple[Flow, ...], valuations: tuple[Valuation, ...], undated: Valuation | None
) -> Growth:
    solve = xirr(flows)
    rate = None if solve.rate is None else WIDE.multiply(solve.rate, HUNDRED)
    return Growth(method, rate, flows, valuations, undated, solve)


def growth_of(holding: Holding, events: Sequence[Event], settings: HouseholdSettings) -> Growth:
    """How the record grows, by its kind's growth method (§6.2): its XIRR and what was solved, the household's default,
    or only the method of a kind that takes no XIRR. `events` are the record's own, in the order recorded."""
    match holding.spec.growth:
        case GrowthMethod.XIRR_OR_DEFAULT:
            flows = _flows_of(holding, events)
            if flows:
                return _measured("xirr", flows, (), None)
            return Growth("default", settings.default_growth_pct, (), (), None, None)
        case GrowthMethod.VALUATION_XIRR:
            valuations = _dated_valuations(holding, events)
            undated = _undated(holding)
            if len(valuations) >= 2:  # noqa: PLR2004 - the first and the newest
                first, newest = valuations[0], valuations[-1]
                if first.day is None or newest.day is None:  # dated by construction; a guard for the type
                    msg = "a dated valuation has its day"
                    raise ValueError(msg)
                flows = (Flow(first.day, -first.amount, "in"), Flow(newest.day, newest.amount, "value"))
                return _measured("valuation_xirr", flows, valuations, undated)
            return Growth("default", settings.default_growth_pct, (), valuations, undated, None)
        case GrowthMethod.FIXED_MATURITY | GrowthMethod.VALUATION_CAGR | GrowthMethod.NONE:
            return Growth(NO_XIRR[holding.spec.growth], None, (), (), None, None)
