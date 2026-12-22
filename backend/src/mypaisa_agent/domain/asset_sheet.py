"""One asset's sheet (MA-217, home-slice-design §12.2), mirroring the web's `RecordSheet` in
`web/src/lib/wealth/records.ts` for what the api emits.

Names are snake_case here; the wire (`api/schemas/assets.py`) is the web's camelCase. A chart's places (`at`, `x`, `y`,
a line's points) are `Decimal` here and JSON numbers on the wire; an optional field is `None` here and omitted on the
wire. A price or NAV figure has its `amount` to 2 places (`Decimal("87.30")`), and so has an MIS payout with paise and
any total or share of it that keeps them (MA-450); every other `Fig.amount` is whole. The
wealth maths composes it (`wealth/asset_sheet.py`). Pure: no I/O."""

from decimal import Decimal
from typing import Annotated, Literal

from pydantic import Field

from mypaisa_agent.domain.assets import Bit, DatedRow, PaymentWay, RecChip, RowSource, SheetTrail, Stat, XirrChip
from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.overview import Fig, RecordEdit

# ---------- the chart ----------


class ChartTick(DomainModel):
    """`at` is where along the axis, 0 to 1; `amount` set when the label is an amount (masked with the amounts)."""

    label: str
    at: Decimal
    amount: bool | None = None


class ChartDot(DomainModel):
    """A marked point at (`x`, `y`), each 0 to 1, with its label or amount; `below` puts the label under the dot."""

    x: Decimal
    y: Decimal
    label: str | None = None
    amount: Fig | None = None
    pre: str | None = None
    below: bool | None = None


class LegendItem(DomainModel):
    key: Literal["line", "dash", "dot"]
    text: str


class LineChart(DomainModel):
    """`value` is the line's points as (x, y), each 0 to 1; `dashed` a second, dashed line; `aria` what a screen reader
    hears for the chart."""

    kind: Literal["line"]
    value: tuple[tuple[Decimal, Decimal], ...]
    steps: bool | None = None
    dashed: tuple[tuple[Decimal, Decimal], ...] | None = None
    ys: tuple[ChartTick, ...]
    xs: tuple[ChartTick, ...]
    scale_right: bool | None = None
    dots: tuple[ChartDot, ...]
    legend: tuple[LegendItem, ...]
    aria: str


# ---------- a sheet's sections, told apart by `kind` ----------


class ChartSection(DomainModel):
    kind: Literal["chart"]
    chart: LineChart


class SingleSection(DomainModel):
    kind: Literal["single"]
    title: str
    text: str


class StatsSection(DomainModel):
    kind: Literal["stats"]
    title: str | None = None
    aside: str | None = None
    cols: Literal[2, 3, 4]
    stats: tuple[Stat, ...]
    note: str | None = None
    note_icon: str | None = None


class CalloutSection(DomainModel):
    kind: Literal["callout"]
    tone: Literal["ask", "warn"]
    title: str
    text: str


class LedgerEdits(DomainModel):
    amount: RecordEdit
    day: RecordEdit


class HistoryRow(DomainModel):
    """One payment in a history: `day` as the list writes it under its year ("Mon 1 Sep"), `on` with the year; `edits`
    an admin's two pencils."""

    id: str
    day: str
    on: str
    what: str
    fig: Fig
    way: PaymentWay | None = None  # what a payment was; none for a payout, which is the record's own
    source: RowSource | None = None
    edits: LedgerEdits | None = None


class HistoryYear(DomainModel):
    label: str
    said: tuple[Bit, ...]
    rows: tuple[HistoryRow, ...]


class HistoryFrom(DomainModel):
    """What every row was worked out from, when none was read one by one: a deposit's terms, and the file that gave
    them."""

    title: str
    text: tuple[Bit, ...]
    source: RowSource | None = None


class History(DomainModel):
    """A record's whole history, opened over the page (MA-464): `open` the button's words; `years` newest first."""

    open: str
    title: str
    sub: tuple[Bit, ...]
    years: tuple[HistoryYear, ...]
    worked: HistoryFrom | None = None
    foot: tuple[Bit, ...] = ()


class EventsSection(DomainModel):
    kind: Literal["events"]
    title: str
    aside: str
    rows: tuple[DatedRow, ...]
    history: History | None = None
    foot: str | None = None


class GaveMark(DomainModel):
    """One figure a file gave (MA-463): `id` as a row of the history names it; `top` and `height` where it is read on
    the photo, parts of its height."""

    id: str
    label: str
    fig: Fig | None = None
    text: str | None = None
    top: Decimal | None = None
    height: Decimal | None = None


class FileRow(DomainModel):
    """A kept file on a sheet (MA-148): `id` is its document's, which Open sends; `name` the name it came with. When it
    gave the record something (MA-463), `label` is its place among those that did ("Picture 3 of 5"), `gave` what it
    gave, and `marks` each figure. `under` is the month it was sent, its heading in the full list (MA-465)."""

    name: str
    note: str
    id: str | None = None
    label: str | None = None
    gave: tuple[Bit, ...] = ()
    marks: tuple[GaveMark, ...] = ()
    under: str | None = None


class FilesSection(DomainModel):
    """A record's kept files, newest first (MA-148); with none, `rows` is `()` and `empty` says so."""

    kind: Literal["files"]
    aside: str
    rows: tuple[FileRow, ...]
    empty: str | None = None


# ---------- an MIS deposit's payout (MA-450, board Web v4 · An MIS deposit) ----------


class PayoutSection(DomainModel):
    """The payout beside its rate, each `stats` cell drawn large with its note as its unit ("a month", "a year"), the
    sentence that joins them (`text`) and the payout in the head's money (`foot`); an admin corrects the rate there."""

    kind: Literal["payout"]
    title: str
    aside: str
    stats: tuple[Stat, ...]
    text: str
    foot: str | None = None


class StripYear(DomainModel):
    """A year under the strip of payouts: its label and how many of the strip's steps fall in it."""

    label: str
    span: int


class PayoutsSection(DomainModel):
    """The payouts so far and to come: `paid` ("20 of 60 paid") over `so_far`, `to_come` over `ahead`; a strip of
    `steps` steps, one a payout, the first `done` of them paid, with `years` under it and `aria` what a screen reader
    hears for it; then `stats`, the opening day an admin corrects in place and the last and next payout."""

    kind: Literal["payouts"]
    title: str
    aside: str
    paid: str
    so_far: Fig
    to_come: str
    ahead: Fig
    steps: int
    done: int
    years: tuple[StripYear, ...]
    aria: str
    stats: tuple[Stat, ...]


class MaturitySection(DomainModel):
    """What comes back at maturity (`head`) and the line under it (`text`)."""

    kind: Literal["maturity"]
    title: str
    aside: str
    head: str
    text: str


# ---------- a record's key details (MA-452, board Web v4 · Key details) ----------


class KeyDetail(DomainModel):
    """One key detail: its `label`, its `value` as shown ("Not applicable" with `blank` set, when the record has none),
    the quieter line under it (`note`); `private` when masking must hide the value (the account number);
    `document_id` the kept file it opens (Read from); `edit` the field an admin corrects in place; `source` the kept
    file it was read from (MA-466)."""

    id: str
    label: str
    value: str
    note: str | None = None
    blank: bool = False
    private: bool = False
    document_id: str | None = None
    edit: RecordEdit | None = None
    source: RowSource | None = None


class KeyDetailsSection(DomainModel):
    """A record's key details, just above Files: always the same rows in the same order (eight on an asset, seven on a
    debt, which has no Nominee), and the line under them (`foot`)."""

    kind: Literal["details"]
    title: str
    aside: str
    rows: tuple[KeyDetail, ...]
    foot: str | None = None


# ---------- an investment account (MA-459, board Web v4 · Investment account, 1a) ----------


class Secret(DomainModel):
    """A number that gives an amount away and carries no currency, as units do: masked to the system's dots."""

    text: str


class GainFig(DomainModel):
    """What the investments did: `fig` is its size with "▲ " or "▼ " before it, `pct` its part of what went in ("19.0%",
    "\u22124.0%"). At nothing the word is Gain, with no arrow and no `up`."""

    word: Literal["Gain", "Loss"]
    fig: Fig
    pct: str | None = None
    up: bool | None = None


class CurvePoint(DomainModel):
    """A recorded balance, never one worked out between two: `y` its height and `in_y` that of the money put in by then,
    each a part of the largest amount on the curve. `money_in` and `gain` are absent before any payment on record."""

    day: str
    label: str
    balance: Fig
    money_in: Fig | None = None
    gain: GainFig | None = None
    y: Decimal
    in_y: Decimal | None = None


class CurveStep(DomainModel):
    """The net money in from `day` on."""

    day: str
    y: Decimal


class CurveMark(DomainModel):
    day: str
    way: PaymentWay


class CurveRange(DomainModel):
    """A window on the curve, from `start` (the wire's `from`) to `end` (`to`): `low` and `high` its foot and head on
    the scale of `y`; `off` why it cannot be drawn; `said` what the range did, in a sentence."""

    id: Literal["1m", "6m", "1y", "tax", "all"]
    label: str
    off: str | None = None
    start: str
    end: str
    low: Decimal
    high: Decimal
    xs: tuple[ChartTick, ...]
    ys: tuple[ChartTick, ...]
    said: tuple[Bit, ...] | None = None


class CurveKey(DomainModel):
    key: Literal["balance", "in", "gain", "loss", "paid", "taken", "fee"]
    text: str


class CurveSection(DomainModel):
    """Recorded balances against the money put in, one account's or several together. `begin` (the wire's `start`) is
    the range shown first; `put_label` the money in's name in the reading; `aria` holds no amount."""

    kind: Literal["curve"]
    title: str
    points: tuple[CurvePoint, ...]
    steps: tuple[CurveStep, ...]
    marks: tuple[CurveMark, ...]
    ranges: tuple[CurveRange, ...]
    begin: Literal["all"] = "all"
    put_label: str
    legend: tuple[CurveKey, ...]
    foot: str
    aria: str


class WentInRow(DomainModel):
    """`share` is of the larger of the two, 0 to 1."""

    label: str
    fig: Fig
    share: Decimal


class WentInSection(DomainModel):
    """One balance and a known total put in: the two as bars, what to send for the curve (`text`), and what an admin's
    button opens the chat with (`ask`)."""

    kind: Literal["went_in"]
    title: str
    aside: str
    rows: tuple[WentInRow, ...]
    text: str
    ask: str | None = None


class ReturnCell(DomainModel):
    """One figure of an account's returns: `fig`, or `text` in its place ("Not on record"); `up` which way it went;
    `pct` and `note` the line under it; `chip` the XIRR's, with its working; `edit` an admin's pencil."""

    id: Literal["put_in", "taken_out", "gain", "xirr", "first", "last"]
    label: str
    fig: Fig | None = None
    text: str | None = None
    up: bool | None = None
    pct: str | None = None
    note: tuple[Bit, ...] = ()
    chip: XirrChip | None = None
    edit: RecordEdit | None = None


class ReturnsSection(DomainModel):
    """`foot` is a line each for what the figures leave out, or a total that differs from the dated payments."""

    kind: Literal["returns"]
    cells: tuple[ReturnCell, ...]
    foot: tuple[tuple[Bit, ...], ...] | None = None


class LedgerRow(DomainModel):
    """One payment, one balance, or a run of equal monthly payments; `edits` an admin's two pencils, on a single row
    only, never on a run; `under` a balance's year, its heading in the full list (MA-465)."""

    id: str
    title: tuple[Bit, ...]
    note: tuple[Bit, ...]
    fig: Fig
    way: PaymentWay | None = None  # what a payment was; none for a balance
    alt: Fig | None = None
    gain: GainFig | None = None
    edits: LedgerEdits | None = None
    source: RowSource | None = None
    under: str | None = None


class LedgerPayments(DomainModel):
    """`runs` is the short list: every run when there are five or fewer, else the newest three (MA-465); `history` every
    payment, absent when the short list is all of them."""

    label: str
    runs: tuple[LedgerRow, ...]
    history: History | None = None


class LedgerBalances(DomainModel):
    """Every balance, newest first; the first `first` show on the page, and `more` opens them all over it."""

    label: str
    first: int
    rows: tuple[LedgerRow, ...]
    more: str | None = None


class LedgerSection(DomainModel):
    kind: Literal["ledger"]
    title: str
    aside: str
    payments: LedgerPayments | None = None
    balances: LedgerBalances


class InsidePart(DomainModel):
    """A fund, a share or the cash inside an account: its value, its units, or both; `share` is its value's part of the
    account's balance, 0 to 1."""

    name: str
    fig: Fig | None = None
    units: Secret | None = None
    share: Decimal | None = None
    share_text: str | None = None


class InsideSection(DomainModel):
    kind: Literal["inside"]
    title: str
    aside: str | None = None
    rows: tuple[InsidePart, ...]
    empty: str | None = None
    foot: tuple[Bit, ...] | None = None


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
    | InsideSection,
    Field(discriminator="kind"),
]


# ---------- the sheet ----------


class SheetBack(DomainModel):
    """Where a sheet's way back goes when it is not the page's own list: every investment together (MA-459)."""

    href: Literal["/assets/investments"]
    label: str


class AssetSheet(DomainModel):
    """One asset's sheet. `missing` is set for an id with no record, or a deleted one; `value_edit` when the reader
    corrects the value in place, and `value_source` the file it was read from (MA-466); `xirr` the method chip with its
    working, for a record that takes an XIRR; `lock` the line a member who is not an admin reads in place of the pencil;
    `ask` and `update` what the chat opens with; `back` where an investment account's way back goes (MA-459);
    `trail` how its money got to what it is now (MA-469), absent on a record that is closed."""

    id: str
    kind: Literal["asset"] = "asset"
    missing: bool = False
    back: SheetBack | None = None
    over: str
    title: str
    sub: str
    value: Fig
    alt: Fig | None = None
    value_note: str | None = None
    value_edit: RecordEdit | None = None
    value_source: RowSource | None = None
    line: str | None = None
    secret: str | None = None
    chips: tuple[RecChip, ...]
    xirr: XirrChip | None = None
    sections: tuple[SheetSection, ...]
    trail: SheetTrail | None = None
    admin: bool
    lock: str | None = None
    ask: str
    update: str
