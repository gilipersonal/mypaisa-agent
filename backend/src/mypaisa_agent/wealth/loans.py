"""A loan's schedule as the engine works it out (MA-447): a port of `web/src/lib/stub/loans.ts` `schedule`,
`interestLeft`, `paymentsLeft`, `repays` and `paymentFor`, function for function, the stand-in for the engine (MA-191)
the Debts page and a loan's sheet draw from. An amortising loan is paid monthly at a fixed rate; its last payment is
whatever is left with its interest. `addMonths` is `wealth/deposits.py`'s.

Every sum is a `Decimal` in `WIDE`, never a float and never rounded here: a figure is rounded once, where it is shown.
`rate` is a fraction a year (0.0439 for 4.39%), as the stub's; a record's stored rate is a percentage, divided by 100 by
the caller. The stub's thresholds are kept as they are: a balance at or under half a penny is cleared, and a balance
under one unit is paid with the payment that leaves it, as a lender rounds the last EMI."""

from collections.abc import Callable, Mapping, Sequence
from decimal import Decimal
from typing import NamedTuple

from mypaisa_agent.wealth.deposits import add_months
from mypaisa_agent.wealth.rounding import ONE, WIDE, ZERO, sum_of

MONTHS_A_YEAR = Decimal(12)
CLEARED = Decimal("0.005")  # a balance at or under this is paid off; a payment repays only above interest and this
MOST_PAYMENTS = 1200  # a hundred years of months: the stub's guard against a payment that never clears the balance
ANY_MONTH = "2000-01"  # where a count of payments or of interest starts: the months themselves do not matter

type PaymentOf = Decimal | Callable[[str], Decimal]


class Payment(NamedTuple):
    """One payment: its number from 1, its month ("YYYY-MM"), the interest and principal it pays, and the balance after
    it."""

    n: int
    month: str
    interest: Decimal
    principal: Decimal
    balance: Decimal


def schedule(  # noqa: PLR0913, PLR0917 - the stub's own signature
    balance: Decimal,
    rate: Decimal,
    payment: PaymentOf,
    first: str,
    extra: Mapping[str, Decimal] | None = None,
    clear_by: str | None = None,
) -> tuple[Payment, ...]:
    """The payments that clear `balance` at `rate` a year with `payment` a month (or each month's own, MA-380: a
    payment that changes from a month), the first in `first`: the last is whatever is left with its interest, and a
    balance under one unit goes with the payment before it. `extra` pays a lump in a month, after that month's payment;
    `clear_by` is the month a planned payoff clears whatever is left (a pre-EMI loan, paying its interest only until
    then)."""
    r = WIDE.divide(rate, MONTHS_A_YEAR)
    lumps = extra or {}
    out: list[Payment] = []
    left = balance
    n = 1
    while left > CLEARED and n <= MOST_PAYMENTS:
        month = add_months(first, n - 1)
        interest = WIDE.multiply(left, r)
        owed = WIDE.add(left, interest)
        due = payment(month) if callable(payment) else payment
        paid = owed if month == clear_by else min(due, owed)
        left = WIDE.subtract(owed, paid)
        # A balance under one unit is cleared with the payment that leaves it, as a lender rounds the last EMI.
        if left < ONE:
            paid = WIDE.add(paid, left)
            left = ZERO
        lump = min(lumps.get(month, ZERO), left)
        left = WIDE.subtract(left, lump)
        out.append(Payment(n, month, interest, WIDE.add(WIDE.subtract(paid, interest), lump), left))
        n += 1
    return tuple(out)


def left_after(payments: Sequence[Payment], month: str, balance: Decimal) -> Decimal:
    """What is left of a loan once its payments up to and including `month` ("YYYY-MM") are made: the balance after the
    last of them, or `balance` before the first (MA-446). The run-off's line and its readings each month both read a
    loan through this, so the two never disagree. `payments` are in month order, as `schedule` makes them."""
    lo, hi = 0, len(payments)  # the payments made by `month` are the first `lo`, found by halving
    while lo < hi:
        mid = (lo + hi) // 2
        if payments[mid].month <= month:
            lo = mid + 1
        else:
            hi = mid
    return payments[lo - 1].balance if lo else balance


def interest_left(balance: Decimal, rate: Decimal, payment: Decimal) -> Decimal:
    """The interest still to pay on a balance, from the next payment to the last."""
    return sum_of([p.interest for p in schedule(balance, rate, payment, ANY_MONTH)])


def payments_left(balance: Decimal, rate: Decimal, payment: Decimal) -> int:
    """How many payments are left on a balance."""
    return len(schedule(balance, rate, payment, ANY_MONTH))


def repays(balance: Decimal, rate: Decimal, payment: Decimal) -> bool:
    """True when a payment repays something of a balance each month: more than the month's interest."""
    return payment > WIDE.add(WIDE.divide(WIDE.multiply(balance, rate), MONTHS_A_YEAR), CLEARED)


def payment_for(balance: Decimal, rate: Decimal, months: int) -> Decimal:
    """The monthly payment that clears `balance` at `rate` in `months` payments."""
    r = WIDE.divide(rate, MONTHS_A_YEAR)
    if r == 0:
        return WIDE.divide(balance, Decimal(months))
    return WIDE.divide(WIDE.multiply(balance, r), WIDE.subtract(ONE, WIDE.power(WIDE.add(ONE, r), -months)))
