"""Home's two documents, the Overview and What we own and owe (MA-388, home-slice-design §6), mirroring the web's
`web/src/lib/wealth/overview.ts` for what H1 emits.

Names are snake_case here; the wire (`api/schemas/wealth.py`) is the web's camelCase. An amount is a whole-unit
`Decimal` with its currency; a ratio (a share, a place on an axis or round the ring) is a `Decimal` here and a JSON
number on the wire. The wealth maths composes them (`wealth/home.py`, `wealth/own_owe.py`); a viewer's are masked by
the services (`masked`, every amount 0, no `edit`). Pure: no I/O.

A held card is `WealthCard(id=<one of the cards the stub still draws>, title="", aside="", parts=())`: the backend's
place-holder, which the web fills from the stub (home-slice-design §6.4)."""

from decimal import Decimal
from typing import Annotated, Literal

from pydantic import Field

from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.money import Currency


class Fig(DomainModel):
    """An amount with the words that travel with it: "▲ £5,000", "≈ £97,778", "£347 a month"."""

    amount: Decimal
    currency: Currency
    pre: str | None = None
    post: str | None = None


class RecordEdit(DomainModel):
    """A figure an admin corrects in place (MA-201), in the record's own currency. `current` is the value as it stands,
    in the form a correction sends ("415000"); `lead` and `unit` stand before and after its digits; `note` is the line
    under Save; `sub` the quieter line under the figure's name ("Valued Thu 30 Apr 2026"). A `text` edit corrects one
    of a record's key details (MA-452): `current` is the text as the record keeps it, "" while it has none."""

    record_id: str
    field: str
    kind: Literal["rate", "amount", "date", "shares", "text"]
    label: str
    current: str
    lead: str | None = None
    unit: str | None = None
    currency: Currency | None = None
    note: str
    sub: str | None = None


class Meter(DomainModel):
    """`share` is how much of the track is filled, 0 to 1, of net worth, and `None` in a viewer's copy (MA-479); `note`
    opens with it in words and `rest` is the note without it, which is all a viewer is sent; `aria` what a screen reader
    hears for the bar."""

    label: str
    fig: Fig
    share: Decimal | None
    tone: Literal["meter", "owed"]
    note: str
    rest: str
    note_fig: Fig | None = None
    aria: str


class StackItem(DomainModel):
    label: str
    fig: Fig
    share: Decimal
    tone: Literal["chart-2", "chart-4", "chart-5"]
    note: str
    note_fig: Fig | None = None
    note_after: str | None = None


class Chip(DomainModel):
    tone: Literal["pause", "neutral", "add"]
    text: str


class DueItem(DomainModel):
    """`year` is shown only for a day beyond the months ahead."""

    id: str
    today: bool
    weekday: str
    day: str
    month: str
    year: str | None = None
    title: str
    note: str
    note_fig: Fig | None = None
    fig: Fig | None = None
    chip: Chip


class RunoffItem(DomainModel):
    """`share` is the loan's time left against the longest loan's, 0 to 1."""

    id: str
    name: str
    fig: Fig
    share: Decimal
    note: str
    note_fig: Fig | None = None
    ends: str
    aria: str


class AxisTick(DomainModel):
    """`at` is where along the axis, 0 to 1."""

    label: str
    at: Decimal


class RecordRow(DomainModel):
    """`lead` is the two letters that stand for the record until it has an icon (MA-241); `place` where it is held and
    in what ("UK · £"); `joint` each owner's name and share, for a joint record; `alt` the same value in the other
    currency; `edit` set when the value is one the reader corrects in place."""

    id: str
    lead: str
    name: str
    place: str
    joint: str | None = None
    note: str
    fig: Fig
    alt: Fig | None = None
    edit: RecordEdit | None = None


class StartItem(DomainModel):
    id: str
    icon: str
    title: str
    note: str
    action: str


# ---------- a card's parts, told apart by `kind` ----------


class MetersPart(DomainModel):
    kind: Literal["meters"]
    items: tuple[Meter, ...]


class StackPart(DomainModel):
    kind: Literal["stack"]
    aria: str
    items: tuple[StackItem, ...]


class DuePart(DomainModel):
    kind: Literal["due"]
    items: tuple[DueItem, ...]


class RunoffPart(DomainModel):
    kind: Literal["runoff"]
    items: tuple[RunoffItem, ...]
    axis: tuple[AxisTick, ...]


class RowsPart(DomainModel):
    kind: Literal["rows"]
    items: tuple[RecordRow, ...]


class ListPart(DomainModel):
    kind: Literal["list"]
    items: tuple[StartItem, ...]


class TextPart(DomainModel):
    """`to_viewer` is what a viewer's copy says in place of `text`, where the text sets what is owned against what is
    owed (MA-479)."""

    kind: Literal["text"]
    text: str
    to_viewer: str | None = None
    fig: Fig | None = None
    after: str | None = None


class LinkPart(DomainModel):
    kind: Literal["link"]
    text: str
    href: str


class OwnOwePart(DomainModel):
    """Home's own-owe chart card: it reads its own document (`OwnOwe`) for the view and currency it names."""

    kind: Literal["ownowe"]
    view: str
    currency: Currency


type Part = Annotated[
    MetersPart | StackPart | DuePart | RunoffPart | RowsPart | ListPart | TextPart | LinkPart | OwnOwePart,
    Field(discriminator="kind"),
]


# ---------- the Overview ----------


class WealthCard(DomainModel):
    """`aside` is the quiet words at the title's right, after `aside_fig` if there is one."""

    id: str
    title: str
    aside: str
    aside_fig: Fig | None = None
    parts: tuple[Part, ...]


class CardRow(DomainModel):
    """`two` is the page's two columns; `one` a single full-width column."""

    layout: Literal["two", "one"]
    columns: tuple[tuple[WealthCard, ...], ...]


class Hero(DomainModel):
    """`net` is absent while the household has no records: the hero then says so in words, never £0."""

    over: str
    net: Fig | None = None
    line: str
    rate: str


class ViewOption(DomainModel):
    id: str
    label: str


class Overview(DomainModel):
    """`masked` is set when the api masked it for a viewer (§11): every amount 0, no `edit`; the door draws it in
    privacy mode."""

    empty: bool
    head: str
    view: str
    views: tuple[ViewOption, ...]
    currency: Currency
    hero: Hero
    rows: tuple[CardRow, ...]
    foot: str
    masked: bool = False


# ---------- What we own and owe ----------


class RingPart(DomainModel):
    """A kind of what is owned (outer ring) or a loan (inner ring): a segment and its row. `share` is of what is owned
    (a kind) or of what is owed (a loan), 0 to 1, and `share_text` as the row writes it ("74.1%", "under 0.1%"); `start`
    (the wire's `from`) and `arc` place its segment, 0 to 1, both rings on one scale, and in a viewer's copy each ring
    on its own (MA-479); `href` is where a second press goes."""

    id: str
    label: str
    note: str
    fig: Fig
    alt: Fig | None = None
    share: Decimal
    share_text: str
    start: Decimal
    arc: Decimal
    tone: Literal["c1", "c2", "c3", "c4", "c5", "owed"]
    href: str


class PaidRow(DomainModel):
    """A card with nothing owed on it: listed so the list is whole, never a segment."""

    id: str
    label: str
    note: str
    fig: Fig


class OwnOwe(DomainModel):
    """`state` is `empty` while nothing owned or owed is on record. `owe_share` is what is owed against what is owned
    (it passes 1 when more is owed than owned) and `owe_share_text` it in words ("36%"), both `None` in a viewer's copy
    (MA-479). `aria` holds shares only, so it holds in privacy mode. `masked` as on the Overview."""

    state: Literal["ready", "empty"]
    aside: str
    own_label: str
    owe_label: str
    of_own: str
    own: Fig
    owe: Fig
    owe_share: Decimal | None
    owe_share_text: str | None
    kinds: tuple[RingPart, ...]
    loans: tuple[RingPart, ...]
    paid: tuple[PaidRow, ...]
    nothing_owed: bool
    key: str
    aria: str
    masked: bool = False
