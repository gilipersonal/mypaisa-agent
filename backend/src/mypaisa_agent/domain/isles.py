"""The turning islands of Home and Assets (MA-497, docs/backend/isles-design.md): what is owned as five islands with its
records standing on them, and what is owed as stones. The same `isles` is on Home's page and on Assets' document.

Names are snake_case here; the wire (`api/schemas/isles.py`) is the web's camelCase (`web/src/lib/wealth/isles.ts`).
An amount is a `Fig`, so a viewer's document is masked by the services' walk; a length is a `Decimal` from 0 to 1, a
part of what the design names, and every one is decided on in `UNDRAWN` (`services/masking.py`). `brief` is the one
amount in words, and is blanked there too. The wealth maths composes it (`wealth/isles.py`). Pure: no I/O."""

from decimal import Decimal

from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.bits import AssetWhat, Change, Form, GroupTone, KindId, LiquidityId, Tags
from mypaisa_agent.domain.overview import Fig


class IsleThing(DomainModel):
    """A record as it stands on its island. `short` is what its label on the picture says, never an account number;
    `part` its part of the largest on the island; `up` and `down` how much of it rose or fell, both absent where that is
    not known; `built` False for a home still being built and absent for anything else, and `drawn` how much of its loan
    is drawn, 0 to 1, as its row's `floors` say it; `pays` its day, "2028-04-09";
    `gone` how far through its term it is, which is time; `locked` when it cannot be taken yet. `who` are the members it
    counts for and `where` its country. `what` is the thing its picture draws (MA-503) and `form` the variation of it.
    `held` is the bank, provider or broker it is with (MA-502), never an account number; `handover` when a home being
    built is handed over, "2029" or "2029-06", absent where the record says it any other way."""

    id: str
    name: str
    short: str
    href: str
    fig: Fig
    alt: Fig | None = None
    note: str
    part: Decimal
    up: Decimal | None = None
    down: Decimal | None = None
    built: bool | None = None
    drawn: Decimal | None = None
    pays: str | None = None
    gone: Decimal | None = None
    locked: bool = False
    tags: Tags | None = None
    change: Change | None = None
    who: tuple[str, ...]
    where: str
    what: AssetWhat
    form: Form | None = None
    held: str | None = None
    handover: str | None = None


class IslePart(DomainModel):
    """A member's or a country's part of one island: `share` of the island, and `count` of its things."""

    id: str
    label: str
    fig: Fig
    share: Decimal
    count: int


class IsleSoon(DomainModel):
    """The part of one island that is as soon to be money (MA-491), as `IslePart`."""

    id: LiquidityId
    label: str
    fig: Fig
    share: Decimal
    count: int


class IsleType(DomainModel):
    """One finer type on an island (MA-502), "fixed_deposit" of the deposits: how many of its things are that, and what
    they come to."""

    what: AssetWhat
    count: int
    fig: Fig


class Isle(DomainModel):
    """A kind as an island. `fig` is the kind's own total on the page, `brief` the same short ("£655k"), `pct` its part
    of everything in words ("55.6% of what we own"), `part` its area on the one scale the islands and the stones share.
    `things` is every record, the largest first; `types` what they are, the largest first too, and in `What`'s own order
    for a viewer, whom the order would tell which is worth more."""

    id: KindId
    tone: GroupTone
    label: str
    count: str
    fig: Fig
    alt: Fig | None = None
    brief: str
    pct: str
    part: Decimal
    changes: tuple[Change, ...] = ()
    who: tuple[IslePart, ...] = ()
    where: tuple[IslePart, ...] = ()
    soon: tuple[IsleSoon, ...] = ()
    types: tuple[IsleType, ...] = ()
    href: str
    things: tuple[IsleThing, ...]


class IsleStone(DomainModel):
    """A debt as a stone, with the id Home's `loans` gives it. `part` is its area today on the islands' scale; `on` the
    island it hangs under; `repaid` how much of what was borrowed is."""

    id: str
    name: str
    short: str
    href: str
    fig: Fig
    part: Decimal
    on: KindId | None = None
    repaid: Decimal | None = None


class IslesOfKind(DomainModel):
    """What a member or a country has of one island: `share` of all they have, `of_isle` of the island."""

    id: KindId
    share: Decimal
    of_isle: Decimal
    fig: Fig
    brief: str


class IslesOf(DomainModel):
    """A member's or a country's part of everything: `pct` of it, `share` against the largest of its list, and across
    the islands in ring order, one they have nothing of at nothing. `kinds` is empty for a member whose own part the
    reader may not see."""

    id: str
    label: str
    fig: Fig
    alt: Fig | None = None
    pct: str
    share: Decimal
    count: str
    kinds: tuple[IslesOfKind, ...] = ()


class Isles(DomainModel):
    """`even` when amounts are hidden from the reader, so that every island, thing and stone is drawn the same size.
    `today` is the household's day, "2026-12-02", which "this year" goes by and no device's clock does (MA-502). `kinds`
    in ring order, one with nothing left out; `stones` the largest first, absent on Assets."""

    even: bool = False
    today: str
    kinds: tuple[Isle, ...]
    stones: tuple[IsleStone, ...] | None = None
    members: tuple[IslesOf, ...] = ()
    places: tuple[IslesOf, ...] = ()
