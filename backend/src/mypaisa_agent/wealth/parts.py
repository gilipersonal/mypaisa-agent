"""The parts a chart's bar splits into (MA-446, option A, `docs/design/reviews/MA-446/decision.md`): what Assets' and
Debts' composers share to build the card at the top of each page, a bar of the whole split by a switch.

- A part's figure is in the page's currency and its `alt` in rupees, or in pounds when the page is in rupees (Arun,
  20 Dec 2026). Each is worked out in its own currency from the records, as the page would show it in that currency,
  and the parts are rounded by largest remainder so a switch's parts add up to the whole in both.
- A share is the part's pounds over the whole's, so it is the same in every currency, as the list's kind shares are.
- A switch's line says the whole and the split; its `hidden` line is the same with amounts hidden, and carries no
  figure.

Pure: imports only the domain and the wealth maths' own helpers."""

from collections.abc import Sequence
from decimal import ROUND_HALF_UP, Decimal
from typing import NamedTuple

from mypaisa_agent.domain.assets import ChartPart, PartCross, PartLine, PartSwitch, PartTone, SwitchId, ViewTo
from mypaisa_agent.domain.home import Reader
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.rates import POUND, DayRates
from mypaisa_agent.domain.records import Owner
from mypaisa_agent.wealth.fx import in_head
from mypaisa_agent.wealth.money_text import format_money
from mypaisa_agent.wealth.rounding import WIDE, ZERO, js_round, largest_remainder, ratio, sum_of
from mypaisa_agent.wealth.shares import weight
from mypaisa_agent.wealth.totals import RUPEE
from mypaisa_agent.wealth.words import CENTS

APOSTROPHE = "\u2019"  # the board's apostrophe, U+2019
# The house chart tokens in their fixed order, for parts with no colour of their own (an owner, a member).
TONES: tuple[PartTone, ...] = ("c1", "c2", "c3", "c4", "c5")


def alt_of(head: Currency) -> Currency:
    """The currency beside the page's: rupees, or pounds when the page is in rupees (Arun, 20 Dec 2026)."""
    return POUND if head == RUPEE else RUPEE


def beside_fig(value: Decimal, ccy: Currency, head: Currency, rates: DayRates) -> Fig | None:
    """The figure beside a record's own: the head's currency, when it is not the record's."""
    return None if ccy == head else Fig(amount=js_round(in_head(value, ccy, head, rates)), currency=head)


def tone_at(i: int) -> PartTone:
    """The chart token for the `i`th part that has no colour of its own, in the tokens' order, round again past five."""
    return TONES[i % len(TONES)]


class Amounts(NamedTuple):
    """A part's amount, unrounded, in the page's currency, in the currency beside it and in pounds (for its share)."""

    head: Decimal
    alt: Decimal
    gbp: Decimal


class Whole(NamedTuple):
    """The whole a switch splits, as the page shows it: rounded, in the page's currency and the one beside it."""

    head: Decimal
    alt: Decimal


class Split(NamedTuple):
    """A part's rounded figures, adding up with the others' to the whole, and its share of it."""

    head: Decimal
    alt: Decimal
    share: Decimal


def split(parts: Sequence[Amounts], whole: Whole, all_gbp: Decimal | None = None) -> list[Split]:
    """Each part rounded by largest remainder in both currencies, so the parts add up to the whole in each, and its
    share: its pounds over `all_gbp` (the parts' pounds, when not given), 0 to 1. A page passes its own sum of the
    pounds, so a part's share is exactly the share it shows elsewhere."""
    heads = largest_remainder([p.head for p in parts], whole.head)
    alts = largest_remainder([p.alt for p in parts], whole.alt)
    of = sum_of([p.gbp for p in parts]) if all_gbp is None else all_gbp
    return [Split(h, a, ratio(p.gbp, of)) for p, h, a in zip(parts, heads, alts, strict=True)]


def cross(held: Sequence[tuple[str, Sequence[Owner], Decimal]], members: Sequence[str]) -> tuple[PartCross, ...]:
    """The whole split both ways at once (MA-484): each record by the part it is in, who owns it and its pounds, added
    up for every part and member that have something in common. So a member's shares add up to their own part's, and a
    part's to its own."""
    all_gbp = sum_of([gbp for _, _, gbp in held])
    both: dict[tuple[str, str], Decimal] = {}
    for part, owners, gbp in held:
        for member in members:
            theirs = WIDE.multiply(gbp, weight(owners, member))
            both[part, member] = WIDE.add(both.get((part, member), ZERO), theirs)
    return tuple(PartCross(a=a, b=b, share=ratio(gbp, all_gbp)) for (a, b), gbp in both.items() if gbp > 0)


def figure_lines(
    amounts: Sequence[Decimal], part: Decimal, labels: Sequence[str], head: Currency
) -> tuple[PartLine, ...]:
    """A panel's lines, each rounded by largest remainder so they add up to their part's figure; a line at nothing is
    left out."""
    rounded = largest_remainder(amounts, part)
    return tuple(
        PartLine(label=label, fig=Fig(amount=n, currency=head))
        for label, n in zip(labels, rounded, strict=True)
        if n > 0
    )


def of_words(whole: str) -> str:
    """What a share is of, from the page's words for the whole: "What we own" is "of what we own"."""
    return f"of {whole[:1].lower()}{whole[1:]}"


def view_link(reader: Reader, view: str, name: str) -> tuple[ViewTo | None, str | None]:
    """Where a member's part goes, and its button's words: "See Akash\u2019s view", only when the reader has a tab
    for that view; else nowhere."""
    if view not in reader.tabs:
        return None, None
    return ViewTo(view=view), f"See {name}{APOSTROPHE}s view"


def switch(  # noqa: PLR0913 - a switch's every word is its caller's
    switch_id: SwitchId,
    label: str,
    *,
    total: Decimal,
    head: Currency,
    whole: str,
    by: str,
    parts: Sequence[ChartPart],
) -> PartSwitch:
    """A switch with its parts: its line, "£1,178,527, by kind.", and the same with amounts hidden, "What we own, by
    kind.", which names no figure."""
    return PartSwitch(
        id=switch_id,
        label=label,
        line=f"{format_money(total, head, whole=True)}, by {by}.",
        hidden=f"{whole}, by {by}.",
        parts=tuple(parts),
    )


def paise_fig(n: Decimal, ccy: Currency, pre: str | None = None, post: str | None = None) -> Fig:
    """An amount as it is paid: to the penny or the paise, a half rounded up, and whole when it has none. An MIS's
    payout (MA-450, settled: a payout with paise shows its paise), and an account's payments and balances (MA-459), so
    a list can be read against the statement it came from."""
    held = n.quantize(CENTS, rounding=ROUND_HALF_UP, context=WIDE)
    amount = js_round(held) if held == held.to_integral_value() else held
    return Fig(amount=amount, currency=ccy, pre=pre or None, post=post or None)
