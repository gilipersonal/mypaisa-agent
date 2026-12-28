"""MA-217 AC1, AC4 and AC9: the Assets page composed from household-v5 (contract §6.5; `buildAssets` with 2c): the
kinds and their rows, the rest lines past the first rows and the one a chosen row leaves (S14), the method chips and the
kind lines' counts, the summary with "How each XIRR is worked out", the views, the filters, a kind's periods, and the
words Arun asked for (Q3: never "Illustrative figures"; S5: no "No buy history"). Every figure asserted is the board's
on household-v5 (`Web v4 · Assets and debts 1a`, round 2's 2c); the parity gate (`tests/golden/`) compares every view,
currency and filter with the stub's whole document."""

import re
from collections.abc import Callable, Sequence
from datetime import date
from decimal import Decimal
from typing import cast

import pytest
from pydantic import BaseModel

from mypaisa_agent.domain.access import tabs
from mypaisa_agent.domain.assets import (
    AssetFigures,
    AssetFilters,
    AssetsPage,
    ChartPart,
    KindTo,
    ListGroup,
    ListRow,
    PartLine,
    PartList,
    PartsChart,
    PartSwitch,
    RecordTo,
    ViewTo,
)
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, Holding, Reader
from mypaisa_agent.domain.members import Role
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.records import Owner
from mypaisa_agent.wealth.assets import (
    FEW,
    Held,
    compose_assets,
    kind_line,
    kind_of,
    matures_of,
    pct_text,
    period_of,
    share_noun,
    share_word,
    whose_split,
)
from mypaisa_agent.wealth.fx import convert
from mypaisa_agent.wealth.returns import growth_of
from mypaisa_agent.wealth.rounding import WIDE, ZERO, sum_of
from mypaisa_agent.wealth.shares import weight
from mypaisa_agent.wealth.totals import assets_of, gbp_of
from tests.unit.test_wealth_returns import holding_of, v5_assets

CURRENCIES: tuple[Currency, ...] = ("GBP", "INR", "USD", "EUR")
VIEWS = (HOUSEHOLD_VIEW, "akash", "mashu", "mani")


def reader_for(member_id: str, a: AssetFigures | None = None) -> Reader:
    a = a or v5_assets()
    (member,) = [m for m in a.figures.members if m.member_id == member_id]
    return Reader(member=member, tabs=tabs(member, a.figures.members))


def page(
    view: str = HOUSEHOLD_VIEW,
    currency: Currency = "GBP",
    filters: AssetFilters | None = None,
    who: str = "akash",
    a: AssetFigures | None = None,
) -> AssetsPage:
    a = a or v5_assets()
    return compose_assets(a, reader_for(who, a), view, currency, filters or AssetFilters())


def group(doc: AssetsPage, kind: str) -> ListGroup:
    (found,) = [g for g in doc.groups if g.id == kind]
    return found


def gbp(n: int) -> Fig:
    return Fig(amount=Decimal(n), currency="GBP")


def every_text(value: object) -> list[str]:
    """Every word in a document, at any depth."""
    if isinstance(value, str):
        return [value]
    if isinstance(value, tuple | list):
        items = cast("Sequence[object]", value)
        return [t for item in items for t in every_text(item)]
    if isinstance(value, BaseModel):
        return [t for name in type(value).model_fields for t in every_text(getattr(value, name))]
    return []


# ---------- the list ----------


def test_ma217_ac1_household_v5_lists_its_kinds_as_the_board_does() -> None:
    doc = page()
    assert doc.head == "87 assets in the UK and India"
    assert (doc.empty, doc.admin, doc.admin_name, doc.currency) == (False, True, "Akash", "GBP")
    assert [(g.label, g.total.amount, g.share_text, g.line) for g in doc.groups] == [
        ("Property · 5", 654913, "55.6%", "Flat, Pune\u2019s valuation is overdue · 4 in India"),
        ("Pensions · 5", 202962, "17.2%", "4 at the default · 1 not worked out"),
        ("Investments · 30", 176058, "14.9%", "1 from pay-ins · 29 at the default"),
        ("Deposits · 30", 122886, "10.4%", "2 mature this month · 9 in 2027"),
        ("Cash · 17", 21708, "1.8%", "Ready today · 13 in India"),
    ]
    assert sum_of([g.total.amount for g in doc.groups]) == doc.summary.hero.total.amount == 1178527


def test_ma217_ac4_every_record_that_takes_an_xirr_wears_its_chip_in_the_list() -> None:
    pensions = group(page(), "pensions")
    assert [(r.lead, r.name, r.note, r.xirr.text if r.xirr else None) for r in pensions.rows] == [
        ("AV", "Workplace pension · Aviva", "Akash · opens at 57", "XIRR 6% · Default"),
        ("WO", "Workplace pension · Aviva", "Akash · opens at 57", "XIRR · Not worked out"),
        ("VG", "SIPP · Vanguard", "Mashu · opens at 57", "XIRR 6% · Default"),
        ("WO", "Workplace pension", "Mashu · opens at 57", "XIRR 6% · Default"),
        ("NP", "NPS · Mashu", "Mashu · India · opens at 60", "XIRR 6% · Default"),
    ]
    assert pensions.rows[-1].fig == Fig(amount=Decimal(482679), currency="INR")
    assert pensions.rows[-1].alt == gbp(4381)
    investments = group(page(), "investments")
    marks = [r.xirr.method for r in investments.rows if r.xirr]
    assert (len(marks), marks.count("default"), marks.count("xirr")) == (30, 29, 1)
    (ppf,) = [r for r in group(page(), "deposits").rows if r.id == "ppf"]
    assert ppf.xirr is not None
    assert ppf.xirr.text == "XIRR 6% · Default"  # beside its credited 7.1%, as the rules say
    assert all(r.xirr is None for kind in ("property", "cash") for r in group(page(), kind).rows)


def possession_at(a: AssetFigures, possession: str | None) -> AssetFigures:
    """household-v5 with Merlin Ivy's `expected_possession` set to `possession`, or removed for None."""

    def change(x: Holding) -> Holding:
        if x.record.record_id != "property_under_construction_1":
            return x
        attrs = {k: v for k, v in x.state.attrs.items() if k != "expected_possession"}
        if possession is not None:
            attrs["expected_possession"] = possession
        return x.model_copy(update={"state": x.state.model_copy(update={"attrs": attrs})})

    return a.model_copy(
        update={"figures": a.figures.model_copy(update={"holdings": tuple(map(change, a.figures.holdings))})}
    )


def flat_row_note(a: AssetFigures, view: str = HOUSEHOLD_VIEW) -> str:
    (row,) = [r for r in group(page(view, a=a), "property").rows if r.id == "property_under_construction_1"]
    return row.note


def test_ma444_a_flat_being_built_reads_being_built_and_its_handover_on_its_row() -> None:
    a = v5_assets()
    for view in VIEWS:
        assert flat_row_note(a, view) == "Being built · handover 2029", view
    assert flat_row_note(possession_at(a, "2029-06")) == "Being built · handover June 2029"
    assert flat_row_note(possession_at(a, None)) == "Being built"
    (row,) = [r for r in group(page(currency="INR"), "property").rows if r.id == "property_under_construction_1"]
    assert row.fig == Fig(amount=Decimal(3_413_684), currency="INR")  # the valuation, as the record holds it


def test_ma217_s5_no_buy_history_and_the_notes_xirr_are_gone_everywhere() -> None:
    for view in VIEWS:
        words = every_text(page(view))
        assert not [w for w in words if "buy history" in w]
        assert not [w for w in words if "· XIRR" in w]


def test_ma217_q3_no_illustrative_figures_on_any_assets_page() -> None:
    for view in VIEWS:
        for currency in CURRENCIES:
            assert not [w for w in every_text(page(view, currency)) if "Illustrative" in w]
    assert not [w for w in every_text(page(filters=AssetFilters(kind="deposits"))) if "Illustrative" in w]


def test_ma465_ac1_a_kind_past_five_shows_three_and_the_rest_adds_up_whichever_record_is_chosen() -> None:
    investments = group(page(), "investments")
    rows = investments.rows
    assert investments.rest is not None
    assert investments.rest.label == "The other 27 investments"
    assert all(r.rest_if is None for r in rows[:3])
    assert {r.rest_if.label for r in rows[3:] if r.rest_if} == {"The other 26 investments"}

    def counted(r: ListRow) -> Decimal:
        return (r.alt or r.fig).amount

    three = sum(counted(r) for r in rows[:3])
    assert abs(three + investments.rest.total.amount - investments.total.amount) <= 3
    for r in rows[3:]:
        assert r.rest_if is not None
        assert abs(three + counted(r) + r.rest_if.total.amount - investments.total.amount) <= 4
    assert investments.all is not None
    assert (investments.all.label, investments.all.href) == ("Show all 30 investments", "/assets/kind/investments")


@pytest.mark.parametrize(
    ("held", "rest", "last"),
    [(5, None, None), (6, "The other 3 investments", "The other 2 investments")],
)
def test_ma465_ac1_five_records_stay_whole_and_six_show_three(held: int, rest: str | None, last: str | None) -> None:
    a = v5_assets()
    shares = tuple(h for h in a.figures.holdings if h.record.kind == "share")[:held]
    small = a.model_copy(update={"figures": a.figures.model_copy(update={"holdings": shares})})
    investments = group(page(a=small), "investments")
    assert (investments.rest.label if investments.rest else None) == rest
    assert (investments.all is None) == (rest is None)
    final = investments.rows[-1].rest_if
    assert (final.label if final else None) == last


def test_ma217_ac1_a_row_says_when_it_matures_and_a_deposit_with_no_day_says_so() -> None:
    deposits = group(page(), "deposits")
    by_id = {r.id: r for r in deposits.rows}
    assert (by_id["fixed_deposit_2"].when, by_id["fixed_deposit_2"].period) == ("2027-05-25", "q2027-2")
    assert (by_id["sbi_fd"].when, by_id["sbi_fd"].period) == ("2029-03-10", "later")
    assert {r.period for r in deposits.rows if r.when is None} == {"none"}
    home = group(page(), "property").rows[0]
    assert (home.when, home.period) == (None, None)
    assert home.chip is not None
    assert home.chip.text == "Valuation due Sun 6 Dec"
    assert group(page(), "property").rows[1].chip is not None


# ---------- the summary ----------


def test_ma217_ac1_the_summary_is_the_boards() -> None:
    s = page().summary
    assert (s.hero.over, s.hero.aside, s.hero.total) == ("What we own · Household", "87 records", gbp(1178527))
    assert s.hero.line == "UK and India, in pounds at £1 = ₹110.18 (ECB, Tue 1 Dec)"
    assert [(p.label, p.fig, p.note) for p in s.hero.parts] == [
        ("Liquid now", gbp(197766), "47 records"),
        ("Fixed term", gbp(78877), "20 pay out at maturity"),
        ("Locked", gbp(901884), "4 homes, 5 pensions, 7 policies, 1 PPF"),
    ]
    assert s.by_kind is not None
    assert [(b.label, b.fig, b.share_text) for b in s.by_kind][1] == ("Pensions", gbp(202962), "17.2%")
    assert s.methods is not None
    assert s.methods.aside == "36 records take one"
    assert [(r.title, r.note) for r in s.maturing.rows[:2]] == [
        ("Term Deposit 2 yr (7.6%) · Post Office", "Thu 10 Dec · Mani · MyPaisa asks then"),
        ("Fixed-rate saver · Nationwide", "Mon 14 Dec · Mashu · MyPaisa asks then"),
    ]
    assert s.maturing.rows[0].fig == Fig(amount=Decimal(490576), currency="INR")
    assert s.maturing.rows[0].sub == gbp(4452)
    assert (s.maturing.rows[1].fig, s.maturing.rows[1].sub_text) == (gbp(10460), "at maturity")
    assert s.whose is not None
    assert [(m.label, m.fig, m.note) for m in s.whose.members] == [
        ("Akash", gbp(692887), "58.8% · their own, and their share of each joint record"),
        ("Mashu", gbp(379326), "32.2% · their own, and their share of each joint record"),
        ("Mani", gbp(106314), "9.0% · their own, and their share of each joint record"),
    ]
    assert [(p.label, p.fig, p.note) for p in s.whose.places] == [
        ("United Kingdom", gbp(699306), "59.3% · 16 records"),
        ("India", gbp(479221), "40.7% · 71 records · ₹5,28,00,620"),
    ]


def test_ma217_ac1_what_matures_next_names_a_policys_sum_assured_and_a_deposits_rate() -> None:
    rows = {r.id: r for r in page(filters=AssetFilters(kind="deposits")).summary.maturing.rows}
    assert (rows["lic"].note, rows["lic"].sub_text) == (
        "Fri 28 Mar 2031 · Mashu · premium ₹42,000 a year",
        "sum assured",
    )
    assert (rows["ppf"].note, rows["ppf"].sub_text) == ("Mon 31 Mar 2031 · Akash · 7.1%", "today")


def test_ma217_s5_needs_a_look_lists_valuations_and_what_matures_this_month_only() -> None:
    look = page().summary.look
    assert look is not None
    assert [(r.title, r.note, r.to) for r in look] == [
        ("Home, Reading", "Valuation due Sun 6 Dec · Joint · UK", RecordTo(record="home")),
        ("Flat, Pune", "Valuation overdue since Wed 15 Jul · Joint · India", RecordTo(record="pune")),
        (
            "2 deposits mature this month",
            "Post Office Thu 10 Dec and Nationwide Mon 14 Dec · MyPaisa asks on the day",
            KindTo(kind="deposits"),
        ),
    ]


def test_ma217_ac6_dollars_and_euros_are_the_pound_total_converted() -> None:
    a = v5_assets()
    for currency in ("USD", "EUR"):
        doc = page(currency=currency)
        assert doc.summary.hero.total.amount == convert(Decimal(1178527), "GBP", currency, a.figures.rates)
        assert doc.summary.hero.line.startswith(f"UK and India, in {'dollars' if currency == 'USD' else 'euros'} at £1")
        assert sum_of([g.total.amount for g in doc.groups]) == doc.summary.hero.total.amount
    inr = page(currency="INR")
    assert inr.summary.whose is not None
    assert inr.summary.whose.places[1].note == "40.7% · 71 records"  # in rupees the rupees go unsaid


# ---------- the views ----------


def test_ma217_ac6_a_members_view_is_theirs_with_their_share_of_each_joint_record() -> None:
    mashu = page("mashu")
    assert mashu.head == "Mashu · 21 assets in the UK and India"
    assert mashu.summary.hero.over == "What Mashu owns"
    assert mashu.summary.hero.line.endswith(". Joint records at Mashu\u2019s share of each.")
    assert mashu.summary.whose is not None
    assert (mashu.summary.whose.title, mashu.summary.whose.members) == ("Where", ())
    assert mashu.summary.whose.foot == (
        "A joint record counts at this member\u2019s share: 12 joint records, each at its own share. The "
        "household\u2019s view "
        "shows them whole."
    )
    household = page().summary.whose
    assert household is not None
    assert mashu.summary.hero.total == household.members[1].fig  # the same figure in both places
    me = page("akash")
    assert (me.head, me.summary.hero.over) == ("Me · 50 assets in the UK and India", "What I own")
    assert me.summary.hero.line.endswith(". Joint records at your share of each.")


def test_ma217_ac6_a_view_without_a_tab_is_the_household() -> None:
    doc = page("akash", who="mashu")
    assert doc.head == "87 assets in the UK and India"
    assert (doc.admin, doc.admin_name) == (False, "Akash")
    assert page("no_such_member").head == "87 assets in the UK and India"


def test_ma217_ac6_every_view_adds_up_in_every_currency() -> None:
    for view in VIEWS:
        for currency in CURRENCIES:
            doc = page(view, currency)
            assert sum_of([g.total.amount for g in doc.groups]) == doc.summary.hero.total.amount
            assert sum_of([p.fig.amount for p in doc.summary.hero.parts if p.fig]) == doc.summary.hero.total.amount


# ---------- the filters ----------


def test_ma217_ac1_a_filter_shows_what_matches_and_says_so() -> None:
    doc = page(filters=AssetFilters(kind="deposits"))
    assert (doc.matching, doc.summary.hero.over, doc.summary.hero.under) == (
        "30 of 87 records",
        "Matching · 30 of 87 records",
        "Deposits",
    )
    assert doc.summary.hero.line == "In pounds at £1 = ₹110.18 (ECB, Tue 1 Dec)"
    assert doc.summary.foot == (
        "Filters only change the view. Clear them to see all 87 records again; nothing here changes a record."
    )
    assert (doc.summary.methods, doc.summary.by_kind, doc.summary.whose, doc.summary.look) == (None, None, None, None)
    assert [g.id for g in doc.groups] == ["deposits"]
    assert doc.menus[0].value_label == "Deposits"


def test_ma217_ac1_a_kinds_periods_add_up_to_the_kind_with_a_last_group_with_no_day() -> None:
    doc = page(filters=AssetFilters(kind="deposits"))
    assert doc.periods is not None
    assert [(p.id, p.label, p.count) for p in doc.periods] == [
        ("m0", "This month, December 2026", 2),
        ("q2027-2", "Apr to Jun 2027", 6),
        ("q2027-3", "Jul to Sep 2027", 3),
        ("y2028", "2028", 5),
        ("later", "2029 and later", 12),
        ("none", "No maturity day", 2),
    ]
    assert sum_of([p.total.amount for p in doc.periods]) == doc.summary.hero.total.amount
    assert page(filters=AssetFilters(kind="cash")).periods is None


def test_ma217_ac1_held_in_one_other_currency_the_hero_shows_it_beside() -> None:
    doc = page(filters=AssetFilters(country="IN"))
    assert doc.summary.hero.alt is not None
    assert doc.summary.hero.alt.currency == "INR"
    assert doc.summary.hero.line.startswith("Held in rupees; the total is in pounds at £1 = ₹110.18")
    assert page(currency="INR", filters=AssetFilters(country="IN")).summary.hero.alt is None


def test_ma217_ac1_filters_that_match_nothing_say_why() -> None:
    doc = page(filters=AssetFilters(kind="pensions", country="IN", matures="year"))
    assert doc.groups == ()
    assert doc.no_match is not None
    assert doc.no_match.line == "No record is both Pensions, held in India and maturing within a year."
    assert doc.no_match.text == (
        "Kind is Pensions, Country is India and Matures is Within a year. The filters only change the view; nothing "
        "here changes a record."
    )
    assert [p.note for p in doc.summary.hero.parts] == ["none", "none", "none"]
    one = page(filters=AssetFilters(country="UK", matures="none"))
    assert one.no_match is None
    assert one.summary.hero.under == "UK · nothing matures or unlocks"


def test_ma217_ac1_the_menus_count_every_choice() -> None:
    kind, country, matures = page().menus
    assert [(o.id, o.count) for o in kind.options] == [
        ("all", 87),
        ("property", 5),
        ("pensions", 5),
        ("investments", 30),
        ("deposits", 30),
        ("cash", 17),
    ]
    assert [(o.id, o.count) for o in country.options] == [("all", 87), ("UK", 16), ("IN", 71)]
    assert [(o.id, o.count, o.sub) for o in matures.options] == [
        ("any", 87, None),
        ("year", 11, "by Thu 2 Dec 2027"),
        ("five", 11, "by Tue 2 Dec 2031"),
        ("later", 11, "5 pensions, at 57 and 60"),
        ("none", 54, "nothing matures or unlocks"),
    ]
    assert page(filters=AssetFilters(country="IN")).menus[1].value_label == "India"
    assert page(filters=AssetFilters(matures="five")).menus[2].value_label == "1 to 5 years"


# ---------- a household with few records, or none ----------


def household_of(a: AssetFigures, holdings: tuple[Holding, ...]) -> AssetFigures:
    return a.model_copy(update={"figures": a.figures.model_copy(update={"holdings": holdings})})


def test_ma217_ac1_up_to_twelve_records_are_listed_with_no_kinds_to_open() -> None:
    a = v5_assets()
    three = household_of(a, tuple(h for h in a.figures.holdings if h.record.record_id in {"home", "ppfas", "nps_1"}))
    doc = page(a=three)
    assert doc.few is not None
    assert doc.few.title == "Three records, so no kinds to open"
    assert doc.few.text == (
        f"Up to {FEW} records the page lists them all, as here. From {FEW + 1} it opens on its kinds. New records are "
        "added in the chat."
    )
    one = household_of(a, (holding_of("ppfas"),))
    doc = page(a=one)
    assert doc.few is not None
    assert doc.few.title == "One record, so no kinds to open"
    assert doc.head == "1 asset in India"
    assert doc.summary.whose is not None
    assert doc.summary.whose.places[0].fig == gbp(0)
    uk = page(a=household_of(a, (holding_of("home"),)))
    assert uk.head == "1 asset in the UK"


def test_ma217_ac1_an_empty_household_says_so() -> None:
    doc = page(a=household_of(v5_assets(), ()))
    assert (doc.empty, doc.head, doc.groups, doc.few) == (True, "No assets yet", (), None)
    assert doc.summary.hero.total == gbp(0)
    assert doc.summary.methods is None


# ---------- the kind line ----------


def held(a: AssetFigures, *record_ids: str) -> list[Held]:
    out: list[Held] = []
    for record_id in record_ids:
        h = holding_of(record_id, a)
        g = growth_of(h, a.history[record_id], a.settings)
        out.append(Held(h, Decimal(1), h.state.value.amount, ZERO, ZERO, g))
    return out


def test_ma217_q4c_the_methods_count_is_kept_whole_when_it_starts_the_line() -> None:
    a = v5_assets()
    items = held(a, "ppfas", "mutual_fund_1", "share_2")
    unsolved = items[0].growth._replace(rate_pct=None)
    items[2] = items[2]._replace(growth=unsolved)
    assert kind_line(a, "investments", items) == "1 from pay-ins · 1 at the default · 1 not worked out"
    pune = held(a, "pune", "ppfas")
    assert kind_line(a, "investments", pune) == "Flat, Pune\u2019s valuation is overdue · 1 from pay-ins"
    pune[1] = pune[1]._replace(growth=unsolved)
    assert kind_line(a, "investments", pune) == "Flat, Pune\u2019s valuation is overdue · 1 not worked out"


def test_ma217_ac1_the_kind_line_words_each_case() -> None:
    a = v5_assets()
    assert kind_line(a, "property", held(a, "home")) == "Home, Reading\u2019s valuation is due Sun 6 Dec"
    assert kind_line(a, "property", held(a, "home", "pune")) == "Flat, Pune\u2019s valuation is overdue · 1 in India"
    assert kind_line(a, "pensions", held(a, "sipp_asha", "pension_arun")) == "2 at the default · All unlock at 57"
    assert kind_line(a, "pensions", held(a, "nps_1")) == "1 at the default · Unlock at 60"
    assert kind_line(a, "cash", held(a, "savings_account_1")) == "Ready today · In India"
    home = held(a, "home")[0]
    undated = home.holding.state.model_copy(
        update={"attrs": {k: v for k, v in home.holding.state.attrs.items() if k != "valuation_due"}}
    )
    plain = home._replace(holding=home.holding.model_copy(update={"state": undated}))
    assert kind_line(a, "property", [plain]) == "In the UK"
    assert kind_line(a, "property", [plain, plain]) == "All in the UK"
    assert kind_line(a, "property", held(a, "pune", "pune")) == "2 valuations are overdue · All in India"


# ---------- the words that travel with a share ----------


def test_ma217_ac1_a_share_with_a_word_is_said_by_it() -> None:
    assert [share_noun(Decimal(p)) for p in ("50", "25", "20", "75", "74.51")] == [
        "half",
        "quarter",
        "fifth",
        "three quarters",
        "74.51%",
    ]
    assert share_noun(Decimal("33.333333")) == "third"
    assert share_word(Decimal("66.67")) == "two thirds"
    assert share_word(Decimal("33.34")) == "a third"
    assert share_word(Decimal(10)) == "10%"


def test_ma217_ac1_whose_a_record_is_with_its_real_split() -> None:
    a = v5_assets()

    def owners(*shares: tuple[str, str]) -> tuple[Owner, ...]:
        return tuple(Owner(member=m, share_pct=Decimal(p)) for m, p in shares)

    assert whose_split(a, owners(("akash", "100"))) == "Akash\u2019s"
    assert whose_split(a, owners(("akash", "50"), ("mashu", "50"))) == "Akash and Mashu, half each"
    assert whose_split(a, owners(("akash", "74.51"), ("mashu", "25.49"))) == "Akash 74.51% and Mashu 25.49%"


def test_ma217_ac1_a_share_of_the_total_keeps_its_tenth() -> None:
    assert pct_text(Decimal("0.09")) == "9.0%"
    assert pct_text(Decimal("0.58795")) == "58.8%"
    assert pct_text(ZERO) == "0.0%"


# ---------- periods and maturities ----------


def test_ma217_ac1_the_period_a_day_falls_in() -> None:
    today = "2026-12-02"
    assert period_of("2026-12-10", today) == ("m0", "This month, December 2026", "Dec 2026")
    assert period_of("2026-11-30", today) == ("past", "Was due before December 2026", "Before Dec 2026")  # MA-491
    assert period_of("2027-01-15", today) == ("q2027-1", "Jan to Mar 2027", "Jan to Mar 2027")
    assert period_of("2027-11-15", today).label == "Oct to Dec 2027"
    assert period_of("2028-06-01", today) == ("y2028", "2028", "2028")
    assert period_of("2031-03-28", today) == ("later", "2029 and later", "2029 and later")
    assert period_of("2026-11-01", "2026-10-15").label == "Nov to Dec 2026"  # a quarter begun starts next month
    assert period_of("2026-12-01", "2026-11-15").label == "Dec 2026"


def test_ma217_ac1_when_a_record_matures() -> None:
    today = "2026-12-02"
    assert matures_of(holding_of("saver"), today) == "year"
    assert matures_of(holding_of("sbi_fd"), today) == "five"
    assert matures_of(holding_of("ppf"), today) == "five"
    assert matures_of(holding_of("nps_1"), today) == "later"
    assert matures_of(holding_of("home"), today) == "none"


@pytest.mark.parametrize(("today", "by"), [("2028-02-29", "by Thu 1 Mar 2029"), ("2026-12-02", "by Thu 2 Dec 2027")])
def test_ma217_ac1_a_year_on_from_29_february_is_1_march_as_the_calendar_reads_it(today: str, by: str) -> None:
    a = v5_assets()
    moved = a.model_copy(update={"figures": a.figures.model_copy(update={"today": date.fromisoformat(today)})})
    assert page(a=moved).menus[2].options[1].sub == by


# ---------- MA-446: the chart at the top, a bar you tap (option A) ----------

FIGURE = re.compile(r"[0-9£₹$€]")
ADDING_UP = frozenset({"Whose", "Where", "By kind"})  # the panel lists whose lines add up to their part


def chart_of(doc: AssetsPage) -> PartsChart:
    assert doc.summary.chart is not None
    return doc.summary.chart


def switch_of(chart: PartsChart, switch_id: str) -> PartSwitch:
    (found,) = [s for s in chart.switches if s.id == switch_id]
    return found


def part_of(s: PartSwitch, part_id: str) -> ChartPart:
    (found,) = [p for p in s.parts if p.id == part_id]
    return found


def list_of(p: ChartPart, title: str) -> PartList:
    (found,) = [x for x in p.lists if x.title == title]
    return found


def figures(lines: Sequence[PartLine]) -> list[tuple[str, int]]:
    return [(x.label, int(x.fig.amount)) for x in lines if x.fig is not None]


@pytest.mark.parametrize("currency", CURRENCIES)
@pytest.mark.parametrize("view", VIEWS)
def test_ma446_every_switch_adds_up_to_the_whole_in_both_currencies_and_its_shares_to_one(
    view: str, currency: Currency
) -> None:
    """Each switch's parts add up to the page's total, and their `alt` to the hero's figure beside it, by largest
    remainder; their shares add up to 1; and each panel's Whose, Where and By kind lines add up to their part."""
    doc = page(view, currency)
    hero = doc.summary.hero
    assert hero.alt is not None
    assert hero.alt.currency == ("GBP" if currency == "INR" else "INR")
    for s in chart_of(doc).switches:
        assert sum_of([p.fig.amount for p in s.parts]) == hero.total.amount, (view, currency, s.id)
        assert sum_of([p.alt.amount for p in s.parts if p.alt is not None]) == hero.alt.amount, (view, currency, s.id)
        assert all(p.alt is not None and p.alt.currency == hero.alt.currency for p in s.parts)
        assert abs(sum_of([p.share for p in s.parts]) - 1) < Decimal("1e-50"), (view, currency, s.id)
        for p in s.parts:
            for x in p.lists:
                if x.title in ADDING_UP:
                    assert sum(n for _, n in figures(x.lines)) == p.fig.amount, (view, currency, p.id, x.title)


@pytest.mark.parametrize("currency", CURRENCIES)
@pytest.mark.parametrize("view", VIEWS)
def test_ma446_the_kind_switch_is_the_summarys_by_kind(view: str, currency: Currency) -> None:
    doc = page(view, currency)
    assert doc.summary.by_kind is not None
    kinds = switch_of(chart_of(doc), "kind").parts
    assert [(p.id, p.label, p.tone, p.fig, p.share, p.share_text) for p in kinds] == [
        (k.id, k.label, k.tone, k.fig, k.share, k.share_text) for k in doc.summary.by_kind
    ]


def test_ma446_the_owner_switch_is_whose_and_wheres_members() -> None:
    doc = page()
    assert doc.summary.whose is not None
    owners = switch_of(chart_of(doc), "owner").parts
    assert [(p.label, p.fig) for p in owners] == [(m.label, m.fig) for m in doc.summary.whose.members]


@pytest.mark.parametrize("currency", CURRENCIES)
@pytest.mark.parametrize("view", ["akash", "mashu", "mani"])
def test_ma446_the_owner_switch_is_only_in_the_households_view(view: str, currency: Currency) -> None:
    doc = page(view, currency)
    assert [s.id for s in chart_of(doc).switches] == ["kind"]
    assert all(x.title != "Whose" for p in chart_of(doc).switches[0].parts for x in p.lists)
    assert [s.id for s in chart_of(page(HOUSEHOLD_VIEW, currency)).switches] == ["kind", "owner"]


@pytest.mark.parametrize("currency", CURRENCIES)
@pytest.mark.parametrize("view", VIEWS)
def test_ma446_with_amounts_hidden_a_switch_carries_no_figure(view: str, currency: Currency) -> None:
    for s in chart_of(page(view, currency)).switches:
        assert not FIGURE.search(s.hidden), s.hidden
        assert FIGURE.search(s.line), s.line


def test_ma446_the_kind_switch_has_the_boards_words_and_figures() -> None:
    """The board's Browser · Assets charts · Option A · Light, on household-v5: Property's part and its panel."""
    doc = page()
    assert doc.summary.hero.alt == Fig(amount=Decimal(129850155), currency="INR")
    chart = chart_of(doc)
    assert (chart.title, chart.of, chart.foot) == ("What it is made of", "of what we own", None)
    kinds = switch_of(chart, "kind")
    assert (kinds.label, kinds.line, kinds.hidden) == ("Kind", "£1,178,527, by kind.", "What we own, by kind.")
    assert [(p.label, p.sub, int(p.fig.amount), p.share_text) for p in kinds.parts] == [
        ("Property", "5 homes", 654913, "55.6%"),
        ("Pensions", "5 pensions", 202962, "17.2%"),
        ("Investments", "30 funds and shares", 176058, "14.9%"),
        ("Deposits", "30 fixed terms", 122886, "10.4%"),
        ("Cash", "17 accounts and pots", 21708, "1.8%"),
    ]
    prop = part_of(kinds, "property")
    assert (prop.head, prop.alt, prop.to, prop.open) == (
        "5 homes · of what we own",
        Fig(amount=Decimal(72158384), currency="INR"),
        KindTo(kind="property"),
        "Open Property",
    )
    assert [(x.title, x.kind) for x in prop.lists] == [("Whose", "fact"), ("Where", "fact"), ("Largest first", "rows")]
    assert figures(list_of(prop, "Whose").lines) == [("Akash", 325719), ("Mashu", 293306), ("Mani", 35888)]
    assert figures(list_of(prop, "Where").lines) == [("UK", 415000), ("India", 239913)]
    largest = list_of(prop, "Largest first").lines
    assert [(x.label, x.note, x.fig, x.alt, x.to) for x in largest] == [
        ("Home, Reading", "Joint · UK", gbp(415000), None, RecordTo(record="home")),
        (
            "Flat, Pune",
            "Joint · India",
            Fig(amount=Decimal(11000000), currency="INR"),
            gbp(99837),
            RecordTo(record=largest[1].to.record if largest[1].to else ""),
        ),
        (
            "Flat, Tattvam",
            "Joint · India",
            Fig(amount=Decimal(8450000), currency="INR"),
            gbp(76693),
            RecordTo(record=largest[2].to.record if largest[2].to else ""),
        ),
    ]
    cash = part_of(kinds, "cash")
    assert figures(list_of(cash, "Where").lines) == [("UK", 12681), ("India", 9027)]


def test_ma446_the_owner_switch_has_the_boards_words_and_figures() -> None:
    """The board's Browser · Assets charts, phone · Option A · Dark: each owner, their kinds, and their view's button;
    "their", never a pronoun picked by a name."""
    owners = switch_of(chart_of(page()), "owner")
    assert (owners.label, owners.line, owners.hidden) == ("Owner", "£1,178,527, by owner.", "What we own, by owner.")
    assert [(p.label, int(p.fig.amount), p.share_text, p.tone) for p in owners.parts] == [
        ("Akash", 692887, "58.8%", "c1"),
        ("Mashu", 379326, "32.2%", "c2"),
        ("Mani", 106314, "9.0%", "c3"),
    ]
    akash = part_of(owners, "akash")
    assert (akash.sub, akash.head) == ("their own, and their share of each joint record",) * 2
    assert (akash.alt, akash.to, akash.open) == (
        Fig(amount=Decimal(76342344), currency="INR"),
        ViewTo(view="akash"),
        "See Akash\u2019s view",
    )
    assert figures(list_of(part_of(owners, "mani"), "By kind").lines) == [
        ("Property", 35888),
        ("Deposits", 64177),
        ("Cash", 6249),
    ]
    words = " ".join(every_text(chart_of(page())))
    assert not re.search(r"\b(her|his|she|he|him)\b", words)


def test_ma446_an_owners_button_is_there_only_when_the_reader_has_their_tab() -> None:
    a = v5_assets()
    reader = reader_for("mashu", a)
    owners = switch_of(chart_of(page(who="mashu", a=a)), "owner").parts
    assert [(p.id, p.to is not None, p.open is not None) for p in owners] == [
        (p.id, p.id in reader.tabs, p.id in reader.tabs) for p in owners
    ]
    assert any(p.to is None for p in owners)


def test_ma446_on_a_rupee_page_the_figure_beside_is_in_pounds() -> None:
    doc = page(currency="INR")
    assert doc.summary.hero.alt == gbp(1178527)
    prop = part_of(switch_of(chart_of(doc), "kind"), "property")
    assert (prop.fig, prop.alt) == (Fig(amount=Decimal(72158384), currency="INR"), gbp(654913))
    assert switch_of(chart_of(doc), "kind").line == "₹12,98,50,155, by kind."


def test_ma446_a_members_view_splits_their_share_by_kind() -> None:
    doc = page("mashu")
    chart = chart_of(doc)
    assert chart.of == "of what Mashu owns"
    kinds = switch_of(chart, "kind")
    assert kinds.hidden == "What Mashu owns, by kind."
    assert sum_of([p.fig.amount for p in kinds.parts]) == doc.summary.hero.total.amount == 379326
    assert [x.title for x in kinds.parts[0].lists] == ["Where", "Largest first"]


def test_ma446_the_chart_is_there_exactly_when_by_kind_is() -> None:
    assert page().summary.chart is not None
    filtered = page(filters=AssetFilters(kind="deposits"))
    assert (filtered.summary.by_kind, filtered.summary.chart) == (None, None)
    empty = page(a=household_of(v5_assets(), ()))
    assert empty.summary.by_kind == ()
    assert [(s.id, s.parts) for s in chart_of(empty).switches] == [("kind", ()), ("owner", ())]


def test_ma446_a_filtered_hero_keeps_its_one_currency_beside() -> None:
    """The figure beside a filtered total stays what it was (MA-217): the one currency the matches are held in."""
    doc = page(filters=AssetFilters(country="IN"))
    assert doc.summary.hero.alt is not None
    assert doc.summary.hero.alt.currency == "INR"


# ---------- MA-488: a part is never given what belongs to somewhere, or someone, that has no line ----------


def worth_of(a: AssetFigures, keep: Callable[[Holding], bool], view: str = HOUSEHOLD_VIEW) -> Decimal:
    """What the assets `keep` keeps come to in pounds at `view`'s share, added up here, unrounded."""
    rates = a.figures.rates
    kept = [x for x in assets_of(a.figures) if keep(x)]
    return sum_of([WIDE.multiply(gbp_of(x, rates), weight(x.record.owners, view)) for x in kept])


def test_ma488_what_is_held_in_a_third_country_is_not_given_to_the_two_that_are_listed() -> None:
    a = v5_assets()
    moved = next(x for x in assets_of(a.figures) if x.record.kind == "property" and x.record.country == "IN")
    abroad = moved.model_copy(update={"record": moved.record.model_copy(update={"country": "AE"})})
    a = household_of(a, tuple(abroad if x is moved else x for x in a.figures.holdings))
    summary = page(a=a).summary
    assert summary.whose is not None
    for split, country in zip(summary.whose.places, ("GB", "IN"), strict=True):
        assert abs(split.fig.amount - worth_of(a, lambda x, c=country: x.record.country == c)) < 1, split.label


def test_ma488_a_viewers_part_of_a_kind_is_not_given_to_the_members_listed() -> None:
    a = v5_assets()
    members = tuple(
        m.model_copy(update={"role": Role.VIEWER}) if m.member_id == "mani" else m for m in a.figures.members
    )
    a = a.model_copy(update={"figures": a.figures.model_copy(update={"members": members})})
    of_mani = 0
    for part in switch_of(chart_of(page(a=a)), "kind").parts:
        lines = {x.label: x.fig for x in part.lists[0].lines}
        assert part.lists[0].title == "Whose"
        assert "Mani" not in lines
        of_kind = [x for x in assets_of(a.figures) if kind_of(x) == part.id]
        of_mani += any(weight(x.record.owners, "mani") > 0 for x in of_kind)
        for member in ("akash", "mashu"):
            fig = lines.get(member.title())
            theirs = worth_of(a, lambda x, kind=part.id: kind_of(x) == kind, member)
            assert abs((fig.amount if fig else ZERO) - theirs) < 1, (part.id, member)
    assert of_mani > 0  # or there is nothing to have been given away
