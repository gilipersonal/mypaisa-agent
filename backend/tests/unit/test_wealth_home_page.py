"""MA-477: Home, pick a month (docs/backend/home-month-design.md §3), and what its house is drawn from (MA-504) with
each record's picture (MA-503), composed from the made-up households of
`tests/home_page.py`. The sums are proved by adding the document up, and by reading the pages Home must agree with: the
Overview and Debts."""

from collections.abc import Callable, Iterable, Sequence
from dataclasses import replace
from decimal import Decimal
from itertools import pairwise

import pytest

from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, HouseholdFigures, Reader
from mypaisa_agent.domain.home_page import (
    Bar,
    Home,
    HomeLoan,
    HomeMonths,
    House,
    Line,
    Outgoing,
    Payout,
    Payouts,
    PayoutStory,
    Pick,
    Slice,
)
from mypaisa_agent.domain.kinds import DraftValue
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.rates import CURRENCY_ORDER
from mypaisa_agent.domain.records import RecordStatus
from mypaisa_agent.wealth.debts import compose_debts
from mypaisa_agent.wealth.home import FOOT, compose_overview
from mypaisa_agent.wealth.home_page import amount_label, amount_marks, compose_home, cuts
from mypaisa_agent.wealth.isles import compose_home_page
from mypaisa_agent.wealth.own_owe import compose_own_owe
from mypaisa_agent.wealth.totals import in_display, share_out, totals
from tests import home_page as homes
from tests.accounts import Accounts, money
from tests.home_page import Item, deposit, household, loan, with_terms
from tests.seedkit import PORTFOLIO
from tests.unit.test_wealth_own_owe import reader_for
from tests.unit.test_wealth_totals import v5_figures

BOARD = homes.board()
HOUSEHOLDS: dict[str, Accounts] = {
    "board": BOARD,
    "nothing-owed": homes.nothing_owed(),
    "nothing-ends": homes.nothing_ends(),
    "owes-more": homes.owes_more(),
    "long-names": homes.long_names(),
}
VIEWS = (HOUSEHOLD_VIEW, "akash", "mashu", "mani")
SAVINGS = Item("Savings", "savings_account", 50000)


def home(held: Accounts, view: str = HOUSEHOLD_VIEW, currency: Currency = "GBP", who: str = "akash") -> Home:
    h, reader = homes.figures(held, who)
    return compose_home(h, reader, view, currency)


def page_of(doc: Home) -> HomeMonths:
    assert doc.page is not None
    return doc.page


def page(held: Accounts, view: str = HOUSEHOLD_VIEW, currency: Currency = "GBP") -> HomeMonths:
    return page_of(home(held, view, currency))


def owing(**items: Item) -> HomeMonths:
    """The page of a household with £50,000 saved and these debts."""
    return page(household({"savings": SAVINGS, **items}))


def line_of(p: HomeMonths) -> Line:
    assert p.line is not None
    return p.line


def payouts_of(p: HomeMonths) -> Payouts:
    assert p.payouts is not None
    return p.payouts


def pick(p: HomeMonths, pick_id: str) -> Pick:
    (found,) = [x for x in p.picks if x.id == pick_id]
    return found


def loan_in(p: HomeMonths, loan_id: str) -> HomeLoan:
    (found,) = [x for x in p.loans if x.id == loan_id]
    return found


def added(parts: Iterable[Slice | Bar]) -> Decimal:
    return sum((x.fig.amount for x in parts), Decimal(0))


def percent(text: str | None) -> int:
    assert text is not None
    return 0 if text == "under 1%" else int(text.removesuffix("%"))


def everywhere(test: Callable[..., None]) -> Callable[..., None]:
    """Each household, in each member's view and the household's, in each currency."""
    for name, values in (("currency", CURRENCY_ORDER), ("view", VIEWS), ("named", tuple(HOUSEHOLDS))):
        test = pytest.mark.parametrize(name, values)(test)
    return test


# ---------- the head and the headline ----------


def test_ma477_ac1_the_head_and_the_foot_are_the_overviews() -> None:
    h, reader = homes.figures(BOARD)
    for view in VIEWS:
        doc, overview = compose_home(h, reader, view, "INR"), compose_overview(h, reader, view, "INR")
        assert (doc.empty, doc.head, doc.view, doc.views, doc.currency, doc.rate, doc.foot, doc.masked) == (
            overview.empty,
            overview.head,
            overview.view,
            overview.views,
            overview.currency,
            overview.hero.rate,
            overview.foot,
            overview.masked,
        )
    assert home(BOARD).head == "Household · Thu 24 Dec"
    assert home(BOARD).foot == FOOT


def test_ma477_ac1_the_board_leads_with_its_total_in_every_currency() -> None:
    total = page(BOARD).total
    assert (total.label, total.kept) == ("Total wealth", "kept at today\u2019s value")
    assert [(f.currency, f.fig.currency, f.fig.amount, f.rate) for f in total.figs] == [
        ("GBP", "GBP", homes.BOARD_OWN, None),
        ("INR", "INR", 129850105, "£1 = ₹110.18"),
        ("USD", "USD", 1567441, "£1 = $1.33"),
        ("EUR", "EUR", 1355306, "£1 = €1.15"),
    ]
    assert [(s.id, s.label, s.note, s.fig.amount) for s in total.stats] == [
        ("ready", "Ready to spend", "cash and investments", homes.BOARD_READY),
        ("maturity", "At maturity", "once every deposit pays out", homes.BOARD_AT_MATURITY),
        ("to_come", "Still to come", "from deposits", homes.BOARD_AT_MATURITY - homes.BOARD_OWN),
    ]


def test_ma477_ac1_at_maturity_leaves_out_what_no_deposit_says() -> None:
    policy = Item("A policy", "endowment", 3000, sums={"sum_assured": 9000}, attrs={"maturity_date": "2031-03-28"})
    assert [s.id for s in page(household({"savings": SAVINGS, "policy": policy})).total.stats] == ["ready"]
    both = page(household({"policy": policy, "saver": deposit("Saver", 1000, "2027-06-01", 1050, ccy="GBP")}))
    assert [s.fig.amount for s in both.total.stats] == [0, 4050, 50]  # the policy counts at today's worth


@everywhere
def test_ma477_ac1_today_is_every_other_pages_today(named: str, view: str, currency: Currency) -> None:
    h, _ = homes.figures(HOUSEHOLDS[named])
    p, today = page(HOUSEHOLDS[named], view, currency), in_display(h, view, currency)
    assert next(f.fig.amount for f in p.total.figs if f.currency == currency) == today.own
    assert (p.months[0].label, p.months[0].owed.amount, p.months[0].net.amount) == ("Today", today.owe, today.net)
    assert p.total.stats[0].fig.amount == today.liquid
    if len(p.total.stats) > 1:
        _, maturity, to_come = p.total.stats
        assert maturity.fig.amount == today.own + to_come.fig.amount


# ---------- what is owed, month by month ----------


@everywhere
def test_ma477_ac2_a_month_ahead_is_debts_reading_of_it(named: str, view: str, currency: Currency) -> None:
    held = HOUSEHOLDS[named]
    p = page(held, view, currency)
    reader, a = held.read()
    line = compose_debts(a, reader, view, currency).summary.runoff.months
    if p.debt != "falls":
        assert len(p.months) == 1
        return
    assert [m.owed.amount for m in p.months[1:]] == [m.left.amount for m in line[1:]]
    assert [m.label for m in p.months[1:]] == [m.label for m in line[1:]]
    for loan_ in p.loans:  # the same loan ends in the same month
        ending = [m.label for m, after in pairwise(line) if loan_.id not in {x.id for x in after.loans}]
        if loan_.end_label is not None and loan_.at_month != len(line) - 1:
            assert ending[0] == p.months[(loan_.at_month or 0) - 1].label


@everywhere
def test_ma477_ac2_every_month_adds_up(named: str, view: str, currency: Currency) -> None:
    p = page(HOUSEHOLDS[named], view, currency)
    own = next(f.fig.amount for f in p.total.figs if f.currency == currency)
    for m, month in enumerate(p.months):
        lefts = [x.left[m].fig.amount for x in p.loans if m < len(x.left)]
        assert sum(lefts) == month.owed.amount
        assert all(n >= 0 for n in lefts)
        assert month.owed.amount + month.net.amount == own
        assert 0 <= month.up <= 1
        if month.owed.amount > own:
            assert (month.owed_share, month.ours_pct) == (1, "0%")
        else:
            assert percent(month.owed_pct) + percent(month.ours_pct) == 100
    for before, after in pairwise(p.months):
        assert before.owed.amount >= after.owed.amount


@everywhere
def test_ma477_ac2_a_loan_that_stays_is_the_same_every_month(named: str, view: str, currency: Currency) -> None:
    """To the pound: the rounding of a month never moves a loan the page says stays as it is."""
    p = page(HOUSEHOLDS[named], view, currency)
    staying = [x for x in p.loans if x.at_month is None]
    for x in staying:
        assert len(x.left) == len(p.months)
        assert {(left.fig.amount, left.share) for left in x.left} == {(x.left[0].fig.amount, Decimal(1))}
    if p.line is not None and staying:
        assert p.line.flat is not None
        assert p.line.flat.amount == sum(x.left[0].fig.amount for x in staying) == p.months[-1].owed.amount


def test_ma477_ac2_the_boards_loans() -> None:
    p = page(BOARD)
    assert [(x.id, x.short, x.ends, x.end_label, x.at_month, len(x.left)) for x in p.loans] == [
        ("mortgage_1", "Mortgage", "Ends Oct 2045", "Oct 2045", 226, 226),
        ("home_loan", "Home loan", "Ends Jul 2030", "Jul 2030", 43, 43),
        ("car_loan", "Car loan", "Ends Feb 2029", "Feb 2029", 26, 26),
        ("phone", "Phone plan", "Ends May 2027", "May 2027", 5, 5),
        ("family_loan", "Family loan", "No end date on record", None, None, 227),
    ]
    mortgage, family = p.loans[0], p.loans[-1]
    assert mortgage.payment is not None
    assert (mortgage.payment.amount, mortgage.payment.post, mortgage.stays) == (1456, " a month", None)
    assert (family.payment, family.stays) == (None, "Stays as it is")
    assert (mortgage.name, mortgage.href) == ("Mortgage, Reading", "/debts/mortgage_1")
    assert [x.fig.amount for x in loan_in(p, "phone").left] == [375, 300, 225, 150, 75]
    assert [x.share for x in loan_in(p, "phone").left] == [Decimal(n) / 5 for n in (5, 4, 3, 2, 1)]
    assert p.months[226].label == "Oct 2045"
    assert (p.owed_label, p.net_label, p.debt, p.stays_text, p.none_text) == ("Owed", "Net worth", "falls", None, None)


def test_ma477_ac2_the_boards_line() -> None:
    p = page(BOARD)
    line = line_of(p)
    assert [x.label for x in line.xs] == ["Today", "2030", "2035", "2040", "2045"]
    assert [(y.label, y.amount) for y in line.ys] == [("£150k", True), ("£300k", True)]
    assert line.flat is not None
    assert (line.flat.amount, line.flat_text) == (73730, "has no end date on record")
    assert line.flat_up == p.months[-1].up
    assert line.clear_text == "Loans with an end date are clear by Oct 2045"
    assert line.clear_short == "Loans that end are clear by Oct 2045"
    assert p.months[int(line.xs[1].at * 226)].label == "Jan 2030"
    # an amount is as high as its own line is drawn
    assert line.ys[1].at / 300000 == p.months[0].up / p.months[0].owed.amount


def test_ma477_ac2_a_member_reads_their_share_of_a_joint_loan() -> None:
    p = page(BOARD, "mashu")
    mortgage = loan_in(p, "mortgage_1")
    assert mortgage.left[0].fig.amount == 111540
    assert mortgage.payment is not None
    assert mortgage.payment.amount == 728
    assert line_of(p).flat is None  # the loan with no end is Akash's
    assert line_of(p).flat_up == 0
    assert line_of(p).clear_text == line_of(p).clear_short == "Everything is paid off by Oct 2045"


def test_ma477_ac2_a_loan_whose_last_payment_is_this_month_is_gone_by_next() -> None:
    p = owing(last=loan("Sofa", 60, "bnpl", rate="0", pays=60, ends="2026-12", payment_day=28))
    (sofa,) = p.loans
    assert [m.label for m in p.months] == ["Today", "Jan 2027"]
    assert (sofa.ends, sofa.at_month, [x.fig.amount for x in sofa.left]) == ("Ends Dec 2026", 1, [60])
    assert [m.owed.amount for m in p.months] == [60, 0]
    assert line_of(p).clear_text == "Everything is paid off by Dec 2026"
    assert [x.label for x in line_of(p).xs] == ["Today", "2027"]


def test_ma477_ac2_an_end_date_no_payment_reaches_stays_and_keeps_its_date() -> None:
    dated = loan("Bridging loan", 9000, ends="2031-07-01")
    alone = owing(dated=dated)
    (x,) = alone.loans
    assert (alone.debt, len(alone.months), alone.line) == ("stays", 1, None)
    assert (x.ends, x.end_label, x.at_month, x.stays) == ("Ends Jul 2031", None, None, "Stays as it is")
    assert alone.stays_text == (
        "None of these loans has a payment that clears it on record, so there is no line to follow yet."
    )
    line = line_of(owing(dated=dated, phone=homes.OWED["phone"], family=homes.FAMILY_LOAN))
    assert line.flat_text == "has no payment that clears it on record"
    assert line.clear_text == line.clear_short == "The other loans are clear by May 2027"


def test_ma477_ac2_a_payment_that_would_take_a_hundred_years_clears_nothing() -> None:
    p = owing(slow=loan("Slow loan", 100000, rate="0", pays=10), phone=homes.OWED["phone"])
    slow = loan_in(p, "slow")
    assert (slow.at_month, slow.ends, len(p.months)) == (None, "No end date on record", 6)
    assert slow.payment is not None
    assert (slow.payment.amount, slow.stays) == (10, None)


def test_ma477_ac2_a_loan_that_never_clears_still_falls_by_what_it_pays() -> None:
    """£10 a month against £20,000 is a hundred and sixty years: never called clear, and it falls as Debts says."""
    items = {"savings": SAVINGS, "slow": loan("Slow loan", 20000, rate="0", pays=10), "phone": homes.OWED["phone"]}
    held = household(items)
    p = page(held)
    slow = loan_in(p, "slow")
    assert [x.fig.amount for x in slow.left] == [20000, 19990, 19980, 19970, 19960, 19950]
    assert [x.share for x in slow.left][-1] == Decimal("0.9975")
    flat = line_of(p).flat
    assert flat is not None
    assert (slow.at_month, flat.amount, p.months[-1].owed.amount) == (None, 19950, 19950)
    reader, a = held.read()
    on_debts = compose_debts(a, reader, HOUSEHOLD_VIEW, "GBP").summary.runoff.months
    assert [m.owed.amount for m in p.months] == [m.left.amount for m in on_debts[: len(p.months)]]


def test_ma477_ac2_a_card_in_credit_is_taken_off_every_month_and_never_a_loan_of_its_own() -> None:
    card = Item("Everyday card", "credit_card", -200)
    p = owing(card=card, phone=homes.OWED["phone"])
    assert [m.owed.amount for m in p.months] == [175, 100, 25, 0, 0, 0]
    (phone,) = p.loans
    assert [x.fig.amount for x in phone.left] == [375, 300, 225, 150, 75]
    assert [m.net.amount for m in p.months] == [49825, 49900, 49975, 50000, 50000, 50000]


def test_ma477_ac2_a_loan_held_at_its_balance_is_the_same_figure_every_month_ahead() -> None:
    """Its pence are not passed to and fro with the loans being paid, so it is still as a month is slid along."""
    held = loan("Bridging loan", "9000.5", planned_payoff="2045-09")
    p = owing(held=held, car=homes.OWED["car_loan"], home=homes.OWED["mortgage_1"])
    figures = [x.fig.amount for x in loan_in(p, "held").left]
    assert len(set(figures[1:])) == 1
    for m, month in enumerate(p.months):
        assert sum(x.left[m].fig.amount for x in p.loans if m < len(x.left)) == month.owed.amount


def test_ma477_ac2_when_a_loan_ends_says_what_is_on_record_and_what_is_worked_out() -> None:
    def said(**terms: DraftValue) -> str:
        return owing(x=loan("Family loan", 375, **terms)).loans[0].ends  # pyright: ignore[reportArgumentType]

    assert said(rate="0", pays=75, ends="2027-05-01") == "Ends May 2027"
    assert said(rate="0", pays=125, ends="2027-05-01") == "Clears Mar 2027"  # a month to come
    assert said(rate="0", pays=75) == "Ends May 2027"
    assert said(ends="2031-07-01") == "Ends Jul 2031"
    assert said(ends="2026-06-01") == "Was due to end Jun 2026"
    assert said(ends="2026-12-01") == "Ends Dec 2026"
    assert said() == "No end date on record"


def test_ma477_ac6_a_year_typed_wrong_does_not_take_home_down() -> None:
    p = owing(car=loan("Car loan", 9000, rate="0", pays=100, first_payment="3026-01-01"))
    xs = line_of(p).xs
    assert [x.label for x in xs] == ["Today", "2200", "2400", "2600", "2800", "3000"]
    assert p.months[-1].owed.amount == 0


def test_ma477_ac2_a_planned_payoff_clears_a_loan_with_no_payment() -> None:
    p = owing(held=loan("Bridging loan", 9000, planned_payoff="2027-09"))
    (x,) = p.loans
    assert (p.debt, x.ends, x.at_month, x.payment, x.stays) == (
        "falls",
        "Ends Sep 2027",
        9,
        None,
        "No payment on record",
    )
    assert [left.fig.amount for left in x.left] == [9000] * 9
    assert p.months[-1].owed.amount == 0


def test_ma496_a_planned_payoff_that_has_gone_is_only_taken_as_cleared_as_on_debts() -> None:
    (x,) = owing(held=loan("Bridging loan", 9000, planned_payoff="2026-10")).loans
    assert (x.ends, x.at_month) == ("Taken as cleared Jan 2027", 1)


def test_ma480_a_planned_payoff_clears_a_loan_that_pays_a_little_over_its_interest() -> None:
    p = owing(
        x=loan("Home loan", 100_000, "home_loan", rate="5", pays=417, planned_payoff="2027-09", ends="2045-06-01")
    )
    (x,) = p.loans
    assert (p.debt, x.ends, x.at_month, len(p.months)) == ("falls", "Clears Sep 2027", 9, 10)
    assert line_of(p).clear_text == "Everything is paid off by Sep 2027"


def test_ma480_a_loan_with_payments_not_yet_recorded_falls_by_one_a_month() -> None:
    car = loan("Car loan", 6000, "car_loan", rate="0", pays=100)
    p = owing(car=with_terms(car, first_payment="2026-01-05", payment_day=5, payments_made=6))
    (x,) = p.loans
    assert [n.fig.amount for n in x.left[:4]] == [6000, 5900, 5800, 5700]
    assert (x.ends, x.at_month) == ("Ends Dec 2031", 60)


def test_ma477_ac2_a_payment_that_changes_is_the_next_one() -> None:
    def next_payment(changes: str) -> Decimal:
        car = loan(
            "Car loan",
            9000,
            "car_loan",
            rate="0",
            pays=100,
            payment_change_from=changes,
            payment_change_amount=money("120"),
        )
        p = owing(car=car)
        assert p.loans[0].payment is not None
        return p.loans[0].payment.amount

    assert (next_payment("2027-01"), next_payment("2027-02")) == (120, 100)


def test_ma477_ac2_a_card_with_a_balance_stays_and_a_clear_one_is_not_listed() -> None:
    p = owing(
        card=Item("Everyday card", "credit_card", 640),
        clear=Item("Spare card", "credit_card", 0),
        phone=homes.OWED["phone"],
    )
    assert [x.id for x in p.loans] == ["phone", "card"]
    card = p.loans[1]
    assert (card.at_month, card.ends, card.stays, card.payment) == (
        None,
        "No end date on record",
        "Stays as it is",
        None,
    )
    assert line_of(p).flat is not None
    assert [m.owed.amount for m in p.months] == [1015, 940, 865, 790, 715, 640]


def test_ma477_ac2_two_loans_of_one_short_name_are_told_apart_by_what_differs() -> None:
    p = owing(
        a=loan("Home loan · Lotus Bank", 900, planned_payoff="2027-09"),
        b=loan("Home loan · Fern Bank", 800, planned_payoff="2027-09"),
        c=loan("Car loan · Elm", 700, planned_payoff="2027-09"),
        d=loan(", unnamed", 600),
    )
    assert [x.short for x in p.loans] == ["Lotus Bank home loan", "Fern Bank home loan", "Car loan", ", unnamed"]


@pytest.mark.parametrize(
    ("names", "said"),
    [
        # one lender, two places: the place, without what is said after it
        (
            ("Home loan · Fern Bank (Elm Court, interest only)", "Home loan · Fern Bank (Oak House)"),
            ["Elm Court home loan", "Oak House home loan"],
        ),
        # how it is paid is not what tells it apart: the place, else the lender (MA-496)
        (
            ("Home loan · Banyan (pre-EMI)", "Home loan · Lotus (pre-EMI, Lake View)"),
            ["Banyan home loan", "Lake View home loan"],
        ),
        (
            ("Home loan · Banyan (pre-EMI)", "Home loan · Banyan (fixed)"),
            ["Home loan · Banyan (pre-EMI)", "Home loan · Banyan (fixed)"],
        ),
        (("Home loan, Pune flat", "Home loan, Jaipur flat"), ["Pune flat home loan", "Jaipur flat home loan"]),
        (("HDFC loan · old", "HDFC loan · new"), ["old HDFC loan", "new HDFC loan"]),
        # nothing after one of the names, or the same after both: the whole name
        (("Car loan", "Car loan · Elm"), ["Car loan", "Elm car loan"]),
        (("Car loan · Elm (red)", "Car loan · Oak (red)"), ["Car loan · Elm (red)", "Car loan · Oak (red)"]),
    ],
)
def test_ma477_ac2_a_loans_button_is_never_anothers(names: tuple[str, str], said: list[str]) -> None:
    first, second = (loan(name, 900 - i, planned_payoff="2027-09") for i, name in enumerate(names))
    assert [x.short for x in owing(a=first, b=second).loans] == said


def test_ma477_ac2_thirty_years_of_months() -> None:
    p = owing(long=loan("Mortgage", 200000, "mortgage", rate="4", pays="954.83", ends="2056-12-01"))
    assert len(p.months) == 361
    assert (p.months[-1].label, p.months[-1].owed.amount) == ("Dec 2056", 0)
    line = line_of(p)
    assert [x.label for x in line.xs] == ["Today", "2030", "2040", "2050"]
    assert p.months[0].owed_pct == "400%"


@pytest.mark.parametrize("months", [1, 2, 11, 12, 13, 24, 25, 60, 61, 90, 121, 180, 226, 300, 480, 700, 1100])
def test_ma477_ac2_the_years_along_the_line_never_crowd(months: int) -> None:
    year, month = divmod(2026 * 12 + 11 + months, 12)
    line = line_of(owing(held=loan("Bridging loan", 9000, planned_payoff=f"{year}-{month + 1:02d}")))
    at = [x.at for x in line.xs]
    assert (line.xs[0].label, at[0]) == ("Today", 0)
    assert len(at) <= 6
    assert all(b - a >= Decimal("0.1") for a, b in pairwise(at))
    assert at[-1] <= 1
    # Eleven or twelve months on, the one January is too near today to be named.
    assert (len(at) == 1) == (months in {11, 12})


@pytest.mark.parametrize(
    ("peak", "marks"),
    [
        (0, []),
        (1, ["£1"]),
        (2, ["£1", "£2"]),
        (3, ["£1", "£2"]),
        (375, ["£150", "£300"]),
        (1999, ["£800", "£1.6k"]),
        (319303, ["£150k", "£300k"]),
        (2400000, ["£1m", "£2m"]),
    ],
)
def test_ma477_ac2_the_amounts_up_the_line_are_round_and_inside_it(peak: int, marks: list[str]) -> None:
    found = amount_marks(Decimal(peak))
    assert [amount_label(n, "GBP") for n in found] == marks
    assert all(0 < n <= peak for n in found)


def test_ma477_ac2_rupees_are_marked_in_crores() -> None:
    assert [y.label for y in line_of(page(BOARD, currency="INR")).ys] == ["₹1.5 crore", "₹3 crore"]


# ---------- owing nothing, nothing that ends, more than is owned ----------


def test_ma477_ac6_nothing_owed_has_no_line_and_says_whose_wealth_it_is() -> None:
    p = page(HOUSEHOLDS["nothing-owed"])
    assert (p.debt, p.line, p.loans, p.stays_text, len(p.months)) == ("none", None, (), None, 1)
    assert p.none_text == "Nothing is owed, so net worth is the whole of our total wealth."
    assert (p.months[0].owed_pct, p.months[0].ours_pct, p.months[0].owed_share) == ("0%", "100%", 0)
    assert page(HOUSEHOLDS["nothing-owed"], "akash").none_text == (
        "Nothing is owed, so net worth is the whole of my total wealth."
    )
    assert page(BOARD, "mani").none_text == ("Nothing is owed, so net worth is the whole of Mani\u2019s total wealth.")
    assert all(x.at_month is None for x in payouts_of(p).items)  # there is no month to go to


def test_ma477_ac6_a_member_who_owes_nothing_is_never_shown_a_pound_owed() -> None:
    """What is owed is shared among those who owe, so no rounding gives a pound of it to one who does not (MA-488)."""
    held = household(
        {
            "a": Item("Savings A", "savings_account", "100.40", "akash"),
            "b": Item("Savings B", "savings_account", "100.45", "mashu"),
            "c": Item("Savings C", "savings_account", "100.45", "mani"),
        }
    )
    h, _ = homes.figures(held)
    assert {totals(h, view).owe for view in VIEWS} == {Decimal(0)}
    for view in VIEWS:
        month = page(held, view).months[0]
        assert month.owed.amount == 0
        assert month.net.amount == page(held, view).total.figs[0].fig.amount


def test_ma477_ac6_nothing_that_ends_says_so_in_place_of_the_line() -> None:
    p = page(HOUSEHOLDS["nothing-ends"])
    assert (p.debt, p.line, p.none_text, len(p.months)) == ("stays", None, None, 1)
    assert p.stays_text == "None of these loans has an end date on record, so there is no line to follow yet."
    assert [(x.id, [left.fig.amount for left in x.left]) for x in p.loans] == [
        ("family_loan", [73730]),
        ("card", [640]),
    ]


def test_ma477_ac6_owing_more_than_is_owned_holds_the_bar_and_says_how_much() -> None:
    p = page(HOUSEHOLDS["owes-more"])
    today = p.months[0]
    assert (today.owed.amount, today.net.amount) == (319303, -84063)
    assert (today.owed_share, today.owed_pct, today.ours_pct) == (1, "136%", "0%")
    after = next(m for m in p.months if m.net.amount >= 0)
    assert after.owed_share is not None
    assert after.owed_share <= 1
    assert percent(after.owed_pct) + percent(after.ours_pct) == 100


def test_ma477_ac6_owing_with_nothing_owned() -> None:
    p = page(household({"phone": homes.OWED["phone"]}))
    today = p.months[0]
    assert (today.owed_share, today.owed_pct, today.ours_pct, today.net.amount) == (1, "100%", "0%", -375)
    assert (p.picks, p.payouts) == ((), None)
    assert p.months[-1].ours_pct == "100%"


def test_ma477_ac6_a_debt_of_pennies_still_draws() -> None:
    p = owing(tiny=loan("Sofa", "0.40", "bnpl", rate="0", pays=60))
    assert (p.debt, [m.owed.amount for m in p.months], [m.up for m in p.months]) == ("falls", [0, 0], [0, 0])
    assert line_of(p).ys == ()


def test_ma477_ac6_no_records_and_a_member_with_none() -> None:
    doc = home(homes.empty())
    assert (doc.empty, doc.page, doc.head) == (True, None, "Household · Thu 24 Dec")
    p = page(HOUSEHOLDS["owes-more"], "mani")
    assert (p.debt, p.picks, p.payouts, p.months[0].net.amount) == ("none", (), None, 0)
    assert (p.months[0].owed_pct, p.months[0].ours_pct) == ("0%", "100%")


def test_ma477_ac5_a_viewer_reads_the_household() -> None:
    doc, whole = home(BOARD, "akash", who=homes.VIEWER), page(BOARD)
    assert (doc.view, [v.label for v in doc.views]) == (HOUSEHOLD_VIEW, ["Household"])
    read = page_of(doc)
    # the services mask it; what differs here is each member's own part, which a viewer has no tab for
    assert read.model_copy(update={"picks": whole.picks}) == whole
    assert read.picks[0] == whole.picks[0]


@pytest.mark.parametrize("who", ["mashu", homes.VIEWER])
def test_ma477_ac5_a_members_own_part_is_only_for_who_has_their_tab(who: str) -> None:
    """Each member's share of the whole is everyone's to see, as By member always was. What it is made of, and their
    part of a kind or a country, is for a reader with their tab (ARCHITECTURE §4.5)."""
    whole, read = page(BOARD), page_of(home(BOARD, who=who))
    assert read.picks[0].whose == whole.picks[0].whose
    mine = {"member:mashu"} if who == "mashu" else set[str]()
    assert {x.id for x in read.picks if x.id.startswith("member:")} == mine
    assert [x.id for x in read.picks] == [x.id for x in whole.picks if not x.id.startswith("member:") or x.id in mine]
    for x in read.picks:
        if x.id.startswith(("kind:", "country:")):
            theirs = pick(whole, x.id)
            assert x.whose.members == ()
            assert (x.whose.countries, x.largest) == (theirs.whose.countries, theirs.largest)
    assert pick(read, "country:GB").whose.sub == "Only what is in the UK"


def test_ma477_ac5_a_member_who_shares_their_detail_is_open_to_a_member() -> None:
    held = homes.board()
    for member_id in ("akash", "mani"):
        member = held.store.of(PORTFOLIO).members[member_id]
        held.store.add_member(PORTFOLIO, member.model_copy(update={"share_detail": True}))
    assert page_of(home(held, who="mashu")).picks == page(held).picks


# ---------- what pays out ----------


def test_ma477_ac3_the_five_soonest_to_pay_out() -> None:
    paying = payouts_of(page(BOARD))
    assert [(x.id, x.gets.amount, x.whose, x.day, x.at_month, x.so_far.amount) for x in paying.items] == [
        ("saver", 10460, "Mashu", "12 Jan 2027", 1, 10460),
        ("bank_fd_2", 9870, "Akash", "2 Mar 2027", 3, 20330),
        ("post_office_1", 12400, "Mani", "25 May 2027", 5, 32730),
        ("bank_fd_3", 14150, "Akash", "18 Sep 2027", 9, 46880),
        ("bank_fd_4", 11020, "Akash", "25 Jan 2028", 13, 57900),
    ]
    assert (paying.total.amount, paying.more) == (57900, 2)
    assert (paying.items[0].href, paying.items[0].note) == ("/assets/saver", None)
    assert [(x.id, x.gets.amount, x.day, x.at_month, x.so_far.amount, x.share) for x in paying.rest] == [
        ("post_office_2", 45720, "9 Aug 2028", 20, 103620, None),
        ("bank_fd_5", 39860, "14 Nov 2029", 35, 143480, None),
    ]


@everywhere
def test_ma477_ac3_the_payouts_add_up_and_come_when_the_month_says(named: str, view: str, currency: Currency) -> None:
    p = page(HOUSEHOLDS[named], view, currency)
    if p.payouts is None:
        return
    so_far = Decimal(0)
    for x in (*p.payouts.items, *p.payouts.rest):
        so_far += x.gets.amount
        assert x.so_far.amount == so_far
        if x.at_month is not None:
            assert p.months[x.at_month].label == " ".join(x.day.split(" ")[1:])
    assert p.payouts.total == p.payouts.items[-1].so_far


def test_ma477_ac3_a_payout_with_no_maturity_value_says_what_it_is() -> None:
    held = household(
        {
            "past": deposit("Old saver", 500, "2026-12-12", 510, homes.BOTH, "GBP"),
            "today": deposit("Saver due today", 400, "2026-12-24", 410, ccy="GBP"),
            "plain": deposit("Plain saver", 300, "2026-12-30", ccy="GBP"),
            "policy": Item(
                "A policy", "endowment", 200, sums={"sum_assured": 900}, attrs={"maturity_date": "2027-05-28"}
            ),
            "later": deposit("Later saver", 100, "2027-06-01", 110, ccy="GBP"),
            "phone": homes.OWED["phone"],
        }
    )
    assert [(x.id, x.gets.amount, x.note, x.day, x.at_month) for x in payouts_of(page(held)).items] == [
        ("past", 510, None, "Was due 12 Dec 2026", 1),
        ("today", 410, None, "24 Dec 2026", 1),
        ("plain", 300, "worth today", "30 Dec 2026", 1),
        ("policy", 900, "sum assured", "28 May 2027", 5),
        ("later", 110, None, "1 Jun 2027", None),  # the last loan ends the month before
    ]
    (mine,) = payouts_of(page(held, "mashu")).items
    assert (mine.gets.amount, mine.whose) == (255, "Akash and Mashu")


def test_ma481_ac1_a_payout_says_its_day_how_soon_and_its_name_in_parts() -> None:
    held = household(
        {
            "past": deposit("Old saver", 500, "2026-12-12", 510, ccy="GBP"),
            "today": deposit("Saver · Lotus Bank (…2041)", 400, "2026-12-24", 410, ccy="GBP"),
            "soon": deposit("1 yr deposit · Lotus Bank, Lake View (…7310)", 300, "2027-03-12", 310, ccy="GBP"),
            "phone": homes.OWED["phone"],
        }
    )
    assert [(x.on, x.days, x.wait, x.place, x.term, x.digits) for x in payouts_of(page(held)).items] == [
        ("2026-12-12", -12, "was due", "Old saver", None, None),
        ("2026-12-24", 0, "today", "Lotus Bank", "Saver", "…2041"),
        ("2027-03-12", 78, "in 11 weeks", "Lotus Bank, Lake View", "1 yr deposit", "…7310"),
    ]


@everywhere
def test_ma481_ac1_each_payouts_share_is_its_part_of_the_five(named: str, view: str, currency: Currency) -> None:
    p = page(HOUSEHOLDS[named], view, currency)
    if p.payouts is None:
        return
    shares = [x.share for x in p.payouts.items if x.share is not None]
    total = p.payouts.total.amount
    assert [round(s * total) for s in shares] == [x.gets.amount for x in p.payouts.items]
    assert abs(sum(shares) - (1 if total else 0)) < Decimal("0.000001")
    assert [x.on for x in p.payouts.items] == sorted(x.on for x in p.payouts.items)


def test_ma481_ac1_payouts_of_nothing_have_no_share_to_divide() -> None:
    held = household({"empty": deposit("Empty saver", 0, "2027-03-12", 0, ccy="GBP"), "phone": homes.OWED["phone"]})
    assert [x.share for x in payouts_of(page(held)).items] == [Decimal(0)]


# ---------- what is owned, and each part picked ----------


@everywhere
def test_ma477_ac4_every_split_adds_up_to_what_is_picked(named: str, view: str, currency: Currency) -> None:
    p = page(HOUSEHOLDS[named], view, currency)
    own = next(f.fig.amount for f in p.total.figs if f.currency == currency)
    if own == 0:
        assert p.picks == ()
        return
    whole = p.picks[0]
    assert (whole.id, whole.own.fig.amount) == ("all", own)
    worth = {x.id: x.fig.amount for x in (*whole.own.kinds, *whole.whose.members, *whole.whose.countries)}
    assert [x.id for x in p.picks] == ["all", *worth]
    for x in p.picks:
        group = x.id.split(":")[0]
        mine = worth.get(x.id, own)
        for name, parts in (("kind", x.own.kinds), ("member", x.whose.members), ("country", x.whose.countries)):
            if name == "member" and view != HOUSEHOLD_VIEW:
                assert parts == ()
                continue
            assert added(parts) == (own if name == group else mine)
            assert sum(percent(part.pct) for part in parts) == 100
            assert abs(sum(part.share for part in parts) - 1) < Decimal("1E-25")
            assert all(part.fig.amount == 0 and part.pct == "0%" for part in parts if part.share == 0)
        assert x.own.fig.amount == (own if group == "kind" else mine)
        assert x.own.note == "at today\u2019s values"
        assert len(x.largest.rows) <= 7
        assert [r.fig.amount for r in x.largest.rows] == sorted((r.fig.amount for r in x.largest.rows), reverse=True)


def test_ma477_ac4_the_group_that_holds_the_pick_does_not_move() -> None:
    p = page(BOARD)
    whole = p.picks[0]
    for x in p.picks[1:]:
        group = x.id.split(":")[0]
        assert (x.own.kinds == whole.own.kinds) == (group == "kind")
        assert (x.whose.members == whole.whose.members) == (group == "member")
        assert (x.whose.countries == whole.whose.countries) == (group == "country")


def test_ma477_ac4_the_whole_of_the_board() -> None:
    whole = page(BOARD).picks[0]
    assert [(k.id, k.label, k.tone, k.fig.amount, k.pct) for k in whole.own.kinds] == [
        ("kind:property", "Property", "c1", 752400, "64%"),
        ("kind:pensions", "Pensions", "c2", 110683, "9%"),
        ("kind:investments", "Investments", "c4", 142310, "12%"),
        ("kind:deposits", "Deposits", "c5", 117678, "10%"),
        ("kind:cash", "Cash", "c3", 55456, "5%"),
    ]
    assert [(m.id, m.label, m.fig.amount) for m in whole.whose.members] == [
        ("member:akash", "Akash", 676934),
        ("member:mashu", "Mashu", 389063),
        ("member:mani", "Mani", 112530),
    ]
    assert [(k.id, k.label) for k in whole.whose.countries] == [
        ("country:GB", "United Kingdom"),
        ("country:IN", "India"),
    ]
    first = whole.largest.rows[0]
    assert (first.name, first.tone, first.note, first.fig.amount, first.href) == (
        "Home, Reading",
        "c1",
        "valued 5 Oct",
        412000,
        "/assets/home",
    )


def test_ma477_ac4_each_picks_words_and_its_way_on() -> None:
    def words(x: Pick) -> tuple[str, str, str, str, str]:
        return x.own.title, x.own.link, x.own.href, x.whose.sub, x.largest.title

    p = page(BOARD)
    assert words(p.picks[0]) == (
        "What we own",
        "Assets",
        "/assets",
        "Tap a bar to see only that part",
        "Largest",
    )
    kind = pick(p, "kind:property")
    assert words(kind) == ("What we own", "Property", "/assets/kind/property", "Property", "Largest: property")
    assert kind.whose.sub_fig == p.picks[0].own.kinds[0].fig
    assert all(x.whose.sub_fig is None for x in p.picks if not x.id.startswith("kind:"))
    assert words(pick(p, "member:akash")) == (
        "What Akash owns",
        "Assets",
        "/assets",
        "Akash, by country",
        "Akash\u2019s largest",
    )
    assert words(pick(p, "country:GB")) == (
        "What we own in the UK",
        "Assets",
        "/assets",
        "Members\u2019 shares in the UK",
        "Largest in the UK",
    )
    assert pick(p, "country:IN").largest.title == "Largest in India"
    assert page(BOARD, "akash").picks[0].own.title == "What I own"
    mani = page(BOARD, "mani")
    assert mani.picks[0].own.title == "What Mani owns"
    assert pick(mani, "country:IN").whose.sub == "Only what is in India"


def test_ma477_ac4_a_part_of_a_joint_record_says_whose_part_it_is() -> None:
    def note(p: HomeMonths, pick_id: str) -> tuple[str, Decimal]:
        first = pick(p, pick_id).largest.rows[0]
        return first.note, first.fig.amount

    assert note(page(BOARD), "member:akash") == ("Akash\u2019s half", 206000)
    assert note(page(BOARD, "akash"), "all") == ("Your half", 206000)
    assert note(page(BOARD, "mashu"), "kind:property") == ("Mashu\u2019s half", 206000)
    assert note(page(BOARD), "country:GB") == ("valued 5 Oct", 412000)


def test_ma477_ac4_a_kind_there_but_under_one_percent_says_so() -> None:
    p = page(household({"savings": SAVINGS, "fund": Item("A fund", "oeic", 100)}))
    assert [(k.label, k.pct, k.fig.amount) for k in p.picks[0].own.kinds] == [
        ("Investments", "under 1%", 100),
        ("Cash", "100%", 50000),
    ]
    assert owing(phone=homes.OWED["phone"]).months[0].owed_pct == "1%"
    assert owing(phone=loan("Phone", 75, "bnpl", rate="0", pays=75)).months[0].owed_pct == "under 1%"


def test_ma477_ac4_an_overdraft_comes_off_its_own_kind_alone() -> None:
    flat, savings = Item("Flat", "property", 9000), Item("Savings", "savings_account", 1500, "mashu")
    held = household({"flat": flat, "savings": savings, "current": Item("Current account", "cash", -500)})
    whole = page(held).picks[0]
    assert [(k.label, k.fig.amount, k.pct) for k in whole.own.kinds] == [
        ("Property", 9000, "90%"),
        ("Cash", 1000, "10%"),
    ]
    ring = compose_own_owe(*homes.figures(held), HOUSEHOLD_VIEW, "GBP")
    assert [k.fig.amount for k in whole.own.kinds] == [k.fig.amount for k in ring.kinds]
    assert [(m.label, m.fig.amount) for m in whole.whose.members] == [("Akash", 8500), ("Mashu", 1500)]
    assert [r.id for r in whole.largest.rows] == ["flat", "savings"]
    cash = pick(page(held), "kind:cash")
    assert [(m.label, m.fig.amount, m.pct) for m in cash.whose.members] == [("Akash", 0, "0%"), ("Mashu", 1000, "100%")]


def test_ma477_ac4_a_kind_that_is_all_overdraft_is_no_pick() -> None:
    p = page(household({"flat": Item("Flat", "property", 9000), "current": Item("Current account", "cash", -500)}))
    assert [(k.label, k.fig.amount, k.pct) for k in p.picks[0].own.kinds] == [("Property", 8500, "100%")]
    assert [x.id for x in p.picks] == ["all", "kind:property", "member:akash", "country:GB"]


def test_ma477_ac4_a_kind_worth_nothing_today_is_no_pick() -> None:
    income = Item("A council pension", "workplace_pension", 0, sums={"income_year": 6480}, attrs={"unlocks_at": 65})
    p = page(household({"savings": SAVINGS, "income": income}))
    assert [x.id for x in p.picks] == ["all", "kind:cash", "member:akash", "country:GB"]


def moved(h: HouseholdFigures, record_id: str, country: str) -> HouseholdFigures:
    held = tuple(
        x.model_copy(update={"record": x.record.model_copy(update={"country": country})})
        if x.record.record_id == record_id
        else x
        for x in h.holdings
    )
    return h.model_copy(update={"holdings": held})


def test_ma477_ac4_a_country_or_an_owner_the_page_does_not_know_still_counts() -> None:
    h, reader = homes.figures(BOARD)
    gone = moved(h, "harbour", "FR").model_copy(
        update={"members": tuple(m for m in h.members if m.member_id != "mani")}
    )
    p = page_of(compose_home(gone, reader, HOUSEHOLD_VIEW, "GBP"))
    assert [(x.id, x.label) for x in p.picks[0].whose.countries] == [
        ("country:GB", "United Kingdom"),
        ("country:IN", "India"),
        ("country:FR", "FR"),
    ]
    assert pick(p, "country:FR").own.title == "What we own in FR"
    assert [(x.label, x.fig.amount) for x in p.picks[0].whose.members][-1] == ("mani", 112530)
    assert added(p.picks[0].whose.members) == homes.BOARD_OWN


# ---------- household-v5, and splits on their own ----------


@pytest.mark.parametrize("currency", CURRENCY_ORDER)
def test_ma477_ac6_household_v5_in_every_view(currency: Currency) -> None:
    h = v5_figures()
    reader: Reader = reader_for(h, "akash")
    for view in VIEWS:
        p = page_of(compose_home(h, reader, view, currency))
        today = in_display(h, view, currency)
        assert (p.months[0].owed.amount, p.months[0].net.amount) == (today.owe, today.net)
        for m, month in enumerate(p.months):
            assert sum(x.left[m].fig.amount for x in p.loans if m < len(x.left)) == month.owed.amount
        assert added(p.picks[0].own.kinds) == today.own


def test_ma477_ac6_household_v5s_loans_by_name() -> None:
    p = page_of(compose_home(v5_figures(), reader_for(v5_figures(), "akash"), HOUSEHOLD_VIEW, "GBP"))
    assert [(x.short, x.ends) for x in p.loans[:4]] == [
        ("Mortgage", "Ends Oct 2045"),
        ("Tattvam home loan", "Ends Jan 2030"),
        ("Merlin Ivy home loan", "Ends Jan 2030"),
        ("Car finance", "Ends Jul 2030"),
    ]
    assert loan_in(p, "hdfc").short == "HDFC loan"


@pytest.mark.parametrize(
    ("parts", "total", "shown"),
    [
        (["1.5", "1.5"], 3, [2, 1]),
        (["0", "0"], 0, [0, 0]),
        (["10", "20"], 90, [30, 60]),  # further away than a remainder each
        (["100.2", "50.1"], 149, [99, 50]),
        (["100", "0", "0"], 103, [103, 0, 0]),  # what is left over never goes to a part that has nothing
        ([], 0, []),
    ],
)
def test_ma477_ac4_a_split_adds_up_to_the_total_it_is_given(
    parts: Sequence[str], total: int, shown: Sequence[int]
) -> None:
    out = share_out([Decimal(n) for n in parts], Decimal(total))
    assert list(out) == shown
    assert sum(out) == total


def test_ma486_a_total_a_part_too_far_is_shared_by_the_parts_that_have_something() -> None:
    """A total in dollars is its rounded pounds converted, so it can stand more than a unit from the parts' own sum."""
    assert share_out([Decimal("10.9"), Decimal(0)], Decimal(12), "USD") == (12, 0)
    assert share_out([Decimal("10.9"), Decimal("4.2")], Decimal(16), "USD") == (11, 5)
    assert share_out([Decimal("10.9"), Decimal("4.2")], Decimal(13), "USD") == (9, 4)


@pytest.mark.parametrize("currency", ["INR", "USD", "EUR"])
def test_ma477_ac4_a_part_with_nothing_is_given_no_unit(currency: Currency) -> None:
    """Found by the acceptance tests, when the total in rupees was the pound total converted: a few rupees over the sum
    of the records', and one of them went to a country that held no deposit."""
    held = household({"fd": deposit("A deposit", 640, "2028-01-01"), "sipp": Item("A SIPP", "sipp", "12800.35")})
    p = page(held, "akash", currency)
    assert [(x.id, x.fig.amount == 0) for x in pick(p, "kind:deposits").whose.countries] == [
        ("country:GB", True),
        ("country:IN", False),
    ]
    assert [(x.id, x.fig.amount == 0) for x in pick(p, "country:IN").own.kinds] == [
        ("kind:pensions", True),
        ("kind:deposits", False),
    ]


def test_ma477_ac4_a_split_of_nothing_is_nothing() -> None:
    assert [(c.fig, c.share, c.pct) for c in cuts([Decimal(0), Decimal(0)], Decimal(0))] == [(0, 0, "0%")] * 2


# ---------- how a payout came to be (MA-483), and a loan's part of what is owed (MA-484) ----------


def saver(  # noqa: PLR0913 - a deposit's own terms
    put: int | None = 9000,
    gets: int | None = 9600,
    *,
    kind: str = "fixed_deposit",
    opened: str | None = "2026-06-24",
    rate: str | None = "6.60",
    matures: str = "2027-06-24",
    whose: str = "akash",
    ccy: Currency = "GBP",
) -> Item:
    sums = {k: v for k, v in (("principal", put), ("at_maturity", gets)) if v is not None}
    attrs: dict[str, DraftValue] = {"maturity_date": matures}
    if opened is not None:
        attrs["opened"] = opened
    if rate is not None:
        attrs["rate"] = Decimal(rate)
    return Item("Saver", kind, 9300, whose, ccy, sums, attrs)


def story_of(held: Item, view: str = "household", currency: Currency = "GBP") -> PayoutStory:
    (paid,) = payouts_of(page(household({"saver": held}), view, currency)).items
    assert paid.story is not None
    return paid.story


def amounts(story: PayoutStory) -> tuple[Decimal | None, Decimal | None]:
    return story.put and story.put.amount, story.earned and story.earned.amount


def test_ma483_ac2_a_deposits_story_is_what_was_put_in_and_what_it_earned() -> None:
    story = story_of(saver())
    assert (story.rate, amounts(story), story.opened) == ("6.6%", (9000, 600), "24 Jun 2026")
    assert story.says is None
    assert story.gone is not None
    assert round(story.gone * 365) == 183  # 24 Jun to 24 Dec, of a year


@pytest.mark.parametrize("currency", ["GBP", "INR", "USD", "EUR"])
@pytest.mark.parametrize("view", ["household", "akash", "mashu"])
def test_ma483_ac2_what_was_put_in_and_earned_add_up_to_what_is_shown(view: str, currency: Currency) -> None:
    held = household({"joint": saver(9001, 9604, whose=homes.BOTH, ccy="INR")})
    (paid,) = payouts_of(page(held, view, currency)).items
    assert paid.story is not None
    put, earned = amounts(paid.story)
    assert put is not None
    assert earned is not None
    assert put + earned == paid.gets.amount


@pytest.mark.parametrize(
    ("held", "says"),
    [
        (saver(None), "What was put in is not on record."),
        (saver(9000, None), "What it pays on its day is not on record."),
        (
            saver(kind="mis", gets=9000, ccy="INR"),
            "Its interest is paid out as it goes, and this is what comes back at the end.",
        ),
        (saver(kind="ppf", ccy="INR"), "Paid into as it goes, so no one sum became this."),
        (saver(kind="endowment", rate=None), "A policy, paid for by its premiums, so no one sum became this."),
    ],
    ids=["no-principal", "worth-today", "mis", "ppf", "policy"],
)
def test_ma483_ac3_a_payout_that_is_no_one_sum_says_why_and_shows_none(held: Item, says: str) -> None:
    story = story_of(held)
    assert story.says == says
    assert amounts(story) == (None, None)
    assert story.opened == "24 Jun 2026"  # its time is on record all the same


def test_ma483_ac3_one_that_pays_back_less_shows_what_was_put_in_and_no_gain() -> None:
    story = story_of(saver(9600, 9000))
    assert (amounts(story), story.says) == ((9600, None), "It pays back less than was put in.")


def test_ma483_ac3_what_is_not_on_record_is_left_out() -> None:
    story = story_of(saver(opened=None, rate=None))
    assert (story.opened, story.gone, story.rate) == (None, None, None)
    assert amounts(story) == (9000, 600)
    assert story_of(saver(rate="0")).rate is None


@pytest.mark.parametrize(
    ("opened", "matures", "gone"),
    [("2025-12-12", "2026-12-12", 1), ("2027-01-01", "2027-06-24", 0)],
    ids=["gone-by", "not-yet-opened"],
)
def test_ma483_ac3_todays_place_never_leaves_the_line(opened: str, matures: str, gone: int) -> None:
    assert story_of(saver(opened=opened, matures=matures)).gone == gone


def test_ma483_ac3_a_day_opened_after_it_pays_draws_no_line() -> None:
    story = story_of(saver(opened="2027-07-01"))
    assert (story.opened, story.gone) == (None, None)


@everywhere
def test_ma484_ac1_the_loans_parts_are_what_is_owed_today(named: str, view: str, currency: Currency) -> None:
    loans = page(HOUSEHOLDS[named], view, currency).loans
    parts = [x.part for x in loans]
    assert None not in parts
    owed = sum(x.left[0].fig.amount for x in loans)
    if owed:
        assert abs(sum(p for p in parts if p is not None) - 1) < Decimal("0.000001")
        for x in loans:
            assert x.part is not None
            assert abs(x.part * owed - x.left[0].fig.amount) <= 1


def shared_day(second: Item, view: str = "household", currency: Currency = "GBP") -> Payouts:
    return payouts_of(page(household({"one": saver(9000, 9600), "two": second}), view, currency))


def test_ma483_ac1_the_payouts_of_one_day_are_added_up() -> None:
    (both,) = shared_day(saver(2000, 2130)).together
    assert (both.on, both.gets.amount, amounts(both.story)) == ("2027-06-24", 11730, (11000, 730))
    assert (both.story.rate, both.story.opened) == ("6.6%", "24 Jun 2026")
    assert both.story.gone is not None


def test_ma483_ac1_a_shared_day_says_a_rate_and_a_time_only_when_they_all_have_it() -> None:
    (both,) = shared_day(saver(2000, 2130, rate="7", opened="2026-01-02")).together
    assert (both.story.rate, both.story.opened, both.story.gone) == (None, None, None)
    assert amounts(both.story) == (11000, 730)


@pytest.mark.parametrize(
    "second",
    [saver(None), saver(9000, None), saver(9600, 9000), saver(matures="2027-06-25")],
    ids=["no-principal", "worth-today", "pays-back-less", "another-day"],
)
def test_ma483_ac3_a_day_that_is_no_one_sum_is_not_added_up(second: Item) -> None:
    assert shared_day(second).together == ()


@everywhere
def test_ma483_ac1_a_shared_days_sum_is_the_sum_of_what_is_shown(named: str, view: str, currency: Currency) -> None:
    p = page(HOUSEHOLDS[named], view, currency).payouts
    for t in p.together if p else ():
        same = [x for x in payouts_of(page(HOUSEHOLDS[named], view, currency)).items if x.on == t.on]
        put, earned = amounts(t.story)
        assert len(same) > 1
        assert put is not None
        assert earned is not None
        assert t.gets.amount == sum(x.gets.amount for x in same) == put + earned


# ---------- what each record is (MA-503) ----------


def test_ma503_every_record_on_home_says_what_it_is_and_where() -> None:
    p = page(BOARD)
    assert [(x.id, x.what, x.where, x.form) for x in p.picks[0].largest.rows] == [
        ("home", "house", "GB", None),
        ("flat_pune", "flat", "IN", None),
        ("flat_jaipur", "building", "IN", None),
        ("isa", "investment_account", "GB", None),
        ("northgate", "workplace_pension", "GB", None),
        ("family_house", "house", "IN", None),
        ("easy_access", "savings_account", "GB", None),
    ]
    assert [(x.id, x.what, x.where, x.form) for x in payouts_of(p).items][:2] == [
        ("saver", "fixed_saver", "GB", None),
        ("bank_fd_2", "fixed_deposit", "IN", None),
    ]
    assert [(x.id, x.what, x.where) for x in p.loans] == [
        ("mortgage_1", "mortgage", "GB"),
        ("home_loan", "home_loan", "IN"),
        ("car_loan", "car_loan", "GB"),
        ("phone", "bnpl", "GB"),
        ("family_loan", "personal_loan", "IN"),
    ]


def on_an_island(held: Accounts) -> dict[str, Decimal]:
    """How far up each home being built stands on its island, as Home's own page has them."""
    reader, a = held.read()
    isles = page_of(compose_home_page(a.figures, reader, HOUSEHOLD_VIEW, "GBP", a)).isles
    return {t.id: t.drawn for k in (isles.kinds if isles else ()) for t in k.things if t.drawn is not None}


@pytest.mark.parametrize(
    ("owed", "limit", "drawn"),
    [(30, 100, "0.3"), (100, 100, "1"), (130, 100, "1"), (0, 100, "0"), (30, None, "0"), (None, None, "0")],
)
def test_ma503_r1_f404_a_home_being_built_among_the_largest_stands_as_far_up_as_on_its_island(
    owed: int | None, limit: int | None, drawn: str
) -> None:
    """One length of one record, wherever it is drawn; and nothing that is not being built has it."""
    items = {"flat": homes.OWNED["flat_jaipur"], "home": homes.OWNED["home"], "isa": homes.OWNED["isa"]}
    if owed is not None:
        on_it = with_terms(loan("Home loan", owed, "home_loan", ccy="INR"), linked="flat")
        items["loan"] = on_it if limit is None else replace(on_it, sums={**on_it.sums, "sanctioned": limit})
    held = household(items)
    rows = page(held).picks[0].largest.rows
    assert {r.id: r.drawn for r in rows} == {"home": None, "flat": Decimal(drawn), "isa": None}
    assert on_an_island(held) == {"flat": Decimal(drawn)}


def test_ma503_a_loan_has_the_form_of_the_home_it_bought() -> None:
    def bought(home_id: str, linked: str) -> tuple[str, str | None]:
        terms = homes.OWED["home_loan"]
        held = household({home_id: homes.OWNED[home_id], "home_loan": with_terms(terms, linked=linked)})
        (x,) = page(held).loans
        return x.what, x.form

    assert bought("flat_pune", "flat_pune") == ("home_loan", "flat")
    assert bought("family_house", "family_house") == ("home_loan", "house")
    assert bought("flat_jaipur", "flat_jaipur") == ("home_loan_building", "building")
    assert bought("flat_pune", "elsewhere") == ("home_loan", None)


def test_ma503_a_commodity_called_silver_is_drawn_as_silver() -> None:
    held = household(
        {"silver": Item("Silver ETC", "commodity_etc", 900), "gold": Item("Gold ETC", "commodity_etc", 800)}
    )
    assert [(x.id, x.what, x.form) for x in page(held).picks[0].largest.rows] == [
        ("silver", "commodity", "silver"),
        ("gold", "commodity", None),
    ]


# ---------- the house (MA-504) ----------


def house_of(p: HomeMonths) -> House:
    assert p.house is not None
    return p.house


def outgoing_of(p: HomeMonths) -> Outgoing:
    assert p.outgoing is not None
    return p.outgoing


def steps(p: HomeMonths) -> list[tuple[int, Decimal, str | None, bool]]:
    """Each step: its month, its figure, how it stands beside today's, and whether nothing is owed any more."""

    def said(x: int) -> str | None:
        bits = outgoing_of(p).steps[x].says
        return "".join(str(b.fig.amount) if b.fig else b.text or "" for b in bits) or None

    return [(s.at_month, s.fig.amount, said(i), s.none) for i, s in enumerate(outgoing_of(p).steps)]


@everywhere
def test_ma504_the_cloth_covers_as_much_of_the_house_as_is_owed(named: str, view: str, currency: Currency) -> None:
    p = page(HOUSEHOLDS[named], view, currency)
    own = next(f.fig.amount for f in p.total.figs if f.currency == currency)
    if own <= 0:
        assert p.house is None
        return
    house, owed = house_of(p), p.months[0].owed.amount
    assert Decimal("0.24") <= house.wide <= 1
    assert not house.even
    assert [x.id for x in house.loans] == [x.id for x in p.loans]
    tall = sum((x.tall for x in house.loans), Decimal(0))
    assert tall <= 1
    assert abs(tall * house.wide - min(Decimal(1), owed / own)) < Decimal("0.001")
    for x, drawn in zip(p.loans, house.loans, strict=True):
        assert x.part is not None
        assert abs(drawn.tall - x.part * tall) < Decimal("0.001")
        assert drawn.tall == round(drawn.tall, 4)


def test_ma504_a_small_debt_hangs_no_narrower_than_can_be_seen() -> None:
    """£375 against £50,000: 0.24 wide, and its height makes up the rest."""
    house = house_of(owing(phone=homes.OWED["phone"]))
    assert house.wide == Decimal("0.24")
    assert [x.tall for x in house.loans] == [Decimal("0.0312")]


def test_ma504_owing_more_than_is_owned_covers_the_whole_house_and_no_more() -> None:
    house = house_of(page(HOUSEHOLDS["owes-more"]))
    assert house.wide == 1
    assert Decimal("0.999") < sum(x.tall for x in house.loans) <= 1


def test_ma504_there_is_no_house_with_nothing_owned_and_no_cloth_with_nothing_owed() -> None:
    bare = page(household({"phone": homes.OWED["phone"]}))
    assert bare.house is None
    assert steps(bare)[0] == (0, 75, None, False)  # what is paid each month is said all the same
    clear = page(HOUSEHOLDS["nothing-owed"])
    assert house_of(clear).loans == ()
    assert clear.outgoing is None


@everywhere
def test_ma504_a_picks_part_of_a_kind_is_its_figure_of_the_wholes(named: str, view: str, currency: Currency) -> None:
    p = page(HOUSEHOLDS[named], view, currency)
    for x in p.picks:
        for mine, whole in zip(x.own.kinds, p.picks[0].own.kinds, strict=True):
            if not x.id.startswith(("member:", "country:")):
                assert mine.of is None
                continue
            assert mine.of is not None
            assert 0 <= mine.of <= 1
            assert abs(mine.of * whole.fig.amount - mine.fig.amount) <= 2
    for group in ("member:", "country:"):
        held = [x.own.kinds for x in p.picks if x.id.startswith(group)]
        for kinds in zip(*held, strict=True):
            assert abs(sum(k.of or 0 for k in kinds) - 1) < Decimal("1E-20")


def test_ma504_an_overdrawn_part_has_none_of_its_kind() -> None:
    held = household(
        {"mine": Item("Current account", "cash", 900), "theirs": Item("Overdraft", "cash", -100, "mashu", "INR")}
    )
    assert [k.of for k in pick(page(held), "country:GB").own.kinds] == [1]


@everywhere
def test_ma504_the_largest_are_drawn_as_large_as_they_are(named: str, view: str, currency: Currency) -> None:
    for x in page(HOUSEHOLDS[named], view, currency).picks:
        rows = x.largest.rows
        assert [r.side for r in rows][:1] in ([], [1])
        for r in rows:
            assert r.side is not None
            assert abs(r.side * r.side * rows[0].fig.amount - r.fig.amount) <= 1


# ---------- ready to spend, after each payout (MA-504) ----------


def ready(held: Accounts, view: str = HOUSEHOLD_VIEW, currency: Currency = "GBP") -> list[tuple[str, Decimal]]:
    """What is ready to spend after each of the soonest payouts."""
    return [(x.id, x.ready.amount) for x in payouts_of(page(held, view, currency)).items]


def every_payout(p: HomeMonths) -> tuple[Payout, ...]:
    return () if p.payouts is None else (*p.payouts.items, *p.payouts.rest)


def six_on_one_day() -> Accounts:
    """Three payouts, then six on one day, of which the fifth is the second, and one more after it: two are held
    half each, and one is kept in rupees."""
    day = "2027-05-25"
    return household(
        {
            "savings": SAVINGS,
            "jan": saver(3000, 3200, matures="2027-01-12"),
            "feb": saver(4000, 4300, matures="2027-02-09", whose=homes.BOTH),
            "mar": saver(5000, 5100, matures="2027-03-02"),
            "day_1": saver(6000, 6200, matures=day),
            "day_2": saver(7000, 7300, matures=day, whose=homes.BOTH),
            "day_3": saver(8000, 8400, matures=day),
            "day_4": saver(1000, 1100, matures=day, whose="mashu"),
            "day_5": saver(2000, 2200, matures=day, ccy="INR"),
            "day_6": saver(9000, 9600, matures=day),
            "jun": saver(1500, 1650, matures="2027-06-25", whose=homes.BOTH),
            "phone": homes.OWED["phone"],
        }
    )


@pytest.mark.parametrize("view", [HOUSEHOLD_VIEW, "akash", "mashu"])
@pytest.mark.parametrize("currency", CURRENCY_ORDER)
def test_ma504_qa_h2_no_day_of_payouts_is_cut_in_two(view: str, currency: Currency) -> None:
    """QA-h2: six deposits paid on one day and three were counted, so the day's sum and what is ready to spend after it
    were too little."""
    p = page(six_on_one_day(), view, currency)
    paying = payouts_of(p)
    assert not {x.on for x in paying.items} & {x.on for x in paying.rest}
    assert paying.more == len(paying.rest)
    liquid = p.total.stats[0].fig.amount
    for x in every_payout(p):
        paid = sum(y.gets.amount for y in every_payout(p) if y.on <= x.on)
        assert x.ready.amount == liquid + paid
    for t in paying.together:
        assert t.gets.amount == sum(y.gets.amount for y in every_payout(p) if y.on == t.on)


def test_ma504_qa_h2_the_fifth_payouts_day_comes_whole() -> None:
    paying = payouts_of(page(six_on_one_day()))
    days = {f"day_{i}" for i in range(1, 7)}
    assert [x.id for x in paying.items[:3]] == ["jan", "feb", "mar"]
    assert {x.id for x in paying.items[3:]} == days
    assert {x.ready.amount for x in paying.items[3:]} == {50000 + 3200 + 4300 + 5100 + 34800}
    (whole,) = paying.together
    assert (whole.on, whole.gets.amount) == ("2027-05-25", 34800)
    assert [(x.id, x.ready.amount) for x in paying.rest] == [("jun", 50000 + 3200 + 4300 + 5100 + 34800 + 1650)]


def test_ma504_r1_f604_every_later_payout_is_at_the_views_share_and_in_the_pages_currency() -> None:
    """The rest were read from Assets, each record whole and in its own money, under five at the member's share."""
    alone = six_on_one_day()
    whole, mine = (payouts_of(page(alone, view)).rest for view in (HOUSEHOLD_VIEW, "akash"))
    assert [(x.id, x.gets.amount) for x in whole] == [("jun", 1650)]
    assert [(x.id, x.gets.amount) for x in mine] == [("jun", 825)]
    later = household(
        {
            **{f"d{i}": saver(1000, 1100, matures=f"2027-0{i}-10") for i in range(1, 6)},
            "policy": Item(
                "A policy",
                "endowment",
                300,
                homes.BOTH,
                "INR",
                sums={"sum_assured": 900},
                attrs={"maturity_date": "2029-05-28"},
            ),
            "phone": homes.OWED["phone"],
        }
    )
    read: tuple[tuple[str, Currency, int], ...] = (
        (HOUSEHOLD_VIEW, "GBP", 900),
        ("mashu", "GBP", 450),
        ("akash", "INR", 49581),
    )
    for view, currency, gets in read:
        (x,) = every_payout(page(later, view, currency))[-1:]
        assert (x.id, x.gets.amount, x.gets.currency, x.note) == ("policy", gets, currency, "sum assured")


@everywhere
def test_ma504_r1_f604_the_rest_are_every_later_payout_and_no_other(named: str, view: str, currency: Currency) -> None:
    held = HOUSEHOLDS[named]
    h, _ = homes.figures(held)
    due = sorted(
        (str(day), x.record.record_id)
        for x in h.holdings
        if (day := x.state.attrs.get("maturity_date")) is not None
        and (view == HOUSEHOLD_VIEW or view in {o.member for o in x.record.owners})
    )
    p = page(held, view, currency)
    assert sorted((x.on, x.id) for x in every_payout(p)) == due
    assert [x.on for x in every_payout(p)] == [day for day, _ in due]
    assert all(x.gets.currency == x.so_far.currency == x.ready.currency == currency for x in every_payout(p))
    if p.payouts is not None:
        assert p.payouts.more == len(p.payouts.rest)


def test_ma504_each_payout_says_what_is_ready_to_spend_after_it() -> None:
    assert ready(BOARD) == [
        ("saver", homes.BOARD_READY + 10460),
        ("bank_fd_2", homes.BOARD_READY + 20330),
        ("post_office_1", homes.BOARD_READY + 32730),
        ("bank_fd_3", homes.BOARD_READY + 46880),
        ("bank_fd_4", homes.BOARD_READY + 57900),
    ]


@everywhere
def test_ma504_ready_is_todays_and_what_has_paid_out_since(named: str, view: str, currency: Currency) -> None:
    p = page(HOUSEHOLDS[named], view, currency)
    for x in every_payout(p):
        assert x.ready.currency == currency
        last = [y for y in every_payout(p) if y.on == x.on][-1]
        assert x.ready.amount == p.total.stats[0].fig.amount + last.so_far.amount


def test_ma504_the_payouts_of_one_day_have_one_figure() -> None:
    held = household(
        {
            "savings": SAVINGS,
            "one": saver(9000, 9600),
            "two": saver(2000, 2130),
            "later": saver(1000, 1100, matures="2027-06-25"),
        }
    )
    assert ready(held) == [("one", 61730), ("two", 61730), ("later", 62830)]


def test_ma504_a_deposit_that_is_ready_to_spend_already_counts_once() -> None:
    """One that has matured is cash now, worth £9,300 and paying £9,600: £300 more, and not £9,600."""
    held = household({"savings": SAVINGS, "done": saver(9000, 9600, matures="2026-12-12")})
    assert ready(held) == [("done", 59600)]  # due, and nobody has said where the money went: not ready yet
    h, reader = homes.figures(held)
    over = tuple(
        x.model_copy(update={"state": x.state.model_copy(update={"status": RecordStatus.MATURED})})
        if x.record.record_id == "done"
        else x
        for x in h.holdings
    )
    p = page_of(compose_home(h.model_copy(update={"holdings": over}), reader, HOUSEHOLD_VIEW, "GBP"))
    assert p.total.stats[0].fig.amount == 59300
    assert [(x.id, x.ready.amount) for x in payouts_of(p).items] == [("done", 59600)]


def test_ma504_ready_is_in_the_pages_currency_whatever_a_payout_is_kept_in() -> None:
    held = household({"savings": SAVINGS, "fd": deposit("Deposit, Pune", 1000, "2027-06-01", 1100, homes.BOTH)})
    assert ready(held, currency="INR") == [("fd", 5509000 + 121198)]
    assert ready(held, currency="USD") == [("fd", 66500 + 1463)]
    assert ready(held, "mashu") == [("fd", 550)]  # the savings are Akash's


# ---------- what is paid each month (MA-504) ----------


def test_ma504_what_is_paid_each_month_falls_as_each_loan_ends() -> None:
    assert steps(page(BOARD)) == [
        (0, 2236, None, False),
        (5, 2161, "75 less than today", False),
        (26, 1814, "422 less than today", False),
        (43, 1456, "780 less than today", False),
        (226, 0, "2236 less than today", False),  # the family loan, with no payment on record, is still owed
    ]
    assert [(x.id, x.pays and round(x.pays * 2236)) for x in page(BOARD).loans] == [
        ("mortgage_1", 1456),
        ("home_loan", 358),
        ("car_loan", 347),
        ("phone", 75),
        ("family_loan", None),
    ]


@everywhere
def test_ma504_each_step_is_a_month_of_the_page_and_a_change(named: str, view: str, currency: Currency) -> None:
    p = page(HOUSEHOLDS[named], view, currency)
    assert (p.outgoing is None) == (p.debt == "none")
    if p.outgoing is None:
        return
    first, *rest = p.outgoing.steps
    assert (first.at_month, first.says) == (0, ())
    assert all(0 < s.at_month < len(p.months) for s in rest)
    for before, after in pairwise(p.outgoing.steps):
        assert before.at_month < after.at_month
        assert (before.fig, before.none) != (after.fig, after.none)
    for s in rest:
        by = s.says[0].fig if s.says else None
        assert (by.amount if by else 0) == abs(s.fig.amount - first.fig.amount)
    paying = [x.pays for x in p.loans if x.pays is not None]
    assert not paying or abs(sum(paying) - 1) < Decimal("1E-20")


@everywhere
def test_ma504_r1_f101_a_month_has_nothing_to_pay_only_once_nothing_is_owed(
    named: str, view: str, currency: Currency
) -> None:
    p = page(HOUSEHOLDS[named], view, currency)
    for s in p.outgoing.steps if p.outgoing else ():
        still = [x.id for x in p.loans if x.at_month is None or x.at_month > s.at_month]
        assert s.none == (not still), f"from {p.months[s.at_month].label}, {still} are still owed"
        if s.none:
            assert (s.fig.amount, p.months[s.at_month].owed.amount) == (0, 0)


def test_ma504_r1_f101_a_loan_with_no_payment_on_record_is_still_owed_today_and_when_the_others_end() -> None:
    bare = loan("Loan from a cousin", 7400)
    assert steps(owing(bare=bare)) == [(0, 0, None, False)]
    beside = owing(bare=bare, phone=homes.OWED["phone"])
    assert steps(beside) == [(0, 75, None, False), (5, 0, "75 less than today", False)]
    assert beside.months[5].owed.amount == 7400


def changing(name: str, pays: int, start: str, to: str, ends: str | None = None) -> Item:
    return loan(name, 9000, rate="0", pays=pays, ends=ends, payment_change_from=start, payment_change_amount=money(to))


def test_ma504_a_payment_that_rises_is_a_step_up_and_says_so() -> None:
    """£9,000 at £100 a month, then £200 from March: £100, £100, then £200 until it is gone."""
    p = owing(car=changing("Car loan", 100, "2027-03", "200"))
    last = p.loans[0].at_month
    assert steps(p) == [
        (0, 100, None, False),
        (3, 200, "100 more than today", False),
        (last, 0, "100 less than today", True),
    ]


def test_ma504_a_payment_that_is_todays_again_has_nothing_to_say() -> None:
    """The phone ends as the car's payment rises by as much, a month later: back to today's, and no step says 0."""
    p = owing(car=changing("Car loan", 100, "2027-06", "175"), phone=homes.OWED["phone"])
    assert steps(p)[:3] == [(0, 175, None, False), (5, 100, "75 less than today", False), (6, 175, None, False)]
    level = owing(car=changing("Car loan", 100, "2027-05", "175"), phone=homes.OWED["phone"])
    assert [s[0] for s in steps(level)] == [0, level.loans[0].at_month]  # in one month they are no change at all


def test_ma504_a_change_of_payment_gone_by_or_after_the_last_month_is_no_step() -> None:
    gone = owing(car=changing("Car loan", 100, "2026-03", "200"))
    assert steps(gone)[0] == (0, 200, None, False)
    assert len(steps(gone)) == 2
    never = owing(slow=changing("Slow loan", 1, "3026-01", "2"))
    assert steps(never) == [(0, 1, None, False)]


def test_ma504_a_planned_payoff_bigger_than_the_payments_is_no_months_payment() -> None:
    """£100 a month on £9,000, and the rest of it at once in June: what is paid each month is £100 until then."""
    p = owing(car=loan("Car loan", 9000, rate="6", pays=100, planned_payoff="2027-06"))
    assert steps(p) == [(0, 100, None, False), (6, 0, "100 less than today", True)]
    held = owing(bridge=loan("Bridging loan", 9000, rate="6", planned_payoff="2027-06"))
    # Owed until June with no payment on record, and then gone: two steps of nothing, and only one of them is the end.
    assert steps(held) == [(0, 0, None, False), (6, 0, None, True)]
    assert held.loans[0].pays is None
    interest = outgoing_of(held).interest
    assert interest is not None
    assert interest.amount == 270  # January to June, £45 each


def test_ma504_a_loan_with_no_end_is_paid_for_ever() -> None:
    """The phone ends; the loan whose payment never clears it is still paid at the last month, so nothing says none."""
    p = owing(slow=loan("Slow loan", 20000, rate="0", pays=10), phone=homes.OWED["phone"])
    assert steps(p) == [(0, 85, None, False), (5, 10, "75 less than today", False)]
    assert outgoing_of(p).interest is None  # neither costs any, as far as anyone knows
    stays = page(HOUSEHOLDS["nothing-ends"])
    assert steps(stays) == [(0, 0, None, False)]


def test_ma504_what_another_member_pays_off_is_no_step_of_theirs() -> None:
    p = page(BOARD, "mashu")
    assert steps(p) == [
        (0, 803, None, False),
        (5, 728, "75 less than today", False),
        (226, 0, "803 less than today", True),
    ]


@everywhere
def test_ma504_a_loans_part_in_words_and_whose_it_is(named: str, view: str, currency: Currency) -> None:
    loans = page(HOUSEHOLDS[named], view, currency).loans
    said = [percent(x.part_pct) for x in loans]
    assert not loans or sum(said) == 100
    for x, pct in zip(loans, said, strict=True):
        assert x.part is not None
        assert abs(x.part * 100 - pct) <= 1


def test_ma504_a_loan_says_whose_it_is() -> None:
    assert [(x.id, x.whose, x.part_pct) for x in page(BOARD).loans] == [
        ("mortgage_1", "Akash and Mashu", "70%"),
        ("home_loan", "Akash", "4%"),
        ("car_loan", "Akash", "3%"),
        ("phone", "Mashu", "under 1%"),
        ("family_loan", "Akash", "23%"),
    ]
