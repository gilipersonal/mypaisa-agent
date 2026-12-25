"""MA-388: Home's small words as the stub writes them (home-slice-design §6.2): dates as the boards write them
(`dates.ts`), the month before a day (`checkins.ts`), counts, percentages and rates (`overview.ts`). MA-217 adds
Assets': a weekday in full, a list in words, an ordinal, a rate to fixed places and units grouped. MA-481 adds how soon
a day is and a name in its parts."""

from decimal import Decimal

import pytest

from mypaisa_agent.wealth.words import (
    COUNTRY_LONG,
    COUNTRY_SHORT,
    capital,
    day_label,
    day_of,
    day_parts,
    fixed_pct,
    grouped_units,
    how_soon,
    list_words,
    month_before,
    months_between,
    name_parts,
    number_word,
    one_place_pct,
    ordinal,
    percent_text,
    plural,
    rate_pct_text,
    short_day,
    tenths_text,
    weekday_long,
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


# ---------- MA-217: Assets' words ----------


def test_ma217_ac4_a_weekday_in_full() -> None:
    assert weekday_long("2026-12-01") == "Tuesday"
    assert weekday_long("2026-10-23") == "Friday"
    assert [weekday_long(f"2026-11-{d:02d}") for d in range(16, 23)] == [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
    ]


def test_ma217_ac4_a_list_in_words() -> None:
    assert list_words([]) == ""
    assert list_words(["the PPF"]) == "the PPF"
    assert list_words(["29 investments", "the PPF"]) == "29 investments and the PPF"
    assert list_words(["29 investments", "the PPF", "the SIPP"]) == "29 investments, the PPF and the SIPP"


def test_ma217_s19_a_day_of_the_month_is_a_true_ordinal() -> None:
    assert [ordinal(n) for n in (1, 2, 3, 4, 10, 11, 12, 13, 21, 22, 23, 31, 101, 111, 112)] == [
        "1st",
        "2nd",
        "3rd",
        "4th",
        "10th",
        "11th",
        "12th",
        "13th",
        "21st",
        "22nd",
        "23rd",
        "31st",
        "101st",
        "111th",
        "112th",
    ]


def test_ma217_s13_a_measured_rate_to_one_place_as_javascript_writes_it() -> None:
    assert one_place_pct(Decimal("10.6868771881741684959699704600092955")) == "10.7%"
    assert one_place_pct(Decimal("18.789026889018374")) == "18.8%"
    assert one_place_pct(Decimal("10.04")) == "10%"
    assert one_place_pct(Decimal("10.05")) == "10.1%"
    assert one_place_pct(Decimal("-5.25")) == "-5.3%"  # toFixed rounds a half away from zero
    assert one_place_pct(Decimal("-0.04")) == "0%"  # Number("-0.0") is -0, written "0"


def test_ma217_ac4_a_newton_step_to_three_places() -> None:
    assert fixed_pct(Decimal(8), 3) == "8%"
    assert fixed_pct(Decimal("10.6865"), 3) == "10.687%"
    assert fixed_pct(Decimal("17.5150004"), 3) == "17.515%"
    assert fixed_pct(Decimal("74.51"), 2) == "74.51%"


def test_ma217_ac4_units_are_grouped_with_their_decimals_as_written() -> None:
    assert grouped_units(Decimal("6437.512")) == "6,437.512"
    assert grouped_units(Decimal("1234.5180")) == "1,234.518"
    assert grouped_units(Decimal("0.4983")) == "0.4983"
    assert grouped_units(Decimal(1000000)) == "1,000,000"
    assert grouped_units(Decimal(-1234)) == "-1,234"
    assert grouped_units(Decimal(999)) == "999"


# ---------- how soon a day is, and a name in its parts (MA-481) ----------


@pytest.mark.parametrize(
    ("days", "words"),
    [
        (-400, "was due"),
        (-1, "was due"),
        (0, "today"),
        (1, "tomorrow"),
        (2, "in 2 days"),
        (13, "in 13 days"),
        (14, "in 2 weeks"),
        (17, "in 2 weeks"),
        (18, "in 3 weeks"),
        (78, "in 11 weeks"),
        (89, "in 13 weeks"),
        (90, "in 3 months"),
        (349, "in 11 months"),
        (350, "in a year"),
        (395, "in a year"),
        (396, "in 13 months"),
        (523, "in 17 months"),
        (699, "in 23 months"),
        (700, "in 2 years"),
        (3650, "in 10 years"),
    ],
)
def test_ma481_ac1_how_soon_a_day_is_in_words(days: int, words: str) -> None:
    assert how_soon(days) == words


@pytest.mark.parametrize(
    ("name", "place", "what", "digits"),
    [
        ("1 yr deposit · Lotus Bank, Park Road (…2041)", "Lotus Bank, Park Road", "1 yr deposit", "…2041"),
        ("1 yr deposit · Lotus Bank, Park Road (...2041)", "Lotus Bank, Park Road", "1 yr deposit", "…2041"),
        ("Fixed-rate saver · Northgate", "Northgate", "Fixed-rate saver", None),
        ("Bond · Northgate · joint", "Northgate · joint", "Bond", None),
        ("Post Office term deposit", "Post Office term deposit", None, None),
        ("Lake View (…7310)", "Lake View", None, "…7310"),
        ("Deposit 5 yr (6.7%) · Lotus Bank", "Lotus Bank", "Deposit 5 yr (6.7%)", None),
        ("Deposit · Lotus Bank (6.7%)", "Lotus Bank (6.7%)", "Deposit", None),
        (" · Lotus Bank", " · Lotus Bank", None, None),
        ("Deposit · ", "Deposit · ", None, None),
        ("Deposit · (…2041)", "(…2041)", "Deposit", None),
        ("(…2041)", "(…2041)", None, None),
        ("", "", None, None),
    ],
)
def test_ma481_ac1_a_name_in_its_parts(name: str, place: str, what: str | None, digits: str | None) -> None:
    assert name_parts(name) == (place, what, digits)
