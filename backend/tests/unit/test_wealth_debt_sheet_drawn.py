"""MA-496 (docs/backend/debts-page-design.md, sections 3, 5 and 11): what one debt's own page is drawn from. The hard
cases are the debts of `tests/debt_worlds.py`, or ones made here on terms of their own. What is shown is added up again,
month by month and year by year, and held to the sheet's own figures. Every name and figure is made up."""

from dataclasses import replace
from decimal import Decimal
from itertools import pairwise

import pytest

from mypaisa_agent.domain.asset_sheet import EventsSection, StatsSection
from mypaisa_agent.domain.debt_drawn import CardDraw, DebtDrawn, LoanDraw, LoanMonth, LoanYear
from mypaisa_agent.domain.debt_sheet import DebtSheet
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.wealth.debt_sheet_drawn import Paid as PaidMonth
from mypaisa_agent.wealth.debt_sheet_drawn import cut_of, shown_of
from mypaisa_agent.wealth.debts_page import compose_debt_page, compose_debts_page
from tests.accounts import Accounts
from tests.debt_worlds import (
    CARDS,
    CASES,
    PAYOFFS,
    Owed,
    card,
    cards,
    cases,
    closed,
    dated,
    on_terms,
    owing,
    payoffs,
    repaid,
)
from tests.unit.test_wealth_assets import reader_for
from tests.unit.test_wealth_debt_drawn import of, read_on, shown
from tests.unit.test_wealth_returns import v5_assets

HOUSE = ("mortgage", "car", "hdfc", "home_loan_1", "home_loan_2", "car_loan_1", "personal_loan_1", "bnpl_1")
ONE_UNIT = 1


def sheet_in(held: Accounts, record_id: str, day: str | None = None) -> DebtSheet:
    reader, a = read_on(held, day)
    return compose_debt_page(a, reader, record_id, "GBP")


def sheet_of(owed: Owed, day: str | None = None) -> DebtSheet:
    return sheet_in(of(x=owed), "x", day)


def v5_sheet(record_id: str) -> DebtSheet:
    a = v5_assets()
    return compose_debt_page(a, reader_for("akash", a), record_id, "GBP")


def drawn_of(sheet: DebtSheet) -> DebtDrawn:
    assert sheet.drawn is not None
    return sheet.drawn


def loan(sheet: DebtSheet) -> LoanDraw:
    draw = drawn_of(sheet).draw
    assert isinstance(draw, LoanDraw)
    return draw


def card_of(sheet: DebtSheet) -> CardDraw:
    draw = drawn_of(sheet).draw
    assert isinstance(draw, CardDraw)
    return draw


def n(fig: Fig | None) -> Decimal:
    assert fig is not None
    return fig.amount


LOANS = {
    **{i: v5_sheet(i) for i in HOUSE},
    **{i: sheet_in(cases(), i) for i in CASES},
    **{f"payoffs: {i}": sheet_in(payoffs(), i) for i in PAYOFFS},
}
each_loan = pytest.mark.parametrize("sheet", LOANS.values(), ids=LOANS)


# ---------- what is shown adds up ----------


@each_loan
def test_ma496_each_months_figures_add_up(sheet: DebtSheet) -> None:
    draw = loan(sheet)
    if not draw.months:
        return
    base = draw.top.amount if draw.since == "first" else sheet.value.amount
    last = draw.months[-1]
    for m in draw.months:
        if draw.way != "level" and m.off is not None:
            assert m.off.amount == base - m.left.amount, m.month
        if m.interest is None:
            assert (m.interest_left, m.still, m.cut) == (None, None, None)
            continue
        assert n(m.paid) == n(m.off) + n(m.interest)
        assert n(m.interest) + n(m.interest_left) == n(last.interest)
        assert n(m.still) == m.left.amount + n(m.interest_left)
        assert min(n(m.interest), n(m.interest_left), n(m.off)) >= 0
        if m.cut is not None:
            cut = m.cut
            assert cut.off + cut.interest + cut.interest_left + cut.left == 1
            assert min(cut.off, cut.interest, cut.interest_left, cut.left) >= 0
            assert abs(cut.left * n(draw.all) - m.left.amount) <= n(draw.all) * Decimal("0.0002") + 2


@each_loan
def test_ma496_what_is_paid_and_its_interest_never_go_back(sheet: DebtSheet) -> None:
    for before, after in pairwise(loan(sheet).months):
        assert after.left.amount <= before.left.amount
        assert after.left_y <= before.left_y
        for name in ("paid", "interest", "off", "n"):
            then, now = getattr(before, name), getattr(after, name)
            if isinstance(then, Fig):
                assert now.amount >= then.amount, (after.month, name)
            elif then is not None:
                assert now >= then


@each_loan
def test_ma496_the_months_are_every_month_to_its_end(sheet: DebtSheet) -> None:
    drawn, draw = drawn_of(sheet), loan(sheet)
    if not draw.months:
        return
    counted = [int(m.month[:4]) * 12 + int(m.month[5:]) for m in draw.months]
    assert counted == list(range(counted[0], counted[0] + len(counted)))
    assert draw.months[-1].left.amount == 0
    if drawn.end.month is not None:
        assert draw.months[-1].month == drawn.end.month
        assert draw.to_go is not None


@each_loan
def test_ma496_the_years_add_up_to_so_far_to_what_is_left_and_to_the_whole(sheet: DebtSheet) -> None:
    draw, end = loan(sheet), drawn_of(sheet).end
    if not draw.years:
        return
    lump = end.lump.amount if end.lump is not None and draw.way == "repays" else Decimal(0)
    for y in draw.years:
        if y.interest is not None:
            assert y.paid.amount == y.interest.amount + y.off.amount
        assert y.payments >= y.made
        assert y.over is None or y.over.amount <= y.off.amount
    last = draw.months[-1]
    assert sum(y.paid.amount for y in draw.years) + lump == n(last.paid)
    assert sum(y.off.amount for y in draw.years) + lump == n(last.off)
    assert sum(y.payments for y in draw.years) == n_payments(draw)
    by_end = {m.month[:4]: m for m in draw.months}
    for y in draw.years:
        assert y.left == by_end[str(y.year)].left
    if draw.so_far is not None:
        done = draw.so_far.payments
        assert sum(y.made for y in draw.years) == done
        now = next(m for m in draw.months if m.n == done)
        assert (n(now.paid), n(now.interest)) == (draw.so_far.paid.amount, draw.so_far.interest.amount)
        if draw.way != "level":
            assert draw.off == now.off
        if draw.way != "clear":
            assert now.left.amount == sheet.value.amount


def n_payments(draw: LoanDraw) -> int:
    return draw.to_come + (draw.so_far.payments if draw.so_far is not None else 0)


@each_loan
def test_ma496_the_drawing_and_the_sheets_own_figures_agree(sheet: DebtSheet) -> None:
    """The interest left, the end and the balance a loan's sheet says are the drawing's, to a unit of rounding."""
    drawn, draw = drawn_of(sheet), loan(sheet)
    stats = {s.id: s for x in sheet.sections if isinstance(x, StatsSection) for s in x.stats}
    if (left := stats.get("interest")) is not None and draw.months and draw.months[-1].interest is not None:
        now = draw.so_far.interest.amount if draw.so_far is not None and draw.since == "first" else Decimal(0)
        assert abs(n(draw.months[-1].interest) - now - n(left.fig)) <= ONE_UNIT
    if draw.way in {"repays", "level"}:
        assert stats.get("ends") is None or stats["ends"].text == drawn.end.label
    assert abs(draw.left_y * draw.top.amount - (0 if draw.way == "clear" else sheet.value.amount)) <= ONE_UNIT


def test_ma496_a_loans_payments_and_the_history_come_to_the_same() -> None:
    """£101,126 for the mortgage's 66, the exact payments added up and then rounded: never the £101,096 of rounded
    ones. The years of the pop-up are the drawing's."""
    sheet = v5_sheet("mortgage")
    done = loan(sheet).so_far
    assert done is not None
    assert (done.payments, done.paid.amount, done.interest.amount) == (66, 101126, 59206)
    (every,) = [s.history for s in sheet.sections if isinstance(s, EventsSection)]
    assert every is not None
    assert every.sub[1].fig == done.paid
    made = {str(y.year): y.paid for y in loan(sheet).years if y.made}
    assert {y.label: y.said[0].fig for y in every.years} == made


# ---------- a loan with its terms ----------


def test_ma496_the_mortgage_as_the_agreed_design_has_it() -> None:
    drawn, draw = drawn_of(v5_sheet("mortgage")), loan(v5_sheet("mortgage"))
    assert (drawn.title, drawn.who, drawn.kind, drawn.tone) == (
        "Mortgage",
        "Akash and Mashu, half each",
        "mortgage",
        "c2",
    )
    assert (draw.way, draw.top.amount, draw.top_is) == ("repays", 265000, "borrowed")
    assert (n(draw.off), draw.to_come, draw.to_go, draw.since) == (41920, 226, 226, "first")
    assert n(draw.all) == 428874
    assert draw.plan_end is not None
    assert draw.plan_end.label == "Jun 2046"
    assert [m.id for m in draw.marks] == ["first", "overpaid", "last", "next", "fixed"]
    assert [y.year for y in draw.years if y.over is not None] == [2024]


def test_ma496_two_overpayments_in_a_month_are_both_in_its_year() -> None:
    draw = loan(LOANS["overpaid"])
    assert [(y.year, n(y.over)) for y in draw.years if y.over is not None] == [(2025, 1000)]
    assert draw.plan_end is not None
    month = next(m for m in draw.months if m.month == "2025-05")
    assert abs(n(month.below) - 1000) <= 1
    before = next(m for m in draw.months if m.month == "2025-04")
    assert n(before.below) == 0
    assert month.plan_y is not None
    assert month.plan_y > month.left_y


def test_ma496_a_loan_still_on_its_first_plan_has_no_plan_drawn_beside_it() -> None:
    draw = loan(LOANS["car"])
    assert draw.plan_end is None
    assert not any(m.plan_y is not None or m.below is not None for m in draw.months)


@pytest.mark.parametrize("record_id", ["off_its_terms", "rate_changed"])
def test_ma496_a_past_the_terms_do_not_lead_to_is_not_split(record_id: str) -> None:
    """Borrowed, left and repaid; the years are only those to come."""
    draw = loan(LOANS[record_id])
    assert (draw.top_is, draw.since, draw.so_far) == ("borrowed", "today", None)
    assert draw.off is not None
    assert min(y.year for y in draw.years) == 2027
    assert all(y.made == 0 for y in draw.years)
    assert n(draw.months[0].off) < n(draw.off), "counted from today, not from what was borrowed"


def test_ma496_terms_a_unit_out_still_lead_to_the_balance_and_two_do_not() -> None:
    def with_left(more: str) -> LoanDraw:
        base = on_terms("Loan", principal=5000, rate="6", pays=200, first="2026-06-01", made=7)
        exact = on_terms(
            "Loan",
            principal=5000,
            rate="6",
            pays=200,
            first="2026-06-01",
            made=7,
            left=Decimal(base.left) + Decimal(more),
        )
        return loan(sheet_of(exact))

    assert with_left("0.95").since == "first"
    assert with_left("1.05").since == "today"


def test_ma496_a_loan_with_no_opening_amount_is_drawn_from_today() -> None:
    draw = loan(v5_sheet("car_loan_1"))
    assert (draw.top_is, draw.left_y, draw.off, draw.so_far, draw.since) == ("today", 1, None, None, "today")
    assert min(y.year for y in draw.years) == 2027


def test_ma496_a_loan_with_no_rate_says_no_interest_anywhere() -> None:
    draw = loan(v5_sheet("car_loan_1"))
    assert draw.all is None
    assert all(y.interest is None and y.interest_y is None for y in draw.years)
    for m in draw.months:
        assert (m.interest, m.interest_left, m.still, m.cut) == (None, None, None, None)
        assert m.n is not None
        assert m.paid == m.off
    terms_alone = loan(sheet_of(on_terms("L", principal=1000, rate=None, pays=100, first="2026-07-01", made=6)))
    assert (terms_alone.top_is, terms_alone.since) == ("borrowed", "today"), "with no rate its past is not split"


def test_ma496_a_rate_of_nothing_is_a_rate() -> None:
    draw = loan(LOANS["three_owners"])
    assert n(draw.all) == 7000
    assert {n(y.interest) for y in draw.years} == {0}


@pytest.mark.parametrize(("record_id", "how"), [("payoff_sooner", "payoff"), ("date_sooner", "date")])
def test_ma496_a_schedule_stops_at_a_sooner_end_and_the_rest_is_in_no_year(record_id: str, how: str) -> None:
    drawn, draw = drawn_of(LOANS[record_id]), loan(LOANS[record_id])
    assert drawn.end.how == how
    lump, last = n(drawn.end.lump), draw.years[-1]
    assert lump > last.paid.amount
    assert last.left.amount == 0
    before = draw.years[-2].left.amount
    assert before == last.off.amount + lump
    assert n(draw.months[-1].off) == (draw.top.amount if draw.since == "first" else LOANS[record_id].value.amount)


# ---------- a level loan ----------


def test_ma496_interest_only_is_level_with_its_interest_and_nothing_off() -> None:
    sheet = LOANS["interest_only"]
    draw = loan(sheet)
    assert (draw.way, draw.since, draw.all) == ("level", "first", None)
    assert {m.left_y for m in draw.months[:-1]} == {1}
    assert (draw.months[-1].left_y, draw.months[-1].left.amount) == (0, 0)
    assert {n(m.off) for m in draw.months} == {0}
    assert {y.off.amount for y in draw.years} == {0}
    assert sum(y.paid.amount for y in draw.years) == n(draw.months[-1].interest) == 72720
    assert drawn_of(sheet).end.lump == sheet.value


def test_ma496_a_part_drawn_loan_is_on_the_scale_of_what_was_sanctioned() -> None:
    drawn, draw = drawn_of(LOANS["pre_emi"]), loan(LOANS["pre_emi"])
    assert drawn.being_built
    assert drawn.on == "Flat, Jaipur"
    assert (draw.top.amount, draw.top_is, draw.off) == (5200000, "sanctioned", None)
    assert n(draw.undrawn) == 5200000 - 1400000
    assert (draw.to_come, draw.to_go) == (33, 33)


def test_ma496_a_sanctioned_loan_being_repaid_does_not_say_what_was_never_drawn() -> None:
    draw = loan(sheet_of(owing("Home loan", 100000, "home_loan", sanctioned=300000, rate="6", payment=2000)))
    assert (draw.way, draw.top_is, draw.undrawn) == ("repays", "sanctioned", None)


def test_ma496_a_loan_that_pays_nothing_has_only_what_is_left_each_month() -> None:
    draw = loan(v5_sheet("personal_loan_1"))
    assert (draw.way, draw.to_come, draw.to_go, draw.years) == ("level", 0, 9, ())
    for m in draw.months:
        assert m == LoanMonth(month=m.month, label=m.label, left=m.left, left_y=m.left_y)


def test_ma496_a_payment_short_of_the_interest_is_counted_but_never_split() -> None:
    draw = loan(sheet_of(owing("Loan", 12000, rate="6", payment=40, planned_payoff="2027-06")))
    assert (draw.way, draw.years, draw.to_come) == ("level", (), 6)
    assert [(m.n, n(m.paid)) for m in draw.months] == [(i, 40 * i) for i in range(1, 7)]
    assert all(m.interest is None and m.off is None for m in draw.months)


def test_ma496_a_planned_payoff_whose_month_has_gone_is_one_month_away() -> None:
    draw = loan(LOANS["payoff_gone"])
    assert (draw.way, draw.to_go, [m.month for m in draw.months]) == ("level", 1, ["2027-01"])
    assert [(m.id, m.day) for m in draw.marks] == [("payoff", "2026-10")]


# ---------- no end, and nothing left ----------


@pytest.mark.parametrize("record_id", ["below_interest", "nothing_known", "date_alone"])
def test_ma496_a_loan_with_no_end_has_no_month_no_year_and_never_nothing(record_id: str) -> None:
    drawn, draw = drawn_of(LOANS[record_id]), loan(LOANS[record_id])
    assert (draw.way, draw.years, draw.months, draw.to_go, draw.all, draw.since) == ("open", (), (), None, None, None)
    assert (drawn.end.month, drawn.end.lump, drawn.end.frees) == (None, None, None)
    assert draw.left_y == 1
    assert not any(b.fig is not None for b in drawn.end.say)


@pytest.mark.parametrize("record_id", ["nothing_left", "closed"])
def test_ma496_a_cleared_loan_is_its_past_where_its_terms_give_it(record_id: str) -> None:
    drawn, draw = drawn_of(LOANS[record_id]), loan(LOANS[record_id])
    assert (draw.way, draw.left_y, draw.to_come, draw.to_go) == ("clear", 0, 0, None)
    assert drawn.end.how == "clear"
    assert draw.so_far is not None
    assert draw.so_far.payments == len(draw.months) == 12
    assert draw.off == draw.top
    assert "next" not in {m.id for m in draw.marks}


def test_ma496_a_loan_cleared_early_has_no_past_made_up_for_it() -> None:
    early = closed(on_terms("Loan", principal=5000, rate="6", pays=200, first="2026-02-01", made=5, left=0))
    draw = loan(sheet_of(early))
    assert (draw.way, draw.so_far, draw.years, draw.months, draw.since) == ("clear", None, (), (), None)
    assert (draw.top.amount, draw.off) == (5000, draw.top)


def test_ma496_a_loan_closed_with_a_balance_on_record_does_not_say_it_was_repaid() -> None:
    sheet = sheet_of(closed(on_terms("Loan", principal=5000, rate="6", pays=200, first="2026-02-01", made=5)))
    assert (loan(sheet).way, loan(sheet).off, loan(sheet).left_y) == ("clear", None, 0)
    assert shown(drawn_of(sheet).end.say) == "It was closed in Dec 2026."


def test_ma496_a_loan_that_grew_past_what_was_borrowed_is_on_the_scale_of_today() -> None:
    draw = loan(sheet_of(on_terms("Loan", principal=1000, rate="6", pays=20, first="2026-11-01", made=2, left=1500)))
    assert (draw.top_is, draw.top.amount, draw.off, draw.left_y) == ("today", 1500, None, 1)


# ---------- the household's day past the record's (lesson 72) ----------


def test_ma496_months_nobody_has_recorded_leave_the_loan_where_it_is() -> None:
    """Read in March with December's the last payment on record: what is left has not moved, no payment is made up, and
    the months still follow one another."""
    owed = on_terms("Loan", principal=5000, rate="6", pays=200, first="2026-06-10", made=7)
    then, later = loan(sheet_of(owed)), loan(sheet_of(owed, "2027-03-15"))
    assert (then.since, later.since) == ("first", "first")
    assert later.so_far == then.so_far
    gap = [m for m in later.months if m.month in {"2027-01", "2027-02", "2027-03"}]
    assert len(gap) == 3
    assert {(m.n, m.left.amount, n(m.paid)) for m in gap} == {(7, gap[0].left.amount, n(gap[0].paid))}
    assert sum(y.payments for y in later.years) == n_payments(later) == n_payments(then)
    year: LoanYear = next(y for y in later.years if y.year == 2027)
    assert (year.payments, year.made) == (9, 0)
    test_ma496_each_months_figures_add_up(sheet_of(owed, "2027-03-15"))
    test_ma496_the_years_add_up_to_so_far_to_what_is_left_and_to_the_whole(sheet_of(owed, "2027-03-15"))


def test_ma496_a_count_that_is_behind_the_balance_is_read_from_what_has_fallen_due() -> None:
    """MA-480: six recorded, and the balance twelve lead to."""
    twelve = on_terms("Loan", principal=7200, rate="0", pays=100, first="2026-01-05", made=12)
    behind = replace(twelve, attrs={**twelve.attrs, "payments_made": 6})
    done = loan(sheet_of(behind)).so_far
    assert done is not None
    assert (done.payments, done.paid.amount) == (12, 1200)


def test_ma496_a_loan_not_yet_begun_has_paid_nothing() -> None:
    draw = loan(sheet_of(on_terms("Loan", principal=1000, rate="6", pays=100, first="2027-02-01", made=0)))
    assert (draw.so_far, draw.since, n(draw.off)) == (None, "first", 0)
    assert draw.months[0].month == "2027-02"
    assert "last" not in {m.id for m in draw.marks}


# ---------- a figure's own rounding ----------


def test_ma496_interest_never_goes_back_nor_past_the_whole_by_a_rounding() -> None:
    """What is left and what is paid can round the same way at once, which would take a unit off the interest."""

    def month(name: str, paid: str, left: str) -> PaidMonth:
        return PaidMonth(name, 1, Decimal(paid), Decimal(left), made=True, pays=1)

    months = [month("2026-01", "10.6", "89.6"), month("2026-02", "20.5", "79.5"), month("2026-03", "30.4", "69.8")]
    out = shown_of("repays", Decimal(100), months)
    assert [s.interest for s in out] == sorted(s.interest for s in out)
    assert all(s.paid == s.off + s.interest for s in out)
    assert shown_of("repays", Decimal(100), []) == ()


def test_ma496_the_four_parts_of_the_whole_make_one_whatever_they_round_to() -> None:
    for parts in ((1, 1, 1, 3), (2, 2, 2, 6), (0, 0, 0, 0), (12346, 7655, 0, 20001), (1, 0, 5, 7)):
        off, interest, to_come, whole = (Decimal(x) for x in parts)
        cut = cut_of(off, interest, to_come, whole)
        assert cut.off + cut.interest + cut.interest_left + cut.left == 1
        assert cut.left >= 0


# ---------- a card ----------


SAID = {
    "owed": "640 is owed today. The Thu 10 Dec statement\u2019s 610 is due Mon 4 Jan 2027. The next statement\u2019s "
    "day is Sun 10 Jan 2027.",
    "part": "900 is owed today. The Fri 4 Dec statement\u2019s 1300 is part paid: 900 of it is left, and is due Tue 29 "
    "Dec. The next statement\u2019s day is Mon 4 Jan 2027.",
    "cleared_on_a_day": "Nothing is owed. The Thu 26 Nov statement\u2019s 412 was paid in full on Sat 19 Dec. The next "
    "statement\u2019s day is today, Thu 24 Dec. It is not in yet.",
    "spent_since": "85 is owed today. The Tue 1 Dec statement\u2019s 300 was paid in full on Tue 15 Dec. The next "
    "statement\u2019s day is Fri 1 Jan 2027.",
    "credit": "35 is in credit, so nothing is owed. The Wed 2 Dec statement\u2019s 120 was paid in full.",
    "no_statement": "Nothing is owed. No statement is on record.",
    "owed_no_statement": "210 is owed today. No statement is on record.",
}
STATES = {
    "owed": "owed",
    "part": "part",
    "cleared_on_a_day": "clear",
    "spent_since": "owed",
    "credit": "credit",
    "no_statement": "none",
    "owed_no_statement": "owed",
}


@pytest.mark.parametrize("record_id", CARDS)
def test_ma496_a_card_says_what_is_owed_and_what_became_of_its_statement(record_id: str) -> None:
    draw = card_of(sheet_in(cards(), record_id))
    assert (draw.state, shown(draw.say)) == (STATES[record_id], SAID[record_id])
    assert not any(ch.isdigit() and "\u00a3" in (b.text or "") for b in draw.say for ch in b.text or "")


def test_ma496_a_card_is_part_paid_only_by_a_dated_payment_since_its_statement() -> None:
    told = card("Card", 300, statement=("2026-12-04", 500, 25, "2026-12-29"))
    assert card_of(sheet_of(told)).state == "owed", "what is owed is less, and nothing says why"
    same_day = card("Card", 300, statement=("2026-12-04", 500, 25, "2026-12-29"), events=(repaid("2026-12-04", 200),))
    assert card_of(sheet_of(same_day)).state == "owed"
    after = card("Card", 300, statement=("2026-12-04", 500, 25, "2026-12-29"), events=(repaid("2026-12-05", 200),))
    draw = card_of(sheet_of(after))
    assert draw.state == "part"
    assert draw.statement is not None
    assert (n(draw.statement.left), draw.statement.left_y, draw.statement.paid_day) == (300, Decimal("0.6"), None)


def test_ma496_a_card_paid_in_full_has_a_day_only_from_a_dated_payment() -> None:
    """The day a bill was due is not the day it was paid."""
    draw = card_of(v5_sheet("card"))
    assert draw.statement is not None
    assert (draw.state, draw.statement.paid_day, draw.statement.left_y) == ("clear", None, 0)
    dated_one = card_of(sheet_in(cards(), "cleared_on_a_day")).statement
    assert dated_one is not None
    assert dated_one.paid_day == "2026-12-19"


@pytest.mark.parametrize(
    ("record_id", "paid", "note"),
    [
        ("cleared_on_a_day", 412, "in full, Sat 19 Dec"),
        ("spent_since", 300, "in full, Tue 15 Dec"),
        ("part", 400, "so far"),
        ("credit", 120, "in full"),
        ("owed", 0, "not yet"),
    ],
)
def test_ma496_the_cards_figures_say_what_is_paid_as_its_drawing_does(record_id: str, paid: int, note: str) -> None:
    """The day it was due is not the day it was paid, in the figures, the events and the words as in the drawing."""
    sheet = sheet_in(cards(), record_id)
    stat = next(s for x in sheet.sections if isinstance(x, StatsSection) for s in x.stats if s.id == "paid")
    assert (n(stat.fig), stat.note) == (paid, note)
    if record_id == "cleared_on_a_day":
        row = next(r for x in sheet.sections if isinstance(x, EventsSection) for r in x.rows if r.id == "paid")
        assert row.title == "Paid in full \u00b7 Sat 19 Dec"
        assert sheet.line is not None
        assert "was paid in full on Sat 19 Dec, so nothing is owed" in sheet.line
        reader, a = read_on(cards())
        said = compose_debts_page(a, reader, HOUSEHOLD_VIEW, "GBP").summary.card
        assert said is None or "Mon 21 Dec" not in said.text


def test_ma496_a_statement_is_late_from_its_day_until_it_is_in() -> None:
    owed = card("Card", 0, statement=("2026-11-24", 90, 5, "2026-12-19"), then=("2026-12-26", "2027-01-20"))
    before = card_of(sheet_of(owed))
    assert before.next is not None
    assert not before.next.late
    assert shown(before.say).endswith("The next statement\u2019s day is Sat 26 Dec.")
    on_it = card_of(sheet_of(owed, "2026-12-26"))
    assert on_it.next is not None
    assert on_it.next.late
    assert shown(on_it.say).endswith("day is today, Sat 26 Dec. It is not in yet.")
    after = card_of(sheet_of(owed, "2027-01-02"))
    assert after.next is not None
    assert after.next.late
    assert shown(after.say).endswith("day was Sat 26 Dec 2026. It is not in yet.")
    came = card("Card", 0, statement=("2026-12-20", 90, 5, "2027-01-14"), then=("2026-12-20", "2027-01-14"))
    assert card_of(sheet_of(came)).next is None, "the one it waited for is the last one now"


def test_ma496_a_bill_whose_due_day_has_gone_was_due() -> None:
    owed = card("Card", 90, statement=("2026-11-24", 90, 5, "2026-12-28"))
    assert "is due Mon 28 Dec" in shown(card_of(sheet_of(owed)).say)
    assert "was due Mon 28 Dec" in shown(card_of(sheet_of(owed, "2026-12-29")).say)


def test_ma496_a_statement_for_nothing_and_one_with_no_day() -> None:
    nothing = card_of(sheet_of(card("Card", 0, statement=("2026-12-04", 0, 0, "2026-12-29"))))
    assert shown(nothing.say) == "Nothing is owed. The Fri 4 Dec statement\u2019s balance was nothing."
    assert nothing.statement is not None
    assert nothing.statement.min_y is None
    no_day = owing("Card", 0, "credit_card", statement_balance=80, statement_due="2026-12-20")
    draw = card_of(sheet_of(no_day))
    assert draw.statement is None
    assert shown(draw.say) == "Nothing is owed. The last statement\u2019s 80 was paid in full."


def test_ma496_a_closed_card_is_clear() -> None:
    drawn = drawn_of(sheet_of(closed(card("Card", 0, statement=("2026-12-04", 60, 5, "2026-12-29")))))
    assert (drawn.end.how, card_of(sheet_of(closed(card("Card", 0)))).state) == ("clear", "clear")
    assert shown(drawn.end.say) == "It was closed in Dec 2026."


# ---------- the sheet it is on ----------


def test_ma496_no_debt_has_nothing_drawn() -> None:
    assert v5_sheet("nobody").drawn is None
    assert v5_sheet("home").drawn is None, "an asset is no debt"


def test_ma496_every_mark_is_a_row_of_the_sheets_events() -> None:
    for sheet in LOANS.values():
        rows = {r.id for s in sheet.sections if isinstance(s, EventsSection) for r in s.rows}
        marks = loan(sheet).marks
        assert {m.id for m in marks} <= rows
        assert [m.day for m in marks] == sorted(m.day for m in marks)


def test_ma496_a_rate_that_changed_leaves_the_past_whole() -> None:
    terms = on_terms("Loan", principal=5000, rate="6", pays=200, first="2026-06-01", made=7)
    changed = replace(terms, events=(dated(EventType.RATE_CHANGE, "2026-09-01", rate=Decimal(6)),))
    assert loan(sheet_of(terms)).since == "first"
    assert loan(sheet_of(changed)).since == "today"
