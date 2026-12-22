"""The curve of recorded balances against the money put in (MA-459, docs/backend/investments-design.md §3), for one
account or for several together: the points, the steps, and the five ranges with their scales and what each did.

- A point is a balance someone recorded, never one worked out between two. A `Dot` carries what the caller read: the
  balance, and what had been paid in and taken out by that balance's day.
- Every height is a part of the largest amount on the curve, so the door places a point with no money arithmetic. A
  range's `low` and `high` are its foot and head on that same scale.
- **Ranges.** A window opens today less 1, 6 or 12 months, or on the tax year's first day (6 April, or 1 April for a
  curve held in India). Its base is the last balance in the 7 days up to that, else the first after it, and it is drawn
  from the earlier of the two. With fewer than two balances from its base it is `off`, and says why.
- No string here holds an amount but the scale's labels, which are flagged (`ChartTick.amount`) and masked with the
  figures.

Every sum is in `WIDE`; a figure is rounded once, where it is shown. Pure."""

from collections.abc import Sequence
from datetime import date, timedelta
from decimal import ROUND_CEILING, ROUND_HALF_EVEN, Decimal
from typing import Final, Literal, NamedTuple

from mypaisa_agent.domain.asset_sheet import (
    ChartTick,
    CurveKey,
    CurveMark,
    CurvePoint,
    CurveRange,
    CurveSection,
    CurveStep,
    GainFig,
)
from mypaisa_agent.domain.assets import Bit
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.numbers import decimal_text
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.wealth.deposits import add_months, day_in
from mypaisa_agent.wealth.fx import CURRENCY_SYMBOL
from mypaisa_agent.wealth.money_text import format_money
from mypaisa_agent.wealth.rounding import ONE, WIDE, ZERO, js_round
from mypaisa_agent.wealth.words import CENTS, HUNDRED, MONTHS, day_label, places_pct, short_day

type RangeId = Literal["1m", "6m", "1y", "tax", "all"]

UP: Final = "\u25b2 "  # the board's arrows: colour is never the only sign of a gain or a loss
DOWN: Final = "\u25bc "
TWO_BALANCES: Final = 2  # a line needs two
BASE_DAYS: Final = timedelta(days=7)
HEADROOM: Final = Decimal("0.08")
FOOTROOM: Final = Decimal("0.12")
PLACES: Final = Decimal("0.000001")  # a place on the curve: finer than a pixel on any screen
TICKS: Final = Decimal(4)
NICE: Final = (ONE, Decimal(2), Decimal("2.5"), Decimal(5), Decimal(10))
THOUSAND: Final = Decimal(1000)
# An axis label's room: a date nearer to either end than this would touch the label there.
NEAR_START: Final = Decimal("0.11")
NEAR_END: Final = Decimal("0.88")
UK_TAX: Final = (4, 6)
INDIA_TAX: Final = (4, 1)

RANGE_MONTHS: Final[tuple[tuple[RangeId, str, int], ...]] = (("1m", "1M", 1), ("6m", "6M", 6), ("1y", "1Y", 12))
OFF_WHEN: Final[dict[RangeId, str]] = {
    "1m": "in the last month",
    "6m": "in the last 6 months",
    "1y": "in the last year",
    "tax": "this tax year",
}


class Dot(NamedTuple):
    """A recorded balance and the money paid in and taken out by its day, each unrounded, in the curve's currency."""

    day: date
    balance: Decimal
    paid: Decimal
    taken: Decimal

    @property
    def net(self) -> Decimal:
        return WIDE.subtract(self.paid, self.taken)

    @property
    def gain(self) -> Decimal:
        return WIDE.subtract(self.balance, self.net)


class Curve(NamedTuple):
    """What a curve is drawn from: its dots and steps in day order, its marks, and whether an account joins it after
    its first day (`joined`, the last day one does), when a range that spans the joining says nothing of what was paid
    in."""

    dots: Sequence[Dot]
    steps: Sequence[tuple[date, Decimal]]
    marks: Sequence[CurveMark]
    ccy: Currency
    today: date
    india: bool
    joined: date | None = None


class Told(NamedTuple):
    """The curve's words, which differ between one account and several."""

    title: str
    foot: str
    aria: str


# ---------- figures ----------


def whole(n: Decimal, ccy: Currency, pre: str | None = None) -> Fig:
    return Fig(amount=js_round(n), currency=ccy, pre=pre)


def arrow(n: Decimal) -> str | None:
    """The way a figure went, once it is rounded as it is shown; none at nothing."""
    shown = js_round(n)
    return None if shown.is_zero() else (UP if shown > 0 else DOWN)


def gain_fig(gain: Decimal, paid: Decimal | None, ccy: Currency) -> GainFig:
    """What the investments did, its size after its arrow, and its part of what went in (`paid`; none given, none
    said). A gain that rounds to nothing is "Gain", with no arrow."""
    pre = arrow(gain)
    pct = None if paid is None or paid <= 0 else gain_pct(gain, paid)
    return GainFig(
        word="Loss" if pre == DOWN else "Gain",
        fig=whole(gain.copy_abs(), ccy, pre),
        pct=pct,
        up=None if pre is None else pre == UP,
    )


def gain_pct(gain: Decimal, paid: Decimal) -> str:
    """A gain as a part of what went in, to one place: "19.0%"; "0.0%" for one that rounds to nothing as an amount."""
    held = ZERO if js_round(gain).is_zero() else gain
    return places_pct(WIDE.divide(WIDE.multiply(held, HUNDRED), paid), 1)


def words(text: str) -> Bit:
    return Bit(text=text)


def amount(n: Decimal, ccy: Currency, pre: str | None = None) -> Bit:
    return Bit(fig=whole(n, ccy, pre))


# ---------- the scale ----------


def _place(n: Decimal) -> Decimal:
    held = n.quantize(PLACES, rounding=ROUND_HALF_EVEN, context=WIDE)
    return held.copy_abs() if held.is_zero() else held


def nice_step(low: Decimal, high: Decimal) -> Decimal:
    """The step between a scale's lines: 1, 2, 2.5 or 5 of a power of ten, at most five lines to the window."""
    raw = WIDE.divide(WIDE.subtract(high, low), TICKS)
    power = ONE.scaleb(raw.adjusted())
    return next(step for k in NICE if (step := WIDE.multiply(k, power)) >= raw)


def scale_text(n: Decimal, ccy: Currency) -> str:
    """A label on the scale, as the board writes it: "£0", "£500", "£2.5k", "₹5L", "₹1.2Cr"; written in full where two
    places of its unit would not say it."""
    units = (
        ((Decimal(10_000_000), "Cr"), (Decimal(100_000), "L"), (THOUSAND, "k"))
        if ccy == "INR"
        else ((Decimal(1_000_000), "m"), (THOUSAND, "k"))
    )
    size = n.copy_abs()
    unit = next(((u, name) for u, name in units if size >= u), None)
    if unit is not None:
        held = WIDE.divide(size, unit[0])
        if held == held.quantize(CENTS, context=WIDE):
            return f"{'-' if n < 0 else ''}{CURRENCY_SYMBOL[ccy]}{decimal_text(held)}{unit[1]}"
    return format_money(n, ccy, whole=n == n.to_integral_value())


def _ys(low: Decimal, high: Decimal, ccy: Currency) -> tuple[ChartTick, ...]:
    """The scale's lines between two amounts, each placed between them, 0 to 1."""
    step = nice_step(low, high)
    at = WIDE.multiply(WIDE.divide(low, step).to_integral_value(rounding=ROUND_CEILING), step)
    out: list[ChartTick] = []
    while at <= high:
        up = WIDE.divide(WIDE.subtract(at, low), WIDE.subtract(high, low))
        out.append(ChartTick(label=scale_text(at, ccy), at=_place(up), amount=True))
        at = WIDE.add(at, step)
    return tuple(out)


# ---------- the days ----------


def tax_start(day: date, india: bool) -> date:  # noqa: FBT001 - where the money is held
    """The first day of the tax year `day` falls in: 6 April, or 1 April in India."""
    month, first = INDIA_TAX if india else UK_TAX
    start = date(day.year, month, first)
    return start if day >= start else date(day.year - 1, month, first)


def tax_label(start: date) -> str:
    """ "Tax year 2026-27"."""
    return f"Tax year {start.year}-{(start.year + 1) % 100:02d}"


def _months_back(day: date, n: int) -> date:
    return date.fromisoformat(day_in(add_months(day.isoformat(), -n), day.day))


def _xs(range_id: RangeId, start: date, today: date, india: bool) -> tuple[ChartTick, ...]:  # noqa: FBT001 - as above
    """The days under a window: its own start, then the years, the months, the quarters or the thirds of a month that
    leave the ends room, then Today."""
    span = Decimal((today - start).days)

    def at(day: date) -> Decimal:
        return WIDE.divide(Decimal((day - start).days), span)

    firsts = [
        date.fromisoformat(f"{add_months(start.isoformat(), m)}-01")
        for m in range((today.year - start.year) * 12 + today.month - start.month + 1)
    ]
    month = MONTHS[start.month - 1]
    match range_id:
        case "all":
            first, marks = f"{month} {start.year}", [(d, str(d.year)) for d in firsts if d.month == 1]
        case "1m":
            thirds = [d.replace(day=n) for d in firsts for n in (1, 11, 21)]
            first, marks = short_day(start.isoformat()), [(d, short_day(d.isoformat())) for d in thirds]
        case "6m":
            first, marks = month, [(d, MONTHS[d.month - 1]) for d in firsts]
        case _:
            quarters = [(d, MONTHS[d.month - 1]) for d in firsts if d.month % 3 == 1]
            tax = short_day(tax_start(today, india).isoformat())
            first, marks = tax if range_id == "tax" else f"{month} {start.year}", quarters
    return (
        ChartTick(label=first, at=ZERO),
        *(ChartTick(label=text, at=_place(at(d))) for d, text in marks if NEAR_START < at(d) < NEAR_END),
        ChartTick(label="Today", at=ONE),
    )


# ---------- a range ----------


def _said(c: Curve, base: Dot, last: Dot) -> tuple[Bit, ...] | None:
    """What a range did, from the balance it starts on to the newest: "From £20,310 on Sun 5 Apr 2026: £4,000 paid in,
    and the investments gained ▲ £2,750." None where no payment is on record, or where an account joins the curve on
    the way: its earlier payments were not paid in then."""
    if not c.steps or (c.joined is not None and c.joined > base.day):
        return None
    paid, taken = WIDE.subtract(last.paid, base.paid), WIDE.subtract(last.taken, base.taken)
    did = WIDE.subtract(last.gain, base.gain)
    out = [
        words("From "),
        amount(base.balance, c.ccy),
        words(f" on {day_label(base.day.isoformat(), with_year=True)}: "),
    ]
    out += [amount(paid, c.ccy), words(" paid in")] if paid > 0 else [words("nothing paid in")]
    if taken > 0:
        out += [words(", "), amount(taken, c.ccy), words(" withdrawn")]
    pre = arrow(did)
    out += [
        words(f", and the investments {'lost' if pre == DOWN else 'gained'} "),
        amount(did.copy_abs(), c.ccy, pre),
        words("."),
    ]
    return tuple(out)


def _window(c: Curve, start: date, shown: Sequence[Dot]) -> tuple[Decimal, Decimal]:
    """The amounts a window's foot and head stand at: what is drawn in it, with 12% of its span below (never under
    nothing) and 8% above. The join from a balance before the window counts where it comes in."""
    drawn = [d.balance for d in shown]
    before = next((d for d in reversed(c.dots) if d.day < start), None)
    if before is not None and shown[0].day > start:
        part = WIDE.divide(Decimal((start - before.day).days), Decimal((shown[0].day - before.day).days))
        rise = WIDE.multiply(WIDE.subtract(shown[0].balance, before.balance), part)
        drawn.append(WIDE.add(before.balance, rise))
    in_force = [net for day, net in c.steps if day <= start][-1:]
    drawn += [*in_force, *(net for day, net in c.steps if day > start)]
    low, high = min(drawn), max(drawn)
    span = WIDE.subtract(high, low)
    room = span if span > 0 else max(high.copy_abs(), ONE)  # a flat line still has room above and below it
    foot = WIDE.subtract(low, WIDE.multiply(room, FOOTROOM))
    return max(ZERO, foot) if low >= 0 else foot, WIDE.add(high, WIDE.multiply(room, HEADROOM))


def _range(c: Curve, range_id: RangeId, label: str, opens: date, scale: Decimal) -> CurveRange:
    base = next((d for d in reversed(c.dots) if opens - BASE_DAYS <= d.day <= opens), None)
    if base is None:
        base = next((d for d in c.dots if d.day > opens), None)
    shown = [] if base is None else [d for d in c.dots if d.day >= base.day]
    start = opens if base is None else min(opens, base.day)
    end = c.today.isoformat()
    if base is None or len(shown) < TWO_BALANCES:
        none = f"{'one' if shown else 'no'} balance {OFF_WHEN[range_id]}"
        return CurveRange(
            id=range_id, label=label, off=none, start=start.isoformat(), end=end, low=ZERO, high=ONE, xs=(), ys=()
        )
    low, high = _window(c, start, shown)
    return CurveRange(
        id=range_id,
        label=label,
        start=start.isoformat(),
        end=end,
        low=_place(WIDE.divide(low, scale)),
        high=_place(WIDE.divide(high, scale)),
        xs=_xs(range_id, start, c.today, c.india),
        ys=_ys(low, high, c.ccy),
        said=_said(c, base, shown[-1]),
    )


def _all(c: Curve, scale: Decimal) -> CurveRange:
    first = min([c.dots[0].day, *(day for day, _ in c.steps[:1])])
    lowest = min([ZERO, *(d.balance for d in c.dots), *(net for _, net in c.steps)])
    high = WIDE.multiply(scale, WIDE.add(ONE, HEADROOM))
    return CurveRange(
        id="all",
        label="All",
        start=first.isoformat(),
        end=c.today.isoformat(),
        low=_place(WIDE.divide(lowest, scale)),
        high=_place(WIDE.divide(high, scale)),
        xs=_xs("all", first, c.today, c.india),
        ys=_ys(lowest, high, c.ccy),
    )


# ---------- the section ----------


def _point(dot: Dot, ccy: Currency, scale: Decimal) -> CurvePoint:
    """A dot as it is read. Before any payment on record there is no money in to set the balance against, so none is
    said, nor a gain."""
    known = dot.paid > 0
    return CurvePoint(
        day=dot.day.isoformat(),
        label=day_label(dot.day.isoformat(), with_year=True),
        balance=whole(dot.balance, ccy),
        money_in=whole(dot.net, ccy) if known else None,
        gain=gain_fig(dot.gain, dot.paid, ccy) if known else None,
        y=_place(WIDE.divide(dot.balance, scale)),
        in_y=_place(WIDE.divide(dot.net, scale)) if known else None,
    )


def curve_section(c: Curve, told: Told) -> CurveSection:
    """The curve of two balances or more."""
    largest = max([*(d.balance for d in c.dots), *(net for _, net in c.steps)])
    scale = largest if largest > 0 else ONE
    taken = any(d.taken > 0 for d in c.dots)
    marked = {m.way for m in c.marks}
    put = "Money in, net" if taken else "Money in"
    keys = [CurveKey(key="balance", text="Balance")]
    if c.steps:
        keys += [
            CurveKey(key="in", text="Money in, net of what came out" if taken else "Money in"),
            CurveKey(key="gain", text=f"{UP}Gain"),
            CurveKey(key="loss", text=f"{DOWN}Loss"),
        ]
    keys += [CurveKey(key="paid", text="Invested")] if "in" in marked else []
    keys += [CurveKey(key="taken", text="Withdrawn")] if "out" in marked else []
    keys += [CurveKey(key="fee", text="Fee")] if "fee" in marked else []
    return CurveSection(
        kind="curve",
        title=told.title,
        points=tuple(_point(d, c.ccy, scale) for d in c.dots),
        steps=tuple(CurveStep(day=day.isoformat(), y=_place(WIDE.divide(net, scale))) for day, net in c.steps),
        marks=tuple(c.marks),
        ranges=(
            *(_range(c, i, label, _months_back(c.today, n), scale) for i, label, n in RANGE_MONTHS),
            _range(c, "tax", "Tax year", tax_start(c.today, c.india), scale),
            _all(c, scale),
        ),
        put_label=put,
        legend=tuple(keys),
        foot=told.foot,
        aria=told.aria,
    )
