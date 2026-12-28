"""MA-489: a deposit that compounds as stairs, and an MIS as a calendar (`wealth/pictures/deposits.py`), over
household-v5 and made-up terms. The stairs end on the value at maturity the page shows, a What if stands on one scale,
the calendar tears off a leaf a payout, and nothing is drawn of a deposit whose terms are not on record."""

from collections.abc import Callable, Iterator, Sequence
from decimal import Decimal
from itertools import pairwise

import pytest

from mypaisa_agent.domain.asset_sheet import AssetSheet, PayoutSection, PayoutsSection, StatsSection
from mypaisa_agent.domain.assets import AssetFigures, Bit
from mypaisa_agent.domain.money import Currency, Money
from mypaisa_agent.domain.overview import Fig, RecordEdit
from mypaisa_agent.domain.pictures import PayoutsDraw, PicFact, Picture, StepsDraw, TermDraw
from mypaisa_agent.domain.records import Owner, RecordStatus
from mypaisa_agent.wealth.asset_page import compose_asset_page
from mypaisa_agent.wealth.asset_sheet import Sheet, asset_of, compose_asset
from mypaisa_agent.wealth.pictures.common import Made, View
from mypaisa_agent.wealth.pictures.deposits import each_held, payouts, steps
from mypaisa_agent.wealth.returns import growth_of
from mypaisa_agent.wealth.trail_sheet import Read
from tests.unit.test_wealth_asset_sheet import changed, figs, read, stat, stats_of

type Maker = Callable[[View], Made | None]

THREE: Sequence[Owner] = (
    Owner(member="akash", share_pct=Decimal("33.34")),
    Owner(member="mashu", share_pct=Decimal("33.33")),
    Owner(member="mani", share_pct=Decimal("33.33")),
)
HALVES: Sequence[Owner] = (
    Owner(member="mani", share_pct=Decimal(50)),
    Owner(member="akash", share_pct=Decimal(50)),
)
UNEVEN: Sequence[Owner] = (
    Owner(member="mani", share_pct=Decimal(60)),
    Owner(member="akash", share_pct=Decimal(40)),
)


def view_of(a: AssetFigures, record_id: str, currency: Currency = "GBP", member_id: str = "akash") -> View:
    """The record as `compose_asset_page` hands it to a picture."""
    reader, _ = read(member_id)
    holding = asset_of(a, record_id)
    assert holding is not None
    events = a.history.get(record_id, ())
    s = Sheet(a, reader, holding, currency, growth_of(holding, events, a.settings))
    sheet = compose_asset(a, reader, record_id, currency)
    return View(s, Read(s.h, holding, events, s.growth, s.sources, s.admin), sheet)


def on_day(a: AssetFigures, day: str) -> AssetFigures:
    """The household on another day."""
    today = type(a.figures.today).fromisoformat(day)
    return a.model_copy(update={"figures": a.figures.model_copy(update={"today": today})})


def money(amount: str | int, ccy: Currency = "INR") -> Money:
    return Money(amount=Decimal(amount), currency=ccy)


def words_of(bits: Sequence[Bit]) -> str:
    """A sentence with each amount as its digits and its currency."""
    return "".join(b.text if b.text is not None else shown(b.fig) for b in bits)


def shown(fig: Fig | None) -> str:
    assert fig is not None
    return f"{fig.pre or ''}{fig.amount} {fig.currency}{fig.post or ''}"


def say(p: Picture, key: str) -> str:
    (found,) = [x for x in p.says if x.key == key]
    return words_of(found.text)


def fact(p: Picture, fact_id: str) -> PicFact:
    (found,) = [x for x in p.facts if x.id == fact_id]
    return found


def pencils(sheet: AssetSheet) -> Iterator[RecordEdit]:
    """Every pencil on a figure, a payout or a payouts section of today's sheet."""
    for section in sheet.sections:
        if isinstance(section, StatsSection | PayoutSection | PayoutsSection):
            yield from (x.edit for x in section.stats if x.edit is not None)


def held_together(made: Made, sheet: AssetSheet) -> None:
    """What holds of every picture: each key is said once, each fact lights something that is said, each fact is one
    figure or one text, every length is 0 to 1, and no pencil of the sheet is lost."""
    p = made.picture
    said = [x.key for x in p.says]
    assert len(said) == len(set(said))
    assert {k for f in p.facts for k in f.lights} <= set(said)
    assert {x.key for x in p.sums} <= set(said)
    assert p.event is None or p.event in said
    assert len({f.id for f in p.facts}) == len(p.facts)
    assert all(sum(x is not None for x in (f.fig, f.text, f.change)) == 1 for f in p.facts)
    assert [e for e in pencils(sheet) if e not in [f.edit for f in p.facts]] == []
    for bits in (p.rest, *(x.text for x in p.says), *(f.sub for f in p.facts), *(n.text for n in p.notes)):
        text = "".join(b.text or "" for b in bits)
        assert not {"\u20b9", "\u00a3", "\u2014"} & set(text)
        assert "None" not in text.replace("None of the", "")


def made_by(maker: Maker, v: View) -> tuple[Made, Picture]:
    made = maker(v)
    assert made is not None
    held_together(made, v.sheet)
    return made, made.picture


def stairs(a: AssetFigures, record_id: str = "sbi_fd", currency: Currency = "GBP") -> tuple[Made, Picture, StepsDraw]:
    made, p = made_by(steps, view_of(a, record_id, currency))
    assert isinstance(p.draw, StepsDraw)
    d = p.draw
    assert d.steps[-1].y == 1
    assert d.put_y is not None
    heights = [d.put_y, *(x.y for x in d.steps)]
    assert heights == sorted(heights)
    assert 0 < heights[0] <= 1
    assert 0 <= d.gone <= d.days
    put, interest, land = p.sums
    values = [put.fig.amount, *(x.value.amount for x in d.steps)]
    assert [x.added.amount for x in d.steps] == [b - a for a, b in pairwise(values)]  # as shown, they add up
    assert put.fig.amount + interest.fig.amount == land.fig.amount == d.steps[-1].value.amount
    assert not d.years or sum(x.amount for x in d.years) == interest.fig.amount
    return made, p, d


def calendar(a: AssetFigures, record_id: str = "mis_1") -> tuple[Picture, PayoutsDraw]:
    _, p = made_by(payouts, view_of(a, record_id))
    assert isinstance(p.draw, PayoutsDraw)
    paid, come, in_all = p.sums
    assert paid.fig.amount + come.fig.amount == in_all.fig.amount
    assert [x.done for x in p.draw.leaves] == [i < p.draw.paid for i in range(len(p.draw.leaves))]
    return p, p.draw


def terms(opened: str | None, matures: str | None, **more: object) -> dict[str, object]:
    return {"opened": opened, "maturity_date": matures, **more}


def open_ended(opened: str, matures: str, **more: object) -> dict[str, object]:
    """Terms with no amount at maturity on record, for a deposit whose own would be another's."""
    return terms(opened, matures, at_maturity=None, **more)


# ---------- a deposit that compounds ----------


def test_ma489_a_three_year_deposit_climbs_to_the_value_at_maturity_the_page_shows() -> None:
    _, a = read()
    v = view_of(a, "sbi_fd")
    _, p, d = stairs(a)
    at = stat(stats_of(v.sheet), "at")
    assert p.sums[-1].fig == at.fig == d.steps[-1].value
    assert p.sums[1].fig == stat(stats_of(v.sheet), "interest").fig
    assert [x.done for x in d.steps] == [True, True, *[False] * 10]
    assert (d.gone, d.days) == (267, 1096)
    assert len(d.years) == 3
    assert words_of(p.rest) == "Interest is added each quarter. Two of the twelve are in."
    assert p.event == "step:1"
    assert say(p, "in") == "500000 INR was put in on Tue 10 Mar 2026, for 3 years."
    assert say(p, "land") == "617538 INR lands on 10 Mar 2029: 5605 GBP at today\u2019s rate."
    assert say(p, "sofar") == "17908 INR of today\u2019s value is interest, added on 10 Jun and 10 Sep."
    assert say(p, "days") == "267 of its 1,096 days are gone. 829 to go."
    assert say(p, "step:2") == "10 Dec 2026: 9192 INR to come makes it 527100 INR."
    assert say(p, "year:0") == "Year 1 adds 36456 INR interest by 10 Mar 2027. 2 of 4 are in."
    assert [f.id for f in p.facts] == ["rate", "sofar", "next", "left", "principal", "opened", "whose"]
    assert fact(p, "rate").rate
    assert not fact(p, "principal").drawn  # a phone keeps its pencil
    (note,) = p.notes
    assert (note.label, note.title) == ("When it matures", "Nothing is decided yet")
    assert words_of(note.text).startswith("Renew it, renew it with the interest, or pay it out. MyPaisa asks Akash")


def test_ma489_its_amounts_are_the_ones_its_events_show() -> None:
    _, a = read()
    v = view_of(a, "sbi_fd")
    _, _, d = stairs(a)
    trail = v.sheet.trail
    assert trail is not None
    assert trail.steps is not None
    (up,) = [x for x in trail.steps if x.way == "up"]
    assert [(r.fig, r.sub) for r in reversed(up.rows)] == [(x.added, x.value) for x in d.steps if x.done]


def test_ma489_the_what_if_keeps_one_scale_and_answers_the_sum() -> None:
    _, a = read()
    made, p, d = stairs(a)
    w = made.what_if
    assert w is not None
    own = w.stops[w.at]
    assert own.steps is not None
    assert [(x.added, x.value) for x in own.steps] == [(x.added, x.value) for x in d.steps]
    ends = [x.steps[-1].y for x in w.stops if x.steps is not None]
    assert len(ends) == len(w.stops) == 21
    assert ends == sorted(set(ends))
    assert ends[-1] == 1
    for stop in w.stops:
        assert {x.key for x in stop.outs} == {"land", "interest"}
        assert stop.steps is not None
        assert [x.fig for x in stop.outs if x.key == "land"] == [stop.steps[-1].value]
    assert {x.key: x.fig for x in own.outs} == {x.key: x.fig for x in p.sums[1:]}


def test_ma489_the_page_sends_the_stairs_and_their_what_if() -> None:
    reader, a = read()
    page = compose_asset_page(a, reader, "sbi_fd", "GBP")
    assert page.picture is not None
    assert page.picture.draw is not None
    assert page.picture.draw.kind == "steps"
    assert page.trail is not None
    assert page.trail.what_if is not None
    assert all(x.steps for x in page.trail.what_if.stops)


@pytest.mark.parametrize(
    ("today", "done", "rest"),
    [
        ("2026-04-14", 0, "None of the four is in."),
        ("2026-07-13", 0, "None of the four is in."),
        ("2026-07-14", 1, "One of the four is in."),
        ("2026-12-27", 2, "Two of the four are in."),
        ("2027-04-14", 4, "All four are in. It matures today."),
    ],
)
def test_ma489_a_one_year_deposit_from_its_first_day_to_its_last(today: str, done: int, rest: str) -> None:
    _, a = read()
    attrs = open_ended("2026-04-14", "2027-04-14", principal=money(400000), rate=Decimal("6.9"))
    _, p, d = stairs(on_day(changed(a, "sbi_fd", attrs=attrs), today))
    assert sum(x.done for x in d.steps) == done
    assert words_of(p.rest) == f"Interest is added each quarter. {rest}"
    assert p.event == (f"step:{done - 1}" if done else "in")
    assert d.years == ()  # its four steps say it all
    assert [x.value.amount for x in d.steps] == [406900, 413919, 421059, 428322]
    assert (fact(p, "left").text == "Matures today") == (today == "2027-04-14")
    assert any(f.id == "next" for f in p.facts) == (done < 4)
    if not done:
        assert say(p, "sofar") == "No interest is in yet."


def test_ma489_a_deposit_opened_on_a_months_last_day_or_a_leap_day_keeps_to_the_calendar() -> None:
    _, a = read()
    month_end = changed(a, "sbi_fd", attrs=open_ended("2026-03-31", "2027-03-31"))
    _, _, d = stairs(month_end)
    assert [x.day for x in d.steps] == ["2026-06-30", "2026-09-30", "2026-12-31", "2027-03-31"]
    leap = on_day(changed(a, "sbi_fd", attrs=open_ended("2024-02-29", "2027-02-28")), "2024-05-28")
    _, _, d = stairs(leap)
    assert [x.day for x in d.steps[:4]] == ["2024-05-29", "2024-08-29", "2024-11-29", "2025-02-28"]
    assert d.days == 1095
    assert not any(x.done for x in d.steps)


def test_ma489_a_term_that_is_no_whole_number_of_quarters_ends_on_its_day() -> None:
    _, a = read()
    _, p, d = stairs(
        changed(a, "sbi_fd", attrs=open_ended("2026-03-10", "2027-05-01"))
    )  # fourteen months: five quarters
    assert len(d.steps) == 5
    assert d.steps[-1].day == "2027-05-01"
    assert len(d.years) == 2
    assert say(p, "year:1").endswith("interest by 1 May 2027.")


def test_ma489_ten_years_of_quarters_and_a_deposit_in_pounds() -> None:
    _, a = read()
    long = changed(a, "sbi_fd", attrs=open_ended("2020-01-10", "2030-01-10"))
    _, p, d = stairs(long)
    assert (len(d.steps), len(d.years)) == (40, 10)
    assert words_of(p.rest) == "Interest is added each quarter. 27 of the 40 are in."
    assert say(p, "sofar").endswith("added over 27 quarters, the last on 10 Oct, worked out from its rate.")
    pounds = changed(a, "sbi_fd", attrs={"principal": money("1000.50", "GBP"), "at_maturity": None}, ccy="GBP")
    _, p, _ = stairs(pounds)
    assert say(p, "land").endswith("GBP lands on 10 Mar 2029.")  # nothing beside a figure in the page's own money


def test_ma489_a_deposit_is_climbed_when_its_maturity_value_proves_it_compounds() -> None:
    _, a = read()
    v = view_of(a, "fixed_deposit_3")
    made, p, d = stairs(a, "fixed_deposit_3")
    assert p.sums[-1].fig == stat(stats_of(v.sheet, "The record"), "at").fig == d.steps[-1].value
    assert made.what_if is None  # its trail has none
    assert "It is paid at maturity; until then the value on record stays 422000 INR." in say(p, "sofar")
    assert words_of(fact(p, "sofar").sub) == "paid at maturity"
    off = changed(a, "fixed_deposit_3", attrs={"at_maturity": money(490000)})
    assert steps(view_of(off, "fixed_deposit_3")) is None


def saved(principal: str, rate: str, at: str | None, **more: object) -> AssetFigures:
    """household-v5's saver, two years of it in pounds, with these terms."""
    attrs = terms("2025-12-14", "2027-12-14", principal=money(principal, "GBP"), rate=Decimal(rate), **more)
    return changed(read()[1], "saver", attrs={**attrs, "at_maturity": None if at is None else money(at, "GBP")})


def a_term(a: AssetFigures, record_id: str) -> Picture:
    """The record's picture, drawn as a term with the amount on its record, and no What if at a quarter's sums."""
    page = compose_asset_page(a, read()[0], record_id, "GBP")
    assert page.picture is not None
    assert isinstance(page.picture.draw, TermDraw)
    assert page.trail is None or page.trail.what_if is None
    return page.picture


@pytest.mark.parametrize("word", ["yearly", "monthly", "at maturity"])
def test_ma489_a_deposit_that_compounds_in_another_way_is_never_drawn_in_quarters(word: str) -> None:
    p = a_term(saved("10000", "10", "12100", compounding=word), "saver")  # 10,000 x 1.1 x 1.1
    assert shown(fact(p, "at").fig) == "12100 GBP"
    assert "12184" not in "".join(words_of(x.text) for x in p.says)
    assert words_of(fact(p, "rate").sub) == f"a year, compounded {word}"
    a_term(saved("10000", "10", None, compounding=word), "saver")
    quarterly = saved("10000", "10", "12184.03", compounding=word)  # the sums agree and the record says otherwise
    assert steps(view_of(quarterly, "saver")) is None
    a_term(changed(read()[1], "sbi_fd", attrs={"compounding": word}), "sbi_fd")


def test_ma489_the_sheet_of_a_deposit_that_is_not_quarterly_adds_up_no_quarters() -> None:
    kept = {"principal", "rate", "opened"}
    said_so: tuple[dict[str, object], ...] = ({"compounding": "yearly"}, {"at_maturity": money(617000)})
    for attrs in said_so:
        a = changed(read()[1], "sbi_fd", attrs=attrs)
        page = compose_asset_page(a, read()[0], "sbi_fd", "GBP")
        assert not [s for s in page.sections if s.kind in {"events", "chart"}]
        # "compounded quarterly" is the record's own word
        assert "quarter" not in page.model_dump_json().replace("compounded quarterly", "")
        stats = {s.id: s for x in page.sections if x.kind == "stats" for s in x.stats}
        assert kept <= set(stats)
        assert all(stats[k].edit is not None for k in kept)  # an admin can still put it right


def test_ma489_each_quarters_interest_in_events_is_the_steps_own() -> None:
    page = compose_asset_page(read()[1], read()[0], "sbi_fd", "GBP")
    assert page.picture is not None
    assert isinstance(page.picture.draw, StepsDraw)
    added = {s.day: s.added.amount for s in page.picture.draw.steps if s.done}
    rows = [r for x in page.sections if x.kind == "events" for r in x.rows if r.id != "opened"]
    assert added
    assert {r.id: r.fig.amount for r in rows if r.fig is not None} == added


def test_ma489_a_quarterly_deposit_whose_record_holds_another_amount_keeps_that_amount() -> None:
    p = a_term(saved("10000", "10", "12100", compounding="quarterly"), "saver")
    assert shown(fact(p, "at").fig) == "12100 GBP"
    p = a_term(changed(read()[1], "sbi_fd", attrs={"at_maturity": money(617000)}), "sbi_fd")
    assert shown(fact(p, "at").fig) == "617000 INR"


@pytest.mark.parametrize(("word", "at"), [("quarterly", "12184.03"), ("Quarterly", None), ("quarterly", "12184")])
def test_ma489_a_quarterly_deposit_whose_record_agrees_or_holds_no_amount_is_stairs(word: str, at: str | None) -> None:
    made, p, _ = stairs(saved("10000", "10", at, compounding=word), "saver")
    assert shown(p.sums[-1].fig) == "12184 GBP"
    assert made.what_if is not None


@pytest.mark.parametrize(
    ("principal", "rate", "at"),
    [
        ("2000", "2.5", "2050"),  # a year of yearly interest: quarterly is 2050.47, the same to the pound
        ("1000", "2", "1020"),
        ("2000", "2.5", "2050.44"),  # three pence out, and rounding four quarters makes two at most
    ],
)
def test_ma489_a_small_deposit_is_not_proved_quarterly_by_rounding(principal: str, rate: str, at: str) -> None:
    a = changed(saved(principal, rate, at), "saver", attrs={"maturity_date": "2026-12-14"})
    p = a_term(a, "saver")
    assert say(p, "end").startswith(f"{at[:4]} GBP at maturity")
    assert not any("quarter" in words_of(x.text) for x in p.says)


@pytest.mark.parametrize("at", ["2050.47", "2050.46", "2050.49"])
def test_ma489_a_quarters_interest_rounded_to_the_penny_is_still_its_proof(at: str) -> None:
    a = changed(saved("2000", "2.5", at), "saver", attrs={"maturity_date": "2026-12-14"})
    _, _, d = stairs(a, "saver")
    assert [x.added.amount for x in d.steps] == [13, 12, 13, 12]


@pytest.mark.parametrize(
    "attrs",
    [
        {"maturity_date": None},
        {"opened": None},
        {"rate": None},
        {"principal": None},
        {"opened": "2027-01-10"},  # not started
        {"maturity_date": "2026-12-01"},  # its day has passed
        {"maturity_date": "2026-03-20"},
        {"opened": "2026-12-01", "maturity_date": "2026-12-20"},  # no quarter in it
    ],
)
def test_ma489_no_stairs_are_guessed_at(attrs: dict[str, object]) -> None:
    _, a = read()
    assert steps(view_of(changed(a, "sbi_fd", attrs=attrs), "sbi_fd")) is None


@pytest.mark.parametrize("status", [RecordStatus.MATURED, RecordStatus.CLOSED])
def test_ma489_a_deposit_that_has_ended_has_no_stairs_and_no_calendar(status: RecordStatus) -> None:
    _, a = read()
    for maker, record_id in ((steps, "sbi_fd"), (payouts, "mis_1")):
        assert maker(view_of(changed(a, record_id, status=status), record_id)) is None


def test_ma489_whose_a_shared_deposit_is_in_the_records_order() -> None:
    _, a = read()
    _, p, _ = stairs(changed(a, "sbi_fd", owners=HALVES))
    assert say(p, "whose") == "Mani and Akash each hold half: 258954 INR of its value today."
    assert fact(p, "whose").text == "Mani and Akash, half each"
    assert words_of(fact(p, "whose").sub) == "258954 INR each of its value"
    uneven = changed(a, "sbi_fd", owners=UNEVEN)
    _, p, _ = stairs(uneven)
    (whose,) = [x for x in p.says if x.key == "whose"]
    assert words_of(whose.text).startswith("Mani holds 60%, ")
    assert sum(f.amount for f in figs(whose)) == view_of(uneven, "sbi_fd").sheet.value.amount
    _, p, _ = stairs(changed(a, "sbi_fd", owners=THREE))
    assert say(p, "whose") == "Akash, Mashu and Mani each hold a third: 172636 INR of its value today."


def test_ma489_equal_parts_of_an_odd_amount_add_up_to_it() -> None:
    a = changed(read()[1], "sbi_fd", owners=HALVES)
    parts = [part.amount for _, _, part in each_held(view_of(a, "sbi_fd"), Decimal(1001))]
    assert parts == [Decimal("500.50")] * 2
    assert [p.amount for _, _, p in each_held(view_of(a, "sbi_fd"), Decimal(1000))] == [500, 500]
    thirds = changed(a, "sbi_fd", owners=THREE)  # no pence make three of them 1,000
    assert [p.amount for _, _, p in each_held(view_of(thirds, "sbi_fd"), Decimal(1000))] == [333] * 3


def test_ma489_a_reader_who_does_not_write_has_no_pencil() -> None:
    reader, a = read()
    quiet = reader.model_copy(update={"member": reader.member.model_copy(update={"role": "member"})})
    page = compose_asset_page(a, quiet, "sbi_fd", "GBP")
    assert page.picture is not None
    assert all(f.edit is None for f in page.picture.facts)
    assert fact(page.picture, "principal").drawn


# ---------- an MIS ----------


def test_ma489_an_mis_is_a_leaf_a_payout() -> None:
    _, a = read()
    p, d = calendar(a)
    assert (len(d.leaves), d.paid, d.next) == (60, 20, 20)
    assert d.leaves[-1].what == "end"  # the last payout, and the principal back
    assert {x.what for x in d.leaves[:-1]} == {"payout"}
    assert words_of(p.rest) == "20 of the 60 payouts are in. The next is on Sat 2 Jan 2027."
    assert p.event == "paid"
    assert [x.fig.amount for x in p.sums] == [100375, 200750, 301125]
    assert say(p, "month") == "5018.75 INR is paid out on the 2nd of every month. That is 60225 INR a year."
    assert say(p, "next") == "The next payout is 5018.75 INR, on Sat 2 Jan 2027. It is number 21 of 60."
    assert say(p, "year:0") == "Year 1: 60225 INR was paid out, a payout a month to 2 Apr 2026."
    assert say(p, "year:1") == "Year 2: 40150 INR is paid out, 8 of its 12. 20075 INR is to come."
    assert say(p, "year:4") == "Year 5: 12 payouts to come, 60225 INR, from 2 May 2029 to 2 Apr 2030."
    assert [f.id for f in p.facts] == ["payout", "rate", "next", "back", "opened", "whose"]


def test_ma489_the_calendars_sums_are_todays_pages() -> None:
    _, a = read()
    v = view_of(a, "mis_1")
    p, d = calendar(a)
    (strip,) = [x for x in v.sheet.sections if isinstance(x, PayoutsSection)]
    assert (strip.steps, strip.done) == (len(d.leaves), d.paid)
    assert [strip.so_far.amount, strip.ahead.amount] == [x.fig.amount for x in p.sums[:2]]


@pytest.mark.parametrize(
    ("today", "paid", "rest"),
    [
        ("2025-04-02", 0, "None of the 60 payouts is in yet. The first is on Fri 2 May 2025."),
        ("2025-05-02", 1, "1 of the 60 payouts is in. The next is on Mon 2 Jun 2025."),
        ("2030-04-01", 59, "59 of the 60 payouts are in. The next is on Tue 2 Apr 2030."),
        ("2030-04-02", 60, "All 60 payouts are in. The principal comes back today."),
    ],
)
def test_ma489_an_mis_from_its_first_day_to_its_last(today: str, paid: int, rest: str) -> None:
    _, a = read()
    p, d = calendar(on_day(a, today))
    assert (d.paid, d.next) == (paid, paid if paid < 60 else None)
    assert words_of(p.rest) == rest
    assert p.event == ("paid" if paid else "in")
    assert any(x.key == "next" for x in p.says) == (paid < 60)


def test_ma489_an_mis_opened_on_the_31st_and_one_that_ends_between_payouts() -> None:
    _, a = read()
    _, d = calendar(changed(a, "mis_1", attrs=terms("2026-10-31", "2027-02-28")))
    assert [x.day for x in d.leaves] == ["2026-11-30", "2026-12-31", "2027-01-31", "2027-02-28"]
    p, d = calendar(changed(a, "mis_1", attrs=terms("2026-10-20", "2027-01-25")))
    assert {x.what for x in d.leaves} == {"payout"}
    assert say(p, "back") == "The whole 825000 INR comes back on Mon 25 Jan 2027."
    p, d = calendar(changed(a, "mis_1", attrs=terms("2026-11-20", "2026-12-20")))
    assert len(d.leaves) == 1
    assert words_of(p.rest) == "There is one payout, on Sun 20 Dec 2026."


def test_ma489_a_shared_mis_says_each_ones_payout() -> None:
    _, a = read()
    p, _ = calendar(changed(a, "mis_1", owners=HALVES))
    assert say(p, "whose") == ("Mani and Akash each hold half: 2509.38 INR a month, and 412500 INR when it comes back.")
    assert words_of(fact(p, "whose").sub) == "2509.38 INR a month each"
    p, _ = calendar(changed(a, "mis_1", owners=UNEVEN))
    assert say(p, "whose") == "Mani holds 60%, 495000 INR and Akash holds 40%, 330000 INR, of its value today."


@pytest.mark.parametrize(
    "attrs",
    [{"opened": None}, {"maturity_date": None}, {"rate": None, "monthly_payout": None}, {"opened": "2027-01-02"}],
)
def test_ma489_no_calendar_is_guessed_at(attrs: dict[str, object]) -> None:
    _, a = read()
    assert payouts(view_of(changed(a, "mis_1", attrs=attrs), "mis_1")) is None


def test_ma489_every_mis_and_every_compounding_deposit_of_the_household_composes() -> None:
    _, a = read()
    for currency in ("GBP", "INR", "EUR"):
        stairs(a, "sbi_fd", currency)
    for record_id in ("mis_1", "mis_2", "mis_3"):
        calendar(a, record_id)
    for n in (3, 4, 5, 6, 7, 8, 16, 18, 19, 20):
        stairs(a, f"fixed_deposit_{n}")
