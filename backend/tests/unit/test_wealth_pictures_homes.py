"""A flat being built and a finished home as one picture (MA-489, 1a), over household-v5 and changes to it. Every name
and amount is made up."""

from collections.abc import Iterator
from datetime import date
from decimal import Decimal

import pytest

from mypaisa_agent.domain.asset_sheet import PayoutSection, PayoutsSection, StatsSection
from mypaisa_agent.domain.assets import AssetFigures, WhatIf
from mypaisa_agent.domain.home import Holding, Reader
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.money import Currency, Money
from mypaisa_agent.domain.overview import RecordEdit
from mypaisa_agent.domain.pictures import FlatDraw, HomeDraw, PicFact, PicSay, Picture
from mypaisa_agent.domain.records import Owner, RecordStatus
from mypaisa_agent.wealth.asset_page import compose_asset_page
from mypaisa_agent.wealth.asset_sheet import Sheet, asset_of, compose_asset
from mypaisa_agent.wealth.pictures.common import Made, View
from mypaisa_agent.wealth.pictures.homes import flat, home, part_text
from mypaisa_agent.wealth.returns import growth_of
from mypaisa_agent.wealth.trail import read_moved, row_change
from mypaisa_agent.wealth.trail_sheet import Read
from tests.unit.test_wealth_accounts import A_SIGN, plain, walk
from tests.unit.test_wealth_asset_sheet import asset_ids, changed, event, gbp, read, with_history

FLAT = "property_under_construction_1"
ONE = Decimal(1)
HOMES = ("home", "pune", "property_1", "property_2")


def view(a: AssetFigures, reader: Reader, record_id: str, currency: Currency = "GBP") -> View:
    """What a picture is worked out from, as `compose_asset_page` puts it together."""
    holding = asset_of(a, record_id)
    assert holding is not None
    events = a.history.get(record_id, ())
    s = Sheet(a, reader, holding, currency, growth_of(holding, events, a.settings))
    r = Read(s.h, holding, events, s.growth, s.sources, s.admin)
    return View(s, r, compose_asset(a, reader, record_id, currency))


def inr(amount: str) -> Money:
    return Money(amount=Decimal(amount), currency="INR")


def valued_at(a: AssetFigures, record_id: str, value: Money, status: RecordStatus = RecordStatus.OPEN) -> AssetFigures:
    """`a` with a record's figure replaced, and its status."""

    def put(x: Holding) -> Holding:
        if x.record.record_id != record_id:
            return x
        return x.model_copy(update={"state": x.state.model_copy(update={"value": value, "status": status})})

    figures = a.figures.model_copy(update={"holdings": tuple(put(x) for x in a.figures.holdings)})
    return a.model_copy(update={"figures": figures, "others": tuple(put(x) for x in a.others)})


def made_home(a: AssetFigures, record_id: str = "home", member: str = "akash") -> tuple[Picture, HomeDraw, Made]:
    made = home(view(a, read(member)[0], record_id))
    assert made is not None
    assert isinstance(made.picture.draw, HomeDraw)
    return made.picture, made.picture.draw, made


def made_flat(a: AssetFigures) -> tuple[Picture, FlatDraw, Made]:
    made = flat(view(a, read()[0], FLAT))
    assert made is not None
    assert isinstance(made.picture.draw, FlatDraw)
    return made.picture, made.picture.draw, made


def say(p: Picture, key: str) -> PicSay:
    (found,) = [x for x in p.says if x.key == key]
    return found


def told(p: Picture, key: str) -> str:
    return plain(say(p, key).text)


def fact(p: Picture, fact_id: str) -> PicFact:
    (found,) = [x for x in p.facts if x.id == fact_id]
    return found


def over(a: AssetFigures, record_id: str, status: RecordStatus) -> AssetFigures:
    """`a` with a record that has ended, its last figure kept."""
    held = asset_of(a, record_id)
    assert held is not None
    assert held.state.value is not None
    return valued_at(changed(a, record_id, status=status), record_id, held.state.value, status)


def ids(p: Picture) -> list[str]:
    return [x.id for x in p.facts]


def pencils(v: View) -> list[RecordEdit]:
    """Every pencil on a figure, a payout or a property's detail of the sheet."""
    held = [s for s in v.sheet.sections if isinstance(s, StatsSection | PayoutSection | PayoutsSection)]
    return [x.edit for s in held for x in s.stats if x.edit is not None]


def amounts_in_words(p: Picture) -> Iterator[str]:
    """Every string of the picture that holds an amount; a pencil's own words and figure are its own."""
    for path, node in walk(p):
        if isinstance(node, str) and ".edit." not in path and A_SIGN.search(node):
            yield f"{path}: {node}"


# ---------- a finished home ----------


def test_ma489_a_home_is_drawn_as_what_is_owned_owed_and_gained() -> None:
    p, draw, _ = made_home(read()[1])
    assert draw.owned is not None
    assert draw.owed is not None
    assert draw.owned + draw.owed == ONE
    assert [(x.day, x.bought) for x in draw.values] == [("2021-06-18", True), ("2026-04-30", False)]
    assert draw.values[-1].y == ONE
    assert draw.values[0].y == Decimal("0.795181")
    assert draw.due == "Sun 6 Dec 2026"
    assert plain(p.rest) == "191920 GBP is owned. It has gained 85000 GBP on paper."
    assert told(p, "own") == "191920 GBP is owned: the valuation less the mortgage, 46.2% of the value."
    assert told(p, "loan") == "223080 GBP is owed, 53.8% of the value. Nationwide, joint."
    assert told(p, "gain") == "85000 GBP more than the 330000 GBP paid. On paper: nothing is sold."
    assert told(p, "value:0") == told(p, "bought") == "Bought for 330000 GBP on Fri 18 Jun 2021."
    assert told(p, "value:1") == told(p, "value")
    assert ids(p) == ["loan", "gain", "bought", "owned", "each"]
    assert fact(p, "loan").href == "/debts/mortgage"
    change = fact(p, "gain").change
    assert change is not None
    assert (change.way, change.good, change.pct, change.size) == ("up", True, "25.8%", "medium")
    assert p.asks == ()


def test_ma489_what_sets_owned_against_owed_is_marked_so_a_viewer_is_not_sent_it() -> None:
    for record_id in ("home", "pune", "property_1"):
        p, _, _ = made_home(read()[1], record_id)
        assert say(p, "own").apart
        assert say(p, "loan").apart
        assert fact(p, "owned").apart
        rest = [b.text for b in p.rest if b.text is not None]
        assert not any("%" in text for text in rest)
    p, _, _ = made_flat(read()[1])
    assert [x.key for x in p.says if x.apart] == ["own", "loan"]
    assert [x.id for x in p.facts if x.apart] == ["owned"]


def test_ma489_a_home_with_no_loan_and_no_price_says_whose_it_is_and_asks_for_the_price() -> None:
    p, draw, made = made_home(read()[1], "property_2")
    assert (draw.owned, draw.owed) == (ONE, None)
    assert plain(p.rest) == "It is worth 3570000 INR, and all of it is Akash\u2019s."
    assert told(p, "own") == "All 3570000 INR of it is Akash\u2019s. No loan on it is on record."
    assert told(p, "owner:0") == "All of it is Akash\u2019s."
    assert not {"loan", "bought", "gain"} & {x.key for x in p.says}
    assert ids(p) == ["owned", "valued", "beside"]
    assert not fact(p, "owned").apart
    assert [a.title for a in p.asks] == ["Say what was paid for it, and when"]
    assert made.what_if is None


def test_ma489_the_price_is_asked_only_of_a_member_who_writes() -> None:
    assert made_home(read()[1], "property_2", "mashu")[0].asks == ()


def test_ma489_a_value_with_no_day_of_its_own_is_not_said_to_be_a_valuation() -> None:
    p, _, _ = made_home(read()[1], "property_2")
    assert told(p, "value") == "It went on record at 3570000 INR on Wed 2 Dec 2026."
    assert (fact(p, "valued").label, plain(fact(p, "valued").sub)) == (
        "On record since",
        "when it was valued is not on record",
    )
    dated, _, _ = made_home(changed(read()[1], "property_2", attrs={"valued": "2026-12-02"}), "property_2")
    assert told(dated, "value") == "Akash gave its value as 3570000 INR on Wed 2 Dec 2026."
    assert fact(dated, "valued").label == "Last valued"


def test_ma489_a_loan_in_another_currency_is_named_and_nothing_is_set_against_it() -> None:
    a = changed(changed(read()[1], "mortgage", attrs={"linked": None}), "hdfc", attrs={"linked": "property_2"})
    a = changed(a, "property_2", ccy="GBP")
    a = valued_at(a, "property_2", gbp("32400"))
    p, draw, _ = made_home(a, "property_2")
    assert (draw.owned, draw.owed) == (None, None)
    assert plain(p.rest) == "It is worth 32400 GBP, and 1484587 INR is owed on it."
    assert told(p, "loan") == "1484587 INR is owed on it. HDFC, Akash\u2019s."
    assert not say(p, "loan").apart
    assert "own" not in {x.key for x in p.says}
    assert "owned" not in ids(p)


def test_ma489_a_home_worth_less_than_its_loan_says_by_how_much() -> None:
    p, draw, made = made_home(valued_at(read()[1], "home", gbp("200000")))
    assert (draw.owned, draw.owed) == (Decimal(0), ONE)
    assert plain(p.rest) == "23080 GBP more is owed on it than it is worth. It has lost 130000 GBP on paper."
    assert told(p, "own") == "23080 GBP more is owed on it than it is worth."
    assert told(p, "loan") == "223080 GBP is owed, 111.5% of the value. Nationwide, joint."
    assert (fact(p, "owned").label, fact(p, "gain").label) == ("Owed above its value", "Loss on paper")
    assert draw.values[0].y == ONE  # the scale is the largest value on record, here the price
    assert made.what_if is not None
    assert min(h for x in made.what_if.stops for h in x.heights or ()) == 0


def test_ma489_the_owners_parts_add_up_in_the_records_order() -> None:
    _, two, _ = made_home(read()[1])
    assert [(o.name, o.share) for o in two.owners] == [("Akash", Decimal("0.5")), ("Mashu", Decimal("0.5"))]
    p, three, _ = made_home(read()[1], "property_1")
    assert [o.name for o in three.owners] == ["Akash", "Mashu", "Mani"]
    assert sum(o.share for o in three.owners) == ONE
    assert fact(p, "each").lights == ("each", "owner:0", "owner:1", "owner:2")
    assert plain(fact(p, "each").sub) == "Akash\u2019s, Mashu\u2019s and Mani\u2019s"


def test_ma489_owners_with_unequal_parts_each_have_their_own_sentence() -> None:
    owners = (Owner(member="mashu", share_pct=Decimal("74.51")), Owner(member="akash", share_pct=Decimal("25.49")))
    p, draw, _ = made_home(changed(read()[1], "home", owners=owners))
    assert sum(o.fig.amount for o in draw.owners) == Decimal(415000)
    assert told(p, "owner:0") == "309217 GBP of the valuation is Mashu\u2019s, 74.51%."
    assert told(p, "each") == "Of the valuation, 309217 GBP is Mashu\u2019s and 105783 GBP is Akash\u2019s."
    assert fact(p, "each").text == "Mashu 74.51% and Akash 25.49%"


def test_ma489_every_valuation_on_record_is_drawn_and_said() -> None:
    a = read()[1]
    more = event("home", 3, EventType.VALUATION, date(2024, 3, 14), value=gbp("371000"))
    p, draw, _ = made_home(with_history(a, "home", (*a.history["home"], more)))
    assert [x.day for x in draw.values] == ["2021-06-18", "2024-03-14", "2026-04-30"]
    assert told(p, "value:1") == "It was valued at 371000 GBP on Thu 14 Mar 2024."
    assert told(p, "value:2").startswith("Akash gave its value as 415000 GBP")


def test_ma489_a_price_with_no_day_is_said_and_not_drawn() -> None:
    p, draw, _ = made_home(changed(read()[1], "home", attrs={"bought_on": None}))
    assert not any(x.bought for x in draw.values)
    assert plain(fact(p, "bought").sub) == "the day is not on record"
    assert fact(p, "bought").lights == ("bought",)
    assert told(p, "bought") == "Bought for 330000 GBP. The day is not on record."


def test_ma489_a_home_valued_at_its_price_has_neither_gained_nor_lost() -> None:
    p, _, _ = made_home(valued_at(read()[1], "home", gbp("330000")))
    assert "gain" not in ids(p)
    assert told(p, "gain") == "It is valued at the 330000 GBP paid, so it has gained nothing and lost nothing."
    assert plain(p.rest) == "106920 GBP of its 330000 GBP is owned."


def test_ma489_a_valuation_that_is_late_says_since_when() -> None:
    assert told(made_home(read()[1], "pune")[0], "value").endswith("Its next valuation was due on Wed 15 Jul 2026.")
    assert "due" not in told(made_home(read()[1])[0], "value")


def test_ma489_a_valuation_due_today_is_not_late_yet() -> None:
    a = read()[1]
    today = a.figures.today.isoformat()
    due = made_home(changed(a, "home", attrs={"valuation_due": today}))[0]
    assert "due" not in told(due, "value")
    late = made_home(changed(a, "home", attrs={"valuation_due": "2026-01-01"}))[0]
    assert told(late, "value").endswith("Its next valuation was due on Thu 1 Jan 2026.")


def test_ma489_a_home_whose_loan_is_paid_off_says_so_and_not_that_it_has_none() -> None:
    p, draw, _ = made_home(valued_at(read()[1], "mortgage", gbp("0")))
    assert (draw.owned, draw.owed) == (ONE, None)
    assert plain(fact(p, "owned").sub) == "all of it: nothing is left on the loan"
    assert told(p, "own").endswith("Nothing is left to pay on the mortgage.")
    assert told(p, "loan") == "Nothing is left to pay. Nationwide, joint."


def test_ma489_a_home_with_a_little_still_owed_is_not_all_owned() -> None:
    p, _, _ = made_home(valued_at(read()[1], "mortgage", gbp("100")))
    assert told(p, "own").endswith("over 99.9% of the value.")
    assert told(p, "loan").startswith("100 GBP is owed, under 0.1% of the value.")
    # From where the words would round up to all of it, and not before.
    shares = ("0.9994", "0.9995", "0.99999", "1", "1.115")
    assert [part_text(Decimal(x)) for x in shares] == ["99.9%", "over 99.9%", "over 99.9%", "100%", "111.5%"]


def test_ma489_a_home_with_more_put_in_has_one_gain_in_its_picture_its_what_if_and_its_row() -> None:
    reader, a = read()
    added = event("home", 9, EventType.CONTRIBUTION, date(2024, 5, 1), amount=gbp("40000"))
    a = with_history(a, "home", (*a.history["home"], added))
    p, draw, made = made_home(a)
    assert plain(p.rest).endswith("It has gained 45000 GBP on paper.")
    # Drawn on the house's own scale: the green is what is above all that was put in, not above the price.
    assert draw.put_y is not None
    assert draw.put_y.quantize(Decimal("0.001")) == Decimal("0.892")  # 370,000 of 415,000
    assert made_home(read()[1])[1].put_y is None  # the price is all that was put in
    assert told(p, "gain").startswith("45000 GBP more than the 370000 GBP put in.")
    assert told(p, "bought").startswith("Bought for 330000 GBP")
    gain = fact(p, "gain")
    assert gain.change is not None
    assert (gain.change.pct, plain(gain.sub)) == ("12.2%", "12.2% of what went in")
    # The price is not said to be the larger sum.
    assert plain(gain.change.note) == "45000 GBP more than the 370000 GBP put in"
    assert made.what_if is not None
    assert next(o.fig for o in made.what_if.stops[made.what_if.at].outs if o.key == "gain") == gain.change.fig
    v = view(a, reader, "home")
    row = row_change(v.s.holding, read_moved(v.r.holding, v.r.events, v.r.growth, v.r.today), ONE)
    assert row is not None
    assert (row.fig, row.pct, row.note) == (gain.change.fig, gain.change.pct, gain.change.note)


def test_ma489_a_home_valued_at_all_that_was_put_in_has_neither_gained_nor_lost() -> None:
    a = read()[1]
    added = event("home", 9, EventType.CONTRIBUTION, date(2024, 5, 1), amount=gbp("85000"))
    p, _, _ = made_home(with_history(a, "home", (*a.history["home"], added)))
    assert "gain" not in ids(p)
    assert told(p, "gain") == "It is valued at the 415000 GBP put in, so it has gained nothing and lost nothing."


def test_ma489_a_home_that_was_sold_has_its_last_value_and_no_loan() -> None:
    p, draw, _ = made_home(valued_at(read()[1], "home", gbp("415000"), RecordStatus.SOLD))
    assert plain(p.rest) == "It has been sold. Its last value on record is 415000 GBP."
    assert (draw.owned, draw.owed, draw.due) == (None, None, None)
    assert not {"loan", "owned"} & set(ids(p))
    assert told(p, "gain").endswith("That is by its last value on record.")


def test_ma489_a_home_worth_nothing_on_record_is_left_to_its_slice() -> None:
    a = valued_at(read()[1], "home", gbp("0"))
    assert home(view(a, read()[0], "home")) is None
    page = compose_asset_page(a, read()[0], "home", "GBP")
    assert page.picture is not None
    assert page.picture.draw is not None
    assert page.picture.draw.kind == "slice"


def heights(w: WhatIf | None) -> list[tuple[Decimal, ...]]:
    assert w is not None
    return [x.heights or () for x in w.stops]


def test_ma489_a_homes_what_if_is_on_one_scale_for_every_stop() -> None:
    _, _, made = made_home(read()[1])
    every = heights(made.what_if)
    assert every[-1][0] == ONE
    assert [h[0] for h in every] == sorted(h[0] for h in every)
    owed = {h[0] - h[1] for h in every}
    assert max(owed) - min(owed) <= Decimal("0.000002")  # the loan stays as high while the value moves
    assert made.what_if is not None
    assert {o.key for x in made.what_if.stops for o in x.outs} == {"own", "gain"}


def test_ma489_a_home_tried_below_its_loan_says_what_is_owed_above_it() -> None:
    _, _, made = made_home(valued_at(read()[1], "mortgage", gbp("380000")))
    assert made.what_if is not None
    own = [next(o for o in x.outs if o.key == "own") for x in made.what_if.stops]
    assert [(o.label, o.fig and o.fig.amount, o.up) for o in (own[0], own[-1])] == [
        ("Owed above its value", Decimal(69000), False),
        ("Equity", Decimal(139000), None),
    ]
    assert all(o.fig is not None and o.fig.amount >= 0 for o in own)


# ---------- a flat being built ----------


def test_ma489_a_flat_is_owned_owed_and_drawn_of_what_is_sanctioned() -> None:
    p, draw, _ = made_flat(read()[1])
    assert draw.owned is not None
    assert draw.owed is not None
    assert draw.owned + draw.owed == ONE
    assert draw.drawn == Decimal("0.323818")
    assert (draw.handover, draw.months) == ("2029", None)
    assert plain(p.rest) == "1101620 INR of its 3413684 INR is owned. The rest is the bank\u2019s loan."
    assert told(p, "drawn") == "32.4% of the 7140000 INR sanctioned is drawn. 4827936 INR is not."
    assert (
        told(p, "each") == "A third each is 1137895 INR of the valuation: Akash\u2019s, Mashu\u2019s and Mani\u2019s."
    )
    assert told(p, "done") == "9830000 INR is the price with its charges. It is not the flat\u2019s value."
    assert ids(p) == ["loan", "sanctioned", "owned", "each", "handover", "done"]
    assert fact(p, "sanctioned").lights == ("drawn",)


def test_ma489_a_flats_what_if_tries_a_quarter_less_and_a_quarter_more() -> None:
    _, _, made = made_flat(read()[1])
    w = made.what_if
    assert w is not None
    assert (len(w.stops), w.at) == (21, 10)
    low, own, high = w.stops[0], w.stops[w.at], w.stops[-1]
    assert [plain((x.say,)) for x in (low, own, high)] == ["2560000 INR", "3413684 INR", "4270000 INR"]
    assert [(o.label, o.key) for o in low.outs] == [("Owned", "own"), ("Loan on it", "loan")]
    assert low.outs[0].fig is not None
    assert low.outs[0].fig.amount == Decimal(247936)
    assert high.heights is not None
    assert high.heights[0] == ONE
    assert high.heights[1] == Decimal("0.458533")
    assert low.heights == (Decimal("0.599532"), Decimal("0.058065"))


def test_ma489_a_flat_tried_below_its_loan_says_what_is_owed_above_it() -> None:
    _, _, made = made_flat(valued_at(read()[1], FLAT, inr("2400000")))
    assert made.what_if is not None
    low = made.what_if.stops[0]
    assert (low.outs[0].label, low.outs[0].up) == ("Owed above its value", False)
    assert low.heights is not None
    assert low.heights[1] == 0


def test_ma489_a_flat_with_no_loan_is_all_owned_and_has_nothing_to_try() -> None:
    p, draw, made = made_flat(changed(read()[1], "home_loan_2", attrs={"linked": None}))
    assert (draw.owned, draw.owed, draw.drawn) == (ONE, None, None)
    assert plain(p.rest) == "It is valued at 3413684 INR, and all of it is Akash, Mashu and Mani\u2019s."
    assert made.what_if is None
    assert not {"loan", "sanctioned"} & set(ids(p))


@pytest.mark.parametrize(
    ("expected", "months", "sentence"),
    [
        ("2029-06", 30, "Handover is expected in June 2029, in about 2\u00bd years."),
        ("2026-12", 0, "Handover is expected in December 2026."),
        ("2026-05", 0, "Handover was expected in May 2026, and the flat is still being built."),
        ("by early 2029", None, "Handover is expected by early 2029."),
    ],
)
def test_ma489_a_handover_is_said_as_the_record_has_it(expected: str, months: int | None, sentence: str) -> None:
    p, draw, _ = made_flat(changed(read()[1], FLAT, attrs={"expected_possession": expected}))
    assert draw.months == months
    assert told(p, "handover") == sentence


def test_ma489_a_flat_with_no_handover_and_no_price_at_completion_draws_neither() -> None:
    p, draw, _ = made_flat(changed(read()[1], FLAT, attrs={"expected_possession": None, "at_completion": None}))
    assert (draw.handover, draw.months, draw.done) == (None, None, None)
    assert not {"handover", "done"} & {x.key for x in p.says}
    assert not {"handover", "done"} & set(ids(p))


# ---------- every one of them ----------


@pytest.mark.parametrize("record_id", ["home", "pune", "property_1", FLAT])
def test_ma489_what_is_owed_is_still_said_with_amounts_hidden(record_id: str) -> None:
    """A viewer may read the loan: its sentence has a quiet one that names no share of the value."""
    p = compose_asset_page(read()[1], read()[0], record_id, "GBP").picture
    assert p is not None
    loan = say(p, "loan")
    assert loan.apart
    assert "of the value" in plain(loan.text)
    assert loan.quiet is not None
    assert "%" not in plain(loan.quiet)
    assert "value" not in plain(loan.quiet)
    assert [b.fig for b in loan.quiet if b.fig is not None] == [fact(p, "loan").fig]
    assert plain(loan.quiet).endswith(plain(fact(p, "loan").sub) + ".")


def test_ma489_every_figure_kept_with_amounts_hidden_lights_a_sentence_that_is_kept() -> None:
    reader, a = read()
    for record_id in asset_ids():
        p = compose_asset_page(a, reader, record_id, "GBP").picture
        assert p is not None, record_id
        kept = {x.key for x in p.says if not x.apart or x.quiet is not None}
        assert not [x.id for x in p.facts if not x.apart and x.lights and x.lights[0] not in kept], record_id


@pytest.mark.parametrize("record_id", [*HOMES, FLAT])
@pytest.mark.parametrize("currency", ["GBP", "INR"])
def test_ma489_every_home_composes_with_its_pencils_and_no_amount_in_words(record_id: str, currency: Currency) -> None:
    reader, a = read()
    page = compose_asset_page(a, reader, record_id, currency)
    p = page.picture
    assert p is not None
    assert p.draw is not None
    assert p.draw.kind == ("flat" if record_id == FLAT else "home")
    assert list(amounts_in_words(p)) == []
    kept = [x.edit for x in p.facts if x.edit is not None]
    assert all(edit in kept for edit in pencils(view(a, reader, record_id, currency)))
    keys = [x.key for x in p.says]
    assert len(set(keys)) == len(keys)
    assert {key for x in p.facts for key in x.lights} <= {*keys}
    assert p.event in keys
