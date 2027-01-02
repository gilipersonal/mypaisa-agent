"""The turning islands from the maths (MA-497, docs/backend/isles-design.md): every figure on them is one the page says
already, every length a part of what the design names, and the small labels say what they have room for. The households
are `tests/viewer.py`'s and ones built here from `tests/home_page.py`'s records, all made up."""

from collections import Counter
from collections.abc import Mapping
from dataclasses import replace
from datetime import UTC, date, datetime
from decimal import Decimal
from functools import cache
from typing import NamedTuple, get_args

import pytest

from mypaisa_agent.domain.assets import AssetFigures, AssetFilters, AssetsPage
from mypaisa_agent.domain.bits import What
from mypaisa_agent.domain.home import Reader
from mypaisa_agent.domain.home_page import HomeMonths
from mypaisa_agent.domain.isles import Isle, Isles, IslesOf, IsleStone, IsleThing
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.records import EventDraft
from mypaisa_agent.wealth.assets import compose_assets
from mypaisa_agent.wealth.debts import compose_debts
from mypaisa_agent.wealth.isles import bare, brief, compose_assets_page, compose_home_page, isles_of
from tests.accounts import Accounts, money
from tests.fakes import TickingClock
from tests.home_page import BOTH, OWED, OWNED, TODAY, Item, board, deposit, household, loan, with_terms
from tests.viewer import worlds

RING = ("property", "pensions", "investments", "deposits", "cash")
FOUR_PLACES = Decimal("0.0001")
VIEWS = ("household", "akash", "mashu", "mani")
CURRENCIES: tuple[Currency, ...] = ("GBP", "INR", "USD", "EUR")
WORLDS = ("v5", "every kind", "accounts", "pensions", "home board")
SEEN = [(n, v) for n in WORLDS for v in VIEWS if (n, v) not in {("every kind", "mani"), ("pensions", "mani")}]


class Read(NamedTuple):
    a: AssetFigures
    reader: Reader
    home: HomeMonths
    page: AssetsPage

    @property
    def isles(self) -> Isles:
        assert self.home.isles is not None
        return self.home.isles

    def isle(self, kind: str) -> Isle:
        return next(k for k in self.isles.kinds if k.id == kind)

    def thing(self, record_id: str) -> IsleThing:
        return next(t for k in self.isles.kinds for t in k.things if t.id == record_id)

    def stone(self, record_id: str) -> IsleStone:
        return next(s for s in self.isles.stones or () if s.id == record_id)


def composed(held: Accounts, view: str = "household", ccy: Currency = "GBP", asker: str = "akash") -> Read:
    reader, a = held.read(asker)
    doc = compose_home_page(a.figures, reader, view, ccy, a)
    assert doc.page is not None
    return Read(a, reader, doc.page, compose_assets_page(a, reader, view, ccy, AssetFilters()))


@cache
def of_world(name: str, view: str = "household", ccy: Currency = "GBP") -> Read:
    held = worlds()[name]
    accounts = Accounts({})
    accounts.store, accounts.clock = held.store, TickingClock(held.clock.now())
    return composed(accounts, view, ccy)


@cache
def the_board() -> Read:
    return composed(board())


def of_items(items: Mapping[str, Item], view: str = "household", ccy: Currency = "GBP") -> Read:
    return composed(household(items), view, ccy)


def one(item: Item, view: str = "household") -> IsleThing:
    return of_items({"it": item}, view).thing("it")


def test_ma497_the_ring_is_in_its_order_and_a_kind_with_nothing_is_left_out() -> None:
    assert tuple(k.id for k in the_board().isles.kinds) == RING
    assert [k.tone for k in the_board().isles.kinds] == [g.tone for g in the_board().page.groups]
    some = {i: x for i, x in OWNED.items() if x.kind in {"cash", "savings_account", "property"}}
    assert [k.id for k in of_items(some).isles.kinds] == ["property", "cash"]


@pytest.mark.parametrize("day", ["2026-12-31", "2027-01-01"])
def test_ma502_qa_s10_the_islands_say_the_households_own_day(day: str) -> None:
    """Search's "This year" went by the device's clock, a year on from a household whose day is in 2026."""
    held = of_world("v5")
    moved = held.a.figures.model_copy(update={"today": date.fromisoformat(day)})
    a = held.a.model_copy(update={"figures": moved})
    page = compose_assets_page(a, held.reader, "household", "GBP", AssetFilters())
    home = compose_home_page(a.figures, held.reader, "household", "GBP", a).page
    assert page.isles is not None
    assert home is not None
    assert home.isles is not None
    assert (page.isles.today, home.isles.today) == (day, day)


# ---------- no figure is worked out a second way ----------


@pytest.mark.parametrize("ccy", CURRENCIES)
@pytest.mark.parametrize(("name", "view"), SEEN)
def test_ma497_every_figure_is_the_pages_own(name: str, view: str, ccy: Currency) -> None:
    read = of_world(name, view, ccy)
    assert read.page.isles is not None
    assert read.page.isles == read.isles.model_copy(update={"stones": None, "kinds": read.page.isles.kinds})
    groups, chart = {g.id: g for g in read.page.groups}, read.page.summary.chart
    picks = {p.id: p for p in read.home.picks}
    assert chart is not None
    parts, kinds = {p.id: p for p in chart.switches[0].parts}, {s.id: s for s in picks["all"].own.kinds}
    for isle in read.isles.kinds:
        group, pick = groups[isle.id], picks[f"kind:{isle.id}"]
        assert isle.fig == group.total == kinds[f"kind:{isle.id}"].fig == parts[isle.id].fig
        assert isle.alt == parts[isle.id].alt
        assert isle.changes == (group.changes or ())
        assert [t.id for t in isle.things] == [r.id for r in group.rows]
        assert [(t.fig, t.note, t.change) for t in isle.things] == [(r.fig, r.note, r.change) for r in group.rows]
        # Home's bars list whoever has none of a kind at nothing; an island finds nothing of theirs, so leaves them out.
        for split, bars in ((isle.who, pick.whose.members), (isle.where, pick.whose.countries)):
            there = [(p.id, p.label, p.fig, p.share) for p in split]
            assert there == [(b.id.partition(":")[2], b.label, b.fig, b.share) for b in bars if b.share > 0]
        assert [(s.id, s.fig, s.share, s.count) for s in isle.soon] == [
            (s.id, s.fig, s.share, s.count) for s in group.split or ()
        ]
    loans = {x.id: x for x in read.home.loans}
    assert {s.id: s.fig for s in read.isles.stones or ()} == {i: x.left[0].fig for i, x in loans.items()}


@pytest.mark.parametrize("ccy", CURRENCIES)
@pytest.mark.parametrize("name", WORLDS)
def test_ma497_a_members_and_a_countrys_figures_are_their_picks(name: str, ccy: Currency) -> None:
    read = of_world(name, ccy=ccy)
    picks = {p.id: p for p in read.home.picks}
    whole = picks["all"].whose

    def held(those: tuple[IslesOf, ...], what: str) -> None:
        assert those
        for that in those:
            pick = picks[f"{what}:{that.id}"]
            assert that.fig == pick.own.fig
            slices = {s.id: s for s in pick.own.kinds}
            assert [k.id for k in that.kinds] == [k.id for k in read.isles.kinds]
            assert [(k.fig, k.share) for k in that.kinds] == [
                (slices[f"kind:{k.id}"].fig, slices[f"kind:{k.id}"].share) for k in that.kinds
            ]

    held(read.isles.members, "member")
    held(read.isles.places, "country")
    assert [(m.fig, m.pct, m.label) for m in read.isles.members] == [(b.fig, b.pct, b.label) for b in whole.members]
    assert [(m.fig, m.pct, m.label) for m in read.isles.places] == [(b.fig, b.pct, b.label) for b in whole.countries]


@pytest.mark.parametrize("name", WORLDS)
def test_ma497_the_other_currency_is_what_the_page_says_in_it(name: str) -> None:
    read, beside = of_world(name), of_world(name, ccy="INR")
    for here, there in ((read.isles.members, beside.isles.members), (read.isles.places, beside.isles.places)):
        assert [m.alt for m in here] == [m.fig for m in there]


# ---------- the lengths ----------


@pytest.mark.parametrize(("name", "view"), SEEN)
def test_ma497_the_islands_and_the_stones_are_on_one_scale(name: str, view: str) -> None:
    read = of_world(name, view)
    whole = [(k.fig.amount, k.part) for k in read.isles.kinds]
    whole += [(s.fig.amount, s.part) for s in read.isles.stones or ()]
    most = max(amount for amount, _ in whole)
    for amount, part in whole:
        assert abs(part - amount / most) < FOUR_PLACES
    assert max(part for _, part in whole) == 1


@pytest.mark.parametrize("name", WORLDS)
def test_ma497_the_parts_of_an_island_fill_it_and_its_things_go_largest_first(name: str) -> None:
    read = of_world(name)
    for isle in read.isles.kinds:
        for split in (isle.who, isle.where, isle.soon):
            assert abs(sum(p.share for p in split) - 1) < FOUR_PLACES * len(split)
            assert abs(sum(p.fig.amount for p in split) - isle.fig.amount) <= len(split)
        sizes = [t.part for t in isle.things]
        assert sizes == sorted(sizes, reverse=True)
        assert sizes[0] == 1
        assert all(0 <= n <= 1 for n in sizes)
        assert {t.where for t in isle.things} == {p.id for p in isle.where}
        for p in isle.who:
            assert p.count == sum(1 for t in isle.things if p.id in t.who)
        assert sum(s.count for s in isle.soon) == len(isle.things)
    for those in (read.isles.members, read.isles.places):
        assert max(m.share for m in those) == 1
        for at, isle in enumerate(read.isles.kinds):
            assert abs(sum(m.kinds[at].of_isle for m in those) - 1) < FOUR_PLACES * len(those), isle.id
        for m in those:
            assert abs(sum(k.share for k in m.kinds) - 1) < FOUR_PLACES * len(m.kinds)


def test_ma497_a_share_of_a_joint_record_is_what_a_member_owns_of_it() -> None:
    held = {
        "home": Item("Home, Reading", "property", 300000, "akash:75 mashu:25"),
        "flat": Item("Flat, Leeds", "property", 150000, "mashu"),
    }
    whole, hers = of_items(held), of_items(held, "mashu")
    assert [(p.id, p.fig.amount, p.count) for p in whole.isle("property").who] == [
        ("akash", 225000, 1),
        ("mashu", 225000, 2),
    ]
    assert (whole.thing("home").part, whole.thing("flat").part) == (1, Decimal("0.5"))
    assert whole.thing("home").who == ("akash", "mashu")
    # in her own view the flat is the larger: all of it is hers, and a quarter of the home
    assert [t.id for t in hers.isle("property").things] == ["flat", "home"]
    assert (hers.thing("flat").part, hers.thing("home").part) == (1, Decimal("0.5"))
    assert hers.isle("property").fig.amount == 225000


def test_ma497_a_members_own_view_has_no_members_and_still_its_countries() -> None:
    read = of_world("v5", "mashu")
    assert read.isles.members == ()
    assert all(k.who == () for k in read.isles.kinds)
    assert {m.id for m in read.isles.places} == {"GB", "IN"}


# ---------- a thing on its island ----------


def test_ma497_how_much_of_a_thing_rose_or_fell_is_its_own_change() -> None:
    for name in WORLDS:
        read = of_world(name)
        for isle in read.isles.kinds:
            for t in isle.things:
                if t.change is None:
                    assert (t.up, t.down) == (None, None)
                    continue
                if t.fig.amount <= 0:
                    assert (t.up, t.down) == (0, 1)
                    continue
                assert t.up is not None
                assert t.down is not None
                assert (t.up > 0, t.down > 0) == (t.change.way == "up", t.change.way == "down")
                assert max(t.up, t.down) <= 1
                assert abs((t.up or t.down) - min(Decimal(1), t.change.fig.amount / t.fig.amount)) < Decimal("0.002")


def test_ma497_one_that_doubled_is_all_rise_and_one_that_fell_to_nothing_all_fall() -> None:
    fund = Item("Index fund", "oeic", 1000, sums={"invested": 100})
    assert (one(fund).up, one(fund).down) == (Decimal("0.9"), 0)
    lost = household({"it": Item("Index fund", "oeic", 100, sums={"invested": 1000}), "saver": OWNED["saver"]})
    fallen = composed(lost).thing("it")
    assert (fallen.up, fallen.down) == (0, 1)
    gone = household({"it": Item("Index fund", "oeic", 0, sums={"invested": 1000}), "isa": OWNED["isa"]})
    nothing = composed(gone).thing("it")
    assert (nothing.part, nothing.up, nothing.down) == (0, 0, 1)


def test_ma497_a_home_being_built_says_so_and_nothing_else_does() -> None:
    things = [t for k in the_board().isles.kinds for t in k.things]
    assert {t.id: t.built for t in things if t.built is not None} == {"flat_jaipur": False}


def drawn_in(read: Read) -> dict[str, Decimal]:
    return {t.id: t.drawn for k in read.isles.kinds for t in k.things if t.drawn is not None}


@pytest.mark.parametrize(("name", "view"), SEEN)
def test_ma504_r1_f404_a_home_being_built_stands_as_far_up_as_its_row_says(name: str, view: str) -> None:
    """One length of one record, on the island and in the list below it; nothing but a home being built has it."""
    read = of_world(name, view)
    rows = {r.id: r.pic.share for g in read.page.groups for r in g.rows if r.pic is not None and r.pic.kind == "floors"}
    assert drawn_in(read) == rows
    assert drawn_in(read).keys() == {t.id for k in read.isles.kinds for t in k.things if t.built is False}


@pytest.mark.parametrize(
    ("owed", "limit", "drawn"),
    [(30, 100, "0.3"), (100, 100, "1"), (130, 100, "1"), (0, 100, "0"), (30, None, "0"), (None, None, "0")],
)
def test_ma504_r1_f404_the_walls_are_how_much_of_the_loan_is_drawn_and_none_when_nobody_knows(
    owed: int | None, limit: int | None, drawn: str
) -> None:
    items = {"flat": Item("Flat, Jaipur", "property_under_construction", 1000, ccy="INR")}
    if owed is not None:
        on_it = with_terms(loan("Home loan", owed, "home_loan", ccy="INR"), linked="flat")
        items["loan"] = on_it if limit is None else replace(on_it, sums={**on_it.sums, "sanctioned": limit})
    assert drawn_in(of_items(items)) == {"flat": Decimal(drawn)}


def test_ma497_how_far_a_deposit_is_from_its_opening_to_its_day() -> None:
    def term(opened: str | None, matures: str) -> IsleThing:
        item = deposit("Saver", 1000, matures)
        return one(item if opened is None else with_terms(item, opened=opened))

    half = term("2025-12-24", "2027-12-24")
    assert half.pays == "2027-12-24"
    assert half.gone is not None
    assert abs(half.gone - Decimal("0.5")) < Decimal("0.001")
    assert term(None, "2027-12-24").gone is None
    assert (term("2024-01-01", "2026-12-01").gone, term("2024-01-01", "2026-12-01").pays) == (1, "2026-12-01")
    assert term("2026-12-24", "2027-12-24").gone == 0
    assert the_board().thing("current").pays is None


def test_ma497_what_is_locked_is_what_its_tag_says_is() -> None:
    for name in WORLDS:
        for isle in of_world(name).isles.kinds:
            for t in isle.things:
                assert t.locked == (t.tags is not None and t.tags.liquidity == "locked_in")
    assert {t.id for t in the_board().isle("pensions").things if t.locked} == {"northgate", "harbour", "nps"}


def test_ma497_a_record_worth_nothing_or_overdrawn_is_there_with_no_size() -> None:
    read = of_items(
        {
            "savings": Item("Savings", "savings_account", 500),
            "empty": Item("Empty pot", "savings_account", 0),
            "over": Item("Current account", "cash", -120),
        }
    )
    cash = read.isle("cash")
    assert [(t.id, t.part) for t in cash.things] == [("savings", 1), ("empty", 0), ("over", 0)]
    assert cash.fig == read.page.groups[0].total


def test_ma497_a_kind_worth_nothing_is_no_island() -> None:
    read = of_items({"empty": Item("Empty pot", "savings_account", 0), "isa": OWNED["isa"]})
    assert [k.id for k in read.isles.kinds] == ["investments"]
    assert [g.id for g in read.page.groups] == ["investments", "cash"], "the list has it still"


def test_ma497_a_closed_record_is_on_no_island() -> None:
    held = household({"isa": OWNED["isa"], "old": Item("Old fund", "oeic", 5000)})
    shut = EventDraft(type=EventType.CLOSURE, effective_date=TODAY, payload={"status": "closed"})
    held.add("old", shut)
    read = composed(held)
    assert [t.id for t in read.isle("investments").things] == ["isa"]
    assert read.isle("investments").fig.amount == 71450


# ---------- the stones ----------


def test_ma497_a_home_loan_hangs_under_property_by_its_kind() -> None:
    read = the_board()
    assert {s.id: s.on for s in read.isles.stones or ()} == {
        "mortgage_1": "property",
        "home_loan": "property",
        "car_loan": None,
        "phone": None,
        "family_loan": None,  # it says a flat in its name, and a name says nothing of what hangs where
    }
    amounts = [s.fig.amount for s in read.isles.stones or ()]
    assert amounts == sorted(amounts, reverse=True)
    homeless = of_items({**OWED, "isa": OWNED["isa"]})
    assert {s.on for s in homeless.isles.stones or ()} == {None}


@pytest.mark.parametrize("name", WORLDS)
def test_ma497_how_much_is_repaid_is_what_debts_says(name: str) -> None:
    read = of_world(name)
    debts = compose_debts(read.a, read.reader, "household", "GBP")
    rows = {r.id: r.repaid for g in debts.groups for r in g.rows}
    for stone in read.isles.stones or ():
        said = rows[stone.id]
        assert stone.repaid == (None if said is None else said.share)


def test_ma497_a_loan_that_grew_past_what_was_borrowed_has_repaid_none_of_it() -> None:
    owed = with_terms(loan("Loan · Harbour Bank", 1200), principal=money(Decimal(1000), "GBP"))
    read = of_items({"it": owed, "isa": OWNED["isa"]})
    assert read.stone("it").repaid == 0
    assert the_board().stone("car_loan").repaid is None, "what was borrowed is not on its record"


def test_ma497_owing_more_than_is_owned_makes_a_stone_the_largest() -> None:
    read = of_items({"saver": OWNED["saver"], "mortgage_1": OWED["mortgage_1"]})
    assert read.stone("mortgage_1").part == 1
    assert abs(read.isle("deposits").part - Decimal(10000) / Decimal(223080)) < FOUR_PLACES


# ---------- when there are none ----------


def test_ma497_a_household_with_nothing_owed_or_nothing_owned() -> None:
    free = of_items(OWNED)
    assert free.isles.stones == ()
    assert len(free.isles.kinds) == 5
    reader, a = household(OWED).read()
    owing = compose_home_page(a.figures, reader, "household", "GBP", a).page
    assert owing is not None
    assert owing.isles is not None
    assert (owing.isles.kinds, owing.isles.members, owing.isles.places) == ((), (), ())
    assert len(owing.isles.stones or ()) == len(OWED)
    assert compose_assets_page(a, reader, "household", "GBP", AssetFilters()).isles is None


@pytest.mark.parametrize("name", ["every kind", "pensions"])
def test_ma497_a_member_who_owns_nothing_has_none_in_their_own_view(name: str) -> None:
    read = of_world(name, "mani")
    assert (read.home.isles, read.page.isles) == (None, None)


def test_ma497_a_household_with_no_records_and_one_whose_assets_cannot_be_read_have_none() -> None:
    reader, a = household({}).read()
    assert compose_home_page(a.figures, reader, "household", "GBP", a).page is None
    assert compose_assets_page(a, reader, "household", "GBP", AssetFilters()).isles is None
    whole, figures = board().read()
    page = compose_home_page(figures.figures, whole, "household", "GBP", None).page
    assert page is not None
    assert page.isles is None


@pytest.mark.parametrize(
    "filters",
    [AssetFilters(kind="cash"), AssetFilters(country="IN"), AssetFilters(matures="five")],
    ids=["kind", "country", "matures"],
)
def test_ma497_a_filtered_page_has_no_islands(filters: AssetFilters) -> None:
    read = the_board()
    page = compose_assets_page(read.a, read.reader, "household", "GBP", filters)
    assert page.isles is None
    assert page == compose_assets(read.a, read.reader, "household", "GBP", filters)
    with pytest.raises(ValueError, match="whole page"):
        isles_of(
            read.a,
            read.reader,
            "household",
            page.model_copy(update={"summary": page.summary.model_copy(update={"chart": None})}),
        )


# ---------- the short words ----------


@pytest.mark.parametrize(
    ("amount", "ccy", "said"),
    [
        ("0", "GBP", "£0"),
        ("999", "GBP", "£999"),
        ("1000", "GBP", "£1.0k"),
        ("1350", "GBP", "£1.4k"),
        ("9949", "GBP", "£9.9k"),
        ("9950", "GBP", "£10k"),
        ("654913", "GBP", "£655k"),
        ("999499", "GBP", "£999k"),
        ("999500", "GBP", "£1.00m"),
        ("1178527", "GBP", "£1.18m"),
        ("999994999", "USD", "$999.99m"),
        ("1250000000", "EUR", "€1.25bn"),
        ("99999", "INR", "₹99,999"),
        ("100000", "INR", "₹1.0 L"),
        ("2390000", "INR", "₹23.9 L"),
        ("9994999", "INR", "₹99.9 L"),
        ("9995000", "INR", "₹1.00 Cr"),
        ("72158384", "INR", "₹7.22 Cr"),
        ("721583840000", "INR", "₹72,158.38 Cr"),
    ],
)
def test_ma497_a_figure_in_short(amount: str, ccy: Currency, said: str) -> None:
    assert brief(Fig(amount=Decimal(amount), currency=ccy)) == said


@pytest.mark.parametrize("name", WORLDS)
def test_ma497_every_brief_is_its_own_figure_in_short(name: str) -> None:
    for ccy in CURRENCIES:
        isles = of_world(name, ccy=ccy).isles
        assert all(k.brief == brief(k.fig) for k in isles.kinds)
        assert all(k.brief == brief(k.fig) for m in (*isles.members, *isles.places) for k in m.kinds)


def test_ma497_what_a_small_label_says() -> None:
    says = {
        "home": Item("Home, Reading · freehold", "property", 9000, BOTH),
        "fund": Item("Index fund (class A) · Harbour Invest", "oeic", 900),
        "pension": Item("Northgate pension · Willow plc", "workplace_pension", 80, "mashu"),
        "joint": Item("Current account · Harbour", "cash", 70, BOTH),
        "joint_too": Item("Joint savings · Harbour", "savings_account", 65, BOTH),
        "his": Item("Savings · Harbour", "savings_account", 60, "mani"),
        "saver": deposit("Fixed-rate saver", 50, "2028-04-09"),
        "ppf": Item("PPF · Lotus Bank", "ppf", 40, ccy="INR", attrs={"maturity_date": "2031-03-31"}),
        "undated": Item("Fixed deposit · Lotus Bank", "fixed_deposit", 30, ccy="INR"),
    }
    read = of_items(says)
    assert {i: read.thing(i).short for i in says} == {
        "home": "Home, Reading",
        "fund": "Index fund",
        "pension": "Northgate pension · Mashu",
        "joint": "Current account · Joint",
        "joint_too": "Joint savings",
        "his": "Savings · Mani",
        "saver": "9 Apr 2028",
        "ppf": "until Mar 2031",
        "undated": "Fixed deposit",
    }
    assert of_items(says, "mashu").thing("pension").short == "Northgate pension", "in her own view it is hers"


def test_ma497_what_a_stones_label_says() -> None:
    names = {
        "m": ("Mortgage · Willow and Harbour", "mortgage"),
        "a": ("Home loan · Lotus Bank (Park Road, Pune)", "home_loan"),
        "b": ("Home loan · Lotus Bank (Lake View)", "home_loan"),
        "c": ("Car loan · Harbour Bank", "car_loan"),
        "d": ("Credit card · Harbour Bank", "credit_card"),
        "e": ("Family loan", "personal_loan"),
    }
    owed = {i: loan(n, 100 + k, kind) for k, (i, (n, kind)) in enumerate(names.items())}
    read = of_items({"home": OWNED["home"], **owed})
    assert {i: read.stone(i).short for i in names} == {
        "m": "Mortgage",
        "a": "Park Road",
        "b": "Lake View",
        "c": "Car loan",
        "d": "Harbour Bank",
        "e": "Family loan",
    }


@pytest.mark.parametrize(
    ("name", "short"),
    [
        ("Home loan · Banyan (pre-EMI)", "Banyan"),
        ("Home loan · Banyan (interest only)", "Banyan"),
        ("Home loan · Banyan (Fixed rate)", "Banyan"),
        ("Home loan · Banyan (variable, pre EMI)", "Banyan"),
        ("Home loan · Banyan (Lake View, pre-EMI)", "Lake View"),
        ("Home loan · Banyan (pre-EMI, Lake View)", "Lake View"),
        ("Home loan · Banyan (Lake View)", "Lake View"),
        # a place whose name only starts as one of those words does
        ("Home loan · Banyan (Eminence Court)", "Eminence Court"),
        ("Home loan · Banyan (Fixedale, pre-EMI)", "Fixedale"),
    ],
)
def test_ma496_how_a_loan_is_paid_is_not_what_it_is_called(name: str, short: str) -> None:
    read = of_items({"home": OWNED["home"], "a": loan(name, 900, "home_loan")})
    assert read.stone("a").short == short


def test_ma497_two_debts_a_label_would_call_the_same_are_told_apart() -> None:
    owed = {
        "one": loan("Mortgage · Willow and Harbour", 90000, "mortgage"),
        "two": loan("Mortgage · Lotus Bank", 80000, "mortgage"),
    }
    read = of_items({"home": OWNED["home"], **owed})
    shorts = [read.stone(i).short for i in owed]
    assert len(set(shorts)) == 2
    assert all(shorts)


@pytest.mark.parametrize(
    ("name", "said"),
    [
        ("Savings (…2041)", "Savings"),
        ("Savings 12-34-56 12345678", "Savings"),
        ("Current a/c no. 4417", "Current"),
        ("Savings ending in 2041", "Savings"),
        ("Pot ...2041", "Pot"),
        ("Pot ****2041", "Pot"),
        ("Card 1234 5678 9012", "Card"),
        ("Savings XX2041", "Savings"),
        ("Savings [Debit card 2041]", "Savings"),
        ("Savings (never closed 2041", "Savings"),
        ("12345678", ""),
        # and what is no account number stays
        ("Nifty 500 index fund", "Nifty 500 index fund"),
        ("Term Deposit 5 yr", "Term Deposit 5 yr"),
        ("Savings account 2", "Savings account 2"),
        ("ELSS 2030", "ELSS 2030"),
        ("Fixed Deposit @7.3%", "Fixed Deposit @7.3%"),
    ],
)
def test_ma497_a_small_label_never_says_an_account_number(name: str, said: str) -> None:
    assert bare(name) == said


def test_ma497_a_record_called_by_its_number_alone_is_called_by_its_kind() -> None:
    read = of_items({"pot": Item("12345678", "savings_account", 100), "it": loan("44556677", 50, "car_loan")})
    assert not any(c.isdigit() for t in (read.thing("pot"), read.stone("it")) for c in t.short)
    assert read.thing("pot").short.endswith(" · Akash")
    assert read.stone("it").short


@pytest.mark.parametrize("name", WORLDS)
def test_ma497_no_label_holds_a_records_own_number(name: str) -> None:
    """Every record's account number, in whole and its last four digits."""
    held = worlds()[name].store
    numbers = {
        str(v)
        for household_ in held.households.values()
        for s in household_.states.values()
        for k, v in s.attrs.items()
        if k in {"account_number", "folio"} and v
    }
    read = of_world(name)
    shorts = [t.short for k in read.isles.kinds for t in k.things] + [s.short for s in read.isles.stones or ()]
    assert all(shorts)
    assert not [(s, n) for s in shorts for n in numbers if n in s or n[-4:] in s]


# ---------- what search reads (MA-502) ----------


@pytest.mark.parametrize(
    ("item", "held"),
    [
        (Item("Savings", "savings_account", 100, attrs={"held_with": "Lotus Bank"}), "Lotus Bank"),
        (Item("Savings \u00b7 Elm Bank", "savings_account", 100, attrs={"held_with": "Lotus Bank"}), "Lotus Bank"),
        (Item("Savings \u00b7 Elm Bank", "savings_account", 100), "Elm Bank"),
        (Item("SIPP \u00b7 Fern \u00b7 Direct", "sipp", 100), "Direct"),
        (Item("Savings", "savings_account", 100), None),
        (Item("UK savings \u00b7 Mashu", "cash", 100), None),
        (Item("UK savings \u00b7 MASHU", "cash", 100), None),
        (Item("Savings \u00b7 Elm Bank (joint)", "savings_account", 100), "Elm Bank"),
        (Item("Savings \u00b7 Elm Bank 4455667788", "savings_account", 100), "Elm Bank"),
        (Item("Savings \u00b7 4455667788", "savings_account", 100), None),
        (Item("Savings", "savings_account", 100, attrs={"held_with": "Elm Bank a/c 4455"}), "Elm Bank"),
        (Item("Savings", "savings_account", 100, attrs={"held_with": "xx4455"}), None),
        (Item("Flexi Cap \u00b7 Direct Growth", "mutual_fund", 100), None),
        (Item("Flexi Cap \u00b7 Direct Growth", "mutual_fund", 100, attrs={"held_with": "Elm Broker"}), "Elm Broker"),
    ],
)
def test_ma502_who_a_record_is_with_is_its_own_word_else_its_names_last_and_never_a_number(
    item: Item, held: str | None
) -> None:
    assert one(item).held == held


@pytest.mark.parametrize(
    ("written", "handover"),
    [("2029", "2029"), ("2029-06", "2029-06"), ("2029-13", None), ("June 2029", None), ("20x9", None), ("", None)],
)
def test_ma502_a_home_being_built_says_when_it_is_handed_over_where_it_is_a_year_or_a_month(
    written: str, handover: str | None
) -> None:
    said = {} if not written else {"expected_possession": written}
    assert one(Item("Flat, Jaipur", "property_under_construction", 100, attrs=said)).handover == handover


def test_ma502_only_a_home_being_built_is_handed_over() -> None:
    assert one(Item("Flat, Pune", "property", 100, attrs={"expected_possession": "2029"})).handover is None


@pytest.mark.parametrize("ccy", CURRENCIES)
@pytest.mark.parametrize(("name", "view"), SEEN)
def test_ma502_the_types_of_an_island_are_its_things_and_add_up_to_it(name: str, view: str, ccy: Currency) -> None:
    read = of_world(name, view, ccy)
    for isle in read.isles.kinds:
        assert {t.what: t.count for t in isle.types} == Counter(t.what for t in isle.things)
        assert sum(t.fig.amount for t in isle.types) == isle.fig.amount
        assert {t.fig.currency for t in isle.types} == {ccy}
        sizes = [t.fig.amount for t in isle.types]
        assert sizes == sorted(sizes, reverse=True), "the largest first"


def test_ma502_a_type_of_one_record_says_that_records_own_figure() -> None:
    """Three funds at a half a pound each over: what is left by rounding goes to the two that are one type."""
    read = of_items(
        {
            "fund": Item("Index fund", "oeic", "100.50"),
            "first": Item("World tracker", "etf", "200.50"),
            "second": Item("Bond tracker", "etf", "300.20"),
        }
    )
    types = {t.what: t.fig for t in read.isle("investments").types}
    assert types["oeic"] == read.thing("fund").fig
    assert sum(f.amount for f in types.values()) == read.isle("investments").fig.amount


def test_ma502_two_types_worth_the_same_keep_the_words_order() -> None:
    read = of_items({"b": Item("Tracker", "etf", 100), "a": Item("Shares", "share", 100)})
    assert [t.what for t in read.isle("investments").types] == ["share", "etf"]


def test_ma502_a_viewers_types_are_in_the_words_order_whatever_each_is_worth() -> None:
    """The largest first would tell a viewer which is worth more."""
    words: list[str] = list(get_args(What))
    for name in WORLDS:
        held = worlds()[name]
        accounts = Accounts({})
        accounts.store, accounts.clock = held.store, TickingClock(held.clock.now())
        for isle in composed(accounts, asker="guest").isles.kinds:
            there = [t.what for t in isle.types]
            assert there == sorted(there, key=words.index)


# ---------- the day after (lesson 72) ----------


def test_ma497_words_of_a_day_to_come_are_read_again_the_day_after_it() -> None:
    held = household({"saver": with_terms(deposit("Saver", 1000, "2026-12-26"), opened="2025-12-26")})
    before = composed(held).thing("saver")
    held.clock = TickingClock(datetime(2026, 12, 27, 9, 0, tzinfo=UTC))
    after = composed(held).thing("saver")
    assert (before.short, after.short) == ("26 Dec 2026", "was due 26 Dec 2026")
    assert before.gone is not None
    assert before.gone < 1
    assert after.gone == 1


def test_ma497_the_rate_of_the_day_and_not_a_figure_kept_makes_the_other_currencies() -> None:
    """A currency other than the pound is converted once, from what is held."""
    read = of_items({"flat": Item("Flat, Pune", "property", 168400, ccy="INR")}, ccy="USD")
    flat = read.thing("flat")
    assert (flat.fig.currency, flat.alt and flat.alt.currency) == ("INR", "USD")
    assert read.isle("property").fig.amount == round(Decimal(168400) * Decimal("1.33"))
