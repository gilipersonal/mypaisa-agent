"""The columns at the end of the two graphs already picked (MA-489; domain/pictures.py): an investment account's
balances against the money in, and how a pension grew.

The graph stays its section of the sheet. Its ranges, points, parts and heights are read from there and never worked out
again; what is added is what the drawing worked out on the page: for each range that can be drawn, and at each point in
it, what was there, what went in and came out, what it gained and what it comes to, each column on that range's own
scale. A range's scale may start above nothing, and a column is cut at its foot and its head.

**A set of columns adds up** as it is shown: what was there, and what went in, less what came out, and what was gained,
is what is there. An account's amounts are to the penny, as its trail had them; a pension's are whole, as its parts are.

**A view from nothing** counts an account's payments from the first; one that starts above nothing counts from its first
balance. Before any payment on record nothing says what a balance is made of, and only the balance has a column. With no
payment on record at all, and for a pension's stretch whose payments are not, the difference is More or Less: money paid
in is never called growth (MA-471).

An account with one balance, and a pension with one value or an income, have no graph: only the figures and the
words."""

from collections.abc import Mapping, Sequence
from datetime import date
from decimal import Decimal
from typing import Final, NamedTuple

from mypaisa_agent.domain.asset_sheet import (
    CurvePoint,
    CurveRange,
    CurveSection,
    GrewPart,
    GrewPoint,
    GrewRange,
    GrewSection,
    IncomeSection,
    KeyDetail,
    KeyDetailsSection,
    OneValueSection,
    SheetSection,
    WentInSection,
)
from mypaisa_agent.domain.assets import Bit, GapAsk, WhatIf
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.pictures import (
    GraphCol,
    GraphDraw,
    GraphRead,
    GraphYear,
    PicFact,
    PicNote,
    PicSay,
    PicSum,
    Picture,
)
from mypaisa_agent.wealth.accounts import Account, day_text, fees_said, read_account
from mypaisa_agent.wealth.asset_sheet import month_year
from mypaisa_agent.wealth.changes import change, of_record, of_what_went_in
from mypaisa_agent.wealth.curve import DOWN, UP, Dot, arrow, gain_pct, place, whole
from mypaisa_agent.wealth.deposits import months_before
from mypaisa_agent.wealth.parts import paise_fig
from mypaisa_agent.wealth.pictures.common import Made, View
from mypaisa_agent.wealth.pictures.deposits import said
from mypaisa_agent.wealth.pictures.homes import ended, ended_first
from mypaisa_agent.wealth.returns import MONEY_IN
from mypaisa_agent.wealth.rounding import ONE, WIDE, ZERO, clamp_share, ratio, sum_of
from mypaisa_agent.wealth.words import day_of, day_parts, plural, short_day

MINUS: Final = "\u2212"
PLUS: Final = "+"
ALL: Final = "all"
MONTHS_A_YEAR: Final = 12
ROOM: Final = Decimal("1.05")  # the plot's top over the highest balance a What if tries
FAR_ROOM: Final = Decimal("1.02")  # and over the most a pension could come to
SCALE_SAID: Final = " This view "  # how the graph's own foot starts the sentence that its scale is not from nothing
UNTOLD: Final = "What was paid in is not on record, so growth is not split out."
WORKED_OUT: Final = "an estimate, from what is on record"
# Why a pension has no yearly growth, in the few words under it.
NO_RATE: Final[Mapping[str, str]] = {
    "paid_unknown": "what was paid in is not on record",
    "paid_too_broad": "when money was paid in is not on record",
    "paid_too_short": "what was paid in is on record for under a year",
}
# What a pension may pay or come to later, the first it says, and how a sentence starts it.
LATER: Final[Mapping[str, str]] = {
    "projected_income": "It may pay ",
    "forecast_income": "It may pay ",
    "forecast_pot": "It may come to ",
}
# The figure of the columns each answer of the What if stands in for, by the label the trail gives it.
ANSWERS: Final[Mapping[str, str]] = {"Gain": "gain", "Loss": "gain", "In 10 years": "now", "Of it, growth": "gain"}


def section_of[S: SheetSection](v: View, kind: type[S]) -> S | None:
    return next((s for s in v.sheet.sections if isinstance(s, kind)), None)


def _keyed(w: WhatIf, heights: Sequence[tuple[Decimal, ...] | None]) -> WhatIf:
    """The trail's What if with the lengths the drawing has at each stop, if it has any, and the figure each answer
    stands in for."""
    return w.model_copy(
        update={
            "stops": tuple(
                s.model_copy(
                    update={
                        "heights": at,
                        "outs": tuple(o.model_copy(update={"key": ANSWERS.get(o.label)}) for o in s.outs),
                    }
                )
                for s, at in zip(w.stops, heights, strict=True)
            )
        }
    )


def _amount(fig: Fig | None) -> Decimal:
    return ZERO if fig is None else fig.amount


# ---------- an investment account ----------


class Balances(NamedTuple):
    """An account whose curve is drawn: the curve, what its ledger says at each of its points, and the largest amount on
    it, which every height is a part of."""

    curve: CurveSection
    account: Account
    dots: tuple[Dot, ...]
    largest: Decimal
    today: str

    @property
    def ccy(self) -> Currency:
        return self.account.ccy

    @property
    def is_dated(self) -> bool:
        """Whether a payment in is on record, with its day."""
        return bool(self.curve.steps)

    @property
    def now(self) -> Dot:
        return self.dots[-1]

    def seen(self, r: CurveRange) -> list[Dot]:
        return [d for d in self.dots if d.day.isoformat() >= r.start]

    def is_from_nothing(self, r: CurveRange) -> bool:
        """Whether the columns count from the first payment."""
        return self.is_dated and r.low <= 0

    def money(self, n: Decimal, pre: str | None = None) -> Fig:
        return paise_fig(n, self.ccy, pre)

    def net(self, day: str) -> Decimal:
        """The money in by a day, less what came out."""
        by = [e for e in self.account.counted if e.day <= day_of(day)]
        return sum_of([e.amount if e.type in MONEY_IN else -e.amount for e in by])


def _read_balances(v: View, curve: CurveSection) -> Balances:
    a = read_account(v.r.holding, v.r.events, v.r.growth)
    b = Balances(curve, a, tuple(a.dot(e) for e in a.balances), ONE, v.r.today)
    largest = max([*(d.balance for d in b.dots), *(b.net(s.day) for s in curve.steps)])
    return b._replace(largest=largest if largest > 0 else ONE)


def account(v: View) -> Made | None:
    """The curve's columns; the figures alone for one balance and a known total; None for one figure and nothing else,
    which is its slice."""
    curve = section_of(v, CurveSection)
    if curve is not None:
        return _curved(v, _read_balances(v, curve))
    went_in = section_of(v, WentInSection)
    return None if went_in is None else _one_balance(v, went_in)


def _curved(v: View, b: Balances) -> Made:
    ranges = [r for r in b.curve.ranges if r.off is None]
    draw = GraphDraw(of="account", reads=tuple(read for r in ranges for read in _balance_reads(b, r)))
    rests = {r.id: ended_first(v, _range_said(b, r)) for r in ranges}
    picture = Picture(
        today=b.today,
        rest=rests[ALL],
        says=(
            *_account_says(v, b),
            *(PicSay(key=f"rest:{i}", text=text) for i, text in rests.items()),
            *(PicSay(key=f"at:{p.day}", text=_point_said(b, p)) for p in b.curve.points),
        ),
        facts=_account_facts(v, b),
        draw=draw,
    )
    w = v.what_if
    whole_view = next(r for r in ranges if r.id == ALL)
    return Made(picture, None if w is None else _keyed(w, _balance_heights(b, whole_view, w)))


def _balance_reads(b: Balances, r: CurveRange) -> list[GraphRead]:
    """A range's columns at its newest balance, and at each balance in it."""
    seen = b.seen(r)
    return [
        GraphRead(range=r.id, cols=_balance_cols(b, r, seen[0], b.now)),
        *(GraphRead(range=r.id, day=d.day.isoformat(), cols=_balance_cols(b, r, seen[0], d)) for d in seen),
    ]


def _balance_cols(b: Balances, r: CurveRange, first: Dot, at: Dot) -> tuple[GraphCol, ...]:
    foot, tall = WIDE.multiply(r.low, b.largest), WIDE.multiply(WIDE.subtract(r.high, r.low), b.largest)

    def up(n: Decimal) -> Decimal:
        return place(clamp_share(WIDE.subtract(n, foot), tall))

    is_now = at == b.now
    label = "Now" if is_now else month_year(at.day.isoformat())
    now = GraphCol(key="now", label=label, fig=b.money(at.balance), low=ZERO, high=up(at.balance))
    from_nothing = b.is_from_nothing(r)
    if from_nothing and at.paid <= 0:
        return (now,)
    base = ZERO if from_nothing else first.balance
    paid = at.paid if from_nothing else WIDE.subtract(at.paid, first.paid)
    taken = at.taken if from_nothing else WIDE.subtract(at.taken, first.taken)
    put = WIDE.add(base, paid)
    left = WIDE.subtract(put, taken)
    gain = WIDE.subtract(at.balance, left)
    cols: list[GraphCol] = []
    if not from_nothing:
        cols.append(GraphCol(key="then", label="Then", fig=b.money(base), low=ZERO, high=up(base)))
    if b.is_dated:
        word = "Put in" if from_nothing else "Paid in"
        cols.append(GraphCol(key="in", label=word, fig=b.money(paid), low=up(base), high=up(put)))
    if b.is_dated or taken > 0:
        cols.append(GraphCol(key="out", label="Withdrawn", fig=b.money(taken), low=up(left), high=up(put)))
    low, high = sorted((up(left), up(at.balance)))
    if b.is_dated:
        word = "Fell" if gain < 0 else "Rose"
        if from_nothing:
            word = f"{word} {gain_pct(gain.copy_abs(), at.paid)}"
        pre = None if gain.is_zero() else UP if gain > 0 else DOWN
        good = None if gain.is_zero() else gain > 0
        cols.append(GraphCol(key="gain", label=word, fig=b.money(gain.copy_abs(), pre), good=good, low=low, high=high))
    else:
        cols.append(_apart(b.money(gain.copy_abs()), low, high, is_less=gain < 0))
    return (*cols, now)


def _apart(fig: Fig, low: Decimal, high: Decimal, *, is_less: bool) -> GraphCol:
    """How far apart two figures are where nothing says how much of it was paid in: neither good nor bad."""
    sign = MINUS if is_less else PLUS
    return GraphCol(
        key="gain",
        label="Less" if is_less else "More",
        fig=fig.model_copy(update={"pre": None if fig.amount.is_zero() else sign}),
        low=low,
        high=high,
    )


def _balance_heights(b: Balances, whole_view: CurveRange, w: WhatIf) -> list[tuple[Decimal, ...]]:
    """At each balance tried: what went in, that less what came out, the balance, and how much shorter the whole view
    stands, all on one scale that starts at nothing and holds the highest of them."""
    a = b.account
    put = a.put_in or ZERO
    left = WIDE.subtract(put, a.taken_out)
    tried = [_amount(s.now) for s in w.stops]
    tall = WIDE.multiply(WIDE.subtract(whole_view.high, whole_view.low), b.largest)
    top = max(tall, put, WIDE.multiply(max(tried), ROOM))
    kept = place(ratio(tall, top))
    return [(*(place(clamp_share(n, top)) for n in (put, left, balance)), kept) for balance in tried]


def _range_said(b: Balances, r: CurveRange) -> tuple[Bit, ...]:
    """What the columns of a range say, in a sentence."""
    now, ccy = b.now, b.ccy
    if b.is_from_nothing(r):
        told = said(whole(now.paid, ccy), " in")
        if now.taken > 0:
            told = (*told, *said(", ", whole(now.taken, ccy), " out"))
        if now.taken >= now.paid:  # nothing that was put in is still there
            return (*told, *said(". There is ", whole(now.balance, ccy), " there now."))
        moved = "held at" if arrow(now.gain) is None else "grown to" if now.gain > 0 else "fallen to"
        return (*told, *said(f". What stayed in has {moved} ", whole(now.balance, ccy), "."))
    first = b.seen(r)[0]
    told = said("From ", whole(first.balance, ccy), f" on {_plain_day(first.day)}: ")
    paid, taken = WIDE.subtract(now.paid, first.paid), WIDE.subtract(now.taken, first.taken)
    if not b.is_dated:
        apart = WIDE.subtract(now.balance, first.balance)
        word = "less" if apart < 0 else "more"
        return (*told, *said(whole(apart.copy_abs(), ccy), f" {word}. What went in is not on record."))
    told = (*told, *(said(whole(paid, ccy), " in") if paid > 0 else said("nothing paid in")))
    if taken > 0:
        told = (*told, *said(", ", whole(taken, ccy), " out"))
    did = WIDE.subtract(now.gain, first.gain)
    word = "lost" if arrow(did) == DOWN else "gained"
    return (*told, *said(", ", whole(did.copy_abs(), ccy, arrow(did)), f" {word}."))


def _plain_day(day: date) -> str:
    """ "5 Jan 2026"."""
    return f"{short_day(day.isoformat())} {day.year}"


def _point_said(b: Balances, p: CurvePoint) -> tuple[Bit, ...]:
    """A balance as it is read: "Mon 5 Jan 2026: £19,240 on £16,000 in, net. ▲ £3,240, 18.5%."."""
    told = said(f"{p.label}: ", p.balance)
    if p.money_in is None or p.gain is None:
        return (*told, *said(". No payment is on record by then." if b.is_dated else "."))
    net = ", net" if b.now.taken > 0 else ""
    told = (*told, *(said(". ") if p.money_in.amount < 0 else said(" on ", p.money_in, f" in{net}. ")))
    if p.gain.up is None:
        return (*told, *said("No gain yet."))
    pct = "" if p.gain.pct is None else f", {p.gain.pct.removeprefix(MINUS)}"
    return (*told, *said(p.gain.fig, f"{pct}."))


def _account_says(v: View, b: Balances) -> tuple[PicSay, ...]:
    a, count = b.account, len(b.account.moves)
    kept = v.sheet.sections
    parts = next((len(s.rows) for s in kept if s.kind == "inside"), 0)
    now = said(whole(b.now.balance, b.ccy), f" on {day_text(b.now.day)}")
    inside = f", in {parts} parts that add up to it." if parts > 1 else "."
    drawn = "a dot for each, a ring for money withdrawn" if b.now.taken > 0 else "a dot for each"
    late, are = len(a.later), "is" if len(a.later) == 1 else "are"
    later = f" {late} of them came after the newest balance, and {are} not drawn." if late else ""
    return (
        PicSay(key="then", text=said("The first balance in this view. What moved since is beside it.")),
        PicSay(key="in", text=_put_in_said(a)),
        PicSay(key="out", text=_taken_out_said(a)),
        PicSay(key="gain", text=_gain_said(a)),
        PicSay(key="now", text=(*now, *said(inside))),
        PicSay(
            key="payments",
            text=said(f"{plural(count, 'payment')}: {drawn}.{later}" if count else "No payment is on record."),
        ),
        PicSay(
            key="balances",
            text=said(f"{len(b.dots)} balances on record, a dot at each. The line only joins them."),
        ),
    )


def _put_in_said(a: Account) -> tuple[Bit, ...]:
    if a.put_in is None:
        return said("What went in is not on record.")
    if not a.paid:
        return said(whole(a.put_in, a.ccy), " went in. It is a total, with no dates.")
    first, last = a.paid[0], a.paid[-1]
    if first == last:
        return said("One payment, ", paise_fig(first.amount, a.ccy), f" on {_plain_day(first.day)}.")
    return said(
        f"{len(a.paid)} payments, ",
        paise_fig(first.amount, a.ccy),
        f" on {_plain_day(first.day)} to ",
        paise_fig(last.amount, a.ccy),
        f" on {_plain_day(last.day)}.",
    )


def _taken_out_said(a: Account) -> tuple[Bit, ...]:
    out = [e for e in a.counted if e.type not in MONEY_IN]
    if not out:
        return said("Nothing was withdrawn." if a.paid else "No withdrawal is on record.")
    when = f"once, on {day_text(out[0].day)}" if len(out) == 1 else f"{len(out)} times"
    return (
        *said(whole(a.taken_out, a.ccy), f" was withdrawn {when}"),
        *fees_said(a.fees, a.taken_out, a.ccy, ", "),
        *said("."),
    )


def _gain_said(a: Account) -> tuple[Bit, ...]:
    if a.gain is None:
        return said("What went in is not on record, so nothing says whether it rose or fell.")
    left = " and what left" if a.taken_out > 0 else ""
    fig = whole(a.gain.copy_abs(), a.ccy, arrow(a.gain))
    return said(f"What is there now{left}, less what went in: ", fig, ".")


def _account_facts(v: View, b: Balances) -> tuple[PicFact, ...]:
    """How many payments, balances and parts there are, each of which the page lists; the amounts are the columns'."""
    count = len(b.account.moves)
    inside = next((s for s in v.sheet.sections if s.kind == "inside"), None)
    out: list[PicFact] = []
    if count:
        out.append(PicFact(id="payments", label="Payments", text=str(count), lights=("payments",), drawn=True))
    out.append(PicFact(id="balances", label="Balances", text=str(len(b.dots)), lights=("balances",), drawn=True))
    if inside is not None and inside.rows:
        out.append(
            PicFact(
                id="inside",
                label="Inside this account",
                text=plural(len(inside.rows), "part"),
                lights=("now",),
                drawn=True,
            )
        )
    return tuple(out)


def _one_balance(v: View, s: WentInSection) -> Made | None:
    """What went in and the one balance: no graph, but it says whether it rose or fell."""
    a = read_account(v.r.holding, v.r.events, v.r.growth)
    if a.put_in is None or a.gain is None:
        return None
    ccy, day, is_out = a.ccy, day_text(a.as_of), a.taken_out > 0
    put, left, now = whole(a.put_in, ccy), whole(a.taken_out, ccy), whole(a.value, ccy)
    rest = said(put, " went in, ", left, " came out, and ") if is_out else said(put, " went in, and ")
    moved = of_record(a.gain, a.put_in, a.taken_out, ccy)
    facts = [
        PicFact(
            id="put",
            label="Put in",
            fig=put,
            sub=said(s.aside),
            lights=("in",),
            source=None if a.paid else v.s.sources.of_field("invested"),
        )
    ]
    says = [PicSay(key="in", text=_put_in_said(a))]
    if is_out:
        facts.append(PicFact(id="out", label="Withdrawn", fig=left, lights=("out",)))
        says.append(PicSay(key="out", text=_taken_out_said(a)))
    if moved is not None:
        word = "Gain" if moved.way == "up" else "Loss"
        facts.append(PicFact(id="gain", label=word, change=moved, sub=said(of_what_went_in(moved)), lights=("gain",)))
    facts.append(PicFact(id="now", label="Now", fig=now, sub=said(f"on {day}"), lights=("now",), drawn=True))
    says += [
        PicSay(key="gain", text=_gain_said(a)),
        PicSay(key="now", text=said(now, f" on {day}, the one balance on record.")),
    ]
    picture = Picture(
        today=v.r.today,
        rest=ended_first(v, (*rest, *said(now, " is there now."))),
        says=tuple(says),
        facts=tuple(facts),
        sums=_sums(a),
        asks=() if s.ask is None else (GapAsk(title="Send past balances", note=s.text, ask=s.ask),),
    )
    w = v.what_if
    return Made(picture, None if w is None else _keyed(w, [None] * len(w.stops)))


def _sums(a: Account) -> tuple[PicSum, ...]:
    """What went in, less what came out, and what it rose or fell by, is what is there: to the penny, so it adds up."""
    put_in, gain = a.put_in or ZERO, a.gain or ZERO
    fell = gain < 0
    after = MINUS if fell else PLUS
    out = PicSum(key="out", label="Withdrawn", fig=paise_fig(a.taken_out, a.ccy), sign=after)
    return (
        PicSum(key="in", label="Put in", fig=paise_fig(put_in, a.ccy), sign=MINUS if a.taken_out > 0 else after),
        *((out,) if a.taken_out > 0 else ()),
        PicSum(key="gain", label="Fell" if fell else "Rose", fig=paise_fig(gain.copy_abs(), a.ccy), sign="="),
        PicSum(key="now", label="Now", fig=paise_fig(a.value, a.ccy)),
    )


# ---------- a pension ----------


def pension(v: View) -> Made | None:
    """The graph's columns; the words alone for a pension with one value, or one that pays an income."""
    if (grew := section_of(v, GrewSection)) is not None:
        return _grown(v, grew)
    if (one := section_of(v, OneValueSection)) is not None:
        return Made(_one_value(v, one))
    income = section_of(v, IncomeSection)
    return None if income is None else Made(_income(v, income))


def _grown(v: View, s: GrewSection) -> Made:
    ranges = [r for r in s.ranges if r.off is None]
    wide = next(r for r in ranges if r.id == s.start)
    reads = tuple(read for r in ranges for read in _value_reads(r))
    years = _years(wide)
    later = later_of(v)
    picture = Picture(
        today=v.r.today,
        rest=ended_first(v, _stretch_said(wide)),
        says=(
            *_pension_says(ranges, wide, reads),
            *((PicSay(key="years", text=_years_said(wide)),) if years else ()),
            *_growth_say(v),
            *(() if later is None else (_later_say(later),)),
            *(PicSay(key=f"rest:{r.id}", text=ended_first(v, _stretch_said(r))) for r in ranges),
            *(PicSay(key=f"at:{p.day}", text=_value_said(p)) for p in wide.points),
        ),
        facts=(
            PicFact(id="values", label="Values", text=str(len(wide.points)), lights=("values",), drawn=True),
            *_years_fact(wide, years),
            *_growth_fact(v),
            *(() if later is None else (_later_fact(later),)),
        ),
        notes=_foot_notes(s, wide),
        draw=GraphDraw(of="pension", reads=reads, years=years),
    )
    w = v.what_if
    heights = None if w is None else _pension_heights(wide, w)
    return Made(picture, None if w is None or heights is None else _keyed(w, heights))


def _value_reads(r: GrewRange) -> list[GraphRead]:
    """A range's columns at its newest value, and at each value in it."""
    return [
        GraphRead(range=r.id, cols=_value_cols(r, r.points[-1])),
        *(GraphRead(range=r.id, day=p.day, cols=_value_cols(r, p)) for p in r.points),
    ]


def _value_cols(r: GrewRange, p: GrewPoint) -> tuple[GraphCol, ...]:
    first = r.points[0]
    label = "Now" if p == r.points[-1] else month_year(p.day)
    now = GraphCol(key="now", label=label, fig=p.fig, low=ZERO, high=p.y)
    if p.parts and r.base_y is not None and p.paid_y is not None:
        base, paid, grew = p.parts
        low, high = sorted((r.base_y, p.paid_y))
        foot, head = sorted((p.paid_y, p.y))
        taken = _is_taken(paid)
        return (
            GraphCol(key="then", label="Then", fig=base.fig, low=ZERO, high=r.base_y),
            GraphCol(
                key="out" if taken else "in",
                label="Taken out" if taken else "Paid in",
                fig=paid.fig,
                low=low,
                high=high,
            ),
            GraphCol(
                key="gain",
                label="Lost" if grew.up is False else "Growth",
                fig=grew.fig,
                good=grew.up,
                low=foot,
                high=head,
            ),
            now,
        )
    apart = WIDE.subtract(p.fig.amount, first.fig.amount)
    low, high = sorted((first.y, p.y))
    more = _apart(whole(apart.copy_abs(), p.fig.currency), low, high, is_less=apart < 0)
    return GraphCol(key="then", label=month_year(first.day), fig=first.fig, low=ZERO, high=first.y), more, now


def _is_taken(paid: GrewPart) -> bool:
    return paid.label.startswith("Taken out")


def _scale_said(r: GrewRange) -> tuple[Bit, ...]:
    """The sentence of the graph's own foot that says its scale does not start at nothing; none when it does. A viewer's
    has no amount in it."""
    at = next((i for i, x in enumerate(r.foot) if (x.text or "").startswith(SCALE_SAID)), None)
    if at is None:
        return ()
    has_fig = at + 1 < len(r.foot) and r.foot[at + 1].fig is not None
    return r.foot[at : at + 3] if has_fig and not (r.foot[at].text or "").endswith(".") else r.foot[at : at + 1]


def _foot_notes(s: GrewSection, wide: GrewRange) -> tuple[PicNote, ...]:
    """What else the graph's foot says: a total nobody can place in time, a figure with no date."""
    scale = _scale_said(wide)
    left = [x for x in wide.foot[1:] if x not in scale]
    if not left:
        return ()
    head = left[0].model_copy(update={"text": (left[0].text or "").lstrip()})
    return (
        PicNote(label="About these figures", title=s.title, text=tuple(x for x in (head, *left[1:]) if x.text != "")),
    )


def _stretch_said(r: GrewRange) -> tuple[Bit, ...]:
    """What a range's columns say: "In 5 years: £13,800 paid in, ▲ £4,016 gained."."""
    newest = r.points[-1]
    if newest.parts:
        _, paid, grew = newest.parts
        way = "taken out" if _is_taken(paid) else "paid in"
        told = said(f"{r.over}: ", paid.fig, f" {way}, ", grew.fig, " lost." if grew.up is False else " gained.")
    elif r.change is None or r.change.amount.is_zero():
        told = said(f"{r.over}: worth the same, paid in and growth together.")
    else:
        told = said(f"{r.over}: ", r.change, f" {r.word}, paid in and growth together.")
    return (*told, *_scale_said(r))


def _value_said(p: GrewPoint) -> tuple[Bit, ...]:
    """A value as it is read, and that it was read off a picture when it was."""
    _, _, how = p.note.partition(", ")
    return said(f"{p.label}: ", p.fig, f", {how}." if how else ".")


def _pension_says(ranges: Sequence[GrewRange], wide: GrewRange, reads: Sequence[GraphRead]) -> tuple[PicSay, ...]:
    """A sentence for each column, the widest range whose payments are on record speaking for what was paid in."""
    first, newest = wide.points[0], wide.points[-1]
    told = next((r for r in reversed(ranges) if r.points[-1].parts), None)
    keys = {c.key for read in reads for c in read.cols}
    out = [PicSay(key="then", text=said(first.fig, f" was there on {first.label}."))]
    for key, word, taken in (("in", "paid in", False), ("out", "taken out", True)):
        if key in keys:
            out.append(PicSay(key=key, text=_paid_said(ranges, word, taken=taken)))
    if told is None:
        out.append(PicSay(key="gain", text=said(UNTOLD)))
    else:
        grew = told.points[-1].parts[-1]
        way = "lost" if grew.up is False else "gained"
        out.append(PicSay(key="gain", text=said(f"{told.over}: ", grew.fig, f" {way} by investing.")))
    count = plural(len(wide.points), "value")
    return (
        *out,
        PicSay(key="now", text=said(newest.fig, f" on {newest.label}.")),
        PicSay(key="values", text=said(f"A dot at each of the {count} on record.")),
    )


def _paid_said(ranges: Sequence[GrewRange], word: str, *, taken: bool) -> tuple[Bit, ...]:
    """What was paid in, or taken out, over the widest range that says so on its newest day."""
    for r in reversed(ranges):
        parts = r.points[-1].parts
        if parts and _is_taken(parts[1]) is taken:
            return said(f"{r.over}: ", parts[1].fig, f" {word}.")
    return said(f"What was {word} by the day shown.")


# ---------- its years, its rate and what comes later ----------


def _years(wide: GrewRange) -> tuple[GraphYear, ...]:
    """What each year up to the newest value's day added, newest first, where a value is on record on both of its days.
    Paid in and growth together, so it is a part of nothing."""
    by_day = {p.day: p for p in wide.points}
    end = wide.points[-1]
    moved: list[tuple[str, Decimal, GrewPoint, GrewPoint]] = []
    day = end.day
    while day >= wide.points[0].day:
        before = months_before(day_of(end.day), MONTHS_A_YEAR * (len(moved) + 1)).isoformat()
        if day not in by_day or before not in by_day:
            break
        a, b = by_day[before], by_day[day]
        moved.append((day, WIDE.subtract(b.fig.amount, a.fig.amount), a, b))
        day = before
    most = max((n.copy_abs() for _, n, _, _ in moved), default=ZERO)
    out: list[GraphYear] = []
    for at, n, a, b in moved:
        note = said(a.fig, f" on {a.label}, and ", b.fig, f" on {b.label}")
        made = change(n, end.fig.currency, said="paid in and growth together", note=lambda _, note=note: note)
        if made is not None:
            out.append(GraphYear(label=str(day_parts(at).year), change=made, y=place(ratio(n.copy_abs(), most))))
    return tuple(out)


def _years_said(wide: GrewRange) -> tuple[Bit, ...]:
    return said(f"A dot at each {short_day(wide.points[-1].day)}, and what the year before it added.")


def _years_fact(wide: GrewRange, years: Sequence[GraphYear]) -> tuple[PicFact, ...]:
    if not years:
        return ()
    label = f"Each year to {short_day(wide.points[-1].day)}"
    return (PicFact(id="years", label=label, text=plural(len(years), "year"), lights=("years",), drawn=True),)


def _growth_words(v: View) -> tuple[str, str] | None:
    """The pension's yearly growth in words and how it is known, or that it is not worked out and why; None where the
    sheet says neither."""
    chip, g = v.sheet.xirr, v.r.growth
    if chip is None:
        return None
    if g.rate_pct is not None:
        return chip.text.partition(" \u00b7 ")[0], WORKED_OUT
    reason = None if g.solve is None else g.solve.reason
    return "Not worked out", NO_RATE.get(reason or "", "the values and payments on record meet at no yearly rate")


def _growth_fact(v: View) -> tuple[PicFact, ...]:
    held = _growth_words(v)
    if held is None:
        return ()
    text, why = held
    is_rate = v.r.growth.rate_pct is not None
    return (
        PicFact(id="growth", label="Yearly growth", text=text, sub=said(why), lights=("growth", "gain"), rate=is_rate),
    )


def _growth_say(v: View) -> tuple[PicSay, ...]:
    held = _growth_words(v)
    if held is None:
        return ()
    return (PicSay(key="growth", text=said(f"{held[0]}: {held[1]}.")),)


def later_of(v: View) -> KeyDetail | None:
    """What the pension may pay later, or come to, by the first of its details that says so."""
    rows = {r.id: r for s in v.sheet.sections if isinstance(s, KeyDetailsSection) for r in s.rows if r.fig is not None}
    return next((rows[i] for i in LATER if i in rows), None)


def _later_fact(row: KeyDetail) -> PicFact:
    return PicFact(id="later", label=row.label, fig=row.fig, sub=said(row.note or ""), lights=("later",))


def _later_say(row: KeyDetail) -> PicSay:
    """ "It may pay £5,200 a year from 57, the provider\u2019s estimate."."""
    note = row.note or ""
    fig = row.fig
    told = (Bit(text=LATER[row.id]), *(() if fig is None else (Bit(fig=fig),)))
    return PicSay(key="later", text=(*told, Bit(text=f" {note[:1].lower()}{note[1:]}.")))


def _pension_heights(wide: GrewRange, w: WhatIf) -> list[tuple[Decimal, ...]] | None:
    """At each rate tried: today's value, what it would come to, and how much shorter the widest view stands, on a scale
    that starts at nothing and holds the most it could come to. The view's own scale may start above nothing: its foot
    then stands at today's height less today's place in it at that length."""
    newest = wide.points[-1]
    today = newest.fig.amount
    foot = next((x.fig.amount for x in _scale_said(wide) if x.fig is not None), ZERO)
    if newest.y <= 0:
        return None
    tall = WIDE.divide(WIDE.subtract(today, foot), newest.y)
    ends = [_amount(s.outs[0].fig) for s in w.stops]
    top = max(tall, WIDE.multiply(max(today, *ends), FAR_ROOM))
    kept = place(ratio(tall, top))
    return [(place(clamp_share(today, top)), place(clamp_share(end, top)), kept) for end in ends]


# ---------- a pension with no graph ----------


def _one_value(v: View, s: OneValueSection) -> Picture:
    """Its one value, and what would draw a line."""
    later, fig, on = later_of(v), v.sheet.value, v.sheet.value_note or ""
    one = f"the one value so far, {s.text}" if ended(v) is None else "the one value on record"
    return Picture(
        today=v.r.today,
        rest=ended_first(v, said(fig, f" {on} is {one}.")),
        says=(
            PicSay(key="now", text=said(fig, f" {on}.")),
            *(() if later is None else (_later_say(later),)),
        ),
        facts=(
            PicFact(id="now", label="Now", fig=fig, sub=said(on), lights=("now",), drawn=True),
            *(() if later is None else (_later_fact(later),)),
        ),
        asks=() if s.ask is None else (GapAsk(title="Send a picture of its past values", note=s.note, ask=s.ask),),
    )


def _income(v: View, s: IncomeSection) -> Picture:
    """What it will pay: there is no pot, so nothing is worth anything yet."""
    begins = f"{s.begins[:1].lower()}{s.begins[1:]}"
    lead = "It pays nothing yet, and " if ended(v) is None else "It was to pay "
    return Picture(
        today=v.r.today,
        rest=ended_first(v, said(lead, s.fig, f" {begins}, for life.")),
        says=(
            PicSay(key="now", text=said("It pays nothing yet.")),
            PicSay(key="later", text=said("It will pay ", s.fig, f" {begins}, for life.")),
        ),
        facts=(
            PicFact(id="now", label=s.now, text="Nothing yet", lights=("now",)),
            PicFact(
                id="later",
                label=s.begins,
                fig=s.fig,
                sub=said("for life"),
                lights=("later",),
                source=v.s.sources.of_field("income_year"),
            ),
        ),
        notes=(PicNote(label="Why it is not in what we own", title=s.title, text=said(s.note)),),
    )
