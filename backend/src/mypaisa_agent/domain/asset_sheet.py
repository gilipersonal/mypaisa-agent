"""One asset's sheet (MA-217, home-slice-design §12.2), mirroring the web's `RecordSheet` in
`web/src/lib/wealth/records.ts` for what the api emits.

Names are snake_case here; the wire (`api/schemas/assets.py`) is the web's camelCase. A chart's places (`at`, `x`, `y`,
a line's points) are `Decimal` here and JSON numbers on the wire; an optional field is `None` here and omitted on the
wire. A price or NAV figure has its `amount` to 2 places (`Decimal("87.30")`); every other `Fig.amount` is whole. The
wealth maths composes it (`wealth/asset_sheet.py`). Pure: no I/O."""

from decimal import Decimal
from typing import Annotated, Literal

from pydantic import Field

from mypaisa_agent.domain.assets import DatedRow, RecChip, Stat, XirrChip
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


class EventsSection(DomainModel):
    kind: Literal["events"]
    title: str
    aside: str
    rows: tuple[DatedRow, ...]
    link: str | None = None
    foot: str | None = None


class FileRow(DomainModel):
    """A kept file on a sheet (MA-148): `id` is its document's, which Open sends; `name` the name it came with."""

    name: str
    note: str
    id: str | None = None


class FilesSection(DomainModel):
    """A record's kept files, newest first (MA-148); with none, `rows` is `()` and `empty` says so."""

    kind: Literal["files"]
    aside: str
    rows: tuple[FileRow, ...]
    empty: str | None = None


type SheetSection = Annotated[
    ChartSection | SingleSection | StatsSection | CalloutSection | EventsSection | FilesSection,
    Field(discriminator="kind"),
]


# ---------- the sheet ----------


class AssetSheet(DomainModel):
    """One asset's sheet. `missing` is set for an id with no record, or a deleted one; `value_edit` when the reader
    corrects the value in place; `xirr` the method chip with its working, for a record that takes an XIRR; `lock` the
    line a member who is not an admin reads in place of the pencil; `ask` and `update` what the chat opens with."""

    id: str
    kind: Literal["asset"] = "asset"
    missing: bool = False
    over: str
    title: str
    sub: str
    value: Fig
    alt: Fig | None = None
    value_note: str | None = None
    value_edit: RecordEdit | None = None
    line: str | None = None
    secret: str | None = None
    chips: tuple[RecChip, ...]
    xirr: XirrChip | None = None
    sections: tuple[SheetSection, ...]
    admin: bool
    lock: str | None = None
    ask: str
    update: str
