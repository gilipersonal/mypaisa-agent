"""What rose or fell (MA-492, option 3a, picked 28 Dec 2026): the one maker of a `Change`, for a record, a kind, the
page, a step of a money trail and Home.

The arrow is which way the figure went, and `good` what that means for the household: a debt that came down is down and
good. The amount is its size alone, with no sign and no triangle. How big it is comes from the per cent and never from
the pounds, taken before the per cent is rounded, so 9.99% is small though it reads "10.0%". A figure that rounds to
nothing did not move, and has none; one with nothing on record to be measured against has no per cent and no size. Of a
sum whose figures were rounded to add up, the per cent is of the amounts before (`Exact`): of whole pounds, a few of
them would say how many there are, to a viewer who is sent the per cent and not the pounds (MA-479).

The words beside it and the note under it are said here too, so the same thing reads the same wherever it stands. No
amount is in a string. Pure."""

from collections.abc import Callable, Sequence
from decimal import Decimal
from typing import Final

from mypaisa_agent.domain.assets import Bit, Change, ChangeSize
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.wealth.curve import whole, words
from mypaisa_agent.wealth.rounding import WIDE, ZERO
from mypaisa_agent.wealth.words import HUNDRED, places_pct, plural

type Shown = Callable[[Decimal, Currency], Fig]
type Exact = tuple[Decimal, Decimal]  # by how much, and of what, neither rounded

MEDIUM: Final = Decimal(10)
LARGE: Final = Decimal(50)
LEAST: Final = Decimal("0.05")  # a smaller per cent would read "0.0%"
MOST: Final = Decimal("99.95")  # from here a per cent would read "100.0%"
PUT_IN: Final = " put in"
PAID_FOR_IT: Final = " paid for it"
PAID_FOR_THEM: Final = " paid for the homes with a price on record"
IF_PAID: Final = " if every payment is made"


def size_of(pct: Decimal) -> ChangeSize:
    """Under 10% small, from 10% medium, from 50% large."""
    if pct < MEDIUM:
        return "small"
    return "medium" if pct < LARGE else "large"


def pct_words(pct: Decimal) -> str:
    """A per cent to one place as a row's gain says it, "12.4%"; one too small to read is "under 0.1%"."""
    return places_pct(pct, 1) if pct >= LEAST else "under 0.1%"


def paid_words(pct: Decimal) -> str:
    """How much of a debt is paid off: "100%" is all of it and nothing less, so £44 still owed is "over 99.9%"."""
    if pct >= HUNDRED:
        return "100%" if pct == HUNDRED else pct_words(pct)
    return "over 99.9%" if pct >= MOST else pct_words(pct)


def change(  # noqa: PLR0913 - what a change is measured against and how it is said
    n: Decimal,
    ccy: Currency,
    *,
    base: Decimal = ZERO,
    exact: Exact | None = None,
    owed: bool = False,
    said: str | None = None,
    note: Callable[[Change], Sequence[Bit]] | None = None,
    shown: Shown = whole,
) -> Change | None:
    """`n` is by how much, below nothing for a fall; None when it is nothing once `shown`. `base` is what it is measured
    against, nothing when that is not on record; `exact` the two before they were rounded; `owed` a debt, for which down
    is good."""
    fig = shown(n.copy_abs(), ccy)
    if fig.amount.is_zero():
        return None
    by, of = exact or (n, base)
    pct = WIDE.divide(WIDE.multiply(by.copy_abs(), HUNDRED), of) if of > 0 else None
    made = Change(
        way="up" if n > 0 else "down",
        good=(n < 0) if owed else (n > 0),
        fig=fig,
        pct=None if pct is None else paid_words(pct) if owed and n < 0 else pct_words(pct),
        size=None if pct is None else size_of(pct),
        words=said,
    )
    return made if note is None else made.model_copy(update={"note": tuple(note(made))})


def than(c: Change) -> str:
    return "more than" if c.way == "up" else "less than"


def of_what_went_in(c: Change) -> str:
    """Beside the badge, whose amount leaves out the per cent: "22.2% of what went in"."""
    return "of what went in" if c.pct is None else f"{c.pct} of what went in"


def way_word(c: Change) -> str:
    return "gained" if c.way == "up" else "lost"


# ---------- Assets ----------


def of_record(  # noqa: PLR0913 - the record's own amounts, and how they are shown
    gain: Decimal, put_in: Decimal, left: Decimal, ccy: Currency, *, put: str = PUT_IN, shown: Shown = whole
) -> Change | None:
    """A record against what went in, "£1,240 more than the £10,000 put in", with what has `left` it since counted. None
    when it does not say what went in."""
    if put_in <= 0:
        return None

    def note(c: Change) -> tuple[Bit, ...]:
        withdrawn = () if left <= 0 else (words(", counting the "), Bit(fig=shown(left, ccy)), words(" withdrawn"))
        return Bit(fig=c.fig), words(f" {than(c)} the "), Bit(fig=shown(put_in, ccy)), words(put), *withdrawn

    return change(gain, ccy, base=put_in, note=note, shown=shown)


def of_pension(gain: Decimal, ccy: Currency) -> Change | None:
    """What a pension grew by, an amount alone (MA-471): only some of what was paid in is on record, so it is a part of
    nothing."""

    def note(c: Change) -> tuple[Bit, ...]:
        return Bit(fig=c.fig), words(f" {than(c)} was paid in, over the time payments are on record")

    return change(gain, ccy, note=note)


def of_some(  # noqa: PLR0913 - the sum's own figures, and what they were before
    n: Decimal, put_in: Decimal, count: int, ccy: Currency, *, put: str = PUT_IN, exact: Exact | None = None
) -> Change | None:
    """What some of the records rose by, or fell by below nothing, of what went into all of them: "34.7% of the £160,900
    put in, gained on 25 records"."""

    def note(c: Change) -> tuple[Bit, ...]:
        on = f"{way_word(c)} on {plural(count, 'record')}"
        if c.pct is None:
            return (words(on),)
        return words(f"{c.pct} of the "), Bit(fig=whole(put_in, ccy)), words(f"{put}, {on}")

    return change(n, ccy, base=put_in, exact=exact, note=note)


def of_page(  # noqa: PLR0913 - a sum's parts, and what they were before
    rose: Decimal,
    fell: Decimal,
    put_in: Decimal,
    ccy: Currency,
    *,
    told: int,
    untold: int,
    exact: Exact | None = None,
) -> Change | None:
    """All that rose less all that fell, of what went in, on the `told` records that say what that was."""
    net = WIDE.subtract(rose, fell)
    up = (Bit(fig=whole(rose, ccy)), words(" up")) if rose > 0 else ()
    down = (Bit(fig=whole(fell, ccy)), words(" down")) if fell > 0 else ()
    both = (words(" and "),) if up and down else ()
    on = f", on the {plural(told, 'record')} that {'says' if told == 1 else 'say'} what went in."
    rest = f" The other {untold} {'does' if untold == 1 else 'do'} not, so nothing here counts them." if untold else ""
    return change(
        net,
        ccy,
        base=put_in,
        exact=exact,
        said=f"{'gained' if net > 0 else 'lost'}, on record",
        note=lambda _: (*up, *both, *down, words(f"{on}{rest}")),
    )


# ---------- Home ----------


def of_month(now: Decimal, today: Decimal, ccy: Currency, by: str, *, owed: bool, ahead: bool) -> Change | None:  # noqa: PLR0913 - two figures and when
    """What is owed, or net worth, at a month against `today`; `ahead` is today's own, which says what is on its way and
    by when. The other months stand under their own name, and their note says it."""
    n = WIDE.subtract(now, today)
    more = f"{'more' if n > 0 else 'less'}{' owed' if owed else ''}"

    def note(c: Change) -> tuple[Bit, ...]:
        end = f", by {by}{IF_PAID}"
        if owed and now == 0:
            return words("All "), Bit(fig=c.fig), words(f" owed today is paid off{end}")
        if c.pct is None:
            return Bit(fig=c.fig), words(f" {than(c)} today{end}")
        before, after = ("the ", " owed today") if owed else ("today\u2019s ", "")
        return words(f"{c.pct} {than(c)} {before}"), Bit(fig=whole(today, ccy)), words(f"{after}{end}")

    said = f"{more} by {by}" if ahead else f"{more} than today"
    return change(n, ccy, base=today, owed=owed, said=said, note=note)


def of_loan(now: Decimal, today: Decimal, ccy: Currency, by: str) -> Change | None:
    """What is left of a loan at a month, against today."""
    n = WIDE.subtract(now, today)

    def note(c: Change) -> tuple[Bit, ...]:
        less = "more" if c.way == "up" else "less"
        return Bit(fig=c.fig), words(f" {less} owed by {by} than today\u2019s "), Bit(fig=whole(today, ccy))

    said = "more owed than today" if n > 0 else "less owed than today"
    return change(n, ccy, base=today, owed=True, said=said, note=note)


def cleared(today: Decimal, ccy: Currency, by: str) -> Change | None:
    """A loan that is paid off: all of it."""
    return change(
        -today,
        ccy,
        base=today,
        owed=True,
        said="paid off",
        note=lambda c: (words("All "), Bit(fig=c.fig), words(f" owed today is paid off by {by}")),
    )


def to_come(n: Decimal, today: Decimal, ccy: Currency, by: str) -> Change | None:
    """What the deposits add to today's total by the time the last of them pays out."""

    def note(c: Change) -> tuple[Bit, ...]:
        end = f", once every deposit has paid out by {by}"
        if c.pct is None:
            return Bit(fig=c.fig), words(f" {than(c)} today{end}")
        return words(f"{c.pct} {than(c)} today\u2019s "), Bit(fig=whole(today, ccy)), words(end)

    return change(n, ccy, base=today, said=f"by {by}", note=note)
