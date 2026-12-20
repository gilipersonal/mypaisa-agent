"""MA-447: a loan's schedule, as the stub's `loans.ts` works it out, in Decimal: what is left on a loan, how many
payments, the payment that clears it in so many months, a payment that changes from a month, a planned payoff that
clears an interest-only loan, a lump paid after a month's payment, and the last payment that takes whatever is left.
The figures are the stub's own test's (`web/src/lib/stub/loans.test.ts`), so the two ports agree. Every figure here is
made up."""

from decimal import Decimal

import pytest

from mypaisa_agent.wealth.loans import (
    MOST_PAYMENTS,
    interest_left,
    payment_for,
    payments_left,
    repays,
    schedule,
)
from mypaisa_agent.wealth.rounding import js_round, sum_of


def d(text: str | int) -> Decimal:
    return Decimal(text)


def test_what_is_left_on_each_loan_is_the_stubs() -> None:
    """MA-214 AC2's figures: the HDFC loan's interest and payments left, the mortgage's, the car loan's."""
    assert js_round(interest_left(d("1513257.4"), d("0.085"), d("39389.58"))) == 259275
    assert payments_left(d("1513257.4"), d("0.085"), d("39389.58")) == 45
    assert js_round(interest_left(d("224353.48"), d("0.0439"), d("1456.46"))) == 106307
    assert payments_left(d("8938.81"), d("0.069"), d("346.55")) == 28


def test_the_payment_that_clears_a_balance_in_so_many_months() -> None:
    assert js_round(payment_for(d("1269586.73"), d("0.085"), 44)) == 33685
    assert payment_for(d(1200), d(0), 12) == 100
    payment = payment_for(d(10000), d("0.06"), 24)
    assert len(schedule(d(10000), d("0.06"), payment, "2027-01")) == 24


def test_a_payment_that_changes_from_a_month_is_paid_from_that_month() -> None:
    """MA-380 AC5: the car finance's new payment from its month."""
    changing = schedule(d(1000), d(0), lambda m: d(200) if m >= "2026-03" else d(100), "2026-01")
    assert [p.principal for p in changing] == [100, 100, 200, 200, 200, 200]
    assert [p.month for p in changing] == ["2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06"]


def test_a_planned_payoff_clears_an_interest_only_loan() -> None:
    """1% a month on 1,200 is 12: a payment of 12 pays the interest only, until the payoff clears the rest."""
    pre_emi = schedule(d(1200), d("0.12"), d(12), "2026-01", None, "2026-04")
    assert [(p.month, p.principal, p.balance) for p in pre_emi] == [
        ("2026-01", 0, 1200),
        ("2026-02", 0, 1200),
        ("2026-03", 0, 1200),
        ("2026-04", 1200, 0),
    ]
    assert [p.interest for p in pre_emi] == [12, 12, 12, 12]


def test_a_payment_repays_only_above_the_months_interest() -> None:
    assert [repays(d(1200), d("0.12"), d(12)), repays(d(1200), d("0.12"), d(13)), repays(d(500), d(0), d(0))] == [
        False,
        True,
        False,
    ]


def test_the_last_payment_takes_whatever_is_left_and_a_sliver_goes_with_the_one_before() -> None:
    """375 at 125 a month is three payments; 1,000.60 at 250 a month leaves 0.60 after the fourth, under one unit, so
    the fourth takes it and there is no fifth."""
    assert [p.balance for p in schedule(d(375), d(0), d(125), "2027-01")] == [250, 125, 0]
    sliver = schedule(d("1000.60"), d(0), d(250), "2027-01")
    assert len(sliver) == 4
    assert sliver[-1].principal == d("250.60")
    assert sliver[-1].balance == 0
    last = schedule(d(1100), d(0), d(250), "2027-01")[-1]
    assert (last.n, last.principal, last.balance) == (5, 100, 0)


def test_a_lump_is_paid_after_its_months_payment_and_never_more_than_is_left() -> None:
    lumps = {"2027-02": d(300), "2027-04": d(5000)}
    paid = schedule(d(1000), d(0), d(100), "2027-01", lumps)
    assert [(p.month, p.principal, p.balance) for p in paid] == [
        ("2027-01", 100, 900),
        ("2027-02", 400, 500),
        ("2027-03", 100, 400),
        ("2027-04", 400, 0),
    ]


def test_a_payment_that_never_clears_the_balance_stops_at_a_hundred_years() -> None:
    never = schedule(d(1000), d(0), d(0), "2027-01")
    assert len(never) == MOST_PAYMENTS
    assert never[-1].month == "2126-12"


def test_nothing_owed_has_no_payments() -> None:
    assert schedule(d("0.005"), d("0.05"), d(100), "2027-01") == ()


@pytest.mark.parametrize("rate", ["0", "0.0439", "0.069"])
def test_every_figure_is_a_decimal_and_the_principal_adds_up_to_the_balance(rate: str) -> None:
    """Decimal throughout (§4.8), worked to 60 digits: each payment's principal adds up to what was borrowed, to within
    1E-40 of a penny, with no float anywhere."""
    payments = schedule(d("223079.75"), d(rate), d("2000"), "2027-01")
    assert abs(sum_of([p.principal for p in payments]) - d("223079.75")) < d("1E-40")
    for p in payments:
        assert all(isinstance(x, Decimal) for x in (p.interest, p.principal, p.balance))
