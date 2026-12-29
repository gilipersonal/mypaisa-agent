"""MA-388: Home's Overview composed from household-v5 (home-slice-design §6.4): the hero and the seven cards, the five
the stub still draws held, the views the reader has, and every word the stub writes (`overview.ts`). The parity gate
(`tests/golden/`) compares every view and currency with the stub's whole document; these prove each card's rules."""

from datetime import date
from decimal import Decimal
from typing import cast

from pydantic import BaseModel

from mypaisa_agent.domain.access import tabs
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, HouseholdFigures, Reader
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import (
    DuePart,
    Fig,
    MetersPart,
    Overview,
    RowsPart,
    RunoffPart,
    StackItem,
    StackPart,
    TextPart,
    WealthCard,
)
from mypaisa_agent.wealth.home import (
    FOOT,
    HELD_CARDS,
    compose_overview,
    country_short,
    held_card,
    resolve_view,
    views_of,
)
from mypaisa_agent.wealth.rounding import WIDE
from tests.unit.test_wealth_totals import emptied, v5_figures, without_its_bill

H = v5_figures()
CURRENCIES: tuple[Currency, ...] = ("GBP", "INR", "USD", "EUR")


def reader_for(h: HouseholdFigures, member_id: str) -> Reader:
    (member,) = [m for m in h.members if m.member_id == member_id]
    return Reader(member=member, tabs=tabs(member, h.members))


AKASH = reader_for(H, "akash")  # the household's owner: every tab
MASHU = reader_for(H, "mashu")  # a member who shares nothing, as no one else does: her own tab only


def overview(view: str = HOUSEHOLD_VIEW, currency: Currency = "GBP", who: Reader = AKASH) -> Overview:
    return compose_overview(H, who, view, currency)


def cards(doc: Overview) -> list[list[list[str]]]:
    return [[[card.id for card in column] for column in row.columns] for row in doc.rows]


def card(doc: Overview, card_id: str) -> WealthCard:
    (found,) = [c for row in doc.rows for column in row.columns for c in column if c.id == card_id]
    return found


def figs(doc: Overview) -> list[Fig]:
    """Every figure in the document, at any depth."""
    found: list[Fig] = []

    def walk(value: object) -> None:
        if isinstance(value, Fig):
            found.append(value)
        elif isinstance(value, BaseModel):
            for name in type(value).model_fields:
                walk(getattr(value, name))
        elif isinstance(value, tuple):
            for item in cast("tuple[object, ...]", value):
                walk(item)

    walk(doc)
    return found


# ---------- the layout, the head and the foot ----------


def test_ma388_ac1_the_overview_is_the_hero_and_seven_cards_with_the_stubs_five_held() -> None:
    doc = overview()
    assert cards(doc) == [
        [["own-owe"]],
        [["cash-flow", "by-country", "by-member"], ["liquidity", "due", "runoff"]],
        [["maturing"], ["largest"]],
    ]
    for held in ("cash-flow", "due"):
        assert card(doc, held) == held_card(held) == WealthCard(id=held, title="", aside="", parts=())
    assert HELD_CARDS == ("due", "cash-flow", "moved", "saving", "invested-owed")
    own_owe = card(doc, "own-owe")
    assert own_owe.title == "What we own and owe"
    assert own_owe.parts[0].model_dump() == {"kind": "ownowe", "view": "household", "currency": "GBP"}


def test_ma388_ac1_a_members_view_has_no_by_member_card() -> None:
    assert cards(overview("mashu")) == [
        [["own-owe"]],
        [["cash-flow", "by-country"], ["liquidity", "due", "runoff"]],
        [["maturing"], ["largest"]],
    ]


def test_ma388_ac1_the_head_and_foot_never_say_illustrative_figures() -> None:
    for view in (HOUSEHOLD_VIEW, "akash", "mashu", "mani"):
        doc = overview(view)
        assert "Illustrative" not in doc.head
        assert "Illustrative" not in doc.foot
    assert overview().head == "Household · Wed 2 Dec"
    assert overview("akash").head == "Me · Wed 2 Dec"
    assert overview("mani").head == "Mani · Wed 2 Dec"
    assert overview().foot == FOOT == "Figures from the engine and the price registry; nothing here can trade."


# ---------- the views ----------


def test_ma388_ac3_the_views_are_the_readers_tabs() -> None:
    assert [(v.id, v.label) for v in views_of(H, AKASH)] == [
        ("household", "Household"),
        ("akash", "Me"),
        ("mashu", "Mashu"),
        ("mani", "Mani"),
    ]
    assert [(v.id, v.label) for v in views_of(H, MASHU)] == [("household", "Household"), ("mashu", "Me")]
    guest = Reader(member=Member(member_id="guest", role=Role.VIEWER), tabs=("mani",))
    assert [(v.id, v.label) for v in views_of(H, guest)] == [("household", "Household"), ("mani", "Mani")]


def test_ma388_ac3_a_view_without_a_tab_is_answered_for_the_household() -> None:
    assert resolve_view(MASHU, "akash") == HOUSEHOLD_VIEW
    assert resolve_view(MASHU, "nobody") == HOUSEHOLD_VIEW
    assert resolve_view(MASHU, "mashu") == "mashu"
    assert resolve_view(AKASH, "mani") == "mani"
    refused = overview("akash", who=MASHU)
    assert refused.view == HOUSEHOLD_VIEW
    assert refused.head == "Household · Wed 2 Dec"
    assert refused == overview(HOUSEHOLD_VIEW, who=MASHU)


def test_ma388_ac3_every_view_and_currency_composes_whole_figures() -> None:
    for view in (HOUSEHOLD_VIEW, "akash", "mashu", "mani"):
        for currency in CURRENCIES:
            doc = overview(view, currency)
            assert (doc.view, doc.currency, doc.empty, doc.masked) == (view, currency, False, False)
            for fig in figs(doc):
                assert fig.amount == fig.amount.to_integral_value()
                assert fig.amount.as_tuple().exponent == 0


# ---------- the hero ----------


def test_ma388_ac2_the_hero_is_net_worth_across_the_records_at_the_days_rate() -> None:
    hero = overview().hero
    assert hero.over == "Net worth · Wed 2 Dec"
    assert hero.net == Fig(amount=Decimal(859224), currency="GBP")
    assert hero.line == "Across 97 records in the UK and India"
    assert hero.rate == "£1 = ₹110.18 · ECB reference rate, Tue 1 Dec · prices at the Tue 1 Dec close"
    assert overview(currency="EUR").hero.net == Fig(amount=Decimal(1005292), currency="EUR")
    assert overview(currency="INR").hero.rate.startswith("£1 = ₹110.18 · ")
    assert overview(currency="USD").hero.rate.startswith("£1 = $1.2485 · ")
    assert overview(currency="EUR").hero.rate.startswith("£1 = €1.17 · ")
    assert overview("mani").hero.line == "Across 30 records in the UK and India"  # the places are the household's


def test_ma388_ac2_the_hero_names_the_one_country_and_leaves_out_a_close_it_does_not_know() -> None:
    india = H.model_copy(update={"holdings": tuple(x for x in H.holdings if x.record.country == "IN")})
    uk = H.model_copy(update={"holdings": tuple(x for x in H.holdings if x.record.country == "GB")})
    assert compose_overview(india, AKASH, HOUSEHOLD_VIEW, "GBP").hero.line.endswith(" in India")
    assert compose_overview(uk, AKASH, HOUSEHOLD_VIEW, "GBP").hero.line.endswith(" in the UK")
    no_close = H.model_copy(update={"rates": H.rates.model_copy(update={"prices_close": None})})
    assert compose_overview(no_close, AKASH, HOUSEHOLD_VIEW, "GBP").hero.rate == (
        "£1 = ₹110.18 · ECB reference rate, Tue 1 Dec"
    )


# ---------- the cards ----------


def test_ma388_ac2_by_country_splits_net_worth_and_counts_what_is_held_where() -> None:
    by_country = card(overview(), "by-country")
    assert by_country.aside == "in pounds"
    (meters,) = by_country.parts
    assert isinstance(meters, MetersPart)
    uk, india = meters.items
    assert (uk.label, uk.fig.amount, uk.note, uk.aria) == (
        "United Kingdom",
        437950,
        "51% · 16 assets, 7 debts, held in pounds",
        "United Kingdom 51%",
    )
    assert (india.label, india.fig.amount, india.note) == ("India", 421274, "49% · 71 assets, 3 debts, held in rupees:")
    assert india.note_fig == Fig(amount=Decimal(46415969), currency="INR")
    assert uk.share is not None
    assert india.share is not None
    assert uk.share + india.share == 1
    in_rupees = card(overview(currency="INR"), "by-country").parts[0]
    assert isinstance(in_rupees, MetersPart)
    assert in_rupees.items[1].note.endswith("held in rupees")
    assert in_rupees.items[1].note_fig is None
    assert in_rupees.items[1].fig.amount == 46415969
    mani = card(overview("mani"), "by-country").parts[0]
    assert isinstance(mani, MetersPart)
    assert mani.items[0].note == "0% · 0 assets, 0 debts, held in pounds"
    one = H.model_copy(update={"holdings": tuple(x for x in H.holdings if x.record.record_id in {"home", "mortgage"})})
    loan = card(compose_overview(one, AKASH, HOUSEHOLD_VIEW, "GBP"), "by-country").parts[0]
    assert isinstance(loan, MetersPart)
    assert loan.items[0].note == "100% · 1 asset, 1 loan, held in pounds"


def test_ma388_ac2_by_member_names_each_member_and_the_joint_records() -> None:
    by_member = card(overview(), "by-member")
    meters, words = by_member.parts
    assert isinstance(meters, MetersPart)
    assert isinstance(words, TextPart)
    assert [(m.label, m.fig.amount, m.aria) for m in meters.items] == [
        ("Akash", 492880, "Akash 57%"),
        ("Mashu", 260030, "Mashu 30%"),
        ("Mani", 106314, "Mani 12%"),
    ]
    assert meters.items[0].note == "57% · their own records and their share of the joint ones"
    assert words.text == (
        "Joint, by share: Home, Reading, 50% each; Mortgage · Nationwide, 50% each; Flat, Pune, 50% each; "
        "and 10 more records."
    )
    in_euros = card(overview(currency="EUR"), "by-member").parts[0]
    assert isinstance(in_euros, MetersPart)
    assert sum(m.fig.amount for m in in_euros.items) == 1005292


def test_ma388_ac2_by_member_leaves_out_a_viewer_and_says_when_nothing_is_joint() -> None:
    guest = Member(member_id="guest", role=Role.VIEWER, display_name="Guest")
    with_guest = H.model_copy(update={"members": (*H.members, guest)})
    meters = card(compose_overview(with_guest, AKASH, HOUSEHOLD_VIEW, "GBP"), "by-member").parts[0]
    assert isinstance(meters, MetersPart)
    assert [m.label for m in meters.items] == ["Akash", "Mashu", "Mani"]
    solo = H.model_copy(update={"holdings": tuple(x for x in H.holdings if len(x.record.owners) == 1)})
    words = card(compose_overview(solo, AKASH, HOUSEHOLD_VIEW, "GBP"), "by-member").parts[1]
    assert isinstance(words, TextPart)
    assert words.text == "No joint records: each is one member\u2019s."
    two = H.model_copy(
        update={"holdings": tuple(x for x in H.holdings if x.record.record_id in {"home", "pune", "cash_2"})}
    )
    words = card(compose_overview(two, AKASH, HOUSEHOLD_VIEW, "GBP"), "by-member").parts[1]
    assert isinstance(words, TextPart)
    assert words.text == "Joint, by share: Home, Reading, 50% each; Flat, Pune, 50% each."


def test_ma388_ac2_liquid_and_locked_names_the_next_payout_and_what_is_locked() -> None:
    liquidity = card(overview(), "liquidity")
    assert liquidity.aside == "77% is locked"
    (stack,) = liquidity.parts
    assert isinstance(stack, StackPart)
    assert stack.aria == "Liquid now 16.8%, fixed term 6.7%, locked 76.5% of what we own"
    liquid, fixed, locked = stack.items
    assert (liquid.fig.amount, liquid.note) == (197766, "47 records: cash, savings, funds and shares")
    assert fixed.note == "20 pay out at maturity; next Term Deposit 2 yr (7.6%) · Post Office,"
    assert fixed.note_fig == Fig(amount=Decimal(490576), currency="INR")
    assert fixed.note_after == "on Thu 10 Dec"
    assert locked.note == "4 homes, 5 pensions that unlock at 57 and 60, 7 policies, and 1 PPF"  # MA-491: an NPS at 60
    assert liquid.fig.amount + fixed.fig.amount + locked.fig.amount == 1178527
    mashus = card(overview("mashu"), "liquidity").parts[0]
    assert isinstance(mashus, StackPart)
    assert mashus.items[1].note == "1 pays out at maturity; next the saver,"  # household-v5's board words (D3)


def test_ma491_the_next_to_pay_out_is_never_one_whose_day_has_gone() -> None:
    on_the_day, after = (
        H.model_copy(update={"today": date(2026, 12, 10)}),
        H.model_copy(update={"today": date(2026, 12, 11)}),
    )

    def fixed(h: HouseholdFigures) -> StackItem:
        (stack,) = card(compose_overview(h, AKASH, HOUSEHOLD_VIEW, "GBP"), "liquidity").parts
        assert isinstance(stack, StackPart)
        return stack.items[1]

    assert fixed(on_the_day).note_after == "on Thu 10 Dec"
    assert fixed(on_the_day).note.startswith("20 pay out at maturity; next ")
    assert fixed(after).note_after == "on Mon 14 Dec"
    assert fixed(after).note.startswith("19 pay out at maturity, 1 was due; next ")
    assert fixed(after).fig == fixed(on_the_day).fig


def test_ma388_ac2_liquid_and_locked_with_nothing_paying_out_or_locked() -> None:
    liquid_only = H.model_copy(
        update={"holdings": tuple(x for x in H.holdings if x.record.record_id in {"cash_2", "share_1"})}
    )
    stack = card(compose_overview(liquid_only, AKASH, HOUSEHOLD_VIEW, "GBP"), "liquidity").parts[0]
    assert isinstance(stack, StackPart)
    assert stack.items[1].note == "0 pay out at maturity"
    assert stack.items[1].note_fig is None
    assert stack.items[2].note == "nothing locked"
    one_each = H.model_copy(
        update={"holdings": tuple(x for x in H.holdings if x.record.record_id in {"home", "pension_arun"})}
    )
    stack = card(compose_overview(one_each, AKASH, HOUSEHOLD_VIEW, "GBP"), "liquidity").parts[0]
    assert isinstance(stack, StackPart)
    assert stack.items[2].note == "one home, and one pension that unlocks at 57"


def test_ma388_ac2_the_runoff_orders_the_loans_by_when_they_end() -> None:
    runoff = card(overview(), "runoff")
    assert (runoff.aside, runoff.aside_fig) == ("in all", Fig(amount=Decimal(319303), currency="GBP"))
    part, cleared = runoff.parts
    assert isinstance(part, RunoffPart)
    assert [(i.id, i.name, i.fig.amount, i.ends, i.aria) for i in part.items] == [
        ("bnpl_1", "Monzo Flex", 375, "paid off Sat 1 May 2027", "Monzo Flex, 5 months left"),
        ("car", "Car loan · Close Brothers", 8644, "paid off Tue 20 Feb 2029", "Car loan, 26 months left"),
        ("hdfc", "Home loan · HDFC, the Pune flat", 1484587, "paid off Fri 5 Jul 2030", "Home loan, 43 months left"),
        ("mortgage", "Mortgage · Nationwide", 223080, "paid off Sun 1 Oct 2045", "Mortgage, 226 months left"),
    ]
    mortgage = part.items[3]
    assert mortgage.note == "UK · joint 50% each · fixed 4.39% to 30 Jun 2028 ·"
    assert mortgage.note_fig == Fig(amount=Decimal(1456), currency="GBP", post=" a month")
    assert mortgage.share == 1
    assert part.items[0].note == "UK · Mashu ·"
    assert [t.label for t in part.axis] == ["Now", "2030", "2035", "2040", "Oct 2045"]
    assert (part.axis[0].at, part.axis[-1].at) == (0, 1)
    assert part.axis[1].at == WIDE.divide(Decimal(37), Decimal(226))  # Thu 1 Jan 2030 is 37 months on
    assert isinstance(cleared, TextPart)
    assert (cleared.text, cleared.after) == (
        "Barclaycard: nothing owed; October's",
        "was paid in full. Each loan frees its payment when it ends.",  # on no day: it was due then (MA-496)
    )
    assert cleared.fig == Fig(amount=Decimal(1458), currency="GBP")
    halves = card(overview("mashu"), "runoff").parts[0]
    assert isinstance(halves, RunoffPart)
    assert [(i.id, i.fig.amount) for i in halves.items] == [("bnpl_1", 375), ("mortgage", 111540)]


def test_ma388_ac2_the_runoff_with_no_loans_and_no_cleared_card() -> None:
    none = H.model_copy(update={"holdings": tuple(x for x in H.holdings if x.record.record_id in {"home", "card"})})
    runoff = card(compose_overview(none, MASHU, HOUSEHOLD_VIEW, "GBP"), "runoff")
    part, words = runoff.parts
    assert isinstance(part, RunoffPart)
    assert (part.items, part.axis) == ((), ())
    assert isinstance(words, TextPart)
    assert words.text == "Barclaycard: nothing owed; October's"
    mine = card(compose_overview(none, MASHU, "mashu", "GBP"), "runoff").parts[1]  # the card is Akash's alone
    assert isinstance(mine, TextPart)
    assert (mine.text, mine.fig) == ("Each loan frees its payment when it ends.", None)


def test_ma496_a_card_whose_statement_asked_for_nothing_was_not_paid_in_full() -> None:
    words = card(compose_overview(without_its_bill(H), AKASH, HOUSEHOLD_VIEW, "GBP"), "runoff").parts[1]
    assert isinstance(words, TextPart)
    assert (words.text, words.fig) == ("Each loan frees its payment when it ends.", None)


def test_ma388_ac2_maturing_next_lists_each_term_by_its_day() -> None:
    (part,) = card(overview(), "maturing").parts
    assert isinstance(part, DuePart)
    first = part.items[0]
    assert (first.id, first.weekday, first.day, first.month, first.year, first.today) == (
        "fixed_deposit_3",
        "Thu",
        "10",
        "Dec",
        "2026",
        False,
    )
    assert first.note == "India · Mani · 7.6% · now"
    assert (first.note_fig, first.fig) == (
        Fig(amount=Decimal(422000), currency="INR"),
        Fig(amount=Decimal(490576), currency="INR"),
    )
    assert (first.chip.tone, first.chip.text) == ("pause", "Asks you")
    assert len(part.items) == 28  # every fixed term
    by_id = {i.id: i for i in part.items}
    assert by_id["fixed_deposit_2"].note == "India · Mani · 0% · now"  # a deposit with no rate recorded
    lic = by_id["lic"]
    assert (lic.note, lic.fig, lic.chip.text, lic.chip.tone) == (
        "India · Mashu · sum assured",
        None,
        "Policy",
        "neutral",
    )
    assert lic.note_fig == Fig(amount=Decimal(1000000), currency="INR")
    ppf = by_id["ppf"]
    assert (ppf.note, ppf.chip.text, ppf.chip.tone) == ("India · Akash · 7.1% · now", "PPF", "neutral")
    assert ppf.note_fig == Fig(amount=Decimal(680000), currency="INR")


def test_ma388_ac2_the_largest_assets_each_in_its_own_currency_with_the_pencil_for_an_admin() -> None:
    largest = card(overview(), "largest")
    rows, more, link = largest.parts
    assert isinstance(rows, RowsPart)
    assert [r.id for r in rows.items] == ["home", "pune", "pension_arun", "property_1", "workplace_pension_1"]
    home, pune = rows.items[0], rows.items[1]
    assert (home.lead, home.place, home.joint, home.note, home.alt) == (
        "HM",
        "UK · £",
        "Akash 50% · Mashu 50%",
        "valued 30 Apr",
        None,
    )
    assert home.edit is not None
    assert home.edit.sub == "Valued Thu 30 Apr 2026"
    assert (pune.lead, pune.place, pune.note) == ("FP", "India · ₹", "valued 15 Jan · overdue")
    assert pune.alt == Fig(amount=Decimal(99837), currency="GBP", pre="≈ ")
    assert rows.items[3].lead == "FL"  # no board letters: the first two of its name
    assert isinstance(more, TextPart)
    assert (more.text, more.after) == ("82 more records,", "in all.")
    assert more.fig == Fig(amount=Decimal(436202), currency="GBP")
    assert link.model_dump() == {"kind": "link", "text": "All assets", "href": "/assets"}
    in_rupees = card(overview(currency="INR"), "largest").parts[0]
    assert isinstance(in_rupees, RowsPart)
    assert in_rupees.items[0].alt == Fig(amount=Decimal(45724700), currency="INR")  # plain, no ≈ in rupees


def test_ma388_ac2_the_pencil_shows_only_where_the_row_shows_all_of_it_and_only_to_a_writer() -> None:
    mine = card(overview("akash"), "largest").parts[0]
    assert isinstance(mine, RowsPart)
    by_id = {r.id: r for r in mine.items}
    assert by_id["home"].fig.amount == 207500  # half of it
    assert by_id["home"].edit is None
    assert by_id["pension_arun"].edit is not None
    member = card(compose_overview(H, MASHU, HOUSEHOLD_VIEW, "GBP"), "largest").parts[0]
    assert isinstance(member, RowsPart)
    assert all(r.edit is None for r in member.items)


def test_ma388_ac2_five_or_fewer_assets_need_no_line_for_the_rest() -> None:
    few = H.model_copy(update={"holdings": tuple(x for x in H.holdings if x.record.record_id in {"home", "cash_2"})})
    parts = card(compose_overview(few, AKASH, HOUSEHOLD_VIEW, "GBP"), "largest").parts
    assert [p.kind for p in parts] == ["rows", "link"]


# ---------- an empty household ----------


def test_ma388_ac1_an_empty_household_says_how_to_start() -> None:
    doc = compose_overview(emptied(H), AKASH, HOUSEHOLD_VIEW, "GBP")
    assert doc.empty
    assert cards(doc) == [[["own-owe"]], [["say-it", "start"]]]
    assert doc.hero.net is None
    assert doc.hero.line == (
        "Tell MyPaisa about one thing you own or owe, in your own words. The engine does the sums."
    )
    assert doc.hero.rate.startswith("£1 = ₹110.18 · ECB reference rate")
    start = card(doc, "start")
    assert start.aside == "each opens the chat"
    say_it = card(doc, "say-it").parts[0]
    assert isinstance(say_it, TextPart)
    assert say_it.text.startswith('"£5,000 in Monzo savings, instant access."')


def test_ma388_ac2_a_country_the_stub_does_not_know_reads_as_its_code() -> None:
    assert country_short("GB") == "UK"
    assert country_short("US") == "US"
    assert H.today == date(2026, 12, 2)
