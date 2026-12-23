"""A deposit's growth, compounded each quarter (MA-217, home-slice-design §12.2): a port of `web/src/lib/stub/loans.ts`
`addMonths`, `monthsFrom`, `quarters` and `depositValue`, the stand-in for the engine (MA-191) the deposit's sheet
draws from. The board's own figure holds it: the SBI deposit's ₹6,17,538 at maturity.

Every sum is a `Decimal` in `WIDE`, never rounded here: a figure is rounded once, where it is shown. `rate` is a
fraction a year (0.071 for 7.1%), as the stub's; a record's stored rate is a percentage, divided by 100 by the caller.

One fix, never mimicked: the stub writes a quarter's day as the opening day of the month three months on, so a deposit
opened on 31 Mar would credit on "31 Jun", a day not on the calendar. Here the day is held to the month's last day
(30 Jun), so every day can be written."""

from datetime import date, timedelta
from decimal import Decimal
from typing import NamedTuple

from mypaisa_agent.wealth.rounding import WIDE, js_round
from mypaisa_agent.wealth.words import day_of

QUARTERS_A_YEAR = Decimal(4)
MONTHS_A_QUARTER = 3


class Quarter(NamedTuple):
    """A quarter's interest: the day it is added, the value after it, and what it added."""

    day: str
    value: Decimal
    added: Decimal


def add_months(month: str, k: int) -> str:
    """ "YYYY-MM" `k` months after the month of `month` ("YYYY-MM", or a day "YYYY-MM-DD")."""
    start = day_of(month[:7])
    at = start.year * 12 + (start.month - 1) + k
    year, index = divmod(at, 12)
    return f"{year}-{index + 1:02d}"


def months_from(a: str, b: str) -> int:
    """Whole months from one day's (or month's) month to another's."""
    start, end = day_of(a[:7]), day_of(b[:7])
    return (end.year - start.year) * 12 + (end.month - start.month)


def day_in(month: str, day: int) -> str:
    """The `day`th of `month` ("YYYY-MM", or a day in it), held to the month's last day: June's 31st is its 30th."""
    last = day_of(add_months(month, 1)) - timedelta(days=1)
    return f"{month[:7]}-{min(day, last.day):02d}"


def months_before(day: date, n: int) -> date:
    """The same day `n` months before, held to that month's last: a 29 February's is the 28th in a year with none."""
    return day_of(day_in(add_months(day.isoformat(), -n), day.day))


def quarters(principal: Decimal, rate: Decimal, opened: str, matures: str) -> tuple[Quarter, ...]:
    """A deposit compounded each quarter from the day it opened: its value after each quarter's interest is added,
    one quarter for each three months of its term (a half rounded up)."""
    count = int(js_round(WIDE.divide(Decimal(months_from(opened, matures)), Decimal(MONTHS_A_QUARTER))))
    opened_on = day_of(opened)
    each = WIDE.divide(rate, QUARTERS_A_YEAR)
    out: list[Quarter] = []
    value = principal
    for q in range(1, count + 1):
        added = WIDE.multiply(value, each)
        value = WIDE.add(value, added)
        out.append(Quarter(day_in(add_months(opened, q * MONTHS_A_QUARTER), opened_on.day), value, added))
    return tuple(out)


def deposit_value(principal: Decimal, rate: Decimal, opened: str, matures: str, day: str) -> Decimal:
    """The value of a quarterly-compounded deposit on `day`: its principal with every quarter's interest added by
    then."""
    done = [q for q in quarters(principal, rate, opened, matures) if q.day <= day]
    return done[-1].value if done else principal


def payout_days(opened: str, matures: str) -> tuple[str, ...]:
    """The days an MIS pays out: monthly on the day of the month it opened (held to a month's last day: the 31st is
    30 Apr, and 28 or 29 Feb), from a month after it opened to the day it matures."""
    day = int(opened[8:10])
    every = (day_in(add_months(opened, m), day) for m in range(1, months_from(opened, matures) + 1))
    return tuple(d for d in every if d <= matures)
