"""Money in words, as members read it (MA-217): an exact port of the web's `formatMoney` (`web/src/lib/formatting/
money.ts`) without its compact form, so the backend writes an amount inside a sentence exactly as the web would ("paid
in £4,175", "₹5,28,00,620").

The amount is rounded once, on its own digits, a half away from zero, to the whole unit or to two places, with no float
anywhere. Rupees group by lakh and crore (12,34,567.00); pounds, dollars and euros by thousands. A rounded zero has no
sign; a gain shows a + only when asked."""

from decimal import ROUND_HALF_UP, Decimal

from mypaisa_agent.domain.money import Currency
from mypaisa_agent.wealth.fx import CURRENCY_SYMBOL
from mypaisa_agent.wealth.rounding import ONE, WIDE

_RUPEE: Currency = "INR"
_LAST_GROUP = 3  # the last group before the point is three digits in every currency
_PLACES = 2


def _group(digits: str, currency: Currency) -> str:
    """Commas into whole digits: before each three for the western currencies; for rupees before the last three and
    then before each two (`money.ts` `grouped`)."""
    if len(digits) <= _LAST_GROUP:
        return digits
    head, last = digits[:-_LAST_GROUP], digits[-_LAST_GROUP:]
    step = 2 if currency == _RUPEE else _LAST_GROUP
    groups: list[str] = []
    while len(head) > step:
        groups.insert(0, head[-step:])
        head = head[:-step]
    return ",".join([head, *groups, last])


def format_money(amount: Decimal, currency: Currency, *, whole: bool = False, signed: bool = False) -> str:
    """`amount` as members read it: "£4,175.00", "₹5,28,00,620" with `whole`, "+£12" with `signed` on a gain, "-£3"
    on a loss. Refuses a number that is not finite."""
    if not amount.is_finite():
        msg = "an amount written is a finite number"
        raise ValueError(msg)
    places = 0 if whole else _PLACES
    units = int(amount.copy_abs().scaleb(places, context=WIDE).quantize(ONE, rounding=ROUND_HALF_UP, context=WIDE))
    digits = str(units).rjust(places + 1, "0")
    integral = _group(digits[: len(digits) - places], currency)
    fraction = f".{digits[-places:]}" if places > 0 else ""
    if units == 0:
        sign = ""
    elif amount.is_signed():
        sign = "-"
    else:
        sign = "+" if signed else ""
    return f"{sign}{CURRENCY_SYMBOL[currency]}{integral}{fraction}"
