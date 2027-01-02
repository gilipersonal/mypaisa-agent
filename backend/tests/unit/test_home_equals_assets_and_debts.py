"""MA-486 and MA-488: Home, Assets and Debts say the same totals of the same records, to the unit, in every currency and
view, and a member's own view says what their line does in every list by member.

Home (`GET /v1/home`), its Overview and What we own and owe are composed beside the Assets page and the Debts page from
one household's records, and `faults` names every figure that two of them say differently. The households are
household-v5, a made-up one whose rupees and pounds round awkwardly, and many drawn by the acceptance tests' `Maker`.

What these tests let differ, each named where it is let:

- one loan's own row in pounds, which shares the unit its total's rounding leaves with the others;
- a card in credit, which What we own and owe leaves out of its ring;
- on Home's Whose it is, a member who is overdrawn as a whole: a bar cannot draw less than nothing, so theirs is empty
  and the others' add up to the total (home-month-design §3, rule 10)."""

from collections.abc import Iterator, Sequence
from decimal import Decimal
from functools import cache
from typing import NamedTuple

import pytest

from mypaisa_agent.domain.assets import AssetFigures, AssetFilters, AssetsPage, AssetsSummary
from mypaisa_agent.domain.debts import DebtsPage, DebtsSummary
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, Holding, Reader
from mypaisa_agent.domain.home_page import Home, HomeMonths
from mypaisa_agent.domain.kinds import Side
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig, Meter, MetersPart, Overview, OwnOwe, Part, StackPart
from mypaisa_agent.domain.rates import CURRENCY_ORDER, POUND
from mypaisa_agent.wealth.assets import compose_assets
from mypaisa_agent.wealth.debts import compose_debts
from mypaisa_agent.wealth.fx import in_head
from mypaisa_agent.wealth.home import compose_overview
from mypaisa_agent.wealth.home_page import compose_home
from mypaisa_agent.wealth.money_text import format_money
from mypaisa_agent.wealth.own_owe import compose_own_owe
from mypaisa_agent.wealth.rounding import WIDE, js_round, sum_of
from mypaisa_agent.wealth.shares import weight
from mypaisa_agent.wealth.totals import member_name
from tests.home_page import BOTH, RATES, Item, household, loan
from tests.unit.test_home_page_acceptance import Maker, reader_of
from tests.unit.test_wealth_own_owe import reader_for
from tests.unit.test_wealth_returns import v5_assets

MEMBERS = ("akash", "mashu", "mani")
VIEWS = (HOUSEHOLD_VIEW, *MEMBERS)
type Faults = Iterator[str]


def rupees(amount: str) -> Decimal:
    """What an `Item` calls a worth, in pounds, for a record that holds exactly this many rupees."""
    return Decimal(amount) / RATES.per_pound["INR"]


@cache
def awkward() -> AssetFigures:
    """Rupee and pound records, made up so that nothing rounds kindly: joint rupees that halve to .50, paise, pence just
    under and just over a half, and a loan of each kind that is paid, held and never ends."""
    held = household(
        {
            "savings": Item("Savings", "savings_account", "684.49"),
            "current": Item("Joint current account", "cash", "1000.51", BOTH),
            "cottage": Item("Cottage, Whitby", "property", "90210.45", "akash:33.33 mashu:66.67"),
            "deposit": Item("Deposit, Pune", "fixed_deposit", rupees("123457"), BOTH, "INR"),
            "ppf": Item("PPF", "ppf", rupees("98765.43"), "mashu", "INR"),
            "plot": Item("Plot, Nashik", "property", rupees("400001"), "mani", "INR"),
            "pot": Item("Cash pot", "cash", "10.55", "mani"),
            "mortgage": loan("Mortgage", "15000.47", "mortgage", rate="4.39", pays="156.77", whose=BOTH),
            "home_loan": loan("Home loan, Pune", rupees("271829"), "home_loan", rate="8.4", pays=30, ccy="INR"),
            "family": loan("Family loan", rupees("54321"), ccy="INR", whose=BOTH),
            "card": Item("Rupee card", "credit_card", rupees("1234"), "mashu", "INR"),
        }
    )
    _, a = held.read()
    return a


class Pages(NamedTuple):
    """The five documents of one household, in one view and currency."""

    a: AssetFigures
    reader: Reader
    view: str
    ccy: Currency
    overview: Overview
    ring: OwnOwe
    home: Home
    assets: AssetsPage
    debts: DebtsPage

    @property
    def page(self) -> HomeMonths:
        assert self.home.page is not None
        return self.home.page

    @property
    def own(self) -> Decimal:
        return amount(self.assets.summary.hero.total)

    @property
    def owe(self) -> Decimal:
        return amount(self.debts.summary.hero.total)

    def debt(self, record_id: str) -> Holding:
        (found,) = [x for x in self.a.figures.holdings if x.record.record_id == record_id]
        return found


def amount(fig: Fig | None) -> Decimal:
    assert fig is not None
    return fig.amount


def read(a: AssetFigures, reader: Reader, view: str, ccy: Currency) -> Pages:
    h = a.figures
    return Pages(
        a,
        reader,
        view,
        ccy,
        compose_overview(h, reader, view, ccy),
        compose_own_owe(h, reader, view, ccy),
        compose_home(h, reader, view, ccy),
        compose_assets(a, reader, view, ccy, AssetFilters()),
        compose_debts(a, reader, view, ccy),
    )


def part[P: Part](doc: Overview, card_id: str, kind: type[P]) -> P:
    cards = [c for row in doc.rows for column in row.columns for c in column if c.id == card_id]
    (found,) = [p for c in cards for p in c.parts if isinstance(p, kind)]
    return found


def added(figs: Sequence[Fig | None]) -> Decimal:
    return sum((amount(f) for f in figs), Decimal(0))


def said(what: str, home: object, there: object) -> Faults:
    if home != there:
        yield f"{what}: Home says {home}, and it is {there}"


def totals_faults(p: Pages) -> Faults:
    """Own, owed and net worth on each of Home's three documents, against Assets' and Debts' heads."""
    run_off = next(c for row in p.overview.rows for column in row.columns for c in column if c.id == "runoff")
    stack = [i.fig for i in part(p.overview, "liquidity", StackPart).items]
    today = p.page.months[0]
    yield from said("the Overview's own", added(stack), p.own)
    yield from said("the Overview's owed", amount(run_off.aside_fig), p.owe)
    yield from said("the Overview's net worth", amount(p.overview.hero.net), p.own - p.owe)
    yield from said("the ring's own", p.ring.own.amount, p.own)
    yield from said("the ring's owed", p.ring.owe.amount, p.owe)
    yield from said("Home's own", next(f.fig.amount for f in p.page.total.figs if f.currency == p.ccy), p.own)
    yield from said("Home's owed", today.owed.amount, p.owe)
    yield from said("Home's net worth", today.net.amount, p.own - p.owe)


def beside_faults(p: Pages) -> Faults:
    """The total in each currency beside the page's is what Assets says in that currency; ready to spend, the fixed
    terms and what is locked are Assets' own."""
    for f in p.page.total.figs:
        there = compose_assets(p.a, p.reader, p.view, f.currency, AssetFilters()).summary.hero.total
        yield from said(f"the total beside it in {f.currency}", f.fig, there)
    stack = [i.fig for i in part(p.overview, "liquidity", StackPart).items]
    yield from said("liquid, fixed and locked", stack, [x.fig for x in p.assets.summary.hero.parts])
    yield from said("ready to spend", p.page.total.stats[0].fig, stack[0])


def paid_faults(p: Pages) -> Faults:
    """MA-504: what is paid each month and the interest left are the ones at the head of Debts. Nothing owed has none,
    and interest nobody knows of is left out where Debts writes 0."""
    month, interest, _ = p.debts.summary.hero.parts
    if p.page.outgoing is None:
        yield from said("nothing owed, and each month", (Decimal(0), p.page.debt), (amount(month.fig), "none"))
        return
    yield from said("each month", p.page.outgoing.steps[0].fig, month.fig)
    there = interest.fig if p.page.outgoing.interest is not None else amount(interest.fig)
    yield from said("the interest left", p.page.outgoing.interest or Decimal(0), there)


def splits_faults(p: Pages) -> Faults:
    """Every split adds up to the total beside it, and what is owned is split as Assets splits it."""
    summary, whole = p.assets.summary, p.page.picks[0]
    assert summary.by_kind is not None
    yield from said("the ring's kinds", [k.fig for k in p.ring.kinds], [k.fig for k in summary.by_kind])
    yield from said("Home's kinds", [k.fig for k in whole.own.kinds], [k.fig for k in summary.by_kind])
    yield from said("the kinds together", added([k.fig for k in whole.own.kinds]), p.own)
    assert summary.whose is not None
    there = [x.fig for x in summary.whose.members if x.fig.amount]
    yield from said("Home's members", [m.fig for m in whole.whose.members if m.fig.amount], there)
    there = [x.fig for x in summary.whose.places if x.fig.amount]
    yield from said("Home's countries", [c.fig for c in whole.whose.countries if c.fig.amount], there)
    countries = part(p.overview, "by-country", MetersPart).items
    yield from said("the countries together", added([c.fig for c in countries]), p.own - p.owe)
    if p.ccy != POUND:  # in pounds a loan held in rupees shows its rupees, so there is nothing to add up
        yield from said("the ring's loans together", added([x.fig for x in p.ring.loans]), p.ring.owe.amount)
    yield from said("Home's loans together", added([x.left[0].fig for x in p.page.loans]), p.page.months[0].owed.amount)


def members_faults(p: Pages) -> Faults:
    """By member is each one's part of Assets' total less their part of Debts', and adds up to net worth."""
    meters: Sequence[Meter] = part(p.overview, "by-member", MetersPart).items
    yield from said("the members together", added([m.fig for m in meters]), p.own - p.owe)
    whose, owed = p.assets.summary.whose, p.debts.summary.by_member
    assert whose is not None
    assert owed is not None
    owes = {r.label: r.owes.amount for r in owed.rows}
    there = [x.fig.amount - owes[x.label] for x in whose.members]
    yield from said("By member", [m.fig.amount for m in meters], there)


def records_faults(p: Pages) -> Faults:
    """A record kept in the page's currency reads its own balance wherever a row shows one record."""
    rows = [(x.id, x.left[0].fig.amount) for x in p.page.loans]
    rows += [(x.id, x.fig.amount) for x in p.ring.loans]
    rows += [(x.id, x.fig.amount) for x in p.page.picks[0].largest.rows]
    for record_id, shown in rows:
        x = p.debt(record_id)
        balance = WIDE.multiply(x.state.value.amount, weight(x.record.owners, p.view))
        if x.record.ccy == p.ccy != POUND:
            yield from said(f"{record_id}, kept in {p.ccy}", shown, js_round(balance))
        elif x.spec.side is Side.ASSET:
            yield from said(record_id, shown, js_round(in_head(balance, x.record.ccy, p.ccy, p.a.figures.rates)))


def page_faults(p: Pages) -> Faults:
    """What a page adds up to is its own head: Debts' groups and its chart, Assets' groups and its chart, and what is
    owed at every month."""
    assets, debts = p.assets.summary, p.debts.summary
    yield from said("Debts' groups", added([g.total for g in p.debts.groups]), p.owe)
    yield from said("Assets' groups", added([g.total for g in p.assets.groups]), p.own)
    if debts.chart is not None and not in_credit(p.a, p.view):
        for switch in debts.chart.switches:
            yield from said(f"Debts' chart by {switch.id}", added([x.fig for x in switch.parts]), p.owe)
            yield from said(f"Debts' chart by {switch.id}, beside", added([x.alt for x in switch.parts]), beside(debts))
    if assets.chart is not None:
        kinds = assets.chart.switches[0].parts
        yield from said("Assets' chart by kind", [x.fig for x in kinds], [k.fig for k in assets.by_kind or ()])
        yield from said("Assets' chart by kind, beside", added([x.alt for x in kinds]), beside(assets))
    owned = [x for x in p.a.figures.holdings if x.spec.side is Side.ASSET and weight(x.record.owners, p.view) > 0]
    all_india = {(x.record.country, x.record.ccy) for x in owned} == {("IN", "INR")}
    if assets.whose is not None and p.ccy != "INR" and all_india and beside(assets) > 0:
        # that line's own rupees are the rupees beside the page's total
        rupees = format_money(beside(assets), "INR", whole=True)
        if not (assets.whose.places[1].note or "").endswith(f" {rupees}"):
            yield f"India's line says {assets.whose.places[1].note!r}, and the page's head {rupees}"
    on_loans = added([g.total for g in p.debts.groups if g.id == "loans"])
    for m in debts.runoff.months:
        if m.left.amount > on_loans:
            yield f"Debts reads {m.left.amount} in {m.month}, over the {on_loans} its loans come to today"
        yield from said(f"Debts' loans in {m.month}", added([x.fig for x in m.loans]), m.left.amount)


def beside(summary: AssetsSummary | DebtsSummary) -> Decimal:
    return amount(summary.hero.alt)


def in_credit(a: AssetFigures, view: str) -> bool:
    return any(
        x.spec.side is Side.DEBT and x.state.value.amount < 0 and weight(x.record.owners, view) > 0
        for x in a.figures.holdings
    )


def risen(p: Pages) -> Faults:
    """A debt still at today's balance next month, and what is owed in all, each read no higher then than today."""
    if p.page.debt != "falls":
        return
    now, then = p.page.months[0].owed.amount, p.page.months[1].owed.amount
    if then > now:
        yield f"what is owed rises from {now} to {then}"
    for x in p.page.loans:
        if len(x.left) > 1 and x.left[1].share == 1 and x.left[1].fig.amount > x.left[0].fig.amount:
            yield f"{x.id} stays as it is, and rises from {x.left[0].fig.amount} to {x.left[1].fig.amount}"


def faults(p: Pages) -> list[str]:
    found = [*totals_faults(p), *beside_faults(p), *splits_faults(p), *records_faults(p), *page_faults(p), *risen(p)]
    found += paid_faults(p)
    if p.view == HOUSEHOLD_VIEW:
        found += members_faults(p)
    return found


# ---------- household-v5 ----------


@pytest.mark.parametrize("currency", CURRENCY_ORDER)
@pytest.mark.parametrize("view", VIEWS)
def test_ma486_the_three_pages_say_one_total_of_household_v5(view: str, currency: Currency) -> None:
    a = v5_assets()
    assert faults(read(a, reader_for(a.figures, "akash"), view, currency)) == []


def line_faults(whole: Pages, alone: Pages) -> Faults:
    """A member's own view against their line in every list by member of the household's, to the unit."""
    member = next(m for m in whole.a.figures.members if m.member_id == alone.view)
    name, net = member_name(member), amount(alone.overview.hero.net)

    def line(what: str, there: Sequence[tuple[str, Fig | None]], mine: Decimal) -> Faults:
        for label, fig in there:
            if label in {name, alone.view, f"member:{alone.view}"} and amount(fig) != mine:
                yield f"{name}'s line of {what} is {amount(fig)}, and their own view says {mine}"

    assets, debts = whole.assets.summary, whole.debts.summary
    assert assets.whose is not None
    yield from line("Whose and where", [(x.label, x.fig) for x in assets.whose.members], alone.own)
    if assets.chart is not None and len(assets.chart.switches) > 1:
        owners = assets.chart.switches[1].parts
        yield from line("By owner", [(x.id, x.fig) for x in owners], alone.own)
        yield from line("By owner, beside", [(x.id, x.alt) for x in owners], beside(alone.assets.summary))
    meters = part(whole.overview, "by-member", MetersPart).items
    yield from line("By member", [(x.label, x.fig) for x in meters], net)
    if whole.page.picks and all(own_part(whole, m.member_id) >= 0 for m in whole.a.figures.members):
        yield from line("Home's Whose it is", [(x.id, x.fig) for x in whole.page.picks[0].whose.members], alone.own)
    if debts.by_member is not None:
        rows, (month, interest, _) = debts.by_member.rows, alone.debts.summary.hero.parts
        yield from line("what is owed", [(x.label, x.owes) for x in rows], alone.owe)
        yield from line("each month", [(x.label, x.month) for x in rows], amount(month.fig))
        yield from line("interest left", [(x.label, x.interest) for x in rows], amount(interest.fig))
    if debts.chart is not None and len(debts.chart.switches) > 1:
        owing = debts.chart.switches[1].parts
        yield from line("Debts' chart", [(x.id, x.fig) for x in owing], alone.owe)
        yield from line("Debts' chart, beside", [(x.id, x.alt) for x in owing], beside(alone.debts.summary))


def own_part(p: Pages, member_id: str) -> Decimal:
    """What a member owns of the household's records, unrounded, in the page's currency."""
    return part_owned(p.a, member_id, p.ccy, Side.ASSET)


def part_owned(a: AssetFigures, member_id: str, ccy: Currency, side: Side) -> Decimal:
    return sum_of(
        [
            in_head(
                WIDE.multiply(x.state.value.amount, weight(x.record.owners, member_id)),
                x.record.ccy,
                ccy,
                a.figures.rates,
            )
            for x in a.figures.holdings
            if x.spec.side is side
        ]
    )


def theirs_faults(alone: Pages) -> Faults:
    """A member's figures are their own records': nothing for one who has none, and never further from the records' own
    sum than a total rounded in pounds and then converted can be."""
    loose = 2 + alone.a.figures.rates.per_pound[alone.ccy] / (110 if alone.ccy == "INR" else 1)
    for what, side, shown in (("owns", Side.ASSET, alone.own), ("owes", Side.DEBT, alone.owe)):
        mine = part_owned(alone.a, alone.view, alone.ccy, side)
        if abs(shown - mine) > loose or (mine == 0 and shown != 0):
            yield f"{alone.view} {what} {shown}, and their records come to {mine}"


@pytest.mark.parametrize("currency", CURRENCY_ORDER)
def test_ma488_each_members_own_view_is_their_line_in_every_list(currency: Currency) -> None:
    a = v5_assets()
    reader = reader_for(a.figures, "akash")
    whole = read(a, reader, HOUSEHOLD_VIEW, currency)
    for view in MEMBERS:
        alone = read(a, reader, view, currency)
        assert [*line_faults(whole, alone), *theirs_faults(alone)] == []


@pytest.mark.parametrize("currency", CURRENCY_ORDER)
def test_ma504_the_check_sees_a_member_given_their_own_sum_and_not_their_part(currency: Currency) -> None:
    """Each month is their part of the household's payments, to the unit: the check bites on a figure one unit out."""
    a = v5_assets()
    p = read(a, reader_for(a.figures, "akash"), "mashu", currency)
    assert p.page.outgoing is not None
    first, *rest = p.page.outgoing.steps
    out = first.model_copy(update={"fig": first.fig.model_copy(update={"amount": first.fig.amount + 1})})
    outgoing = p.page.outgoing.model_copy(update={"steps": (out, *rest)})
    home = p.home.model_copy(update={"page": p.page.model_copy(update={"outgoing": outgoing})})
    assert list(paid_faults(p)) == []
    assert len(list(paid_faults(p._replace(home=home)))) == 1


# ---------- a household whose sums round awkwardly ----------


@pytest.mark.parametrize("currency", CURRENCY_ORDER)
def test_ma486_the_three_pages_say_one_total_of_awkward_records(currency: Currency) -> None:
    a = awkward()
    assert faults(read(a, reader_for(a.figures, "akash"), HOUSEHOLD_VIEW, currency)) == []


@pytest.mark.parametrize("currency", CURRENCY_ORDER)
@pytest.mark.parametrize("view", MEMBERS)
def test_ma488_and_of_each_members_part_of_them(view: str, currency: Currency) -> None:
    a = awkward()
    reader = reader_for(a.figures, "akash")
    alone = read(a, reader, view, currency)
    assert faults(alone) == []
    assert [*line_faults(read(a, reader, HOUSEHOLD_VIEW, currency), alone), *theirs_faults(alone)] == []


def test_ma486_debts_that_are_all_in_the_pages_currency_share_the_unit_that_rounding_leaves() -> None:
    """Two rupee loans of 100.50 are 201 together, as Debts says, and 101 each on their own: nothing converted is there
    to take the unit, so one of them reads a rupee less and they still add up."""
    held = household(
        {
            "savings": Item("Savings", "savings_account", "684.49"),
            "one": loan("First loan", rupees("100.5"), ccy="INR"),
            "two": loan("Second loan", rupees("100.5"), ccy="INR"),
        }
    )
    _, a = held.read()
    p = read(a, reader_for(a.figures, "akash"), HOUSEHOLD_VIEW, "INR")
    assert [f for f in faults(p) if "kept in INR" not in f] == []
    assert p.owe == 201
    assert sorted(x.left[0].fig.amount for x in p.page.loans) == [100, 101]


# ---------- households drawn at random ----------


def drawn(seed: int) -> AssetFigures:
    return AssetFigures(figures=Maker(seed).household(), settings=v5_assets().settings, history={}, others=())


def random_faults(seed: int) -> list[str]:
    """Every figure one household drawn at random says two ways, in every view and currency."""
    a = drawn(seed)
    reader, out = reader_of(a.figures), list[str]()
    for ccy in CURRENCY_ORDER:
        whole = read(a, reader, HOUSEHOLD_VIEW, ccy)
        for view in (HOUSEHOLD_VIEW, *reader.tabs):
            p = whole if view == HOUSEHOLD_VIEW else read(a, reader, view, ccy)
            found = [*totals_faults(p), *page_faults(p), *risen(p), *paid_faults(p)]
            if view != HOUSEHOLD_VIEW:
                found += [*line_faults(whole, p), *theirs_faults(p)]
            if in_credit(a, view):  # no arc in the ring, and Home's bar holds what is owed at nothing
                found = [f for f in found if not f.startswith(("the ring's owed", "Home's owed", "Home's net worth"))]
            out += [f"{view}, {ccy}: {fault}" for fault in found]
    return out


# Three drawn further down the list, each a kind of household the first forty hold none of: all but a held loan is paid
# off by next month (132), a member holds rupees alone and shares them (295), and two members' parts tie to the last of
# 60 digits (953).
SEEDS = (*range(40), 132, 295, 953)


@pytest.mark.parametrize("seed", SEEDS)
def test_ma488_own_owed_and_net_worth_are_one_figure_in_any_household(seed: int) -> None:
    assert random_faults(seed) == []
