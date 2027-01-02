"""MA-471 (docs/backend/pension-design.md §3 to §5, board Web v5 · A pension 1a): a pension's own page as it is
composed, its words, its details, its files and its row. The board's own documents are `tests/golden/pensions/`; here
each rule of them is held on made-up pensions, with none of anyone's figures."""

import asyncio
import dataclasses
import json
import re
from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from typing import cast

import pytest

from mypaisa_agent.core.errors import DoesNotFitKindError
from mypaisa_agent.domain.asset_sheet import (
    AssetSheet,
    FilesSection,
    GrewRange,
    GrewSection,
    IncomeSection,
    KeyDetail,
    KeyDetailsSection,
    OneValueSection,
)
from mypaisa_agent.domain.assets import AssetFilters, Bit, ListRow, RowGain, XirrMark
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.members import Role
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.records import EventDraft, Owner
from mypaisa_agent.domain.system import SystemActor
from mypaisa_agent.services.masking import HIDDEN, mask_document
from mypaisa_agent.wealth.asset_sheet import compose_asset
from mypaisa_agent.wealth.assets import compose_assets
from mypaisa_agent.wealth.key_details import READER_ASIDE
from mypaisa_agent.wealth.pension_sheet import own_scale_of, scale_of
from tests.accounts import Accounts, money
from tests.pensions import (
    BOARD,
    FELL,
    FORECAST,
    GREW,
    INCOME,
    LINE,
    NOW,
    NPS,
    ONE,
    Pot,
    board,
    paid_in,
    pensions,
    valued,
)
from tests.seedkit import PORTFOLIO


def sheet(held: Accounts, record_id: str = "p", asker: str = "akash") -> AssetSheet:
    reader, a = held.read(asker)
    household = held.store.of(PORTFOLIO)
    files = [f for (rid, _), f in household.links.items() if rid == record_id]
    links = [s for s in household.sources.values() if s.record_id == record_id]
    return compose_asset(a, reader, record_id, "GBP", files, links)


def one(pot: Pot, now: datetime = NOW) -> AssetSheet:
    return sheet(pensions({"p": pot}, now))


def section[S](s: AssetSheet, kind: type[S]) -> S:
    (found,) = [x for x in s.sections if isinstance(x, kind)]
    return found


def ranges(s: AssetSheet) -> dict[str, GrewRange]:
    return {r.id: r for r in section(s, GrewSection).ranges}


def text_of(bits: tuple[Bit, ...] | None) -> str:
    return "".join((b.text or "") if b.fig is None else f"[{b.fig.amount}]" for b in bits or ())


def rows(s: AssetSheet) -> dict[str, KeyDetail]:
    return {r.id: r for r in section(s, KeyDetailsSection).rows}


def row_of(held: Accounts, record_id: str, view: str = "household") -> ListRow:
    reader, a = held.read()
    page = compose_assets(a, reader, view, "GBP", AssetFilters())
    (found,) = [r for g in page.groups for r in g.rows if r.id == record_id]
    return found


# ---------- the graph ----------


def test_ma471_ac2_a_point_says_what_was_there_paid_in_and_grown() -> None:
    five = ranges(one(GREW))["5y"]
    middle = next(p for p in five.points if p.day == "2023-12-23")
    assert (middle.label, middle.note) == ("Sat 23 Dec 2023", "that day, read off the picture")
    assert [(x.kind, x.label, x.fig.pre, x.fig.amount) for x in middle.parts] == [
        ("base", "There 5 years ago", None, 3240),
        ("paid", "Paid in since", None, 4980),
        ("grew", "Lost by investing", "\u25bc ", 351),
    ]
    between = next(p for p in five.points if p.day == "2022-12-23")
    assert [x.fig.pre for x in between.parts] == [None, "\u2248 ", "\u2248 \u25bc "]
    newest = five.points[-1]
    assert newest.note == "that day"
    assert [(x.fig.pre, x.fig.amount, x.up) for x in newest.parts] == [
        (None, 3240, None),
        (None, 13800, None),
        ("\u25b2 ", 4016, True),
    ]
    assert text_of(five.said) == "[3240] then, [21056] now"
    assert (five.over, five.word, five.change) == ("In 5 years", "more", Fig(amount=Decimal(17816), currency="GBP"))


@pytest.mark.parametrize("record_id", ["grew", "fell", "nps", "five_only"])
def test_ma471_ac5_on_every_point_the_three_add_up_and_fill_the_bar(record_id: str) -> None:
    seen = 0
    for r in ranges(sheet(board(record_id), record_id)).values():
        for p in r.points:
            assert (p.paid_y is None) == (not p.parts)
            assert 0 <= p.x <= 1
            assert 0 <= p.y <= 1
            if not p.parts:
                continue
            seen += 1
            base, paid, grew = p.parts
            signed = -grew.fig.amount if grew.up is False else grew.fig.amount
            out = -paid.fig.amount if paid.label == "Taken out since" else paid.fig.amount
            assert base.fig.amount + out + signed == p.fig.amount
            assert base.share + paid.share + grew.share == 1
            assert min(x.share for x in p.parts) >= 0
    assert seen


def test_ma471_ac5_more_taken_out_than_paid_in_is_said_and_never_a_loss() -> None:
    s = one(Pot(values="2025-12-23:9000 2026-12-23:7500", paid="2026-01-10:500 2026-06-01:-2500"))
    base, paid, grew = ranges(s)["1y"].points[-1].parts
    assert (paid.label, paid.fig.amount, paid.fig.pre) == ("Taken out since", 2000, None)
    assert (grew.label, grew.fig.amount, grew.up) == ("Grown by investing", 500, True)
    assert (base.share, paid.share) == (Decimal("0.933333"), 0)  # £7,000 of the £9,000 is still there, of £7,500


def test_ma471_ac2_a_loss_is_the_rest_of_the_bar() -> None:
    base, paid, grew = ranges(one(FELL))["all"].points[-1].parts
    assert (grew.label, grew.fig.pre, grew.fig.amount, grew.up) == ("Lost by investing", "\u25bc ", 1650, False)
    assert (base.share + paid.share).quantize(Decimal("0.001")) == Decimal("0.844")  # £8,900 left of £10,550


def test_ma471_ac2_a_value_that_neither_grew_nor_fell_has_no_arrow() -> None:
    s = one(Pot(values="2025-12-23:1000 2026-12-23:1200", paid="2026-01-10:200"))
    grew = ranges(s)["1y"].points[-1].parts[2]
    assert (grew.label, grew.fig.pre, grew.fig.amount, grew.up) == ("Grown by investing", None, 0, None)


def test_ma471_ac5_without_what_was_paid_in_the_graph_says_why_growth_is_not_there() -> None:
    s = one(LINE)
    for r in ranges(s).values():
        assert r.base_y is None
        assert not any(p.parts or p.paid_y is not None for p in r.points)
        assert text_of(r.foot).endswith(
            " How much of this was paid in is not on record for these dates, so growth is not split out."
        )


def test_ma471_ac5_a_total_nobody_can_place_leaves_the_middle_of_the_graph_plain() -> None:
    five = ranges(sheet(board("five_only"), "five_only"))["5y"]
    assert [bool(p.parts) for p in five.points] == [True, *[False] * 12, True]
    assert five.base_y is not None
    assert text_of(five.foot) == (
        "Drag along the graph to read each value on record. What was paid in is on record only as a total over 5 "
        "years, so the day of each is not known."
    )


def test_ma471_ac2_a_range_that_cannot_be_drawn_says_why() -> None:
    found = ranges(one(Pot(values="2025-01-06:1000 2026-12-23:2000")))
    assert (found["5y"].off, found["5y"].points) == ("the first value on record is Mon 6 Jan 2025", ())
    assert found["1y"].off == "no value on record near Tue 23 Dec 2025"
    assert found["all"].off is None
    assert section(one(Pot(values="2025-01-06:1000 2026-12-23:2000")), GrewSection).start == "all"


def test_ma471_ac2_the_newest_value_names_its_day_once_it_is_over_31_days_old() -> None:
    pot = Pot(values="2025-09-02:1000 2026-09-02:2000")
    for day, now in ((3, " now"), (4, " on Wed 2 Sep 2026")):
        year = ranges(one(pot, datetime(2026, 10, day, 9, 0, tzinfo=UTC)))["1y"]
        assert text_of(year.said) == f"[1000] then, [2000]{now}"


def test_ma471_ac2_a_figure_with_no_date_is_named_and_left_out() -> None:
    attrs = {"undated_value": money("850"), "undated_note": "an old letter"}
    found = ranges(one(Pot(values="2025-01-06:1000 2026-12-23:2000", attrs=attrs)))
    assert text_of(found["all"].foot).endswith(" [850], a figure with no date, is on record and left out.")
    assert [d.fig.amount for d in found["all"].points] == [1000, 2000]


def test_ma471_ac2_the_foot_reads_by_month_only_when_the_values_are_monthly() -> None:
    monthly = ranges(one(Pot(values="2026-10-14:1 2026-11-18:2 2026-12-23:3")))["all"]  # 35 days apart
    apart = ranges(one(Pot(values="2026-10-12:1 2026-11-18:2 2026-12-23:3")))["all"]  # 36
    assert text_of(monthly.foot).startswith("Drag along the graph to read any month.")
    assert text_of(apart.foot).startswith("Drag along the graph to read each value on record.")


@pytest.mark.parametrize(
    ("heights", "low", "high", "step"),
    [
        ("3240 21056", 0, 25000, 5000),
        ("20031 21056", 19500, 21500, 500),
        ("15843 21056", 14000, 22000, 2000),
        ("8000 8900 10550", 7000, 11000, 1000),
        ("5000 5000", 0, 6000, 2000),
        ("0 0", 0, 1, 1),
        ("20031 20040", 20000, 20400, 100),  # hardly moved: the board's own steps would need over six
        ("999999 1000000", 995000, 1015000, 5000),
    ],
)
def test_ma471_ac2_the_scale_is_the_boards(heights: str, low: int, high: int, step: int) -> None:
    assert scale_of([Decimal(n) for n in heights.split()]) == (low, high, step)


def test_ma471_ac2_a_pension_that_hardly_moved_still_has_its_graph() -> None:
    three = ranges(one(Pot(values="2026-09-23:20031 2026-10-23:20033 2026-12-23:20040")))["3m"]
    assert [x.label for x in three.ys] == ["£20k", "£20.1k", "£20.2k", "£20.3k", "£20.4k"]
    assert [p.y for p in three.points] == [Decimal("0.0775"), Decimal("0.0825"), Decimal("0.1")]


def test_ma471_ac2_a_scale_holds_every_height_in_at_most_six_steps() -> None:
    for highest in range(1, 60000, 397):
        for part in (0, 300, 500, 510, 800, 990, 999, 1000):
            lowest = Decimal(highest * part) / 1000
            s = scale_of([lowest, Decimal(highest)])
            assert s.low <= lowest
            assert s.high >= highest
            assert 1 <= (s.high - s.low) / s.step <= 6


def test_ma471_ac2_the_days_under_the_graph_never_touch() -> None:
    whole = ranges(one(Pot(values="2026-06-01:900 2026-12-23:1000")))["all"]
    assert [x.label for x in whole.xs] == ["Jun", "Sep", "Dec"]
    for pot in (*BOARD.values(), Pot(values="1994-02-01:5 2026-12-23:9"), Pot(values="2026-12-01:5 2026-12-23:9")):
        for r in ranges(one(pot)).values() if len(pot.values.split()) > 1 else ():
            if r.off is None:
                assert r.xs
                letters = max(len(x.label) for x in r.xs)
                for a, b in zip(r.xs, r.xs[1:], strict=False):
                    assert b.at - a.at >= Decimal("0.025") * letters + Decimal("0.03")


# ---------- the head and the growth chip ----------


def test_ma471_ac1_the_head_says_whose_what_and_when() -> None:
    s = one(GREW)
    assert (s.over, s.title) == ("Akash\u2019s pension · UK", "Northgate workplace pension")
    assert [(c.icon, c.text) for c in s.chips] == [("lock", "Opens at 57")]
    assert s.value_note == "on Wed 23 Dec 2026"
    two = (Owner(member="akash", share_pct=Decimal(50)), Owner(member="mashu", share_pct=Decimal(50)))
    assert one(dataclasses.replace(ONE, owners=two)).over == "Akash and Mashu\u2019s pension · UK"


def test_ma471_ac5_the_growth_a_year_is_said_as_an_estimate_with_its_steps() -> None:
    chip = one(GREW).xirr
    assert chip is not None
    assert (chip.text, chip.tone, chip.method) == ("Grew about 7.4% a year · Estimate", "pause", "valuation_xirr")
    assert chip.working.payments is not None
    assert [(r.day, r.what) for r in chip.working.payments.rows] == [
        ("Thu 23 Dec 2021", "Its value on that day"),
        (
            "Fri 23 Dec 2022",
            "Paid in between Thu 23 Dec 2021 and Sat 23 Dec 2023, counted on the middle day",
        ),
        (
            "Sun 22 Dec 2024",
            "Paid in between Sat 23 Dec 2023 and Tue 23 Dec 2025, counted on the middle day",
        ),
        (
            "Sat 9 May 2026",
            "Paid in between Tue 23 Dec 2025 and Wed 23 Sep 2026, counted on the middle day",
        ),
        (
            "Sat 7 Nov 2026",
            "Paid in between Wed 23 Sep 2026 and Wed 23 Dec 2026, counted on the middle day",
        ),
    ]
    fell = one(FELL).xirr
    assert fell is not None
    assert fell.text == "Fell about 10.5% a year · Estimate"
    flat = one(Pot(values="2025-12-23:1000 2026-12-23:1200", paid="2026-01-10:200")).xirr
    assert flat is not None
    assert flat.text == "Grew about 0% a year · Estimate"


def test_ma471_ac5_a_return_that_cannot_be_worked_out_says_so_and_what_would_help() -> None:
    held = board("line", "five_only")
    chip = sheet(held, "line").xirr
    assert chip is not None
    assert (chip.text, chip.tone) == ("Yearly growth not worked out", "pause")
    assert chip.working.intro == (
        "What was paid in is not on record. Without it, money paid in would look like growth, so no rate is shown."
    )
    assert chip.working.offer is not None
    assert chip.working.offer.label == "Send MyPaisa an earlier statement"
    locked = sheet(held, "line", "mashu").xirr
    assert locked is not None
    assert (locked.working.offer, bool(locked.working.lock)) == (None, True)
    broad = sheet(held, "five_only").xirr
    assert broad is not None
    assert broad.working.intro == (
        "What was paid in is on record only as a total over 5 years. Without knowing roughly when, a yearly rate would "
        "be a guess, so no rate is shown."
    )


def test_ma471_ac5_a_few_months_on_record_give_no_yearly_growth_and_say_how_few() -> None:
    held = pensions({"p": Pot(values="2026-09-23:5000 2026-12-23:5900", paid="2026-09-23..2026-12-23:780")})
    chip = sheet(held).xirr
    assert chip is not None
    assert (chip.text, chip.tone) == ("Yearly growth not worked out", "pause")
    assert chip.working.intro == (
        "What was paid in is on record for only 3 months. A yearly rate from so short a time would mislead, so no rate "
        "is shown."
    )
    assert chip.working.offer is not None
    assert [x.fig.amount for x in ranges(sheet(held))["3m"].points[-1].parts] == [5000, 780, 120]  # still split out


@pytest.mark.parametrize(
    ("paid", "said"),
    [
        ("", "what was paid in is not on record, so no XIRR"),
        ("2021-12-23..2026-12-23:900", "when money was paid in is not on record, so no XIRR"),
        ("2026-06-23..2026-12-23:900", "what was paid in is on record for under a year, so no XIRR"),
        ("2025-12-23..2026-12-23:900", "XIRR over its values and what was paid in"),
    ],
)
def test_ma471_ac5_the_summary_says_why_one_pension_has_no_rate(paid: str, said: str) -> None:
    pot = Pot(values="2021-12-23:1000 2025-12-23:4000 2026-06-23:4500 2026-12-23:5200", paid=paid)
    reader, a = pensions({"p": pot}).read()
    card = compose_assets(a, reader, "household", "GBP", AssetFilters()).summary.methods
    assert card is not None
    assert [r.note for r in card.rows] == [f"A workplace pension: {said}"]


def test_ma471_ac4_one_value_or_an_income_says_nothing_of_a_yearly_growth() -> None:
    for pot in (ONE, INCOME):
        assert one(pot).xirr is None


# ---------- the other shapes ----------


def test_ma471_ac4_one_value_has_no_line_and_asks_an_admin_for_a_picture() -> None:
    held = pensions({"p": ONE})
    s = section(sheet(held), OneValueSection)
    assert (s.head, s.text) == ("One value so far", "so there is no growth to show yet")
    assert s.ask == "Send a picture of the graph for Harbour pension"
    assert section(sheet(held, asker="mashu"), OneValueSection).ask is None


def test_ma471_ac4_a_pension_that_pays_an_income_has_no_pot_no_pencil_and_no_trail() -> None:
    s = one(INCOME)
    assert s.value == Fig(amount=Decimal(6480), currency="GBP", post=" a year")
    assert (s.value_note, s.value_edit, s.trail, s.alt) == ("from 65, for life", None, None, None)
    assert [(c.icon, c.text) for c in s.chips] == [(None, "Pays an income, not a pot")]
    shown = section(s, IncomeSection)
    assert (shown.fig, shown.begins) == (Fig(amount=Decimal(540), currency="GBP", post=" a month"), "From 65")
    assert not [x for x in s.sections if isinstance(x, GrewSection | OneValueSection)]


def test_ma471_ac4_an_income_adds_nothing_to_what_we_own() -> None:
    def total(*ids: str) -> tuple[Fig, ...]:
        reader, a = board(*ids).read()
        page = compose_assets(a, reader, "household", "GBP", AssetFilters())
        (found,) = [g.total for g in page.groups if g.id == "pensions"]
        return (found,)

    assert total("one", "income") == total("one")
    assert not re.search(r"Riverside|opens at 65", json.dumps(total("one", "income"), default=str))


# ---------- the details ----------


def test_ma471_ac3_only_what_the_pension_says_of_itself_is_listed() -> None:
    assert list(rows(one(GREW))) == [
        "account_number",
        "held_with",
        "type",
        "whose",
        "unlocks_at",
        "employer",
        "fund",
        "charge_pct",
        "projected_income",
    ]
    bare = one(Pot(values="2026-12-23:1000"))
    assert list(rows(bare)) == ["type", "whose", "unlocks_at"]
    assert section(bare, KeyDetailsSection).foot is None
    for pot in BOARD.values():
        for r in rows(one(pot)).values():
            assert r.value or r.fig is not None, r.id
            assert r.label not in {"Scheme", "Opened", "Matures", "Nominee", "Holders", "Read from"}


def test_ma471_ac3_each_shape_names_its_number_and_its_age() -> None:
    assert [
        (r.label, r.value) for i, r in rows(one(GREW)).items() if i in {"account_number", "type", "unlocks_at"}
    ] == [
        ("Pension number", "NG 4410 2278"),  # as recorded, with its letters
        ("Type", "Workplace"),
        ("Opens at", "57"),
    ]
    assert [(r.label, r.value) for r in list(rows(one(NPS)).values())[:3:2]] == [
        ("PRAN", "1100 2200 3300"),  # digits alone, in fours
        ("Type", "NPS"),
    ]
    paying = rows(one(INCOME))
    assert (paying["account_number"].label, paying["type"].value) == ("Member number", "Final salary")
    assert (paying["unlocks_at"].label, paying["unlocks_at"].value) == ("Pays from", "65")
    assert (paying["lump_sum"].fig, paying["lump_sum"].note) == (
        Fig(amount=Decimal(19440), currency="GBP"),
        "at 65, if taken",
    )


def test_ma471_ac3_the_foot_names_the_number_by_its_own_label() -> None:
    for pot, named in ((GREW, "pension number"), (NPS, "PRAN"), (INCOME, "member number")):
        assert section(one(pot), KeyDetailsSection).foot == (
            f"The {named} shows in full to everyone who can open this record; Hide amounts hides it."
        )


def test_ma471_ac3_an_amount_among_the_details_is_a_figure_not_words() -> None:
    later = rows(one(GREW))["projected_income"]
    assert (later.value, later.fig) == ("", Fig(amount=Decimal(5200), currency="GBP", post=" a year"))
    assert later.note == "from 57, the provider\u2019s estimate"


def test_ma471_ac3_an_admin_corrects_the_words_and_a_member_only_reads() -> None:
    held = pensions({"p": GREW})
    editable = {i for i, r in rows(sheet(held)).items() if r.edit is not None}
    assert editable == {"account_number", "held_with", "employer", "fund"}
    reader = sheet(held, asker="mashu")
    assert all(r.edit is None for r in rows(reader).values())
    assert (reader.value_edit, section(reader, KeyDetailsSection).aside) == (None, READER_ASIDE)


# ---------- the files ----------


def test_ma471_ac6_a_file_says_what_it_gave_and_the_graph_is_one_mark() -> None:
    s = sheet(board("grew"), "grew")
    files = section(s, FilesSection)
    assert files.title == "Where the figures came from"
    (row,) = files.rows
    assert text_of(row.gave) == (
        "Gave the value, the pension number, what was paid in, and the graph, read off its line."
    )
    marks = {m.id: m for m in row.marks}
    assert len(marks) == 1 + 4 + 1 + 1  # the value, four payments, the graph and the number
    assert (marks["graph"].label, marks["graph"].text) == ("The graph", "60 values read off its line")
    assert (marks["graph"].top, marks["graph"].height) == (Decimal("0.32"), Decimal("0.3"))
    paid = [m for m in row.marks if m.label.startswith("Paid in")]
    assert paid[-1].label == "Paid in, 23 Dec 2021 to 23 Dec 2023"
    number = marks["account_number"]
    assert (number.label, number.text, number.fig) == ("Pension number", None, None)  # private, so never in a mark


def test_ma471_ac6_the_value_shows_the_picture_it_was_read_from() -> None:
    held = board("grew", "line")
    source = sheet(held, "grew").value_source
    assert source is not None
    assert (source.kind, source.mark) == ("file", "event.1")
    assert rows(sheet(held, "grew"))["account_number"].source is not None
    assert sheet(held, "line").value_source is None or sheet(held, "line").value_source != source
    income = board("income")
    paying = section(sheet(income, "income"), FilesSection).rows[0]
    assert text_of(paying.gave) == "Gave what it pays a year and the lump sum."


# ---------- hidden amounts ----------


PLACES = {"x", "y", "at", "share", "paid_y", "base_y", "top", "height", "points"}


def _strings(value: object, at: str = "") -> Iterator[tuple[str, str]]:
    match value:
        case dict():
            for k, v in cast("dict[str, object]", value).items():
                yield from _strings(v, f"{at}.{k}")
        case list():
            for v in cast("list[object]", value):
                yield from _strings(v, at)
        case str():
            yield at, value
        case _:
            return


@pytest.mark.parametrize("record_id", BOARD)
def test_ma471_ac1_a_masked_pension_gives_no_amount_away(record_id: str) -> None:
    """Every amount is a figure: no other string holds one. A place (a height, a share) stays, as on an account's curve,
    and the scale's amounts go with where they sit (MA-396)."""
    whole = sheet(board(record_id), record_id)
    masked = mask_document(whole).model_dump(mode="json", exclude_none=True)
    for at, text in _strings(masked):
        assert not re.search(r"[£₹$€]\s?\d", text), (at, text)
        if at.endswith("fig.amount") or at in {".value.amount", ".alt.amount"}:
            assert Decimal(text) == 0, at
    said = " ".join(text for at, text in _strings(masked) if at.rpartition(".")[2] not in PLACES)
    for number in ("21056", "21,056", "3240", "13800", "13,800", "4410 2278", "1100 2200", "835512", "19440", "6480"):
        assert number not in said, number
    ticks = [r.ys for s in whole.sections if isinstance(s, GrewSection) for r in s.ranges]
    kept = [r["ys"] for s in masked["sections"] if s["kind"] == "grew" for r in s["ranges"]]
    assert len(kept) == len(ticks)
    assert not any(kept)


# ---------- its row ----------


def test_ma471_ac5_the_row_shows_what_the_widest_told_range_grew_as_an_amount() -> None:
    held = board()
    row = row_of(held, "grew")
    assert row.gain == RowGain(up=True, fig=Fig(amount=Decimal(4016), currency="GBP"))
    assert row.xirr == XirrMark(method="valuation_xirr", text="XIRR 7.4% · From valuations", tone="neutral")
    assert row_of(held, "fell").gain == RowGain(up=False, fig=Fig(amount=Decimal(1650), currency="GBP"))
    line = row_of(held, "line")
    assert line.gain is None
    assert line.xirr is not None
    assert line.xirr.text == "XIRR · Not worked out"


def test_ma471_ac5_a_members_view_shows_that_members_part_of_the_growth() -> None:
    two = (Owner(member="akash", share_pct=Decimal(25)), Owner(member="mashu", share_pct=Decimal(75)))
    held = pensions({"p": dataclasses.replace(GREW, owners=two)})
    assert row_of(held, "p", "akash").gain == RowGain(up=True, fig=Fig(amount=Decimal(1004), currency="GBP"))
    assert row_of(held, "p").gain == RowGain(up=True, fig=Fig(amount=Decimal(4016), currency="GBP"))


def test_ma471_ac2_the_rows_picture_is_its_own_small_line() -> None:
    held = board("grew", "one", "income")
    pic = row_of(held, "grew").pic
    assert pic is not None
    assert pic.kind == "pension"
    assert pic.points is not None
    points = list(pic.points)
    assert 2 < len(points) <= 24
    assert points[-1] == 1  # the newest is always there, and here the highest
    arch = row_of(held, "one").pic
    assert arch is not None
    assert (arch.kind, arch.points) == ("pension", None)
    step = row_of(held, "income").pic
    assert step is not None
    assert step.kind == "income"


def test_ma471_ac4_an_incomes_row_says_what_it_pays_a_year() -> None:
    row = row_of(board("income"), "income")
    assert (row.fig, row.alt) == (Fig(amount=Decimal(6480), currency="GBP", post=" a year"), None)
    assert (row.xirr, row.gain) == (None, None)
    assert row.note.endswith("from 65")


# ---------- a pension recorded before its kind held these ----------


def test_ma471_ac1_a_pension_already_on_record_moves_to_the_kinds_newest_version() -> None:
    """The owner's own were written at the version before: the system moves each, and then it takes its older values, a
    payment between two days and the new details, its figure and its ledger as they were."""
    held = pensions({"p": Pot(values="2026-09-02:1000", version=4, attrs={"held_with": "Elm"})})
    household = held.store.of(PORTFOLIO)
    before = household.states["p"].value
    with pytest.raises(Exception, match=r"before|floor|opening"):
        held.add("p", valued("2025-09-02", "800"))
    done = asyncio.run(
        held.writes.upgrade_kind(SystemActor(portfolio_id=PORTFOLIO), "p", 5, household.records["p"].version, "up:p")
    )
    assert done.record.kind_version == 5
    assert household.states["p"].value == before
    held.add("p", valued("2025-09-02", "800"), paid_in("2025-09-02..2026-09-02", "150"))
    held.add(
        "p",
        EventDraft(
            type=EventType.CORRECTION,
            effective_date=date(2026, 12, 1),
            payload={"field": "employer", "value": "Willow Bakery"},
        ),
    )
    s = sheet(held)
    assert rows(s)["employer"].value == "Willow Bakery"
    assert [x.fig.amount for x in ranges(s)["1y"].points[-1].parts] == [800, 150, 50]


# ---------- what its provider forecasts (MA-474) ----------

TOLD = ("started", "last_paid", "forecast_pot", "forecast_income")


def corrected(field: str, value: object) -> EventDraft:
    return EventDraft(
        type=EventType.CORRECTION,
        effective_date=date(2026, 12, 23),
        payload={"field": field, "value": cast("str", value)},
    )


def test_ma474_ac1_its_start_its_last_pay_in_and_its_forecast_are_rows_of_its_details() -> None:
    shown = rows(one(FORECAST))
    assert list(shown) == ["account_number", "held_with", "type", "whose", "unlocks_at", *TOLD]
    assert [(r.label, r.value, r.fig, r.note) for r in (shown[i] for i in TOLD)] == [
        ("Started", "16 May 2016", None, None),
        ("Last pay-in", "", Fig(amount=Decimal(1035), currency="GBP"), "No day given, so not counted in paid in"),
        ("Forecast pot", "", Fig(amount=Decimal(61250), currency="GBP"), "At 67, Northgate\u2019s estimate"),
        (
            "Forecast income",
            "",
            Fig(amount=Decimal(3940), currency="GBP", post=" a year"),
            "From 67, Northgate\u2019s estimate",
        ),
    ]
    assert shown["unlocks_at"].value == "57"  # the age it opens is its own, never the forecast's


def test_ma474_ac1_each_row_is_there_only_when_on_record() -> None:
    assert not {*TOLD, "forecast_age"} & set(rows(one(GREW)))
    for left_out in TOLD:
        attrs = {k: v for k, v in FORECAST.attrs.items() if k != left_out}
        assert [i for i in rows(one(dataclasses.replace(FORECAST, attrs=attrs))) if i in TOLD] == [
            i for i in TOLD if i != left_out
        ]


@pytest.mark.parametrize(
    ("provider", "whose"),
    [
        ("Northgate", "Northgate\u2019s"),
        ("Fern Partners", "Fern Partners\u2019"),
        (None, "the provider\u2019s"),
    ],
)
def test_ma474_ac2_a_forecast_says_whose_estimate_it_is(provider: str | None, whose: str) -> None:
    attrs = {k: v for k, v in FORECAST.attrs.items() if k != "held_with"}
    named = attrs if provider is None else {**attrs, "held_with": provider}
    shown = rows(one(dataclasses.replace(FORECAST, attrs=named)))
    assert shown["forecast_pot"].note == f"At 67, {whose} estimate"
    assert shown["forecast_income"].note == f"From 67, {whose} estimate"


def test_ma474_ac2_nothing_forecast_or_undated_is_in_a_total_the_graph_or_the_rate() -> None:
    """The same pension with and without them: everything but its details, and what a file gave, is the same."""
    bare = dataclasses.replace(
        FORECAST, attrs={k: v for k, v in FORECAST.attrs.items() if k not in {*TOLD, "forecast_age"}}
    )
    told, plain = pensions({"p": FORECAST}), pensions({"p": bare})
    with_them, without = sheet(told), sheet(plain)
    assert section(with_them, GrewSection) == section(without, GrewSection)
    assert (with_them.value, with_them.chips, with_them.trail) == (without.value, without.chips, without.trail)
    assert row_of(told, "p") == row_of(plain, "p")

    def whole_page(held: Accounts) -> str:
        reader, a = held.read()
        return compose_assets(a, reader, "household", "GBP", AssetFilters()).model_dump_json()

    assert whole_page(told) == whole_page(plain)


def test_ma474_ac3_a_masked_document_holds_none_of_the_three_amounts() -> None:
    masked = mask_document(one(FORECAST))
    shown = rows(masked)
    assert [r.fig.amount for r in (shown[i] for i in TOLD) if r.fig is not None] == [0, 0, 0]
    assert shown["account_number"].value == HIDDEN
    assert shown["started"].value == "16 May 2016"
    said = "".join(f"{r.value}{r.note or ''}" for r in shown.values())  # a height on the graph may hold any digits
    for amount in ("1,035", "1035", "61,250", "61250", "3,940", "3940"):
        assert amount not in said


def test_ma474_ac1_a_file_says_it_gave_the_forecast_once_and_marks_each_figure() -> None:
    (row,) = section(sheet(board("forecast"), "forecast"), FilesSection).rows
    assert text_of(row.gave) == (
        "Gave the value, the pension number, the start date, the forecast at 67, what was paid in, and the graph, "
        "read off its line."
    )
    marks = {m.id: (m.label, m.text, m.fig) for m in row.marks}
    assert marks["started"] == ("Start date", "Mon 16 May 2016", None)
    assert marks["forecast_age"] == ("Forecast age", "67", None)
    assert marks["forecast_pot"] == ("Forecast pot", None, Fig(amount=Decimal(61250), currency="GBP"))
    assert marks["forecast_income"] == ("Forecast income", None, Fig(amount=Decimal(3940), currency="GBP"))


def test_ma474_ac4_a_pension_already_on_record_keeps_every_field_and_takes_the_new_ones() -> None:
    held = pensions({"p": dataclasses.replace(GREW, version=5)})
    household = held.store.of(PORTFOLIO)
    before, attrs = sheet(held), dict(household.states["p"].attrs)
    done = asyncio.run(
        held.writes.upgrade_kind(SystemActor(portfolio_id=PORTFOLIO), "p", 6, household.records["p"].version, "up:p")
    )
    assert (done.record.kind_version, dict(done.state.attrs)) == (6, attrs)
    assert sheet(held) == before
    held.add("p", corrected("started", "2016-05-16"), corrected("last_paid", money("1035")))
    held.add("p", corrected("forecast_age", 67), corrected("forecast_pot", money("61250")))
    after = rows(sheet(held))
    assert list(after) == [*rows(before), "started", "last_paid", "forecast_pot"]
    assert {i: after[i] for i in rows(before)} == rows(before)


def test_ma474_ac2_a_forecast_with_no_age_is_refused() -> None:
    for field in ("forecast_pot", "forecast_income"):
        with pytest.raises(DoesNotFitKindError, match="a forecast names the age it is for"):
            pensions({"p": Pot(values="2026-12-23:1000", attrs={field: money("5000")})})
        held = pensions({"p": Pot(values="2026-12-23:1000")})
        with pytest.raises(DoesNotFitKindError, match="a forecast names the age it is for"):
            held.add("p", corrected(field, money("5000")))
        assert field not in held.store.of(PORTFOLIO).states["p"].attrs


def test_ma474_ac1_a_start_date_is_today_or_earlier() -> None:
    today = NOW.date()
    assert rows(one(Pot(values="2026-12-23:1000", attrs={"started": today.isoformat()})))["started"].value
    ahead = (today + timedelta(days=1)).isoformat()
    with pytest.raises(DoesNotFitKindError, match="today or earlier"):
        pensions({"p": Pot(values="2026-12-23:1000", attrs={"started": ahead})})
    held = pensions({"p": Pot(values="2026-12-23:1000")})
    with pytest.raises(DoesNotFitKindError, match="today or earlier"):
        held.add("p", corrected("started", ahead))


# ---------- MA-396: a viewer's scale ----------


@pytest.mark.parametrize("heights", ["900 1000", "20371 20737 21056", "100 1000", "500 500", "0 40"])
def test_ma396_a_viewers_scale_is_the_graphs_own_so_no_height_on_it_says_an_amount(heights: str) -> None:
    held = [Decimal(n) for n in heights.split()]
    own, more = own_scale_of(held), own_scale_of([n * 3 for n in held])
    assert 0 <= own.low <= min(held)
    assert max(held) < own.high
    assert [own.at(n) for n in held] == [more.at(n * 3) for n in held]
    usual = [scale_of(held).at(n) for n in held]
    assert usual != [scale_of([n * 3 for n in held]).at(n * 3) for n in held] or len(set(held)) == 1 or held[0] == 0


def test_ma396_a_graph_with_nothing_on_it_still_has_a_scale_for_a_viewer() -> None:
    assert [own_scale_of([Decimal(0), Decimal(0)]).at(Decimal(0))] == [0]


def test_ma396_a_viewer_is_told_the_graph_starts_above_zero_but_not_where() -> None:
    """The amount it starts at would come to them as 0, so the sentence would say what is not so."""
    reader, a = pensions({"p": GREW}).read()
    guest = reader.model_copy(update={"member": reader.member.model_copy(update={"role": Role.VIEWER})})
    feet = {
        r.member.role: " ".join(text_of(x.foot) for x in section(compose_asset(a, r, "p", "GBP"), GrewSection).ranges)
        for r in (reader, guest)
    }
    assert "This view starts at [" in feet[reader.member.role]
    assert "This view does not start at zero." in feet[Role.VIEWER]
    assert "[" not in feet[Role.VIEWER]
