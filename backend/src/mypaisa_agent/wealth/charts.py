"""The record sheets' charts from dated values (MA-217, home-slice-design §12.2): a port of
`web/src/lib/stub/charts.ts`, function for function. Each day is placed along the axis, each amount up its scale, and
the scale's labels are written as the boards write them ("₹6 lakh", "£400k", "₹1 crore").

A day is ISO text, "YYYY-MM-DD", or a month, "YYYY-MM", which reads as its 1st (`words.day_of`). Every place is a
`Decimal` from 0 to 1, worked out in `WIDE`; a calendar day is the same day everywhere, so a span of days is exact."""

from collections.abc import Sequence
from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from typing import NamedTuple

from mypaisa_agent.domain.asset_sheet import ChartDot, ChartTick
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.numbers import decimal_text
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.wealth.fx import CURRENCY_SYMBOL
from mypaisa_agent.wealth.rounding import ONE, WIDE, ZERO
from mypaisa_agent.wealth.words import CENTS, day_of

CRORE = Decimal(10_000_000)
LAKH = Decimal(100_000)
MILLION = Decimal(1_000_000)
THOUSAND = Decimal(1000)


class Axis(NamedTuple):
    """A chart's frame: the days its x runs over, `start` to `end`, and the amounts its y runs over, `low` to
    `high`."""

    start: date
    end: date
    low: Decimal
    high: Decimal


def _trim(v: Decimal) -> str:
    """`String(Number(v.toFixed(2)))`: two places, a half rounded up, then trailing zeros dropped."""
    return decimal_text(v.quantize(CENTS, rounding=ROUND_HALF_UP, context=WIDE))


def scale_label(n: Decimal, ccy: Currency) -> str:
    """A label on an amount scale: crore, lakh and thousands in rupees ("₹6 lakh"), millions and thousands in any other
    currency ("£400k", "£1.2m")."""
    s = CURRENCY_SYMBOL[ccy]
    if ccy == "INR":
        if n >= CRORE:
            return f"{s}{_trim(WIDE.divide(n, CRORE))} crore"
        if n >= LAKH:
            return f"{s}{_trim(WIDE.divide(n, LAKH))} lakh"
        return f"{s}{_trim(WIDE.divide(n, THOUSAND))}k"
    if n >= MILLION:
        return f"{s}{_trim(WIDE.divide(n, MILLION))}m"
    return f"{s}{_trim(WIDE.divide(n, THOUSAND))}k"


def _clamp(x: Decimal) -> Decimal:
    return min(ONE, max(ZERO, x))


def at(axis: Axis, day: str) -> Decimal:
    """Where `day` sits along the axis, 0 to 1; 0 on an axis with no span."""
    span = (axis.end - axis.start).days
    if span <= 0:
        return ZERO
    return _clamp(WIDE.divide(Decimal((day_of(day) - axis.start).days), Decimal(span)))


def up(axis: Axis, n: Decimal) -> Decimal:
    """How far up the scale `n` sits, 0 to 1; 0 on a scale with no height."""
    if axis.high == axis.low:
        return ZERO
    return _clamp(WIDE.divide(WIDE.subtract(n, axis.low), WIDE.subtract(axis.high, axis.low)))


def points(axis: Axis, series: Sequence[tuple[str, Decimal]]) -> tuple[tuple[Decimal, Decimal], ...]:
    """A line's points, each (along, up), from dated amounts."""
    return tuple((at(axis, day), up(axis, n)) for day, n in series)


def y_ticks(axis: Axis, values: Sequence[Decimal], ccy: Currency) -> tuple[ChartTick, ...]:
    """The amount scale's labels: each value up the scale, an amount (masked with the amounts)."""
    return tuple(ChartTick(label=scale_label(v, ccy), at=up(axis, v), amount=True) for v in values)


def x_ticks(axis: Axis, ticks: Sequence[tuple[str, str]]) -> tuple[ChartTick, ...]:
    """The day axis's labels, each (day, label), placed along it."""
    return tuple(ChartTick(label=label, at=at(axis, day)) for day, label in ticks)


def dot(  # noqa: PLR0913, PLR0917 - the stub's own signature
    axis: Axis,
    day: str,
    n: Decimal,
    amount: Fig | None = None,
    pre: str | None = None,
    below: bool = False,  # noqa: FBT001, FBT002 - the stub's own signature
) -> ChartDot:
    """A dot on the line with what it is: "Now ₹5,17,908", "Bought £330,000". An empty `pre` and a false `below`
    are left out, as the stub leaves them."""
    return ChartDot(x=at(axis, day), y=up(axis, n), amount=amount, pre=pre or None, below=True if below else None)


def days_between(a: str, b: str) -> int:
    """Whole days from one day to another, for the working's years and a value's growth."""
    return (day_of(b) - day_of(a)).days
