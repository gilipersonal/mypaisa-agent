"""The Debts page (MA-447), mirroring the web's `DebtsPage` in `web/src/lib/wealth/records.ts` for what the api emits:
the loans and the cards with how much of each is repaid, what is coming up, and beside them what we owe and how it runs
off.

Names are snake_case here; the wire (`api/schemas/debts.py`) is the web's camelCase. An amount is a `Fig` with its
currency; a ratio (a share, a chart's place) is a `Decimal` here and a JSON number on the wire; an optional field is
`None` here and omitted on the wire. The parts the page shares with Assets (`SummaryHero`, `Stat`, `DatedRow`,
`GroupRest`, `KindNoun`, `ShowAll`) and with a sheet's chart (`ChartTick`, `ChartDot`, `LegendItem`) are theirs. The
wealth maths composes it (`wealth/debts.py`). Pure: no I/O."""

from decimal import Decimal
from typing import Literal

from mypaisa_agent.domain.asset_sheet import ChartDot, ChartTick, LegendItem
from mypaisa_agent.domain.assets import DatedRow, GroupRest, KindNoun, PartLine, PartsChart, ShowAll, SummaryHero
from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.debt_drawn import DebtsDrawn
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig

DebtKindId = Literal["loans", "cards"]


class Repaid(DomainModel):
    """A loan's progress: `share` of what was borrowed is repaid, 0 to 1, and `text` it in words ("17% repaid")."""

    share: Decimal
    text: str


class DebtRow(DomainModel):
    """`lead` is the two letters that stand for the record until it has an icon (MA-241); `alt` the balance in the
    head's currency, when it is not the record's; `part` its part of its kind's total, 0 to 1 (MA-484)."""

    id: str
    href: str
    lead: str
    name: str
    note: str
    fig: Fig
    alt: Fig | None = None
    repaid: Repaid | None = None
    rest_if: GroupRest | None = None
    part: Decimal | None = None


class DebtGroup(DomainModel):
    """A kind's rows: `share` is the kind's part of what the view owes, 0 to 1, and `share_text` it in words; `line`
    how many are joint and how many in India; `rest` the line for the rows below the fold."""

    id: DebtKindId
    label: str
    name: str
    noun: KindNoun
    tone: Literal["owed"]
    total: Fig
    count: int
    share: Decimal
    share_text: str
    line: str
    rows: tuple[DebtRow, ...]
    rest: GroupRest | None = None
    all: ShowAll | None = None


class LoanLeft(DomainModel):
    """What is left of one loan in a month of the run-off, in the page's currency (MA-446)."""

    id: str
    fig: Fig


class RunoffMonth(DomainModel):
    """The run-off read at one month (MA-446): `left` what is owed once that month's payments are made, `alt` the same
    in rupees (in pounds when the page is in rupees) at today's rate; `loans` each loan still running, adding up to
    `left`, and `kinds` their sums by kind of loan; `note` the loans whose last payment falls in the month."""

    month: str
    label: str
    left: Fig
    alt: Fig | None = None
    kinds: tuple[PartLine, ...]
    loans: tuple[LoanLeft, ...]
    note: str | None = None


class RunoffChart(DomainModel):
    """What is owed month by month to the day the last loan ends: `value` the line's points as (x, y), each 0 to 1;
    `months` the line read at each point, one per point, in the same order (MA-446)."""

    kind: Literal["runoff"]
    value: tuple[tuple[Decimal, Decimal], ...]
    ys: tuple[ChartTick, ...]
    xs: tuple[ChartTick, ...]
    scale_right: bool | None = None
    dots: tuple[ChartDot, ...]
    legend: tuple[LegendItem, ...]
    aria: str
    months: tuple[RunoffMonth, ...]


class OweRow(DomainModel):
    """A row of By member: what one member owes, pays each month and has left to pay in interest; `total` on the
    household's row."""

    label: str
    owes: Fig
    month: Fig
    interest: Fig
    total: bool = False


class ByMember(DomainModel):
    rows: tuple[OweRow, ...]
    note: str


class JointLoan(DomainModel):
    """In a member's view, the joint loan in words."""

    title: str
    aside: str
    text: str


class CardSummary(DomainModel):
    title: str
    aside: str
    lead: str
    text: str
    rows: tuple[DatedRow, ...]
    foot: str


class DebtsSummary(DomainModel):
    hero: SummaryHero
    runoff: RunoffChart
    by_member: ByMember | None = None
    joint: JointLoan | None = None
    card: CardSummary | None = None
    chart: PartsChart | None = None


class DebtsPage(DomainModel):
    """`empty` while the view owes nothing; `few` set for twelve debts or fewer, which the page lists in full; `drawn`
    what its drawing is drawn from (MA-496), absent while the view has no debt."""

    empty: bool
    head: str
    admin: bool
    groups: tuple[DebtGroup, ...]
    coming_up: tuple[DatedRow, ...]
    summary: DebtsSummary
    currency: Currency
    few: bool = False
    drawn: DebtsDrawn | None = None
