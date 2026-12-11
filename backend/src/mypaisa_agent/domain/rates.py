"""The day's reference rates the household's figures are at (MA-388, home-slice-design §5).

One item per day in the household's own partition (`FX#<day>`), written by the seed as the system with its audit row
(`entity: rates`). Each rate is how many units of a currency make £1; the pound's own is 1. The seed takes them from
a figure file's `fx` (GBPINR, GBPUSD, GBPEUR). Planned (MA-22, H3): ECB's own daily series."""

from datetime import date
from decimal import Decimal
from typing import get_args

from pydantic import Field, field_validator

from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.kinds import MAX_TEXT, storable
from mypaisa_agent.domain.money import Currency

CURRENCY_ORDER: tuple[Currency, ...] = get_args(Currency)  # GBP, INR, USD, EUR: the order rates are written in
CURRENCIES: frozenset[Currency] = frozenset(CURRENCY_ORDER)
POUND: Currency = "GBP"


class DayRates(DomainModel):
    """`day` is the reference day (household-v5's `fx.as_of`); `per_pound` the units of each currency to £1, every
    currency named once and the pound's exactly 1; `source` where the rates came from (`fx.source`); `prices_close` the
    close the figures are at (household-v5's `clock.prices_as_of`), when known."""

    day: date
    per_pound: dict[Currency, Decimal]
    source: str = Field(min_length=1, max_length=MAX_TEXT)
    prices_close: date | None = None

    @field_validator("per_pound")
    @classmethod
    def _every_currency_once(cls, per_pound: dict[Currency, Decimal]) -> dict[Currency, Decimal]:
        if frozenset(per_pound) != CURRENCIES:
            msg = f"the rates name exactly {', '.join(sorted(CURRENCIES))}"
            raise ValueError(msg)
        for ccy, rate in per_pound.items():
            if not rate.is_finite() or rate <= 0:
                msg = f"the {ccy} rate is a number above 0"
                raise ValueError(msg)
            if not storable(rate):
                msg = f"the {ccy} rate has at most 38 significant digits, in the range the table stores"
                raise ValueError(msg)
        if per_pound[POUND] != 1:
            msg = "the pound's rate to the pound is 1"
            raise ValueError(msg)
        return per_pound
