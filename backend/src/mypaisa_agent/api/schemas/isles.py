"""The turning islands on the wire (MA-497, docs/backend/isles-design.md): the `isles` of Home's page and of Assets, as
the web's `web/src/lib/wealth/isles.ts` names its fields, so the generated client reads it with no cast.

The rules are `api/schemas/assets.py`'s: camelCase, an amount a decimal string, an optional field left out and never
null. A length goes out to four places (`place_out`), and to three on a viewer's copy (`services/masking.py`). `even`
and `locked` are present only when true, `built` only when false."""

from typing import Literal

from pydantic.json_schema import SkipJsonSchema

from mypaisa_agent.api.schemas.bits import (
    Change,
    GroupTone,
    KindId,
    LiquidityId,
    Tags,
    change_out,
    changed,
    fig_or_none,
    fig_out,
    place_out,
    tags_out,
    true_or_none,
)
from mypaisa_agent.api.schemas.wealth import Fig, Wire
from mypaisa_agent.domain import isles as d
from mypaisa_agent.domain.bits import AssetWhat, Form


class IsleThing(Wire):
    """A record on its island. Each of `up`, `down`, `built`, `drawn`, `pays`, `gone`, `locked`, `form`, `held` and
    `handover` is left out where there is nothing to say; `drawn`, how much of its loan a home being built has drawn, is
    left out of a viewer's copy too."""

    id: str
    name: str
    short: str
    href: str
    fig: Fig
    alt: Fig | SkipJsonSchema[None] = None
    note: str
    part: float
    up: float | SkipJsonSchema[None] = None
    down: float | SkipJsonSchema[None] = None
    built: Literal[False] | SkipJsonSchema[None] = None
    drawn: float | SkipJsonSchema[None] = None
    pays: str | SkipJsonSchema[None] = None
    gone: float | SkipJsonSchema[None] = None
    locked: Literal[True] | SkipJsonSchema[None] = None
    tags: Tags | SkipJsonSchema[None] = None
    change: Change | SkipJsonSchema[None] = None
    who: list[str]
    where: str
    what: AssetWhat
    form: Form | SkipJsonSchema[None] = None
    held: str | SkipJsonSchema[None] = None
    handover: str | SkipJsonSchema[None] = None


class IslePart(Wire):
    """A member's or a country's part of one island."""

    id: str
    label: str
    fig: Fig
    share: float
    count: int


class IsleSoon(Wire):
    """The part of one island that is as soon to be money."""

    id: LiquidityId
    label: str
    fig: Fig
    share: float
    count: int


class IsleType(Wire):
    """One finer type on an island: how many of its things are that, and what they come to."""

    what: AssetWhat
    count: int
    fig: Fig


class Isle(Wire):
    """A kind as an island, with every record it has, the largest first."""

    id: KindId
    tone: GroupTone
    label: str
    count: str
    fig: Fig
    alt: Fig | SkipJsonSchema[None] = None
    brief: str
    pct: str
    part: float
    changes: list[Change]
    who: list[IslePart]
    where: list[IslePart]
    soon: list[IsleSoon]
    types: list[IsleType]
    href: str
    things: list[IsleThing]


class IsleStone(Wire):
    """A debt as a stone, its `part` today's on the islands' scale."""

    id: str
    name: str
    short: str
    href: str
    fig: Fig
    part: float
    on: KindId | SkipJsonSchema[None] = None
    repaid: float | SkipJsonSchema[None] = None


class IslesOfKind(Wire):
    """What a member or a country has of one island: `share` of all they have, `ofIsle` of the island."""

    id: KindId
    share: float
    of_isle: float
    fig: Fig
    brief: str


class IslesOf(Wire):
    """A member's or a country's part of everything, and across the islands."""

    id: str
    label: str
    fig: Fig
    alt: Fig | SkipJsonSchema[None] = None
    pct: str
    share: float
    count: str
    kinds: list[IslesOfKind]


class Isles(Wire):
    """`even` when amounts are hidden, so every one is the same size; `today` the household's day, to every reader;
    `stones` left out on Assets."""

    even: Literal[True] | SkipJsonSchema[None] = None
    today: str
    kinds: list[Isle]
    stones: list[IsleStone] | SkipJsonSchema[None] = None
    members: list[IslesOf]
    places: list[IslesOf]


# ---------- from the domain's document ----------


def _thing(t: d.IsleThing) -> IsleThing:
    return IsleThing(
        id=t.id,
        name=t.name,
        short=t.short,
        href=t.href,
        fig=fig_out(t.fig),
        alt=fig_or_none(t.alt),
        note=t.note,
        part=place_out(t.part),
        up=None if t.up is None else place_out(t.up),
        down=None if t.down is None else place_out(t.down),
        built=False if t.built is False else None,
        drawn=None if t.drawn is None else place_out(t.drawn),
        pays=t.pays,
        gone=None if t.gone is None else place_out(t.gone),
        locked=true_or_none(t.locked),
        tags=tags_out(t.tags),
        change=changed(t.change),
        who=list(t.who),
        where=t.where,
        what=t.what,
        form=t.form,
        held=t.held,
        handover=t.handover,
    )


def _part(p: d.IslePart) -> IslePart:
    return IslePart(id=p.id, label=p.label, fig=fig_out(p.fig), share=place_out(p.share), count=p.count)


def _isle(k: d.Isle) -> Isle:
    return Isle(
        id=k.id,
        tone=k.tone,
        label=k.label,
        count=k.count,
        fig=fig_out(k.fig),
        alt=fig_or_none(k.alt),
        brief=k.brief,
        pct=k.pct,
        part=place_out(k.part),
        changes=[change_out(x) for x in k.changes],
        who=[_part(p) for p in k.who],
        where=[_part(p) for p in k.where],
        soon=[
            IsleSoon(id=s.id, label=s.label, fig=fig_out(s.fig), share=place_out(s.share), count=s.count)
            for s in k.soon
        ],
        types=[IsleType(what=x.what, count=x.count, fig=fig_out(x.fig)) for x in k.types],
        href=k.href,
        things=[_thing(t) for t in k.things],
    )


def _stone(s: d.IsleStone) -> IsleStone:
    return IsleStone(
        id=s.id,
        name=s.name,
        short=s.short,
        href=s.href,
        fig=fig_out(s.fig),
        part=place_out(s.part),
        on=s.on,
        repaid=None if s.repaid is None else place_out(s.repaid),
    )


def _of(m: d.IslesOf) -> IslesOf:
    return IslesOf(
        id=m.id,
        label=m.label,
        fig=fig_out(m.fig),
        alt=fig_or_none(m.alt),
        pct=m.pct,
        share=place_out(m.share),
        count=m.count,
        kinds=[
            IslesOfKind(
                id=k.id, share=place_out(k.share), of_isle=place_out(k.of_isle), fig=fig_out(k.fig), brief=k.brief
            )
            for k in m.kinds
        ],
    )


def isles_out(doc: d.Isles | None) -> Isles | None:
    if doc is None:
        return None
    return Isles(
        even=true_or_none(doc.even),
        today=doc.today,
        kinds=[_isle(k) for k in doc.kinds],
        stones=None if doc.stones is None else [_stone(s) for s in doc.stones],
        members=[_of(m) for m in doc.members],
        places=[_of(m) for m in doc.places],
    )
