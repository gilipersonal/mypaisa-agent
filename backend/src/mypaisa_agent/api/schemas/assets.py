"""Assets' documents on the wire (MA-217, home-slice-design §12): `AssetsPage` and `RecordSheet`, as the web's types
name them (`web/src/lib/wealth/records.ts`), so the generated client reads `components['schemas']['AssetsPage']` where
the web expects its own `AssetsPage`, with no cast.

As Home's (`api/schemas/wealth.py`): the wire is the web's camelCase; a ratio and a chart's place are JSON numbers; an
optional field is omitted, never null, and its schema is not nullable, so the generated TypeScript is `field?: T`.
`missing`, `masked` and `strong` are present only when true. An amount is a decimal string: a whole amount as
`decimal_text` writes it ("4175"), a price or NAV to its 2 places ("87.30"), as is an MIS payout with paise (MA-450);
any other amount is a fault of the composer and is refused, never rounded here. Built from the domain's documents
(`domain/assets.py`, `domain/asset_sheet.py`) by the `*_out` functions below, so the API can change without the
domain."""

from decimal import Decimal
from typing import Annotated, Literal

from pydantic import Field
from pydantic.json_schema import SkipJsonSchema

from mypaisa_agent.api.schemas.bits import (
    Bit,
    Change,
    GapAsk,
    GroupTone,
    KindId,
    LiquidityId,
    NatureId,
    RowSource,
    Tags,
    ask_out,
    bit_out,
    bits_or_none,
    bits_out,
    change_out,
    changed,
    fig_or_none,
    fig_out,
    place_out,
    source_or_none,
    tags_out,
    true_or_none,
)
from mypaisa_agent.api.schemas.isles import Isles, isles_out
from mypaisa_agent.api.schemas.pictures import Picture, picture_out
from mypaisa_agent.api.schemas.wealth import Fig, RecordEdit, Wire, edit_out
from mypaisa_agent.domain import asset_sheet as s
from mypaisa_agent.domain import assets as d
from mypaisa_agent.domain.bits import AssetWhat, Form
from mypaisa_agent.domain.money import Currency

type PaymentWay = Literal["in", "out", "fee"]
type XirrMethod = Literal["xirr", "valuation_xirr", "default"]


# ---------- an XIRR and how it was worked out (2c) ----------


class RecChip(Wire):
    tone: Literal["pause", "add", "neutral", "liquid", "hold"]
    icon: str | SkipJsonSchema[None] = None
    text: str
    hidden: str | SkipJsonSchema[None] = None


class XirrMark(Wire):
    method: XirrMethod
    text: str
    tone: Literal["neutral", "pause"]


class WorkingRow(Wire):
    label: str
    fig: Fig | SkipJsonSchema[None] = None
    text: str | SkipJsonSchema[None] = None
    years: str
    strong: Literal[True] | SkipJsonSchema[None] = None


class XirrOffer(Wire):
    label: str
    note: str
    ask: str


class WorkingTry(Wire):
    """MA-462: a rate beside the one that fits, and by how much it misses the balance."""

    rate: str
    fig: Fig
    bar: str
    note: Bit
    hidden: str
    fits: Literal[True] | SkipJsonSchema[None] = None


class WorkingFormula(Wire):
    """MA-467: the formula every payment goes through; `down` when the rate is a loss."""

    worth: str
    down: Literal[True] | SkipJsonSchema[None] = None


class WorkingExample(Wire):
    """MA-467: one payment put through the formula, each line following from those above it as they are written."""

    name: str
    way: PaymentWay
    label: str
    paid: Fig
    on: str
    years: str
    counted: str
    sign: Literal["+", "\u2212"]
    rate: str
    growth: str
    worth: Fig
    kept: str
    change: Fig | SkipJsonSchema[None] = None
    up: Literal[True] | SkipJsonSchema[None] = None
    note: str | SkipJsonSchema[None] = None


class WorkingStep(Wire):
    title: str
    text: list[Bit]
    missing: Literal[True] | SkipJsonSchema[None] = None
    estimate: list[Bit] | SkipJsonSchema[None] = None
    tries: list[WorkingTry] | SkipJsonSchema[None] = None
    formula: WorkingFormula | SkipJsonSchema[None] = None
    examples: list[WorkingExample] | SkipJsonSchema[None] = None


class WorkingPayment(Wire):
    day: str
    way: PaymentWay
    what: str | SkipJsonSchema[None] = None
    estimate: Literal[True] | SkipJsonSchema[None] = None
    span: str
    paid: Fig
    worth: Fig
    source: RowSource | SkipJsonSchema[None] = None


class WorkingTotal(Wire):
    label: str
    paid: Fig
    worth: Fig


class WorkingPayments(Wire):
    label: str
    heads: tuple[str, str, str, str]
    rows: list[WorkingPayment]
    total: WorkingTotal


class XirrWorking(Wire):
    title: str
    intro: str | SkipJsonSchema[None] = None
    lead: list[Bit] | SkipJsonSchema[None] = None
    steps: list[WorkingStep] | SkipJsonSchema[None] = None
    payments: WorkingPayments | SkipJsonSchema[None] = None
    heads: tuple[str, str, str] | SkipJsonSchema[None] = None
    rows: list[WorkingRow]
    solve: list[str]
    note: str | SkipJsonSchema[None] = None
    offer: XirrOffer | SkipJsonSchema[None] = None
    lock: str | SkipJsonSchema[None] = None


class XirrChip(XirrMark):
    working: XirrWorking


# ---------- the list ----------


# ---------- the money trail (MA-469) ----------

type TrailWay = Literal["in", "out", "fee", "up", "down", "rest", "now"]


class TrailRow(Wire):
    id: str
    title: str
    note: str
    way: TrailWay | SkipJsonSchema[None] = None
    fig: Fig
    sub: Fig | SkipJsonSchema[None] = None
    source: RowSource | SkipJsonSchema[None] = None


class TrailStep(Wire):
    """A step of the trail; the steps before `now` add up to it, `out`, `fee` and `down` taken away."""

    way: TrailWay
    label: str
    name: str
    note: list[Bit]
    fig: Fig
    rows: list[TrailRow]
    change: Change | SkipJsonSchema[None] = None


class Trail(Wire):
    title: list[Bit]
    aside: str | SkipJsonSchema[None] = None
    steps: list[TrailStep]


class WhatIfOut(Wire):
    label: str
    fig: Fig | SkipJsonSchema[None] = None
    text: str | SkipJsonSchema[None] = None
    up: bool | SkipJsonSchema[None] = None
    key: str | SkipJsonSchema[None] = None


class TriedStep(Wire):
    """MA-489: a quarter of a deposit at the rate tried."""

    added: Fig
    value: Fig
    y: float


class TriedTime(Wire):
    """MA-501: a try on the scale of the record's ruler."""

    size: float | SkipJsonSchema[None] = None
    line: float | SkipJsonSchema[None] = None


class WhatIfStop(Wire):
    say: Bit
    outs: list[WhatIfOut]
    up: Fig | SkipJsonSchema[None] = None
    down: Fig | SkipJsonSchema[None] = None
    now: Fig | SkipJsonSchema[None] = None
    heights: list[float] | SkipJsonSchema[None] = None
    steps: list[TriedStep] | SkipJsonSchema[None] = None
    time: TriedTime | SkipJsonSchema[None] = None


class TrailWhatIf(Wire):
    label: str
    at: int
    real: bool
    stops: list[WhatIfStop]


class TrailGap(Wire):
    fig: Fig
    day: str
    text: str
    asks: list[GapAsk]
    lock: str | SkipJsonSchema[None] = None


class SheetTrail(Wire):
    title: str
    steps: list[TrailStep] | SkipJsonSchema[None] = None
    gap: TrailGap | SkipJsonSchema[None] = None
    what_if: TrailWhatIf | SkipJsonSchema[None] = None


class TrailPart(Wire):
    way: TrailWay
    fig: Fig


class RowGain(Wire):
    """`pct` of what went in, or a pension's amount, `fig` (MA-471): one of them."""

    up: bool
    pct: str | SkipJsonSchema[None] = None
    fig: Fig | SkipJsonSchema[None] = None


class TagTotal(Wire):
    id: NatureId | LiquidityId
    count: int
    total: Fig


class TagPart(Wire):
    """MA-491: a kind's part by how soon it is money, `share` of the kind's own total."""

    id: LiquidityId
    count: int
    fig: Fig
    share: float


class RowPic(Wire):
    kind: Literal[
        "house", "floors", "steps", "months", "block", "account", "pension", "income", "policy", "cash", "one"
    ]
    share: float | SkipJsonSchema[None] = None
    up: bool | SkipJsonSchema[None] = None
    points: list[float] | SkipJsonSchema[None] = None
    base: float | SkipJsonSchema[None] = None


class KindTrail(Wire):
    kept: float
    up: float
    down: float
    rest: float
    rose: Fig | SkipJsonSchema[None] = None
    fell: Fig | SkipJsonSchema[None] = None


class GroupRest(Wire):
    label: str
    total: Fig
    part: float | SkipJsonSchema[None] = None


class ListRow(Wire):
    id: str
    href: str
    lead: str
    name: str
    note: str
    chip: RecChip | SkipJsonSchema[None] = None
    xirr: XirrMark | SkipJsonSchema[None] = None
    fig: Fig
    alt: Fig | SkipJsonSchema[None] = None
    when: str | SkipJsonSchema[None] = None
    period: str | SkipJsonSchema[None] = None
    rest_if: GroupRest | SkipJsonSchema[None] = None
    gain: RowGain | SkipJsonSchema[None] = None
    pic: RowPic | SkipJsonSchema[None] = None
    moved: list[TrailPart] | SkipJsonSchema[None] = None
    part: float | SkipJsonSchema[None] = None
    tags: Tags | SkipJsonSchema[None] = None
    about: str | SkipJsonSchema[None] = None
    change: Change | SkipJsonSchema[None] = None
    what: AssetWhat
    where: str
    form: Form | SkipJsonSchema[None] = None


class KindNoun(Wire):
    one: str
    many: str


class ShowAll(Wire):
    label: str
    href: str


class ListGroup(Wire):
    id: KindId
    label: str
    tone: GroupTone
    total: Fig
    rows: list[ListRow]
    name: str
    noun: KindNoun
    count: int
    share: float
    share_text: str
    line: str
    rest: GroupRest | SkipJsonSchema[None] = None
    all: ShowAll | SkipJsonSchema[None] = None
    bar: KindTrail | SkipJsonSchema[None] = None
    trail: Trail | SkipJsonSchema[None] = None
    split: list[TagPart] | SkipJsonSchema[None] = None
    changes: list[Change] | SkipJsonSchema[None] = None


class AssetFilters(Wire):
    kind: KindId | Literal["all"]
    country: Literal["all", "UK", "IN"]
    matures: Literal["any", "year", "five", "later", "none"]


class FilterOption(Wire):
    id: str
    title: str
    sub: str | SkipJsonSchema[None] = None
    count: int


class FilterMenu(Wire):
    id: Literal["kind", "country", "matures"]
    label: str
    heading: str
    value: str
    value_label: str | SkipJsonSchema[None] = None
    options: list[FilterOption]
    footer: str | SkipJsonSchema[None] = None


# ---------- the summary ----------


class Stat(Wire):
    id: str
    label: str
    fig: Fig | SkipJsonSchema[None] = None
    text: str | SkipJsonSchema[None] = None
    up: bool | SkipJsonSchema[None] = None
    note: str
    edit: RecordEdit | SkipJsonSchema[None] = None
    source: RowSource | SkipJsonSchema[None] = None


class SummaryHero(Wire):
    over: str
    aside: str
    under: str | SkipJsonSchema[None] = None
    total: Fig
    alt: Fig | SkipJsonSchema[None] = None
    line: str
    parts: list[Stat]


class KindBar(Wire):
    id: KindId
    label: str
    tone: GroupTone
    fig: Fig
    share: float
    share_text: str


class DatedChip(Wire):
    tone: Literal["info", "add", "pause"]
    text: str


class DatedRow(Wire):
    id: str
    icon: str
    title: str
    note: str
    fig: Fig | SkipJsonSchema[None] = None
    sub: Fig | SkipJsonSchema[None] = None
    sub_text: str | SkipJsonSchema[None] = None
    text: str | SkipJsonSchema[None] = None
    chip: DatedChip | SkipJsonSchema[None] = None
    under: str | SkipJsonSchema[None] = None


class Split(Wire):
    label: str
    fig: Fig
    note: str


class Maturing(Wire):
    rows: list[DatedRow]
    foot: str


class Whose(Wire):
    title: str
    members: list[Split]
    places: list[Split]
    foot: str | SkipJsonSchema[None] = None


class RecordTo(Wire):
    record: str


class KindTo(Wire):
    kind: str


class ViewTo(Wire):
    view: str


# ---------- the chart at the top (MA-446) ----------


class PartLine(Wire):
    label: str
    fig: Fig | SkipJsonSchema[None] = None
    alt: Fig | SkipJsonSchema[None] = None
    text: str | SkipJsonSchema[None] = None
    note: str | SkipJsonSchema[None] = None
    to: RecordTo | SkipJsonSchema[None] = None


class PartList(Wire):
    title: str
    kind: Literal["fact", "rows"]
    lines: list[PartLine]


class ChartPart(Wire):
    id: str
    label: str
    sub: str
    head: str
    tone: Literal["c1", "c2", "c3", "c4", "c5", "owed"]
    fig: Fig
    alt: Fig | SkipJsonSchema[None] = None
    share: float
    share_text: str
    lists: list[PartList]
    to: KindTo | ViewTo | RecordTo | SkipJsonSchema[None] = None
    open: str | SkipJsonSchema[None] = None


class PartSwitch(Wire):
    id: Literal["kind", "owner", "loan", "member"]
    label: str
    line: str
    hidden: str
    parts: list[ChartPart]


class PartCross(Wire):
    a: str
    b: str
    share: float


class PartsChart(Wire):
    title: str
    of: str
    switches: list[PartSwitch]
    foot: str | SkipJsonSchema[None] = None
    cross: list[PartCross] | SkipJsonSchema[None] = None


class LookRow(Wire):
    id: str
    icon: str
    title: str
    note: str
    to: RecordTo | KindTo


class MethodRow(Wire):
    method: XirrMethod
    label: str
    count: str
    note: str


class XirrMethods(Wire):
    title: str
    aside: str
    rows: list[MethodRow]
    foot: str | SkipJsonSchema[None] = None


class AssetsSummary(Wire):
    hero: SummaryHero
    by_kind: list[KindBar] | SkipJsonSchema[None] = None
    methods: XirrMethods | SkipJsonSchema[None] = None
    maturing: Maturing
    whose: Whose | SkipJsonSchema[None] = None
    foot: str | SkipJsonSchema[None] = None
    look: list[LookRow] | SkipJsonSchema[None] = None
    chart: PartsChart | SkipJsonSchema[None] = None


# ---------- the page ----------


class NoMatch(Wire):
    line: str
    text: str


class Few(Wire):
    title: str
    text: str


class KindPeriod(Wire):
    id: str
    label: str
    short: str
    count: int
    total: Fig
    share: float


class AssetsPage(Wire):
    """The Assets page (GET /v1/assets), and a kind's page of its own when the Kind filter is set. `masked` is present,
    and true, only when the api masked it for a viewer (MA-396), as on the Overview."""

    empty: bool
    head: str
    admin: bool
    admin_name: str
    filters: AssetFilters
    menus: list[FilterMenu]
    matching: str | SkipJsonSchema[None] = None
    no_match: NoMatch | SkipJsonSchema[None] = None
    groups: list[ListGroup]
    summary: AssetsSummary
    currency: Currency
    few: Few | SkipJsonSchema[None] = None
    periods: list[KindPeriod] | SkipJsonSchema[None] = None
    trail: Trail | SkipJsonSchema[None] = None
    masked: Literal[True] | SkipJsonSchema[None] = None
    tags: list[TagTotal] | SkipJsonSchema[None] = None
    change: Change | SkipJsonSchema[None] = None
    isles: Isles | SkipJsonSchema[None] = None


# ---------- the sheet ----------


class ChartTick(Wire):
    label: str
    at: float
    amount: bool | SkipJsonSchema[None] = None


class ChartDot(Wire):
    x: float
    y: float
    label: str | SkipJsonSchema[None] = None
    amount: Fig | SkipJsonSchema[None] = None
    pre: str | SkipJsonSchema[None] = None
    below: bool | SkipJsonSchema[None] = None


class LegendItem(Wire):
    key: Literal["line", "dash", "dot"]
    text: str


class LineChart(Wire):
    kind: Literal["line"]
    value: list[tuple[float, float]]
    steps: bool | SkipJsonSchema[None] = None
    dashed: list[tuple[float, float]] | SkipJsonSchema[None] = None
    ys: list[ChartTick]
    xs: list[ChartTick]
    scale_right: bool | SkipJsonSchema[None] = None
    dots: list[ChartDot]
    legend: list[LegendItem]
    aria: str


class ChartSection(Wire):
    kind: Literal["chart"]
    chart: LineChart


class SingleSection(Wire):
    kind: Literal["single"]
    title: str
    text: str


class StatsSection(Wire):
    kind: Literal["stats"]
    title: str | SkipJsonSchema[None] = None
    aside: str | SkipJsonSchema[None] = None
    cols: Literal[2, 3, 4]
    stats: list[Stat]
    note: str | SkipJsonSchema[None] = None
    note_icon: str | SkipJsonSchema[None] = None


class CalloutSection(Wire):
    kind: Literal["callout"]
    tone: Literal["ask", "warn"]
    title: str
    text: str


class LedgerEdits(Wire):
    """An admin's two pencils on one payment or balance: `event.<seq>.amount` and `event.<seq>.day`."""

    amount: RecordEdit
    day: RecordEdit


class HistoryRow(Wire):
    id: str
    day: str
    on: str
    what: str
    fig: Fig
    way: PaymentWay | SkipJsonSchema[None] = None
    source: RowSource | SkipJsonSchema[None] = None
    edits: LedgerEdits | SkipJsonSchema[None] = None


class HistoryYear(Wire):
    label: str
    said: list[Bit]
    rows: list[HistoryRow]


class HistoryFrom(Wire):
    title: str
    text: list[Bit]
    source: RowSource | SkipJsonSchema[None] = None


class History(Wire):
    """MA-464: a record's whole history, newest first, opened over the page by the button that says `open`."""

    open: str
    title: str
    sub: list[Bit]
    years: list[HistoryYear]
    worked: HistoryFrom | SkipJsonSchema[None] = None
    foot: list[Bit]


class EventsSection(Wire):
    kind: Literal["events"]
    title: str
    aside: str
    rows: list[DatedRow]
    history: History | SkipJsonSchema[None] = None
    foot: str | SkipJsonSchema[None] = None


class GaveMark(Wire):
    """MA-463: one figure a file gave, and where it is read on the photo, parts of its height."""

    id: str
    label: str
    fig: Fig | SkipJsonSchema[None] = None
    text: str | SkipJsonSchema[None] = None
    top: float | SkipJsonSchema[None] = None
    height: float | SkipJsonSchema[None] = None


class FileRow(Wire):
    """A kept file (MA-148): `id` is its document's, which Open sends; omitted on a row with none. `label`, `gave` and
    `marks` are what it gave the record (MA-463), omitted when it gave nothing on record."""

    id: str | SkipJsonSchema[None] = None
    name: str
    note: str
    label: str | SkipJsonSchema[None] = None
    gave: list[Bit] | SkipJsonSchema[None] = None
    marks: list[GaveMark] | SkipJsonSchema[None] = None
    under: str | SkipJsonSchema[None] = None


class FilesSection(Wire):
    """`title` is present when the heading is not "Files" (a pension's, MA-471)."""

    kind: Literal["files"]
    title: str | SkipJsonSchema[None] = None
    aside: str
    rows: list[FileRow]
    empty: str | SkipJsonSchema[None] = None


class KeyDetail(Wire):
    """MA-452: one key detail. `blank` is present, and true, only when the record has none ("Not applicable");
    `private` only for the account number, which masking hides; `documentId` the kept file Read from opens; `fig` the
    detail when it is an amount, with `value` then "" (MA-471)."""

    id: str
    label: str
    value: str
    fig: Fig | SkipJsonSchema[None] = None
    note: str | SkipJsonSchema[None] = None
    blank: Literal[True] | SkipJsonSchema[None] = None
    private: Literal[True] | SkipJsonSchema[None] = None
    document_id: str | SkipJsonSchema[None] = None
    edit: RecordEdit | SkipJsonSchema[None] = None
    source: RowSource | SkipJsonSchema[None] = None


class KeyDetailsSection(Wire):
    """MA-452: a record's key details, just above Files."""

    kind: Literal["details"]
    title: str
    aside: str
    rows: list[KeyDetail]
    foot: str | SkipJsonSchema[None] = None


class PayoutSection(Wire):
    """MA-450: an MIS's payout beside its rate, and the sentence that joins them."""

    kind: Literal["payout"]
    title: str
    aside: str
    stats: list[Stat]
    text: str
    foot: str | SkipJsonSchema[None] = None


class StripYear(Wire):
    label: str
    span: int


class PayoutsSection(Wire):
    """MA-450: an MIS's payouts so far and to come, on a strip of one step a payout."""

    kind: Literal["payouts"]
    title: str
    aside: str
    paid: str
    so_far: Fig
    to_come: str
    ahead: Fig
    steps: int
    done: int
    years: list[StripYear]
    aria: str
    stats: list[Stat]


class MaturitySection(Wire):
    """MA-450: what an MIS gives back at maturity."""

    kind: Literal["maturity"]
    title: str
    aside: str
    head: str
    text: str


# ---------- an investment account (MA-459) ----------


class GainFig(Wire):
    word: Literal["Gain", "Loss"]
    fig: Fig
    pct: str | SkipJsonSchema[None] = None
    up: bool | SkipJsonSchema[None] = None


class CurvePoint(Wire):
    day: str
    label: str
    balance: Fig
    money_in: Fig | SkipJsonSchema[None] = None
    gain: GainFig | SkipJsonSchema[None] = None
    y: float
    in_y: float | SkipJsonSchema[None] = None


class CurveStep(Wire):
    day: str
    y: float


class CurveMark(Wire):
    day: str
    way: PaymentWay


class CurveRange(Wire):
    id: Literal["1m", "6m", "1y", "tax", "all"]
    label: str
    off: str | SkipJsonSchema[None] = None
    start: str = Field(serialization_alias="from", validation_alias="from")
    end: str = Field(serialization_alias="to", validation_alias="to")
    low: float
    high: float
    xs: list[ChartTick]
    ys: list[ChartTick]
    said: list[Bit] | SkipJsonSchema[None] = None


class CurveKey(Wire):
    key: Literal["balance", "in", "gain", "loss", "paid", "taken", "fee"]
    text: str


class CurveSection(Wire):
    """The recorded balances against the money put in."""

    kind: Literal["curve"]
    title: str
    points: list[CurvePoint]
    steps: list[CurveStep]
    marks: list[CurveMark]
    ranges: list[CurveRange]
    begin: Literal["all"] = Field(serialization_alias="start", validation_alias="start")
    put_label: str
    legend: list[CurveKey]
    foot: str
    aria: str


class WentInRow(Wire):
    label: str
    fig: Fig
    share: float


class WentInSection(Wire):
    kind: Literal["went_in"]
    title: str
    aside: str
    rows: list[WentInRow]
    text: str
    ask: str | SkipJsonSchema[None] = None


class ReturnCell(Wire):
    id: Literal["put_in", "taken_out", "gain", "xirr", "first", "last"]
    label: str
    fig: Fig | SkipJsonSchema[None] = None
    text: str | SkipJsonSchema[None] = None
    up: bool | SkipJsonSchema[None] = None
    pct: str | SkipJsonSchema[None] = None
    note: list[Bit]
    chip: XirrChip | SkipJsonSchema[None] = None
    edit: RecordEdit | SkipJsonSchema[None] = None


class ReturnsSection(Wire):
    kind: Literal["returns"]
    cells: list[ReturnCell]
    foot: list[list[Bit]] | SkipJsonSchema[None] = None


class LedgerRow(Wire):
    id: str
    title: list[Bit]
    note: list[Bit]
    fig: Fig
    way: PaymentWay | SkipJsonSchema[None] = None
    alt: Fig | SkipJsonSchema[None] = None
    gain: GainFig | SkipJsonSchema[None] = None
    edits: LedgerEdits | SkipJsonSchema[None] = None
    source: RowSource | SkipJsonSchema[None] = None
    under: str | SkipJsonSchema[None] = None


class LedgerPayments(Wire):
    label: str
    runs: list[LedgerRow]
    history: History | SkipJsonSchema[None] = None


class LedgerBalances(Wire):
    label: str
    first: int
    rows: list[LedgerRow]
    more: str | SkipJsonSchema[None] = None


class LedgerSection(Wire):
    kind: Literal["ledger"]
    title: str
    aside: str
    payments: LedgerPayments | SkipJsonSchema[None] = None
    balances: LedgerBalances


class InsidePart(Wire):
    name: str
    fig: Fig | SkipJsonSchema[None] = None
    units: str | SkipJsonSchema[None] = None
    share: float | SkipJsonSchema[None] = None
    share_text: str | SkipJsonSchema[None] = None


class InsideSection(Wire):
    kind: Literal["inside"]
    title: str
    aside: str | SkipJsonSchema[None] = None
    rows: list[InsidePart]
    empty: str | SkipJsonSchema[None] = None
    foot: list[Bit] | SkipJsonSchema[None] = None


# ---------- a pension (MA-471) ----------

type GrewRangeId = Literal["3m", "1y", "3y", "5y", "all"]


class GrewPart(Wire):
    kind: Literal["base", "paid", "grew"]
    label: str
    fig: Fig
    up: bool | SkipJsonSchema[None] = None
    share: float


class GrewPoint(Wire):
    """`paidY` and `parts` are omitted when what was paid in is not known for the day."""

    day: str
    label: str
    x: float
    y: float
    fig: Fig
    note: str
    paid_y: float | SkipJsonSchema[None] = None
    parts: list[GrewPart] | SkipJsonSchema[None] = None


class GrewRange(Wire):
    """`off` is present when it cannot be drawn; the words and lists are then empty and the rest omitted."""

    id: GrewRangeId
    label: str
    off: str | SkipJsonSchema[None] = None
    over: str
    change: Fig | SkipJsonSchema[None] = None
    word: Literal["more", "less"] | SkipJsonSchema[None] = None
    said: list[Bit]
    base_y: float | SkipJsonSchema[None] = None
    xs: list[ChartTick]
    ys: list[ChartTick]
    foot: list[Bit]
    points: list[GrewPoint]


class GrewSection(Wire):
    """How a pension's value grew: what was there, what was paid in, and what investing added or lost."""

    kind: Literal["grew"]
    title: str
    start: GrewRangeId
    ranges: list[GrewRange]
    aria: str


class OneValueSection(Wire):
    kind: Literal["one_value"]
    title: str
    head: str
    text: str
    note: str
    ask: str | SkipJsonSchema[None] = None


class IncomeSection(Wire):
    kind: Literal["income"]
    title: str
    fig: Fig
    now: str
    begins: str
    note: str


type SheetSection = Annotated[
    ChartSection
    | SingleSection
    | StatsSection
    | CalloutSection
    | EventsSection
    | KeyDetailsSection
    | FilesSection
    | PayoutSection
    | PayoutsSection
    | MaturitySection
    | CurveSection
    | WentInSection
    | ReturnsSection
    | LedgerSection
    | InsideSection
    | GrewSection
    | OneValueSection
    | IncomeSection,
    Field(discriminator="kind"),
]


class RecordSheet(Wire):
    """One asset's sheet (GET /v1/assets/{record_id}). `missing` is present, and true, only for an id with no record, a
    deleted one, or one a viewer is not shown; `masked` as on the Assets page. `what` and `where` are left out of a
    missing one alone."""

    id: str
    kind: Literal["asset"]
    missing: Literal[True] | SkipJsonSchema[None] = None
    over: str
    title: str
    sub: str
    value: Fig
    alt: Fig | SkipJsonSchema[None] = None
    value_note: str | SkipJsonSchema[None] = None
    value_edit: RecordEdit | SkipJsonSchema[None] = None
    value_source: RowSource | SkipJsonSchema[None] = None
    line: str | SkipJsonSchema[None] = None
    secret: str | SkipJsonSchema[None] = None
    chips: list[RecChip]
    xirr: XirrChip | SkipJsonSchema[None] = None
    sections: list[SheetSection]
    trail: SheetTrail | SkipJsonSchema[None] = None
    admin: bool
    lock: str | SkipJsonSchema[None] = None
    ask: str
    update: str
    masked: Literal[True] | SkipJsonSchema[None] = None
    tags: Tags | SkipJsonSchema[None] = None
    picture: Picture | SkipJsonSchema[None] = None
    what: AssetWhat | SkipJsonSchema[None] = None
    where: str | SkipJsonSchema[None] = None
    form: Form | SkipJsonSchema[None] = None


# ---------- from the domain's documents ----------


def chip_out(c: d.RecChip) -> RecChip:
    return RecChip(tone=c.tone, icon=c.icon, text=c.text, hidden=c.hidden)


def mark_out(m: d.XirrMark) -> XirrMark:
    return XirrMark(method=m.method, text=m.text, tone=m.tone)


def _working_row(r: d.WorkingRow) -> WorkingRow:
    return WorkingRow(label=r.label, fig=fig_or_none(r.fig), text=r.text, years=r.years, strong=true_or_none(r.strong))


def _working_example(x: d.WorkingExample) -> WorkingExample:
    return WorkingExample(
        name=x.name,
        way=x.way,
        label=x.label,
        paid=fig_out(x.paid),
        on=x.on,
        years=x.years,
        counted=x.counted,
        sign=x.sign,
        rate=x.rate,
        growth=x.growth,
        worth=fig_out(x.worth),
        kept=x.kept,
        change=fig_or_none(x.change),
        up=True if x.up else None,
        note=x.note,
    )


def _working_step(x: d.WorkingStep) -> WorkingStep:
    return WorkingStep(
        title=x.title,
        text=bits_out(x.text),
        missing=True if x.missing else None,
        estimate=bits_or_none(x.estimate),
        tries=None
        if x.tries is None
        else [
            WorkingTry(
                rate=t.rate,
                fig=fig_out(t.fig),
                bar=t.bar,
                note=bit_out(t.note),
                hidden=t.hidden,
                fits=True if t.fits else None,
            )
            for t in x.tries
        ],
        formula=None
        if x.formula is None
        else WorkingFormula(worth=x.formula.worth, down=True if x.formula.down else None),
        examples=None if x.examples is None else [_working_example(e) for e in x.examples],
    )


def _step(x: d.TrailStep) -> TrailStep:
    return TrailStep(
        way=x.way,
        label=x.label,
        name=x.name,
        note=bits_out(x.note),
        fig=fig_out(x.fig),
        rows=[
            TrailRow(
                id=r.id,
                title=r.title,
                note=r.note,
                way=r.way,
                fig=fig_out(r.fig),
                sub=fig_or_none(r.sub),
                source=source_or_none(r.source),
            )
            for r in x.rows
        ],
        change=changed(x.change),
    )


def trail_out(t: d.Trail | None) -> Trail | None:
    if t is None:
        return None
    return Trail(title=bits_out(t.title), aside=t.aside, steps=[_step(x) for x in t.steps])


def _what_if(w: d.WhatIf | None) -> TrailWhatIf | None:
    if w is None:
        return None
    stops = [
        WhatIfStop(
            say=bit_out(x.say),
            outs=[WhatIfOut(label=n.label, fig=fig_or_none(n.fig), text=n.text, up=n.up, key=n.key) for n in x.outs],
            up=fig_or_none(x.up),
            down=fig_or_none(x.down),
            now=fig_or_none(x.now),
            heights=None if x.heights is None else [place_out(y) for y in x.heights],
            steps=None
            if x.steps is None
            else [TriedStep(added=fig_out(q.added), value=fig_out(q.value), y=place_out(q.y)) for q in x.steps],
            time=None
            if x.time is None
            else TriedTime(
                size=None if x.time.size is None else place_out(x.time.size),
                line=None if x.time.line is None else place_out(x.time.line),
            ),
        )
        for x in w.stops
    ]
    return TrailWhatIf(label=w.label, at=w.at, real=w.real, stops=stops)


def _sheet_trail(t: d.SheetTrail | None) -> SheetTrail | None:
    if t is None:
        return None
    gap = None
    if t.gap is not None:
        gap = TrailGap(
            fig=fig_out(t.gap.fig),
            day=t.gap.day,
            text=t.gap.text,
            asks=[ask_out(a) for a in t.gap.asks],
            lock=t.gap.lock,
        )
    steps = None if t.steps is None else [_step(x) for x in t.steps]
    return SheetTrail(title=t.title, steps=steps, gap=gap, what_if=_what_if(t.what_if))


def _place(share: Decimal | None) -> float | None:
    """A length on a picture, to a ten-thousandth of it."""
    return None if share is None else round(float(share), 4)


def _pic(p: d.RowPic | None) -> RowPic | None:
    if p is None:
        return None
    points = None if p.points is None else [round(float(x), 4) for x in p.points]
    return RowPic(kind=p.kind, share=_place(p.share), up=p.up, points=points, base=_place(p.base))


def _kind_trail(b: d.KindTrail | None) -> KindTrail | None:
    if b is None:
        return None
    return KindTrail(
        kept=round(float(b.kept), 4),
        up=round(float(b.up), 4),
        down=round(float(b.down), 4),
        rest=round(float(b.rest), 4),
        rose=fig_or_none(b.rose),
        fell=fig_or_none(b.fell),
    )


def _working_payments(p: d.WorkingPayments) -> WorkingPayments:
    return WorkingPayments(
        label=p.label,
        heads=p.heads,
        rows=[
            WorkingPayment(
                day=r.day,
                way=r.way,
                what=r.what,
                estimate=True if r.estimate else None,
                span=r.span,
                paid=fig_out(r.paid),
                worth=fig_out(r.worth),
                source=source_or_none(r.source),
            )
            for r in p.rows
        ],
        total=WorkingTotal(label=p.total.label, paid=fig_out(p.total.paid), worth=fig_out(p.total.worth)),
    )


def working_out(w: d.XirrWorking) -> XirrWorking:
    return XirrWorking(
        title=w.title,
        intro=w.intro,
        lead=bits_or_none(w.lead),
        steps=None if w.steps is None else [_working_step(x) for x in w.steps],
        payments=None if w.payments is None else _working_payments(w.payments),
        heads=w.heads,
        rows=[_working_row(r) for r in w.rows],
        solve=list(w.solve),
        note=w.note,
        offer=None if w.offer is None else XirrOffer(label=w.offer.label, note=w.offer.note, ask=w.offer.ask),
        lock=w.lock,
    )


def xirr_chip_out(c: d.XirrChip) -> XirrChip:
    return XirrChip(method=c.method, text=c.text, tone=c.tone, working=working_out(c.working))


def part_out(part: Decimal | None) -> float | None:
    """A record's part of its kind, to four places, as every share a bar is drawn from (MA-484)."""
    return None if part is None else round(float(part), 4)


def rest_out(r: d.GroupRest | None) -> GroupRest | None:
    return None if r is None else GroupRest(label=r.label, total=fig_out(r.total), part=part_out(r.part))


def _list_row(r: d.ListRow) -> ListRow:
    return ListRow(
        id=r.id,
        href=r.href,
        lead=r.lead,
        name=r.name,
        note=r.note,
        chip=None if r.chip is None else chip_out(r.chip),
        xirr=None if r.xirr is None else mark_out(r.xirr),
        fig=fig_out(r.fig),
        alt=fig_or_none(r.alt),
        when=r.when,
        period=r.period,
        rest_if=rest_out(r.rest_if),
        gain=None if r.gain is None else RowGain(up=r.gain.up, pct=r.gain.pct, fig=fig_or_none(r.gain.fig)),
        pic=_pic(r.pic),
        moved=None if r.moved is None else [TrailPart(way=x.way, fig=fig_out(x.fig)) for x in r.moved],
        part=part_out(r.part),
        tags=tags_out(r.tags),
        about=r.about,
        change=changed(r.change),
        what=r.what,
        where=r.where,
        form=r.form,
    )


def _group(g: d.ListGroup) -> ListGroup:
    return ListGroup(
        id=g.id,
        label=g.label,
        tone=g.tone,
        total=fig_out(g.total),
        rows=[_list_row(r) for r in g.rows],
        name=g.name,
        noun=KindNoun(one=g.noun.one, many=g.noun.many),
        count=g.count,
        share=float(g.share),
        share_text=g.share_text,
        line=g.line,
        rest=rest_out(g.rest),
        all=None if g.all is None else ShowAll(label=g.all.label, href=g.all.href),
        bar=_kind_trail(g.bar),
        trail=trail_out(g.trail),
        split=None
        if g.split is None
        else [TagPart(id=p.id, count=p.count, fig=fig_out(p.fig), share=place_out(p.share)) for p in g.split],
        changes=None if g.changes is None else [change_out(x) for x in g.changes],
    )


def _menu(m: d.FilterMenu) -> FilterMenu:
    return FilterMenu(
        id=m.id,
        label=m.label,
        heading=m.heading,
        value=m.value,
        value_label=m.value_label,
        options=[FilterOption(id=o.id, title=o.title, sub=o.sub, count=o.count) for o in m.options],
        footer=m.footer,
    )


def stat_out(t: d.Stat) -> Stat:
    return Stat(
        id=t.id,
        label=t.label,
        fig=fig_or_none(t.fig),
        text=t.text,
        up=t.up,
        note=t.note,
        edit=None if t.edit is None else edit_out(t.edit),
        source=source_or_none(t.source),
    )


def dated_out(r: d.DatedRow) -> DatedRow:
    return DatedRow(
        id=r.id,
        icon=r.icon,
        title=r.title,
        note=r.note,
        fig=fig_or_none(r.fig),
        sub=fig_or_none(r.sub),
        sub_text=r.sub_text,
        text=r.text,
        chip=None if r.chip is None else DatedChip(tone=r.chip.tone, text=r.chip.text),
        under=r.under,
    )


def _split(p: d.Split) -> Split:
    return Split(label=p.label, fig=fig_out(p.fig), note=p.note)


def _look(r: d.LookRow) -> LookRow:
    to = RecordTo(record=r.to.record) if isinstance(r.to, d.RecordTo) else KindTo(kind=r.to.kind)
    return LookRow(id=r.id, icon=r.icon, title=r.title, note=r.note, to=to)


def line_out(x: d.PartLine) -> PartLine:
    return PartLine(
        label=x.label,
        fig=fig_or_none(x.fig),
        alt=fig_or_none(x.alt),
        text=x.text,
        note=x.note,
        to=None if x.to is None else RecordTo(record=x.to.record),
    )


def _to(t: d.KindTo | d.ViewTo | d.RecordTo | None) -> KindTo | ViewTo | RecordTo | None:
    match t:
        case d.KindTo():
            return KindTo(kind=t.kind)
        case d.ViewTo():
            return ViewTo(view=t.view)
        case d.RecordTo():
            return RecordTo(record=t.record)
        case None:
            return None


def _part(p: d.ChartPart) -> ChartPart:
    return ChartPart(
        id=p.id,
        label=p.label,
        sub=p.sub,
        head=p.head,
        tone=p.tone,
        fig=fig_out(p.fig),
        alt=fig_or_none(p.alt),
        share=float(p.share),
        share_text=p.share_text,
        lists=[PartList(title=x.title, kind=x.kind, lines=[line_out(n) for n in x.lines]) for x in p.lists],
        to=_to(p.to),
        open=p.open,
    )


def chart_parts_out(c: d.PartsChart | None) -> PartsChart | None:
    if c is None:
        return None
    return PartsChart(
        title=c.title,
        of=c.of,
        switches=[
            PartSwitch(id=w.id, label=w.label, line=w.line, hidden=w.hidden, parts=[_part(p) for p in w.parts])
            for w in c.switches
        ],
        foot=c.foot,
        cross=None if c.cross is None else [PartCross(a=x.a, b=x.b, share=round(float(x.share), 6)) for x in c.cross],
    )


def _methods(m: d.XirrMethods) -> XirrMethods:
    return XirrMethods(
        title=m.title,
        aside=m.aside,
        rows=[MethodRow(method=r.method, label=r.label, count=r.count, note=r.note) for r in m.rows],
        foot=m.foot,
    )


def _summary(m: d.AssetsSummary) -> AssetsSummary:
    hero = m.hero
    return AssetsSummary(
        hero=SummaryHero(
            over=hero.over,
            aside=hero.aside,
            under=hero.under,
            total=fig_out(hero.total),
            alt=fig_or_none(hero.alt),
            line=hero.line,
            parts=[stat_out(t) for t in hero.parts],
        ),
        by_kind=None
        if m.by_kind is None
        else [
            KindBar(
                id=k.id, label=k.label, tone=k.tone, fig=fig_out(k.fig), share=float(k.share), share_text=k.share_text
            )
            for k in m.by_kind
        ],
        methods=None if m.methods is None else _methods(m.methods),
        maturing=Maturing(rows=[dated_out(r) for r in m.maturing.rows], foot=m.maturing.foot),
        whose=None
        if m.whose is None
        else Whose(
            title=m.whose.title,
            members=[_split(p) for p in m.whose.members],
            places=[_split(p) for p in m.whose.places],
            foot=m.whose.foot,
        ),
        foot=m.foot,
        look=None if m.look is None else [_look(r) for r in m.look],
        chart=chart_parts_out(m.chart),
    )


def assets_page_out(doc: d.AssetsPage) -> AssetsPage:
    return AssetsPage(
        empty=doc.empty,
        head=doc.head,
        admin=doc.admin,
        admin_name=doc.admin_name,
        filters=AssetFilters(kind=doc.filters.kind, country=doc.filters.country, matures=doc.filters.matures),
        menus=[_menu(m) for m in doc.menus],
        matching=doc.matching,
        no_match=None if doc.no_match is None else NoMatch(line=doc.no_match.line, text=doc.no_match.text),
        groups=[_group(g) for g in doc.groups],
        summary=_summary(doc.summary),
        currency=doc.currency,
        few=None if doc.few is None else Few(title=doc.few.title, text=doc.few.text),
        periods=None
        if doc.periods is None
        else [
            KindPeriod(
                id=p.id, label=p.label, short=p.short, count=p.count, total=fig_out(p.total), share=float(p.share)
            )
            for p in doc.periods
        ],
        trail=trail_out(doc.trail),
        masked=true_or_none(doc.masked),
        tags=[TagTotal(id=t.id, count=t.count, total=fig_out(t.total)) for t in doc.tags] or None,
        change=changed(doc.change),
        isles=isles_out(doc.isles),
    )


def _points(points: tuple[tuple[Decimal, Decimal], ...]) -> list[tuple[float, float]]:
    return [(float(x), float(y)) for x, y in points]


def _tick(t: s.ChartTick) -> ChartTick:
    return ChartTick(label=t.label, at=float(t.at), amount=t.amount)


def _dot(p: s.ChartDot) -> ChartDot:
    return ChartDot(x=float(p.x), y=float(p.y), label=p.label, amount=fig_or_none(p.amount), pre=p.pre, below=p.below)


def chart_out(c: s.LineChart) -> LineChart:
    return LineChart(
        kind=c.kind,
        value=_points(c.value),
        steps=c.steps,
        dashed=None if c.dashed is None else _points(c.dashed),
        ys=[_tick(t) for t in c.ys],
        xs=[_tick(t) for t in c.xs],
        scale_right=c.scale_right,
        dots=[_dot(p) for p in c.dots],
        legend=[LegendItem(key=i.key, text=i.text) for i in c.legend],
        aria=c.aria,
    )


type SharedSection = (
    ChartSection | SingleSection | StatsSection | CalloutSection | EventsSection | KeyDetailsSection | FilesSection
)
type SharedIn = (
    s.ChartSection
    | s.SingleSection
    | s.StatsSection
    | s.CalloutSection
    | s.EventsSection
    | s.KeyDetailsSection
    | s.FilesSection
)


def key_detail_out(r: s.KeyDetail) -> KeyDetail:
    return KeyDetail(
        id=r.id,
        label=r.label,
        value=r.value,
        fig=fig_or_none(r.fig),
        note=r.note,
        blank=true_or_none(r.blank),
        private=true_or_none(r.private),
        document_id=r.document_id,
        edit=None if r.edit is None else edit_out(r.edit),
        source=source_or_none(r.source),
    )


def _edits_or_none(x: s.LedgerEdits | None) -> LedgerEdits | None:
    return None if x is None else LedgerEdits(amount=edit_out(x.amount), day=edit_out(x.day))


def _history_row(r: s.HistoryRow) -> HistoryRow:
    return HistoryRow(
        id=r.id,
        day=r.day,
        on=r.on,
        what=r.what,
        fig=fig_out(r.fig),
        way=r.way,
        source=source_or_none(r.source),
        edits=_edits_or_none(r.edits),
    )


def history_out(x: s.History) -> History:
    w = x.worked
    return History(
        open=x.open,
        title=x.title,
        sub=bits_out(x.sub),
        years=[
            HistoryYear(label=y.label, said=bits_out(y.said), rows=[_history_row(r) for r in y.rows]) for y in x.years
        ],
        worked=None
        if w is None
        else HistoryFrom(title=w.title, text=bits_out(w.text), source=source_or_none(w.source)),
        foot=bits_out(x.foot),
    )


def file_row_out(f: s.FileRow) -> FileRow:
    return FileRow(
        id=f.id,
        name=f.name,
        note=f.note,
        label=f.label,
        gave=bits_out(f.gave) if f.gave else None,
        marks=[
            GaveMark(
                id=m.id,
                label=m.label,
                fig=fig_or_none(m.fig),
                text=m.text,
                top=None if m.top is None else float(m.top),
                height=None if m.height is None else float(m.height),
            )
            for m in f.marks
        ]
        or None,
        under=f.under,
    )


def shared_section_out(x: SharedIn) -> SharedSection:  # noqa: PLR0911 - one return per section kind
    """The section kinds an asset's sheet and a debt's share (`api/schemas/debts.py`)."""
    match x:
        case s.ChartSection():
            return ChartSection(kind=x.kind, chart=chart_out(x.chart))
        case s.SingleSection():
            return SingleSection(kind=x.kind, title=x.title, text=x.text)
        case s.StatsSection():
            return StatsSection(
                kind=x.kind,
                title=x.title,
                aside=x.aside,
                cols=x.cols,
                stats=[stat_out(t) for t in x.stats],
                note=x.note,
                note_icon=x.note_icon,
            )
        case s.CalloutSection():
            return CalloutSection(kind=x.kind, tone=x.tone, title=x.title, text=x.text)
        case s.EventsSection():
            return EventsSection(
                kind=x.kind,
                title=x.title,
                aside=x.aside,
                rows=[dated_out(r) for r in x.rows],
                history=None if x.history is None else history_out(x.history),
                foot=x.foot,
            )
        case s.KeyDetailsSection():
            return KeyDetailsSection(
                kind=x.kind,
                title=x.title,
                aside=x.aside,
                rows=[key_detail_out(r) for r in x.rows],
                foot=x.foot,
            )
        case s.FilesSection():
            return FilesSection(
                kind=x.kind,
                title=x.title,
                aside=x.aside,
                rows=[file_row_out(f) for f in x.rows],
                empty=x.empty,
            )


def gain_out(g: s.GainFig) -> GainFig:
    return GainFig(word=g.word, fig=fig_out(g.fig), pct=g.pct, up=g.up)


def _gain_or_none(g: s.GainFig | None) -> GainFig | None:
    return None if g is None else gain_out(g)


def curve_out(x: s.CurveSection) -> CurveSection:
    return CurveSection(
        kind=x.kind,
        title=x.title,
        points=[
            CurvePoint(
                day=p.day,
                label=p.label,
                balance=fig_out(p.balance),
                money_in=fig_or_none(p.money_in),
                gain=_gain_or_none(p.gain),
                y=float(p.y),
                in_y=None if p.in_y is None else float(p.in_y),
            )
            for p in x.points
        ],
        steps=[CurveStep(day=t.day, y=float(t.y)) for t in x.steps],
        marks=[CurveMark(day=m.day, way=m.way) for m in x.marks],
        ranges=[
            CurveRange(
                id=r.id,
                label=r.label,
                off=r.off,
                start=r.start,
                end=r.end,
                low=float(r.low),
                high=float(r.high),
                xs=[_tick(t) for t in r.xs],
                ys=[_tick(t) for t in r.ys],
                said=bits_or_none(r.said),
            )
            for r in x.ranges
        ],
        begin=x.begin,
        put_label=x.put_label,
        legend=[CurveKey(key=k.key, text=k.text) for k in x.legend],
        foot=x.foot,
        aria=x.aria,
    )


def returns_out(x: s.ReturnsSection) -> ReturnsSection:
    return ReturnsSection(
        kind=x.kind,
        cells=[
            ReturnCell(
                id=c.id,
                label=c.label,
                fig=fig_or_none(c.fig),
                text=c.text,
                up=c.up,
                pct=c.pct,
                note=bits_out(c.note),
                chip=None if c.chip is None else xirr_chip_out(c.chip),
                edit=None if c.edit is None else edit_out(c.edit),
            )
            for c in x.cells
        ],
        foot=None if x.foot is None else [bits_out(line) for line in x.foot],
    )


def _ledger_row(r: s.LedgerRow) -> LedgerRow:
    return LedgerRow(
        id=r.id,
        title=bits_out(r.title),
        note=bits_out(r.note),
        fig=fig_out(r.fig),
        way=r.way,
        alt=fig_or_none(r.alt),
        gain=_gain_or_none(r.gain),
        edits=_edits_or_none(r.edits),
        source=source_or_none(r.source),
        under=r.under,
    )


def _ledger(x: s.LedgerSection) -> LedgerSection:
    paid, held = x.payments, x.balances
    return LedgerSection(
        kind=x.kind,
        title=x.title,
        aside=x.aside,
        payments=None
        if paid is None
        else LedgerPayments(
            label=paid.label,
            runs=[_ledger_row(r) for r in paid.runs],
            history=None if paid.history is None else history_out(paid.history),
        ),
        balances=LedgerBalances(
            label=held.label, first=held.first, rows=[_ledger_row(r) for r in held.rows], more=held.more
        ),
    )


def _inside(x: s.InsideSection) -> InsideSection:
    return InsideSection(
        kind=x.kind,
        title=x.title,
        aside=x.aside,
        rows=[
            InsidePart(
                name=r.name,
                fig=fig_or_none(r.fig),
                units=None if r.units is None else r.units.text,
                share=None if r.share is None else float(r.share),
                share_text=r.share_text,
            )
            for r in x.rows
        ],
        empty=x.empty,
        foot=bits_or_none(x.foot),
    )


type AccountSection = CurveSection | WentInSection | ReturnsSection | LedgerSection | InsideSection
type AccountIn = s.CurveSection | s.WentInSection | s.ReturnsSection | s.LedgerSection | s.InsideSection


def account_section_out(x: AccountIn) -> AccountSection:
    """An investment account's own sections (MA-459)."""
    match x:
        case s.CurveSection():
            return curve_out(x)
        case s.WentInSection():
            return WentInSection(
                kind=x.kind,
                title=x.title,
                aside=x.aside,
                rows=[WentInRow(label=r.label, fig=fig_out(r.fig), share=float(r.share)) for r in x.rows],
                text=x.text,
                ask=x.ask,
            )
        case s.ReturnsSection():
            return returns_out(x)
        case s.LedgerSection():
            return _ledger(x)
        case s.InsideSection():
            return _inside(x)


def _grew_point(p: s.GrewPoint) -> GrewPoint:
    return GrewPoint(
        day=p.day,
        label=p.label,
        x=float(p.x),
        y=float(p.y),
        fig=fig_out(p.fig),
        note=p.note,
        paid_y=None if p.paid_y is None else float(p.paid_y),
        parts=[GrewPart(kind=t.kind, label=t.label, fig=fig_out(t.fig), up=t.up, share=float(t.share)) for t in p.parts]
        or None,
    )


def _grew_range(r: s.GrewRange) -> GrewRange:
    return GrewRange(
        id=r.id,
        label=r.label,
        off=r.off,
        over=r.over,
        change=fig_or_none(r.change),
        word=r.word,
        said=bits_out(r.said),
        base_y=None if r.base_y is None else float(r.base_y),
        xs=[_tick(t) for t in r.xs],
        ys=[_tick(t) for t in r.ys],
        foot=bits_out(r.foot),
        points=[_grew_point(p) for p in r.points],
    )


type PensionSection = GrewSection | OneValueSection | IncomeSection
type PensionIn = s.GrewSection | s.OneValueSection | s.IncomeSection


def pension_section_out(x: PensionIn) -> PensionSection:
    """A pension's own sections (MA-471)."""
    match x:
        case s.GrewSection():
            return GrewSection(
                kind=x.kind, title=x.title, start=x.start, ranges=[_grew_range(r) for r in x.ranges], aria=x.aria
            )
        case s.OneValueSection():
            return OneValueSection(kind=x.kind, title=x.title, head=x.head, text=x.text, note=x.note, ask=x.ask)
        case s.IncomeSection():
            return IncomeSection(
                kind=x.kind, title=x.title, fig=fig_out(x.fig), now=x.now, begins=x.begins, note=x.note
            )


def section_out(x: s.SheetSection) -> SheetSection:
    """An asset's sheet's section: the shared kinds, an MIS's own (MA-450), an investment account's (MA-459) and a
    pension's (MA-471)."""
    match x:
        case s.PayoutSection():
            return PayoutSection(
                kind=x.kind,
                title=x.title,
                aside=x.aside,
                stats=[stat_out(t) for t in x.stats],
                text=x.text,
                foot=x.foot,
            )
        case s.PayoutsSection():
            return PayoutsSection(
                kind=x.kind,
                title=x.title,
                aside=x.aside,
                paid=x.paid,
                so_far=fig_out(x.so_far),
                to_come=x.to_come,
                ahead=fig_out(x.ahead),
                steps=x.steps,
                done=x.done,
                years=[StripYear(label=y.label, span=y.span) for y in x.years],
                aria=x.aria,
                stats=[stat_out(t) for t in x.stats],
            )
        case s.MaturitySection():
            return MaturitySection(kind=x.kind, title=x.title, aside=x.aside, head=x.head, text=x.text)
        case s.CurveSection() | s.WentInSection() | s.ReturnsSection() | s.LedgerSection() | s.InsideSection():
            return account_section_out(x)
        case s.GrewSection() | s.OneValueSection() | s.IncomeSection():
            return pension_section_out(x)
        case _:
            return shared_section_out(x)


def record_sheet_out(doc: s.AssetSheet) -> RecordSheet:
    return RecordSheet(
        id=doc.id,
        kind=doc.kind,
        missing=true_or_none(doc.missing),
        over=doc.over,
        title=doc.title,
        sub=doc.sub,
        value=fig_out(doc.value),
        alt=fig_or_none(doc.alt),
        value_note=doc.value_note,
        value_edit=None if doc.value_edit is None else edit_out(doc.value_edit),
        value_source=source_or_none(doc.value_source),
        line=doc.line,
        secret=doc.secret,
        chips=[chip_out(c) for c in doc.chips],
        xirr=None if doc.xirr is None else xirr_chip_out(doc.xirr),
        sections=[section_out(x) for x in doc.sections],
        trail=_sheet_trail(doc.trail),
        admin=doc.admin,
        lock=doc.lock,
        ask=doc.ask,
        update=doc.update,
        masked=true_or_none(doc.masked),
        tags=tags_out(doc.tags),
        picture=None if doc.picture is None else picture_out(doc.picture),
        what=doc.what,
        where=doc.where,
        form=doc.form,
    )
