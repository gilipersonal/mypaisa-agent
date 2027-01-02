"""A record through its days (MA-501, 1b): what each kind has a stop for, where it stands on the ruler, how large it is
on the one scale, and what is not said because no record says it. Every name and amount is made up."""

from collections import Counter
from collections.abc import Iterator
from datetime import date
from decimal import Decimal

import pytest

from mypaisa_agent.domain.asset_sheet import AssetSheet, EventsSection, MaturitySection, PayoutsSection
from mypaisa_agent.domain.assets import AssetFigures, TriedTime
from mypaisa_agent.domain.debt_drawn import LoanDraw
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.money import Currency, Money
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.pictures import PayoutsDraw, Picture, StepsDraw, TermDraw, Timeline, TimeStop
from mypaisa_agent.domain.records import Owner, RecordStatus
from mypaisa_agent.wealth import returns, tags
from mypaisa_agent.wealth.asset_page import compose_asset_page
from mypaisa_agent.wealth.curve import DOWN, UP
from mypaisa_agent.wealth.debts_page import compose_debt_page
from mypaisa_agent.wealth.fx import CURRENCY_SYMBOL
from mypaisa_agent.wealth.returns import Flow, Solve, xirr
from mypaisa_agent.wealth.rounding import js_round
from tests import accounts, pensions
from tests.accounts import Accounts, Board
from tests.unit.test_wealth_accounts import plain, said
from tests.unit.test_wealth_asset_sheet import asset_ids, changed, event, gbp, read, with_history
from tests.unit.test_wealth_pictures_deposits import money, on_day, open_ended, terms
from tests.unit.test_wealth_pictures_graphs import one
from tests.unit.test_wealth_pictures_holdings import flows
from tests.unit.test_wealth_pictures_homes import over, valued_at
from tests.unit.test_wealth_pictures_terms import policy

ONE = Decimal(1)
PLACES = Decimal("0.0001")
DATED = Decimal("0.9")  # how much of the ruler the days have, when one stop has no day
FLAT = "property_under_construction_1"
SHARE = "share_2"
FUND = "ppfas"
NO_LOAN_THEN = "What was owed on it then is not on record."
NO_WORTH_THEN = "What it was worth then is not on record."
NOT_PUT_IN_THEN = "It was opened. What was put in then is not on record."


# ---------- reading one ----------


def page(a: AssetFigures, record_id: str, currency: Currency = "GBP", member: str = "akash") -> AssetSheet:
    return compose_asset_page(a, read(member)[0], record_id, currency)


def boarded(held: Accounts, record_id: str) -> AssetSheet:
    reader, a = held.read()
    return compose_asset_page(a, reader, record_id, "GBP")


def ruler(sheet: AssetSheet) -> Timeline:
    """The record's days, every rule of a ruler held first."""
    assert sheet.picture is not None
    time = sheet.picture.time
    assert time is not None
    held_together(sheet, sheet.picture, time)
    return time


def time_of(a: AssetFigures, record_id: str, member: str = "akash") -> Timeline:
    return ruler(page(a, record_id, member=member))


def v5(record_id: str, **attrs: object) -> Timeline:
    """A record of household-v5 with some of its fields changed, none removing one."""
    return time_of(changed(read()[1], record_id, attrs=attrs), record_id)


def held_together(sheet: AssetSheet, p: Picture, t: Timeline) -> None:
    """What is true of every ruler, whatever it is of."""
    ids = [s.id for s in t.stops]
    assert len(set(ids)) == len(ids)
    assert 0 <= t.here < len(ids)
    places = [s.at for s in t.stops]
    assert places == sorted(places)
    days = [s.day for s in t.stops if s.day is not None]
    assert days == sorted(days)
    assert all(s.done == (s.day < p.today) for s in t.stops if s.day is not None and s.day != p.today)
    assert {s.id for s in t.stops if s.day is None} <= {"keys", "unlock", "begins"}
    tries = [x for x in tried(sheet) if x is not None]
    lengths = [n for s in t.stops for n in (s.at, s.size, s.line, s.gone) if n is not None]
    lengths += [n for x in tries for n in (x.size, x.line) if n is not None]
    for n in (*lengths, t.today, *(f.at for f in t.flows)):
        assert 0 <= n <= 1
        assert n == n.quantize(PLACES)
    sizes = [x.size for x in (*t.stops, *tries) if x.size is not None]
    assert not any(sizes) or max(sizes) == ONE
    keys = {x.key for x in p.says}
    for s in t.stops:
        assert s.name
        assert s.label
        assert s.short
        assert s.text
        assert plain(s.text).endswith(".")
        assert s.fig is not None or (s.size is None and s.line is None and not s.about)
        assert len(s.pairs) <= 3
        assert all((x.fig is None) != (x.text is None) for x in s.pairs)
        assert len({x.key for x in s.pairs}) == len(s.pairs)
        assert set(s.lights) <= keys
        assert not [w for w in words_in(s) for sign in (*CURRENCY_SYMBOL.values(), UP, DOWN) if sign in w]
    assert (t.share is None) or len(t.stops) == 1


def words_in(s: TimeStop) -> Iterator[str]:
    yield from (b.text for b in (*s.text, *(s.quiet or ())) if b.text is not None)
    yield from (w for x in s.pairs for w in (x.label, x.text) if w is not None)
    yield from (s.name, s.label, s.short)


def ids(t: Timeline) -> list[str]:
    return [s.id for s in t.stops]


def stop(t: Timeline, stop_id: str) -> TimeStop:
    (found,) = [s for s in t.stops if s.id == stop_id]
    return found


def told(t: Timeline, stop_id: str) -> str:
    return plain(stop(t, stop_id).text)


def pairs(s: TimeStop) -> list[tuple[str, str | None, str | None]]:
    """Each pair's word, its figure or its text, and its colour."""
    return [(x.label, x.text if x.fig is None else said(x.fig), x.tone) for x in s.pairs]


def amount(s: TimeStop) -> Decimal | None:
    return None if s.fig is None else s.fig.amount


def part(n: Decimal | int, of: Decimal | int) -> Decimal:
    """A length as the ruler rounds it."""
    return (Decimal(n) / Decimal(of)).quantize(PLACES)


def along(day: str, first: str, last: str, room: Decimal = ONE) -> Decimal:
    gone, every = (date.fromisoformat(x) - date.fromisoformat(first) for x in (day, last))
    return (room * gone.days / every.days).quantize(PLACES)


def tried(sheet: AssetSheet) -> list[TriedTime | None]:
    w = None if sheet.trail is None else sheet.trail.what_if
    return [] if w is None else [s.time for s in w.stops]


# ---------- a home ----------


def test_ma501_a_home_has_a_stop_for_what_was_paid_and_for_its_value() -> None:
    sheet = page(read()[1], "home")
    t = ruler(sheet)
    assert (t.shows, ids(t), t.here) == ("owed", ["value:0", "value:1"], 1)
    first, last = t.stops
    assert (first.mark, first.name, first.label, first.short) == ("bought", "Bought", "Fri 18 Jun 2021", "Jun 2021")
    assert (first.day, last.day) == ("2021-06-18", "2026-04-30")
    assert plain(first.text) == "Bought for 330000 GBP."
    assert (first.line, first.pairs, first.quiet) == (None, (), None)
    assert (last.mark, last.name, amount(last)) == ("value", "Valued", Decimal(415000))
    assert last.fig == sheet.value
    assert plain(last.text) == (
        "Valued at 415000 GBP. 223080 GBP of it is owed on the mortgage, and 191920 GBP is owned."
    )
    assert pairs(last) == [
        ("Owned", "191920 GBP", "own"),
        ("Owed on it", "223080 GBP", "owed"),
        ("Rose since it was bought", "85000 GBP", "up"),
    ]
    # Along by days, from the day it was bought to today, which is after the last of its values.
    assert (first.at, t.today) == (Decimal(0), ONE)
    assert last.at == along("2026-04-30", "2021-06-18", "2026-12-02")
    assert (last.gone, t.flows, t.share) == (None, (), None)


def test_ma501_a_homes_sizes_are_on_one_scale_with_its_what_if() -> None:
    sheet = page(read()[1], "home")
    t = ruler(sheet)
    assert sheet.trail is not None
    assert sheet.trail.what_if is not None
    w = sheet.trail.what_if
    values = [s.say.fig.amount for s in w.stops if s.say.fig is not None]
    top = max(values)
    assert [s.size for s in t.stops] == [part(330000, top), part(415000, top)]
    assert t.stops[-1].line == (Decimal("223079.75") / 415000).quantize(PLACES)
    for x, value in zip(tried(sheet), values, strict=True):
        assert x is not None
        assert x.size == part(value, top)
        assert x.line == part(Decimal("223079.75"), value)
    rest = tried(sheet)[w.at]
    assert rest is not None
    assert (rest.size, rest.line) == (t.stops[-1].size, t.stops[-1].line)
    assert all(s.heights is not None for s in w.stops)  # what today's drawing reads stays as it was


def test_ma501_an_earlier_value_says_what_it_had_gained() -> None:
    a = read()[1]
    more = event("home", 3, EventType.VALUATION, date(2024, 3, 14), value=gbp("321000"))
    t = time_of(with_history(a, "home", (*a.history["home"], more)), "home")
    assert ids(t) == ["value:0", "value:1", "value:2"]
    between = stop(t, "value:1")
    assert plain(between.text) == "Valued at 321000 GBP, 9000 GBP less than was paid."
    assert pairs(between) == [("Price paid", "330000 GBP", "in"), ("Fell since it was bought", "9000 GBP", "down")]
    assert (between.line, between.quiet, between.lights) == (None, None, ("value:1",))


def test_ma501_a_value_from_before_it_was_bought_gained_nothing_on_the_price() -> None:
    a = read()[1]
    more = event("home", 3, EventType.VALUATION, date(2020, 3, 14), value=gbp("321000"))
    t = time_of(with_history(a, "home", (*a.history["home"], more)), "home")
    assert told(t, "value:0") == "Valued at 321000 GBP."
    assert stop(t, "value:0").pairs == ()


def test_ma501_a_home_with_more_put_in_is_set_against_all_of_it_in_its_newest_value_alone() -> None:
    a = read()[1]
    more = (
        event("home", 3, EventType.VALUATION, date(2024, 3, 14), value=gbp("371000")),
        event("home", 9, EventType.CONTRIBUTION, date(2024, 5, 1), amount=gbp("40000")),
    )
    t = time_of(with_history(a, "home", (*a.history["home"], *more)), "home")
    assert stop(t, "value:1").pairs == ()
    assert told(t, "value:1") == "Valued at 371000 GBP."
    assert pairs(t.stops[-1])[-1] == ("Gain on paper", "45000 GBP", "up")


def test_ma501_a_home_with_no_loan_has_no_line_and_no_word_of_one() -> None:
    a = changed(read()[1], "mortgage", attrs={"linked": None})
    a = a.model_copy(
        update={
            "figures": a.figures.model_copy(
                update={"holdings": tuple(x for x in a.figures.holdings if x.record.record_id != "mortgage")}
            )
        }
    )
    t = time_of(a, "home")
    assert t.shows == "plain"
    assert told(t, "value:0") == "Bought for 330000 GBP."
    assert told(t, "value:1") == "Valued at 415000 GBP, 85000 GBP more than was paid."
    assert pairs(t.stops[1]) == [("Price paid", "330000 GBP", "in"), ("Rose since it was bought", "85000 GBP", "up")]
    assert [s.line for s in t.stops] == [None, None]


def test_ma501_a_home_with_one_figure_has_one_stop_and_its_part_of_its_kind() -> None:
    sheet = page(read()[1], "property_2")
    t = ruler(sheet)
    (only,) = t.stops
    assert (only.id, only.name, only.at, only.size) == ("value:0", "On record", ONE, ONE)
    assert plain(only.text) == "On record at 3570000 INR."
    assert t.share is not None
    assert t.share.of == "everything in Property"


def test_ma501_a_loan_in_another_currency_is_said_and_draws_no_line() -> None:
    a = changed(changed(read()[1], "mortgage", attrs={"linked": None}), "hdfc", attrs={"linked": "property_2"})
    a = valued_at(changed(a, "property_2", ccy="GBP"), "property_2", gbp("32400"))
    t = time_of(a, "property_2")
    (only,) = t.stops
    assert (t.shows, only.line, only.quiet) == ("plain", None, None)
    assert plain(only.text) == "On record at 32400 GBP. 1484587 INR is owed on the mortgage."
    assert pairs(only) == [("Owed on it", "1484587 INR", "owed")]


def test_ma501_a_home_worth_less_than_its_loan_says_by_how_much() -> None:
    last = time_of(valued_at(read()[1], "home", gbp("200000")), "home").stops[-1]
    assert plain(last.text) == (
        "Valued at 200000 GBP. 223080 GBP is owed on the mortgage, 23080 GBP more than it is worth."
    )
    assert pairs(last) == [
        ("Owed above its value", "23080 GBP", "owed"),
        ("Owed on it", "223080 GBP", "owed"),
        ("Fell since it was bought", "130000 GBP", "down"),
    ]
    assert last.line == ONE


@pytest.mark.parametrize("value", ["415000", "200000"])
def test_ma501_what_a_home_leaves_over_its_loan_is_set_apart_with_a_sentence_in_its_place(value: str) -> None:
    last = time_of(valued_at(read()[1], "home", gbp(value)), "home").stops[-1]
    assert [x.key for x in last.pairs if x.apart] == ["own"]
    assert plain(last.quiet) == f"Valued at {value} GBP. 223080 GBP is owed on the mortgage."


def test_ma501_a_loan_that_is_paid_off_is_said_to_be() -> None:
    t = time_of(valued_at(read()[1], "mortgage", gbp("0")), "home")
    assert t.shows == "plain"
    assert told(t, "value:1") == (
        "Valued at 415000 GBP, 85000 GBP more than was paid. Nothing is left to pay on the mortgage."
    )
    assert t.stops[1].line is None


@pytest.mark.parametrize(
    ("owners", "member", "word"),
    [
        ("akash:100", "akash", "yours"),
        ("akash:100", "mashu", "owned"),
        ("akash:50 mashu:50", "akash", "owned"),
        ("akash:50 mashu:50", "mashu", "owned"),
        ("akash:99 mashu:1", "akash", "owned"),
        ("akash:50 mashu:50", "mani", "owned"),
    ],
)
def test_ma501_r1_f105_a_home_is_yours_only_to_one_who_owns_all_of_it(owners: str, member: str, word: str) -> None:
    """What a joint home leaves over its loan is every owner's together, so none of them is told it is theirs."""
    held = tuple(Owner(member=m, share_pct=Decimal(pc)) for m, _, pc in (o.partition(":") for o in owners.split()))
    last = time_of(changed(read(member)[1], "home", owners=held), "home", member).stops[-1]
    assert plain(last.text).endswith(f"and 191920 GBP is {word}.")
    assert last.pairs[0].label == word.capitalize()


def valued_on(a: AssetFigures, *days: str) -> AssetFigures:
    """The home with a value on each of these days too."""
    more = [
        event("home", 20 + i, EventType.VALUATION, date.fromisoformat(d), value=gbp("371000"))
        for i, d in enumerate(days)
    ]
    return with_history(a, "home", (*a.history["home"], *more))


def without_a_past(a: AssetFigures) -> AssetFigures:
    """The mortgage with terms that do not say when its payments began and today's balance alone, so nothing gives its
    past."""
    return with_history(changed(a, "mortgage", attrs={"first_payment": None}), "mortgage", a.history["mortgage"][-1:])


def owed_then(a: AssetFigures) -> dict[str, bool]:
    """Each earlier day of the home, and whether its sentence says that nobody knows what was owed."""
    return {s.day or "": NO_LOAN_THEN in plain(s.text) for s in time_of(a, "home").stops[:-1]}


def past_drawn(a: AssetFigures, record_id: str) -> LoanDraw:
    drawn = compose_debt_page(a, read()[0], record_id, "GBP").drawn
    assert drawn is not None
    assert isinstance(drawn.draw, LoanDraw)
    return drawn.draw


def test_ma501_r1_f102_nobody_is_said_not_to_know_what_was_owed_where_the_loans_terms_give_its_past() -> None:
    """The purchase's day and every value's after it: the loan's own page has each month since it began."""
    a = valued_on(read()[1], "2024-03-15")
    assert past_drawn(a, "mortgage").since == "first"
    assert owed_then(a) == {"2021-06-18": False, "2024-03-15": False}
    bare = without_a_past(a)
    assert past_drawn(bare, "mortgage").since == "today"
    assert owed_then(bare) == {"2021-06-18": True, "2024-03-15": True}


def test_ma501_r1_f102_nor_from_the_day_a_balance_of_the_loan_was_read() -> None:
    a = without_a_past(valued_on(read()[1], "2023-03-15", "2024-01-10", "2024-03-15"))
    balance = event("mortgage", 20, EventType.BALANCE_CHECKPOINT, date(2024, 1, 10), value=gbp("243000"))
    a = with_history(a, "mortgage", (*a.history["mortgage"], balance))
    assert "2024-01-10" in {r.day for r in past_drawn(a, "mortgage").reads}
    assert owed_then(a) == {"2021-06-18": True, "2023-03-15": True, "2024-01-10": False, "2024-03-15": False}


def test_ma501_a_home_that_was_sold_ends_on_its_last_value_with_no_loan() -> None:
    t = time_of(valued_at(read()[1], "home", gbp("415000"), RecordStatus.SOLD), "home")
    assert ids(t) == ["value:0", "value:1"]
    assert told(t, "value:0") == "Bought for 330000 GBP."
    assert told(t, "value:1") == "Valued at 415000 GBP, 85000 GBP more than was paid."


# ---------- a flat being built ----------


def test_ma501_the_keys_of_a_flat_are_a_stop_with_no_day_and_no_figure() -> None:
    t = v5(FLAT, expected_possession="2029-06")
    assert ids(t) == ["value:0", "keys"]
    now, keys = t.stops
    assert (now.name, t.here) == ("Estimated", 0)
    assert plain(now.text) == (
        "Estimated at 3413684 INR. 2312064 INR of it is owed on the loan, and 1101620 INR is owned."
    )
    assert (keys.mark, keys.name, keys.label, keys.short) == ("handover", "The keys", "June 2029", "Jun 2029")
    assert (keys.day, keys.done, keys.fig, keys.size, keys.line) == (None, False, None, None, None)
    assert plain(keys.text) == "The keys are expected in June 2029. What it will be worth then is not known."
    assert pairs(keys)[0] == ("Price with its charges", "9830000 INR", "in")
    assert pairs(keys)[1][0::2] == ("Loan still to be drawn", "owed")
    assert (now.at, keys.at, t.today) == (Decimal(0), ONE, Decimal(0))
    assert t.share is None


@pytest.mark.parametrize("expected", ["2029", "by early 2029", "2026-11", None])
def test_ma501_a_handover_with_no_month_to_come_has_no_place_on_the_ruler(expected: str | None) -> None:
    t = v5(FLAT, expected_possession=expected)
    assert ids(t) == ["value:0"]
    assert t.share is not None


def test_ma501_the_keys_expected_this_month_are_still_to_come() -> None:
    keys = stop(v5(FLAT, expected_possession="2026-12", at_completion=None), "keys")
    assert (keys.label, keys.done) == ("December 2026", False)
    assert [x.key for x in keys.pairs] == ["undrawn"]


# ---------- a deposit that compounds ----------


def test_ma501_a_deposit_has_the_day_it_opened_and_every_quarter() -> None:
    sheet = page(read()[1], "sbi_fd")
    t = ruler(sheet)
    assert sheet.picture is not None
    draw = sheet.picture.draw
    assert isinstance(draw, StepsDraw)
    assert ids(t) == ["opened", *(f"step:{i}" for i in range(11)), "end"]
    assert (t.shows, t.here) == ("coins", 2)  # the newest quarter that is in
    assert [amount(s) for s in t.stops[1:]] == [x.value.amount for x in draw.steps]
    opened, first, ends = t.stops[0], t.stops[1], t.stops[-1]
    assert plain(opened.text) == "500000 INR was put in for 3 years, at 7.1% a year."
    assert pairs(opened) == [("Put in", "500000 INR", "in"), ("Interest", "none yet", "grew")]
    assert plain(first.text) == "8875 INR of interest was added, which makes 508875 INR."
    assert pairs(first) == [("Put in", "500000 INR", "in"), ("Interest by then", "8875 INR", "grew")]
    assert plain(t.stops[3].text) == "9192 INR will be added, to make 527100 INR."
    assert (t.stops[2].name, t.stops[3].name) == ("Interest added", "Interest to come")
    assert (ends.mark, ends.name, ends.day, ends.done) == ("end", "It matures", "2029-03-10", False)
    assert ends.lights == ("land", "step:11", "year:2")
    assert (opened.gone, ends.gone) == (Decimal(0), ONE)
    assert t.today == along("2026-12-02", "2026-03-10", "2029-03-10")


def test_ma501_a_deposits_stops_and_its_tries_share_one_scale() -> None:
    sheet = page(read()[1], "sbi_fd")
    t = ruler(sheet)
    assert sheet.trail is not None
    assert sheet.trail.what_if is not None
    lands = [s.steps[-1].value.amount for s in sheet.trail.what_if.stops if s.steps]
    top = max(lands)
    assert [(s.size, s.line) for s in t.stops[::6]] == [
        (part(amount(s) or 0, top), part(500000, amount(s) or 1)) for s in t.stops[::6]
    ]
    assert tried(sheet) == [TriedTime(size=part(n, top), line=part(500000, n)) for n in lands]


def test_ma501_a_deposit_whose_quarters_end_before_its_day_has_that_day_too() -> None:
    a = changed(read()[1], "sbi_fd", attrs=open_ended("2026-03-10", "2027-01-25"))
    t = time_of(a, "sbi_fd")
    assert ids(t) == ["opened", "step:0", "step:1", "step:2", "end"]
    assert (stop(t, "step:2").day, stop(t, "end").day) == ("2026-12-10", "2027-01-25")
    assert amount(stop(t, "end")) == amount(stop(t, "step:2"))
    assert stop(t, "end").lights == ("land",)


def in_quarters() -> list[AssetSheet]:
    """Every deposit of household-v5 that is drawn in quarters."""
    sheets = [page(read()[1], i) for i in asset_ids()]
    return [x for x in sheets if x.picture is not None and isinstance(x.picture.draw, StepsDraw)]


def test_ma501_qa_a1_a_deposits_large_figure_never_contradicts_its_own_sentence() -> None:
    """Most are valued at what was put in until their last day. Each quarter of those gave the sum with its interest, so
    the figure stood at 481428 and dropped to 422000 on the day the newest interest was added."""
    stays = Counter[bool]()
    for sheet in in_quarters():
        t = ruler(sheet)
        opened, *later = t.stops
        assert t.stops[t.here].fig == sheet.value, sheet.id
        figures = [amount(s) or Decimal(0) for s in t.stops]
        assert figures == sorted(figures), sheet.id
        for s in later:
            comes_to = ", which makes " in plain(s.text) or ", to make " in plain(s.text)
            assert comes_to or s.fig == opened.fig, (sheet.id, s.id)
            assert [b.fig for b in s.text if b.fig is not None][-1] == s.fig, (sheet.id, s.id)
        stays[sheet.value == opened.fig] += 1
    assert stays == {True: 10, False: 1}


def test_ma501_qa_a1_interest_paid_at_maturity_is_said_beside_what_was_put_in() -> None:
    t = time_of(read()[1], "fixed_deposit_3")
    assert [amount(s) for s in t.stops] == [*[Decimal(422000)] * 8, Decimal(490576)]
    until = "It is paid at maturity, on top of 422000 INR."
    assert told(t, "step:0") == f"8018 INR of interest was added. {until}"
    assert told(t, "step:6") == f"8976 INR of interest was added, 59428 INR in all by then. {until}"
    assert pairs(stop(t, "step:6")) == [("Put in", "422000 INR", "in"), ("Interest by then", "59428 INR", "grew")]
    assert told(t, "end") == "9148 INR will be added, to make 490576 INR."
    assert told(time_of(read()[1], "fixed_deposit_16"), "step:1") == (
        "5662 INR will be added, 11231 INR in all by then. It is paid at maturity, on top of 330000 INR."
    )


def test_ma501_qa_a1_the_coins_of_one_still_rise_by_the_interest_that_is_in() -> None:
    sheet = page(read()[1], "fixed_deposit_3")
    t = ruler(sheet)
    assert sheet.picture is not None
    assert isinstance(sheet.picture.draw, StepsDraw)
    worth = [Decimal(422000), *(x.value.amount for x in sheet.picture.draw.steps)]
    assert [(s.size, s.line) for s in t.stops] == [(part(n, 490576), part(422000, n)) for n in worth]


def test_ma501_qa_a1_one_whose_quarters_end_before_its_day_comes_to_the_sum_on_that_day_alone() -> None:
    quarterly = open_ended("2026-03-10", "2027-01-25", compounding="quarterly")
    a = changed(read()[1], "fixed_deposit_3", attrs=quarterly)
    *quarters, ends = time_of(a, "fixed_deposit_3").stops
    assert {amount(s) for s in quarters} == {Decimal(422000)}
    assert plain(ends.text) == f"{amount(ends)} INR is what it comes to on its last day."
    assert (amount(ends) or 0) > 422000


def test_ma501_qa_a1_a_value_that_is_neither_is_not_said_to_stay_at_what_was_put_in() -> None:
    """Somebody gave it a value part way, so nothing says its interest waits for its last day."""
    t = time_of(valued_at(read()[1], "fixed_deposit_3", money(450000)), "fixed_deposit_3")
    assert told(t, "step:6") == "8976 INR of interest was added, which makes 481428 INR."
    assert amount(stop(t, "step:6")) == Decimal(481428)


@pytest.mark.parametrize("today", ["2026-04-01", "2026-06-09"])
def test_ma501_r2_f105_before_a_quarter_is_in_nothing_says_the_deposit_will_be_worth_the_sum(today: str) -> None:
    """With none in, the record does not say yet whether its interest goes into its value or waits for its last day, so
    each quarter says the interest to come, and its figure is what was put in."""
    sheet = page(on_day(valued_at(read()[1], "sbi_fd", money(500000)), today), "sbi_fd")
    t = ruler(sheet)
    assert t.stops[t.here].id == "opened"
    assert [amount(s) for s in t.stops] == [*[Decimal(500000)] * 12, Decimal(617538)]
    assert told(t, "step:0") == "8875 INR of interest is to come, on top of 500000 INR."
    assert told(t, "step:1") == "9033 INR of interest is to come, 17908 INR in all by then, on top of 500000 INR."
    assert pairs(stop(t, "step:1")) == [("Put in", "500000 INR", "in"), ("Interest by then", "17908 INR", "grew")]
    assert told(t, "end").endswith(" will be added, to make 617538 INR.")
    sizes = [s.size for s in t.stops if s.size is not None]
    assert sizes == sorted(set(sizes))
    assert sheet.picture is not None
    says = {x.key: plain(x.text) for x in sheet.picture.says}
    assert says["step:0"] == "10 Jun 2026: 8875 INR to come."
    assert says["step:1"] == "10 Sep 2026: 9033 INR to come, 17908 INR in all by then."
    assert says["step:11"].endswith(" to come makes it 617538 INR.")


def test_ma501_r2_f105_once_a_quarter_is_in_the_record_says_which_it_is() -> None:
    day = on_day(read()[1], "2026-07-01")
    waits = time_of(valued_at(day, "sbi_fd", money(500000)), "sbi_fd")
    assert told(waits, "step:1").endswith(" It is paid at maturity, on top of 500000 INR.")
    grows = time_of(valued_at(day, "sbi_fd", money(508875)), "sbi_fd")
    assert told(grows, "step:1") == "9033 INR will be added, to make 517908 INR."


def test_ma501_r2_f105_a_deposit_whose_interest_waits_is_not_said_to_be_made_more_by_a_quarter() -> None:
    sheet = page(read()[1], "fixed_deposit_3")
    assert sheet.picture is not None
    says = {x.key: plain(x.text) for x in sheet.picture.says}
    assert says["step:6"] == "10 Sep 2026: 8976 INR added, 59428 INR in all by then."
    assert says["step:7"] == "10 Dec 2026: 9148 INR to come makes it 490576 INR."
    quarterly = open_ended("2026-03-10", "2027-01-25", compounding="quarterly")
    early = page(changed(read()[1], "fixed_deposit_3", attrs=quarterly), "fixed_deposit_3")  # its quarters end before
    assert early.picture is not None
    assert not [x.key for x in early.picture.says if x.key.startswith("step:") and "makes it" in plain(x.text)]


@pytest.mark.parametrize(("today", "here"), [("2026-03-10", "opened"), ("2026-06-10", "step:0"), ("2029-03-10", "end")])
def test_ma501_a_deposit_from_its_first_day_to_its_last(today: str, here: str) -> None:
    t = time_of(on_day(read()[1], today), "sbi_fd")
    assert t.stops[t.here].id == here
    assert stop(t, "end").name == ("It matured" if here == "end" else "It matures")


# ---------- a deposit or a certificate that is not drawn in quarters ----------


def test_ma501_another_deposit_has_the_day_it_opened_today_and_its_last() -> None:
    t = v5("fixed_deposit_2")
    assert (t.shows, ids(t), t.here) == ("term", ["opened", "now", "end"], 1)
    opened, now, ends = t.stops
    assert (amount(opened), opened.line, opened.gone) == (Decimal(355000), ONE, Decimal(0))
    assert (now.day, now.short, now.name) == ("2026-12-02", "Now", "Today")
    assert now.gone == along("2026-12-02", "2022-05-25", "2027-05-25")
    assert plain(ends.text) == "It pays 510955 INR."
    assert pairs(ends) == [("Put in", "355000 INR", "in"), ("Interest in all", "155955 INR", "grew")]
    assert ends.line == part(355000, 510955)


def test_ma501_a_deposit_that_does_not_say_what_it_pays_has_no_figure_at_its_end() -> None:
    ends = stop(v5("fixed_deposit_2", at_maturity=None), "end")
    assert (ends.fig, ends.size, ends.line, ends.pairs) == (None, None, None, ())
    assert plain(ends.text) == "It matures. What it pays then is not on record."


def test_ma501_a_deposit_that_does_not_say_when_it_opened_has_no_such_day_and_no_part_gone() -> None:
    t = v5("fixed_deposit_2", opened=None)
    assert ids(t) == ["now", "end"]
    assert [s.gone for s in t.stops] == [None, None]
    opened = v5("fixed_deposit_2", principal=None).stops[0]
    assert (opened.name, opened.fig, plain(opened.text)) == (
        "Opened",
        None,
        "It was opened. What was put in then is not on record.",
    )


def test_ma501_a_deposit_that_is_yet_to_open_stands_after_today() -> None:
    t = time_of(changed(read()[1], "fixed_deposit_2", attrs=terms("2027-01-15", "2029-01-15")), "fixed_deposit_2")
    assert ids(t) == ["now", "opened", "end"]
    assert (stop(t, "opened").done, told(t, "opened"), t.here) == (False, "355000 INR goes in.", 0)
    assert stop(t, "now").gone == 0


# ---------- an MIS ----------


def test_ma501_an_mis_has_a_stop_a_payout_and_its_principal_stays() -> None:
    sheet = page(read()[1], "mis_1")
    t = ruler(sheet)
    assert sheet.picture is not None
    draw = sheet.picture.draw
    assert isinstance(draw, PayoutsDraw)
    assert ids(t) == ["opened", *(f"day:{i}" for i in range(59)), "end"]
    assert [s.day for s in t.stops[1:]] == [x.day for x in draw.leaves]
    assert (t.shows, t.stops[t.here].id) == ("coins", "day:19")
    assert {(amount(s), s.size, s.line) for s in t.stops} == {(Decimal(825000), ONE, ONE)}
    assert told(t, "opened") == "825000 INR was put in, to pay 5018.75 INR a month until 2 Apr 2030."
    assert told(t, "day:19") == "5018.75 INR was paid out, number 20 of 60."
    assert told(t, "day:20") == "5018.75 INR will be paid out, number 21 of 60."
    # The same figure the calendar says is paid out.
    assert stop(t, "day:19").pairs[0].fig == sheet.picture.sums[0].fig
    assert pairs(stop(t, "day:19")) == [("Paid out by then", "100375 INR", "grew"), ("Still in it", "825000 INR", "in")]
    assert told(t, "end") == "The last 5018.75 INR is paid, and the 825000 INR comes back."
    assert pairs(stop(t, "end")) == [("Paid out by then", "301125 INR", "grew"), ("Comes back", "825000 INR", "in")]
    assert [stop(t, i).lights for i in ("day:19", "day:20", "day:21")] == [
        ("paid", "year:1"),
        ("next", "year:1"),
        ("come", "year:1"),
    ]


def test_ma501_an_mis_that_ends_between_payouts_has_its_last_day_too() -> None:
    t = time_of(changed(read()[1], "mis_1", attrs=terms("2026-10-20", "2027-01-25")), "mis_1")
    assert ids(t) == ["opened", "day:0", "day:1", "day:2", "end"]
    assert told(t, "end") == "The 825000 INR comes back."
    assert pairs(stop(t, "end"))[0] == ("Paid out by then", "15056.25 INR", "grew")


def test_ma501_an_mis_that_does_not_say_what_was_put_in_has_no_figure_for_that_day() -> None:
    t = v5("mis_1", principal=None)
    opened = t.stops[0]
    assert (opened.name, opened.fig, opened.size) == ("Opened", None, None)
    assert plain(opened.text) == "It was opened, to pay 5018.75 INR a month until 2 Apr 2030."
    assert {s.line for s in t.stops} == {None}


# ---------- a policy, a PPF, and one whose day has come ----------


def test_ma501_a_policy_has_today_each_premium_and_its_last_day() -> None:
    t = time_of(policy(), "endowment_1")
    assert ids(t) == ["now", *(f"day:{i}" for i in range(7)), "end"]
    assert (t.shows, t.here) == ("term", 0)
    first, last = stop(t, "day:0"), stop(t, "day:6")
    assert (first.mark, first.day, first.fig, first.size) == ("premium", "2027-04-29", None, None)
    assert plain(first.text) == "24000 INR to pay, the first of 7. What it is worth then is not known."
    assert pairs(first) == [("To pay", "24000 INR", "in"), ("Left to pay after it", "144000 INR", None)]
    assert pairs(last) == [("To pay", "24000 INR", "in"), ("Left to pay after it", "nothing", None)]
    assert pairs(t.stops[0]) == [("Life cover", "650000 INR", None)]
    assert told(t, "end") == "It pays 1165000 INR, and the cover ends."
    assert pairs(stop(t, "end")) == [("More than its value today", "564000 INR", "up")]
    assert {s.line for s in t.stops} == {None}  # what was paid in so far is not on record


def test_ma501_a_policy_that_does_not_say_when_a_premium_is_due_has_no_stop_for_one() -> None:
    assert ids(v5("lic")) == ["now", "end"]
    assert stop(v5("lic"), "end").fig is None


def test_ma501_a_ppf_has_each_day_interest_goes_in_and_no_amount_for_it() -> None:
    t = v5("ppf")
    assert ids(t) == ["now", "day:0", "day:1", "day:2", "day:3", "end"]
    credit, ends = stop(t, "day:0"), stop(t, "end")
    assert (credit.mark, credit.day, credit.fig) == ("credit", "2027-03-31", None)
    assert plain(credit.text) == ("Interest goes in, the first of 5. The rate can change, so the amount is not known.")
    assert pairs(credit) == [("Interest", "not known yet", "grew")]
    assert (ends.name, ends.fig) == ("It opens", None)
    assert plain(ends.text).startswith("The last interest goes in, and it opens.")
    assert stop(t, "now").line is None
    assert told(v5("ppf", credited=None), "end").startswith("It opens. The rate can change")
    assert stop(v5("ppf", principal=money(400000)), "now").line == part(400000, 680000)


def test_ma501_one_that_matured_has_that_day_alone() -> None:
    sheet = page(read()[1], "kvp_1")
    t = ruler(sheet)
    assert sheet.picture is not None
    assert isinstance(sheet.picture.draw, TermDraw)
    (only,) = t.stops
    assert (only.id, only.name, only.day, only.done, only.fig) == ("end", "It matured", "2025-05-19", True, sheet.value)
    assert plain(only.text) == "It matured at 822000 INR. Nobody has said where the money went."
    assert (only.at, t.today, t.share) == (Decimal(0), ONE, None)
    assert only.line == Decimal("0.5")


def test_ma501_one_that_matured_has_the_day_it_opened_when_that_is_on_record() -> None:
    t = v5("kvp_1", opened="2014-11-19")
    assert ids(t) == ["opened", "end"]
    assert [amount(s) for s in t.stops] == [Decimal(411000), Decimal(822000)]
    assert (t.here, t.stops[1].gone) == (1, ONE)


def test_ma501_one_whose_day_passed_with_nobody_saying_so_does_not_say_what_it_paid() -> None:
    """What is on record is what it was worth before, which is still counted, and what it was to pay."""
    a = on_day(read()[1], "2027-06-01")
    ends = stop(time_of(a, "fixed_deposit_2"), "end")
    assert (ends.name, ends.done, amount(ends)) == ("It matured", True, Decimal(355000))
    assert plain(ends.text) == (
        "Its day has passed, and 355000 INR is still in the totals. Nobody has said where the money went."
    )
    assert pairs(ends) == [("Put in", "355000 INR", "in"), ("It was to pay", "510955 INR", None)]
    policy_ends = stop(time_of(on_day(read()[1], "2035-01-01"), "lic"), "end")
    assert "matured at" not in plain(policy_ends.text)
    assert policy_ends.pairs == ()


def test_ma501_a_premium_and_the_last_day_are_still_to_come_on_the_day_itself() -> None:
    a = on_day(read()[1], "2027-05-25")
    assert [(s.id, s.done) for s in time_of(a, "fixed_deposit_2").stops] == [
        ("opened", True),
        ("now", True),
        ("end", False),
    ]
    goes_in = stop(time_of(on_day(read()[1], "2027-03-31"), "ppf"), "day:0")
    assert (goes_in.day, goes_in.done, goes_in.at) == ("2027-03-31", False, 0)


CLOSED_ON = "2026-12-02"  # before the last day of each of these


def closing(a: AssetFigures, record_id: str, status: str = "closed", day: str = CLOSED_ON) -> AssetFigures:
    """The record closed, or sold, on a day: its closure is its newest event."""
    last = event(record_id, 90, EventType.CLOSURE, date.fromisoformat(day), status=status)
    return with_history(over(a, record_id, RecordStatus(status)), record_id, (*a.history[record_id], last))


@pytest.mark.parametrize("status", ["closed", "sold"])
@pytest.mark.parametrize("record_id", ["fixed_deposit_4", "sbi_fd", "mis_1", "lic", "ppf", "endowment_1"])
def test_ma501_r1_f103_one_closed_before_its_day_is_never_said_to_have_matured(record_id: str, status: str) -> None:
    """Read while its day is to come, and again after it (lesson 72): the same words, and no stop on a day that never
    came for it."""
    a = closing(read()[1], record_id, status)
    (held,) = [h for h in (*a.figures.holdings, *a.others) if h.record.record_id == record_id]
    before, after = page(a, record_id), page(on_day(a, "2040-01-01"), record_id)
    for sheet in (before, after):
        assert sheet.picture is not None
        said_of = [plain(x) for x in (sheet.picture.rest, *(s.text for s in sheet.picture.says))]
        said_of += [f"{f.label} {f.text} {plain(f.sub)}" for f in sheet.picture.facts]
        said_of += [plain(s.text) + s.name for s in ruler(sheet).stops]
        assert not [x for x in said_of if "matured" in x.lower()]
        assert held.state.attrs["maturity_date"] not in {s.day for s in ruler(sheet).stops}
        newest = ruler(sheet).stops[-1]
        assert plain(newest.text).endswith(f" It was {status} before the day it was to mature.")
        assert amount(newest) == js_round(held.state.value.amount)
    assert [(s.id, s.text) for s in ruler(before).stops] == [(s.id, s.text) for s in ruler(after).stops]


def test_ma501_r1_f103_one_closed_once_its_day_had_come_did_mature() -> None:
    a = on_day(closing(read()[1], "fixed_deposit_4", day="2027-06-02"), "2027-09-01")
    assert told(time_of(a, "fixed_deposit_4"), "end") == "It matured at 371000 INR."
    on_its_day = on_day(closing(read()[1], "fixed_deposit_4", day="2027-05-25"), "2027-09-01")
    assert ids(time_of(on_its_day, "fixed_deposit_4"))[-1] == "end"


def test_ma501_r1_f103_a_closed_mis_has_the_payouts_it_made_and_no_more() -> None:
    """Twenty of its sixty had been paid on the day it was closed, and so many there are on any later day."""
    for day in (CLOSED_ON, "2031-09-01"):
        sheet = page(on_day(closing(read()[1], "mis_1"), day), "mis_1")
        assert pairs(ruler(sheet).stops[-1])[1] == ("Taken out", "100375 INR", None)
        assert sheet.trail is not None
        assert sheet.trail.steps is not None
        assert [len(s.rows) for s in sheet.trail.steps if s.way == "out"] == [20]
        (payouts,) = [x for x in sheet.sections if isinstance(x, PayoutsSection)]
        assert (payouts.done, payouts.to_come, payouts.ahead.amount) == (20, "0 to come", 0)
        assert [(x.text, x.note) for x in payouts.stats if x.id == "next"] == [("None", "it was closed first")]
        assert not [x for x in sheet.sections if isinstance(x, MaturitySection)]


def test_ma501_r1_f103_no_interest_is_added_to_a_deposit_after_the_day_it_was_closed() -> None:
    sheet = page(on_day(closing(read()[1], "sbi_fd"), "2031-09-01"), "sbi_fd")
    (events,) = [x for x in sheet.sections if isinstance(x, EventsSection)]
    assert [r.id for r in events.rows] == ["2026-09-10", "2026-06-10", "opened"]
    assert events.foot is None


def once_read(a: AssetFigures, record_id: str) -> AssetFigures:
    """The record with one reading, on the day it went on record, as one has that nobody sent a past for."""
    (held,) = [h for h in (*a.figures.holdings, *a.others) if h.record.record_id == record_id]
    assert held.state.value is not None
    return with_history(
        a, record_id, (event(record_id, 1, EventType.OPENING, date.fromisoformat(CLOSED_ON), value=held.state.value),)
    )


DEPOSITS = ["fixed_deposit_4", "fixed_deposit_2", "sbi_fd", "mis_1"]


@pytest.mark.parametrize(
    ("record_id", "how"),
    [
        *((i, how) for i in DEPOSITS for how in ("closed", "sold")),
        *((i, "no last day") for i in DEPOSITS if i != "mis_1"),  # with none, what it paid out is not known
    ],
)
def test_ma501_r2_f101_what_opened_a_deposit_is_said_on_the_day_it_went_in(record_id: str, how: str) -> None:
    """Its principal went in that day, as its trail says, so the day has its figure."""
    a = once_read(read()[1], record_id)
    a = changed(a, record_id, attrs={"maturity_date": None}) if how == "no last day" else closing(a, record_id, how)
    sheet = page(a, record_id)
    opened, now = ruler(sheet).stops
    (_, put, _) = pairs(now)[0]
    assert (opened.id, opened.mark, opened.name, now.id) == ("opened", "opened", "Put in", "now")
    assert plain(opened.text) == f"{put} was put in."
    assert f"{amount(opened)} {opened.fig.currency if opened.fig else None}" == put
    assert opened.size is not None


def test_ma501_r2_f101_the_ruler_and_the_trail_say_the_same_of_the_day_it_opened() -> None:
    """The trail's "on" and the figure on the day stand together, and its "since" with a day that has none."""
    seen = Counter[bool]()
    some: dict[str, object] = {"opened": "2016-03-14", "maturity_date": None}
    records: tuple[tuple[str, dict[str, object]], ...] = (
        *((i, {"maturity_date": None}) for i in DEPOSITS if i != "mis_1"),
        ("lic", {**some, "principal": money(54000)}),
        ("ppf", {**some, "principal": money(54000)}),
        ("endowment_1", {**some, "principal": money(54000)}),
        (SHARE, {"opened": "2016-03-14"}),
    )
    for record_id, attrs in records:
        sheet = page(changed(once_read(read()[1], record_id), record_id, attrs=attrs), record_id)
        opened = stop(ruler(sheet), "opened")
        assert sheet.trail is not None
        assert sheet.trail.steps is not None
        at_once = plain(sheet.trail.steps[0].note).startswith("on ")
        assert (opened.fig is not None) == at_once, record_id
        assert (plain(opened.text) == NOT_PUT_IN_THEN) != at_once, record_id
        seen[at_once] += 1
    assert seen == {True: 3, False: 4}


def test_l1_one_rule_says_when_what_opened_a_deposit_went_in(monkeypatch: pytest.MonkeyPatch) -> None:
    """The trail and the ruler read it from `tags.py`: a kind it says takes money for years is so in both."""
    a = changed(once_read(read()[1], "sbi_fd"), "sbi_fd", attrs={"maturity_date": None})

    def said_of() -> tuple[str, bool]:
        sheet = page(a, "sbi_fd")
        assert sheet.trail is not None
        assert sheet.trail.steps is not None
        return plain(sheet.trail.steps[0].note).split()[0], stop(ruler(sheet), "opened").fig is not None

    assert said_of() == ("on", True)
    monkeypatch.setattr(tags, "HELD_KINDS", tags.HELD_KINDS | {"fixed_deposit"})
    assert said_of() == ("since", False)


@pytest.mark.parametrize("day", [CLOSED_ON, "2040-01-01"])
@pytest.mark.parametrize("status", ["closed", "sold"])
@pytest.mark.parametrize("record_id", ["fixed_deposit_4", "sbi_fd", "mis_1", "lic", "ppf", "endowment_1"])
def test_ma501_r2_f102_one_closed_before_its_day_is_not_said_to_mature_or_to_pay(
    record_id: str, status: str, day: str
) -> None:
    """Nothing beside the picture is of a day it never came to, as though it will or did."""
    sheet = page(on_day(closing(read()[1], record_id, status), day), record_id)
    assert sheet.picture is not None
    facts = {f.id: (f.label, f.text, plain(f.sub)) for f in sheet.picture.facts}
    assert not {"At maturity", "Interest by then", "Matures", "Next payout"} & {label for label, _, _ in facts.values()}
    (held,) = [h for h in (*read()[1].figures.holdings, *read()[1].others) if h.record.record_id == record_id]
    last = str(held.state.attrs["maturity_date"])
    for label, text, sub in facts.values():
        assert "next" not in sub, label
        assert "paid at maturity" not in sub, label
        assert last[:4] not in f"{text} {sub}" or label == "It was to mature", label
    if "matures" in facts:
        assert facts["matures"][2] == f"it was {status} first"


def test_ma501_r2_f102_what_a_closed_deposit_was_to_do_is_said_as_that() -> None:
    sheet = page(closing(read()[1], "sbi_fd"), "sbi_fd")
    assert sheet.picture is not None
    facts = {f.id: f for f in sheet.picture.facts}
    assert "interest" not in facts
    at, matures, term = facts["at"], facts["matures"], facts["term"]
    assert (at.label, at.fig and at.fig.amount, plain(at.sub)) == ("It was to pay", Decimal(617538), "at maturity")
    assert (matures.label, matures.text) == ("It was to mature", "Sat 10 Mar 2029")
    assert (term.label, term.text, term.sub) == ("Term", "3 years", ())


def test_ma501_r2_f102_a_closed_policy_has_no_premium_or_cover_to_come() -> None:
    sheet = page(closing(read()[1], "lic"), "lic")
    assert sheet.picture is not None
    facts = {f.id: f for f in sheet.picture.facts}
    assert (facts["premium"].label, facts["premium"].sub) == ("Premium", ())
    assert plain(facts["assured"].sub) == "the life cover it had"


@pytest.mark.parametrize("status", ["closed", "sold"])
def test_ma501_r2_f103_a_deposit_with_a_withdrawal_still_says_it_was_closed_before_its_day(status: str) -> None:
    a = once_read(read()[1], "fixed_deposit_4")
    took = event("fixed_deposit_4", 2, EventType.WITHDRAWAL, date(2026, 12, 2), amount=money(1000))
    a = closing(with_history(a, "fixed_deposit_4", (*a.history["fixed_deposit_4"], took)), "fixed_deposit_4", status)
    for day in (CLOSED_ON, "2040-01-01"):
        t = time_of(on_day(a, day), "fixed_deposit_4")
        assert [s.name for s in t.stops] == ["Taken out", "Valued"]
        assert told(t, "now").endswith(f" It was {status} before the day it was to mature.")


def test_ma501_r2_f106_an_mis_closed_on_its_own_day_came_back_on_it() -> None:
    def maturity(closed: str, today: str) -> tuple[str | None, str]:
        sheet = page(on_day(closing(read()[1], "mis_1", day=closed), today), "mis_1")
        (found,) = [x for x in sheet.sections if isinstance(x, MaturitySection)]
        return found.aside, found.head

    assert maturity("2030-04-02", "2030-04-02")[0] == "today"
    for closed in ("2030-04-02", "2030-04-03"):
        aside, head = maturity(closed, "2031-04-02")
        assert aside == "matured", closed
        assert " came back on Tue 2 Apr 2030" in head, closed


def test_ma501_nothing_is_asked_about_one_that_was_closed() -> None:
    t = time_of(over(read()[1], "kvp_1", RecordStatus.CLOSED), "kvp_1")
    assert "Nobody has said" not in told(t, "end")


# ---------- shares and units ----------


def test_ma501_shares_with_one_total_and_no_day_have_their_price_alone() -> None:
    sheet = page(read()[1], SHARE)
    t = ruler(sheet)
    (now,) = t.stops
    assert (t.shows, now.id, now.mark, now.name, now.day) == ("gain", "now", "price", "Priced", "2026-12-01")
    assert pairs(now) == [("Put in", "187602 INR", "in"), ("Gain", "310040 INR", "up")]
    assert now.line == part(Decimal("187601.58"), 497642)
    assert t.share is not None
    assert sheet.trail is not None
    assert sheet.trail.what_if is not None
    worth = [o.fig.amount for s in sheet.trail.what_if.stops for o in s.outs if o.key == "value" and o.fig is not None]
    assert [x.size for x in tried(sheet) if x is not None] == [part(n, max(worth)) for n in worth]


def test_ma501_one_purchase_was_worth_what_was_paid_on_its_day() -> None:
    t = time_of(flows(read()[1], ("2024-03-04", "40000"), record_id=SHARE), SHARE)
    bought, now = t.stops
    assert (bought.id, bought.mark, bought.name, bought.day) == ("day:0", "bought", "Bought", "2024-03-04")
    assert (amount(bought), bought.line, plain(bought.text)) == (Decimal(40000), ONE, "Bought for 40000 INR.")
    assert (now.id, amount(now), t.here, t.share) == ("now", Decimal(497642), 1, None)


@pytest.mark.parametrize(
    ("record_id", "attrs", "put"),
    [
        (SHARE, {"opened": "2019-02-11"}, "187602 INR"),
        ("share_1", {"opened": "2016-03-14"}, "31772 GBP"),
        ("cash_1", {"opened": "2016-03-14", "invested": gbp("400")}, "400 GBP"),
    ],
)
def test_ma501_r1_f104_a_total_with_no_payment_on_record_is_not_what_was_paid_the_day_it_opened(
    record_id: str, attrs: dict[str, object], put: str
) -> None:
    """It may have gone in over years, so the day it opened has no figure, no size and no payment; the total is beside
    the newest, and the line of it is there alone."""
    t = v5(record_id, **attrs)
    opened, now = t.stops
    assert (opened.id, opened.mark, opened.name, opened.day) == ("opened", "opened", "Opened", attrs["opened"])
    assert plain(opened.text) == NOT_PUT_IN_THEN
    assert (opened.fig, opened.size, opened.line, opened.pairs) == (None, None, None, ())
    assert (pairs(now)[0], t.flows, t.share, t.stops[t.here]) == (("Put in", put, "in"), (), None, now)
    assert now.line is not None
    (alone,) = v5(record_id, **{**attrs, "opened": None}).stops
    assert (alone.fig, alone.line, alone.text, alone.pairs) == (now.fig, now.line, now.text, now.pairs)


@pytest.mark.parametrize(
    ("record_id", "attrs", "when"),
    [
        (SHARE, {"opened": "2019-02-11"}, "since Mon 11 Feb 2019"),
        ("lic", {"opened": "2011-03-28", "principal": money(54000)}, "since Mon 28 Mar 2011"),
        ("sbi_fd", {}, "on Tue 10 Mar 2026"),
        ("mis_1", {}, "on Wed 2 Apr 2025"),
    ],
)
def test_ma501_r1_f104_the_trail_says_since_of_a_total_and_on_only_of_what_opened_a_deposit(
    record_id: str, attrs: dict[str, object], when: str
) -> None:
    sheet = page(changed(read()[1], record_id, attrs=attrs), record_id)
    assert sheet.trail is not None
    assert sheet.trail.steps is not None
    first = sheet.trail.steps[0]
    assert (first.way, plain(first.note), [x.note for x in first.rows]) == ("in", when, [when])


def test_ma501_r1_f104_a_closed_policy_opens_as_an_open_one_does() -> None:
    """A policy takes money for years: its principal is not what went in on its first day, open or closed."""
    a = changed(read()[1], "lic", attrs={"opened": "2011-03-28", "principal": money(54000)})
    for held in (a, closing(a, "lic")):
        opened = time_of(held, "lic").stops[0]
        assert (opened.id, opened.day, opened.fig, plain(opened.text)) == (
            "opened",
            "2011-03-28",
            None,
            NOT_PUT_IN_THEN,
        )


def test_ma501_r1_f104_nor_is_the_total_a_payment_between_two_values() -> None:
    a = changed(read()[1], "savings_account_1", attrs={"opened": "2026-05-04", "principal": money(15000)})
    more = event("savings_account_1", 9, EventType.BALANCE_CHECKPOINT, date(2026, 6, 1), value=money(21000))
    t = time_of(with_history(a, "savings_account_1", (*a.history["savings_account_1"], more)), "savings_account_1")
    assert (ids(t), t.flows) == (["value:0", "value:1"], ())


def with_fee(*paid: tuple[str, str], fee: tuple[str, str], record_id: str = SHARE) -> AssetFigures:
    """The holding with these payments, and one withdrawal whose note says it was a fee."""
    a = flows(read()[1], *paid, record_id=record_id)
    day, n = fee
    took = event(record_id, 30, EventType.WITHDRAWAL, date.fromisoformat(day), amount=money(n), note="Fee for the year")
    return with_history(a, record_id, (*a.history[record_id], took))


def test_ma501_r1_f106_a_fee_is_called_a_fee_on_the_ruler_as_it_is_in_the_trail() -> None:
    sheet = page(with_fee(("2024-03-04", "40000"), fee=("2025-03-04", "90")), SHARE)
    t = ruler(sheet)
    fee = stop(t, "day:1")
    assert (fee.mark, fee.name, fee.day, fee.fig) == ("payment", "Fee", "2025-03-04", None)
    assert plain(fee.text) == f"90 INR was taken as a fee. {NO_WORTH_THEN}"
    assert pairs(fee) == [("Fee", "90 INR", None)]
    assert pairs(stop(t, "now"))[:2] == [("Put in", "40000 INR", "in"), ("Fees", "90 INR", None)]
    assert sheet.trail is not None
    assert sheet.trail.steps is not None
    assert [(s.way, s.label) for s in sheet.trail.steps if s.way in {"out", "fee"}] == [("fee", "Fees")]


def test_ma501_r1_f106_a_fee_and_a_sale_on_one_day_are_two_stops_and_are_named_together_at_the_end() -> None:
    t = time_of(with_fee(("2024-03-04", "40000"), ("2025-03-04", "-5000"), fee=("2025-03-04", "90")), SHARE)
    assert [(s.day, s.name) for s in t.stops[1:-1]] == [("2025-03-04", "Fee"), ("2025-03-04", "Taken out")]
    assert pairs(stop(t, "now"))[1] == ("Taken out, with fees", "5090 INR", None)


def test_ma501_r1_f106_a_funds_fee_is_a_mark_of_its_own() -> None:
    t = time_of(
        with_fee(("2025-05-10", "250000"), ("2025-08-10", "250000"), fee=("2025-09-01", "90"), record_id=FUND), FUND
    )
    assert [(f.day, f.way) for f in t.flows] == [("2025-09-01", "fee")]


def test_ma501_shares_bought_more_than_once_have_no_figure_on_those_days() -> None:
    paid = (("2024-03-04", "40000"), ("2025-03-04", "10000"), ("2025-03-04", "5000"), ("2025-09-04", "20000"))
    t = time_of(flows(read()[1], *paid, record_id=SHARE), SHARE)
    assert ids(t) == ["day:0", "day:1", "day:2", "now"]
    assert [amount(s) for s in t.stops[:-1]] == [None, None, None]
    assert told(t, "day:1") == f"15000 INR was paid in. {NO_WORTH_THEN}"
    assert pairs(stop(t, "day:0")) == [("Paid in", "40000 INR", "in")]
    assert stop(t, "now").line == part(75000, 497642)


def test_ma501_no_line_is_drawn_once_some_were_sold() -> None:
    t = time_of(flows(read()[1], ("2024-03-04", "40000"), ("2025-03-04", "-10000"), record_id=SHARE), SHARE)
    assert (t.shows, {s.line for s in t.stops}) == ("plain", {None})
    assert (stop(t, "day:1").name, pairs(stop(t, "day:1"))) == ("Taken out", [("Taken out", "10000 INR", None)])
    assert [x.label for x in stop(t, "now").pairs] == ["Put in", "Taken out", "Gain"]


def test_ma501_a_payment_that_is_only_some_of_what_went_in_is_not_the_purchase() -> None:
    a = flows(read()[1], ("2024-03-04", "40000"), record_id=SHARE)
    t = time_of(changed(a, SHARE, attrs={"invested": money(90000)}), SHARE)
    assert stop(t, "day:0").fig is None
    assert stop(t, "now").line == part(90000, 497642)


def test_ma501_shares_that_do_not_say_what_went_in_draw_no_line() -> None:
    t = v5("nasdaq")
    assert (t.shows, ids(t), t.stops[0].line, t.stops[0].pairs) == ("plain", ["now"], None, ())


def test_ma501_a_fund_has_a_stop_a_month_worked_out_but_for_the_last() -> None:
    sheet = page(read()[1], FUND)
    t = ruler(sheet)
    assert ids(t) == [f"month:{i}" for i in range(46)]
    assert (t.shows, t.here) == ("gain", 45)
    assert [s.about for s in t.stops] == [*([True] * 45), False]
    assert told(t, "month:1") == "20000 INR was in, worth about 20087 INR."
    assert pairs(stop(t, "month:1")) == [("Put in", "20000 INR", "in"), ("Gain", "87 INR", "up")]
    last = t.stops[-1]
    assert (last.mark, last.name, last.day, amount(last)) == ("price", "Valued", "2026-10-23", sheet.value.amount)
    assert plain(last.text).startswith("460000 INR is in, worth 561995 INR.")
    # The last payment came between two of the days, so it is a mark and no stop.
    assert [(f.day, f.way) for f in t.flows] == [("2026-10-10", "in")]


def test_ma501_a_month_with_nothing_paid_in_is_not_a_payment() -> None:
    t = time_of(flows(read()[1], ("2025-05-10", "250000"), ("2025-08-10", "250000")), FUND)
    assert [s.mark for s in t.stops] == ["payment", "value", "value", "payment", *(["value"] * 13), "price"]
    assert stop(t, "month:1").name == "Worked out"


def test_ma501_a_fund_whose_growth_cannot_be_worked_out_has_its_payments_and_its_price() -> None:
    t = time_of(flows(read()[1], ("2026-05-10", "10000"), ("2026-08-10", "10000")), FUND)
    assert ids(t) == ["day:0", "day:1", "now"]
    assert stop(t, "day:0").fig is None


# ---------- an investment account ----------


def test_ma501_an_account_has_a_stop_a_balance_over_the_money_in() -> None:
    sheet = boarded(Accounts(accounts.only("isa")), "isa")
    t = ruler(sheet)
    assert (t.shows, len(t.stops), t.here) == ("gain", 16, 15)
    first, last = t.stops[0], t.stops[-1]
    assert (first.id, first.mark, first.name) == ("value:0", "balance", "Balance")
    assert plain(first.text) == "5000 GBP was in, so it had lost 40 GBP."
    assert pairs(first) == [("Money in, net", "5000 GBP", "in"), ("Loss", "40 GBP", "down")]
    assert first.line == ONE  # no more of it can be under the line than there is
    assert plain(last.text).startswith("22500 GBP is in, so it has gained 4560 GBP.")
    assert last.line == part(22500, 27060)
    assert first.at > 0  # the ruler starts at the first payment
    assert (t.flows[0].day, t.flows[0].at, t.flows[0].way) == ("2023-07-03", Decimal(0), "in")
    assert [f.way for f in t.flows].count("out") == 1
    assert sheet.trail is not None
    assert sheet.trail.what_if is not None
    rest = tried(sheet)[sheet.trail.what_if.at]
    assert rest is not None
    assert (rest.size, rest.line) == (last.size, last.line)


def test_ma501_a_balance_from_before_any_payment_says_that_none_is_on_record_by_then() -> None:
    held = one(accounts.account("2025-01-05:900 2025-07-05:2100 2026-01-05:2300", "2025-03-01:1000"))
    t = ruler(boarded(held, "x"))
    first = t.stops[0]
    assert (first.line, first.pairs) == (None, ())
    assert plain(first.text) == "900 GBP was there. No payment is on record by then."
    assert t.stops[1].line is not None


def test_ma501_balances_with_no_payment_at_all_have_no_line() -> None:
    t = ruler(boarded(one(accounts.account("2025-01-05:900 2025-07-05:1100")), "x"))
    assert (t.shows, {s.line for s in t.stops}) == ("plain", {None})
    assert told(t, "value:1") == "1100 GBP was there. What went in is not on record."


def test_ma501_one_balance_is_one_stop_with_its_payments_and_its_part_of_its_kind() -> None:
    t = ruler(boarded(one(accounts.account("2026-07-05:1100", "2026-01-05:600 2026-03-05:400")), "x"))
    (only,) = t.stops
    assert (only.id, plain(only.text)) == ("now", "1100 GBP is the one balance on record.")
    assert pairs(only) == [("Put in", "1000 GBP", "in"), ("Gain", "100 GBP", "up")]
    assert [f.day for f in t.flows] == ["2026-01-05", "2026-03-05"]
    assert t.share is not None


# ---------- a pension ----------


def test_ma501_a_pension_has_each_value_and_the_age_it_opens_at() -> None:
    sheet = boarded(pensions.board("grew"), "grew")
    t = ruler(sheet)
    *values, opens = t.stops
    assert (t.shows, len(values), t.stops[t.here].id) == ("gain", 61, "value:60")
    assert values[-1].fig == sheet.value
    assert (opens.id, opens.mark, opens.label, opens.day, opens.done) == ("unlock", "unlock", "At 57", None, False)
    assert (opens.fig, opens.at, t.today) == (None, ONE, DATED)
    assert opens.lights == ("later",)
    # The scale is from nothing, whatever the graph's own view starts at, and holds the most ten years could come to.
    assert sheet.trail is not None
    assert sheet.trail.what_if is not None
    ends = [s.outs[0].fig.amount for s in sheet.trail.what_if.stops if s.outs[0].fig is not None]
    assert values[-1].size == part(sheet.value.amount, max(ends))
    assert [x.size for x in tried(sheet) if x is not None] == [part(n, max(ends)) for n in ends]
    # What was there at first and what was paid in since is under the line, and its growth over it.
    there, paid, grew = values[-1].pairs
    assert there.fig is not None
    assert paid.fig is not None
    assert grew.fig is not None
    assert there.fig.amount + paid.fig.amount + grew.fig.amount == sheet.value.amount
    assert values[-1].line == part(there.fig.amount + paid.fig.amount, sheet.value.amount)
    assert plain(values[0].text) == "It was worth 3240 GBP. Its growth is counted from here."


def test_ma501_a_pension_that_does_not_say_what_was_paid_in_has_no_line() -> None:
    t = ruler(boarded(pensions.board("line"), "line"))
    assert (t.shows, {s.line for s in t.stops}) == ("plain", {None})
    assert told(t, "value:60").endswith("How much of it was paid in is not on record.")


def test_ma501_a_pension_that_fell_says_what_it_lost() -> None:
    t = ruler(boarded(pensions.board("fell"), "fell"))
    last = t.stops[t.here]
    assert last.pairs[-1].label == "Lost by investing"
    assert last.pairs[-1].tone == "down"
    assert "It had lost" in plain(last.text)


def test_ma501_a_pension_with_one_value_has_it_and_the_age_it_opens_at() -> None:
    sheet = boarded(pensions.board("one"), "one")
    t = ruler(sheet)
    assert (ids(t), t.here, t.shows, t.share) == (["now", "unlock"], 0, "plain", None)
    assert told(t, "now") == "48200 GBP is the one value on record."
    assert [s.at for s in t.stops] == [Decimal(0), ONE]
    assert all(x is None for x in tried(sheet))  # its What if is not one this figure is on a scale with


def test_ma501_a_pension_that_pays_an_income_has_one_stop_to_come_and_no_size() -> None:
    t = ruler(boarded(pensions.board("income"), "income"))
    (begins,) = t.stops
    assert (begins.id, begins.label, begins.day, begins.done) == ("begins", "From 65", None, False)
    assert begins.fig == Fig(amount=Decimal(540), currency="GBP", post=" a month")
    assert (begins.size, begins.line, t.share) == (None, None, None)
    assert plain(begins.text) == "It pays nothing yet. It will pay 540 GBP from 65, for life."


def test_ma501_a_pension_that_is_over_opens_at_no_age() -> None:
    reader, a = pensions.board("grew").read()
    sheet = compose_asset_page(over(a, "grew", RecordStatus.CLOSED), reader, "grew", "GBP")
    assert "unlock" not in ids(ruler(sheet))


# ---------- a record with one figure ----------


def test_ma501_an_account_with_one_balance_has_one_stop_and_its_part_of_the_cash() -> None:
    sheet = page(read()[1], "savings_account_1")
    t = ruler(sheet)
    (only,) = t.stops
    assert (t.shows, only.id, only.mark, only.fig) == ("plain", "now", "balance", sheet.value)
    assert plain(only.text) == "37290 INR is its balance today. No other balance is on record."
    assert only.lights == ("age", "share")
    assert t.share is not None
    assert t.share.of == "the cash the household can use now"


def test_ma501_an_old_figure_says_how_old_it_is() -> None:
    assert told(v5("rent_deposit_1"), "now") == (
        "2050 GBP was its value on Mon 1 Jul 2024, 2 years ago. No other value is on record."
    )


def test_ma501_two_balances_on_record_are_two_stops() -> None:
    a = read()[1]
    more = event("savings_account_1", 9, EventType.BALANCE_CHECKPOINT, date(2026, 6, 1), value=money(21000))
    t = time_of(with_history(a, "savings_account_1", (*a.history["savings_account_1"], more)), "savings_account_1")
    assert ids(t) == ["value:0", "value:1"]
    assert [amount(s) for s in t.stops] == [Decimal(21000), Decimal(37290)]
    assert told(t, "value:0") == "21000 INR was the balance."
    assert (t.here, t.share) == (1, None)
    assert [s.size for s in t.stops] == [part(21000, 37290), ONE]


def test_ma501_a_bare_record_says_what_went_in_when_that_is_on_record() -> None:
    t = v5("share_1")
    (only,) = t.stops
    assert pairs(only) == [("Put in", "31772 GBP", "in"), ("Gain", "5293 GBP", "up")]
    assert only.line == part(31772, 37065)


# ---------- one that was closed ----------


def closed(record_id: str) -> Timeline:
    """A made-up account or pension that was closed; any other is household-v5's."""
    if record_id not in {"isa", "income"}:
        return time_of(over(read()[1], record_id, RecordStatus.CLOSED), record_id)
    held = pensions.board(record_id) if record_id == "income" else Accounts(accounts.only(record_id))
    reader, a = held.read()
    return ruler(compose_asset_page(over(a, record_id, RecordStatus.CLOSED), reader, record_id, "GBP"))


@pytest.mark.parametrize(
    ("record_id", "says"),
    [
        ("cash_1", "3612 GBP is the last balance on record, from Wed 2 Dec 2026."),
        (FUND, "460000 INR was in, worth 561995 INR."),
        ("isa", "22500 GBP was in, so it had gained 4560 GBP."),
        ("income", "It was to pay 540 GBP from 65, for life."),
    ],
)
def test_ma501_one_that_was_closed_is_said_to_have_been(record_id: str, says: str) -> None:
    t = closed(record_id)
    assert plain(t.stops[-1].text) == says
    assert t.share is None


# ---------- every one of them ----------


@pytest.mark.parametrize("member", ["akash", "mashu"])
def test_ma501_every_asset_of_the_household_has_its_days(member: str) -> None:
    reader, a = read(member)
    for record_id in asset_ids():
        sheet = compose_asset_page(a, reader, record_id, "INR")
        t = ruler(sheet)
        assert (t.share is None) or t.stops[0].done


@pytest.mark.parametrize("record_id", [*accounts.BOARD, *pensions.BOARD])
def test_ma501_every_account_and_pension_has_its_days(record_id: str) -> None:
    held = Accounts(accounts.only(record_id)) if record_id in accounts.BOARD else pensions.board(record_id)
    ruler(boarded(held, record_id))


@pytest.mark.parametrize("status", [RecordStatus.CLOSED, RecordStatus.SOLD, RecordStatus.MATURED])
def test_ma501_every_asset_that_is_over_has_its_days(status: RecordStatus) -> None:
    reader, a = read()
    for record_id in asset_ids():
        sheet = compose_asset_page(over(a, record_id, status), reader, record_id, "GBP")
        assert ruler(sheet).share is None or sheet.picture is not None


def test_ma501_a_record_with_any_one_detail_missing_still_has_its_days() -> None:
    reader, a = read()
    for record_id in asset_ids():
        (held,) = [h for h in (*a.figures.holdings, *a.others) if h.record.record_id == record_id]
        for name in held.state.attrs:
            ruler(compose_asset_page(changed(a, record_id, attrs={name: None}), reader, record_id, "GBP"))


@pytest.mark.parametrize("day", ["2026-12-10", "2027-03-31", "2029-03-10", "2031-04-01", "2050-01-01"])
def test_ma501_every_asset_has_its_days_whatever_day_it_is(day: str) -> None:
    """On the day a quarter's interest goes in, on a deposit's last, and after every one of them is over."""
    a = on_day(read()[1], day)
    for record_id in asset_ids():
        ruler(compose_asset_page(a, read()[0], record_id, "GBP"))


def test_ma501_no_growth_is_solved_again_for_the_ruler(monkeypatch: pytest.MonkeyPatch) -> None:
    solved: list[int] = []

    def counting(given: tuple[Flow, ...]) -> Solve:
        solved.append(len(given))
        return xirr(given)

    monkeypatch.setattr(returns, "xirr", counting)
    page(read()[1], FUND)
    assert len(solved) == 1


def test_ma501_a_record_worth_nothing_still_has_its_day() -> None:
    a: AssetFigures = valued_at(read()[1], "savings_account_1", Money(amount=Decimal(0), currency="INR"))
    (only,) = time_of(a, "savings_account_1").stops
    assert (amount(only), only.size) == (Decimal(0), Decimal(0))


def test_ma501_a_bare_board_reads_without_a_ruler_of_its_own() -> None:
    """A made-up account of one balance and nothing else is a record with one figure."""
    board: Board = accounts.account("2026-07-05:1100")
    t = ruler(boarded(one(board), "x"))
    assert (ids(t), t.shows) == (["now"], "plain")
