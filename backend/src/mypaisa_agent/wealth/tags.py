"""A record's two tags (MA-491; docs/backend/asset-page-design.md §2): whether it can be moved, how soon it is money.
The one rule for both: the page's three totals and Home's card read it too, so a tag always finds the records its card
counts. Pure: imports only the domain and the words."""

from collections.abc import Mapping, Sequence
from decimal import Decimal
from typing import Final, Literal, NamedTuple

from mypaisa_agent.domain.assets import LiquidityId, NatureId, Tags
from mypaisa_agent.domain.home import Holding
from mypaisa_agent.domain.kinds import Liquidity
from mypaisa_agent.domain.numbers import decimal_text
from mypaisa_agent.domain.records import RecordStatus
from mypaisa_agent.wealth.valuation import PENSIONS
from mypaisa_agent.wealth.words import day_label, day_parts

type CardTotal = Literal["liquid", "fixed", "locked"]

PROPERTY: Final = "property"  # a class of kinds, and the kind that is a finished home
INVESTMENTS: Final = "investments"
PPF: Final = "ppf"
POLICIES: Final = frozenset({"endowment", "ulip"})
# What cannot be taken at will although it has a day: a PPF's and a policy's money is held to it by its own rules.
HELD_KINDS: Final = POLICIES | {PPF}
NO_DATE: Final = "no date"
NO_DAY: Final = "No date is on record, so it counts as locked."
LIQUIDITIES: Final[tuple[LiquidityId, ...]] = ("liquid", "marketable", "fixed_term", "locked_in", "illiquid")
NATURES: Final[tuple[NatureId, ...]] = ("immovable", "movable")
# The three totals the cards show, and the words each holds. A matured record is liquid: it is money now.
SIDE_OF: Final[Mapping[LiquidityId, CardTotal]] = {
    "liquid": "liquid",
    "marketable": "liquid",
    "fixed_term": "fixed",
    "locked_in": "locked",
    "illiquid": "locked",
}


def tags_of(holding: Holding) -> Tags:  # noqa: PLR0911 - one return per row of the design's table, in its order
    """The record's nature and liquidity, with the day or the age it waits for when one is on record."""
    grouping, record = holding.spec.grouping.class_name, holding.record
    if grouping == PROPERTY:
        return Tags(nature="immovable", liquidity="illiquid")
    if holding.state.status is RecordStatus.MATURED:
        return Tags(nature="movable", liquidity="liquid", when="matured", says="It has matured, so it is cash now.")
    if record.liquidity is Liquidity.LIQUID:
        return Tags(nature="movable", liquidity="marketable" if grouping == INVESTMENTS else "liquid")
    age = holding.state.attrs.get("unlocks_at")
    if grouping == PENSIONS or isinstance(age, Decimal):
        if not isinstance(age, Decimal):
            return Tags(nature="movable", liquidity="locked_in", when=NO_DATE, says="No age is on record.")
        until = decimal_text(age)
        return Tags(nature="movable", liquidity="locked_in", when=f"until {until}", says=f"Opens at {until}.")
    day = holding.state.attrs.get("maturity_date")
    if not isinstance(day, str):
        if record.liquidity is Liquidity.LOCKED or record.kind in HELD_KINDS:
            return Tags(nature="movable", liquidity="locked_in", when=NO_DATE, says=NO_DAY)
        return Tags(nature="movable", liquidity="fixed_term", when=NO_DATE, says="No date is on record.")
    p = day_parts(day)
    says = f"Pays on {day_label(day, with_year=True)}"
    if record.kind in HELD_KINDS:
        until = f"until {p.month} {p.year}"
        return Tags(nature="movable", liquidity="locked_in", when=until, says=f"{says}, not before.")
    return Tags(nature="movable", liquidity="fixed_term", when=f"{p.day} {p.month} {p.year}", says=f"{says}.")


def side_of(holding: Holding) -> CardTotal:
    """Which of the cards' three totals the record counts in."""
    return SIDE_OF[tags_of(holding).liquidity]


class Named(NamedTuple):
    """How many of the locked records are of each sort the cards name."""

    homes: int
    pensions: int
    policies: int
    ppfs: int


def named_of(locked: Sequence[Holding]) -> Named:
    """The homes, pensions, policies and PPFs among the locked records. A flat being built is none of them, nor is a
    deposit with no day on record."""
    kinds = [x.record.kind for x in locked]
    return Named(
        homes=kinds.count(PROPERTY),
        pensions=sum(1 for x in locked if isinstance(x.state.attrs.get("unlocks_at"), Decimal)),
        policies=sum(1 for kind in kinds if kind in POLICIES),
        ppfs=kinds.count(PPF),
    )
