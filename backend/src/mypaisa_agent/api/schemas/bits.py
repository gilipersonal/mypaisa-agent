"""The pieces the wealth documents are made of on the wire: an amount as the web reads it, a piece of a sentence, the
file a figure came from, a rise or a fall (MA-492), a record's two tags (MA-491), and what would fill a gap.
`assets.py`, `isles.py` and `pictures.py` build on them; the rules are `assets.py`'s."""

from decimal import Decimal
from typing import Literal

from pydantic.json_schema import SkipJsonSchema

from mypaisa_agent.api.schemas.wealth import Fig, Wire
from mypaisa_agent.domain import assets as d
from mypaisa_agent.domain import overview as o
from mypaisa_agent.domain.numbers import decimal_text

TWO_PLACES = -2

type KindId = Literal["property", "pensions", "investments", "deposits", "cash"]
type GroupTone = Literal["c1", "c2", "c3", "c4", "c5"]
type NatureId = Literal["immovable", "movable"]
type LiquidityId = Literal["liquid", "marketable", "fixed_term", "locked_in", "illiquid"]


class Bit(Wire):
    """MA-459: a piece of a sentence, words or an amount, exactly one of them."""

    text: str | SkipJsonSchema[None] = None
    fig: Fig | SkipJsonSchema[None] = None
    strong: Literal[True] | SkipJsonSchema[None] = None


class RowSource(Wire):
    """MA-463: where a figure came from; `file` the kept file it opens and `n` its number, omitted when the reader may
    not open it; `mark` a detail's name among what the file gave (MA-466); `changed` when it was corrected since."""

    kind: Literal["file", "typed", "estimate"]
    file: str | SkipJsonSchema[None] = None
    n: int | SkipJsonSchema[None] = None
    mark: str | SkipJsonSchema[None] = None
    changed: Literal[True] | SkipJsonSchema[None] = None


class GapAsk(Wire):
    title: str
    note: str
    ask: str


class Change(Wire):
    """MA-492: a figure that rose or fell. `good` is what that means for the household, never which way it went. For a
    viewer `pct` and `size` are left out where they would give a hidden amount away."""

    way: Literal["up", "down"]
    good: bool
    fig: Fig
    pct: str | SkipJsonSchema[None] = None
    size: Literal["small", "medium", "large"] | SkipJsonSchema[None] = None
    words: str | SkipJsonSchema[None] = None
    note: list[Bit]


class Tags(Wire):
    """MA-491: whether a record can be moved, and how soon it is money; `when` stands after the second word."""

    nature: NatureId
    liquidity: LiquidityId
    when: str | SkipJsonSchema[None] = None
    says: str | SkipJsonSchema[None] = None


def amount_text(amount: Decimal) -> str:
    """An amount as the web reads it: whole as `decimal_text` writes it, a price or NAV to its 2 places ("87.30").
    Any other amount is refused: the composers write no other, and the wire rounds nothing."""
    exponent = amount.as_tuple().exponent
    if exponent == TWO_PLACES:
        return format(amount, "f")
    if amount.is_finite() and amount != amount.to_integral_value():
        msg = f"an amount on the wire is whole or to 2 places, not {amount!r}"
        raise ValueError(msg)
    return decimal_text(amount)


def fig_out(f: o.Fig) -> Fig:
    return Fig(amount=amount_text(f.amount), currency=f.currency, pre=f.pre, post=f.post)


def fig_or_none(f: o.Fig | None) -> Fig | None:
    return None if f is None else fig_out(f)


def true_or_none(flag: bool) -> Literal[True] | None:  # noqa: FBT001 - a flag in, its wire form out
    return True if flag else None


def bit_out(b: d.Bit) -> Bit:
    return Bit(text=b.text, fig=fig_or_none(b.fig), strong=True if b.strong else None)


def bits_out(bits: tuple[d.Bit, ...]) -> list[Bit]:
    return [bit_out(b) for b in bits]


def bits_or_none(bits: tuple[d.Bit, ...] | None) -> list[Bit] | None:
    return None if bits is None else bits_out(bits)


def source_or_none(x: d.RowSource | None) -> RowSource | None:
    return (
        None
        if x is None
        else RowSource(kind=x.kind, file=x.file, n=x.n, mark=x.mark, changed=True if x.changed else None)
    )


def place_out(share: Decimal) -> float:
    """A length or a share, to a ten-thousandth of the whole."""
    return round(float(share), 4)


def ask_out(a: d.GapAsk) -> GapAsk:
    return GapAsk(title=a.title, note=a.note, ask=a.ask)


def change_out(x: d.Change) -> Change:
    return Change(
        way=x.way, good=x.good, fig=fig_out(x.fig), pct=x.pct, size=x.size, words=x.words, note=bits_out(x.note)
    )


def changed(x: d.Change | None) -> Change | None:
    return None if x is None else change_out(x)


def tags_out(t: d.Tags | None) -> Tags | None:
    return None if t is None else Tags(nature=t.nature, liquidity=t.liquidity, when=t.when, says=t.says)
