"""The household's own settings: its HOUSEHOLD item (ARCHITECTURE §4.1, MA-110).

Today they are the growth rates a record's kind falls back on when its records hold nothing better
(home-slice-design §12): each a percentage a year, from 0 to 100. The seed writes them, once, through the write service.
The Portfolio's other fields (§4.1) are not in this item yet: no code writes them."""

from decimal import Decimal

from pydantic import Field, field_validator

from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.kinds import MAX_RATE, storable


class HouseholdSettings(DomainModel):
    """`default_growth_pct` is the rate for a kind growing `xirr_or_default` whose record has no dated flow;
    `property_cagr_pct` the rate for a kind growing `valuation_cagr` (`domain/kinds.py`'s `GrowthMethod`)."""

    default_growth_pct: Decimal = Field(ge=0, le=MAX_RATE)
    property_cagr_pct: Decimal = Field(ge=0, le=MAX_RATE)

    @field_validator("default_growth_pct", "property_cagr_pct")
    @classmethod
    def _storable(cls, rate: Decimal) -> Decimal:
        if not storable(rate):
            msg = "a rate has at most 38 significant digits, in the range the table stores"
            raise ValueError(msg)
        return rate
