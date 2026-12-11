"""Home's small words (MA-388, home-slice-design §6.2), as the stub writes them: dates as the boards write them
(`web/src/lib/stub/dates.ts`: "Wed 2 Dec", "Sat 10 Mar 2029"), the month before a day (`checkins.ts` `monthBefore`),
counts, percentages and rates (`overview.ts` lines 56 to 67).

A day is ISO text, "YYYY-MM-DD", or a month, "YYYY-MM", which reads as its 1st; anything else is refused. A calendar
day is the same day everywhere: no time zone is read."""

from collections.abc import Mapping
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
