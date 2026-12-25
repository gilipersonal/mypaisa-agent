"""Home's small words (MA-388, home-slice-design §6.2), as the stub writes them: dates as the boards write them
(`web/src/lib/stub/dates.ts`: "Wed 2 Dec", "Sat 10 Mar 2029"), the month before a day (`checkins.ts` `monthBefore`),
counts, percentages and rates (`overview.ts` lines 56 to 67). Since MA-217 also Assets' words: a weekday in full
(`assets.ts` `weekdayOf`), a list in words (`record-parts.ts` `listWords`), an ordinal, a measured rate to a fixed
number of places (JavaScript's `Number(x.toFixed(n))`) and units grouped as the stub groups them (`grouped`). Since
MA-481 also how soon a day is ("in 11 weeks") and a record's name in its parts.

A day is ISO text, "YYYY-MM-DD", or a month, "YYYY-MM", which reads as its 1st; anything else is refused. A calendar
day is the same day everywhere: no time zone is read."""

from collections.abc import Mapping, Sequence
from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from typing import NamedTuple

from mypaisa_agent.domain.numbers import decimal_text
from mypaisa_agent.wealth.rounding import WIDE, js_round

WEEKDAYS = ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")  # date.weekday()'s order: Monday is 0
MONTHS = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")
MONTH_NAMES = (
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
)
NUMBER_WORDS = ("no", "one", "two", "three", "four", "five", "six")
# The stub's countries, by ISO 3166-1 code (the seed writes the UK as GB).
COUNTRY_SHORT: Mapping[str, str] = {"GB": "UK", "IN": "India"}
COUNTRY_LONG: Mapping[str, str] = {"GB": "United Kingdom", "IN": "India"}
HUNDRED = Decimal(100)
CENTS = Decimal("0.01")
_DATE_LENGTH = 10
_MONTH_LENGTH = 7
A_YEAR = range(350, 396)  # days ahead that are a year, give or take a fortnight or a month
# How soon a day is: ahead by fewer days than the first, it is counted in this many days each, by this word.
SOON = ((14, Decimal(1), "days"), (90, Decimal(7), "weeks"), (700, Decimal("30.44"), "months"))
YEAR_DAYS = Decimal("365.25")


class NameParts(NamedTuple):
    """A record's name as "what it is · where (…its account's last figures)"."""

    place: str
    what: str | None
    digits: str | None


class DayParts(NamedTuple):
    weekday: str
    day: str
    month: str
    year: str


def _digits(text: str) -> bool:
    return text.isascii() and text.isdigit()


def _on_the_calendar(iso: str) -> date | None:
    try:
        return date.fromisoformat(iso)
    except ValueError:
        return None


def day_of(iso: str) -> date:
    """The calendar day `iso` names: "YYYY-MM-DD", or "YYYY-MM" as its 1st. Anything else is a `ValueError`."""
    shaped = _digits(iso[:4]) and iso[4:5] == "-" and _digits(iso[5:7])
    if len(iso) == _DATE_LENGTH:
        shaped = shaped and iso[7] == "-" and _digits(iso[8:])
    elif len(iso) != _MONTH_LENGTH:
        shaped = False
    day = _on_the_calendar(iso if len(iso) == _DATE_LENGTH else f"{iso}-01") if shaped else None
    if day is None:
        msg = "a day is YYYY-MM-DD, or a month YYYY-MM, on the calendar"
        raise ValueError(msg)
    return day


def day_parts(iso: str) -> DayParts:
    """The parts of the day `iso` names: weekday, day of the month without a leading zero, month, year."""
    day = day_of(iso)
    return DayParts(WEEKDAYS[day.weekday()], str(day.day), MONTHS[day.month - 1], str(day.year))


def day_label(iso: str, with_year: bool = False) -> str:  # noqa: FBT001, FBT002 - the stub's own signature
    """A day as the boards write it: "Wed 2 Dec", or "Sat 10 Mar 2029" with the year."""
    p = day_parts(iso)
    return f"{p.weekday} {p.day} {p.month}{f' {p.year}' if with_year else ''}"


def short_day(iso: str) -> str:
    """A day without its weekday: "30 Apr"."""
    p = day_parts(iso)
    return f"{p.day} {p.month}"


def months_between(frm: str, to: str) -> int:
    """Whole months from one day's month to another's."""
    start, end = day_of(frm), day_of(to)
    return (end.year - start.year) * 12 + (end.month - start.month)


def month_before(iso: str) -> str:
    """The month before a day's, in full: "November" for a day in December."""
    return MONTH_NAMES[(day_of(iso).month + 10) % 12]


def plural(n: int, one: str, many: str | None = None) -> str:
    """A count with its noun: "1 record", "3 records"; `many` where adding an s is wrong."""
    return f"{n} {one if n == 1 else (many if many is not None else f'{one}s')}"


def possessive(name: str) -> str:
    """Whose a thing is: "Northgate\u2019s", and "Fern Partners\u2019" for a name that ends in s."""
    return f"{name}\u2019" if name.endswith("s") else f"{name}\u2019s"


def number_word(n: int) -> str:
    """A small count in words, "no" to "six"; digits beyond."""
    return NUMBER_WORDS[n] if 0 <= n < len(NUMBER_WORDS) else str(n)


def percent_text(a: Decimal, b: Decimal) -> str:
    """`a` of `b` as a whole percentage, a half rounded up: "36%"; "0%" of nothing."""
    if b == 0:
        return "0%"
    return f"{decimal_text(js_round(WIDE.divide(WIDE.multiply(a, HUNDRED), b)))}%"


def rate_pct_text(rate: Decimal | None) -> str:
    """A stored rate (a percentage) as the boards write it: to two places, a half rounded up, trailing zeros dropped:
    "4.39%", "7.6%", "7%"; none is "0%" (`overview.ts` `rate`)."""
    held = (rate if rate is not None else Decimal(0)).quantize(CENTS, rounding=ROUND_HALF_UP, context=WIDE)
    return f"{decimal_text(held)}%"


def tenths_text(tenths: Decimal) -> str:
    """A whole number of tenths as its decimal, one place always shown: 741 is "74.1", 1000 is "100.0"."""
    whole, tenth = divmod(abs(int(tenths)), 10)
    return f"{'-' if tenths < 0 else ''}{whole}.{tenth}"


def capital(text: str) -> str:
    """`text` with its first letter capital."""
    return text[:1].upper() + text[1:]


# ---------- Assets' words (MA-217) ----------

WEEKDAY_LONG: Mapping[str, str] = {
    "Mon": "Monday",
    "Tue": "Tuesday",
    "Wed": "Wednesday",
    "Thu": "Thursday",
    "Fri": "Friday",
    "Sat": "Saturday",
    "Sun": "Sunday",
}
_TEENS = range(11, 14)  # 11th, 12th and 13th, never 11st
_SUFFIXES: Mapping[int, str] = {1: "st", 2: "nd", 3: "rd"}
_GROUP = 3


def weekday_long(iso: str) -> str:
    """A day's weekday in full: "Monday" (`assets.ts` `weekdayOf`)."""
    return WEEKDAY_LONG[day_parts(iso).weekday]


def list_words(items: Sequence[str]) -> str:
    """ "A", "A and B", "A, B and C"; nothing for none (`record-parts.ts` `listWords`)."""
    if len(items) <= 1:
        return items[0] if items else ""
    return f"{', '.join(items[:-1])} and {items[-1]}"


def ordinal(n: int) -> str:
    """A whole number as an ordinal: "1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "112th"."""
    suffix = "th" if abs(n) % 100 in _TEENS else _SUFFIXES.get(abs(n) % 10, "th")
    return f"{n}{suffix}"


def fixed_pct(pct: Decimal, places: int) -> str:
    """A percentage to `places` decimals, a half rounded away from zero, then trailing zeros dropped, as JavaScript's
    `Number(x.toFixed(places))` writes it: 10.6865 to 3 places is "10.687%", 10.0 to 1 place "10%"; a rate that
    rounds to nothing is "0%", never "-0%"."""
    held = pct.quantize(Decimal(1).scaleb(-places), rounding=ROUND_HALF_UP, context=WIDE)
    return f"{decimal_text(held)}%"


def one_place_pct(pct: Decimal) -> str:
    """A measured rate (a percentage) to one place (MA-217 S13): "10.7%", "18.8%", "10%" for 10.0."""
    return fixed_pct(pct, 1)


def places_pct(pct: Decimal, places: int) -> str:
    """A percentage to `places` decimals, a half rounded away from zero, every zero kept: "7.18%", "6.00%", "7.0%"; one
    below nothing has the board's minus sign, U+2212, and one that rounds to nothing no sign (MA-459)."""
    held = pct.quantize(Decimal(1).scaleb(-places), rounding=ROUND_HALF_UP, context=WIDE)
    sign = "\u2212" if held < 0 else ""
    return f"{sign}{held.copy_abs():f}%"


def _thousands(digits: str) -> str:
    groups: list[str] = []
    while len(digits) > _GROUP:
        groups.insert(0, digits[-_GROUP:])
        digits = digits[:-_GROUP]
    return ",".join([digits, *groups])


def grouped_units(units: Decimal) -> str:
    """Units with their thousands grouped and their decimals as written (`record-parts.ts` `grouped`): 6437.512 is
    "6,437.512", 1234.5180 is "1,234.518"."""
    whole, dot, fraction = decimal_text(units).partition(".")
    sign = "-" if whole.startswith("-") else ""
    return f"{sign}{_thousands(whole.removeprefix('-'))}{dot}{fraction}"


def month_of(iso: str) -> str:
    """ "December 2026", the month a day falls in: the heading a long list puts its rows under (MA-465)."""
    return f"{MONTH_NAMES[int(iso[5:7]) - 1]} {iso[:4]}"


def how_soon(days: int) -> str:
    """How soon a day so many days ahead is (MA-481): "in 11 weeks", "in 17 months", "in a year"; "was due" for one gone
    by. Rounded, since the day itself stands beside it."""
    if days < 2:  # noqa: PLR2004 - two days ahead is the first that is counted
        return "was due" if days < 0 else ("today", "tomorrow")[days]
    if days in A_YEAR:
        return "in a year"
    each, word = next(((e, w) for until, e, w in SOON if days < until), (YEAR_DAYS, "years"))
    return f"in {js_round(WIDE.divide(Decimal(days), each))} {word}"


def name_parts(name: str) -> NameParts:
    """A record's name in its parts (MA-481): "1 yr deposit · Lotus Bank (…2041)" is at Lotus Bank, is a 1 yr
    deposit and ends in 2041. A name with nothing on one side of its first dot is its own place."""
    what, _, place = name.partition(" · ")
    if not what or not place:
        what, place = "", name
    rest, _, tail = place.rpartition(" (")
    digits = tail.removesuffix(")").removeprefix("…").removeprefix("...")
    if not rest.strip() or tail not in {f"…{digits})", f"...{digits})"} or not _digits(digits):
        return NameParts(place, what or None, None)
    return NameParts(rest, what or None, f"…{digits}")
