"""MA-447: the Debts page composed from household-v5 as the seed writes it (`buildDebts`): the loans largest first with
what each repays and when it ends, the card, what is coming up, the hero with each month, the interest left and the day
it is all paid, how what is owed runs off, By member's splits that add up, a member's view with the joint mortgage at
their share, and a viewer, who is shown Debts like anyone (Arun, 20 Dec 2026). The parity gate
(`tests/golden/test_debts_parity.py`) compares every view and currency with the stub's whole document; these name the
board's figures and words. Every person and figure in household-v5 is made up."""

from datetime import UTC, datetime
from decimal import Decimal

import pytest

from mypaisa_agent.domain.assets import AssetFigures
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, Reader
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.wealth.debts import compose_debts, debts_in, loan_of, parts
from mypaisa_agent.wealth.fx import convert
from mypaisa_agent.wealth.rounding import sum_of
from tests.unit.test_wealth_assets import reader_for
from tests.unit.test_wealth_returns import v5_assets

TODAY = "2026-12-02"
GUEST = Member(member_id="guest", role=Role.VIEWER, joined_at=datetime(2026, 12, 2, 9, tzinfo=UTC))


@pytest.fixture(scope="module")
def v5() -> AssetFigures:
    return v5_assets()


def gbp(n: int) -> Fig:
    return Fig(amount=Decimal(n), currency="GBP")


def test_the_household_owes_nine_loans_and_a_card(v5: AssetFigures) -> None:
    page = compose_debts(v5, reader_for("akash", v5), HOUSEHOLD_VIEW, "GBP")
    assert (page.head, page.empty, page.admin, page.few, page.currency) == (
        "9 loans and a card · Wed 2 Dec",
        False,
        True,
        True,
        "GBP",
    )
    hero = page.summary.hero
    assert (hero.over, hero.aside, hero.total) == ("What we owe · Household", "10 debts", gbp(319303))
    assert hero.line == (
        "After each loan\u2019s last payment; the Barclaycard is clear. Rupees in pounds at £1 = ₹110.18."
    )
    assert [(s.id, s.fig, s.text, s.note) for s in hero.parts] == [
        ("month", gbp(2793), None, "6 loans"),
        ("interest", gbp(113169), None, "at today\u2019s rates"),
        ("free", None, "Oct 2045", "the mortgage ends"),
    ]


def test_the_loans_are_largest_first_with_what_each_repays_and_when_it_ends(v5: AssetFigures) -> None:
    loans, cards = compose_debts(v5, reader_for("akash", v5), HOUSEHOLD_VIEW, "GBP").groups
    assert (loans.label, loans.total, loans.share_text, loans.line, loans.tone) == (
        "Loans · 9",
        gbp(319303),
        "100.0%",
        "1 joint · 3 in India",
        "owed",
    )
    assert loans.rest is not None
    assert loans.rest.narrow is not None
    assert loans.rest.narrow.label == "The other 4 loans"
    assert loans.all is not None
    assert loans.all.href == "/debts/kind/loans"
    by_id = {r.id: r for r in loans.rows}
    assert [r.id for r in loans.rows][:3] == ["mortgage", "home_loan_1", "home_loan_2"]
    mortgage = by_id["mortgage"]
    assert (mortgage.lead, mortgage.note, mortgage.fig, mortgage.href) == (
        "MG",
        "Joint · £1,456 a month · ends Oct 2045",
        gbp(223080),
        "/debts/mortgage",
    )
    assert mortgage.repaid is not None
    assert mortgage.repaid.text == "16% repaid"
    assert by_id["hdfc"].note == "Akash · ₹39,390 a month · ends Jul 2030"
    assert by_id["hdfc"].alt == gbp(13474)
    assert by_id["personal_loan_1"].note == "Mashu · to be paid off Sep 2027"
    assert by_id["car_loan_1"].note == "Akash · £357 a month"  # the payment from its change, December 2026
    assert by_id["car_loan_1"].repaid is None  # no principal on record
    assert (cards.label, cards.total, cards.line) == ("Cards · 1", gbp(0), "In the UK")
    assert cards.rows[0].note == "Akash · paid in full · next statement Tue 1 Dec"


def test_coming_up_is_soonest_first_with_a_bill_after_a_payment_on_its_day(v5: AssetFigures) -> None:
    rows = compose_debts(v5, reader_for("akash", v5), HOUSEHOLD_VIEW, "GBP").coming_up
    assert [(r.id, r.title) for r in rows] == [
        ("hdfc", "Sat 5 Dec · HDFC EMI"),
        ("car", "Sun 20 Dec · Car loan"),
        ("card", "Sun 20 Dec · Barclaycard bill"),
        ("home_loan_2", "Fri 1 Jan · Home loan"),
        ("car_loan_1", "Fri 1 Jan · Car finance"),
        ("bnpl_1", "Fri 1 Jan · Monzo Flex"),
        ("mortgage", "Fri 1 Jan · Mortgage"),
    ]
    assert rows[0].note == "MyPaisa asks Akash: was December\u2019s EMI paid?"
    assert rows[0].icon == "bell"
    assert rows[-1].note == "autopay, assumed paid after a grace period"
    assert rows[2].fig is None


def test_by_member_adds_up_to_the_household_and_says_whose_loans_are_whose(v5: AssetFigures) -> None:
    page = compose_debts(v5, reader_for("akash", v5), HOUSEHOLD_VIEW, "GBP")
    assert page.summary.by_member is not None
    rows = page.summary.by_member.rows
    assert [(r.label, r.owes.amount, r.month.amount, r.interest.amount, r.total) for r in rows] == [
        ("Akash", 200007, 1940, 60835, False),
        ("Mashu", 119296, 853, 52334, False),
        ("Mani", 0, 0, 0, False),
        ("Household", 319303, 2793, 113169, True),
    ]
    members = rows[:-1]
    hero = page.summary.hero
    assert sum_of([r.owes.amount for r in members]) == hero.total.amount
    assert hero.parts[0].fig is not None
    assert sum_of([r.month.amount for r in members]) == hero.parts[0].fig.amount
    note = page.summary.by_member.note
    assert "Mashu\u2019s are their Personal loan · HSBC, their Monzo Flex and half of the mortgage" in note
    assert "Mani has none." in note
    assert "Each figure is rounded so the three members add to the household." in note
    assert note.endswith(
        "Interest left counts the mortgage at 4.39% after its fixed rate ends on Fri 30 Jun 2028, since the "
        "lender\u2019s variable rate is not known yet."
    )
    assert page.summary.joint is None


def test_the_runoff_falls_to_the_last_loan_naming_each_one_that_ends_before(v5: AssetFigures) -> None:
    chart = compose_debts(v5, reader_for("akash", v5), HOUSEHOLD_VIEW, "GBP").summary.runoff
    assert chart.kind == "runoff"
    assert chart.scale_right is True
    assert chart.aria == "What is owed from Dec 2026 to Oct 2045, falling as each loan is paid"
    assert [t.label for t in chart.xs] == ["2026", "2032", "2038", "2044"]
    assert [t.label for t in chart.ys] == ["£100k", "£200k", "£300k"]
    assert chart.legend[0].text == "What we owe, from each loan\u2019s schedule, in pounds"
    assert chart.legend[1].text.startswith("The Monzo Flex ends, Mar 2027; then Personal loan · HSBC, Sep 2027")
    assert len(chart.dots) == 8
    assert len(chart.value) == 227  # Dec 2026 to Oct 2045, a point a month
    assert chart.value[0][0] == 0
    assert chart.value[-1] == (1, 0)


def test_a_members_view_says_the_joint_mortgage_at_their_share(v5: AssetFigures) -> None:
    mine = compose_debts(v5, reader_for("akash", v5), "mashu", "GBP")
    assert mine.head == "Mashu · 3 loans · Wed 2 Dec"
    assert mine.summary.hero.line == (
        "After each loan\u2019s last payment. The joint mortgage at Mashu\u2019s half. Rupees in pounds at "
        "£1 = ₹110.18."
    )
    assert mine.groups[0].rows[0].note == "Mashu\u2019s half · £728 a month · ends Oct 2045"
    assert mine.summary.by_member is None
    assert mine.summary.joint is not None
    assert mine.summary.joint.text == (
        "The mortgage is held by Akash and Mashu, half each: £223,080 is left in all, and Mashu\u2019s half is "
        "£111,540 of it. The household\u2019s view shows it whole."
    )
    coming = {r.id: r for r in mine.coming_up}
    assert coming["mortgage"].note == "autopay, assumed paid after a grace period, at Mashu\u2019s half"
    me = compose_debts(v5, reader_for("mashu", v5), "mashu", "GBP")
    assert me.head.startswith("Me · ")
    assert me.admin is False
    assert ". The joint mortgage at your half. " in me.summary.hero.line


def test_a_view_the_reader_has_no_tab_for_is_the_households(v5: AssetFigures) -> None:
    household = compose_debts(v5, reader_for("akash", v5), HOUSEHOLD_VIEW, "GBP")
    assert compose_debts(v5, reader_for("akash", v5), "nobody", "GBP") == household
    assert compose_debts(v5, reader_for("mashu", v5), "mani", "GBP") == compose_debts(
        v5, reader_for("mashu", v5), HOUSEHOLD_VIEW, "GBP"
    )


def test_a_viewer_is_shown_the_households_debts_whole(v5: AssetFigures) -> None:
    """Arun, 20 Dec 2026: Debts are shown to everyone, viewers included. A viewer has no tab, so every view is the
    household's, with every figure; they correct nothing, so the page says they are not an admin."""
    viewer = Reader(member=GUEST, tabs=())
    page = compose_debts(v5, viewer, "akash", "GBP")
    admin = compose_debts(v5, reader_for("akash", v5), HOUSEHOLD_VIEW, "GBP")
    assert page.admin is False
    assert page.model_copy(update={"admin": True}) == admin


def test_by_member_leaves_out_a_viewer(v5: AssetFigures) -> None:
    joined = v5.model_copy(update={"figures": v5.figures.model_copy(update={"members": (*v5.figures.members, GUEST)})})
    page = compose_debts(joined, reader_for("akash", joined), HOUSEHOLD_VIEW, "GBP")
    assert page.summary.by_member is not None
    assert [r.label for r in page.summary.by_member.rows] == ["Akash", "Mashu", "Mani", "Household"]
    assert "the three members" in page.summary.by_member.note


@pytest.mark.parametrize("currency", ["USD", "EUR"])
def test_in_dollars_and_euros_the_total_is_the_pound_total_converted(v5: AssetFigures, currency: Currency) -> None:
    page = compose_debts(v5, reader_for("akash", v5), HOUSEHOLD_VIEW, currency)
    assert page.summary.hero.total.amount == convert(Decimal(319303), "GBP", currency, v5.figures.rates)
    assert page.summary.hero.line.endswith(f"Rupees in {'dollars' if currency == 'USD' else 'euros'} at £1 = ₹110.18.")


def test_in_rupees_the_pounds_are_converted_and_the_line_says_so(v5: AssetFigures) -> None:
    page = compose_debts(v5, reader_for("akash", v5), HOUSEHOLD_VIEW, "INR")
    assert page.summary.hero.line.endswith("Pounds in rupees at £1 = ₹110.18.")
    assert page.groups[0].rows[0].alt == Fig(amount=Decimal(24578927), currency="INR")


def test_with_no_debts_the_page_says_nothing_is_owed(v5: AssetFigures) -> None:
    assets_only = tuple(h for h in v5.figures.holdings if h.spec.side.value == "asset")
    empty = v5.model_copy(update={"figures": v5.figures.model_copy(update={"holdings": assets_only})})
    page = compose_debts(empty, reader_for("akash", empty), HOUSEHOLD_VIEW, "GBP")
    assert (page.empty, page.head, page.groups, page.coming_up, page.few) == (
        True,
        "No debts on record · Wed 2 Dec",
        (),
        (),
        False,
    )
    assert page.summary.hero.total == gbp(0)
    assert page.summary.hero.parts[2].text == "Today"
    assert page.summary.hero.parts[2].note == "nothing is owed"
    assert page.summary.card is None


def test_each_loan_is_worked_out_from_its_terms(v5: AssetFigures) -> None:
    """`loanOf`: the mortgage runs to its end date eight months ahead of its plan after the £5,000 overpaid; a pre-EMI
    loan and one with no payment run to their planned payoff; the card has no end."""
    loans = {d.id: loan_of(TODAY, d) for d in debts_in(v5)}
    mortgage = loans["mortgage"]
    assert (mortgage.next, mortgage.last_month, mortgage.ahead, len(mortgage.as_paid)) == ("2027-01", "2045-10", 8, 66)
    assert mortgage.plan[-1].month == "2046-06"
    assert (loans["hdfc"].next, loans["hdfc"].last_month, len(loans["hdfc"].left)) == ("2026-12", "2030-07", 44)
    assert (loans["home_loan_2"].last_month, loans["home_loan_2"].open) == ("2030-01", False)
    assert all(p.principal == 0 for p in loans["home_loan_2"].left[:-1])  # interest only, until the payoff
    assert loans["home_loan_1"].interest_left == 0
    assert (loans["bnpl_1"].last_month, len(loans["bnpl_1"].left)) == ("2027-03", 3)
    assert loans["card"].open is True


def test_a_day_the_calendar_lacks_is_written_as_the_stub_writes_it() -> None:
    """A loan paid on the 31st falls in February on a "31 Feb", read as JavaScript reads it: the weekday of 3 March."""
    assert parts("2027-02-31") == ("Wed", "31", "Feb", "2027")
    assert parts("2026-12") == ("Tue", "1", "Dec", "2026")
