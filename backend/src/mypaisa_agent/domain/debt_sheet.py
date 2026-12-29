"""One loan's or card's sheet (MA-447), mirroring the web's `RecordSheet` of kind `debt` in
`web/src/lib/wealth/records.ts` for what the api emits: its balance against its plan, its terms, interest against
principal by year, the prepayment what-ifs, its events and its files.

Names are snake_case here; the wire (`api/schemas/debts.py`) is the web's camelCase. A bar's height is a `Decimal` from
0 to 1 here and a JSON number on the wire; an optional field is `None` here and omitted on the wire. The sections an
asset's sheet has too are `domain/asset_sheet.py`'s; the bars and the what-ifs are a debt's alone. The wealth maths
composes it (`wealth/debt_sheet.py`). Pure: no I/O."""

from decimal import Decimal
from typing import Annotated, Literal

from pydantic import Field

from mypaisa_agent.domain.asset_sheet import (
    CalloutSection,
    ChartSection,
    EventsSection,
    FilesSection,
    KeyDetailsSection,
    SingleSection,
    StatsSection,
)
from mypaisa_agent.domain.assets import RecChip, Stat
from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.debt_drawn import DebtDrawn
from mypaisa_agent.domain.overview import Fig, RecordEdit


class BarYear(DomainModel):
    """A calendar year's EMIs: `interest` and `principal` each of the tallest year's, 0 to 1; `ahead` for a year still
    to come, `now` for this one; `tick` when its label is shown under the bar."""

    label: str
    interest: Decimal
    principal: Decimal
    ahead: bool
    now: bool
    tick: bool


class BarsSection(DomainModel):
    kind: Literal["bars"]
    title: str
    aside: str
    years: tuple[BarYear, ...]
    stats: tuple[Stat, ...]
    note: str


class WhatIf(DomainModel):
    id: str
    icon: str
    title: str
    note: str
    saves: str


class WhatIfsSection(DomainModel):
    kind: Literal["whatifs"]
    title: str
    aside: str
    rows: tuple[WhatIf, ...]
    note: str


type DebtSection = Annotated[
    ChartSection
    | SingleSection
    | StatsSection
    | CalloutSection
    | BarsSection
    | WhatIfsSection
    | EventsSection
    | KeyDetailsSection
    | FilesSection,
    Field(discriminator="kind"),
]


class DebtSheet(DomainModel):
    """One debt's sheet. `missing` is set for an id with no debt on record (an asset's id, a deleted record's, or none
    at all); `lock` is the line a member who is not an admin reads in place of the pencil; `ask` and `update` what the
    chat opens with; `drawn` what its drawing is drawn from (MA-496), on every sheet but the missing one."""

    id: str
    kind: Literal["debt"] = "debt"
    missing: bool = False
    over: str
    title: str
    sub: str
    value: Fig
    alt: Fig | None = None
    value_note: str | None = None
    value_edit: RecordEdit | None = None
    line: str | None = None
    lock: str | None = None
    chips: tuple[RecChip, ...]
    admin: bool
    ask: str
    update: str
    sections: tuple[DebtSection, ...]
    drawn: DebtDrawn | None = None
