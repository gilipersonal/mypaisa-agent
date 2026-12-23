"""MA-471 (docs/backend/pension-design.md §2, §4): how a pension grew. Money paid in is never growth: each rule that
keeps it out has a case here that fails without it, on made-up pensions written through the real write service."""

import asyncio
import dataclasses
import random
from datetime import date, timedelta
from decimal import Decimal

import pytest

from mypaisa_agent.core.errors import DoesNotFitKindError
from mypaisa_agent.domain.kinds import DraftValue, EventType
from mypaisa_agent.domain.records import EventDraft, EventSource
from mypaisa_agent.wealth.pension import Pension, Rated, Split, Stretch, Window, read_pension, short_text, span_text
from mypaisa_agent.wealth.returns import Growth, Solve, growth_of, xirr
from mypaisa_agent.wealth.rounding import js_round
from tests.accounts import AKASH, Accounts, money, only
from tests.pensions import FIVE_ONLY, GREW, LINE, NPS, Pot, pensions, valued
from tests.seedkit import PORTFOLIO


def read(pot: Pot, *later: EventDraft) -> tuple[Pension, Growth]:
    held = pensions({"p": pot}).add("p", *later)
    _, a = held.read()
    (holding,) = a.figures.holdings
    return read_pension(holding, a.history["p"]), growth_of(holding, a.history["p"], a.settings)


def pension(values: str, paid: str = "") -> Pension:
    return read(Pot(values=values, paid=paid))[0]


def whole(p: Pension) -> Stretch:
    """Everything on record as one stretch, whatever range it falls in."""
    first, newest = p.values[0].day, p.values[-1].day
    return Stretch("all", first, p.values, p.is_told(first, newest))


def splits(p: Pension) -> list[tuple[int, int, bool] | None]:
    """What each value on record is made of: paid in since the first, grown, and whether that is an estimate."""
    out: list[tuple[int, int, bool] | None] = []
    for v in p.values:
        x = p.split(whole(p), v)
        out.append(None if x is None else (int(js_round(x.paid)), int(x.grew), x.is_estimate))
    return out


def rated(p: Pension) -> Rated:
    found = p.rated()
    assert isinstance(found, Rated)
    return found


# ---------- money paid in is never growth ----------


def test_ma471_ac5_what_was_paid_in_is_taken_out_of_the_growth() -> None:
    """£1,000 there, £2,000 paid in, £3,300 now: it grew £300, not £2,300."""
    p = pension("2025-01-01:1000 2025-07-01:2100 2026-01-01:3300", "2025-01-15:400 2025-03-01:600 2025-09-01:1000")
    assert splits(p) == [(0, 0, False), (1000, 100, False), (2000, 300, False)]


@pytest.mark.parametrize("seed", range(12))
def test_ma471_ac5_a_pension_that_only_ever_took_money_in_never_grew(seed: int) -> None:
    """Whatever was paid in or taken out, and in whatever order it was recorded: with every value just what went in, no
    range shows a penny of growth, and the yearly rate is nothing."""
    rng = random.Random(seed)  # noqa: S311 - a made-up history, not a secret
    first = date(2020, 2, 29) + timedelta(days=rng.randrange(400))
    days = [first + timedelta(days=n) for n in sorted(rng.sample(range(1, 2000), 40))]
    paid = {d: rng.choice([50, 125, 900, 2500, -40, -300]) for d in rng.sample(days, 25)} | {days[-1]: 700}
    before = {first - timedelta(days=30): 5000, first: 400}  # both are in the first value already
    values, worth = {first: 20000}, 20000
    for d in days:
        worth += paid.get(d, 0)
        values[d] = worth
    listed = list((paid | before).items())
    rng.shuffle(listed)
    p, g = read(
        Pot(
            values=" ".join(f"{d}:{n}" for d, n in values.items()),
            paid=" ".join(f"{d}:{n}" for d, n in listed),
        )
    )
    drawn = [s for s in (*p.stretches(), whole(p)) if s.values]
    assert all(s.is_told for s in drawn)
    for s in drawn:
        for v in s.values:
            x = p.split(s, v)
            assert x is not None
            assert (x.grew, x.is_estimate) == (0, False), (s.id, v)
    assert g.rate_pct is not None
    assert abs(g.rate_pct) < Decimal("1E-12")


@pytest.mark.parametrize("seed", range(12))
def test_ma471_ac5_what_was_there_paid_in_and_grown_always_add_up_to_the_value(seed: int) -> None:
    """Pence and halves, payments known by their day and by totals that overlap: the three as shown are the value as
    shown, on every point of every range, and by the newest each total is counted once and whole."""
    rng = random.Random(seed)  # noqa: S311 - made up, not a secret
    first = date(2021, 1, 31)
    days = [first, *(first + timedelta(days=n) for n in sorted(rng.sample(range(20, 2150), 45)))]

    def pence(low: int, high: int) -> Decimal:
        return Decimal(rng.randrange(low, high)) / 1000 * 10 + Decimal(rng.choice(["0", "0.005", "0.5"]))

    values = " ".join(f"{d}:{pence(100, 900000).quantize(Decimal('0.01'))}" for d in days)
    totals: list[tuple[date, date, Decimal]] = []
    at = first
    while at < days[-1]:
        end = min(at + timedelta(days=rng.randrange(60, 700)), days[-1])
        totals.append((at, end, pence(100, 200000).quantize(Decimal("0.01")) + 1))
        at = end - timedelta(days=rng.choice([0, 0, 25])) if end < days[-1] else end
    p = pension(values, " ".join(f"{s}..{e}:{n}" for s, e, n in totals))
    points = [(s, v) for s in p.stretches() if s.is_told for v in s.values]
    assert points
    for s, v in points:
        x = p.split(s, v)
        assert x is not None
        assert js_round(x.base) + js_round(x.paid) + x.grew == js_round(x.value)
    last = p.split(whole(p), p.values[-1])
    assert last is not None
    assert last.paid == sum(n for _, _, n in totals)


TOTAL_ONLY = "2021-12-23..2026-12-23:12000"


def test_ma471_ac5_a_total_over_five_years_is_never_spread_evenly() -> None:
    """Some apps say only what was paid in over all five years. Here £9,000 of the £12,000 went in within three months
    and nothing grew at all. Spread evenly, the graph would show about £8,400 of growth that spring; so no day inside
    the stretch has any figure, and no yearly rate is worked out."""
    p, g = read(Pot(values="2021-12-23:1000 2022-03-23:10000 2024-06-23:11200 2026-12-23:13000", paid=TOTAL_ONLY))
    assert splits(p) == [(0, 0, False), None, None, (12000, 0, False)]
    even = Decimal(12000) * 90 / 1826
    assert 10000 - 1000 - even > 8400  # what spreading it would have called growth
    assert p.rated() == "paid_too_broad"
    assert (g.rate_pct, g.solve) == (None, Solve(None, (), "paid_too_broad"))


def test_ma471_ac5_a_range_inside_a_total_too_long_to_spread_is_not_split() -> None:
    p, _ = read(FIVE_ONLY)
    by_id = {s.id: s for s in p.stretches()}
    assert by_id["5y"].is_told
    assert not by_id["1y"].is_told
    assert not by_id["3y"].is_told
    assert [p.split(by_id["5y"], v) is None for v in p.values] == [False, *[True] * 12, False]


@pytest.mark.parametrize(("since", "is_spread"), [("2024-01-02", True), ("2024-01-01", False)])
def test_ma471_ac5_a_total_is_spread_over_two_years_and_a_month_and_no_longer(since: str, *, is_spread: bool) -> None:
    """762 days is spread, 763 is not."""
    p = pension(f"{since}:1000 2025-01-01:2000 2026-02-02:3000", f"{since}..2026-02-02:1524")
    assert (date(2026, 2, 2) - date.fromisoformat(since)).days == (762 if is_spread else 763)
    middle = splits(p)[1]
    assert middle == ((730, 270, True) if is_spread else None)
    assert (p.rated() == "paid_too_broad") is not is_spread
    assert span_text(p.payments[0]) == "25 months"


def test_ma471_ac5_the_yearly_rate_counts_what_was_paid_in_as_paid_in() -> None:
    """The board's pension grew about 7.4% a year. Over its first and newest values alone, as it was worked out before,
    the £13,800 paid in would count as growth and it would say 45%."""
    p, g = read(GREW)
    assert g.method == "valuation_xirr"
    assert g.rate_pct is not None
    assert g.rate_pct.quantize(Decimal("0.1")) == Decimal("7.4")
    alone = xirr([f for f in g.flows if f.day in {p.values[0].day, p.values[-1].day} and abs(f.amount) > 3000])
    assert alone.rate is not None
    assert alone.rate > Decimal("0.44")
    assert [int(f.amount) for f in g.flows] == [-3240, -4980, -5700, -2340, -780, 21056]


# ---------- what is on record of what was paid in ----------


def test_ma471_ac5_with_no_payment_on_record_growth_is_not_split_out() -> None:
    p, g = read(LINE)
    assert p.window is None
    assert not any(s.is_told for s in p.stretches())
    assert p.grown() is None
    assert (p.rated(), g.rate_pct) == ("paid_unknown", None)


def test_ma471_ac5_a_withdrawal_alone_says_nothing_of_what_was_paid_in() -> None:
    p, g = read(Pot(values="2025-01-01:5000 2026-01-01:9000", paid="2025-06-01:-500"))
    assert p.window is None
    assert (p.rated(), splits(p)) == ("paid_unknown", [None, None])
    assert g.rate_pct is None


def test_ma471_ac5_payments_with_their_days_are_a_list_that_starts_with_the_first() -> None:
    """Nothing is said of the two months before it; from there on, every day is known."""
    p = pension("2025-01-01:5000 2025-06-01:5400 2026-06-01:9000", "2025-03-01:300 2025-09-01:200")
    assert p.window == Window(date(2025, 3, 1), date(2026, 6, 1))
    assert splits(p) == [None, None, None]
    found = rated(p)
    assert (found.first.amount, [x.amount for x in found.payments]) == (5400, [200])


@pytest.mark.parametrize(("first", "is_told"), [("2025-02-01", True), ("2025-02-02", False)])
def test_ma471_ac5_a_list_tells_a_range_that_began_up_to_31_days_before_it(first: str, *, is_told: bool) -> None:
    p = pension("2025-01-01:5000 2026-06-01:9000", f"{first}:300")
    assert splits(p) == ([(0, 0, False), (300, 3700, False)] if is_told else [None, None])


def test_ma471_ac5_one_recent_payment_never_makes_the_years_before_it_look_like_growth() -> None:
    """Five years of values, and the one payment on record is this month's: of the £17,816 it is up, nobody has said
    how much was paid in, so no range splits it, its row shows no gain and there is no yearly rate."""
    p, g = read(dataclasses.replace(LINE, paid="2026-12-05:260"))
    assert p.window == Window(date(2026, 12, 5), date(2026, 12, 23))
    drawn = [s for s in p.stretches() if s.values]
    assert [s.id for s in drawn] == ["3m", "1y", "3y", "5y"]
    assert [x for s in drawn for v in s.values if (x := p.split(s, v)) is not None] == []
    assert p.grown() is None
    assert (g.rate_pct, g.solve) == (None, Solve(None, (), "paid_too_short"))


def test_ma471_ac5_a_payment_after_the_newest_value_tells_nothing_of_the_time_before() -> None:
    p, g = read(Pot(values="2025-12-01:5000 2025-12-20:5900", paid="2025-12-22:100"))
    assert p.window is None
    assert splits(p) == [None, None]
    assert (g.rate_pct, p.rated()) == (None, "paid_unknown")


@pytest.mark.parametrize(("newest", "is_rated"), [("2025-12-01", True), ("2025-11-30", False)])
@pytest.mark.parametrize("paid", ["2025-01-01:100 2025-07-01:100", "2025-01-01..2025-12-01:1200"])
def test_ma471_ac5_no_yearly_rate_over_under_about_a_year(newest: str, paid: str, *, is_rated: bool) -> None:
    """334 days gives one, 333 does not, whichever way the payments are known."""
    assert (date.fromisoformat(newest) - date(2025, 1, 1)).days == (334 if is_rated else 333)
    p, g = read(Pot(values=f"2025-01-01:5000 {newest}:7000", paid=paid))
    assert whole(p).is_told  # the range still says what was paid in and what it grew
    assert (g.rate_pct is not None) is is_rated
    assert (p.rated() == "paid_too_short") is not is_rated


@pytest.mark.parametrize(
    ("first", "said"),
    [("2026-09-23", "3 months"), ("2026-09-24", "2 months"), ("2026-11-23", "1 month"), ("2026-12-11", "12 days")],
)
def test_ma471_ac5_how_short_is_said_in_whole_months_or_in_days_under_one(first: str, said: str) -> None:
    assert short_text(date.fromisoformat(first), date(2026, 12, 23)) == said


@pytest.mark.parametrize(("gap", "is_joined"), [(0, True), (31, True), (32, False)])
def test_ma471_ac5_totals_up_to_31_days_apart_join_into_one_window(gap: int, *, is_joined: bool) -> None:
    end = date(2025, 1, 1)
    then = end + timedelta(days=gap)
    p = pension(f"2024-01-01:1000 {end}:2000 2025-12-31:3300", f"2024-01-01..{end}:900 {then}..2025-12-31:800")
    assert p.window == Window(date(2024, 1, 1) if is_joined else then, date(2025, 12, 31))
    assert whole(p).is_told is is_joined
    assert splits(p)[-1] == ((1700, 600, False) if is_joined else None)


def test_ma471_ac5_only_the_latest_run_of_totals_is_the_window() -> None:
    """A year with nothing said of it lies between: what it took in would look like growth."""
    p = pension(
        "2022-01-01:1000 2023-01-01:2000 2024-01-01:6000 2025-01-01:7200",
        "2022-01-01..2023-01-01:900 2024-01-01..2025-01-01:1000",
    )
    assert p.window == Window(date(2024, 1, 1), date(2025, 1, 1))
    assert not whole(p).is_told
    found = rated(p)
    assert (found.first.amount, [x.amount for x in found.payments]) == (6000, [1000])


def test_ma471_ac5_a_dated_payment_among_totals_is_no_proof_that_the_rest_is_listed() -> None:
    p = pension(
        "2023-01-01:1000 2025-01-01:6000 2026-01-01:7500",
        "2023-02-01:200 2025-01-01..2026-01-01:1200",
    )
    assert p.window == Window(date(2025, 1, 1), date(2026, 1, 1))
    assert not whole(p).is_told


def test_ma471_ac5_a_range_whose_end_is_over_31_days_past_what_is_known_is_not_told() -> None:
    told = pension("2025-01-01:1000 2026-02-01:2500", "2025-01-01..2026-01-01:1200")
    assert (told.values[-1].day - date(2026, 1, 1)).days == 31
    assert whole(told).is_told
    late = pension("2025-01-01:1000 2026-02-02:2500", "2025-01-01..2026-01-01:1200")
    assert not whole(late).is_told
    assert late.rated() == "paid_unknown"
    early = pension("2024-11-30:1000 2026-01-01:2500", "2025-01-01..2026-01-01:1200")
    assert not whole(early).is_told


def test_ma471_ac5_a_withdrawal_after_the_last_total_does_not_stretch_what_is_known() -> None:
    """Money taken out in June is on record; what was paid in since January is not."""
    p = pension("2025-01-01:1000 2026-06-10:3000", "2025-01-01..2026-01-01:1200 2026-06-01:-200")
    assert p.is_known(date(2026, 6, 1))
    assert not whole(p).is_told
    assert p.rated() == "paid_unknown"


# ---------- how much by which day ----------


def test_ma471_ac2_a_total_is_spread_evenly_by_days_and_marked_an_estimate() -> None:
    """£3,650 between 1 Jan 2025 and 1 Jan 2026 is £10 a day; its two ends are known, a day between is about."""
    p = pension("2025-01-01:1000 2025-04-11:2100 2026-01-01:5000", "2025-01-01..2026-01-01:3650")
    assert splits(p) == [(0, 0, False), (1000, 100, True), (3650, 350, False)]


def test_ma471_ac2_a_leap_day_is_a_day() -> None:
    p = pension("2024-02-28:1000 2024-02-29:1010 2024-03-01:1020 2025-02-28:5000", "2024-02-28..2025-02-28:3660")
    assert [None if x is None else x[0] for x in splits(p)] == [0, 10, 20, 3660]
    leap = pension("2024-02-29:1000 2025-02-28:1500", "2024-08-01:200")  # a year back from 28 Feb 2025 is 28 Feb 2024
    (year,) = [s for s in leap.stretches() if s.id == "1y"]
    assert [v.day for v in year.values] == [date(2024, 2, 29), date(2025, 2, 28)]


def test_ma471_ac5_payments_whose_stretches_overlap_are_each_counted_once() -> None:
    """Two totals share July to September: each is spread over its own days, and neither twice."""
    p = pension(
        "2025-01-01:1000 2025-04-01:1500 2025-10-01:3000 2026-01-01:4000",
        "2025-01-01..2025-10-01:2730 2025-07-01..2026-01-01:184",
    )
    assert splits(p) == [(0, 0, False), (900, -400, True), (2730 + 92, -822, True), (2914, 86, False)]
    assert [x.amount for x in rated(p).payments] == [2730, 184]


def test_ma471_ac5_a_payment_in_the_first_value_already_is_not_counted_again() -> None:
    """Paid in before the first value or on its day, it is in that value; on the newest value's day, in the newest."""
    p = pension(
        "2025-01-01:5000 2026-01-01:6000",
        "2024-06-01:4000 2025-01-01:500 2026-01-01:700",
    )
    assert splits(p) == [(0, 0, False), (700, 300, False)]
    assert [(x.day, x.amount) for x in rated(p).payments] == [(date(2026, 1, 1), 700)]


def test_ma471_ac5_a_total_that_began_before_the_first_value_counts_its_part_since() -> None:
    p = pension("2025-01-01:5000 2026-01-01:9000", "2024-01-02..2026-01-01:7300")
    assert (date(2026, 1, 1) - date(2024, 1, 2)).days == 730
    assert splits(p) == [None, None]  # how much was in by the first value is a guess, so nothing is split
    (part,) = rated(p).payments
    assert (part.amount, part.start, part.end) == (3650, date(2025, 1, 1), date(2026, 1, 1))
    assert part.day == date(2025, 7, 2)  # the middle of its part


def test_ma471_ac5_a_value_near_the_ends_of_a_long_total_counts_all_of_it_as_paid_in() -> None:
    """The first value is 20 days into the five years and the newest 13 days before their end: nobody can say what went
    in on those few days, so all of it is money paid in and none of it is called growth."""
    p = pension("2022-01-12:1000 2026-12-10:14000", "2021-12-23..2026-12-23:12000")
    assert splits(p) == [(0, 0, False), (12000, 1000, True)]


def test_ma471_ac5_the_rate_counts_a_total_on_its_middle_day() -> None:
    p = pension("2025-01-01:1000 2025-12-31:2300", "2025-01-01..2025-12-31:1200")
    (part,) = rated(p).payments
    assert (part.day, part.is_total) == (date(2025, 1, 1) + timedelta(days=364 // 2), True)


def test_ma471_ac5_more_taken_out_than_paid_in_and_a_loss() -> None:
    out = pension("2025-01-01:9000 2026-01-01:7500", "2025-01-20:500 2025-06-01:-2500")
    assert splits(out)[-1] == (-2000, 500, False)
    lost = pension("2025-01-01:1000 2026-01-01:1500", "2025-01-20:900")
    assert splits(lost)[-1] == (900, -400, False)


# ---------- the values ----------


def test_ma471_ac1_values_recorded_out_of_order_are_read_by_their_days() -> None:
    p, _ = read(
        Pot(values="2026-01-01:4000"),
        valued("2025-06-01", "3000"),
        valued("2024-01-01", "1000"),
        valued("2025-01-01", "2000"),
    )
    assert [int(v.amount) for v in p.values] == [1000, 2000, 3000, 4000]


def test_ma471_ac1_the_newest_value_is_the_records_whatever_was_corrected_after_it() -> None:
    """A correction of an older day, recorded after a later value, leaves the later value the record's."""
    fix = EventDraft(
        type=EventType.CORRECTION,
        effective_date=date(2026, 3, 1),
        payload={"field": "value", "value": money("4100")},
    )
    held = pensions({"p": Pot(values="2026-01-01:4000")}).add("p", valued("2025-01-01", "1000"), fix)
    held.add("p", valued("2026-02-01", "4200"))
    _, a = held.read()
    (holding,) = a.figures.holdings
    p = read_pension(holding, a.history["p"])
    assert p.values[-1].amount == holding.state.value.amount


def amended(target: int, day: str, n: str) -> EventDraft:
    return EventDraft(
        type=EventType.AMENDMENT,
        effective_date=date.fromisoformat(day),
        payload={"target": target, "amount": money(n)},
        source=EventSource.CHAT,
    )


def test_ma471_ac1_a_value_and_a_payment_entered_wrong_are_put_right_by_an_amendment() -> None:
    """An older value read wrong, the newest one, and a total typed wrong: each is read as it was put right, and an
    amended value is no longer one read off a picture."""
    pot = Pot(
        values="2024-12-23:1000 2025-12-23:2000 2026-12-23:4000", paid="2024-12-23..2026-12-23:9000", read_off=True
    )
    p, g = read(
        pot, amended(2, "2024-12-22", "1100"), amended(1, "2026-12-23", "4200"), amended(4, "2026-12-23", "900")
    )
    assert [(v.day.isoformat(), int(v.amount), v.read_off) for v in p.values] == [
        ("2024-12-22", 1100, False),
        ("2025-12-23", 2000, True),
        ("2026-12-23", 4200, False),
    ]
    assert [(x.start.isoformat(), x.day.isoformat(), int(x.amount)) for x in p.payments] == [
        ("2024-12-23", "2026-12-23", 900)
    ]
    assert splits(p)[-1] == (900, 2200, True)
    assert [int(v.amount) for v in g.valuations] == [1100, 2000, 4200]


@pytest.mark.parametrize("day", ["2024-12-23", "2024-06-01"])
def test_ma471_ac1_a_total_cannot_be_moved_to_end_before_it_began(day: str) -> None:
    held = pensions({"p": Pot(values="2026-12-23:4000", paid="2024-12-23..2026-12-23:900")})
    with pytest.raises(DoesNotFitKindError, match="after the first of them"):
        asyncio.run(held.writes.append_event(AKASH, "p", amended(2, day, "900"), 2, "bad"))


def test_ma471_ac2_a_point_read_off_a_picture_is_known_as_one() -> None:
    p, _ = read(GREW)
    assert [v.read_off for v in p.values] == [*[True] * 60, False]


# ---------- the ranges ----------


def test_ma471_ac2_a_range_starts_at_the_value_nearest_before_its_day() -> None:
    """45 days before that day or on it; else 45 days after; else it cannot be drawn."""

    def one_year(first: str) -> list[date]:
        p = pension(f"{first}:1000 2026-12-23:2000")
        return [v.day for s in p.stretches() if s.id == "1y" for v in s.values]

    end = date(2026, 12, 23)
    assert one_year("2025-11-08") == [date(2025, 11, 8), end]  # 45 days before 23 Dec 2025
    assert one_year("2025-11-07") == []
    assert one_year("2026-02-06") == [date(2026, 2, 6), end]  # 45 days after
    assert one_year("2026-02-07") == []
    both = pension("2025-12-01:1 2025-12-20:2 2025-12-24:3 2026-12-23:4")
    (year,) = [s for s in both.stretches() if s.id == "1y"]
    assert year.values[0].day == date(2025, 12, 20)


def test_ma471_ac2_the_ranges_end_on_the_newest_value_not_today() -> None:
    p = pension("2023-06-01:1000 2024-03-01:1100 2024-06-01:1200")
    assert [(s.id, s.start) for s in p.stretches()] == [
        ("3m", date(2024, 3, 1)),
        ("1y", date(2023, 6, 1)),
        ("3y", date(2021, 6, 1)),
        ("5y", date(2019, 6, 1)),
        ("all", date(2023, 6, 1)),
    ]


@pytest.mark.parametrize(
    ("first", "last_range"),
    [("2021-11-08", "5y"), ("2021-11-07", "all"), ("2022-02-06", "5y"), ("2022-02-07", "all")],
)
def test_ma471_ac2_all_is_shown_only_when_five_years_do_not_hold_it(first: str, last_range: str) -> None:
    """More than 45 days past five years, or five years that cannot be drawn."""
    p = pension(f"{first}:1000 2021-12-20:1000 2026-12-23:2000" if first < "2021-12" else f"{first}:1 2026-12-23:2")
    assert p.stretches()[-1].id == last_range


def test_ma471_ac5_a_row_shows_what_the_widest_told_range_grew() -> None:
    assert read(GREW)[0].grown() == Split(Decimal(3240), Decimal(13800), Decimal(21056), is_estimate=False)
    assert read(NPS)[0].grown() == Split(Decimal(212000), Decimal(420000), Decimal(835512), is_estimate=False)
    assert pension("2026-12-23:48200").grown() is None


# ---------- how a payment between two days is recorded ----------


def paid(day: str, since: DraftValue, way: EventType = EventType.CONTRIBUTION) -> EventDraft:
    return EventDraft(
        type=way,
        effective_date=date.fromisoformat(day),
        payload={"amount": money("100"), "since": since},
        source=EventSource.CHAT,
    )


def test_ma471_ac1_a_payment_keeps_the_day_it_is_counted_from() -> None:
    p, _ = read(
        Pot(values="2026-12-23:1000"),
        paid("2026-06-01", "2026-01-01"),
        paid("2026-06-30", date(2026, 6, 1), EventType.WITHDRAWAL),
    )
    assert [(x.start, x.day, int(x.amount)) for x in p.payments] == [
        (date(2026, 1, 1), date(2026, 6, 1), 100),
        (date(2026, 6, 1), date(2026, 6, 30), -100),
    ]


@pytest.mark.parametrize(
    ("event", "why"),
    [
        (paid("2026-06-01", "2026-06-01"), "a day before"),
        (paid("2026-06-01", "2026-07-01"), "a day before"),
        (paid("2026-06-01", "last year"), "since"),
        (paid("2026-06-01", 5), "since"),
        (
            EventDraft(
                type=EventType.VALUATION,
                effective_date=date(2026, 6, 1),
                payload={"value": money("5"), "since": "2026-01-01"},
            ),
            "since",
        ),
    ],
)
def test_ma471_ac1_a_since_that_is_no_earlier_day_is_refused(event: EventDraft, why: str) -> None:
    held = pensions({"p": Pot(values="2026-12-23:1000")})
    with pytest.raises(DoesNotFitKindError, match=why):
        asyncio.run(held.writes.append_event(AKASH, "p", event, 1, "bad"))


def test_ma471_ac1_only_a_pensions_payment_takes_a_since() -> None:
    held = Accounts(only("isa"))
    version = held.store.of(PORTFOLIO).records["isa"].version
    with pytest.raises(DoesNotFitKindError, match="since"):
        asyncio.run(held.writes.append_event(AKASH, "isa", paid("2026-06-01", "2026-01-01"), version, "bad"))
