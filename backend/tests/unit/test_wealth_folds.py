"""MA-465: how a long list is shortened (the pick 1a): five rows or fewer whole, else the first three and the rest."""

from decimal import Decimal

import pytest

from mypaisa_agent.domain.assets import GroupRest, KindNoun
from mypaisa_agent.wealth.folds import Fold, first_rows
from mypaisa_agent.wealth.words import month_of

LOANS = KindNoun(one="loan", many="loans")


def fold(*shown: str, total: str) -> Fold:
    return Fold(tuple(Decimal(s) for s in shown), LOANS, Decimal(total), "GBP")


def said(rest: GroupRest | None) -> tuple[str, str] | None:
    return (rest.label, str(rest.total.amount)) if rest else None


@pytest.mark.parametrize(("rows", "shown"), [(0, 0), (1, 1), (5, 5), (6, 3), (200, 3)])
def test_ma465_ac1_five_rows_stay_whole_and_six_show_three(rows: int, shown: int) -> None:
    assert first_rows(rows) == shown


def test_ma465_ac1_the_rest_is_the_total_less_the_rows_shown() -> None:
    six = fold("60", "50", "40", "30", "20", "10", total="210")
    assert said(six.rest()) == ("The other 3 loans", "60")
    assert [said(six.rest_if(i)) for i in (0, 2, 3, 5)] == [
        None,
        None,
        ("The other 2 loans", "30"),
        ("The other 2 loans", "50"),
    ]


def test_ma465_ac1_five_rows_leave_nothing_whichever_is_chosen() -> None:
    five = fold("5", "4", "3", "2", "1", total="15")
    assert [five.rest(), *(five.rest_if(i) for i in range(5))] == [None] * 6


def test_ma465_ac1_a_total_rounded_below_its_rows_leaves_nought_never_less() -> None:
    assert said(fold("10", "10", "10", "0", "0", "0", total="29").rest()) == ("The other 3 loans", "0")


def test_ma465_ac4_a_long_lists_heading_is_the_month_in_full() -> None:
    assert [month_of("2026-12-31"), month_of("2027-01-01")] == ["December 2026", "January 2027"]
