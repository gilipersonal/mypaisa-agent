"""Shares, units and a fund bought every month as one picture (MA-489, 1a), over household-v5 and changes to it. Every
name and amount is made up."""

from datetime import date
from decimal import Decimal

import pytest

from mypaisa_agent.domain.assets import AssetFigures, WhatIf
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.money import Currency, Money
from mypaisa_agent.domain.pictures import HoldingDraw, Picture, PlanDraw
from mypaisa_agent.domain.records import Owner, RecordStatus
from mypaisa_agent.wealth.asset_page import compose_asset_page
from mypaisa_agent.wealth.asset_sheet import builder_of
from mypaisa_agent.wealth.pictures.common import Made
from mypaisa_agent.wealth.pictures.holdings import holding, plan
from mypaisa_agent.wealth.rounding import WIDE
from tests.unit.test_wealth_accounts import plain, said
from tests.unit.test_wealth_asset_sheet import asset_ids, changed, event, gbp, read, with_history
from tests.unit.test_wealth_asset_sheet import holding as record
from tests.unit.test_wealth_pictures_homes import amounts_in_words, fact, ids, over, pencils, told, valued_at, view

SHARE = "share_2"
FUND = "ppfas"
THREE = (
    Owner(member="akash", share_pct=Decimal(50)),
    Owner(member="mashu", share_pct=Decimal(25)),
    Owner(member="mani", share_pct=Decimal(25)),
)


def rupees(n: str) -> Money:
    return Money(amount=Decimal(n), currency="INR")


def block(a: AssetFigures, record_id: str = SHARE, currency: Currency = "GBP") -> tuple[Picture, HoldingDraw, Made]:
    made = holding(view(a, read()[0], record_id, currency))
    assert made is not None
    assert isinstance(made.picture.draw, HoldingDraw)
    return made.picture, made.picture.draw, made


def stairs(a: AssetFigures, record_id: str = FUND, currency: Currency = "GBP") -> tuple[Picture, PlanDraw, Made]:
    made = plan(view(a, read()[0], record_id, currency))
    assert made is not None
    assert isinstance(made.picture.draw, PlanDraw)
    return made.picture, made.picture.draw, made


def tried(made: Made) -> WhatIf:
    assert made.what_if is not None
    return made.what_if


def lit(p: Picture) -> set[str]:
    return {key for f in p.facts for key in f.lights} | ({p.event} if p.event else set())


def flows(a: AssetFigures, *paid: tuple[str, str], record_id: str = FUND) -> AssetFigures:
    """The fund with only these payments, below nothing for one sold."""
    events = tuple(
        event(
            record_id,
            i + 1,
            EventType.WITHDRAWAL if n.startswith("-") else EventType.CONTRIBUTION,
            date.fromisoformat(day),
            amount=rupees(n.removeprefix("-")),
        )
        for i, (day, n) in enumerate(paid)
    )
    return with_history(changed(a, record_id, attrs={"invested": None}), record_id, events)


# ---------- shares at a price ----------


def test_ma489_a_share_is_as_wide_as_its_number_and_as_tall_as_its_price() -> None:
    _, a = read()
    p, draw, _ = block(a)
    assert (draw.held, draw.noun) == ("174", "shares")
    assert (said(draw.price), said(draw.put), draw.up) == ("2860.01 INR", "1078.17 INR", True)
    assert draw.price_y is not None
    assert draw.put_y is not None
    # The two heights are the two prices on one scale.
    assert abs(draw.put_y / draw.price_y - Decimal("1078.17") / Decimal("2860.01")) < Decimal("0.0001")
    assert plain(p.rest) == "Shares wide, price tall: the area is what they are worth."
    assert told(p, "put") == "187602 INR went in, as recorded: 1078.17 INR a share on average."
    assert told(p, "gain").endswith("Each share is 1781.84 INR over what was paid.")
    assert told(p, "value") == "All of them at 2860.01 INR come to 497642 INR."
    assert ids(p) == ["put", "gain", "units", "price", "whose"]


def test_ma489_the_number_held_is_a_fact_that_counts_and_is_in_no_sentence() -> None:
    _, a = read()
    for record_id, number in ((SHARE, "174"), (FUND, "6,437.512")):
        made = compose_asset_page(a, read()[0], record_id, "INR").picture
        assert made is not None
        units = fact(made, "units")
        assert (units.text, units.counts) == (number, True)
        assert not [s for s in made.says if number in plain(s.text)]
        assert number not in plain(made.rest)


def test_ma489_the_shares_keep_their_pencil() -> None:
    _, a = read()
    v = view(a, read()[0], SHARE)
    p, _, _ = block(a)
    assert [x.field for x in pencils(v)] == ["units"]
    assert [f.edit for f in p.facts if f.edit is not None] == pencils(v)
    # A viewer has none.
    made = holding(view(a, read("mani")[0], SHARE))
    assert made is not None
    assert not [f for f in made.picture.facts if f.edit is not None]


def test_ma489_a_share_with_no_price_paid_draws_no_line_and_asks_for_it() -> None:
    _, a = read()
    p, draw, made = block(a, "nasdaq")
    assert (draw.put, draw.put_y, draw.up) == (None, None, None)
    assert "put" not in ids(p)
    assert "gain" not in ids(p)
    assert told(p, "gain") == "What went in is not on record, so nothing says whether it rose or fell."
    assert [x.title for x in p.asks] == ["Say what was put in, and when"]
    assert {len(s.heights or ()) for s in tried(made).stops} == {1}
    assert not block(a)[0].asks


def test_ma489_a_share_that_fell_lost_and_its_line_is_over_its_block() -> None:
    _, a = read()
    p, draw, _ = block(changed(a, SHARE, attrs={"invested": rupees("600000")}))
    assert draw.up is False
    assert draw.put_y is not None
    assert draw.price_y is not None
    assert draw.put_y > draw.price_y
    gain = fact(p, "gain")
    assert gain.label == "Loss"
    assert gain.change is not None
    assert (gain.change.way, gain.change.good) == ("down", False)
    assert "under what was paid" in told(p, "gain")


def test_ma489_a_share_worth_what_was_paid_neither_rose_nor_fell() -> None:
    _, a = read()
    worth = record(SHARE).state.value
    assert worth is not None
    p, draw, _ = block(changed(a, SHARE, attrs={"invested": worth}))
    assert "gain" not in ids(p)
    assert told(p, "gain") == "It is worth what went in."
    assert draw.price_y == draw.put_y


def test_ma489_a_share_worth_nothing_has_no_height_and_no_price() -> None:
    _, a = read()
    p, draw, _ = block(a, "share_12")
    assert draw.price_y == 0
    assert draw.put_y is not None
    assert draw.put_y > 0
    assert "price" not in ids(p)
    assert told(p, "price") == "No price is on record."
    # With no price there is none to set against what each was bought at.
    assert "Each share" not in told(p, "gain")


def test_ma489_no_line_is_drawn_once_some_were_sold() -> None:
    _, a = read()
    sold = with_history(
        changed(a, SHARE, attrs={"invested": None}),
        SHARE,
        (
            event(SHARE, 1, EventType.CONTRIBUTION, date(2023, 3, 1), amount=rupees("200000")),
            event(SHARE, 2, EventType.WITHDRAWAL, date(2025, 3, 1), amount=rupees("50000")),
        ),
    )
    p, draw, _ = block(sold)
    assert draw.put is None
    assert "on average" not in told(p, "put")
    assert "counting the 50000 INR withdrawn" in told(p, "gain")


def test_ma489_every_price_tried_stands_on_the_blocks_own_scale() -> None:
    _, a = read()
    _, draw, made = block(a)
    w = tried(made)
    assert w.stops[w.at].heights == (draw.price_y, draw.put_y)
    seen = [s.heights[0] for s in w.stops if s.heights]
    assert len(seen) == len(w.stops)
    assert seen == sorted(seen)
    assert all(0 <= y <= 1 for y in seen)
    assert {s.heights[1] for s in w.stops if s.heights} == {draw.put_y}
    assert all([o.key for o in s.outs] == ["value", "gain"] for s in w.stops)


@pytest.mark.parametrize(
    ("owners", "names"),
    [
        (
            (Owner(member="mani", share_pct=Decimal(60)), Owner(member="akash", share_pct=Decimal(40))),
            ("Mani", "Akash"),
        ),
        (THREE, ("Akash", "Mashu", "Mani")),
    ],
)
def test_ma489_joint_shares_are_said_in_the_records_order(owners: tuple[Owner, ...], names: tuple[str, ...]) -> None:
    _, a = read()
    text = told(block(changed(a, SHARE, owners=owners))[0], "whose")
    at = [text.index(n) for n in names]
    assert at == sorted(at)


def test_ma489_a_share_with_no_number_or_a_closed_one() -> None:
    _, a = read()
    assert holding(view(changed(a, SHARE, attrs={"units_held": None}), read()[0], SHARE)) is None
    value = record(SHARE).state.value
    assert value is not None
    p, _, _ = block(valued_at(a, SHARE, value, RecordStatus.CLOSED))
    assert ids(p) == ["put", "gain", "units", "price", "whose"]


@pytest.mark.parametrize(
    ("status", "lead"), [(RecordStatus.SOLD, "It has been sold."), (RecordStatus.CLOSED, "It is closed.")]
)
def test_ma489_a_share_that_is_over_says_so_first(status: RecordStatus, lead: str) -> None:
    p, _, _ = block(over(read()[1], SHARE, status))
    assert plain(p.rest) == f"{lead} Shares wide, price tall: the area is what they were worth."


# ---------- a fund bought every month ----------


def test_ma489_a_fund_is_a_step_a_month_and_its_last_is_what_it_is_worth() -> None:
    _, a = read()
    p, draw, _ = stairs(a)
    first, last = draw.months[0], draw.months[-1]
    assert (draw.count, len(draw.months)) == (46, 46)
    assert (first.label, said(first.paid_in)) == ("Jan 2023", "10000 INR")
    assert (last.label, said(last.paid_in), said(last.worth)) == ("Oct 2026", "460000 INR", "561995 INR")
    assert [m.in_y for m in draw.months] == sorted(m.in_y for m in draw.months)
    assert told(p, "month:0") == "Jan 2023: 10000 INR in, worth about 10000 INR. No gain yet."
    assert told(p, "month:45") == "Oct 2026: 460000 INR in, worth 561995 INR. \u25b2 101995 INR."
    assert p.event == "put"
    # The stairs say neither the units nor their NAV, so both stay beside them.
    assert [fact(p, i).drawn for i in ("units", "price")] == [False, False]
    # Only the last value is on record, and the page says so.
    assert [n.title for n in p.notes] == ["Only the last value is on record"]


def test_ma489_a_fund_says_the_gain_its_months_do() -> None:
    _, a = read()
    p, draw, _ = stairs(a)
    gain, last = fact(p, "gain").change, draw.months[-1]
    assert gain is not None
    assert gain.fig is not None
    assert gain.fig.amount == last.worth.amount - last.paid_in.amount


def test_ma489_payments_that_started_late_or_stopped_keep_a_month_each() -> None:
    _, a = read()
    late = stairs(flows(a, ("2026-08-10", "250000"), ("2026-09-10", "250000")))[1]
    assert (late.count, [m.label for m in late.months]) == (2, ["Aug 2026", "Sep 2026", "Oct 2026"])
    # The payments stopped in 2024: the stairs go flat, and the months go on.
    p, stopped, _ = stairs(flows(a, ("2023-01-10", "200000"), ("2024-01-10", "200000")))
    assert stopped.count == 2
    assert len(stopped.months) == 46
    assert {said(m.paid_in) for m in stopped.months[12:]} == {"400000 INR"}
    assert len([s for s in p.says if s.key.startswith("month:")]) == 46


def test_ma489_a_fund_that_fell_lost() -> None:
    _, a = read()
    p, draw, made = stairs(flows(a, ("2023-01-10", "400000"), ("2024-01-10", "400000")))
    assert draw.months[-1].y < draw.months[-1].in_y
    gain = fact(p, "gain")
    assert (gain.label, gain.change and gain.change.good) == ("Loss", False)
    assert "\u25bc" in told(p, "month:45")
    assert all(0 <= y <= 1 for s in tried(made).stops for y in s.heights or ())


def test_ma489_some_units_sold_bring_the_stairs_down() -> None:
    _, a = read()
    _, draw, _ = stairs(flows(a, ("2023-01-10", "500000"), ("2024-01-10", "-100000")))
    assert said(draw.months[11].paid_in) == "500000 INR"
    assert said(draw.months[-1].paid_in) == "400000 INR"
    assert draw.count == 1


def test_ma489_a_fund_with_no_payment_on_record_is_its_units_at_their_nav() -> None:
    _, a = read()
    bare = with_history(a, FUND, ())
    assert plan(view(bare, read()[0], FUND)) is None
    made = compose_asset_page(bare, read()[0], FUND, "GBP").picture
    assert made is not None
    assert isinstance(made.draw, HoldingDraw)
    assert made.draw.noun == "units"
    assert fact(made, "price").label == "NAV"


def test_ma489_a_fund_that_is_over_says_so_first_and_lights_no_next_payment() -> None:
    p, _, _ = stairs(over(read()[1], FUND, RecordStatus.CLOSED))
    assert plain(p.rest) == "It is closed. Each step is a payment. The line is what they were worth."
    assert p.event == "value"
    for status, has_next in ((RecordStatus.CLOSED, False), (RecordStatus.OPEN, True)):
        page = compose_asset_page(over(read()[1], FUND, status), read()[0], FUND, "GBP")
        rows = [r.id for x in page.sections if x.kind == "events" for r in x.rows]
        assert ("next" in rows) is has_next


def test_ma489_a_price_tried_moves_the_fund_and_not_what_went_in() -> None:
    _, a = read()
    _, draw, made = stairs(a)
    w, last = tried(made), draw.months[-1]
    assert w.stops[w.at].heights == (last.y, last.in_y)
    assert {s.heights[1] for s in w.stops if s.heights} == {last.in_y}
    assert [s.heights[0] for s in w.stops if s.heights] == sorted(s.heights[0] for s in w.stops if s.heights)


# ---------- every one of them ----------


@pytest.mark.parametrize("currency", ["GBP", "INR"])
@pytest.mark.parametrize("member", ["akash", "mani"])
def test_ma489_every_share_and_fund_of_the_household_is_drawn(currency: Currency, member: str) -> None:
    reader, a = read(member)
    drawn: list[str] = []
    for record_id in asset_ids():
        v = view(a, reader, record_id, currency)
        if builder_of(v.s.holding) not in {"holding", "fund"}:
            continue
        p = compose_asset_page(a, reader, record_id, currency).picture
        assert p is not None, record_id
        assert isinstance(p.draw, HoldingDraw | PlanDraw), record_id
        assert lit(p) <= {s.key for s in p.says}, record_id
        assert not list(amounts_in_words(p)), record_id
        assert pencils(v) == [f.edit for f in p.facts if f.edit is not None], record_id
        if isinstance(p.draw, HoldingDraw):
            assert WIDE.compare(p.draw.price_y or Decimal(0), Decimal(1)) <= 0
        drawn.append(record_id)
    assert FUND in drawn
    assert SHARE in drawn


def test_ma489_the_household_reads_in_either_currency_with_the_records_own_heights() -> None:
    _, a = read()
    own = block(a)[1]
    other = block(a, currency="INR")[1]
    assert (own.price_y, own.put_y, own.price) == (other.price_y, other.put_y, other.price)


def test_ma489_a_share_priced_in_pounds_is_said_in_pounds() -> None:
    _, a = read()
    p, draw, _ = block(changed(a, "nasdaq", attrs={"invested": gbp("400")}), "nasdaq")
    assert draw.price.currency == "GBP"
    assert said(fact(p, "put").fig) == "400 GBP"
