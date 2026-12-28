"""MA-491: a record's two tags (docs/backend/asset-page-design.md §2): the design's table row by row, every asset kind
in `seed/kinds.json` open and matured, and what the cards count by them: the three totals move only by what a PPF and a
policy come to, and each word finds the records its card counts. Every figure is household-v5's, made up."""

from datetime import date
from decimal import Decimal

import pytest

from mypaisa_agent.domain.assets import AssetFigures, AssetFilters, AssetsPage, ListRow, SummaryHero, Tags
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, Holding
from mypaisa_agent.domain.kinds import DraftValue, Liquidity, Side
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.records import RecordStatus
from mypaisa_agent.seed.catalogue import load_catalogue
from mypaisa_agent.wealth.assets import compose_assets, split_of
from mypaisa_agent.wealth.home import fixed_words, locked_words
from mypaisa_agent.wealth.rounding import js_round, sum_of
from mypaisa_agent.wealth.tags import HELD_KINDS, LIQUIDITIES, NATURES, SIDE_OF, Named, side_of, tags_of
from mypaisa_agent.wealth.totals import in_display, totals, weighed
from tests.accounts import Accounts, account
from tests.unit.test_wealth_assets import CURRENCIES, VIEWS, group, page
from tests.unit.test_wealth_returns import holding_of, v5_assets

SPECS = {s.kind: s for s in load_catalogue() if s.side is Side.ASSET}  # the newest version of each
NOW = "2026-12-02"  # household-v5's day
DAY = "2034-04-14"
THE_DAY_AFTER = "2034-04-15"
DATED: dict[str, DraftValue] = {"maturity_date": DAY}
AGED: dict[str, DraftValue] = {"unlocks_at": Decimal(57)}
# What a record of each kind reads with its day or its age on record: a kind the catalogue gains has no line here, so
# `test_every_kind_has_its_tag` fails until someone says what it is.
OF_KIND: dict[str, tuple[str, str, str | None]] = {
    "cash": ("movable", "liquid", None),
    "savings_account": ("movable", "liquid", None),
    "rent_deposit": ("movable", "locked_in", "no date"),
    "fixed_deposit": ("movable", "fixed_term", "14 Apr 2034"),
    "mis": ("movable", "fixed_term", "14 Apr 2034"),
    "kvp": ("movable", "fixed_term", "14 Apr 2034"),
    "fixed_saver": ("movable", "fixed_term", "14 Apr 2034"),
    "ppf": ("movable", "locked_in", "until Apr 2034"),
    "endowment": ("movable", "locked_in", "until Apr 2034"),
    "ulip": ("movable", "locked_in", "until Apr 2034"),
    "share": ("movable", "marketable", None),
    "mutual_fund": ("movable", "marketable", None),
    "oeic": ("movable", "marketable", None),
    "etf": ("movable", "marketable", None),
    "commodity_etc": ("movable", "marketable", None),
    "investment_account": ("movable", "marketable", None),
    "workplace_pension": ("movable", "locked_in", "until 57"),
    "sipp": ("movable", "locked_in", "until 57"),
    "nps": ("movable", "locked_in", "until 57"),
    "property": ("immovable", "illiquid", None),
    "property_under_construction": ("immovable", "illiquid", None),
}


def held(
    kind: str,
    attrs: dict[str, DraftValue] | None = None,
    status: RecordStatus = RecordStatus.OPEN,
    liquidity: Liquidity | None = None,
) -> Holding:
    """A record of `kind` as the catalogue has it, holding `attrs` alone."""
    base, spec = holding_of("saver"), SPECS[kind]
    stored = liquidity or spec.grouping.liquidity
    record = base.record.model_copy(update={"kind": kind, "liquidity": stored, "status": status, "attrs": attrs or {}})
    state = base.state.model_copy(update={"attrs": attrs or {}, "status": status})
    return Holding(record=record, state=state, spec=spec)


def on(day: str) -> AssetFigures:
    """household-v5 read on another day."""
    a = v5_assets()
    return a.model_copy(update={"figures": a.figures.model_copy(update={"today": date.fromisoformat(day)})})


def own_terms(kind: str) -> dict[str, DraftValue]:
    """The day or the age a record of `kind` can hold."""
    spec = SPECS[kind]
    return {**(DATED if spec.field("maturity_date") else {}), **(AGED if spec.field("unlocks_at") else {})}


# ---------- the table ----------


@pytest.mark.parametrize(
    ("holding", "tags"),
    [
        (held("property"), Tags(nature="immovable", liquidity="illiquid")),
        (held("property_under_construction"), Tags(nature="immovable", liquidity="illiquid")),
        (
            held("fixed_deposit", DATED, RecordStatus.MATURED),
            Tags(nature="movable", liquidity="liquid", when="matured", says="It has matured, so it is cash now."),
        ),
        (held("share"), Tags(nature="movable", liquidity="marketable")),
        (held("cash"), Tags(nature="movable", liquidity="liquid")),
        (held("savings_account"), Tags(nature="movable", liquidity="liquid")),
        (
            held("sipp", AGED),
            Tags(nature="movable", liquidity="locked_in", when="until 57", says="Opens at 57."),
        ),
        (
            held("sipp"),
            Tags(nature="movable", liquidity="locked_in", when="no date", says="No age is on record."),
        ),
        (
            held("ppf", DATED),
            Tags(
                nature="movable",
                liquidity="locked_in",
                when="until Apr 2034",
                says="Pays on Fri 14 Apr 2034, not before.",
            ),
        ),
        (
            held("fixed_deposit", DATED),
            Tags(nature="movable", liquidity="fixed_term", when="14 Apr 2034", says="Pays on Fri 14 Apr 2034."),
        ),
        (
            held("fixed_deposit"),
            Tags(nature="movable", liquidity="fixed_term", when="no date", says="No date is on record."),
        ),
        (
            held("rent_deposit"),
            Tags(
                nature="movable",
                liquidity="locked_in",
                when="no date",
                says="No date is on record, so it counts as locked.",
            ),
        ),
        (
            held("fixed_deposit", liquidity=Liquidity.LOCKED),
            Tags(
                nature="movable",
                liquidity="locked_in",
                when="no date",
                says="No date is on record, so it counts as locked.",
            ),
        ),
    ],
)
def test_ma491_each_row_of_the_designs_table(holding: Holding, tags: Tags) -> None:
    assert tags_of(holding, NOW) == tags


@pytest.mark.parametrize("kind", sorted(HELD_KINDS))
def test_ma491_a_ppf_and_a_policy_are_locked_with_no_day_on_record(kind: str) -> None:
    assert (tags_of(held(kind), NOW).liquidity, side_of(held(kind), NOW)) == ("locked_in", "locked")


def test_ma491_every_kind_has_its_tag() -> None:
    assert OF_KIND.keys() == SPECS.keys(), "say what a new kind's tags are, in OF_KIND and in wealth/tags.py"
    for kind, expected in OF_KIND.items():
        tags = tags_of(held(kind, own_terms(kind)), NOW)
        assert (tags.nature, tags.liquidity, tags.when) == expected, kind
        assert (tags.when is None) == (tags.says is None), kind
        # The side is the stored one, but for what is held to its day by its own rules.
        stored = {Liquidity.LIQUID: "liquid", Liquidity.FIXED_TERM: "fixed", Liquidity.LOCKED: "locked"}
        side = side_of(held(kind, own_terms(kind)), NOW)
        assert side == ("locked" if kind in HELD_KINDS else stored[SPECS[kind].grouping.liquidity]), kind


@pytest.mark.parametrize("kind", sorted(OF_KIND))
def test_ma491_a_matured_record_is_money_now_and_a_home_never_is(kind: str) -> None:
    tags = tags_of(held(kind, own_terms(kind), RecordStatus.MATURED), NOW)
    if OF_KIND[kind][0] == "immovable":
        assert (tags.liquidity, tags.when) == ("illiquid", None)
    else:
        assert (tags.nature, tags.liquidity, tags.when) == ("movable", "liquid", "matured")
        assert side_of(held(kind, own_terms(kind), RecordStatus.MATURED), NOW) == "liquid"


def test_ma491_every_word_counts_in_one_card() -> None:
    assert tuple(SIDE_OF) == LIQUIDITIES


# ---------- a day gone by, and a record that is over ----------


@pytest.mark.parametrize("kind", sorted(k for k, s in SPECS.items() if s.field("maturity_date")))
def test_ma491_a_day_gone_by_was_due_and_the_record_stays_in_its_card(kind: str) -> None:
    """Nobody has said it matured, so nothing is moved: it neither pays on a past day nor is money now."""
    record = held(kind, DATED)
    before, after = tags_of(record, DAY), tags_of(record, THE_DAY_AFTER)
    assert before == tags_of(record, NOW)
    assert (before.says or "").startswith("Pays on Fri 14 Apr 2034")  # on the day itself it still pays that day
    assert (after.when, after.says) == (
        "was due 14 Apr 2034",
        "Its day was Fri 14 Apr 2034. Nobody has said where the money went.",
    )
    assert (after.nature, after.liquidity) == (before.nature, before.liquidity)
    assert side_of(record, THE_DAY_AFTER) == side_of(record, DAY)
    matured = tags_of(held(kind, DATED, RecordStatus.MATURED), THE_DAY_AFTER)
    assert (matured.liquidity, matured.when) == ("liquid", "matured")


@pytest.mark.parametrize(
    ("status", "when", "says"),
    [(RecordStatus.CLOSED, "closed", "It is closed."), (RecordStatus.SOLD, "sold", "It was sold.")],
)
@pytest.mark.parametrize("kind", sorted(OF_KIND))
def test_ma491_a_record_that_is_over_says_so_and_names_no_day_to_come(
    kind: str, status: RecordStatus, when: str, says: str
) -> None:
    for today in (NOW, THE_DAY_AFTER):
        tags = tags_of(held(kind, own_terms(kind), status), today)
        assert (tags.nature, tags.liquidity) == OF_KIND[kind][:2]
        assert (tags.when, tags.says) == (when, says)


def test_ma491_nothing_on_assets_says_a_day_gone_by_is_to_come() -> None:
    """On 20 Dec two deposits' days, the 10th and the 14th, have gone: the row, the card, the kind's line and what
    matures next say so, as their tags do, and the totals are what they were."""
    before, doc = page(), page(a=on("2026-12-20"))
    by_id = {r.id: r for r in rows_of(doc)}
    for record_id, day in (("fixed_deposit_3", "Thu 10 Dec 2026"), ("saver", "Mon 14 Dec 2026")):
        row = by_id[record_id]
        assert row.tags is not None
        assert row.tags.when == f"was due {day[4:]}"
        assert row.note.endswith(f"was due {day}")
        assert "was due" not in (row.about or "")
    totals_were, totals_are = cards_of(before.summary.hero), cards_of(doc.summary.hero)
    assert [n for n, _ in totals_are] == [n for n, _ in totals_were]
    assert totals_are[1][1] == "18 pay out at maturity, 2 were due"
    assert group(doc, "deposits").line.startswith("2 were due · ")
    assert "this month" not in group(doc, "deposits").line
    nexts = {r.id: r.note for r in doc.summary.maturing.rows}
    assert nexts["fixed_deposit_3"].startswith("Was due Thu 10 Dec 2026 · ")
    assert nexts["fixed_deposit_3"].endswith(" · nobody has said where it went")


def test_ma491_a_day_in_a_month_gone_by_is_not_under_this_month() -> None:
    doc = page(filters=AssetFilters(kind="deposits"), a=on("2027-01-05"))
    assert doc.periods is not None
    first = doc.periods[0]
    assert (first.id, first.label, first.count) == ("past", "Was due before January 2027", 2)
    assert {r.id for r in rows_of(doc) if r.period == "past"} == {"fixed_deposit_3", "saver"}


# ---------- the three totals ----------


def cards_of(hero: SummaryHero) -> list[tuple[Decimal, str | None]]:
    """What each of the hero's cards comes to, and its line."""
    assert all(p.fig is not None for p in hero.parts)
    return [(p.fig.amount, p.note) for p in hero.parts if p.fig is not None]


@pytest.mark.parametrize("view", VIEWS)
@pytest.mark.parametrize("currency", CURRENCIES)
def test_ma491_only_a_ppf_and_the_policies_move_and_what_is_owned_does_not(view: str, currency: Currency) -> None:
    """Against the split before the tags, which read the stored liquidity: what is owned adds up as it did, what is
    liquid is what it was, and what left Fixed term is what the PPF and the policies come to."""
    h = v5_assets().figures
    t, d = totals(h, view), in_display(h, view, currency)
    items = [x for x in weighed(h.holdings, view, h.rates) if x.holding.spec.side is Side.ASSET]

    def pounds(liquidity: Liquidity, *, held_kinds: bool) -> Decimal:
        return sum_of(
            [
                x.gbp
                for x in items
                if x.holding.record.liquidity is liquidity and (x.holding.record.kind in HELD_KINDS) is held_kinds
            ]
        )

    assert t.own == js_round(sum_of([x.gbp for x in items]))
    assert t.liquid == js_round(pounds(Liquidity.LIQUID, held_kinds=False))
    assert t.fixed == js_round(pounds(Liquidity.FIXED_TERM, held_kinds=False))
    assert t.fixed + t.locked == t.own - t.liquid
    assert pounds(Liquidity.LIQUID, held_kinds=True) == pounds(Liquidity.LOCKED, held_kinds=True) == 0
    assert t.n_fixed + t.n_liquid + sum(1 for x in items if side_of(x.holding, NOW) == "locked") == t.n_assets
    assert d.liquid + d.fixed + d.locked == d.own
    hero = page(view, currency).summary.hero
    assert [n for n, _ in cards_of(hero)] == [d.liquid, d.fixed, d.locked]
    assert hero.total.amount == d.own


def test_ma491_household_v5_moves_eight_records_from_fixed_term_to_locked() -> None:
    assert cards_of(page().summary.hero) == [
        (197766, "47 records"),
        (117678 - 38801, "20 pay out at maturity"),
        (863083 + 38801, "4 homes, 5 pensions, 7 policies, 1 PPF"),
    ]


def test_ma491_the_cards_words() -> None:
    assert (fixed_words(0), fixed_words(1), fixed_words(20)) == (
        "0 pay out at maturity",
        "1 pays out at maturity",
        "20 pay out at maturity",
    )
    assert (fixed_words(20, 2), fixed_words(2, 1), fixed_words(1, 1)) == (
        "18 pay out at maturity, 2 were due",
        "1 pays out at maturity, 1 was due",
        "1 was due",
    )
    age = [Decimal(57)]
    assert locked_words(Named(0, 0, 0, 0), ()) == ""
    assert locked_words(Named(0, 0, 0, 1), ()) == "one PPF"
    assert locked_words(Named(1, 1, 0, 0), age) == "one home, and one pension that unlocks at 57"
    assert locked_words(Named(4, 5, 1, 1), age) == (
        "four homes, five pensions that unlock at 57, one policy, and one PPF"
    )
    assert locked_words(Named(4, 5, 7, 1), age) == "4 homes, 5 pensions that unlock at 57, 7 policies, and 1 PPF"
    ages = [Decimal(60), Decimal(57), Decimal(57)]
    assert locked_words(Named(0, 3, 0, 0), ages) == "three pensions that unlock at 57 and 60"


# ---------- the page ----------


def rows_of(doc: AssetsPage) -> list[ListRow]:
    return [r for g in doc.groups for r in g.rows]


def test_ma491_a_row_says_its_tags_and_its_line_no_longer_says_the_day_or_the_age() -> None:
    by_id = {r.id: r for r in rows_of(page())}

    def said(record_id: str) -> tuple[str, str | None, str | None]:
        row = by_id[record_id]
        assert row.tags is not None
        return row.note, row.about, row.tags.when

    assert said("sipp_asha") == ("Mashu · opens at 57", "Mashu", "until 57")
    assert said("ppf") == ("Akash · India · matures Mar 2031", "Akash · India", "until Mar 2031")
    assert said("saver") == ("Mashu · matures Mon 14 Dec", "Mashu", "14 Dec 2026")
    assert said("home") == ("Joint · UK", "Joint · UK", None)
    assert said("property_under_construction_1") == (("Being built · handover 2029",) * 2 + (None,))
    for row in rows_of(page()):
        assert row.about is not None
        assert "matures" not in row.about
        assert "opens at" not in row.about
        assert row.note.startswith(row.about)


def test_ma491_a_members_own_row_still_says_whose_it_is() -> None:
    mine = {r.id: r for r in rows_of(page("mashu", who="mashu"))}
    assert (mine["saver"].note, mine["saver"].about) == ("matures Mon 14 Dec", "Yours")
    theirs = {r.id: r for r in rows_of(page("mashu"))}
    assert theirs["saver"].about == "Mashu\u2019s"


FILTERS = (
    AssetFilters(),
    AssetFilters(country="IN"),
    AssetFilters(kind="deposits"),
    AssetFilters(matures="five"),
    AssetFilters(matures="later"),
)


@pytest.mark.parametrize("filters", FILTERS)
@pytest.mark.parametrize("currency", CURRENCIES)
@pytest.mark.parametrize("view", VIEWS)
def test_ma491_the_words_add_up_to_the_page_and_find_their_records(
    view: str, currency: Currency, filters: AssetFilters
) -> None:
    doc = page(view, currency, filters)
    rows, total = rows_of(doc), doc.summary.hero.total.amount
    words = {t.id: t for t in doc.tags}
    assert list(words) == [i for i in (*NATURES, *LIQUIDITIES) if i in words]
    for ids in (NATURES, LIQUIDITIES):
        here = [words[i] for i in ids if i in words]
        assert sum_of([t.total.amount for t in here]) == total
        assert sum(t.count for t in here) == len(rows)
        assert all(t.count for t in here)
    for word, t in words.items():
        found = [r for r in rows if r.tags is not None and word in {r.tags.nature, r.tags.liquidity}]
        assert len(found) == t.count, word
        assert t.total.currency == currency
    # What each card counts is what its words find, but for the pound or two two splits of one total can differ by.
    for card, ids in (("liquid", ("liquid", "marketable")), ("fixed", ("fixed_term",))):
        (at,) = [i for i, p in enumerate(doc.summary.hero.parts) if p.id == card]
        counted, _ = cards_of(doc.summary.hero)[at]
        assert abs(sum_of([words[i].total.amount for i in ids if i in words]) - counted) <= 2


@pytest.mark.parametrize("currency", CURRENCIES)
@pytest.mark.parametrize("view", VIEWS)
def test_ma491_each_kinds_split_adds_up_to_it(view: str, currency: Currency) -> None:
    doc = page(view, currency)
    for g in doc.groups:
        assert g.split is not None
        assert sum_of([p.fig.amount for p in g.split]) == g.total.amount, g.id
        assert sum(p.count for p in g.split) == g.count, g.id
        assert sum_of([p.share for p in g.split]) == 1, g.id
        assert all(p.share == round(p.share, 4) for p in g.split), g.id
        for p in g.split:
            assert abs(p.share - p.fig.amount / g.total.amount) < Decimal("0.001"), g.id


def test_ma491_the_deposits_are_fixed_terms_and_what_is_locked() -> None:
    split = group(page(), "deposits").split
    assert split is not None
    assert [(p.id, p.count, p.fig.amount, p.share) for p in split] == [
        ("fixed_term", 20, 78877, Decimal("0.6419")),
        ("locked_in", 10, 44009, Decimal("0.3581")),
    ]


def test_ma491_a_page_with_nothing_on_it_has_no_words_and_a_kind_worth_nothing_no_lengths() -> None:
    nothing = page(filters=AssetFilters(kind="cash", matures="year"))
    assert (nothing.tags, nothing.change, nothing.groups) == ((), None, ())
    assert split_of([], Decimal(0), "GBP", NOW) == ()


def test_ma491_an_account_worth_nothing_draws_no_length() -> None:
    reader, a = Accounts({"x": account("2026-12-21:0")}).read()
    (g,) = compose_assets(a, reader, HOUSEHOLD_VIEW, "GBP", AssetFilters()).groups
    assert g.split is not None
    assert [(p.id, p.count, p.fig.amount, p.share) for p in g.split] == [("marketable", 1, 0, 0)]
