"""The stub's arithmetic, exactly, in Decimal (MA-388, home-slice-design §6.1): Home's figures are worked out here as
the web's stub works them out (`web/src/lib/stub/sums.ts`, `overview.ts`, `home-charts.ts`), with no float anywhere.

Every quotient is taken in `WIDE`, 60 significant digits, never the default context's 28 (lesson 68). `js_round` is
JavaScript's `Math.round`: half rounds up, towards +infinity, so -2.5 is -2. A rounded zero has no sign."""

from collections.abc import Sequence
from decimal import ROUND_FLOOR, ROUND_HALF_DOWN, ROUND_HALF_EVEN, ROUND_HALF_UP, Context, Decimal

WIDE = Context(prec=60, rounding=ROUND_HALF_EVEN)
ZERO = Decimal(0)
ONE = Decimal(1)


def _unsigned_zero(x: Decimal) -> Decimal:
    return x.copy_abs() if x.is_zero() else x


def js_round(x: Decimal) -> Decimal:
    """`Math.round(x)`: the nearest whole number, a half rounded up (2.5 is 3, -2.5 is -2), with exponent 0 and no
    sign on a zero. Refuses a number that is not finite."""
    if not x.is_finite():
        msg = "a figure rounded is a finite number"
        raise ValueError(msg)
    rounding = ROUND_HALF_UP if x >= 0 else ROUND_HALF_DOWN
    return _unsigned_zero(x.quantize(ONE, rounding=rounding, context=WIDE))


def floor(x: Decimal) -> Decimal:
    """`Math.floor(x)`, with exponent 0 and no sign on a zero."""
    return _unsigned_zero(x.quantize(ONE, rounding=ROUND_FLOOR, context=WIDE))


def sum_of(values: Sequence[Decimal]) -> Decimal:
    """The sum of `values` in `WIDE`; 0 for none."""
    out = ZERO
    for value in values:
        out = WIDE.add(out, value)
    return out


def largest_remainder(parts: Sequence[Decimal], total: Decimal) -> tuple[Decimal, ...]:
    """Whole numbers that add up to `total` (`sums.ts` `largestRemainder`): each part rounded down, then the largest
    remainders take one each of what is left, ties in the order the parts came. When the floors already reach `total`,
    nothing is added and nothing taken away, as the stub does."""
    floors = [floor(p) for p in parts]
    left = WIDE.subtract(total, sum_of(floors))
    order = sorted(range(len(parts)), key=lambda i: WIDE.subtract(floors[i], parts[i]))  # remainder, largest first
    for i in order:
        if left <= 0:
            break
        floors[i] = WIDE.add(floors[i], ONE)
        left = WIDE.subtract(left, ONE)
    return tuple(floors)


def ratio(a: Decimal, b: Decimal) -> Decimal:
    """`a` of `b`, and nothing of nothing (`home-charts.ts` `ratio`)."""
    return ZERO if b == 0 else WIDE.divide(a, b)


def clamp_share(a: Decimal, b: Decimal) -> Decimal:
    """`a` of `b`, held to 0 to 1, and 0 of nothing (`overview.ts` `share`)."""
    if b == 0:
        return ZERO
    return min(ONE, max(ZERO, WIDE.divide(a, b)))
