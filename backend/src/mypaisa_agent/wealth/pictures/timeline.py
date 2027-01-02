"""The days of a record whose figure is read, priced or estimated (MA-501, 1b): a home, a flat being built, shares and
funds, an account, a pension, and a record with one figure. `timeline_terms.py` has those that run to a day of their
own, and `ruler.py` places them all.

**Nothing is claimed between two dated facts.** A stop is a day on record, with the figure on record for it. Where the
day is known and the figure is not, it has none and its sentence says so: what was put in on the day a record opened,
what shares were worth when more were bought, what a flat will be worth when its keys come. A month of a fund's is the
one exception, worked out from its payments as its picture draws it, and each is marked `about`.

What a record's figure is made of, and what it gained, are the readings its picture has, so the two say the same."""

from collections.abc import Mapping
from decimal import Decimal
from typing import Final, NamedTuple

from mypaisa_agent.domain.asset_sheet import (
    CurvePoint,
    CurveSection,
    GrewPoint,
    GrewSection,
    IncomeSection,
    WentInSection,
)
from mypaisa_agent.domain.assets import Bit, Change, PaymentWay, WhatIfStop
from mypaisa_agent.domain.numbers import decimal_text
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.pictures import PlanDraw, SliceDraw, TimePair
from mypaisa_agent.wealth.accounts import Account, read_account
from mypaisa_agent.wealth.asset_sheet import iso, month_year
from mypaisa_agent.wealth.assets import handover_of, kind_of, possession_month, unlocks_at
from mypaisa_agent.wealth.changes import of_record, than
from mypaisa_agent.wealth.curve import DOWN, UP, whole
from mypaisa_agent.wealth.debt_sheet_drawn import tells_left_on
from mypaisa_agent.wealth.deposits import day_in
from mypaisa_agent.wealth.home import money as fig
from mypaisa_agent.wealth.pictures.common import Made, View
from mypaisa_agent.wealth.pictures.deposits import long_day, said, stat_of
from mypaisa_agent.wealth.pictures.graphs import later_of, section_of
from mypaisa_agent.wealth.pictures.holdings import moved_of, value_said, went_in
from mypaisa_agent.wealth.pictures.homes import (
    OWED_ABOVE,
    Dated,
    Ground,
    Paid,
    ended,
    ground_of,
    paid_of,
    values_of,
)
from mypaisa_agent.wealth.pictures.ruler import NOW, Stop, Tale, Try, lit, soonest
from mypaisa_agent.wealth.pictures.slices import CASH, ago, whole_of
from mypaisa_agent.wealth.returns import counted_flows, way_of
from mypaisa_agent.wealth.rounding import WIDE, ZERO, js_round
from mypaisa_agent.wealth.rows import money_attr, text_attr
from mypaisa_agent.wealth.tags import ended_early, ended_of, is_put_in_at_once
from mypaisa_agent.wealth.totals import RUPEE, amount_of
from mypaisa_agent.wealth.trail import Moved
from mypaisa_agent.wealth.trail_sheet import price_of
from mypaisa_agent.wealth.valuations import dated_valuations, figure_day, is_dated

NO_LOAN_THEN: Final = "What was owed on it then is not on record."
NO_WORTH_THEN: Final = "What it was worth then is not on record."
ONLY_OPENED: Final = "It was opened. What was put in then is not on record."
TWO: Final = 2
INVESTMENTS: Final = "investments"


def _plain(n: Fig) -> Fig:
    """A figure with no arrow, since the word beside it says which way it went; an estimate is still said to be one."""
    return n.model_copy(update={"pre": (n.pre or "").replace(UP, "").replace(DOWN, "") or None})


def _moved_pair(change: Change | None, rose: str, fell: str) -> tuple[TimePair, ...]:
    """What it rose by, or fell by; nothing at nothing."""
    if change is None:
        return ()
    return (TimePair(key="gain", label=rose if change.way == "up" else fell, fig=change.fig, tone=change.way),)


def _put(n: Fig, label: str = "Put in") -> TimePair:
    return TimePair(key="put", label=label, fig=n, tone="in")


def _tried(made: Made, key: str) -> list[Decimal]:
    """What each try of the What if answers for the figure `key`."""

    def answer(s: WhatIfStop) -> Decimal:
        return next(o.fig.amount for o in s.outs if o.key == key and o.fig is not None)

    return [] if made.what_if is None else [answer(s) for s in made.what_if.stops]


def _part_of(v: View) -> SliceDraw | None:
    """What stands in the ruler's place for a record with one day: its part of its kind, while that still counts it."""
    held = whole_of(v)
    return held.draw if held.counted and ended(v) is None else None


# ---------- a home, and a flat being built ----------


class _Worth(NamedTuple):
    """A home's figure on one of its days, against what was paid for it."""

    g: Ground
    paid: Paid | None
    x: Dated
    is_last: bool

    @property
    def fig(self) -> Fig:
        return self.g.fig(self.x.amount)

    @property
    def change(self) -> Change | None:
        """What it had gained by then. The newest is the picture's own gain; an earlier one is against the price, and
        only when that was paid before it and is all that ever went in."""
        if self.paid is None:
            return None
        if self.is_last:
            return None if self.x.bought else self.paid.change
        if self.x.bought or self.paid.has_more or self.paid.day is None or self.paid.day > self.x.day:
            return None
        return of_record(WIDE.subtract(self.x.amount, self.paid.price), self.paid.price, ZERO, self.g.v.s.ccy)

    @property
    def is_since(self) -> bool:
        """Whether the gain is all since the day it was bought, and not against a sum put in over time."""
        return self.paid is not None and not self.paid.has_more and (self.paid.day or "9999") <= self.x.day

    @property
    def gain(self) -> tuple[TimePair, ...]:
        if self.is_since:
            return _moved_pair(self.change, "Rose since it was bought", "Fell since it was bought")
        return _moved_pair(self.change, "Gain on paper", "Loss on paper")

    @property
    def name(self) -> str:
        s = self.g.v.s.holding
        if self.x.bought:
            return "Bought"
        if self.is_last and not is_dated(s, self.g.v.r.events):
            return "On record"
        return "Estimated" if self.is_last and s.state.attrs.get("estimate") is True else "Valued"

    @property
    def lead(self) -> tuple[Bit, ...]:
        return said(f"{self.name} {'for' if self.x.bought else 'at'} ", self.fig)

    @property
    def against(self) -> tuple[Bit, ...]:
        """ ", £41,000 more than was paid"."""
        if self.change is None or self.paid is None:
            return ()
        how = "put in" if self.paid.has_more else "paid"
        return said(", ", self.change.fig, f" {than(self.change)} was {how}")


def home_tale(v: View, made: Made) -> Tale:
    """Each value on record, what was paid among them; the line of what is owed stands in the newest alone."""
    g = ground_of(v, "loan" if v.s.ccy == RUPEE else "mortgage")
    return _valued_tale(g, made)


def flat_tale(v: View, made: Made) -> Tale:
    """The same of a flat being built, and the month its keys are expected, when that is on record and is to come."""
    g = ground_of(v, "loan")
    tale, keys = _valued_tale(g, made), _keys(g, made)
    return tale._replace(stops=(*tale.stops, *keys), share=None if keys else tale.share)


def _valued_tale(g: Ground, made: Made) -> Tale:
    v, paid, values = g.v, paid_of(g), values_of(g.v)
    last = len(values) - 1
    stops = tuple(_valued(_Worth(g, paid, x, is_last=i == last), i, made) for i, x in enumerate(values))
    tries = [] if made.what_if is None else [s.say.fig.amount for s in made.what_if.stops if s.say.fig is not None]
    return Tale(
        shows="plain" if g.owed is None else "owed",
        stops=stops,
        tries=[Try(n, g.owed) for n in tries],
        share=_part_of(v) if len(stops) == 1 else None,
    )


def _valued(w: _Worth, i: int, made: Made) -> Stop:
    g, lights = w.g, ("bought",) if w.x.bought else ()
    stop = Stop(
        id=f"value:{i}",
        mark="bought" if w.x.bought else "value",
        name=w.name,
        day=w.x.day,
        fig=w.fig,
        text=(*w.lead, *w.against, *said(".")),
    )
    if not w.is_last:
        text = (*stop.text, *said(f" {NO_LOAN_THEN}")) if _is_loan_unknown(g, w.x.day) else stop.text
        price = () if w.x.bought or w.paid is None or not w.is_since else (_put(g.fig(w.paid.price), "Price paid"),)
        return stop._replace(text=text, pairs=(*price, *w.gain), lights=lit(made.picture, *lights, f"value:{i}"))
    lights = lit(made.picture, *lights, "value", f"value:{i}", "own", "loan", "gain")
    if g.owed is not None:
        return _owed_on(w, stop, g.owed)._replace(lights=lights)
    text, pairs = stop.text, () if w.x.bought or w.paid is None else (_put(g.fig(w.paid.price), "Price paid"),)
    if g.loan is not None and g.is_apart:
        left = fig(amount_of(g.loan), g.loan.record.ccy)
        text = (*text, *said(" ", left, f" is owed on the {g.noun}."))
        pairs = (*pairs, TimePair(key="owed", label="Owed on it", fig=left, tone="owed"))
    elif g.loan is not None:
        text = (*text, *said(f" Nothing is left to pay on the {g.noun}."))
    return stop._replace(text=text, pairs=(*pairs, *w.gain), lights=lights)


def _is_loan_unknown(g: Ground, day: str) -> bool:
    """Whether nothing says what was owed on it on an earlier day. Where the loan's own page does, the home's does not
    say that nobody knows."""
    if g.loan is None:
        return False
    events = g.v.s.a.history.get(g.loan.record.record_id, ())
    return not tells_left_on(g.v.r.today, g.loan, events, day)


def _owed_on(w: _Worth, stop: Stop, owed: Decimal) -> Stop:
    """The newest value with what is owed on it, and what that leaves: "yours" to one who owns all of it, and "owned" to
    anyone else, a joint owner among them. A member with amounts hidden is not told which of the two is more."""
    g, left = w.g, w.g.fig(owed)
    own, over = g.fig(g.equity.copy_abs()), g.equity < 0
    mine = [o.member for o in g.v.s.holding.record.owners] == [g.v.s.reader.member.member_id]
    if over:
        told = said(". ", left, f" is owed on the {g.noun}, ", own, " more than it is worth.")
    else:
        told = said(". ", left, f" of it is owed on the {g.noun}, and ", own, f" is {'yours' if mine else 'owned'}.")
    label = OWED_ABOVE if over else "Yours" if mine else "Owned"
    return stop._replace(
        under=owed,
        text=(*w.lead, *told),
        quiet=(*w.lead, *said(". ", left, f" is owed on the {g.noun}.")),
        pairs=(
            TimePair(key="own", label=label, fig=own, tone="owed" if over else "own", apart=True),
            TimePair(key="owed", label="Owed on it", fig=left, tone="owed"),
            *w.gain,
        ),
    )


def _keys(g: Ground, made: Made) -> tuple[Stop, ...]:
    """The month the keys are expected: no figure, for nobody knows what it will be worth. A record that gives a year
    alone, or a month that has gone, has no place on the ruler for it."""
    v, month = g.v, possession_month(g.v.s.holding)
    if month is None or ended(v) is not None:
        return ()
    of = f"{month[0]}-{month[1]:02}"
    if of < v.r.today[:7]:
        return ()
    price, when = money_attr(v.s.holding, "at_completion"), handover_of(v.s.holding)
    pairs: list[TimePair] = []
    if price is not None:
        pairs.append(_put(g.fig(price), "Price with its charges"))
    sanctioned = None if g.loan is None else money_attr(g.loan, "sanctioned")
    if g.loan is not None and sanctioned is not None and sanctioned > amount_of(g.loan):
        left = fig(WIDE.subtract(sanctioned, amount_of(g.loan)), g.loan.record.ccy)
        pairs.append(TimePair(key="undrawn", label="Loan still to be drawn", fig=left, tone="owed"))
    return (
        Stop(
            id="keys",
            mark="handover",
            name="The keys",
            on=day_in(of, 31),
            label=when,
            short=month_year(f"{of}-01"),
            done=False,
            text=said(f"The keys are expected in {when}. What it will be worth then is not known."),
            pairs=tuple(pairs),
            lights=lit(made.picture, "handover", "done", "drawn"),
        ),
    )


# ---------- shares or units, and a fund bought every month ----------


# What each way a payment went is called, and how its sentence says it.
WENT: Final[Mapping[PaymentWay, tuple[str, str]]] = {
    "in": ("Paid in", "paid in"),
    "out": ("Taken out", "taken out"),
    "fee": ("Fee", "taken as a fee"),
}


class _Payment(NamedTuple):
    day: str
    way: PaymentWay
    amount: Decimal


def _payments(v: View) -> tuple[_Payment, ...]:
    """What is on record of what went in, came out and was taken as a fee, one for each day and way, in the ways its
    trail has them."""
    held: dict[tuple[str, PaymentWay], Decimal] = {}
    for e in counted_flows(v.s.holding, v.r.events):
        key = (iso(e.day), way_of(e))
        held[key] = WIDE.add(held.get(key, ZERO), e.amount.copy_abs())
    return tuple(_Payment(day, way, n) for (day, way), n in sorted(held.items()))


def _opening(v: View, m: Moved | None, made: Made) -> tuple[Stop, ...]:
    """The day it opened, for a record that gives what went into it as one sum and no payment: with that sum where it
    opened a deposit, which the trail then says went in "on" it (`began`), and no figure where it may have gone in over
    years. The sum is beside the newest in both."""
    opened = text_attr(v.s.holding, "opened")
    if m is None or m.put_in <= 0 or not opened or opened > v.r.today:
        return ()
    stop = Stop(
        id="opened",
        mark="opened",
        name="Opened",
        day=opened,
        text=said(ONLY_OPENED),
        lights=lit(made.picture, "put"),
    )
    if not is_put_in_at_once(v.s.holding):
        return (stop,)
    put = whole(m.put_in, v.s.ccy)
    return (stop._replace(name="Put in", fig=put, under=_line(m), text=said(put, " was put in.")),)


def holding_tale(v: View, made: Made) -> Tale:
    """Each payment on its day, or the day it opened where none is on record, and the price now. What it was worth on a
    payment's day is not on record, but for one purchase, which was then worth what was paid. The line of what went in
    stands only in a figure it is a part of: not once some was taken out, nor when it is not on record."""
    m = moved_of(v)
    paid = _payments(v)
    line = _line(m)
    is_one = line is not None and len(paid) == 1 and js_round(paid[0].amount) == js_round(line)
    now = Stop(
        id=NOW,
        mark="price" if price_of(v.s.holding) is not None else "value",
        name="Priced" if price_of(v.s.holding) is not None else "Valued",
        day=_priced_on(v),
        fig=whole(v.s.value, v.s.ccy),
        under=line,
        text=(*value_said(v), *_early_said(v)),
        pairs=_in_and_gain(v, m),
        lights=lit(made.picture, "value", "price", "put", "gain", "age", "share", "from"),
    )
    before = tuple(_payment(v, x, i, made, is_one=is_one) for i, x in enumerate(paid)) or _opening(v, m, made)
    stops = soonest((*before, now))
    return Tale(
        shows="plain" if line is None else "gain",
        stops=stops,
        tries=[Try(n, line) for n in _tried(made, "value")],
        share=_part_of(v) if len(stops) == 1 else None,
    )


def _line(m: Moved | None) -> Decimal | None:
    """What went in, where all of it is still a part of the figure."""
    return m.put_in if m is not None and m.put_in > 0 and m.left <= 0 else None


def _priced_on(v: View) -> str:
    """The day of the close its price is from, as its sheet says; else the day it was last valued."""
    if stat_of(v, "price") is None:
        return v.s.holding.state.as_of.isoformat()
    return iso(v.s.h.rates.prices_close or v.s.h.rates.day)


def _in_and_gain(v: View, m: Moved | None) -> tuple[TimePair, ...]:
    if m is None:
        return ()
    word = "Fees" if m.out <= 0 else "Taken out" if m.fee <= 0 else "Taken out, with fees"
    out = () if m.left <= 0 else (TimePair(key="out", label=word, fig=whole(m.left, v.s.ccy)),)
    return _put(went_in(v, m)[0]), *out, *_moved_pair(of_record(m.gain, m.put_in, m.left, v.s.ccy), "Gain", "Loss")


def _payment(v: View, x: _Payment, i: int, made: Made, *, is_one: bool) -> Stop:
    paid = whole(x.amount, v.s.ccy)
    if is_one and kind_of(v.s.holding) != INVESTMENTS:
        put = Stop(id=f"day:{i}", mark="opened", name="Put in", day=x.day, fig=paid, text=said(paid, " was put in."))
        return put._replace(under=x.amount, lights=lit(made.picture, "in"))
    if is_one:
        return Stop(
            id=f"day:{i}",
            mark="bought",
            name="Bought",
            day=x.day,
            fig=paid,
            under=x.amount,
            text=said("Bought for ", paid, "."),
            lights=lit(made.picture, "put"),
        )
    label, how = WENT[x.way]
    return Stop(
        id=f"day:{i}",
        mark="payment",
        name=label,
        day=x.day,
        text=said(paid, f" was {how}. {NO_WORTH_THEN}"),
        pairs=(TimePair(key="paid", label=label, fig=paid, tone="in" if x.way == "in" else None),),
        lights=lit(made.picture, "put"),
    )


def plan_tale(v: View, made: Made) -> Tale:
    """Each month of the fund's line, worked out from its payments; the last is its value on record."""
    draw = made.picture.draw
    if not isinstance(draw, PlanDraw):
        msg = "a fund bought every month is drawn by its months"
        raise TypeError(msg)
    last, before, stops = len(draw.months) - 1, "", list[Stop]()
    are = "is" if ended(v) is None else "was"
    paid = _payments(v)
    for i, x in enumerate(draw.months):
        put, is_last = x.paid_in.amount, i == last
        added = any(before < p.day <= x.day and p.way == "in" for p in paid)
        gain = of_record(WIDE.subtract(x.worth.amount, put), put, ZERO, v.s.ccy)
        worth = f" {are} in, worth " if is_last else " was in, worth about "
        text = said(x.paid_in, worth, x.worth, ".") if put > 0 else said("It was worth about ", x.worth, ".")
        stops.append(
            Stop(
                id=f"month:{i}",
                mark="price" if is_last else "payment" if added else "value",
                name="Valued" if is_last else "Paid in" if added else "Worked out",
                day=x.day,
                fig=x.worth,
                about=not is_last,
                under=put if put > 0 else None,
                text=text,
                pairs=(_put(x.paid_in), *_moved_pair(gain, "Gain", "Loss")) if put > 0 else (),
                lights=lit(made.picture, f"month:{i}", *(("value", "put", "gain") if is_last else ())),
            )
        )
        before = x.day
    own = {s.day for s in stops}
    under = stops[-1].under
    return Tale(
        shows="gain",
        stops=tuple(stops),
        flows=[(p.day, p.way) for p in paid if p.day not in own],
        tries=[Try(n, under) for n in _tried(made, "value")],
        share=_part_of(v) if len(stops) == 1 else None,
    )


# ---------- an investment account ----------


def account_tale(v: View, made: Made) -> Tale:
    """Each balance, over the money in by then less what came out; each payment is a mark between them."""
    curve = section_of(v, CurveSection)
    if curve is None:
        return _one_balance(v, made)
    last, is_open = len(curve.points) - 1, ended(v) is None
    stops = tuple(_balance(curve, p, i, made, is_last=i == last, is_open=is_open) for i, p in enumerate(curve.points))
    return Tale(
        shows="gain" if any(s.under is not None for s in stops) else "plain",
        stops=stops,
        flows=[(m.day, m.way) for m in curve.marks],
        tries=[Try(n, stops[-1].under) for n in _balances_tried(made)],
    )


def _balances_tried(made: Made) -> list[Decimal]:
    return [] if made.what_if is None else [s.now.amount for s in made.what_if.stops if s.now is not None]


def _balance(  # noqa: PLR0913 - a balance, its place, and whether it is the newest of one still open
    curve: CurveSection, p: CurvePoint, i: int, made: Made, *, is_last: bool, is_open: bool
) -> Stop:
    keys = ("now", "in", "gain") if is_last else ()
    stop = Stop(
        id=f"value:{i}",
        mark="balance",
        name="Balance",
        day=p.day,
        fig=p.balance,
        text=said(p.balance, " was there."),
        lights=lit(made.picture, f"at:{p.day}", *keys),
    )
    if p.money_in is None or p.gain is None:
        unknown = "No payment is on record by then." if curve.steps else "What went in is not on record."
        return stop._replace(text=(*stop.text, *said(f" {unknown}")))
    gain, up = _plain(p.gain.fig), p.gain.up
    moved = () if up is None else (TimePair(key="gain", label=p.gain.word, fig=gain, tone="up" if up else "down"),)
    if p.money_in.amount <= 0:  # as much came out as went in: no part of what is there was put in
        return stop._replace(text=(*stop.text, *said(" All that was put in by then had been withdrawn.")), pairs=moved)
    is_in, had = ("is in", "has") if is_last and is_open else ("was in", "had")
    if up is None:
        text = said(p.money_in, f" {is_in}, and it {had} gained nothing.")
    else:
        text = said(p.money_in, f" {is_in}, so it {had} {'gained' if up else 'lost'} ", gain, ".")
    return stop._replace(under=p.money_in.amount, text=text, pairs=(_put(p.money_in, curve.put_label), *moved))


def _one_balance(v: View, made: Made) -> Tale:
    """The one balance, and the payments on record."""
    a: Account = read_account(v.r.holding, v.r.events, v.r.growth)
    section = section_of(v, WentInSection)
    if section is None or a.put_in is None or a.gain is None:
        msg = "an account drawn with one balance says what went in"
        raise ValueError(msg)
    left = WIDE.subtract(a.put_in, a.taken_out)
    out = () if a.taken_out <= 0 else (TimePair(key="out", label="Withdrawn", fig=whole(a.taken_out, a.ccy)),)
    stop = Stop(
        id=NOW,
        mark="balance",
        name="Balance",
        day=a.as_of.isoformat(),
        fig=whole(a.value, a.ccy),
        under=left if left > 0 else None,
        text=said(whole(a.value, a.ccy), " is the one balance on record."),
        pairs=(
            _put(whole(a.put_in, a.ccy)),
            *out,
            *_moved_pair(of_record(a.gain, a.put_in, a.taken_out, a.ccy), "Gain", "Loss"),
        ),
        lights=lit(made.picture, "now", "in", "out", "gain"),
    )
    return Tale(
        shows="plain" if stop.under is None else "gain",
        stops=(stop,),
        flows=[(iso(e.day), way_of(e)) for e in a.counted],
        tries=[Try(n, stop.under) for n in _balances_tried(made)],
        share=_part_of(v),
    )


# ---------- a pension ----------


def pension_tale(v: View, made: Made) -> Tale:
    """Each value on its provider's graph, or the one there is, and the age it opens at; for one that pays an income,
    the age that begins."""
    income = section_of(v, IncomeSection)
    if income is not None:
        return Tale(shows="plain", stops=(_begins(v, income, made),))
    grew = section_of(v, GrewSection)
    if grew is None:
        stops = (_one_value(v, made),)
    else:
        points = next(r.points for r in grew.ranges if r.id == grew.start)
        last = len(points) - 1
        stops = tuple(_grown(p, points[0], i, made, is_last=i == last) for i, p in enumerate(points))
    tries = [] if grew is None else _tried(made, "now")
    opens = _opens(v, made)
    return Tale(
        shows="gain" if any(s.under is not None for s in stops) else "plain",
        stops=(*stops, *opens),
        tries=[Try(n) for n in tries],
        share=_part_of(v) if len(stops) == 1 and not opens else None,
    )


def _grown(p: GrewPoint, first: GrewPoint, i: int, made: Made, *, is_last: bool) -> Stop:
    """A value of the graph. Where what was paid in since the first is on record, the line is what was there then and
    what was paid in, and what is over it is growth."""
    stop = Stop(
        id=f"value:{i}",
        mark="value",
        name="Valued",
        day=p.day,
        fig=p.fig,
        text=said("It was worth ", p.fig, ". How much of it was paid in is not on record."),
        lights=lit(made.picture, f"at:{p.day}", *(("now", "gain", "in", "out") if is_last else ())),
    )
    if not p.parts:
        return stop
    base, paid, grew = p.parts
    taken = paid.label.startswith("Taken out")
    added = -paid.fig.amount if taken else paid.fig.amount
    under = WIDE.add(base.fig.amount, added)
    if p.day == first.day:
        return stop._replace(under=under, text=said("It was worth ", p.fig, ". Its growth is counted from here."))
    size = _plain(grew.fig)
    how = "gained nothing" if grew.up is None else "gained " if grew.up else "lost "
    told = said(
        f". It had {how}", *(() if grew.up is None else (size,)), f" by investing since {month_year(first.day)}."
    )
    return stop._replace(
        under=under if under > 0 else None,
        text=(*said("It was worth ", p.fig), *told),
        pairs=(
            TimePair(key="base", label=base.label, fig=base.fig),
            TimePair(key="paid", label=paid.label, fig=paid.fig, tone=None if taken else "in"),
            *(
                ()
                if grew.up is None
                else (TimePair(key="gain", label=grew.label, fig=size, tone="up" if grew.up else "down"),)
            ),
        ),
    )


def _one_value(v: View, made: Made) -> Stop:
    return Stop(
        id=NOW,
        mark="value",
        name="Valued",
        day=figure_day(v.s.holding, v.r.events).isoformat(),
        fig=v.sheet.value,
        text=said(v.sheet.value, " is the one value on record."),
        lights=lit(made.picture, "now", "share", "age"),
    )


def _opens(v: View, made: Made) -> tuple[Stop, ...]:
    """The age it opens at: no day is on record for it, so it has none, and no figure."""
    age, later = unlocks_at(v.s.holding), later_of(v)
    if age is None or ended(v) is not None:
        return ()
    may = () if later is None else (TimePair(key="later", label=later.label, fig=later.fig),)
    at = f"At {decimal_text(age)}"
    return (
        Stop(
            id="unlock",
            mark="unlock",
            name="It opens",
            label=at,
            short=at,
            done=False,
            text=said("Nothing can be taken before then. What it will be worth then is not known."),
            pairs=may,
            lights=lit(made.picture, "later"),
        ),
    )


def _begins(v: View, s: IncomeSection, made: Made) -> Stop:
    """A pension that pays an income: there is no pot, so its figure is a month's and has no size."""
    lead = "It pays nothing yet. It will pay " if ended(v) is None else "It was to pay "
    return Stop(
        id="begins",
        mark="unlock",
        name="It begins",
        label=s.begins,
        short=s.begins,
        done=False,
        fig=s.fig,
        sized=False,
        text=said(lead, s.fig, f" {s.begins[:1].lower()}{s.begins[1:]}, for life."),
        lights=lit(made.picture, "later", "now"),
    )


# ---------- a record with one figure ----------


def single_tale(v: View, made: Made) -> Tale:
    """Its one figure, and its part of its kind in the ruler's place; each of them where two or more are on record. One
    whose payments are on record has their days, as a holding has; one that says only what went in altogether, and when
    it opened, has that day too."""
    m, is_cash = moved_of(v), v.s.holding.record.kind == CASH or stat_of(v, "access") is not None
    paid = _payments(v)
    dated = [(x.day.isoformat(), x.amount) for x in dated_valuations(v.s.holding, v.r.events) if x.day is not None]
    if len(dated) < TWO and paid:
        return holding_tale(v, made)
    line = _line(m)
    now = Stop(
        id=NOW,
        mark="balance" if is_cash else "value",
        name="Balance" if is_cash else "Valued",
        day=v.s.holding.state.as_of.isoformat(),
        fig=fig(v.s.value, v.s.ccy),
        under=line,
        text=(*_alone_said(v, "balance" if is_cash else "value"), *_early_said(v)),
        pairs=_in_and_gain(v, m),
        lights=lit(made.picture, "age", "share", "from"),
    )
    shows = "plain" if line is None else "gain"
    if len(dated) < TWO:
        stops = soonest((*_opening(v, m, made), now))
        return Tale(shows=shows, stops=stops, share=_part_of(v) if len(stops) == 1 else None)
    what = "was the balance" if is_cash else "was its value"

    def read(i: int, day: str, n: Decimal) -> Stop:
        value = fig(n, v.s.ccy)
        return now._replace(id=f"value:{i}", day=day, fig=value, text=said(value, f" {what}."))

    *before, (last, n) = dated
    newest = read(len(before), last, n)
    return Tale(
        shows=shows,
        stops=(
            *(read(i, day, x)._replace(under=None, pairs=(), lights=()) for i, (day, x) in enumerate(before)),
            newest._replace(text=(*newest.text, *_early_said(v))),
        ),
        flows=[(p.day, p.way) for p in paid],
    )


def _early_said(v: View) -> tuple[Bit, ...]:
    """That a record with a day of its own was over before it: that day is then none of its stops."""
    if not ended_early(v.s.holding, v.r.events):
        return ()
    return said(f" It was {ended_of(v.s.holding)} before the day it was to mature.")


def _alone_said(v: View, what: str) -> tuple[Bit, ...]:
    day, today, value = v.s.holding.state.as_of.isoformat(), v.r.today, fig(v.s.value, v.s.ccy)
    if ended(v) is not None:
        return said(value, f" is the last {what} on record, from {long_day(day)}.")
    if day == today:
        return said(value, f" is its {what} today. No other {what} is on record.")
    return said(value, f" was its {what} on {long_day(day)}, {ago(day, today)}. No other {what} is on record.")
