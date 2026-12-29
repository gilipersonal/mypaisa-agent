"""MA-447: the Debts page composed from household-v5 as the seed writes it (`buildDebts`): the loans largest first with
what each repays and when it ends, the card, what is coming up, the hero with each month, the interest left and the day
it is all paid, how what is owed runs off, By member's splits that add up, a member's view with the joint mortgage at
their share, and a viewer, who is shown Debts like anyone (Arun, 20 Dec 2026). The parity gate
(`tests/golden/test_debts_parity.py`) compares every view and currency with the stub's whole document; these name the
board's figures and words. Every person and figure in household-v5 is made up."""

import re
from collections.abc import Mapping, Sequence
from datetime import UTC, datetime
from decimal import Decimal

import pytest

from mypaisa_agent.domain.assets import AssetFigures, ChartPart, PartList, PartsChart, PartSwitch, RecordTo, ViewTo
from mypaisa_agent.domain.debts import DebtsPage, RunoffChart
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, Holding, Reader
from mypaisa_agent.domain.kinds import DraftValue
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.money import Currency, Money
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.records import Owner
from mypaisa_agent.wealth.debts import (
    Debt,
    compose_debts,
    debt_of,
    debts_in,
    loan_of,
    months_ahead,
    never_over,
    parts,
    pay_words,
    their_words,
)
from mypaisa_agent.wealth.deposits import add_months
from mypaisa_agent.wealth.fx import convert
from mypaisa_agent.wealth.loans import left_after
from mypaisa_agent.wealth.rounding import sum_of
from tests import home_page as homes
from tests.accounts import money
from tests.home_page import Item, household, loan, with_terms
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
    assert loans.rest.label == "The other 6 loans"
    assert [r.rest_if.label if r.rest_if else None for r in loans.rows] == [None] * 3 + ["The other 5 loans"] * 6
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
    assert cards.rows[0].note == "Akash · paid in full · Tue 1 Dec statement not in yet"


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
    # MA-446: a viewer has no member's tab, so no member's part offers to open their view; nothing else differs.
    assert page.summary.chart is not None
    assert admin.summary.chart is not None
    members = switch_of(page.summary.chart, "member").parts
    assert all((p.to, p.open) == (None, None) for p in members)
    assert members == tuple(
        p.model_copy(update={"to": None, "open": None}) for p in switch_of(admin.summary.chart, "member").parts
    )
    same = page.summary.model_copy(update={"chart": admin.summary.chart})
    assert page.model_copy(update={"admin": True, "summary": same}) == admin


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


# ---------- MA-446: the chart at the top, a bar you tap, and the run-off read at any month (option A) ----------

FIGURE = re.compile(r"[0-9£₹$€]")
CURRENCIES: tuple[Currency, ...] = ("GBP", "INR", "USD", "EUR")
OWING_VIEWS = (HOUSEHOLD_VIEW, "akash", "mashu")


def chart_of(v5: AssetFigures, view: str = HOUSEHOLD_VIEW, currency: Currency = "GBP") -> PartsChart:
    chart = compose_debts(v5, reader_for("akash", v5), view, currency).summary.chart
    assert chart is not None
    return chart


def switch_of(chart: PartsChart, switch_id: str) -> PartSwitch:
    (found,) = [s for s in chart.switches if s.id == switch_id]
    return found


def part_of(s: PartSwitch, part_id: str) -> ChartPart:
    (found,) = [p for p in s.parts if p.id == part_id]
    return found


def said(x: PartList) -> list[tuple[str, int | None]]:
    return [(n.label, None if n.fig is None else int(n.fig.amount)) for n in x.lines]


def changed(  # noqa: PLR0913 - each change a test makes to one debt
    a: AssetFigures,
    record_id: str,
    *,
    balance: Decimal | None = None,
    owners: tuple[Owner, ...] | None = None,
    attrs: Mapping[str, object] | None = None,
    drop: Sequence[str] = (),
) -> AssetFigures:
    """household-v5 with one debt changed: its balance, its owners, or its attributes."""
    holdings: list[Holding] = []
    for h in a.figures.holdings:
        if h.record.record_id == record_id:
            state = h.state
            if balance is not None:
                state = state.model_copy(update={"value": Money(amount=balance, currency=h.record.ccy)})
            kept = {k: v for k, v in state.attrs.items() if k not in drop}
            state = state.model_copy(update={"attrs": {**kept, **(attrs or {})}})
            record = h.record if owners is None else h.record.model_copy(update={"owners": owners})
            h = h.model_copy(update={"record": record, "state": state})  # noqa: PLW2901 - the changed one in its place
        holdings.append(h)
    return a.model_copy(update={"figures": a.figures.model_copy(update={"holdings": tuple(holdings)})})


@pytest.mark.parametrize("currency", CURRENCIES)
@pytest.mark.parametrize("view", OWING_VIEWS)
def test_ma446_every_switch_adds_up_to_what_is_owed_in_both_currencies_and_its_shares_to_one(
    v5: AssetFigures, view: str, currency: Currency
) -> None:
    """Each switch's parts add up to the hero's total, and their `alt` to the hero's figure beside it, by largest
    remainder; their shares add up to 1; a joint loan's owners and a member's debts add up to their part."""
    page = compose_debts(v5, reader_for("akash", v5), view, currency)
    hero = page.summary.hero
    assert hero.alt is not None
    assert hero.alt.currency == ("GBP" if currency == "INR" else "INR")
    assert page.summary.chart is not None
    for s in page.summary.chart.switches:
        assert sum_of([p.fig.amount for p in s.parts]) == hero.total.amount, (view, currency, s.id)
        assert sum_of([p.alt.amount for p in s.parts if p.alt is not None]) == hero.alt.amount, (view, currency, s.id)
        assert abs(sum_of([p.share for p in s.parts]) - 1) < Decimal("1e-50"), (view, currency, s.id)
        for p in s.parts:
            for x in p.lists:
                if x.title.startswith("Each") or x.title == "Their debts":
                    assert sum(n for _, n in said(x) if n is not None) == p.fig.amount, (view, currency, p.id)


@pytest.mark.parametrize("currency", CURRENCIES)
def test_ma446_the_member_switch_is_only_in_the_households_view(v5: AssetFigures, currency: Currency) -> None:
    assert [s.id for s in chart_of(v5, HOUSEHOLD_VIEW, currency).switches] == ["loan", "member"]
    for view in ("akash", "mashu"):
        chart = chart_of(v5, view, currency)
        assert [s.id for s in chart.switches] == ["loan"]
        assert all(not x.title.startswith("Each") for p in chart.switches[0].parts for x in p.lists)


@pytest.mark.parametrize("currency", CURRENCIES)
@pytest.mark.parametrize("view", OWING_VIEWS)
def test_ma446_with_amounts_hidden_a_switch_carries_no_figure(v5: AssetFigures, view: str, currency: Currency) -> None:
    for s in chart_of(v5, view, currency).switches:
        assert not FIGURE.search(s.hidden), s.hidden
        assert FIGURE.search(s.line), s.line


def test_ma446_the_loan_switch_has_the_boards_words_and_figures(v5: AssetFigures) -> None:
    """The board's Browser · Debts charts · Option A · Light, on household-v5: each loan largest first, coloured by its
    kind, and the mortgage's panel."""
    page = compose_debts(v5, reader_for("akash", v5), HOUSEHOLD_VIEW, "GBP")
    assert page.summary.hero.alt == Fig(amount=Decimal(35180790), currency="INR")
    chart = chart_of(v5)
    assert (chart.title, chart.of) == ("What we owe, part by part", "of what we owe")
    assert chart.foot == (
        "Colour is the kind of loan (mortgage, home loans, car loans, personal loans, buy now pay later); each loan is "
        "its own part, named in the list."
    )
    loans = switch_of(chart, "loan")
    assert (loans.label, loans.line, loans.hidden) == ("Loan", "£319,303, by loan.", "What we owe, by loan.")
    assert [(p.label, p.sub, int(p.fig.amount), p.share_text, p.tone) for p in loans.parts] == [
        ("Mortgage · Nationwide", "£1,456 a month · ends Oct 2045", 223080, "69.9%", "c2"),
        ("Home loan · SBI (Tattvam)", "planned payoff Jan 2030", 23489, "7.4%", "c5"),
        (
            "Home loan · SBI (Merlin Ivy, pre-EMI)",
            "pre-EMI ₹16,473 a month · planned payoff Jan 2030",
            20984,
            "6.6%",
            "c5",
        ),
        ("Car finance", "£357 a month from Dec", 15107, "4.7%", "c4"),
        ("Home loan · HDFC", "₹39,390 a month · ends Jul 2030", 13474, "4.2%", "c5"),
        ("Car loan · Close Brothers", "£347 a month · ends Feb 2029", 8644, "2.7%", "c4"),
        ("Personal loan · HSBC", "planned payoff Sep 2027", 7381, "2.3%", "c3"),
        ("Personal loan · Monzo", "planned payoff Sep 2027", 6769, "2.1%", "c3"),
        ("Monzo Flex", "£125 a month · ends May 2027", 375, "0.1%", "c1"),
    ]
    mortgage = part_of(loans, "mortgage")
    assert (mortgage.head, mortgage.alt, mortgage.to, mortgage.open) == (
        "UK · mortgage",
        Fig(amount=Decimal(24578927), currency="INR"),
        RecordTo(record="mortgage"),
        "Open the loan",
    )
    assert [(x.title, x.kind, said(x)) for x in mortgage.lists] == [
        ("Whose", "fact", [("Joint, half each", None)]),
        ("Payment", "fact", [("£1,456 a month · ends Oct 2045", None)]),
        ("Each half", "fact", [("Akash", 111540), ("Mashu", 111540)]),
    ]
    assert part_of(loans, "bnpl_1").head == "UK · buy now, pay later"
    assert part_of(loans, "hdfc").head == "India · home loans"
    assert [(x.title, said(x)) for x in part_of(loans, "personal_loan_1").lists] == [
        ("Whose", [("Mashu", None)]),
        ("Payment", [("planned payoff Sep 2027", None)]),
    ]


def test_ma446_the_member_switch_has_the_boards_words_and_figures(v5: AssetFigures) -> None:
    """The board's Browser · Debts charts, phone, amounts hidden · Option A: each member who owes, their debts at their
    share, and their view's button; "their", never a pronoun picked by a name (Arun, 20 Dec 2026)."""
    members = switch_of(chart_of(v5), "member")
    assert (members.label, members.line, members.hidden) == (
        "Member",
        "£319,303, by member.",
        "What we owe, by member.",
    )
    assert [(p.label, int(p.fig.amount), p.share_text, p.tone, p.sub) for p in members.parts] == [
        ("Akash", 200007, "62.6%", "c1", "their half of the mortgage and six loans of their own"),
        ("Mashu", 119296, "37.4%", "c2", "their half of the mortgage, HSBC and Monzo Flex"),
    ]
    mashu = part_of(members, "mashu")
    assert (mashu.head, mashu.alt, mashu.to, mashu.open) == (
        "their half of the mortgage, HSBC and Monzo Flex",
        Fig(amount=Decimal(13144020), currency="INR"),
        ViewTo(view="mashu"),
        "See Mashu\u2019s view",
    )
    (theirs,) = mashu.lists
    assert (theirs.title, theirs.kind) == ("Their debts", "rows")
    assert [(n.label, n.note, int(n.fig.amount) if n.fig else None, n.to) for n in theirs.lines] == [
        ("Mortgage · Nationwide (half)", "£1,456 a month · ends Oct 2045", 111540, RecordTo(record="mortgage")),
        ("Personal loan · HSBC", "planned payoff Sep 2027", 7381, RecordTo(record="personal_loan_1")),
        ("Monzo Flex", "£125 a month · ends May 2027", 375, RecordTo(record="bnpl_1")),
    ]
    words = " ".join([p.sub for p in members.parts] + [p.head for s in chart_of(v5).switches for p in s.parts])
    assert not re.search(r"\b(her|his|she|he|him)\b", words)


def test_ma446_the_member_switch_is_by_members_own_figures(v5: AssetFigures) -> None:
    page = compose_debts(v5, reader_for("akash", v5), HOUSEHOLD_VIEW, "GBP")
    assert page.summary.by_member is not None
    assert page.summary.chart is not None
    owes = {r.label: r.owes for r in page.summary.by_member.rows}
    assert all(owes[p.label] == p.fig for p in switch_of(page.summary.chart, "member").parts)


def test_ma446_a_members_button_is_there_only_when_the_reader_has_their_tab(v5: AssetFigures) -> None:
    reader = reader_for("mashu", v5)
    chart = compose_debts(v5, reader, HOUSEHOLD_VIEW, "GBP").summary.chart
    assert chart is not None
    members = switch_of(chart, "member").parts
    assert [(p.id, p.to is not None) for p in members] == [(p.id, p.id in reader.tabs) for p in members]


def test_ma446_a_members_view_reads_their_share(v5: AssetFigures) -> None:
    chart = chart_of(v5, "mashu")
    assert (chart.title, chart.of) == ("What Mashu owes, part by part", "of what Mashu owes")
    loans = switch_of(chart, "loan")
    assert loans.hidden == "What Mashu owes, by loan."
    mortgage = part_of(loans, "mortgage")
    assert int(mortgage.fig.amount) == 111540
    assert said(mortgage.lists[0]) == [("Mashu\u2019s half", None)]


def test_ma446_on_a_rupee_page_the_figure_beside_is_in_pounds(v5: AssetFigures) -> None:
    page = compose_debts(v5, reader_for("akash", v5), HOUSEHOLD_VIEW, "INR")
    assert page.summary.hero.alt == gbp(319303)
    assert page.summary.chart is not None
    mortgage = part_of(switch_of(page.summary.chart, "loan"), "mortgage")
    assert (mortgage.fig, mortgage.alt) == (Fig(amount=Decimal(24578927), currency="INR"), gbp(223080))


def test_ma446_a_view_that_owes_nothing_has_no_chart(v5: AssetFigures) -> None:
    mani = compose_debts(v5, reader_for("akash", v5), "mani", "GBP")
    assert (mani.empty, mani.summary.chart) == (True, None)
    assert mani.summary.hero.alt == Fig(amount=Decimal(0), currency="INR")


def test_ma446_a_card_with_a_balance_is_a_part_with_its_statement(v5: AssetFigures) -> None:
    owed = changed(v5, "card", balance=Decimal(500))
    page = compose_debts(owed, reader_for("akash", owed), HOUSEHOLD_VIEW, "GBP")
    assert page.summary.chart is not None
    card = part_of(switch_of(page.summary.chart, "loan"), "card")
    assert (card.tone, card.head, card.open, card.to) == (
        "owed",
        "UK · cards",
        "Open the card",
        RecordTo(record="card"),
    )
    assert card.sub == "revolving · Tue 1 Dec statement not in yet"
    assert [x.title for x in card.lists] == ["Whose", "Statement"]
    assert said(card.lists[1])[0][0].startswith("minimum ")
    assert page.summary.chart.foot is not None
    assert "buy now pay later, cards)" in page.summary.chart.foot
    assert sum_of([p.fig.amount for p in switch_of(page.summary.chart, "loan").parts]) == page.summary.hero.total.amount


def test_ma446_a_joint_loan_at_unequal_shares_says_each_share(v5: AssetFigures) -> None:
    owners = (Owner(member="akash", share_pct=Decimal(60)), Owner(member="mashu", share_pct=Decimal(40)))
    uneven = changed(v5, "mortgage", owners=owners)
    chart = compose_debts(uneven, reader_for("akash", uneven), HOUSEHOLD_VIEW, "GBP").summary.chart
    assert chart is not None
    mortgage = part_of(switch_of(chart, "loan"), "mortgage")
    assert said(mortgage.lists[0])[0][0].startswith("Joint: Akash ")
    shares = mortgage.lists[2]
    assert shares.title == "Each share"
    assert said(shares) == [("Akash", 133848), ("Mashu", 89232)]


def test_ma446_a_payment_says_what_it_is_and_when_it_ends(v5: AssetFigures) -> None:
    debts = {d.id: d for d in debts_in(v5)}
    assert pay_words(TODAY, debts["card"]).startswith("revolving")
    later = {d.id: d for d in debts_in(changed(v5, "car_loan_1", attrs={"payment_change_from": "2027-03"}))}
    assert pay_words(TODAY, later["car_loan_1"]) == "£357 a month from Mar 2027"
    begun = {d.id: d for d in debts_in(changed(v5, "car_loan_1", attrs={"payment_change_from": "2026-11"}))}
    assert pay_words(TODAY, begun["car_loan_1"]) == "£357 a month"
    bare = {d.id: d for d in debts_in(changed(v5, "personal_loan_1", drop=["planned_payoff"]))}
    assert pay_words(TODAY, bare["personal_loan_1"]) == "no payment on record"
    no_card = {d.id: d for d in debts_in(changed(v5, "card", drop=["next_statement_date", "next_statement_due"]))}
    assert pay_words(TODAY, no_card["card"]) == "revolving"


def test_ma446_a_members_line_names_three_debts_then_counts_their_own(v5: AssetFigures) -> None:
    debts = {d.id: d for d in debts_in(v5)}
    assert their_words([debts["personal_loan_1"], debts["bnpl_1"]], "mashu") == "their HSBC and Monzo Flex"
    assert their_words([debts["hdfc"]], "akash") == "their HDFC"
    own = [debts[i] for i in ("mortgage", "home_loan_1", "car")]
    assert their_words(own, "akash") == "their half of the mortgage, SBI (Tattvam) and car loan"
    more = [debts[i] for i in ("mortgage", "home_loan_1", "car", "hdfc", "card")]
    assert their_words(more, "akash") == "their half of the mortgage and four debts of their own"
    one = [debts[i] for i in ("home_loan_1", "car", "hdfc", "personal_loan_2")]
    assert their_words(one, "akash") == "their four loans of their own"


# ---------- the run-off read at any month ----------


def runoff_of(v5: AssetFigures, view: str = HOUSEHOLD_VIEW, currency: Currency = "GBP") -> RunoffChart:
    return compose_debts(v5, reader_for("akash", v5), view, currency).summary.runoff


@pytest.mark.parametrize("currency", CURRENCIES)
@pytest.mark.parametrize("view", [*OWING_VIEWS, "mani"])
def test_ma446_the_runoff_has_one_reading_per_point_in_its_order(
    v5: AssetFigures, view: str, currency: Currency
) -> None:
    chart = runoff_of(v5, view, currency)
    assert len(chart.months) == len(chart.value)
    assert [m.month for m in chart.months] == [add_months("2026-12", k) for k in range(len(chart.value))]


@pytest.mark.parametrize("currency", CURRENCIES)
@pytest.mark.parametrize("view", OWING_VIEWS)
def test_ma446_each_months_loans_add_up_to_what_is_left_and_the_kinds_are_their_sums(
    v5: AssetFigures, view: str, currency: Currency
) -> None:
    chart = runoff_of(v5, view, currency)
    kinds = {d.id: d.kind for d in debts_in(v5)}
    names = {"mortgage": "Mortgage", "home_loan": "Home loans", "car_loan": "Car loans"}
    names |= {"personal_loan": "Personal loans", "bnpl": "Buy now, pay later"}
    for m in chart.months:
        assert sum_of([n.fig.amount for n in m.loans]) == m.left.amount, (view, currency, m.month)
        by_kind: dict[str, Decimal] = {}
        for n in m.loans:
            by_kind[names[kinds[n.id]]] = by_kind.get(names[kinds[n.id]], Decimal(0)) + n.fig.amount
        assert {k.label: k.fig.amount if k.fig else None for k in m.kinds} == by_kind, (view, currency, m.month)
        assert m.alt is not None
        assert m.alt.currency == ("GBP" if currency == "INR" else "INR")


@pytest.mark.parametrize("view", OWING_VIEWS)
def test_ma446_each_reading_is_where_the_line_is(v5: AssetFigures, view: str) -> None:
    """The line and its readings come from the one schedule: each month's figure is the line's height at that point,
    scaled by the first month's, to within a unit of rounding."""
    chart = runoff_of(v5, view)
    first = chart.months[0].left.amount
    for (_, y), m in zip(chart.value, chart.months, strict=True):
        assert abs(Decimal(y) * first / Decimal(chart.value[0][1]) - m.left.amount) <= 1, (view, m.month)


def test_ma446_the_runoff_reads_the_boards_month_and_names_what_ends(v5: AssetFigures) -> None:
    """The board's Browser · Debts charts, phone, the line read: Jan 2030, with the two SBI loans cleared that month."""
    by_month = {m.month: m for m in runoff_of(v5).months}
    jan = by_month["2030-01"]
    assert jan.label == "Jan 2030"
    assert [k.label for k in jan.kinds] == ["Mortgage", "Home loans", "Car loans"]
    assert {n.id for n in jan.loans} == {"mortgage", "hdfc", "car_loan_1"}
    assert jan.note == (
        "Home loan · SBI (Tattvam) and Home loan · SBI (Merlin Ivy, pre-EMI) cleared at their planned payoff"
    )
    assert by_month["2027-03"].note == "last payment of Monzo Flex"
    assert by_month["2027-09"].note == "Personal loan · HSBC and Personal loan · Monzo cleared at their planned payoff"
    assert by_month["2030-07"].note == "last payment of Car finance and the HDFC loan"
    assert by_month["2027-04"].note is None
    last = by_month["2045-10"]
    assert (last.left, last.loans, last.kinds, last.note) == (gbp(0), (), (), "last payment of the mortgage")


def test_ma446_with_nothing_owed_the_runoff_has_its_one_reading(v5: AssetFigures) -> None:
    chart = runoff_of(v5, "mani")
    assert len(chart.months) == len(chart.value) == 1
    (only,) = chart.months
    assert (only.left, only.loans, only.kinds, only.note) == (gbp(0), (), (), None)


def test_ma488_a_month_held_to_todays_total_takes_the_unit_off_a_loan_that_is_being_paid() -> None:
    """A member's part of what is owed can be the unit below their loans' own sum, 303 of 303.6, and a month ahead is
    never read over it. The unit comes off the loan that is paid down by the month after: off the other, which stays as
    it is, that loan would read 101 this month and 102 the next."""
    raws = [[Decimal("101.4"), Decimal("202.2")], [Decimal("101.4"), Decimal("151.2")], [Decimal("101.4"), Decimal(0)]]
    assert months_ahead(raws, Decimal(303), "GBP") == [[102, 201], [102, 151], [101, 0]]
    assert months_ahead(raws, Decimal(304), "GBP")[0] == [102, 202]  # not held: the parts as they were


def test_ma488_a_month_two_units_over_takes_each_off_a_loan_that_falls() -> None:
    raws = [[Decimal(100), Decimal(50), Decimal(50)], [Decimal(100), Decimal(49), Decimal(49)]]
    assert months_ahead(raws, Decimal(198), "USD") == [[100, 49, 49], [100, 49, 49]]


def test_ma488_a_months_reading_never_goes_over_what_is_owed_today() -> None:
    assert never_over(Decimal("303.6"), Decimal(303)) == 303
    assert never_over(Decimal("302.6"), Decimal(303)) == 303
    assert never_over(Decimal("302.4"), Decimal(303)) == 302


def test_ma488_what_a_card_holds_the_other_way_is_not_taken_off_a_loans_part() -> None:
    """300 owed on a loan beside a card 50 in credit: 250 is owed in all, and the loan is still the 300 it is."""
    held = household(
        {
            "loan": loan("Car loan", 300, "car_loan", rate="5", pays=20, ends="2028-06-01"),
            "phone": loan("Phone", 60, "bnpl", rate="0", pays=20, ends="2027-03"),
            "card": Item("Credit card", "credit_card", -50),
        }
    )
    h, reader = homes.figures(held)
    a = AssetFigures(figures=h, settings=v5_assets().settings, history={}, others=())
    doc = compose_debts(a, reader, HOUSEHOLD_VIEW, "GBP")
    assert doc.summary.hero.total.amount == 310
    assert doc.summary.chart is not None
    assert [(p.id, p.fig.amount) for p in doc.summary.chart.switches[0].parts] == [("loan", 300), ("phone", 60)]


# ---------- MA-480: a planned payoff is kept, and only what is still to come is taken off today's balance ----------

LATE_DEC = "2026-12-24"  # `tests/home_page.py`'s day


def debt(item: Item) -> Debt:
    """A made-up loan as the records hold it."""
    (held,) = homes.figures(household({"x": item}))[0].holdings
    return debt_of(held, ())


def home_item(pays: str | None, **terms: DraftValue) -> Item:
    """£100,000 at 5%, whose interest is £416.67 a month."""
    return with_terms(loan("Home loan", 100_000, "home_loan", rate="5", pays=pays), **terms)


def home_loan(pays: str | None, **terms: DraftValue) -> Debt:
    return debt(home_item(pays, **terms))


def car_item(made: int | None = None, owed: int = 6000, **terms: DraftValue) -> Item:
    """£100 a month at 0% on the 5th since January 2026, twelve due by late December, `made` of them on record."""
    item = with_terms(loan("Car loan", owed, "car_loan", rate="0", pays=100), first_payment="2026-01-05", payment_day=5)
    return with_terms(item, **({} if made is None else {"payments_made": made}), **terms)


def debts_page(**items: Item) -> DebtsPage:
    reader, a = household(items).read()
    return compose_debts(a, reader, HOUSEHOLD_VIEW, "GBP")


@pytest.mark.parametrize("pays", ["416.67", "417", "450"])
def test_ma480_a_planned_payoff_is_kept_whether_or_not_the_payment_is_over_the_interest(pays: str) -> None:
    """33p over the interest repays something, yet would take over a hundred years: the plan on record comes first."""
    x = loan_of(LATE_DEC, home_loan(pays, planned_payoff="2027-09"))
    assert (x.next, x.last_month, len(x.left), x.open) == ("2027-01", "2027-09", 9, False)
    assert x.left[-1].balance == 0
    assert 3740 < round(x.interest_left) <= 3750  # nine months of it, not a hundred years


def test_ma480_a_planned_payoff_before_the_payments_would_clear_a_loan_clears_what_they_leave() -> None:
    x = loan_of(LATE_DEC, debt(loan("Loan", 10_000, rate="0", pays=100, planned_payoff="2028-01")))
    assert (x.last_month, len(x.left)) == ("2028-01", 13)
    assert [p.principal for p in x.left] == [*[Decimal(100)] * 12, Decimal(8800)]


@pytest.mark.parametrize("payoff", ["2027-10", "2027-11", "2040-01"])
def test_ma480_a_payment_that_clears_a_loan_by_its_planned_payoff_is_what_ends_it(payoff: str) -> None:
    item = loan("Loan", 1000, rate="0", pays=100, planned_payoff=payoff)
    x = loan_of(LATE_DEC, debt(item))
    assert (x.last_month, len(x.left)) == ("2027-10", 10)
    assert debts_page(x=item).summary.runoff.months[-1].note == "last payment of Loan"


@pytest.mark.parametrize("pays", [None, "416.67", "417"])
@pytest.mark.parametrize("payoff", ["2026-09", "2026-12"])
def test_ma480_a_planned_payoff_whose_month_has_gone_clears_with_the_next_payment(
    payoff: str, pays: str | None
) -> None:
    """December's payment has gone by the 24th, so what is left is cleared with January's, whatever the payment is."""
    x = loan_of(LATE_DEC, home_loan(pays, planned_payoff=payoff))
    assert (x.next, x.last_month, len(x.left)) == ("2027-01", "2027-01", 1)


@pytest.mark.parametrize(
    ("payoff", "ends", "last"),
    [
        ("2027-09", "2031-06-01", "2027-09"),
        ("2031-06", "2027-09-01", "2027-09"),
        ("2027-09", "2027-09-01", "2027-09"),
        ("2027-09", "2026-06-01", "2027-09"),  # an end date that has gone clears nothing
    ],
)
def test_ma480_with_a_planned_payoff_and_an_end_date_the_first_to_come_clears_the_loan(
    payoff: str, ends: str, last: str
) -> None:
    assert loan_of(LATE_DEC, home_loan("417", planned_payoff=payoff, ends=ends)).last_month == last


def test_ma480_a_payment_that_changes_still_meets_the_planned_payoff_or_clears_the_loan_first() -> None:
    def changing(to: str) -> Debt:
        return home_loan(
            "417", planned_payoff="2027-09", payment_change_from="2027-03", payment_change_amount=money(to)
        )

    over = loan_of(LATE_DEC, changing("1000"))
    assert (over.last_month, over.left[-1].balance) == ("2027-09", 0)
    assert [round(p.interest + p.principal) for p in over.left[:-1]] == [417, 417, *[1000] * 6]
    assert loan_of(LATE_DEC, changing("60000")).last_month == "2027-04"


def test_ma480_a_payment_that_never_repays_is_held_to_its_planned_payoff_or_has_no_end() -> None:
    held = loan_of(LATE_DEC, home_loan("400", planned_payoff="2027-09"))
    assert (held.last_month, held.open) == ("2027-09", False)
    assert all(p.principal == 0 for p in held.left[:-1])
    assert loan_of(LATE_DEC, home_loan("400")).open is True


def test_ma480_debts_says_the_planned_payoff_clears_a_loan_that_also_pays_a_little_off() -> None:
    page = debts_page(x=home_item("417", planned_payoff="2027-09"))
    assert [(s.id, s.text or (s.fig and s.fig.amount)) for s in page.summary.hero.parts] == [
        ("month", 417),
        ("interest", 3750),
        ("free", "Sep 2027"),
    ]
    last = page.summary.runoff.months[-1]
    assert (last.month, last.left.amount, last.note) == ("2027-09", 0, "Home loan cleared at its planned payoff")
    assert page.groups[0].rows[0].note == "Akash · £417 a month · to be paid off Sep 2027"


def test_ma480_only_a_loan_that_pays_its_interest_alone_is_called_pre_emi() -> None:
    assert pay_words(LATE_DEC, home_loan("416.67", planned_payoff="2027-09")).startswith("pre-EMI £417 a month · ")
    assert pay_words(LATE_DEC, home_loan("417", planned_payoff="2027-09")) == ("£417 a month · planned payoff Sep 2027")


def test_ma480_a_loan_with_both_dates_is_said_to_end_on_the_one_that_clears_it() -> None:
    def words(payoff: str, ends: str) -> tuple[str, str]:
        item = home_item("900", planned_payoff=payoff, ends=ends)
        return debts_page(x=item).groups[0].rows[0].note, pay_words(LATE_DEC, debt(item))

    assert words("2027-09", "2031-06-01") == (
        "Akash · £900 a month · to be paid off Sep 2027",
        "£900 a month · planned payoff Sep 2027",
    )
    assert words("2031-06", "2027-09-01") == ("Akash · £900 a month · ends Sep 2027", "£900 a month · ends Sep 2027")


@pytest.mark.parametrize("made", [None, 0, 6, 11, 12])
def test_ma480_payments_not_yet_recorded_do_not_come_off_todays_balance(made: int | None) -> None:
    """The balance is today's, so only what is still to come is taken off it, one a month from January."""
    x = loan_of(LATE_DEC, debt(car_item(made)))
    assert (x.next, x.last_month, len(x.left)) == ("2027-01", "2031-12", 60)
    assert [left_after(x.left, m, Decimal(6000)) for m in ("2026-12", "2027-01", "2027-02")] == [6000, 5900, 5800]


def test_ma480_debts_runs_off_a_loan_whose_recording_lags_from_todays_balance() -> None:
    page = debts_page(x=car_item(6))
    assert [m.left.amount for m in page.summary.runoff.months[:3]] == [6000, 5900, 5800]
    assert (len(page.summary.runoff.months), page.summary.hero.parts[2].text) == (61, "Dec 2031")
    assert [r.title for r in page.coming_up] == ["Tue 5 Jan · Car loan"]


@pytest.mark.parametrize(
    ("today", "due"), [("2026-12-04", "2026-12"), ("2026-12-05", "2026-12"), ("2026-12-06", "2027-01")]
)
@pytest.mark.parametrize("made", [6, 11])
def test_ma480_this_months_payment_is_still_to_come_until_its_day_has_gone(made: int, today: str, due: str) -> None:
    x = loan_of(today, debt(car_item(made)))
    assert (x.next, x.left[0].month, len(x.left)) == (due, due, 60)


@pytest.mark.parametrize(
    ("made", "asked"),
    [
        (12, "January"),  # up to date: the next one, once its day comes
        (11, "December"),  # December's day has gone and it is not on record
        (6, "December"),  # and with six not on record, the last of them
        (None, "January"),  # a loan that keeps no count of its payments has none missing
    ],
)
def test_ma480_a_payment_whose_day_has_gone_is_asked_about_until_it_is_recorded(made: int | None, asked: str) -> None:
    (row,) = debts_page(x=car_item(made)).coming_up
    assert row.title == "Tue 5 Jan \u00b7 Car loan"
    assert row.note == f"MyPaisa asks Akash: was {asked}\u2019s EMI paid?"


@pytest.mark.parametrize(("today", "made", "due"), [("2026-12-05", 12, "2027-01"), (LATE_DEC, 14, "2027-03")])
def test_ma480_payments_recorded_ahead_of_the_calendar_are_not_taken_again(today: str, made: int, due: str) -> None:
    assert loan_of(today, debt(car_item(made))).next == due


def test_ma480_a_loan_with_no_payment_day_is_paid_on_its_first_payments() -> None:
    """Eleven paid on the 28th and December's still to come on the 24th: never taken for a payment on the 1st."""
    item = with_terms(
        loan("Car loan", 6000, "car_loan", rate="0", pays=100), first_payment="2026-01-28", payments_made=11
    )
    assert loan_of(LATE_DEC, debt(item)).next == "2026-12"
    assert [r.title for r in debts_page(x=item).coming_up] == ["Mon 28 Dec · Car loan"]


def test_ma480_a_loan_whose_first_payment_is_still_to_come_starts_then() -> None:
    x = loan_of(LATE_DEC, debt(car_item(first_payment="2027-06-05")))
    assert (x.next, x.last_month, len(x.left)) == ("2027-06", "2032-05", 60)


def test_ma480_a_lagging_loan_pays_what_it_pays_now_not_what_it_paid_then() -> None:
    changed_since = car_item(6, payment_change_from="2026-09", payment_change_amount=money("200"))
    x = loan_of(LATE_DEC, debt(changed_since))
    assert (x.left[0].principal, len(x.left), x.last_month) == (200, 30, "2029-06")


def test_ma480_a_loan_with_nothing_left_has_no_payment_to_come_and_its_dates_stay_put() -> None:
    """Sixty payments of a loan cleared in 2022: a year on, its last month has not moved with the calendar."""
    cleared = debt(car_item(60, owed=0, first_payment="2018-01-05", principal=money("6000"), planned_payoff="2030-01"))
    for today in (LATE_DEC, "2027-12-24"):
        x = loan_of(today, cleared)
        assert (x.left, x.interest_left, x.next, x.last_month) == ((), 0, "2023-01", "2023-01")
        assert (x.plan[-1].month, x.ahead) == ("2022-12", 0)


def test_ma480_a_lagging_loan_is_set_against_its_plan_as_of_today() -> None:
    """£7,200 borrowed over 72 months: £6,000 is what the plan leaves by now, so it is neither ahead of it nor under
    it, however many of the twelve payments are on record."""
    behind, kept = (loan_of(LATE_DEC, debt(car_item(made, principal=money("7200")))) for made in (6, 12))
    assert (len(behind.as_paid), len(kept.as_paid)) == (6, 12)
    for x in (behind, kept):
        assert (x.plan[-1].month, x.ahead, x.plan_balance) == ("2031-12", 0, 6000)
    no_principal = loan_of(LATE_DEC, debt(car_item(6)))
    assert (no_principal.ahead, no_principal.plan_balance) == (0, 6000)  # no plan on record to be off


def test_ma480_a_planned_payoff_is_not_being_ahead_of_the_plan() -> None:
    """What is cleared early later on was not paid early up to now."""
    x = loan_of(LATE_DEC, debt(car_item(12, principal=money("7200"), planned_payoff="2028-01")))
    assert (x.last_month, x.plan[-1].month, x.ahead) == ("2028-01", "2031-12", 0)


@pytest.mark.parametrize("pays", ["416.67", "417"])
def test_ma480_a_plan_no_payment_would_clear_runs_to_the_planned_payoff(pays: str) -> None:
    """Six of twelve payments recorded: the plan is every month from the first to the payoff, never a hundred years."""
    begun = home_item(pays, first_payment="2026-01-01", principal=money("100000"), payments_made=6)
    x = loan_of(LATE_DEC, debt(with_terms(begun, planned_payoff="2027-09")))
    assert [p.month for p in x.plan] == [add_months("2026-01", k) for k in range(21)]
    assert (x.last_month, x.ahead) == ("2027-09", 0)
