"""A record's two tags (MA-491; docs/backend/asset-page-design.md §2): whether it can be moved, how soon it is money.
The one rule for both: the page's three totals and the overview's liquidity card read it too, so a tag always finds the
records its card counts. Pure: imports only the domain and the words."""

from collections.abc import Mapping, Sequence
from decimal import Decimal
from typing import Final, Literal, NamedTuple

from mypaisa_agent.domain.assets import LiquidityId, NatureId, Tags
from mypaisa_agent.domain.home import Holding
from mypaisa_agent.domain.kinds import EventType, Liquidity
from mypaisa_agent.domain.money import Money
from mypaisa_agent.domain.numbers import decimal_text
from mypaisa_agent.domain.records import Event, RecordStatus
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
# How a record that is over says so, on its tag and under its title.
ENDED: Final[Mapping[RecordStatus, tuple[str, str]]] = {
    RecordStatus.CLOSED: ("closed", "It is closed."),
    RecordStatus.SOLD: ("sold", "It was sold."),
}
NATURES: Final[tuple[NatureId, ...]] = ("immovable", "movable")
# The three totals the cards show, and the words each holds. A matured record is liquid: it is money now.
SIDE_OF: Final[Mapping[LiquidityId, CardTotal]] = {
    "liquid": "liquid",
    "marketable": "liquid",
    "fixed_term": "fixed",
    "locked_in": "locked",
    "illiquid": "locked",
}


def is_put_in_at_once(holding: Holding) -> bool:
    """Whether what went in, with no payment of it on record, did so on the day it opened: a deposit's principal. A
    total put in, a policy's and a PPF's may have gone in over years."""
    return not isinstance(holding.state.attrs.get("invested"), Money) and holding.record.kind not in HELD_KINDS


def ended_of(holding: Holding) -> str | None:
    """How a record that is over is said, "closed" or "sold"; None for one that is open or has matured."""
    return ENDED[holding.state.status][0] if holding.state.status in ENDED else None


def ended_on(holding: Holding, events: Sequence[Event]) -> str | None:
    """The day a record was closed or sold: its closure's own, or with none on record the last day it had a figure."""
    if ended_of(holding) is None:
        return None
    closed = [e.effective_date for e in events if e.type is EventType.CLOSURE]
    return (closed[-1] if closed else holding.state.as_of).isoformat()


def ran_until(holding: Holding, events: Sequence[Event], today: str) -> str:
    """The last day a record ran: today, or the day it was closed or sold. Nothing is paid out and no interest is added
    after it."""
    return min(today, ended_on(holding, events) or today)


def ended_early(holding: Holding, events: Sequence[Event]) -> bool:
    """Whether a record was closed or sold before the day it was to mature, so that it never did, whatever day it is
    read on. One that somebody said had matured did."""
    ended, matures = ended_on(holding, events), holding.state.attrs.get("maturity_date")
    if ended is None or not isinstance(matures, str) or any(e.type is EventType.MATURITY for e in events):
        return False
    return ended < matures


def was_due(holding: Holding, today: str) -> bool:
    """Whether the record's day has gone by with nobody saying it matured, or that it was closed or sold: nothing is
    moved until someone says where the money went. On the day itself it has not."""
    day = holding.state.attrs.get("maturity_date")
    return holding.state.status is RecordStatus.OPEN and isinstance(day, str) and day < today


def tags_of(holding: Holding, today: str) -> Tags:
    """The record's nature and liquidity on the household's day `today`, with the day or the age it waits for when one
    is on record. One that is over keeps its two words and names no day to come."""
    tags = _by_kind(holding, today)
    if holding.state.status not in ENDED:
        return tags
    when, says = ENDED[holding.state.status]
    return tags.model_copy(update={"when": when, "says": says})


def _by_kind(holding: Holding, today: str) -> Tags:  # noqa: PLR0911 - one return per row of the design's table, in its order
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
    if was_due(holding, today):
        liquidity = "locked_in" if record.kind in HELD_KINDS else "fixed_term"
        says = f"Its day was {day_label(day, with_year=True)}. Nobody has said where the money went."
        return Tags(nature="movable", liquidity=liquidity, when=f"was due {p.day} {p.month} {p.year}", says=says)
    says = f"Pays on {day_label(day, with_year=True)}"
    if record.kind in HELD_KINDS:
        until = f"until {p.month} {p.year}"
        return Tags(nature="movable", liquidity="locked_in", when=until, says=f"{says}, not before.")
    return Tags(nature="movable", liquidity="fixed_term", when=f"{p.day} {p.month} {p.year}", says=f"{says}.")


def side_of(holding: Holding, today: str) -> CardTotal:
    """Which of the cards' three totals the record counts in on the household's day `today`."""
    return SIDE_OF[tags_of(holding, today).liquidity]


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
