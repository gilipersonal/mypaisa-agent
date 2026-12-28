"""A record with one figure as its part of a whole (MA-489, 1a), over household-v5 and changes to it. Every name and
amount is made up."""

from datetime import date
from decimal import Decimal

import pytest

from mypaisa_agent.domain.assets import AssetFigures, AssetFilters
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW
from mypaisa_agent.domain.kinds import Side
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.pictures import Picture, SliceDraw
from mypaisa_agent.domain.records import Owner, RecordStatus
from mypaisa_agent.wealth.asset_page import compose_asset_page
from mypaisa_agent.wealth.assets import compose_assets, kind_of
from mypaisa_agent.wealth.pictures.slices import ago, one_slice, totals_of, whole_of
from tests.unit.test_wealth_accounts import plain
from tests.unit.test_wealth_asset_sheet import asset_ids, changed, gbp, holding, read
from tests.unit.test_wealth_pictures_homes import amounts_in_words, fact, ids, pencils, told, valued_at, view

ONE = Decimal(1)
CASH_NOW = "the cash the household can use now"


def made(a: AssetFigures, record_id: str, member: str = "akash") -> tuple[Picture, SliceDraw]:
    found = one_slice(view(a, read(member)[0], record_id))
    assert found is not None
    assert isinstance(found.picture.draw, SliceDraw)
    return found.picture, found.picture.draw


def only(a: AssetFigures, *kept: str) -> AssetFigures:
    """The household with these records alone."""
    figures = a.figures.model_copy(
        update={"holdings": tuple(x for x in a.figures.holdings if x.record.record_id in kept)}
    )
    return a.model_copy(update={"figures": figures, "others": ()})


def closed(a: AssetFigures, record_id: str) -> AssetFigures:
    """The household with this record closed, so it is no longer counted."""
    a = valued_at(a, record_id, holding(record_id).state.value, RecordStatus.CLOSED)
    gone = tuple(x for x in a.figures.holdings if x.record.record_id == record_id)
    kept = tuple(x for x in a.figures.holdings if x.record.record_id != record_id)
    return a.model_copy(update={"figures": a.figures.model_copy(update={"holdings": kept}), "others": gone})


def as_of(a: AssetFigures, record_id: str, day: date) -> AssetFigures:
    figures = a.figures.model_copy(
        update={
            "holdings": tuple(
                x.model_copy(update={"state": x.state.model_copy(update={"as_of": day})})
                if x.record.record_id == record_id
                else x
                for x in a.figures.holdings
            )
        }
    )
    return a.model_copy(update={"figures": figures})


def test_ma489_an_account_is_its_part_of_the_cash_that_can_be_used_now() -> None:
    p, draw = made(read()[1], "pot")
    assert (draw.of, draw.count) == (CASH_NOW, 17)
    assert draw.others is not None
    assert draw.total.amount == draw.others.amount + Decimal(181)
    assert plain(p.rest) == "This pot is 0.8% of the cash the household can use now."
    assert told(p, "share") == "181 GBP of the household\u2019s 21708 GBP is here: 0.8%."
    assert told(p, "rest") == "21527 GBP is in the other 16 accounts."
    assert told(p, "each") == "Half each: 90.50 GBP is Akash\u2019s and 90.50 GBP is Mashu\u2019s."  # they add up
    assert told(p, "access") == "It can be taken out today, like the rest of the 21708 GBP."
    assert ids(p) == ["access", "whose", "share", "taken"]
    assert fact(p, "taken").edit is not None
    assert p.event == "age"


def test_ma489_the_accounts_shares_add_up_to_the_whole() -> None:
    a = read()[1]
    cash = [x.record.record_id for x in a.figures.holdings if x.spec.grouping.class_name == "cash"]
    draws = [made(a, i)[1] for i in cash]
    assert len(draws) == 17
    assert abs(sum(x.share for x in draws) - ONE) <= Decimal("0.00002")  # each is written to a millionth
    assert all(x.total == draws[0].total for x in draws)


def test_ma489_a_whole_held_in_one_currency_is_said_in_it() -> None:
    a = only(read()[1], "savings_account_1", "savings_account_2")
    p, draw = made(a, "savings_account_1")
    assert draw.total.currency == "INR"
    assert told(p, "rest").endswith("is in the other one.")
    mixed = only(read()[1], "savings_account_1", "pot")
    assert made(mixed, "savings_account_1")[1].total.currency == "GBP"


def test_ma489_the_only_record_of_its_kind_is_all_of_it() -> None:
    p, draw = made(only(read()[1], "savings_account_1"), "savings_account_1")
    assert (draw.share, draw.count, draw.others) == (ONE, 1, None)
    assert plain(p.rest) == "This account is all the cash the household can use now."
    assert "rest" not in {x.key for x in p.says}
    assert fact(p, "share").lights == ("share",)
    assert told(p, "access") == "It can be taken out today."


def test_ma489_a_record_with_a_gap_names_what_is_missing() -> None:
    p, draw = made(read()[1], "mutual_fund_1")
    assert draw.of == "everything in Investments"
    assert plain(p.rest) == "This is 3.3% of everything in Investments. One piece is missing."
    assert [a.title for a in p.asks] == ["Say what was put in, and when"]
    assert draw.pieces == ("What was put in, and when",)
    assert told(p, "ask:0") == "Say what was put in, and when. Then it shows its gain or its loss."
    assert told(p, "from") == ("636274 INR comes from the newest consolidated statement. It is the only figure here.")
    assert fact(p, "from").text == "The newest consolidated statement"


def test_ma489_what_is_missing_is_asked_only_of_a_member_who_writes() -> None:
    p, draw = made(read("mashu")[1], "mutual_fund_1", "mashu")
    assert (p.asks, draw.pieces) == ((), ())
    assert plain(p.rest) == "This is 3.3% of everything in Investments."


def test_ma489_a_record_that_matured_is_set_beside_what_is_still_open() -> None:
    a = read()[1]
    p, draw = made(a, "kvp_1")
    held = made(a, "rent_deposit_1")[1]
    assert draw.count == held.count + 1
    assert draw.total.amount > held.total.amount
    assert plain(p.rest).startswith("It has matured. With what is still open, it would be ")
    assert plain(fact(p, "share").sub).endswith("in 31 records, with this one")


def test_ma489_a_closed_account_cannot_be_taken_out_today() -> None:
    p, _ = made(closed(read()[1], "savings_account_1"), "savings_account_1")
    assert plain(p.rest).startswith("It is closed. ")
    assert "access" not in {x.key for x in p.says}
    assert "access" not in ids(p)


@pytest.mark.parametrize(("record_id", "gone"), [("sbi_fd", ""), ("saver", ""), ("mis_1", "next")])
def test_ma491_a_closed_deposit_asks_nothing_on_its_day_and_pays_nothing_more(record_id: str, gone: str) -> None:
    a = read()[1]
    p, _ = made(a, record_id)
    assert (len(p.notes), gone in ids(p)) == ((1, False) if not gone else (0, True))
    p, _ = made(closed(a, record_id), record_id)
    assert p.notes == ()
    assert "next" not in ids(p)
    assert plain(p.rest).startswith("It is closed. ")


def test_ma489_a_whole_is_its_groups_own_total_on_assets_and_needs_no_growth(monkeypatch: pytest.MonkeyPatch) -> None:
    reader, a = read()
    kinds = {kind_of(x): x.record.record_id for x in a.figures.holdings if x.spec.side is Side.ASSET}
    currencies: tuple[Currency, ...] = ("GBP", "INR", "USD", "EUR")
    groups = {
        (c, g.id): g.total.amount
        for c in currencies
        for g in compose_assets(a, reader, HOUSEHOLD_VIEW, c, AssetFilters()).groups
    }
    assert {(c, k) for c in currencies for k in kinds} == set(groups)
    assert {(c, k): n for c in currencies for k, n in totals_of(a.figures, c).items() if k in kinds} == groups
    views = [view(a, reader, i) for i in kinds.values()]

    def solved(*_: object) -> None:
        pytest.fail("a slice works out no growth")

    monkeypatch.setattr("mypaisa_agent.wealth.assets.growth_of", solved)
    for v in views:
        whole = whole_of(v)
        assert whole.draw.total.amount == groups[whole.draw.total.currency, kind_of(v.s.holding)]


def test_ma489_a_record_worth_nothing_is_no_part_of_the_whole() -> None:
    a = read()[1]
    assert made(a, "share_12")[1].share == 0
    p, draw = made(only(valued_at(a, "pot", gbp("0")), "pot"), "pot")
    assert (draw.share, draw.total.amount) == (0, 0)
    assert plain(p.rest)


def test_ma489_five_owners_or_unequal_ones_each_have_their_part() -> None:
    owners = (Owner(member="mashu", share_pct=Decimal("74.51")), Owner(member="akash", share_pct=Decimal("25.49")))
    p, draw = made(changed(read()[1], "savings_account_1", owners=owners), "savings_account_1")
    assert sum(o.share for o in draw.owners) == ONE
    assert sum(o.fig.amount for o in draw.owners) == Decimal(37290)
    assert told(p, "each") == "27785 INR is Mashu\u2019s and 9505 INR is Akash\u2019s."
    assert plain(fact(p, "whose").sub) == "shared"  # no one part is each one's
    five = tuple(Owner(member=m, share_pct=Decimal(20)) for m in ("akash", "mashu", "mani", "asha", "ravi"))
    p, draw = made(changed(read()[1], "savings_account_1", owners=five), "savings_account_1")
    assert [o.share for o in draw.owners] == [Decimal("0.2")] * 5
    assert plain(fact(p, "whose").sub) == "shared, 7458 INR each"
    assert fact(p, "whose").lights == ("each", "owner:0", "owner:1", "owner:2", "owner:3", "owner:4", "whose")


@pytest.mark.parametrize(
    ("day", "words"),
    [
        ("2026-12-02", "today"),
        ("2026-12-01", "yesterday"),
        ("2026-11-30", "2 days ago"),
        ("2026-11-10", "3 weeks ago"),
        ("2026-04-02", "8 months ago"),
        ("2025-12-02", "a year ago"),
        ("2024-07-01", "2 years ago"),
    ],
)
def test_ma489_a_figure_says_how_old_it_is(day: str, words: str) -> None:
    assert ago(day, "2026-12-02") == words
    p, draw = made(as_of(read()[1], "savings_account_1", date.fromisoformat(day)), "savings_account_1")
    assert draw.taken == day
    assert plain(fact(p, "taken").sub) == words
    assert told(p, "age").endswith(f", {words}.")


def test_ma489_a_question_for_the_day_it_matures_is_a_note() -> None:
    p, _ = made(read()[1], "saver")
    (note,) = p.notes
    assert note.label == "When it matures"
    assert fact(p, "rate").rate
    assert [f.id for f in p.facts if f.rate] == ["rate"]
    assert "nothing is decided yet" in plain(note.text)


def test_ma489_every_record_can_be_a_slice_with_all_its_sheet_says() -> None:
    """Every kind may land here, so each one's figures and pencils come with it."""
    reader, a = read()
    for record_id in asset_ids():
        v = view(a, reader, record_id)
        p, draw = made(a, record_id)
        assert 0 <= draw.share <= 1, record_id
        assert len(draw.pieces) == len(p.asks), record_id
        assert list(amounts_in_words(p)) == [], record_id
        kept = [x.edit for x in p.facts if x.edit is not None]
        assert all(edit in kept for edit in pencils(v)), record_id
        keys = [x.key for x in p.says]
        assert len(set(keys)) == len(keys), record_id
        assert {key for x in p.facts for key in x.lights} <= {*keys}, record_id
        assert len(set(ids(p))) == len(p.facts), record_id


def test_ma489_a_record_with_one_figure_composes_its_page_as_a_slice() -> None:
    reader, a = read()
    for record_id in ("savings_account_1", "cash_1", "pot", "nre", "rent_deposit_1", "fixed_deposit_21"):
        page = compose_asset_page(a, reader, record_id, "GBP")
        assert page.picture is not None
        assert page.picture.draw is not None
        assert page.picture.draw.kind == "slice", record_id
