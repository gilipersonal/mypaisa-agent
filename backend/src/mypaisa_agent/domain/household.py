"""The household's own settings: its HOUSEHOLD item (ARCHITECTURE §4.1, MA-110).

Today they are the growth rates a record's kind falls back on when its records hold nothing better
(home-slice-design §12): each a percentage a year, from 0 to 100. The seed writes them, once, through the write service.
The Portfolio's other fields (§4.1) are not in this item yet: no code writes them.

Since MA-417 (docs/backend/auth-design.md §5.2, §6.4) the item also says what the household was seeded from:
`household-v5`, the made-up household, or `owner`, the owner's own figures. The laptop's stub sign-in starts only on a
table whose household says `household-v5`; an item written before has none, and reads back with none, which the stub
refuses."""

from decimal import Decimal
from enum import StrEnum

from pydantic import Field, field_validator

from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.kinds import MAX_RATE, storable


class SeededFrom(StrEnum):
    """What the seed wrote a household from (MA-110, MA-417): the made-up household-v5, or the owner's own figures."""

    HOUSEHOLD_V5 = "household-v5"
    OWNER = "owner"


class HouseholdSettings(DomainModel):
    """`default_growth_pct` is the rate for a kind growing `xirr_or_default` whose record has no dated flow;
    `property_cagr_pct` the rate for a kind growing `valuation_cagr` (`domain/kinds.py`'s `GrowthMethod`).
    `seeded_from` is the seed's marker (MA-417); `None` on an item written before it."""

    default_growth_pct: Decimal = Field(ge=0, le=MAX_RATE)
    property_cagr_pct: Decimal = Field(ge=0, le=MAX_RATE)
    seeded_from: SeededFrom | None = None

    @field_validator("default_growth_pct", "property_cagr_pct")
    @classmethod
    def _storable(cls, rate: Decimal) -> Decimal:
        if not storable(rate):
            msg = "a rate has at most 38 significant digits, in the range the table stores"
            raise ValueError(msg)
        return rate
