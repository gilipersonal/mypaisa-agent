"""MA-486: Home, Assets and Debts say the same totals of the same records, to the unit, in every currency and view.

Home (`GET /v1/home`), its Overview and What we own and owe are composed beside the Assets page and the Debts page from
one household's records, and `faults` names every figure that two of them say differently. The households are
household-v5, a made-up one whose rupees and pounds round awkwardly, and many drawn by the acceptance tests' `Maker`.

What these tests let differ, each named where it is let:

- a document in pounds, where MA-486 moves only the totals beside the pounds. Its totals, kinds and members are checked
  on household-v5; a loan's own balance and an awkward household's member view can still be a pound out there;
- a member's debts, which Debts rounds one way as its total for the member and another in its By member list;
- a card in credit, which What we own and owe leaves out of its ring."""

from collections.abc import Iterator, Sequence
from decimal import Decimal
from functools import cache
from typing import NamedTuple

import pytest

from mypaisa_agent.domain.assets import AssetFigures, AssetFilters, AssetsPage
from mypaisa_agent.domain.debts import DebtsPage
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
from mypaisa_agent.wealth.own_owe import compose_own_owe
from mypaisa_agent.wealth.rounding import WIDE, js_round
from mypaisa_agent.wealth.shares import weight
from tests.home_page import BOTH, RATES, Item, household, loan
from tests.unit.test_home_page_acceptance import Maker, reader_of
from tests.unit.test_wealth_own_owe import reader_for
from tests.unit.test_wealth_returns import v5_assets

MEMBERS = ("akash", "mashu", "mani")
VIEWS = (HOUSEHOLD_VIEW, *MEMBERS)
OTHER_CURRENCIES: tuple[Currency, ...] = ("INR", "USD", "EUR")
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


def added(figs: Sequence[Fig]) -> Decimal:
    return sum((f.amount for f in figs), Decimal(0))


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


def faults(p: Pages) -> list[str]:
    found = [*totals_faults(p), *beside_faults(p), *splits_faults(p), *records_faults(p)]
    if p.view == HOUSEHOLD_VIEW:
        found += members_faults(p)
    return found


# ---------- household-v5 ----------


@pytest.mark.parametrize("currency", CURRENCY_ORDER)
@pytest.mark.parametrize("view", VIEWS)
def test_ma486_the_three_pages_say_one_total_of_household_v5(view: str, currency: Currency) -> None:
    a = v5_assets()
    assert faults(read(a, reader_for(a.figures, "akash"), view, currency)) == []


@pytest.mark.parametrize("currency", CURRENCY_ORDER)
def test_ma486_each_members_own_view_is_their_line_of_by_member(currency: Currency) -> None:
    """To the unit, but for the unit Debts itself has between a member's own total and their line of its By member."""
    a = v5_assets()
    reader = reader_for(a.figures, "akash")
    whole = read(a, reader, HOUSEHOLD_VIEW, currency)
    assert whole.debts.summary.by_member is not None
    owes = {r.label: r.owes.amount for r in whole.debts.summary.by_member.rows}
    meters = part(whole.overview, "by-member", MetersPart).items
    for meter, member in zip(meters, MEMBERS, strict=True):
        alone, listed = read(a, reader, member, currency), owes[meter.label]
        assert amount(alone.overview.hero.net) - meter.fig.amount == listed - alone.owe
        assert abs(listed - alone.owe) <= (1 if currency in {"USD", "EUR"} else 0)


# ---------- a household whose sums round awkwardly ----------


@pytest.mark.parametrize("currency", CURRENCY_ORDER)
def test_ma486_the_three_pages_say_one_total_of_awkward_records(currency: Currency) -> None:
    a = awkward()
    assert faults(read(a, reader_for(a.figures, "akash"), HOUSEHOLD_VIEW, currency)) == []


@pytest.mark.parametrize("currency", OTHER_CURRENCIES)
@pytest.mark.parametrize("view", MEMBERS)
def test_ma486_and_of_each_members_part_of_them(view: str, currency: Currency) -> None:
    a = awkward()
    assert faults(read(a, reader_for(a.figures, "akash"), view, currency)) == []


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


@pytest.mark.parametrize("seed", range(40))
def test_ma486_own_owed_and_net_worth_are_one_figure_in_any_household(seed: int) -> None:
    h = Maker(seed).household()
    a = AssetFigures(figures=h, settings=v5_assets().settings, history={}, others=())
    credit = any(x.spec.side is Side.DEBT and x.state.value.amount < 0 for x in h.holdings)
    found: list[str] = []
    for view in (HOUSEHOLD_VIEW, *reader_of(h).tabs):
        for ccy in CURRENCY_ORDER if view == HOUSEHOLD_VIEW else OTHER_CURRENCIES:
            p = read(a, reader_of(h), view, ccy)
            for fault in totals_faults(p):
                if credit and fault.startswith(("the ring's owed", "Home's owed", "Home's net worth")):
                    continue  # the ring has no arc for a card in credit, and Home's bar holds what is owed at nothing
                found.append(f"{view}, {ccy}: {fault}")
    assert found == []
