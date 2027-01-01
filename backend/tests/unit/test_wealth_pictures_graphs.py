"""The columns at the end of an investment account's graph and a pension's (MA-489, 1a), over the made-up accounts of
`tests/accounts.py` and the made-up pensions of `tests/pensions.py`."""

from collections.abc import Iterable
from decimal import Decimal

import pytest

from mypaisa_agent.domain.asset_sheet import AssetSheet, CurveSection, GrewSection
from mypaisa_agent.domain.assets import WhatIf
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.pictures import GraphCol, GraphDraw, GraphRead, Picture
from mypaisa_agent.domain.records import Owner, RecordStatus
from mypaisa_agent.wealth.asset_page import compose_asset_page
from mypaisa_agent.wealth.pictures.graphs import account, pension
from tests.accounts import BOARD, Accounts, Board, balance, only, paid
from tests.accounts import account as board_of
from tests.pensions import BOARD as POTS
from tests.pensions import Pot, board, pensions
from tests.unit.test_wealth_accounts import plain, said, section
from tests.unit.test_wealth_asset_sheet import read
from tests.unit.test_wealth_pictures_homes import amounts_in_words, fact, ids, over, told, view

NEAR = Decimal("0.00001")
DRAWN = ("isa", "demat", "gia", "folio")
GROWN = ("grew", "line", "five_only", "fell", "nps", "forecast")
HALVES = (Owner(member="mashu", share_pct=Decimal(50)), Owner(member="akash", share_pct=Decimal(50)))


def page(held: Accounts, record_id: str, currency: Currency = "GBP", member: str = "akash") -> AssetSheet:
    reader, a = held.read(member)
    return compose_asset_page(a, reader, record_id, currency)


def closed(held: Accounts, record_id: str) -> Picture:
    reader, a = held.read()
    return picture(compose_asset_page(over(a, record_id, RecordStatus.CLOSED), reader, record_id, "GBP"))


def picture(doc: AssetSheet) -> Picture:
    assert doc.picture is not None
    return doc.picture


def graph(doc: AssetSheet) -> GraphDraw:
    draw = picture(doc).draw
    assert isinstance(draw, GraphDraw)
    return draw


def tried(doc: AssetSheet) -> WhatIf:
    assert doc.trail is not None
    assert doc.trail.what_if is not None
    return doc.trail.what_if


def one(b: Board) -> Accounts:
    return Accounts({"x": b})


def at(draw: GraphDraw, range_id: str, day: str | None = None) -> GraphRead:
    (found,) = [x for x in draw.reads if x.range == range_id and x.day == day]
    return found


def cols(x: GraphRead) -> list[tuple[str, str, str]]:
    return [(c.key, c.label, said(c.fig)) for c in x.cols]


def amounts(x: GraphRead) -> dict[str, Decimal]:
    """Each column's amount, below nothing where it fell."""
    fell = {c.key: (c.fig.pre or "").endswith(("\u25bc ", "\u2212")) for c in x.cols}
    return {c.key: -c.fig.amount if fell[c.key] else c.fig.amount for c in x.cols}


def adds_up(x: GraphRead) -> bool:
    n = amounts(x)
    if set(n) == {"now"}:
        return True
    there = n.get("then", Decimal(0)) + n.get("in", Decimal(0)) - n.get("out", Decimal(0)) + n["gain"]
    # A pension's part between two totals is an estimate, whole on its own.
    slack = 1 if any("\u2248" in (c.fig.pre or "") for c in x.cols) else 0
    return abs(there - n["now"]) <= slack


def lengths(held: Iterable[GraphRead]) -> list[Decimal]:
    return [n for x in held for c in x.cols for n in (c.low, c.high)]


def lit(p: Picture, draw: GraphDraw | None) -> set[str]:
    keys = {key for f in p.facts for key in f.lights} | {s.key for s in p.sums}
    return keys if draw is None else keys | {c.key for x in draw.reads for c in x.cols}


# ---------- an account ----------


@pytest.mark.parametrize("record_id", DRAWN)
def test_ma489_an_accounts_columns_add_up_in_every_range_and_at_every_balance(record_id: str) -> None:
    doc = page(Accounts(only(record_id)), record_id)
    draw, curve = graph(doc), section(doc, CurveSection)
    drawable = [r for r in curve.ranges if r.off is None]
    assert {x.range for x in draw.reads} == {r.id for r in drawable}
    for r in drawable:
        assert [x.day for x in draw.reads if x.range == r.id] == [
            None,
            *(p.day for p in curve.points if p.day >= r.start),
        ]
    assert not [(x.range, x.day) for x in draw.reads if not adds_up(x)]
    assert all(0 <= n <= 1 for n in lengths(draw.reads))
    assert all(c.low <= c.high for x in draw.reads for c in x.cols)


def test_ma489_the_whole_view_counts_from_the_first_payment() -> None:
    doc = page(Accounts(only("isa")), "isa")
    draw = graph(doc)
    assert cols(at(draw, "all")) == [
        ("in", "Put in", "24000 GBP"),
        ("out", "Withdrawn", "1500 GBP"),
        ("gain", "Rose 19.0%", "\u25b2 4560 GBP"),
        ("now", "Now", "27060 GBP"),
    ]
    assert plain(picture(doc).rest) == "24000 GBP in, 1500 GBP out. What stayed in has grown to 27060 GBP."


def test_ma489_a_view_that_starts_above_nothing_counts_from_its_first_balance() -> None:
    doc = page(Accounts(only("isa")), "isa")
    draw, curve = graph(doc), section(doc, CurveSection)
    assert next(r for r in curve.ranges if r.id == "1y").low > 0
    assert cols(at(draw, "1y")) == [
        ("then", "Then", "19240 GBP"),
        ("in", "Paid in", "5500 GBP"),
        ("out", "Withdrawn", "0 GBP"),
        ("gain", "Rose", "\u25b2 2320 GBP"),
        ("now", "Now", "27060 GBP"),
    ]
    assert told(picture(doc), "rest:1y") == "From 19240 GBP on 5 Jan 2026: 5500 GBP in, \u25b2 2320 GBP gained."
    # An older balance is called by its month.
    assert at(draw, "1y", "2026-04-05").cols[-1].label == "Apr 2026"


def test_ma489_each_column_stands_on_the_curves_own_scale() -> None:
    doc = page(Accounts(only("isa")), "isa")
    draw, curve = graph(doc), section(doc, CurveSection)
    for r in (r for r in curve.ranges if r.off is None):
        for p in (p for p in curve.points if p.day >= r.start):
            now = at(draw, r.id, p.day).cols[-1]
            assert abs(now.high - (p.y - r.low) / (r.high - r.low)) < NEAR, (r.id, p.day)


def test_ma489_an_account_that_lost_fell_and_is_not_good() -> None:
    doc = page(Accounts(only("gia")), "gia")
    gain = at(graph(doc), "all").cols[2]
    assert (gain.label, said(gain.fig), gain.good) == ("Fell 11.0%", "\u25bc 880 GBP", False)
    assert "has fallen to" in plain(picture(doc).rest)
    assert "lost." in told(picture(doc), "rest:1y")


def test_ma489_a_fee_is_part_of_what_was_withdrawn() -> None:
    held = one(board_of("2026-03-31:5200 2026-11-30:5600", "2025-01-06:5000"))
    held.add("x", paid("2026-05-05", "-25", note="Fee for the year"))
    doc = page(held, "x")
    assert amounts(at(graph(doc), "all"))["out"] == 25
    assert "fee" in told(picture(doc), "out").lower()
    assert not [x for x in graph(doc).reads if not adds_up(x)]


def test_ma489_an_account_with_pence_adds_up_to_the_penny() -> None:
    doc = page(one(board_of("2026-03-31:1000.40 2026-11-30:1234.56", "2025-01-06:999.99 2026-05-05:100.33")), "x")
    assert amounts(at(graph(doc), "all")) == {
        "in": Decimal("1100.32"),
        "out": 0,
        "gain": Decimal("134.24"),
        "now": Decimal("1234.56"),
    }
    assert all(adds_up(x) for x in graph(doc).reads)


def test_ma489_a_balance_before_any_payment_has_only_its_own_column() -> None:
    doc = page(one(board_of("2024-01-31:900 2026-03-31:3100 2026-11-30:3300", "2026-01-05:3000")), "x")
    assert [c.key for c in at(graph(doc), "all", "2024-01-31").cols] == ["now"]
    assert told(picture(doc), "at:2024-01-31").endswith("900 GBP. No payment is on record by then.")


def test_ma489_balances_with_no_payment_are_more_or_less_and_never_a_gain() -> None:
    doc = page(one(board_of("2026-03-31:3100 2026-11-30:3300")), "x")
    assert cols(at(graph(doc), "all")) == [
        ("then", "Then", "3100 GBP"),
        ("gain", "More", "+200 GBP"),
        ("now", "Now", "3300 GBP"),
    ]
    assert at(graph(doc), "all").cols[1].good is None
    assert "Mar 2026" not in told(picture(doc), "gain")
    assert told(picture(doc), "in") == "What went in is not on record."
    assert plain(picture(doc).rest) == "From 3100 GBP on 31 Mar 2026: 200 GBP more. What went in is not on record."
    less = page(one(board_of("2026-03-31:3100 2026-11-30:3000")), "x")
    assert cols(at(graph(less), "all"))[1] == ("gain", "Less", "\u2212100 GBP")
    assert plain(picture(less).rest) == "From 3100 GBP on 31 Mar 2026: 100 GBP less. What went in is not on record."


def test_ma489_one_balance_has_no_graph_but_says_whether_it_fell() -> None:
    doc = page(Accounts(only("isa_m")), "isa_m")
    p = picture(doc)
    assert p.draw is None
    assert [(s.label, said(s.fig), s.sign) for s in p.sums] == [
        ("Put in", "9000 GBP", "\u2212"),
        ("Fell", "360 GBP", "="),
        ("Now", "8640 GBP", None),
    ]
    assert fact(p, "gain").label == "Loss"
    assert [x.title for x in p.asks] == ["Send past balances"]
    w = tried(doc)
    assert {o.key for s in w.stops for o in s.outs if o.label in {"Gain", "Loss"}} == {"gain"}
    assert all(s.heights is None for s in w.stops)


def test_ma489_one_balance_and_nothing_else_is_left_to_its_slice() -> None:
    reader, a = Accounts(only("demat_m")).read()
    assert account(view(a, reader, "demat_m")) is None
    p = picture(page(Accounts(only("demat_m")), "demat_m"))
    assert p.draw is not None
    assert p.draw.kind == "slice"


def test_ma489_an_account_worth_nothing_is_still_drawn() -> None:
    draw = graph(page(one(board_of("2026-03-31:500 2026-11-30:0", "2026-01-05:500")), "x"))
    assert amounts(at(draw, "all")) == {"in": 500, "out": 0, "gain": -500, "now": 0}
    assert at(draw, "all").cols[-1].high == 0


def test_ma489_a_payment_after_the_newest_balance_is_said_and_not_counted() -> None:
    held = one(board_of("2026-03-31:3100 2026-11-30:3300", "2026-01-05:3000")).add("x", paid("2026-12-04", "500"))
    doc = page(held, "x")
    assert amounts(at(graph(doc), "all"))["in"] == 3000
    assert told(picture(doc), "payments").endswith("1 of them came after the newest balance, and is not drawn.")
    held.add("x", paid("2026-12-05", "500"))
    two = told(picture(page(held, "x")), "payments")
    assert two.endswith("2 of them came after the newest balance, and are not drawn.")


@pytest.mark.parametrize(
    ("newest", "out", "rest"),
    [
        ("0", "1000", "900 GBP in, 1000 GBP out. There is 0 GBP there now."),
        ("300", "1000", "900 GBP in, 1000 GBP out. There is 300 GBP there now."),
        ("300", "900", "900 GBP in, 900 GBP out. There is 300 GBP there now."),
        ("0", "800", "900 GBP in, 800 GBP out. What stayed in has fallen to 0 GBP."),
    ],
)
def test_ma489_an_account_with_all_it_was_given_taken_out_has_nothing_that_stayed_in(
    newest: str, out: str, rest: str
) -> None:
    p = picture(page(one(board_of(f"2026-03-31:1000 2026-11-30:{newest}", f"2025-01-06:900 2026-05-05:-{out}")), "x"))
    assert plain(p.rest) == told(p, "rest:all") == rest


def test_ma489_a_balance_with_more_out_than_in_is_not_said_to_stand_on_less_than_nothing() -> None:
    p = picture(page(one(board_of("2026-03-31:1000 2026-11-30:300", "2025-01-06:900 2026-05-05:-1000")), "x"))
    assert told(p, "at:2026-11-30") == "Mon 30 Nov 2026: 300 GBP. \u25b2 400 GBP, 44.4%."
    assert told(p, "at:2026-03-31") == "Tue 31 Mar 2026: 1000 GBP on 900 GBP in, net. \u25b2 100 GBP, 11.1%."


@pytest.mark.parametrize("record_id", DRAWN)
def test_ma489_every_balance_tried_is_on_one_scale_with_what_went_in(record_id: str) -> None:
    doc = page(Accounts(only(record_id)), record_id)
    w, draw = tried(doc), graph(doc)
    held = [s.heights for s in w.stops if s.heights]
    assert len(held) == len(w.stops)
    assert {len(h) for h in held} == {4}
    assert all(0 <= n <= 1 for h in held for n in h)
    assert len({(h[0], h[1], h[3]) for h in held}) == 1
    assert [h[2] for h in held] == sorted(h[2] for h in held)
    # The whole view, shortened, stands where the balance today does.
    assert abs(at(draw, "all").cols[-1].high * held[w.at][3] - held[w.at][2]) < NEAR
    assert abs(at(draw, "all").cols[0].high * held[w.at][3] - held[w.at][0]) < NEAR


# ---------- a pension ----------


@pytest.mark.parametrize("record_id", GROWN)
def test_ma489_a_pensions_columns_add_up_in_every_range_and_at_every_value(record_id: str) -> None:
    doc = page(board(record_id), record_id)
    draw, grew = graph(doc), section(doc, GrewSection)
    drawable = [r for r in grew.ranges if r.off is None]
    assert {x.range for x in draw.reads} == {r.id for r in drawable}
    for r in drawable:
        assert [x.day for x in draw.reads if x.range == r.id] == [None, *(p.day for p in r.points)]
        assert [at(draw, r.id, p.day).cols[-1].high for p in r.points] == [p.y for p in r.points]
    assert not [(x.range, x.day) for x in draw.reads if not adds_up(x)]
    assert all(0 <= n <= 1 for n in lengths(draw.reads))
    assert all(c.low <= c.high for x in draw.reads for c in x.cols)


def test_ma489_a_pension_splits_what_was_paid_in_from_its_growth() -> None:
    doc = page(board("grew"), "grew")
    assert cols(at(graph(doc), "5y")) == [
        ("then", "Then", "3240 GBP"),
        ("in", "Paid in", "13800 GBP"),
        ("gain", "Growth", "\u25b2 4016 GBP"),
        ("now", "Now", "21056 GBP"),
    ]
    assert plain(picture(doc).rest) == "In 5 years: 13800 GBP paid in, \u25b2 4016 GBP gained."
    assert "This view starts at" in told(picture(doc), "rest:1y")


@pytest.mark.parametrize(("record_id", "range_id", "day"), [("line", "5y", None), ("five_only", "3y", None)])
def test_ma489_money_paid_in_is_never_called_growth(record_id: str, range_id: str, day: str | None) -> None:
    """A stretch whose payments are not on record is more or less, neither good nor bad."""
    doc = page(board(record_id), record_id)
    held: tuple[GraphCol, ...] = at(graph(doc), range_id, day).cols
    assert [c.key for c in held] == ["then", "gain", "now"]
    assert (held[1].label, held[1].good) == ("More", None)
    assert held[1].fig.pre == "+"
    assert "paid in and growth together" in told(picture(doc), f"rest:{range_id}")


def test_ma489_a_pension_that_fell_lost() -> None:
    doc = page(board("fell"), "fell")
    gain = at(graph(doc), "all").cols[2]
    assert (gain.label, said(gain.fig), gain.good) == ("Lost", "\u25bc 1650 GBP", False)
    assert "lost by investing" in told(picture(doc), "gain")
    assert [(y.label, y.change.way) for y in graph(doc).years] == [("2026", "down"), ("2025", "up")]


def test_ma489_money_taken_out_of_a_pension_is_a_column_of_its_own() -> None:
    pot = Pot(values="2025-12-23:9000 2026-03-23:9600 2026-12-23:7500", paid="2026-01-10:500 2026-06-01:-2500")
    doc = page(pensions({"x": pot}), "x")
    held = graph(doc).reads[0]
    assert [c.key for c in held.cols] == ["then", "out", "gain", "now"]
    assert held.cols[1].label == "Taken out"
    assert said(held.cols[1].fig) == "2000 GBP"
    assert all(adds_up(x) for x in graph(doc).reads)
    assert "taken out" in told(picture(doc), "out")
    # In March more had gone in than come out, so that value has a column paid in, with its own sentence.
    assert "in" in {c.key for x in graph(doc).reads for c in x.cols}
    assert told(picture(doc), "in") == "What was paid in by the day shown."


def test_ma489_one_balance_with_some_withdrawn_says_so_and_adds_up() -> None:
    p = picture(page(one(board_of("2026-11-30:4000", "2025-01-06:5000 2026-02-02:-1500")), "x"))
    assert ids(p) == ["put", "out", "gain", "now"]
    assert [(s.key, said(s.fig), s.sign) for s in p.sums] == [
        ("in", "5000 GBP", "\u2212"),
        ("out", "1500 GBP", "+"),
        ("gain", "500 GBP", "="),
        ("now", "4000 GBP", None),
    ]
    assert "came out" in plain(p.rest)


def test_ma489_each_years_growth_is_said_newest_first() -> None:
    draw = graph(page(board("grew"), "grew"))
    assert [y.label for y in draw.years] == ["2026", "2025", "2024", "2023", "2022"]
    assert max(y.y for y in draw.years) == 1
    # What each year added is what the whole stretch did.
    whole = sum(y.change.fig.amount for y in draw.years)
    assert whole == 21056 - 3240
    # Paid in and growth together is a part of nothing.
    assert {(y.change.pct, y.change.size) for y in draw.years} == {(None, None)}
    assert graph(page(board("five_only"), "five_only")).years == ()


def test_ma489_a_pension_of_five_values() -> None:
    """Only five values, a year apart, and no payment."""
    values = "2022-12-23:4000 2023-12-23:5200 2024-12-23:5100 2025-12-23:7000 2026-12-23:7000"
    doc = page(pensions({"x": Pot(values=values)}), "x")
    draw, p = graph(doc), picture(doc)
    assert fact(p, "values").text == "5"
    assert all(adds_up(x) for x in draw.reads)
    # A year that did not move has no change to say, and the others keep their years.
    assert [(y.label, y.change.way) for y in draw.years] == [("2025", "up"), ("2024", "down"), ("2023", "up")]


def test_ma489_one_value_has_no_line_and_asks_for_the_providers_graph() -> None:
    p = picture(page(board("one"), "one"))
    assert p.draw is None
    assert plain(p.rest) == "48200 GBP on Wed 23 Dec 2026 is the one value so far, so there is no growth to show yet."
    assert len(p.asks) == 1


def test_ma489_a_pension_that_pays_an_income_has_no_pot_and_no_graph() -> None:
    p = picture(page(board("income"), "income"))
    assert p.draw is None
    assert plain(p.rest) == "It pays nothing yet, and 540 GBP from 65, for life."
    assert ids(p) == ["now", "later"]


@pytest.mark.parametrize("record_id", GROWN)
def test_ma489_every_rate_tried_is_on_one_scale_with_todays_value(record_id: str) -> None:
    doc = page(board(record_id), record_id)
    w = tried(doc)
    held = [s.heights for s in w.stops if s.heights]
    assert len(held) == len(w.stops)
    assert all(0 < n <= 1 for h in held for n in h)
    assert len({(h[0], h[2]) for h in held}) == 1
    # No growth is today's value, and more growth is taller.
    assert held[0][1] == held[0][0]
    assert [h[1] for h in held] == sorted(h[1] for h in held)
    # The widest view, shortened, stands at today's height when its scale starts at nothing.
    r = next(r for r in section(doc, GrewSection).ranges if r.id == section(doc, GrewSection).start)
    if not any("starts at" in (x.text or "") for x in r.foot):
        assert abs(r.points[-1].y * held[0][2] - held[0][0]) < Decimal("0.0001")
    assert {o.key for s in w.stops for o in s.outs} == {"now", "gain"}


# ---------- both ----------


@pytest.mark.parametrize("record_id", ["isa", "isa_m"])
def test_ma489_an_account_that_is_over_says_so_first(record_id: str) -> None:
    p = closed(Accounts(only(record_id)), record_id)
    rests = [plain(p.rest), *(plain(s.text) for s in p.says if s.key.startswith("rest:"))]
    assert all(x.startswith("It is closed. ") for x in rests)


def test_ma489_a_pension_that_is_over_says_so_first_in_every_range() -> None:
    p = closed(board("grew"), "grew")
    assert plain(p.rest) == "It is closed. In 5 years: 13800 GBP paid in, \u25b2 4016 GBP gained."
    ranges = [plain(s.text) for s in p.says if s.key.startswith("rest:")]
    assert len(ranges) > 1
    assert all(x.startswith("It is closed. ") for x in ranges)
    one_value = plain(closed(board("one"), "one").rest)
    assert one_value == "It is closed. 48200 GBP on Wed 23 Dec 2026 is the one value on record."
    income = plain(closed(board("income"), "income").rest)
    assert income == "It is closed. It was to pay 540 GBP from 65, for life."


def _held() -> Iterable[tuple[Accounts, str]]:
    accounts, pots = Accounts(dict(BOARD)), board(*POTS)
    yield from ((accounts, i) for i in BOARD)
    yield from ((pots, i) for i in POTS)


@pytest.mark.parametrize("currency", ["GBP", "INR"])
@pytest.mark.parametrize("member", ["akash", "mashu"])
def test_ma489_every_column_and_figure_has_its_sentence_and_no_words_hold_an_amount(
    currency: Currency, member: str
) -> None:
    for held, record_id in _held():
        p = picture(page(held, record_id, currency, member))
        draw = p.draw if isinstance(p.draw, GraphDraw) else None
        keys = [s.key for s in p.says]
        assert lit(p, draw) <= set(keys), record_id
        assert len(keys) == len(set(keys)), record_id
        assert not list(amounts_in_words(p)), record_id
        if draw is not None:
            assert {f"rest:{x.range}" for x in draw.reads} <= set(keys), record_id
            assert {f"at:{x.day}" for x in draw.reads if x.day} <= set(keys), record_id


def test_ma489_a_joint_account_and_a_joint_pension_are_drawn_whole() -> None:
    joint = board_of("2026-03-31:3100 2026-11-30:3300", "2026-01-05:3000", owners=HALVES)
    alone = board_of("2026-03-31:3100 2026-11-30:3300", "2026-01-05:3000")
    assert graph(page(one(joint), "x")) == graph(page(one(alone), "x"))
    pot = Pot(values="2025-12-23:10000 2026-12-23:12000", owners=HALVES)
    assert amounts(graph(page(pensions({"x": pot}), "x")).reads[0])["now"] == 12000


def test_ma489_every_pension_of_the_household_is_drawn_or_said() -> None:
    reader, a = read()
    for record_id in ("workplace_pension_1", "workplace_pension_2", "nps_1", "pension_arun", "sipp_asha"):
        made = pension(view(a, reader, record_id))
        assert made is not None, record_id
        assert made.picture.draw is None or adds_up(graph(compose_asset_page(a, reader, record_id, "GBP")).reads[0])


def test_ma489_a_balance_added_moves_the_newest_column() -> None:
    held = one(board_of("2026-03-31:3100 2026-11-30:3300", "2026-01-05:3000")).add("x", balance("2026-12-20", "3500"))
    assert amounts(at(graph(page(held, "x")), "all"))["now"] == 3500
