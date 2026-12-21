"""Money from one currency into another at the day's rates (MA-388, home-slice-design §6.1), as the web converts it
(`web/src/lib/formatting/fx.ts`, `web/src/lib/stub/sums.ts` `toGbp`).

`convert` is one exact fraction of whole numbers, rounded once, half away from zero: a figure is never rounded twice.
`to_gbp` is the unrounded pound value a sum is made of, in `WIDE`. A rate is how many units of a currency make £1."""

from collections.abc import Mapping
from decimal import Decimal

from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.numbers import decimal_text
from mypaisa_agent.domain.rates import POUND, DayRates
from mypaisa_agent.wealth.rounding import WIDE

CURRENCY_SYMBOL: Mapping[Currency, str] = {"GBP": "£", "INR": "₹", "USD": "$", "EUR": "€"}
# A currency's name in a sentence, (many, one): "in rupees", "a euro rate" (`web/src/lib/stub/rates.ts` MONEY_WORDS).
MONEY_WORDS: Mapping[Currency, tuple[str, str]] = {
    "GBP": ("pounds", "pound"),
    "INR": ("rupees", "rupee"),
    "USD": ("dollars", "dollar"),
    "EUR": ("euros", "euro"),
}


def to_gbp(amount: Decimal, ccy: Currency, rates: DayRates) -> Decimal:
    """`amount` of `ccy` in pounds at the day's rate, unrounded (`sums.ts` `toGbp`)."""
    return amount if ccy == POUND else WIDE.divide(amount, rates.per_pound[ccy])


def in_head(value: Decimal, ccy: Currency, head: Currency, rates: DayRates) -> Decimal:
    """An amount of a record's own currency in the head's: as it is, or through the pound, never rounded here."""
    if ccy == head:
        return value
    return WIDE.multiply(to_gbp(value, ccy, rates), rates.per_pound[head])


def _fraction(value: Decimal) -> tuple[int, int]:
    """`value` as an exact fraction of whole numbers, (numerator, denominator above 0)."""
    if not value.is_finite():
        msg = "a figure converted is a finite number"
        raise ValueError(msg)
    return value.as_integer_ratio()


def _rate(rates: DayRates, ccy: Currency) -> tuple[int, int]:
    numerator, denominator = _fraction(rates.per_pound[ccy])
    if numerator <= 0:
        msg = f"no rate for {ccy}"
        raise ValueError(msg)
    return numerator, denominator


def convert(amount: Decimal, frm: Currency, to: Currency, rates: DayRates, places: int = 0) -> Decimal:
    """`amount` of `frm` in `to` at the day's rates, rounded once to `places` decimals, half away from zero
    (`fx.ts` `convert`): £859,224 at €1.17 is €1,005,292."""
    a_n, a_d = _fraction(amount)
    t_n, t_d = _rate(rates, to)
    f_n, f_d = _rate(rates, frm)
    # amount x (to a pound) / (from a pound), as one fraction scaled to the places kept
    num = a_n * t_n * f_d * 10**places
    den = a_d * t_d * f_n
    negative = num < 0
    units = (2 * abs(num) + den) // (2 * den)
    digits = str(units).rjust(places + 1, "0")
    body = f"{digits[:-places]}.{digits[-places:]}" if places > 0 else digits
    return Decimal(f"-{body}" if negative and units != 0 else body)


def rate_text(to: Currency, rates: DayRates) -> str:
    """What a pound buys, to two places at least (`fx.ts` `rateText`): "₹110.18", "$1.2485", "£1.00"."""
    whole, _, part = decimal_text(rates.per_pound[to]).partition(".")
    return f"{CURRENCY_SYMBOL[to]}{whole}.{part.ljust(2, '0')}"


def rate_pair(to: Currency, rates: DayRates) -> str:
    """The rate as the hero writes it (`fx.ts` `ratePair`): "£1 = ₹110.18"."""
    return f"{CURRENCY_SYMBOL[POUND]}1 = {rate_text(to, rates)}"
