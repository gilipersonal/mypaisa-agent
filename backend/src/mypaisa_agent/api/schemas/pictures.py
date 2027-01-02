"""An asset's picture on the wire (MA-489): the domain's own shapes (`domain/pictures.py` says what each field and key
means), camelCase, an amount a decimal string, a length a number from 0 to 1. As in `assets.py`, an optional field
is left out and never null, a flag is present only when true, and an empty list of a picture is left out."""

from collections.abc import Mapping
from decimal import Decimal
from typing import Annotated, Literal, cast

from pydantic import Field
from pydantic.json_schema import SkipJsonSchema

from mypaisa_agent.api.schemas.bits import (
    Bit,
    Change,
    GapAsk,
    RowSource,
    ask_out,
    bit_out,
    change_out,
    fig_out,
    place_out,
    source_or_none,
)
from mypaisa_agent.api.schemas.wealth import Fig, RecordEdit, Wire, edit_out
from mypaisa_agent.domain import assets as d
from mypaisa_agent.domain import overview as o
from mypaisa_agent.domain import pictures as p
from mypaisa_agent.domain.base import DomainModel

# ---------- what is round it ----------


class PicSay(Wire):
    key: str
    text: list[Bit]
    apart: Literal[True] | SkipJsonSchema[None] = None
    quiet: list[Bit] | SkipJsonSchema[None] = None


class PicFact(Wire):
    id: str
    label: str
    fig: Fig | SkipJsonSchema[None] = None
    text: str | SkipJsonSchema[None] = None
    change: Change | SkipJsonSchema[None] = None
    sub: list[Bit] | SkipJsonSchema[None] = None
    lights: list[str] | SkipJsonSchema[None] = None
    counts: Literal[True] | SkipJsonSchema[None] = None
    rate: Literal[True] | SkipJsonSchema[None] = None
    drawn: Literal[True] | SkipJsonSchema[None] = None
    apart: Literal[True] | SkipJsonSchema[None] = None
    edit: RecordEdit | SkipJsonSchema[None] = None
    source: RowSource | SkipJsonSchema[None] = None
    href: str | SkipJsonSchema[None] = None


class PicSum(Wire):
    key: str
    label: str
    fig: Fig
    sign: Literal["+", "\u2212", "="] | SkipJsonSchema[None] = None


class PicNote(Wire):
    label: str
    title: str
    text: list[Bit]


class PicOwner(Wire):
    name: str
    share: float
    fig: Fig


# ---------- the drawings ----------


class FlatDraw(Wire):
    kind: Literal["flat"]
    owned: float | SkipJsonSchema[None] = None
    owed: float | SkipJsonSchema[None] = None
    owners: list[PicOwner]
    drawn: float | SkipJsonSchema[None] = None
    handover: str | SkipJsonSchema[None] = None
    months: int | SkipJsonSchema[None] = None
    done: Fig | SkipJsonSchema[None] = None


class PicValue(Wire):
    day: str
    label: str
    fig: Fig
    y: float
    bought: Literal[True] | SkipJsonSchema[None] = None


class HomeDraw(Wire):
    kind: Literal["home"]
    owned: float | SkipJsonSchema[None] = None
    owed: float | SkipJsonSchema[None] = None
    put_y: float | SkipJsonSchema[None] = None
    owners: list[PicOwner]
    values: list[PicValue]
    due: str | SkipJsonSchema[None] = None


class SliceDraw(Wire):
    kind: Literal["slice"]
    share: float
    of: str
    total: Fig
    count: int
    others: Fig | SkipJsonSchema[None] = None
    owners: list[PicOwner]
    taken: str | SkipJsonSchema[None] = None
    taken_label: str | SkipJsonSchema[None] = None
    pieces: list[str] | SkipJsonSchema[None] = None


class PicStep(Wire):
    day: str
    label: str
    added: Fig
    value: Fig
    y: float
    done: Literal[True] | SkipJsonSchema[None] = None


class StepsDraw(Wire):
    kind: Literal["steps"]
    put_y: float | SkipJsonSchema[None] = None
    steps: list[PicStep]
    years: list[Fig] | SkipJsonSchema[None] = None
    gone: int
    days: int


class PicDay(Wire):
    day: str
    label: str
    what: Literal["payout", "premium", "credit", "year", "end"]
    done: Literal[True] | SkipJsonSchema[None] = None


class PayoutsDraw(Wire):
    kind: Literal["payouts"]
    leaves: list[PicDay]
    paid: int
    next: int | SkipJsonSchema[None] = None


class TermDraw(Wire):
    kind: Literal["term"]
    scheme: Literal["endowment", "ulip", "ppf", "certificate", "other"]
    now_y: float | SkipJsonSchema[None] = None
    cover_y: float | SkipJsonSchema[None] = None
    end_y: float | SkipJsonSchema[None] = None
    days: list[PicDay] | SkipJsonSchema[None] = None
    since: int | SkipJsonSchema[None] = None
    counted: bool
    given_up: Literal[True] | SkipJsonSchema[None] = None


class HoldingDraw(Wire):
    kind: Literal["holding"]
    held: str
    noun: str
    price: Fig
    price_y: float | SkipJsonSchema[None] = None
    put: Fig | SkipJsonSchema[None] = None
    put_y: float | SkipJsonSchema[None] = None
    up: bool | SkipJsonSchema[None] = None


class PicMonth(Wire):
    day: str
    label: str
    paid_in: Fig
    worth: Fig
    in_y: float
    y: float


class PlanDraw(Wire):
    kind: Literal["plan"]
    months: list[PicMonth]
    count: int


class GraphCol(Wire):
    key: Literal["then", "in", "out", "gain", "now"]
    label: str
    fig: Fig
    good: bool | SkipJsonSchema[None] = None
    low: float
    high: float


class GraphRead(Wire):
    range: str
    day: str | SkipJsonSchema[None] = None
    cols: list[GraphCol]


class GraphYear(Wire):
    label: str
    change: Change
    y: float


class GraphDraw(Wire):
    kind: Literal["graph"]
    of: Literal["account", "pension"]
    reads: list[GraphRead]
    years: list[GraphYear] | SkipJsonSchema[None] = None


type Drawing = Annotated[
    FlatDraw | HomeDraw | SliceDraw | StepsDraw | PayoutsDraw | TermDraw | HoldingDraw | PlanDraw | GraphDraw,
    Field(discriminator="kind"),
]


# ---------- through time (MA-501) ----------


class TimePair(Wire):
    key: str
    label: str
    fig: Fig | SkipJsonSchema[None] = None
    text: str | SkipJsonSchema[None] = None
    tone: Literal["own", "owed", "in", "grew", "up", "down"] | SkipJsonSchema[None] = None
    apart: Literal[True] | SkipJsonSchema[None] = None


class TimeStop(Wire):
    id: str
    mark: Literal[
        "bought",
        "value",
        "opened",
        "interest",
        "payout",
        "premium",
        "credit",
        "year",
        "payment",
        "balance",
        "price",
        "handover",
        "unlock",
        "end",
    ]
    name: str
    label: str
    short: str
    day: str | SkipJsonSchema[None] = None
    done: Literal[True] | SkipJsonSchema[None] = None
    fig: Fig | SkipJsonSchema[None] = None
    about: Literal[True] | SkipJsonSchema[None] = None
    text: list[Bit]
    quiet: list[Bit] | SkipJsonSchema[None] = None
    pairs: list[TimePair] | SkipJsonSchema[None] = None
    at: float
    size: float | SkipJsonSchema[None] = None
    line: float | SkipJsonSchema[None] = None
    gone: float | SkipJsonSchema[None] = None
    lights: list[str] | SkipJsonSchema[None] = None


class TimeFlow(Wire):
    day: str
    at: float
    way: Literal["in", "out", "fee"]


class Timeline(Wire):
    shows: Literal["owed", "gain", "coins", "term", "plain"]
    here: int
    today: float
    stops: list[TimeStop]
    flows: list[TimeFlow] | SkipJsonSchema[None] = None
    share: SliceDraw | SkipJsonSchema[None] = None


class Picture(Wire):
    today: str
    rest: list[Bit]
    quiet: list[Bit] | SkipJsonSchema[None] = None
    says: list[PicSay] | SkipJsonSchema[None] = None
    facts: list[PicFact] | SkipJsonSchema[None] = None
    sums: list[PicSum] | SkipJsonSchema[None] = None
    asks: list[GapAsk] | SkipJsonSchema[None] = None
    notes: list[PicNote] | SkipJsonSchema[None] = None
    event: str | SkipJsonSchema[None] = None
    draw: Drawing | SkipJsonSchema[None] = None
    time: Timeline | SkipJsonSchema[None] = None


# ---------- from the domain's picture ----------

WIRES: Mapping[type[DomainModel], type[Wire]] = {
    p.PicSay: PicSay,
    p.PicFact: PicFact,
    p.PicSum: PicSum,
    p.PicNote: PicNote,
    p.PicOwner: PicOwner,
    p.FlatDraw: FlatDraw,
    p.PicValue: PicValue,
    p.HomeDraw: HomeDraw,
    p.SliceDraw: SliceDraw,
    p.PicStep: PicStep,
    p.StepsDraw: StepsDraw,
    p.PicDay: PicDay,
    p.PayoutsDraw: PayoutsDraw,
    p.TermDraw: TermDraw,
    p.HoldingDraw: HoldingDraw,
    p.PicMonth: PicMonth,
    p.PlanDraw: PlanDraw,
    p.GraphCol: GraphCol,
    p.GraphRead: GraphRead,
    p.GraphYear: GraphYear,
    p.GraphDraw: GraphDraw,
    p.TimePair: TimePair,
    p.TimeStop: TimeStop,
    p.TimeFlow: TimeFlow,
    p.Timeline: Timeline,
    p.Picture: Picture,
}


def _is_unsaid(sent: object, unless_said: object) -> bool:
    """An empty list, or a flag that is down as it is unless said. A nought is a value, and so is a "no" where nothing
    could have been said."""
    return sent == [] or (sent is False and unless_said is False)


def _wire(value: object) -> object:  # noqa: PLR0911 - one return per kind of value
    match value:
        case o.Fig():
            return fig_out(value)
        case d.Bit():
            return bit_out(value)
        case d.Change():
            return change_out(value)
        case d.GapAsk():
            return ask_out(value)
        case d.RowSource():
            return source_or_none(value)
        case o.RecordEdit():
            return edit_out(value)
        case DomainModel():
            wire = WIRES[type(value)]
            fields = type(value).model_fields
            kept = {name: _wire(getattr(value, name)) for name in fields}
            optional = {n for n, f in wire.model_fields.items() if not f.is_required()}
            return wire.model_validate(
                {n: v for n, v in kept.items() if n not in optional or not _is_unsaid(v, fields[n].default)}
            )
        case Decimal():
            return place_out(value)
        case tuple():
            return [_wire(x) for x in cast("tuple[object, ...]", value)]
        case _:
            return value


def picture_out(picture: p.Picture) -> Picture:
    return cast("Picture", _wire(picture))
