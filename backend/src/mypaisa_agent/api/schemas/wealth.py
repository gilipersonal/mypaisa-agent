"""Home's documents on the wire (MA-388, home-slice-design §6): `Overview`, `OwnOwe` and `Rates`, as the web's types
name them (`web/src/lib/wealth/overview.ts`, `web/src/lib/formatting/fx.ts`), so the generated client reads
`components['schemas']['Overview']` where the web expects its own `Overview`, with no cast.

The wire is the web's camelCase; `RingPart.start` is `from`. An amount is a decimal string ("859224", never
"859224.00"); a ratio is a JSON number; a day is ISO text. An optional field is omitted, never null, and its schema is
not nullable, so the generated TypeScript is `field?: T`. `masked` is present only when true. Built from the domain's
documents (`domain/overview.py`, `domain/rates.py`) by the `*_out` functions below, so the API can change without the
domain."""

from datetime import date
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel
from pydantic.json_schema import SkipJsonSchema

from mypaisa_agent.domain import overview as d
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.numbers import decimal_text
from mypaisa_agent.domain.rates import DayRates


class Wire(BaseModel):
    model_config = ConfigDict(frozen=True, alias_generator=to_camel, validate_by_name=True, validate_by_alias=True)


class Fig(Wire):
    amount: str
    currency: Currency
    pre: str | SkipJsonSchema[None] = None
    post: str | SkipJsonSchema[None] = None


class RecordEdit(Wire):
    record_id: str
    field: str
    kind: Literal["rate", "amount", "date", "shares", "text"]
    label: str
    current: str
    lead: str | SkipJsonSchema[None] = None
    unit: str | SkipJsonSchema[None] = None
    currency: Currency | SkipJsonSchema[None] = None
    note: str
    sub: str | SkipJsonSchema[None] = None


class Meter(Wire):
    """`share` is absent when the api masked the document for a viewer (MA-479)."""

    label: str
    fig: Fig
    share: float | SkipJsonSchema[None] = None
    tone: Literal["meter", "owed"]
    note: str
    note_fig: Fig | SkipJsonSchema[None] = None
    aria: str


class StackItem(Wire):
    label: str
    fig: Fig
    share: float
    tone: Literal["chart-2", "chart-4", "chart-5"]
    note: str
    note_fig: Fig | SkipJsonSchema[None] = None
    note_after: str | SkipJsonSchema[None] = None


class Chip(Wire):
    tone: Literal["pause", "neutral", "add"]
    text: str


class DueItem(Wire):
    id: str
    today: bool
    weekday: str
    day: str
    month: str
    year: str | SkipJsonSchema[None] = None
    title: str
    note: str
    note_fig: Fig | SkipJsonSchema[None] = None
    fig: Fig | SkipJsonSchema[None] = None
    chip: Chip


class RunoffItem(Wire):
    id: str
    name: str
    fig: Fig
    share: float
    note: str
    note_fig: Fig | SkipJsonSchema[None] = None
    ends: str
    aria: str


class AxisTick(Wire):
    label: str
    at: float


class RecordRow(Wire):
    id: str
    lead: str
    name: str
    place: str
    joint: str | SkipJsonSchema[None] = None
    note: str
    fig: Fig
    alt: Fig | SkipJsonSchema[None] = None
    edit: RecordEdit | SkipJsonSchema[None] = None


class StartItem(Wire):
    id: str
    icon: str
    title: str
    note: str
    action: str


class MetersPart(Wire):
    kind: Literal["meters"]
    items: list[Meter]


class StackPart(Wire):
    kind: Literal["stack"]
    aria: str
    items: list[StackItem]


class DuePart(Wire):
    kind: Literal["due"]
    items: list[DueItem]


class RunoffPart(Wire):
    kind: Literal["runoff"]
    items: list[RunoffItem]
    axis: list[AxisTick]


class RowsPart(Wire):
    kind: Literal["rows"]
    items: list[RecordRow]


class ListPart(Wire):
    kind: Literal["list"]
    items: list[StartItem]


class TextPart(Wire):
    kind: Literal["text"]
    text: str
    fig: Fig | SkipJsonSchema[None] = None
    after: str | SkipJsonSchema[None] = None


class LinkPart(Wire):
    kind: Literal["link"]
    text: str
    href: str


class OwnOwePart(Wire):
    kind: Literal["ownowe"]
    view: str
    currency: Currency


type Part = Annotated[
    MetersPart | StackPart | DuePart | RunoffPart | RowsPart | ListPart | TextPart | LinkPart | OwnOwePart,
    Field(discriminator="kind"),
]


class WealthCard(Wire):
    id: str
    title: str
    aside: str
    aside_fig: Fig | SkipJsonSchema[None] = None
    parts: list[Part]


class CardRow(Wire):
    layout: Literal["two", "one"]
    columns: list[list[WealthCard]]


class Hero(Wire):
    over: str
    net: Fig | SkipJsonSchema[None] = None
    line: str
    rate: str


class ViewOption(Wire):
    id: str
    label: str


class Overview(Wire):
    """Home's Overview (GET /v1/overview). `masked` is present, and true, only when the api masked it for a viewer."""

    empty: bool
    head: str
    view: str
    views: list[ViewOption]
    currency: Currency
    hero: Hero
    rows: list[CardRow]
    foot: str
    masked: Literal[True] | SkipJsonSchema[None] = None


class RingPart(Wire):
    id: str
    label: str
    note: str
    fig: Fig
    alt: Fig | SkipJsonSchema[None] = None
    share: float
    share_text: str
    start: float = Field(serialization_alias="from", validation_alias="from")
    arc: float
    tone: Literal["c1", "c2", "c3", "c4", "c5", "owed"]
    href: str


class PaidRow(Wire):
    id: str
    label: str
    note: str
    fig: Fig


class OwnOwe(Wire):
    """What we own and owe (GET /v1/own-owe). `masked` as on the Overview; `oweShare` and `oweShareText` are absent with
    it, and each ring is then on a scale of its own (MA-479)."""

    state: Literal["ready", "empty"]
    aside: str
    own_label: str
    owe_label: str
    of_own: str
    own: Fig
    owe: Fig
    owe_share: float | SkipJsonSchema[None] = None
    owe_share_text: str | SkipJsonSchema[None] = None
    kinds: list[RingPart]
    loans: list[RingPart]
    paid: list[PaidRow]
    nothing_owed: bool
    key: str
    aria: str
    masked: Literal[True] | SkipJsonSchema[None] = None


class PerPound(BaseModel):
    """Units of each currency to £1, as decimal strings: GBP "1", INR "110.18", USD "1.2485", EUR "1.17"."""

    model_config = ConfigDict(frozen=True)

    GBP: str
    INR: str
    USD: str
    EUR: str


class Rates(Wire):
    """The day's reference rates the household's figures are at (GET /v1/rates)."""

    day: date
    per_pound: PerPound


# ---------- from the domain's documents ----------


def fig_out(f: d.Fig) -> Fig:
    return Fig(amount=decimal_text(f.amount), currency=f.currency, pre=f.pre, post=f.post)


def _share_or_none(n: Decimal | None) -> float | None:
    return None if n is None else float(n)


def _fig_or_none(f: d.Fig | None) -> Fig | None:
    return None if f is None else fig_out(f)


def edit_out(e: d.RecordEdit) -> RecordEdit:
    return RecordEdit(
        record_id=e.record_id,
        field=e.field,
        kind=e.kind,
        label=e.label,
        current=e.current,
        lead=e.lead,
        unit=e.unit,
        currency=e.currency,
        note=e.note,
        sub=e.sub,
    )


def _meter(m: d.Meter) -> Meter:
    return Meter(
        label=m.label,
        fig=fig_out(m.fig),
        share=_share_or_none(m.share),
        tone=m.tone,
        note=m.note,
        note_fig=_fig_or_none(m.note_fig),
        aria=m.aria,
    )


def _stack_item(s: d.StackItem) -> StackItem:
    return StackItem(
        label=s.label,
        fig=fig_out(s.fig),
        share=float(s.share),
        tone=s.tone,
        note=s.note,
        note_fig=_fig_or_none(s.note_fig),
        note_after=s.note_after,
    )


def _due_item(i: d.DueItem) -> DueItem:
    return DueItem(
        id=i.id,
        today=i.today,
        weekday=i.weekday,
        day=i.day,
        month=i.month,
        year=i.year,
        title=i.title,
        note=i.note,
        note_fig=_fig_or_none(i.note_fig),
        fig=_fig_or_none(i.fig),
        chip=Chip(tone=i.chip.tone, text=i.chip.text),
    )


def _runoff_item(i: d.RunoffItem) -> RunoffItem:
    return RunoffItem(
        id=i.id,
        name=i.name,
        fig=fig_out(i.fig),
        share=float(i.share),
        note=i.note,
        note_fig=_fig_or_none(i.note_fig),
        ends=i.ends,
        aria=i.aria,
    )


def _record_row(r: d.RecordRow) -> RecordRow:
    return RecordRow(
        id=r.id,
        lead=r.lead,
        name=r.name,
        place=r.place,
        joint=r.joint,
        note=r.note,
        fig=fig_out(r.fig),
        alt=_fig_or_none(r.alt),
        edit=None if r.edit is None else edit_out(r.edit),
    )


def part_out(p: d.Part) -> Part:  # noqa: PLR0911 - one return per kind of part
    match p:
        case d.MetersPart():
            return MetersPart(kind=p.kind, items=[_meter(m) for m in p.items])
        case d.StackPart():
            return StackPart(kind=p.kind, aria=p.aria, items=[_stack_item(s) for s in p.items])
        case d.DuePart():
            return DuePart(kind=p.kind, items=[_due_item(i) for i in p.items])
        case d.RunoffPart():
            return RunoffPart(
                kind=p.kind,
                items=[_runoff_item(i) for i in p.items],
                axis=[AxisTick(label=t.label, at=float(t.at)) for t in p.axis],
            )
        case d.RowsPart():
            return RowsPart(kind=p.kind, items=[_record_row(r) for r in p.items])
        case d.ListPart():
            return ListPart(
                kind=p.kind,
                items=[StartItem(id=i.id, icon=i.icon, title=i.title, note=i.note, action=i.action) for i in p.items],
            )
        case d.TextPart():
            return TextPart(kind=p.kind, text=p.text, fig=_fig_or_none(p.fig), after=p.after)
        case d.LinkPart():
            return LinkPart(kind=p.kind, text=p.text, href=p.href)
        case d.OwnOwePart():
            return OwnOwePart(kind=p.kind, view=p.view, currency=p.currency)


def _card(c: d.WealthCard) -> WealthCard:
    return WealthCard(
        id=c.id,
        title=c.title,
        aside=c.aside,
        aside_fig=_fig_or_none(c.aside_fig),
        parts=[part_out(p) for p in c.parts],
    )


def overview_out(doc: d.Overview) -> Overview:
    return Overview(
        empty=doc.empty,
        head=doc.head,
        view=doc.view,
        views=[ViewOption(id=v.id, label=v.label) for v in doc.views],
        currency=doc.currency,
        hero=Hero(over=doc.hero.over, net=_fig_or_none(doc.hero.net), line=doc.hero.line, rate=doc.hero.rate),
        rows=[CardRow(layout=r.layout, columns=[[_card(c) for c in column] for column in r.columns]) for r in doc.rows],
        foot=doc.foot,
        masked=True if doc.masked else None,
    )


def _ring_part(r: d.RingPart) -> RingPart:
    return RingPart(
        id=r.id,
        label=r.label,
        note=r.note,
        fig=fig_out(r.fig),
        alt=_fig_or_none(r.alt),
        share=float(r.share),
        share_text=r.share_text,
        start=float(r.start),
        arc=float(r.arc),
        tone=r.tone,
        href=r.href,
    )


def own_owe_out(doc: d.OwnOwe) -> OwnOwe:
    return OwnOwe(
        state=doc.state,
        aside=doc.aside,
        own_label=doc.own_label,
        owe_label=doc.owe_label,
        of_own=doc.of_own,
        own=fig_out(doc.own),
        owe=fig_out(doc.owe),
        owe_share=_share_or_none(doc.owe_share),
        owe_share_text=doc.owe_share_text,
        kinds=[_ring_part(k) for k in doc.kinds],
        loans=[_ring_part(k) for k in doc.loans],
        paid=[PaidRow(id=p.id, label=p.label, note=p.note, fig=fig_out(p.fig)) for p in doc.paid],
        nothing_owed=doc.nothing_owed,
        key=doc.key,
        aria=doc.aria,
        masked=True if doc.masked else None,
    )


def rates_out(rates: DayRates) -> Rates:
    rate = {ccy: decimal_text(value) for ccy, value in rates.per_pound.items()}
    return Rates(day=rates.day, per_pound=PerPound(GBP=rate["GBP"], INR=rate["INR"], USD=rate["USD"], EUR=rate["EUR"]))
