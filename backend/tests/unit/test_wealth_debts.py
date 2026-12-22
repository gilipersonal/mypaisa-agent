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
from mypaisa_agent.domain.debts import RunoffChart
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, Holding, Reader
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.money import Currency, Money
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.records import Owner
from mypaisa_agent.wealth.debts import compose_debts, debts_in, loan_of, parts, pay_words, their_words
from mypaisa_agent.wealth.deposits import add_months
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
    assert card.sub.startswith("revolving · next statement ")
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
