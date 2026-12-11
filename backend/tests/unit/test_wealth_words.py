"""MA-388: Home's small words as the stub writes them (home-slice-design §6.2): dates as the boards write them
(`dates.ts`), the month before a day (`checkins.ts`), counts, percentages and rates (`overview.ts`)."""

from decimal import Decimal

import pytest

from mypaisa_agent.wealth.words import (
    COUNTRY_LONG,
    COUNTRY_SHORT,
    capital,
    day_label,
    day_of,
    day_parts,
    month_before,
    months_between,
    number_word,
    percent_text,
    plural,
    rate_pct_text,
    short_day,
    tenths_text,
)


def test_ma388_ac2_a_day_reads_as_the_boards_write_it() -> None:
    assert day_label("2026-12-02") == "Wed 2 Dec"
    assert day_label("2029-03-10", with_year=True) == "Sat 10 Mar 2029"
    assert day_label("2026-11-29") == "Sun 29 Nov"
    assert day_parts("2026-04-30") == ("Thu", "30", "Apr", "2026")
    assert short_day("2026-04-30") == "30 Apr"


def test_ma388_ac2_a_month_reads_as_its_first_day() -> None:
    assert day_label("2027-05", with_year=True) == "Sat 1 May 2027"
    assert months_between("2026-12-02", "2027-05") == 5


def test_ma388_ac2_a_day_in_any_other_form_is_refused() -> None:
    for text in ("2026/12/02", "20261202", "2026-12-02T09:00", "Dec 2026", "2026-W49-3", "2026-13", "2026-02-30"):
        with pytest.raises(ValueError, match="a day is YYYY-MM-DD"):
            day_of(text)


def test_ma388_ac2_months_between_counts_calendar_months() -> None:
    assert months_between("2026-12-02", "2045-10-01") == 226
    assert months_between("2026-12-31", "2027-01-01") == 1
    assert months_between("2026-12-02", "2026-12-30") == 0
    assert months_between("2027-01-01", "2026-12-31") == -1


def test_ma388_ac2_the_month_before_wraps_the_year() -> None:
    assert month_before("2026-12-02") == "November"
    assert month_before("2026-01-15") == "December"
    assert month_before("2026-11-01") == "October"


def test_ma388_ac2_counts_in_words() -> None:
    assert plural(1, "record") == "1 record"
    assert plural(97, "record") == "97 records"
    assert plural(0, "asset") == "0 assets"
    assert plural(2, "person", "people") == "2 people"
    assert plural(2, "x", "") == "2 "  # the stub's `many` default applies only when none is given
    assert [number_word(n) for n in range(8)] == ["no", "one", "two", "three", "four", "five", "six", "7"]
    assert number_word(-1) == "-1"


@pytest.mark.parametrize(
    ("a", "b", "shown"),
    [
        ("437950", "859224", "51%"),
        ("1", "0", "0%"),
        ("0.285", "1", "29%"),  # exactly half: up, where the stub's binary 28.499999999999996 would say 28%
        ("-0.285", "1", "-28%"),
        ("319303", "1178527", "27%"),
    ],
)
def test_ma388_ac2_a_percentage_is_whole_and_exact(a: str, b: str, shown: str) -> None:
    assert percent_text(Decimal(a), Decimal(b)) == shown


@pytest.mark.parametrize(
    ("rate", "shown"),
    [
        ("4.39", "4.39%"),
        ("7.600000", "7.6%"),
        ("7", "7%"),
        ("4.385", "4.39%"),  # half up on the exact digits
        ("0", "0%"),
        (None, "0%"),
    ],
)
def test_ma388_ac2_a_rate_reads_to_two_places_without_trailing_zeros(rate: str | None, shown: str) -> None:
    assert rate_pct_text(None if rate is None else Decimal(rate)) == shown


def test_ma388_ac2_tenths_and_capitals() -> None:
    assert tenths_text(Decimal(741)) == "74.1"
    assert tenths_text(Decimal(1000)) == "100.0"
    assert tenths_text(Decimal(0)) == "0.0"
    assert tenths_text(Decimal(-3)) == "-0.3"
    assert capital("what we own") == "What we own"
    assert capital("") == ""


def test_ma388_ac2_the_stubs_two_countries_by_their_iso_codes() -> None:
    assert COUNTRY_SHORT == {"GB": "UK", "IN": "India"}
    assert COUNTRY_LONG == {"GB": "United Kingdom", "IN": "India"}
