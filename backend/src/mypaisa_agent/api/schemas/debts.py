"""Debts' documents on the wire (MA-447): `DebtsPage` and `DebtSheet`, as the web's types name them
(`web/src/lib/wealth/records.ts` `DebtsPage`, and `RecordSheet` of kind `debt`).

As Assets' (`api/schemas/assets.py`), whose parts they reuse: the wire is the web's camelCase; a ratio, a bar's height
and a chart's place are JSON numbers; an optional field is omitted, never null, and its schema is not nullable, so the
generated TypeScript is `field?: T`. `missing`, `total` and `few` are present only when true. An amount is a decimal
string, whole as `decimal_text` writes it. Built from the domain's documents (`domain/debts.py`,
`domain/debt_sheet.py`) by the `*_out` functions below, so the API can change without the domain."""

from decimal import Decimal
from typing import Annotated, Literal

from pydantic import Field
from pydantic.json_schema import SkipJsonSchema

from mypaisa_agent.api.schemas.assets import (
    CalloutSection,
    ChartDot,
    ChartSection,
    ChartTick,
    DatedRow,
    EventsSection,
    FilesSection,
    GroupRest,
    KeyDetailsSection,
    KindNoun,
    LegendItem,
    PartLine,
    PartsChart,
    RecChip,
    ShowAll,
    SingleSection,
    Stat,
    StatsSection,
    SummaryHero,
    chart_parts_out,
    chip_out,
    dated_out,
    line_out,
    part_out,
    rest_out,
    shared_section_out,
    stat_out,
)
from mypaisa_agent.api.schemas.bits import fig_out
from mypaisa_agent.api.schemas.debt_drawn import DebtDrawn, DebtsDrawn, debt_drawn_out, debts_drawn_out
from mypaisa_agent.api.schemas.wealth import Fig, RecordEdit, Wire, edit_out
from mypaisa_agent.domain import asset_sheet as sh
from mypaisa_agent.domain import debt_sheet as s
from mypaisa_agent.domain import debts as d
from mypaisa_agent.domain import overview as o
from mypaisa_agent.domain.money import Currency

# ---------- the page ----------


class Repaid(Wire):
    share: float
    text: str


class DebtRow(Wire):
    id: str
    href: str
    lead: str
    name: str
    note: str
    fig: Fig
    alt: Fig | SkipJsonSchema[None] = None
    repaid: Repaid | SkipJsonSchema[None] = None
    rest_if: GroupRest | SkipJsonSchema[None] = None
    part: float | SkipJsonSchema[None] = None


class DebtGroup(Wire):
    id: Literal["loans", "cards"]
    label: str
    name: str
    noun: KindNoun
    tone: Literal["owed"]
    total: Fig
    count: int
    share: float
    share_text: str
    line: str
    rows: list[DebtRow]
    rest: GroupRest | SkipJsonSchema[None] = None
    all: ShowAll | SkipJsonSchema[None] = None


class LoanLeft(Wire):
    id: str
    fig: Fig


class RunoffMonth(Wire):
    month: str
    label: str
    left: Fig
    alt: Fig | SkipJsonSchema[None] = None
    kinds: list[PartLine]
    loans: list[LoanLeft]
    note: str | SkipJsonSchema[None] = None


class RunoffChart(Wire):
    kind: Literal["runoff"]
    value: list[tuple[float, float]]
    ys: list[ChartTick]
    xs: list[ChartTick]
    scale_right: bool | SkipJsonSchema[None] = None
    dots: list[ChartDot]
    legend: list[LegendItem]
    aria: str
    months: list[RunoffMonth]


class OweRow(Wire):
    label: str
    owes: Fig
    month: Fig
    interest: Fig
    total: Literal[True] | SkipJsonSchema[None] = None


class ByMember(Wire):
    rows: list[OweRow]
    note: str


class JointLoan(Wire):
    title: str
    aside: str
    text: str


class CardSummary(Wire):
    title: str
    aside: str
    lead: str
    text: str
    rows: list[DatedRow]
    foot: str


class DebtsSummary(Wire):
    hero: SummaryHero
    runoff: RunoffChart
    by_member: ByMember | SkipJsonSchema[None] = None
    joint: JointLoan | SkipJsonSchema[None] = None
    card: CardSummary | SkipJsonSchema[None] = None
    chart: PartsChart | SkipJsonSchema[None] = None


class DebtsPage(Wire):
    """The Debts page (GET /v1/debts)."""

    empty: bool
    head: str
    admin: bool
    groups: list[DebtGroup]
    coming_up: list[DatedRow]
    summary: DebtsSummary
    currency: Currency
    few: Literal[True] | SkipJsonSchema[None] = None
    drawn: DebtsDrawn | SkipJsonSchema[None] = None


# ---------- the sheet ----------


class BarYear(Wire):
    label: str
    interest: float
    principal: float
    ahead: bool
    now: bool
    tick: bool


class BarsSection(Wire):
    kind: Literal["bars"]
    title: str
    aside: str
    years: list[BarYear]
    stats: list[Stat]
    note: str


class WhatIf(Wire):
    id: str
    icon: str
    title: str
    note: str
    saves: str


class WhatIfsSection(Wire):
    kind: Literal["whatifs"]
    title: str
    aside: str
    rows: list[WhatIf]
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


class DebtSheet(Wire):
    """One debt's sheet (GET /v1/debts/{record_id}). `missing` is present, and true, only for an id with no debt on
    record: an asset's id, a deleted record's, or none at all."""

    id: str
    kind: Literal["debt"]
    missing: Literal[True] | SkipJsonSchema[None] = None
    over: str
    title: str
    sub: str
    value: Fig
    alt: Fig | SkipJsonSchema[None] = None
    value_note: str | SkipJsonSchema[None] = None
    line: str | SkipJsonSchema[None] = None
    lock: str | SkipJsonSchema[None] = None
    value_edit: RecordEdit | SkipJsonSchema[None] = None
    chips: list[RecChip]
    admin: bool
    ask: str
    update: str
    sections: list[DebtSection]
    drawn: DebtDrawn | SkipJsonSchema[None] = None


# ---------- from the domain's documents ----------


def _fig_or_none(f: o.Fig | None) -> Fig | None:
    return None if f is None else fig_out(f)


def _true_or_none(flag: bool) -> Literal[True] | None:  # noqa: FBT001 - a flag in, its wire form out
    return True if flag else None


def _points(points: tuple[tuple[Decimal, Decimal], ...]) -> list[tuple[float, float]]:
    return [(float(x), float(y)) for x, y in points]


def _row(r: d.DebtRow) -> DebtRow:
    return DebtRow(
        id=r.id,
        href=r.href,
        lead=r.lead,
        name=r.name,
        note=r.note,
        fig=fig_out(r.fig),
        alt=_fig_or_none(r.alt),
        repaid=None if r.repaid is None else Repaid(share=float(r.repaid.share), text=r.repaid.text),
        rest_if=rest_out(r.rest_if),
        part=part_out(r.part),
    )


def _group(g: d.DebtGroup) -> DebtGroup:
    return DebtGroup(
        id=g.id,
        label=g.label,
        name=g.name,
        noun=KindNoun(one=g.noun.one, many=g.noun.many),
        tone=g.tone,
        total=fig_out(g.total),
        count=g.count,
        share=float(g.share),
        share_text=g.share_text,
        line=g.line,
        rows=[_row(r) for r in g.rows],
        rest=rest_out(g.rest),
        all=None if g.all is None else ShowAll(label=g.all.label, href=g.all.href),
    )


def _tick(t: sh.ChartTick) -> ChartTick:
    return ChartTick(label=t.label, at=float(t.at), amount=t.amount)


def _dot(p: sh.ChartDot) -> ChartDot:
    return ChartDot(x=float(p.x), y=float(p.y), label=p.label, amount=_fig_or_none(p.amount), pre=p.pre, below=p.below)


def _runoff(c: d.RunoffChart) -> RunoffChart:
    return RunoffChart(
        kind=c.kind,
        value=_points(c.value),
        ys=[_tick(t) for t in c.ys],
        xs=[_tick(t) for t in c.xs],
        scale_right=c.scale_right,
        dots=[_dot(p) for p in c.dots],
        legend=[LegendItem(key=i.key, text=i.text) for i in c.legend],
        aria=c.aria,
        months=[
            RunoffMonth(
                month=m.month,
                label=m.label,
                left=fig_out(m.left),
                alt=_fig_or_none(m.alt),
                kinds=[line_out(k) for k in m.kinds],
                loans=[LoanLeft(id=n.id, fig=fig_out(n.fig)) for n in m.loans],
                note=m.note,
            )
            for m in c.months
        ],
    )


def _owe(r: d.OweRow) -> OweRow:
    return OweRow(
        label=r.label,
        owes=fig_out(r.owes),
        month=fig_out(r.month),
        interest=fig_out(r.interest),
        total=_true_or_none(r.total),
    )


def _summary(m: d.DebtsSummary) -> DebtsSummary:
    hero = m.hero
    return DebtsSummary(
        hero=SummaryHero(
            over=hero.over,
            aside=hero.aside,
            under=hero.under,
            total=fig_out(hero.total),
            alt=_fig_or_none(hero.alt),
            line=hero.line,
            parts=[stat_out(t) for t in hero.parts],
        ),
        runoff=_runoff(m.runoff),
        by_member=None
        if m.by_member is None
        else ByMember(rows=[_owe(r) for r in m.by_member.rows], note=m.by_member.note),
        joint=None if m.joint is None else JointLoan(title=m.joint.title, aside=m.joint.aside, text=m.joint.text),
        card=None
        if m.card is None
        else CardSummary(
            title=m.card.title,
            aside=m.card.aside,
            lead=m.card.lead,
            text=m.card.text,
            rows=[dated_out(r) for r in m.card.rows],
            foot=m.card.foot,
        ),
        chart=chart_parts_out(m.chart),
    )


def debts_page_out(doc: d.DebtsPage) -> DebtsPage:
    return DebtsPage(
        empty=doc.empty,
        head=doc.head,
        admin=doc.admin,
        groups=[_group(g) for g in doc.groups],
        coming_up=[dated_out(r) for r in doc.coming_up],
        summary=_summary(doc.summary),
        currency=doc.currency,
        few=_true_or_none(doc.few),
        drawn=debts_drawn_out(doc.drawn),
    )


def _section(x: s.DebtSection) -> DebtSection:
    match x:
        case s.BarsSection():
            return BarsSection(
                kind=x.kind,
                title=x.title,
                aside=x.aside,
                years=[
                    BarYear(
                        label=y.label,
                        interest=float(y.interest),
                        principal=float(y.principal),
                        ahead=y.ahead,
                        now=y.now,
                        tick=y.tick,
                    )
                    for y in x.years
                ],
                stats=[stat_out(t) for t in x.stats],
                note=x.note,
            )
        case s.WhatIfsSection():
            return WhatIfsSection(
                kind=x.kind,
                title=x.title,
                aside=x.aside,
                rows=[WhatIf(id=r.id, icon=r.icon, title=r.title, note=r.note, saves=r.saves) for r in x.rows],
                note=x.note,
            )
        case _:
            return shared_section_out(x)


def debt_sheet_out(doc: s.DebtSheet) -> DebtSheet:
    return DebtSheet(
        id=doc.id,
        kind=doc.kind,
        missing=_true_or_none(doc.missing),
        over=doc.over,
        title=doc.title,
        sub=doc.sub,
        value=fig_out(doc.value),
        alt=_fig_or_none(doc.alt),
        value_note=doc.value_note,
        line=doc.line,
        lock=doc.lock,
        value_edit=None if doc.value_edit is None else edit_out(doc.value_edit),
        chips=[chip_out(c) for c in doc.chips],
        admin=doc.admin,
        ask=doc.ask,
        update=doc.update,
        sections=[_section(x) for x in doc.sections],
        drawn=debt_drawn_out(doc.drawn),
    )
