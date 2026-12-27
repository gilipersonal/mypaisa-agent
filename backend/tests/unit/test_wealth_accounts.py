"""MA-459 (investments-design §§2, 3): an investment account's sheet, on the picked board's made-up accounts, each
opened on its newest balance's day and given its history afterwards (`tests/accounts.py`). The figures asserted are the
board's own."""

import random
import re
from collections.abc import Iterator
from datetime import date
from decimal import Decimal
from typing import cast

import pytest
from pydantic import BaseModel

from mypaisa_agent.domain.asset_sheet import (
    AssetSheet,
    ChartTick,
    CurveRange,
    CurveSection,
    InsideSection,
    LedgerSection,
    ReturnCell,
    ReturnsSection,
    SingleSection,
    WentInSection,
)
from mypaisa_agent.domain.assets import AssetFigures, Bit
from mypaisa_agent.domain.inside import Part, inside_text
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig, RecordEdit
from mypaisa_agent.domain.records import EventDraft, Owner
from mypaisa_agent.services.masking import HIDDEN, mask_document
from mypaisa_agent.wealth.accounts import read_account, runs_of
from mypaisa_agent.wealth.asset_sheet import asset_of, compose_asset
from mypaisa_agent.wealth.corrections import current_text, figure_of
from mypaisa_agent.wealth.curve import nice_step, scale_text, tax_label, tax_start
from mypaisa_agent.wealth.ledger import Entry
from mypaisa_agent.wealth.returns import growth_of
from tests.accounts import BOARD, TODAY, Accounts, Board, account, amended, balance, dated, money, only, paid

MINUS = "\u2212"
A_SIGN = re.compile(r"[£₹$€]\s*[\d.,]*\d")


def sheet_of(held: Accounts, record_id: str, currency: Currency = "GBP", member: str = "akash") -> AssetSheet:
    reader, a = held.read(member)
    return compose_asset(a, reader, record_id, currency)


def section[S](doc: AssetSheet, kind: type[S]) -> S:
    (found,) = [s for s in doc.sections if isinstance(s, kind)]
    return found


def cell(doc: AssetSheet, cell_id: str) -> ReturnCell:
    (found,) = [c for c in section(doc, ReturnsSection).cells if c.id == cell_id]
    return found


def plain(bits: tuple[Bit, ...] | None) -> str:
    """A sentence with its amounts as plain text, for reading in a test."""
    return "".join(b.text if b.text is not None else said(b.fig) for b in bits or ())


def said(fig: Fig | None) -> str:
    return "" if fig is None else f"{fig.pre or ''}{fig.amount} {fig.currency}"


def foot_of(doc: AssetSheet) -> list[str]:
    return [plain(line) for line in section(doc, ReturnsSection).foot or ()]


def walk(node: object, path: str = "$") -> Iterator[tuple[str, object]]:
    yield path, node
    if isinstance(node, BaseModel):
        for name in type(node).model_fields:
            yield from walk(getattr(node, name), f"{path}.{name}")
    elif isinstance(node, tuple):
        for i, item in enumerate(cast("tuple[object, ...]", node)):
            yield from walk(item, f"{path}[{i}]")


def one(b: Board, *later: EventDraft) -> Accounts:
    """A household with one account, `x`, and what is recorded on it last."""
    held = Accounts({"x": b})
    return held.add("x", *later) if later else held


@pytest.fixture(scope="module")
def board() -> Accounts:
    return Accounts()


# ---------- the board's figures ----------


def test_ma459_the_isa_is_solved_over_44_flows_at_9_4_and_gained_4560(board: Accounts) -> None:
    doc = sheet_of(board, "isa")
    assert (said(doc.value), said(doc.alt), doc.value_note) == ("27060 GBP", "2976600 INR", "on Mon 21 Dec 2026")
    assert (doc.over, doc.title) == ("Akash · UK · Harbour Invest", "Stocks and Shares ISA")
    assert (doc.chips, doc.xirr) == ((), None)
    put, out, gain, xirr = (cell(doc, i) for i in ("put_in", "taken_out", "gain", "xirr"))
    assert (said(put.fig), plain(put.note), put.edit) == ("24000 GBP", "42 payments", None)
    assert (said(out.fig), plain(out.note)) == ("1500 GBP", "once, on Tue 17 Jun 2025")
    assert (gain.label, said(gain.fig), gain.pct, gain.up) == ("Gain", "▲ 4560 GBP", "19.0%", True)
    assert (xirr.text, plain(xirr.note)) == ("9.4%", "a year, from 43 payments")
    assert xirr.chip is not None
    assert (xirr.chip.text, xirr.chip.tone) == ("From pay-ins", "neutral")
    assert [(c.label, c.text, plain(c.note)) for c in (cell(doc, "first"), cell(doc, "last"))] == [
        ("First payment", "Mon 3 Jul 2023", "3500 GBP"),
        ("Last payment", "Tue 1 Dec 2026", "500 GBP"),
    ]
    assert section(doc, ReturnsSection).foot is None
    assert [s.kind for s in doc.sections] == ["curve", "returns", "ledger", "inside", "details", "files"]


@pytest.mark.parametrize("seed", [1, 2, 3])
def test_ma459_the_order_payments_are_recorded_in_changes_no_figure(board: Accounts, seed: int) -> None:
    shuffled = Accounts(only("isa"), random.Random(seed))  # noqa: S311 - a fixed seed, so a failure can be read again
    ids = re.compile(r"(event|run)\.\d+")  # a row is named by its event, which the order does change

    def shown(held: Accounts) -> str:
        return ids.sub("event", sheet_of(held, "isa").model_dump_json())

    seqs = [e.type for e in shuffled.store.of("household").events["isa"]]
    assert seqs != [e.type for e in board.store.of("household").events["isa"]]
    assert shown(shuffled) == shown(board)


@pytest.mark.parametrize(
    ("record_id", "put", "gain", "pct", "word", "xirr", "flows"),
    [
        ("gia", "8000 GBP", "▼ 880 GBP", f"{MINUS}11.0%", "Loss", f"{MINUS}5.4%", 6),
        ("demat", "880000 INR", "▲ 220000 INR", "25.0%", "Gain", "10.8%", 8),
        ("folio", "396000 INR", "▲ 79200 INR", "20.0%", "Gain", "12.6%", 37),
    ],
)
def test_ma459_each_dated_account_is_the_boards(  # noqa: PLR0913, PLR0917 - the board's own columns
    board: Accounts, record_id: str, put: str, gain: str, pct: str, word: str, xirr: str, flows: int
) -> None:
    doc = sheet_of(board, record_id)
    g, x = cell(doc, "gain"), cell(doc, "xirr")
    assert said(cell(doc, "put_in").fig) == put
    assert (g.label, said(g.fig), g.pct, g.up) == (word, gain, pct, word == "Gain")
    assert (x.text, plain(x.note)) == (xirr, f"a year, from {flows - 1} payments")
    assert (cell(doc, "taken_out").text, plain(cell(doc, "taken_out").note)) == ("Nothing", "no withdrawal on record")


def test_ma459_each_solved_rate_is_a_plain_bisections_too(board: Accounts) -> None:
    """The engine's rate against one worked out apart from it, in floats, from the board's own payments."""
    for record_id in ("isa", "gia", "demat", "folio"):
        b = BOARD[record_id]
        day, value = dated(b.balances)[-1]
        flows = [*((d, -float(n)) for d, n in dated(b.flows)), (day, float(value))]
        first = min(d for d, _ in flows)
        low, high = -0.9, 1.0
        for _ in range(200):
            mid = (low + high) / 2
            net = sum(n / (1 + mid) ** ((d - first).days / 365.25) for d, n in flows)
            low, high = (mid, high) if net > 0 else (low, mid)
        _, a = board.read()
        holding = asset_of(a, record_id)
        assert holding is not None
        growth = growth_of(holding, a.history[record_id], a.settings)
        assert growth.rate_pct is not None
        assert float(growth.rate_pct) == pytest.approx(low * 100, abs=1e-6)


def test_ma459_a_total_with_no_dates_is_a_loss_at_an_assumed_rate_that_says_so(board: Accounts) -> None:
    doc = sheet_of(board, "isa_m")
    put, out, gain, xirr = (cell(doc, i) for i in ("put_in", "taken_out", "gain", "xirr"))
    assert (said(put.fig), plain(put.note)) == ("9000 GBP", "the total, no dates")
    assert put.edit is not None
    assert (put.edit.field, put.edit.current) == ("invested", "9000")
    assert (out.text, plain(out.note)) == ("Nothing", "none given")
    assert (gain.label, said(gain.fig), gain.pct) == ("Loss", "▼ 360 GBP", f"{MINUS}4.0%")
    assert (xirr.text, plain(xirr.note)) == ("6.0%", "assumed, not earned: this account is below what went in")
    assert xirr.chip is not None
    assert (xirr.chip.text, xirr.chip.tone) == ("Default", "pause")
    two = section(doc, WentInSection)
    assert [(r.label, said(r.fig), r.share) for r in two.rows] == [
        ("Put in", "9000 GBP", Decimal(1)),
        ("Balance", "8640 GBP", Decimal("0.96")),
    ]
    assert two.aside == "no dates yet"
    assert two.ask is not None
    assert [s.kind for s in doc.sections] == ["went_in", "returns", "inside", "details", "files"]


def test_ma459_one_balance_and_nothing_put_in_says_what_is_missing_never_a_zero(board: Accounts) -> None:
    doc = sheet_of(board, "demat_m", member="mani")
    single = section(doc, SingleSection)
    assert single.title == "One balance on record"
    assert single.text.startswith("Wed 30 Sep 2026. A curve needs at least two balances.")
    assert single.text.endswith("An admin can send both in the chat.")
    assert (cell(doc, "put_in").text, cell(doc, "taken_out").text) == ("Not on record", "Not on record")
    assert (cell(doc, "gain").label, cell(doc, "gain").text) == ("Gain or loss", "Not known")
    assert plain(cell(doc, "xirr").note) == "assumed until the dates are on record"
    assert not [n for _, n in walk(doc) if isinstance(n, RecordEdit)]  # no pencil for a member who is not an admin
    assert doc.lock is not None


# ---------- what counts ----------


def test_ma459_a_payment_after_the_last_balance_is_listed_named_and_counted_in_nothing() -> None:
    b = account("2026-03-31:5200 2026-11-30:6000", "2025-01-06:5000")
    before, after = sheet_of(one(b), "x"), sheet_of(one(b, paid("2026-12-04", "500")), "x")
    for i in ("put_in", "taken_out", "gain", "xirr", "first"):
        assert cell(after, i).model_dump() == cell(before, i).model_dump(), i
    assert section(after, CurveSection) == section(before, CurveSection)
    assert section(before, ReturnsSection).foot is None
    (told,) = foot_of(after)
    assert told == (
        "500 GBP paid in on Fri 4 Dec 2026, after the last balance of Mon 30 Nov 2026, is listed below and left out "
        "here."
    )
    listed = section(after, LedgerSection).payments
    assert listed is not None
    assert (listed.label, plain(listed.runs[0].note)) == ("Payments · 2", "Fri 4 Dec 2026")
    taken = sheet_of(one(b, paid("2026-12-04", "500"), paid("2026-12-05", "-20")), "x")
    (both,) = foot_of(taken)
    assert both.startswith("500 GBP paid in and 20 GBP withdrawn, after the last balance")


def test_ma459_payments_all_after_the_last_balance_leave_the_total_given_to_count() -> None:
    held = one(account("2026-11-30:6000", invested="5000"), paid("2026-12-04", "500"))
    doc = sheet_of(held, "x")
    assert (said(cell(doc, "put_in").fig), cell(doc, "xirr").text) == ("5000 GBP", "6.0%")
    bare = sheet_of(one(account("2026-11-30:6000"), paid("2026-12-04", "500")), "x")
    assert plain(cell(bare, "put_in").note) == "none by the last balance"


@pytest.mark.parametrize(
    ("given", "told"),
    [
        (
            "9000",
            "The total given, 9000 GBP, is 6000 GBP more than the dated payments, which are what counts here.",
        ),
        ("2500", "The total given, 2500 GBP, is 500 GBP less than the dated payments, which are what counts here."),
        ("3000", None),
        ("3000.40", None),  # less than a pound apart: the two read the same
    ],
)
def test_ma459_the_dated_payments_count_over_a_total_that_differs_and_the_foot_says_so(
    given: str, told: str | None
) -> None:
    doc = sheet_of(one(account("2026-03-31:3100 2026-11-30:3300", "2026-01-05:3000", invested=given)), "x")
    put = cell(doc, "put_in")
    assert (said(put.fig), plain(put.note), put.edit) == ("3000 GBP", "1 payment", None)
    assert foot_of(doc) == ([] if told is None else [told])


def test_ma459_an_amended_payment_counts_as_corrected_and_the_balance_stays() -> None:
    b = account("2026-03-31:3100 2026-11-30:3300", "2026-01-05:3000")
    doc = sheet_of(one(b, amended(3, "2025-01-05", "2500.50")), "x")
    was = sheet_of(one(b), "x")
    assert doc.value == was.value
    assert (said(cell(doc, "put_in").fig), cell(doc, "first").text) == ("2501 GBP", "Sun 5 Jan 2025")
    assert (said(cell(doc, "gain").fig), cell(doc, "gain").pct) == ("▲ 800 GBP", "32.0%")
    assert cell(doc, "xirr").text != cell(was, "xirr").text
    row = (section(doc, LedgerSection).payments or pytest.fail("no payments")).runs[0]
    assert row.edits is not None
    assert (row.edits.amount.field, row.edits.amount.current) == ("event.3.amount", "2500.5")
    assert (row.edits.day.field, row.edits.day.current) == ("event.3.day", "2025-01-05")


def test_ma459_withdrawals_alone_have_no_rate_and_nothing_known_was_put_in() -> None:
    doc = sheet_of(one(account("2026-03-31:3100 2026-11-30:3000", "2026-05-05:-200")), "x")
    assert (cell(doc, "put_in").text, said(cell(doc, "taken_out").fig)) == ("Not on record", "200 GBP")
    assert (cell(doc, "gain").text, cell(doc, "xirr").text) == ("Not known", "Not worked out")
    assert plain(cell(doc, "xirr").note) == "the flows on record all go one way"
    curve = section(doc, CurveSection)
    assert (curve.steps, [k.key for k in curve.legend]) == ((), ["balance", "taken"])


def test_ma459_a_gain_of_nothing_is_a_gain_with_no_arrow() -> None:
    doc = sheet_of(one(account("2026-03-31:3000 2026-11-30:3000", "2026-01-05:3000")), "x")
    gain = cell(doc, "gain")
    assert (gain.label, said(gain.fig), gain.pct, gain.up) == ("Gain", "0 GBP", "0.0%", None)


def test_ma459_an_opening_of_nothing_is_no_balance() -> None:
    doc = sheet_of(one(account("2026-11-30:0", "2026-11-30:500")), "x")
    assert section(doc, SingleSection).title == "No balance on record"
    assert plain(cell(doc, "gain").note) == "needs a balance"
    grown = sheet_of(one(account("2026-01-30:0"), balance("2026-06-30", "50"), balance("2026-07-30", "60")), "x")
    assert [p.day for p in section(grown, CurveSection).points] == ["2026-06-30", "2026-07-30"]


def test_ma459_the_last_balance_read_is_always_the_records_own_figure() -> None:
    rng = random.Random(7)  # noqa: S311 - a fixed seed, so a failure can be read again
    for _ in range(40):
        held = one(account("2026-06-30:1000"))
        for _ in range(8):
            day = date(2026, rng.randint(1, 11), rng.randint(1, 28))
            held.add("x", rng.choice((balance, paid))(day, str(rng.randint(1, 5000))))
        _, a = held.read()
        holding = asset_of(a, "x")
        assert holding is not None
        read = read_account(holding, a.history["x"], growth_of(holding, a.history["x"], a.settings))
        last = read.balances[-1]
        assert (last.day, last.amount) == (holding.state.as_of, holding.state.value.amount)


# ---------- the curve ----------


def ranges(doc: AssetSheet) -> dict[str, CurveRange]:
    return {r.id: r for r in section(doc, CurveSection).ranges}


def test_ma459_every_point_is_a_recorded_balance_and_its_gain_is_exact(board: Accounts) -> None:
    for record_id in ("isa", "gia", "demat", "folio"):
        curve, b = section(sheet_of(board, record_id), CurveSection), BOARD[record_id]
        held, flows = dated(b.balances), dated(b.flows)
        assert [(p.day, p.balance.amount) for p in curve.points] == [(d.isoformat(), n) for d, n in held]
        for p, (day, n) in zip(curve.points, held, strict=True):
            net = sum((x for d, x in flows if d <= day), Decimal(0))
            assert p.money_in is not None
            assert p.gain is not None
            assert p.money_in.amount == net
            assert (-p.gain.fig.amount if p.gain.word == "Loss" else p.gain.fig.amount) == n - net
        assert [s.day for s in curve.steps] == [d.isoformat() for d, _ in flows]
        assert [(m.day, m.way) for m in curve.marks] == [(d.isoformat(), "in" if n > 0 else "out") for d, n in flows]


def test_ma459_the_curves_scale_and_words_are_the_contracts(board: Accounts) -> None:
    curve = section(sheet_of(board, "isa"), CurveSection)
    december = curve.points[-2]
    assert (december.label, said(december.balance)) == ("Sat 5 Dec 2026", "26480 GBP")
    assert december.gain is not None
    assert (said(december.gain.fig), december.gain.pct) == ("▲ 3980 GBP", "16.6%")
    assert (december.y, december.in_y) == (Decimal("0.978566"), Decimal("0.831486"))
    assert curve.steps[0].y == Decimal("0.129342")
    assert (curve.put_label, curve.begin) == ("Money in, net", "all")
    assert [k.text for k in curve.legend] == [
        "Balance",
        "Money in, net of what came out",
        "▲ Gain",
        "▼ Loss",
        "Invested",
        "Withdrawn",
    ]
    assert curve.foot.startswith("Drawn from the 16 balances on record, a dot at each.")
    loss = section(sheet_of(board, "gia"), CurveSection)
    assert (loss.put_label, [k.key for k in loss.legend]) == ("Money in", ["balance", "in", "gain", "loss", "paid"])
    assert loss.aria.endswith("down 11.0% by the last.")


def test_ma459_each_range_opens_on_the_balance_it_starts_from_and_says_what_it_did(board: Accounts) -> None:
    isa = ranges(sheet_of(board, "isa"))
    assert {i: (r.start, r.end) for i, r in isa.items()} == {
        "1m": ("2026-11-21", "2026-12-21"),
        "6m": ("2026-06-21", "2026-12-21"),
        "1y": ("2025-12-21", "2026-12-21"),
        "tax": ("2026-04-05", "2026-12-21"),  # the balance of the 5th, one day before the tax year
        "all": ("2023-07-03", "2026-12-21"),
    }
    assert plain(isa["tax"].said) == (
        "From 20310 GBP on Sun 5 Apr 2026: 4000 GBP paid in, and the investments gained ▲ 2750 GBP."
    )
    assert plain(isa["1m"].said) == (
        "From 26480 GBP on Sat 5 Dec 2026: nothing paid in, and the investments gained ▲ 580 GBP."
    )
    assert (isa["all"].low, isa["all"].high, isa["all"].said) == (Decimal(0), Decimal("1.08"), None)
    assert (isa["tax"].low, isa["tax"].high) == (Decimal("0.645706"), Decimal("1.025307"))
    assert [t.label for t in isa["all"].ys] == ["£0", "£10k", "£20k"]
    assert [t.label for t in isa["all"].xs] == ["Jul 2023", "2024", "2025", "2026", "Today"]
    demat = ranges(sheet_of(board, "demat"))
    assert (demat["tax"].start, demat["tax"].xs[0].label) == ("2026-03-31", "1 Apr")
    assert [t.label for t in demat["all"].ys] == ["₹0", "₹5L", "₹10L"]
    gia = ranges(sheet_of(board, "gia"))
    assert (gia["1m"].off, gia["1m"].xs, gia["1m"].said) == ("one balance in the last month", (), None)
    assert plain(gia["6m"].said).endswith("the investments lost ▼ 120 GBP.")


def test_ma459_a_range_with_too_few_balances_says_why_and_one_taken_out_is_told() -> None:
    old = ranges(sheet_of(one(account("2024-01-31:900 2024-03-31:1000", "2024-01-05:900")), "x"))
    assert {i: r.off for i, r in old.items()} == {
        "1m": "no balance in the last month",
        "6m": "no balance in the last 6 months",
        "1y": "no balance in the last year",
        "tax": "no balance this tax year",
        "all": None,
    }
    b = account("2026-04-05:1000 2026-10-31:950 2026-12-20:900", "2025-01-05:900 2026-05-05:100 2026-06-05:-50")
    assert plain(ranges(sheet_of(one(b), "x"))["tax"].said) == (
        "From 1000 GBP on Sun 5 Apr 2026: 100 GBP paid in, 50 GBP withdrawn, and the investments lost ▼ 150 GBP."
    )


def test_ma459_a_balance_before_any_payment_has_no_money_in_beside_it() -> None:
    curve = section(sheet_of(one(account("2026-01-31:900 2026-11-30:1500", "2026-05-05:500")), "x"), CurveSection)
    first, last = curve.points
    assert (first.money_in, first.gain, first.in_y) == (None, None, None)
    assert last.gain is not None
    assert ranges(sheet_of(one(account("2026-01-31:900 2026-11-30:1500", "2026-05-05:500")), "x"))["all"].start == (
        "2026-01-31"
    )


def test_ma459_a_flat_line_and_one_worth_nothing_still_have_a_window() -> None:
    flat = ranges(sheet_of(one(account("2026-11-30:1000 2026-12-20:1000")), "x"))["1m"]
    assert flat.low < 1 < flat.high
    gone = section(sheet_of(one(account("2026-11-30:0 2026-12-20:0"), balance("2026-12-01", "0")), "x"), CurveSection)
    assert all(p.y == 0 for p in gone.points)
    drained = ranges(sheet_of(one(account("2026-11-30:10 2026-12-20:20", "2026-01-05:50 2026-02-05:-90")), "x"))["all"]
    assert drained.low == Decimal("-0.8")  # more came out than went in: the money in, net, goes below nothing


@pytest.mark.parametrize(
    ("n", "ccy", "label"),
    [
        ("0", "GBP", "£0"),
        ("500", "GBP", "£500"),
        ("2500", "GBP", "£2.5k"),
        ("26250", "GBP", "£26.25k"),
        ("26125.5", "GBP", "£26,125.50"),
        ("1200000", "GBP", "£1.2m"),
        ("-2000", "GBP", "-£2k"),
        ("50000", "INR", "₹50k"),
        ("250000", "INR", "₹2.5L"),
        ("12000000", "INR", "₹1.2Cr"),
    ],
)
def test_ma459_a_scale_label_never_loses_a_figure(n: str, ccy: Currency, label: str) -> None:
    assert scale_text(Decimal(n), ccy) == label


def test_ma459_a_scale_has_five_lines_at_most_a_round_step_apart() -> None:
    for low, high, step in (("0", "29224.8", "10000"), ("6857", "8081", "500"), ("0", "8640", "2500"), ("0", "4", "1")):
        assert nice_step(Decimal(low), Decimal(high)) == Decimal(step)


def test_ma459_a_tax_year_starts_on_6_april_and_in_india_on_the_1st() -> None:
    assert tax_start(date(2026, 4, 5), india=False) == date(2025, 4, 6)
    assert tax_start(date(2026, 4, 6), india=False) == date(2026, 4, 6)
    assert tax_start(date(2026, 4, 5), india=True) == date(2026, 4, 1)
    assert tax_start(date(2026, 3, 31), india=True) == date(2025, 4, 1)
    assert (tax_label(date(2026, 4, 6)), tax_label(date(1999, 4, 6))) == ("Tax year 2026-27", "Tax year 1999-00")


# ---------- the payments and balances ----------


def test_ma459_43_payments_read_as_four_rows_and_open_by_year(board: Accounts) -> None:
    ledger = section(sheet_of(board, "isa"), LedgerSection)
    held = ledger.payments
    assert held is not None
    assert [(plain(r.title), plain(r.note), said(r.fig), r.edits is None) for r in held.runs] == [
        ("500 GBP a month, 18 times", "Tue 1 Jul 2025 to Tue 1 Dec 2026", "+9000 GBP", True),
        ("Withdrawn", "Tue 17 Jun 2025", f"{MINUS}1500 GBP", False),
        ("500 GBP a month, 23 times", "Tue 1 Aug 2023 to Mon 2 Jun 2025", "+11500 GBP", True),
        ("Opening payment", "Mon 3 Jul 2023", "+3500 GBP", False),
    ]
    every = held.history
    assert every is not None
    assert (held.label, every.open, every.title) == ("Payments · 43", "Show all 43 payments", "Every payment")
    assert plain(every.sub) == "43 payments: 24000 GBP in, 1500 GBP withdrawn"
    assert [(y.label, plain(y.said), len(y.rows)) for y in every.years] == [
        ("2026", "6000 GBP in", 12),
        ("2025", "6000 GBP in, 1500 GBP withdrawn", 13),
        ("2024", "6000 GBP in", 12),
        ("2023", "6000 GBP in", 6),
    ]
    rows = [r for y in every.years for r in y.rows]
    assert (rows[0].what, rows[0].day, rows[0].on) == ("Monthly payment", "Tue 1 Dec", "Tue 1 Dec 2026")
    assert all(r.edits is not None for r in rows)
    assert plain(every.foot) == "No file is linked to these yet"
    kept = ledger.balances
    assert (kept.label, kept.first, len(kept.rows), kept.more) == ("Balances · 16", 3, 16, "Show all 16 balances")
    assert (kept.rows[0].under, kept.rows[-1].under) == ("2026", "2023")
    assert (plain(kept.rows[0].title), plain(kept.rows[0].note)) == ("Mon 21 Dec 2026", "22500 GBP in by then")
    assert kept.rows[0].gain is not None
    assert (said(kept.rows[0].gain.fig), kept.rows[0].gain.pct) == ("▲ 4560 GBP", None)


def test_ma459_a_run_is_three_equal_payments_in_months_running_with_nothing_between() -> None:
    def runs(text: str) -> list[int]:
        moves = [
            Entry(i, EventType.CONTRIBUTION if n > 0 else EventType.WITHDRAWAL, d, abs(n), i)
            for i, (d, n) in enumerate(dated(text), 1)
        ]
        return [len(r) for r in runs_of(moves)]

    assert runs("2026-01-31:5 2026-02-02:5 2026-03-31:5") == [3]
    assert runs("2025-12-01:5 2026-01-01:5 2026-02-01:5") == [3]  # over the year's end
    assert runs("2026-01-01:5 2026-02-01:5") == [1, 1]
    assert runs("2026-01-01:5 2026-02-01:5 2026-03-01:6") == [1, 1, 1]
    assert runs("2026-01-01:5 2026-02-01:5 2026-04-01:5") == [1, 1, 1]  # a month missed
    assert runs("2026-01-01:5 2026-02-01:5 2026-02-10:-1 2026-03-01:5") == [1, 1, 1, 1]
    assert runs("2026-01-01:5 2026-01-02:5 2026-02-01:5 2026-03-01:5") == [1, 3]  # two in one month
    assert runs("2026-01-01:-5 2026-02-01:-5 2026-03-01:-5") == [1, 1, 1]  # money out is never a run
    assert runs("") == []


def test_ma465_the_short_list_is_three_rows_past_five_and_the_newest() -> None:
    flows = " ".join(f"2025-{m:02}-05:{100 + m}" for m in range(1, 13))
    held = section(sheet_of(one(account("2026-11-30:1500", flows)), "x"), LedgerSection).payments
    assert held is not None
    assert [plain(r.note) for r in held.runs] == ["Fri 5 Dec 2025", "Wed 5 Nov 2025", "Sun 5 Oct 2025"]
    assert held.history is not None
    assert (len(held.runs), sum(len(y.rows) for y in held.history.years)) == (3, 12)


# ---------- what is inside ----------


def test_ma459_the_parts_are_each_a_share_of_the_balance_and_say_when_they_add_up(board: Accounts) -> None:
    inside = section(sheet_of(board, "isa"), InsideSection)
    assert (inside.aside, inside.foot) == ("4 parts, adding up to the balance", None)
    assert [(r.name, said(r.fig), r.share_text) for r in inside.rows] == [
        ("Global Index Fund", "16500 GBP", "61%"),
        ("UK Equity Index Fund", "5400 GBP", "20%"),
        ("Short Gilt Fund", "3900 GBP", "14%"),
        ("Cash in the account", "1260 GBP", "5%"),
    ]
    none = section(sheet_of(board, "folio"), InsideSection)
    assert (none.rows, none.aside) == ((), None)
    assert none.empty is not None


def test_ma459_parts_that_do_not_add_up_say_by_how_much_and_the_day_they_were_read() -> None:
    parts = inside_text((Part("A fund", Decimal(700), None), Part("Cash", Decimal("99.50"), None)))
    held = one(account("2026-11-30:1000"))
    held.add("x", correct("inside", parts, "2026-12-05"))
    foot = section(sheet_of(held, "x"), InsideSection).foot
    assert plain(foot) == "As read on Sat 5 Dec 2026. The parts come to 800 GBP, 200 GBP less than the balance."
    units = inside_text((Part("Example Ltd", None, Decimal("1250.5")), Part("Cash", Decimal(1000), None)))
    held.add("x", correct("inside", units, "2026-12-06"))
    by_units = section(sheet_of(held, "x"), InsideSection)
    assert (by_units.aside, plain(by_units.foot)) == ("2 parts", "As read on Sun 6 Dec 2026.")
    first = by_units.rows[0]
    assert first.units is not None
    assert (first.fig, first.units.text, first.share, first.share_text) == (None, "1,250.5", None, None)


def correct(name: str, value: str, day: str) -> EventDraft:
    return EventDraft(
        type=EventType.CORRECTION, effective_date=date.fromisoformat(day), payload={"field": name, "value": value}
    )


# ---------- the head, the pencils, the mask ----------


def test_ma459_a_joint_account_names_both_and_one_with_no_holder_names_none() -> None:
    owners = (Owner(member="akash", share_pct=Decimal(60)), Owner(member="mashu", share_pct=Decimal(40)))
    assert sheet_of(one(account("2026-11-30:1", owners=owners)), "x").over == "Akash and Mashu · UK"


def test_ma459_every_pencil_holds_the_figure_as_a_correction_reads_it(board: Accounts) -> None:
    """Section 9.2: `seen` is a pencil's `current`; the route works its side out with `current_text`."""
    held = dict.fromkeys(BOARD, board) | {"x": one(account("2026-03-31:10.05 2026-11-30:33.10", "2026-01-05:9.99"))}
    seen = 0
    for record_id, household in held.items():
        _, a = household.read()
        holding = asset_of(a, record_id)
        assert holding is not None
        for _, edit in walk(sheet_of(household, record_id)):
            if isinstance(edit, RecordEdit):
                figure = figure_of(holding.spec, holding.state, edit.field, a.history[record_id])
                assert edit.current == current_text(figure.type, figure.stands), (record_id, edit.field)
                seen += 1
    assert seen > 200


def test_ma459_no_sentence_on_the_sheet_holds_an_amount(board: Accounts) -> None:
    for record_id in BOARD:
        strings = [
            (path, node)
            for path, node in walk(sheet_of(board, record_id, "INR"))
            if isinstance(node, str) and ".ys[" not in path and A_SIGN.search(node)
        ]
        assert strings == [], record_id


def test_ma459_a_masked_account_shows_no_amount_no_units_and_no_pencil() -> None:
    parts = inside_text((Part("Example Ltd", Decimal(900), Decimal(120)), Part("Cash", Decimal(100), None)))
    b = account(
        "2026-03-31:900 2026-11-30:1000", "2025-01-05:800", attrs={"inside": parts, "account_number": "12345678"}
    )
    whole = sheet_of(one(b), "x", "INR")
    masked = mask_document(whole)
    nodes = list(walk(masked))
    figs = [n for _, n in nodes if isinstance(n, Fig)]
    assert len(figs) > 20
    assert {f.amount for f in figs} == {Decimal(0)}
    assert not [p for p, n in nodes if isinstance(n, RecordEdit)]
    assert masked.value_edit is None
    assert not [(p, n) for p, n in nodes if isinstance(n, str) and A_SIGN.search(n)]
    # Where 1,000 sits on the scale says how much the line is, so a label hidden is not enough (MA-396).
    assert [n for _, n in walk(whole) if isinstance(n, ChartTick) and n.amount]
    assert not [n for _, n in nodes if isinstance(n, ChartTick) and n.amount]
    units = section(masked, InsideSection).rows[0].units
    assert units is not None
    assert units.text == HIDDEN
    assert section(masked, InsideSection).rows[0].share_text == "90%"  # a share stays, as privacy mode keeps it


def test_ma459_a_closed_account_opens_with_its_history() -> None:
    held = one(
        account("2026-03-31:900 2026-11-30:1000", "2025-01-05:800"),
        EventDraft(type=EventType.CLOSURE, effective_date=TODAY, payload={"status": "closed"}),
    )
    doc = sheet_of(held, "x")
    assert (said(doc.value), len(section(doc, CurveSection).points)) == ("1000 GBP", 2)
    _, a = held.read()
    assert isinstance(a, AssetFigures)
    assert a.figures.holdings == ()


def test_ma459_a_member_reads_every_account_and_corrects_none(board: Accounts) -> None:
    doc = sheet_of(board, "isa", member="mashu")
    assert not [n for _, n in walk(doc) if isinstance(n, RecordEdit)]
    assert (doc.admin, doc.value.amount) == (False, money("27060").amount)


# ---------- fees (MA-468) ----------


def with_fees() -> Accounts:
    """2,000 in, 300 withdrawn and two fees, one of them to the penny; made up."""
    return one(
        account("2026-12-20:1800", "2025-01-06:1500 2025-07-07:500 2026-03-02:-300"),
        paid("2026-04-01", "-12.5", note="Fee"),
        paid("2026-10-01", "-7.25", note="Fees for the quarter"),
        paid("2026-10-05", "-10", note="Feeling flush"),
    )


def test_ma468_ac2_a_fee_is_named_a_fee_and_counts_as_money_withdrawn() -> None:
    doc = sheet_of(with_fees(), "x")
    held = section(doc, LedgerSection).payments
    assert held is not None
    assert held.history is not None
    rows = [r for y in held.history.years for r in y.rows]
    assert [(r.what, r.way, said(r.fig)) for r in rows] == [
        ("Withdrawn", "out", f"{MINUS}10 GBP"),
        ("Fee, withdrawn", "fee", f"{MINUS}7.25 GBP"),
        ("Fee, withdrawn", "fee", f"{MINUS}12.50 GBP"),
        ("Withdrawn", "out", f"{MINUS}300 GBP"),
        ("Payment", "in", "+500 GBP"),
        ("Opening payment", "in", "+1500 GBP"),
    ]
    assert plain(held.history.sub) == "6 payments: 2000 GBP in, 330 GBP withdrawn, 19.75 GBP of it fees"
    out = cell(doc, "taken_out")
    assert (out.label, said(out.fig)) == ("Withdrawn", "330 GBP")
    assert plain(out.note) == "4 times · 19.75 GBP of it fees"
    fee = next(r for r in rows if r.way == "fee")
    assert fee.edits is not None
    assert fee.edits.amount.label == "Fee of Thu 1 Oct 2026"


def test_ma468_ac3_each_payment_says_what_it_was_on_the_page_and_on_the_curve() -> None:
    doc = sheet_of(
        one(
            account("2026-06-01:1000 2026-12-20:1800", "2025-01-06:1500 2026-03-02:-300"),
            paid("2026-04-01", "-12.5", note="Fee"),
        ),
        "x",
    )
    curve = section(doc, CurveSection)
    assert [m.way for m in curve.marks] == ["in", "out", "fee"]
    assert [k.text for k in curve.legend][-3:] == ["Invested", "Withdrawn", "Fee"]
    held = section(doc, LedgerSection)
    assert held.payments is not None
    assert [r.way for r in held.payments.runs] == ["fee", "out", "in"]
    assert all(r.way is None for r in held.balances.rows)


def test_ma468_ac2_only_fees_withdrawn_says_so() -> None:
    doc = sheet_of(
        one(account("2026-12-20:1800", "2025-01-06:1500"), paid("2026-04-01", "-12.5", note="fee")),
        "x",
    )
    assert plain(cell(doc, "taken_out").note) == "once, on Wed 1 Apr 2026 · all of it fees"


def test_ma468_ac4_a_measured_return_says_which_way_it_went_and_an_assumed_one_does_not() -> None:
    up = sheet_of(one(account("2026-12-20:1800", "2025-01-06:1500")), "x")
    down = sheet_of(one(account("2026-12-20:1200", "2025-01-06:1500")), "x")
    flat = sheet_of(one(account("2026-12-20:1500", "2025-01-06:1500")), "x")
    assumed = sheet_of(one(account("2026-12-20:1800", invested="1500")), "x")
    assert [cell(d, "xirr").up for d in (up, down, flat, assumed)] == [True, False, None, None]
