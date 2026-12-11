"""MA-217: the record sheets' charts (`wealth/charts.py`), a port of `web/src/lib/stub/charts.ts`: each day placed along
the axis, each amount up its scale, and the scale's labels as the boards write them."""

from datetime import date
from decimal import Decimal

import pytest

from mypaisa_agent.domain.asset_sheet import ChartDot, ChartTick
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.wealth.charts import Axis, at, days_between, dot, points, scale_label, up, x_ticks, y_ticks
from mypaisa_agent.wealth.rounding import WIDE

AXIS = Axis(date(2026, 3, 10), date(2029, 3, 10), Decimal(480_000), Decimal(625_000))


def test_ma217_ac2_a_scale_reads_as_the_boards_write_it() -> None:
    assert scale_label(Decimal(600_000), "INR") == "₹6 lakh"
    assert scale_label(Decimal(250_000), "INR") == "₹2.5 lakh"
    assert scale_label(Decimal(10_000_000), "INR") == "₹1 crore"
    assert scale_label(Decimal(12_500_000), "INR") == "₹1.25 crore"
    assert scale_label(Decimal(50_000), "INR") == "₹50k"
    assert scale_label(Decimal(400_000), "GBP") == "£400k"
    assert scale_label(Decimal(1_250_000), "GBP") == "£1.25m"
    assert scale_label(Decimal(40_000), "USD") == "$40k"
    assert scale_label(Decimal(1_000_000), "EUR") == "€1m"
    # two places, a half rounded up, then trailing zeros dropped
    assert scale_label(Decimal(1_234_567), "GBP") == "£1.23m"
    assert scale_label(Decimal(1_235_000), "GBP") == "£1.24m"


def test_ma217_ac2_a_day_is_placed_along_the_axis_and_held_to_it() -> None:
    assert at(AXIS, "2026-03-10") == 0
    assert at(AXIS, "2029-03-10") == 1
    assert at(AXIS, "2027-03-10") == WIDE.divide(Decimal(365), Decimal(1096))
    assert at(AXIS, "2025-01-01") == 0  # before the axis
    assert at(AXIS, "2030-01-01") == 1  # after it
    assert at(AXIS, "2027-03") == WIDE.divide(Decimal(356), Decimal(1096))  # a month reads as its 1st
    flat = AXIS._replace(end=AXIS.start)
    assert at(flat, "2027-03-10") == 0


def test_ma217_ac2_an_amount_is_placed_up_the_scale_and_held_to_it() -> None:
    assert up(AXIS, Decimal(480_000)) == 0
    assert up(AXIS, Decimal(625_000)) == 1
    assert up(AXIS, Decimal(550_000)) == WIDE.divide(Decimal(70_000), Decimal(145_000))
    assert up(AXIS, Decimal(100)) == 0
    assert up(AXIS, Decimal(10**9)) == 1
    assert up(AXIS._replace(high=AXIS.low), Decimal(550_000)) == 0


def test_ma217_ac2_a_line_its_ticks_and_its_dots() -> None:
    assert points(AXIS, [("2026-03-10", Decimal(500_000)), ("2029-03-10", Decimal(625_000))]) == (
        (Decimal(0), WIDE.divide(Decimal(20_000), Decimal(145_000))),
        (Decimal(1), Decimal(1)),
    )
    assert y_ticks(AXIS, [Decimal(550_000)], "INR") == (
        ChartTick(label="₹5.5 lakh", at=WIDE.divide(Decimal(70_000), Decimal(145_000)), amount=True),
    )
    assert x_ticks(AXIS, [("2029-03-10", "Mar 2029")]) == (ChartTick(label="Mar 2029", at=Decimal(1)),)
    amount = Fig(amount=Decimal(517_908), currency="INR")
    assert dot(AXIS, "2029-03-10", Decimal(625_000), amount, "Now ", below=True) == ChartDot(
        x=Decimal(1), y=Decimal(1), amount=amount, pre="Now ", below=True
    )
    # an empty word and a dot above the line are left out, as the stub leaves them out
    assert dot(AXIS, "2026-03-10", Decimal(480_000), None, "") == ChartDot(x=Decimal(0), y=Decimal(0))


def test_ma217_ac2_days_between_two_days_are_whole_calendar_days() -> None:
    assert days_between("2025-01-06", "2026-09-02") == 604  # the board's pension: 1.65 years
    assert days_between("2028-02-28", "2028-03-01") == 2  # a leap year's 29th
    assert days_between("2026-09-02", "2025-01-06") == -604
    assert days_between("2026-03", "2026-03-10") == 9


def test_ma217_ac2_a_day_that_is_not_on_the_calendar_is_refused() -> None:
    with pytest.raises(ValueError, match="a day is YYYY-MM-DD"):
        at(AXIS, "2026-04-31")
