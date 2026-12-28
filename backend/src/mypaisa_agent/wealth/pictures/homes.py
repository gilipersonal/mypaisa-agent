"""A flat being built and a finished home (MA-489; domain/pictures.py).

What is owned is the valuation less the loan, and it is said only when the two are in one currency: a loan in another
is named with its own figure and nothing is set against it. A home whose loan has passed its value owns nothing of it,
and the words say by how much. A price paid is drawn only on the day the record gives for it, and a gain only against a
price on record. One that is sold or closed has its last value, and no loan, no split and nothing to try."""

from collections.abc import Sequence
from decimal import Decimal
from typing import Final, Literal, NamedTuple

from mypaisa_agent.domain.assets import Bit, Change, GapAsk, WhatIf, WhatIfOut, WhatIfStop
from mypaisa_agent.domain.home import Holding
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.pictures import FlatDraw, HomeDraw, PicFact, PicOwner, PicSay, Picture, PicValue
from mypaisa_agent.domain.records import RecordStatus
from mypaisa_agent.wealth.asset_sheet import equal_share, lender_of, loan_on
from mypaisa_agent.wealth.assets import admin_name, handover_of, possession_month, share_word, whose_split
from mypaisa_agent.wealth.changes import PAID_FOR_IT, PUT_IN, of_record, of_what_went_in, than
from mypaisa_agent.wealth.curve import PLACES, whole
from mypaisa_agent.wealth.fx import MONEY_WORDS
from mypaisa_agent.wealth.home import money as fig
from mypaisa_agent.wealth.pictures.common import Made, View
from mypaisa_agent.wealth.pictures.deposits import each_held, long_day, said, stat_of
from mypaisa_agent.wealth.record_words import shown_name
from mypaisa_agent.wealth.rounding import ONE, WIDE, ZERO, clamp_share, ratio
from mypaisa_agent.wealth.rows import money_attr, name_of, name_of_member, text_attr
from mypaisa_agent.wealth.totals import RUPEE, amount_of
from mypaisa_agent.wealth.trail import read_moved
from mypaisa_agent.wealth.trail_sheet import HOME_STEP, SIDES, around, round_to
from mypaisa_agent.wealth.trail_sheet import fig as exact_fig
from mypaisa_agent.wealth.valuations import dated_valuations
from mypaisa_agent.wealth.words import HUNDRED, capital, fixed_pct, list_words, months_between

LEAST: Final = Decimal("0.0005")  # a smaller share would read "0%"
MOST: Final = Decimal("0.9995")  # from here a share would read "100%"
A_YEAR_TEXT: Final = 4  # "2029"
WITH_A_DAY: Final = frozenset({EventType.VALUATION, EventType.BALANCE_CHECKPOINT})
ENDED: Final = {
    RecordStatus.MATURED: "It has matured.",
    RecordStatus.SOLD: "It has been sold.",
    RecordStatus.CLOSED: "It is closed.",
}
# What a What if's answers stand in for, by the name the trail gives them.
KEYS: Final = {"Equity": "own", "Gain": "gain", "Loss": "gain"}
OWED_ABOVE: Final = "Owed above its value"


# ---------- small words and lengths, which `slices.py` reads too ----------


def place(n: Decimal) -> Decimal:
    """A length, finer than a pixel on any screen, so that what is left of the whole is exact."""
    return n.quantize(PLACES, context=WIDE)


def part_text(share: Decimal) -> str:
    """A share as the drawing writes it: "46.3%", "30%"; the least of them is not nothing, nor the most all of it."""
    if ZERO < share < LEAST:
        return "under 0.1%"
    return "over 99.9%" if MOST <= share < ONE else fixed_pct(WIDE.multiply(share, HUNDRED), 1)


def ended(v: View) -> str | None:
    """That the record is over, in a sentence; None while it is open."""
    return ENDED.get(v.s.holding.state.status)


def ended_first(v: View, text: tuple[Bit, ...]) -> tuple[Bit, ...]:
    """A sentence, that the record is over said before it."""
    return text if (over := ended(v)) is None else (*said(f"{over} "), *text)


def owner_keys(v: View) -> tuple[str, ...]:
    return tuple(f"owner:{i}" for i in range(len(v.s.holding.record.owners)))


def owners_of(v: View) -> tuple[PicOwner, ...]:
    """Each owner's part, in the record's order; the shares are the record's own, which add up to 100."""
    held = each_held(v, v.s.value)
    return tuple(
        PicOwner(name=name, share=WIDE.divide(o.share_pct, HUNDRED), fig=part)
        for o, (name, _, part) in zip(v.s.holding.record.owners, held, strict=True)
    )


def parts_said(v: View) -> tuple[str | Fig, ...]:
    """Each owner's part of the value: "£206,000 is Akash's and £206,000 is Mashu's"."""
    out: list[str | Fig] = []
    held = each_held(v, v.s.value)
    for i, (name, _, part) in enumerate(held):
        if i:
            out.append(" and " if i == len(held) - 1 else ", ")
        out.extend((part, f" is {name}\u2019s"))
    return tuple(out)


# ---------- what a flat and a home both stand on ----------


class Ground(NamedTuple):
    """The record, the loan drawn against it, and `owed`, what is left of that loan: None with no loan, with nothing
    left on it, and with one in another currency."""

    v: View
    loan: Holding | None
    owed: Decimal | None
    noun: str

    @property
    def value(self) -> Decimal:
        return self.v.s.value

    @property
    def equity(self) -> Decimal:
        return WIDE.subtract(self.value, self.owed or ZERO)

    @property
    def is_apart(self) -> bool:
        """The loan is in another currency, so nothing says how much of the value is owned."""
        return self.loan is not None and self.loan.record.ccy != self.v.s.ccy

    @property
    def shares(self) -> tuple[Decimal | None, Decimal | None]:
        """What is owned of the value and what is owed, which add up to one; all of it owned with nothing owed."""
        if self.is_apart or ended(self.v):
            return None, None
        if self.owed is None:
            return ONE, None
        owed = place(clamp_share(self.owed, self.value))
        return WIDE.subtract(ONE, owed), owed

    def fig(self, n: Decimal) -> Fig:
        return fig(n, self.v.s.ccy)


def ground_of(v: View, noun: str) -> Ground:
    loan = None if ended(v) else loan_on(v.s)
    owed = amount_of(loan) if loan is not None and loan.record.ccy == v.s.ccy else ZERO
    return Ground(v, loan, owed if owed > 0 else None, noun)


def names_of(v: View) -> str:
    return list_words([name_of_member(v.s.h, o.member) for o in v.s.holding.record.owners])


def lender_said(v: View, loan: Holding) -> str:
    """ "Lotus Bank, Akash\u2019s", or joint."""
    owners = loan.record.owners
    return f"{lender_of(name_of(loan))}, {'joint' if len(owners) > 1 else whose_split(v.s.a, owners)}"


def loan_fact(g: Ground, *lights: str) -> tuple[PicFact, ...]:
    if g.loan is None:
        return ()
    label = "Loan on it" if g.noun == "loan" else "Mortgage on it"
    left = fig(amount_of(g.loan), g.loan.record.ccy)
    href = f"/debts/{g.loan.record.record_id}"
    return (PicFact(id="loan", label=label, fig=left, sub=said(lender_said(g.v, g.loan)), lights=lights, href=href),)


def owned_fact(g: Ground) -> tuple[PicFact, ...]:
    if g.is_apart or ended(g.v):
        return ()
    if g.owed is None:
        left = "no loan on record" if g.loan is None else "nothing is left on the loan"
        return (
            PicFact(id="owned", label="Owned", fig=g.fig(g.value), sub=said(f"all of it: {left}"), lights=("own",)),
        )
    over = g.equity < 0
    return (
        PicFact(
            id="owned",
            label=OWED_ABOVE if over else "Owned",
            fig=g.fig(g.equity.copy_abs()),
            sub=said(f"the {g.noun} less the valuation" if over else f"the valuation less the {g.noun}"),
            lights=("own",),
            drawn=not over,
            apart=True,
        ),
    )


def own_says(g: Ground) -> tuple[PicSay, ...]:
    if g.is_apart or ended(g.v):
        return ()
    if g.owed is None:
        left = "No loan on it is on record." if g.loan is None else f"Nothing is left to pay on the {g.noun}."
        return (PicSay(key="own", text=said("All ", g.fig(g.value), f" of it is {names_of(g.v)}\u2019s. {left}")),)
    if g.equity < 0:
        text = said(g.fig(g.equity.copy_abs()), " more is owed on it than it is worth.")
    else:
        of = f" is owned: the valuation less the {g.noun}, {part_text(ratio(g.equity, g.value))} of the value."
        text = said(g.fig(g.equity), of)
    return (PicSay(key="own", text=text, apart=True),)


def loan_says(g: Ground, word: str) -> tuple[PicSay, ...]:
    if g.loan is None:
        return ()
    left, lender = fig(amount_of(g.loan), g.loan.record.ccy), lender_said(g.v, g.loan)
    if g.owed is None:
        what = said(left, f" is {word} on it. {lender}.") if g.is_apart else said(f"Nothing is left to pay. {lender}.")
        return (PicSay(key="loan", text=what),)
    of = part_text(ratio(g.owed, g.value))
    text, quiet = said(left, f" is {word}, {of} of the value. {lender}."), said(left, f" is {word}. {lender}.")
    return (PicSay(key="loan", text=text, apart=True, quiet=quiet),)


def each_fact(v: View) -> tuple[PicFact, ...]:
    """What each of its owners has of the value: one figure when they hold it equally; none for one owner."""
    owners, lights = v.s.holding.record.owners, ("each", *owner_keys(v))
    if len(owners) == 1:
        return ()
    if (noun := equal_share(owners)) is None:
        return (PicFact(id="each", label="Whose", text=whose_split(v.s.a, owners), lights=lights),)
    names = list_words([f"{name}\u2019s" for name, _, _ in each_held(v, v.s.value)])
    part = each_held(v, v.s.value)[0][2]
    return (PicFact(id="each", label=f"Each {noun}", fig=part, sub=said(names), lights=lights),)


def each_says(v: View, *, being_built: bool) -> tuple[PicSay, ...]:
    owners, held, keys = v.s.holding.record.owners, each_held(v, v.s.value), owner_keys(v)
    if len(owners) == 1:
        text = said(f"All of it is {held[0][0]}\u2019s.")
        return tuple(PicSay(key=key, text=text) for key in ("each", *keys))
    if (noun := equal_share(owners)) is not None:
        lead = f"{capital(share_word(owners[0].share_pct))} each" if being_built else f"Each {noun}"
        names = list_words([f"{name}\u2019s" for name, _, _ in held])
        text = said(f"{lead} is ", held[0][2], f" of the valuation: {names}.")
        return tuple(PicSay(key=key, text=text) for key in ("each", *keys))
    return (
        PicSay(key="each", text=said("Of the valuation, ", *parts_said(v), ".")),
        *(
            PicSay(key=key, text=said(part, f" of the valuation is {name}\u2019s, {share}."))
            for key, (name, share, part) in zip(keys, held, strict=True)
        ),
    )


def due_said(v: View) -> str:
    """That its next valuation is late; nothing while it is not."""
    due = text_attr(v.s.holding, "valuation_due")
    late = due and due < v.r.today and ended(v) is None
    return f" Its next valuation was due on {long_day(due)}." if due and late else ""


def is_dated(v: View) -> bool:
    """Whether the record says when it was valued, and not only when its figure was put on record."""
    return bool(text_attr(v.s.holding, "valued")) or any(e.type in WITH_A_DAY for e in v.r.events)


def tried(g: Ground, w: WhatIf, *, gain: bool) -> WhatIf:
    """The What if with its value and what of it is owned at each stop, on the scale of the most it tries; below its
    loan, by how much more is owed."""
    values = [stop.say.fig.amount if stop.say.fig is not None else g.value for stop in w.stops]
    top = max(values)

    def keyed(out: WhatIfOut) -> WhatIfOut:
        key = out.key or KEYS.get(out.label)
        if key is None or (key == "gain" and not gain):
            return out
        if key == "own" and out.fig is not None and out.fig.amount < 0:
            size = out.fig.model_copy(update={"amount": out.fig.amount.copy_abs()})
            return WhatIfOut(label=OWED_ABOVE, fig=size, up=False, key=key)
        return out.model_copy(update={"key": key})

    def heights(value: Decimal) -> tuple[Decimal, ...]:
        owned = max(ZERO, WIDE.subtract(value, g.owed or ZERO))
        return place(ratio(value, top)), place(ratio(owned, top))

    stops = tuple(
        stop.model_copy(update={"outs": tuple(keyed(out) for out in stop.outs), "heights": heights(value)})
        for stop, value in zip(w.stops, values, strict=True)
    )
    return w.model_copy(update={"stops": stops})


# ---------- a flat being built ----------


def flat(v: View) -> Made | None:
    """The flat in its owners' storeys, built as far as it is owned; None when it is worth nothing on record."""
    g = ground_of(v, "loan")
    if g.value <= 0:
        return None
    price, sanctioned = money_attr(v.s.holding, "at_completion"), None
    if g.loan is not None and (whole_loan := money_attr(g.loan, "sanctioned")) is not None and whole_loan > 0:
        sanctioned = whole_loan
    owned, owed = g.shares
    handover, month = handover_of(v.s.holding), possession_month(v.s.holding)
    months = None if month is None else max(0, months_between(v.r.today, f"{month[0]}-{month[1]:02}"))
    draw = FlatDraw(
        owned=owned,
        owed=owed,
        owners=owners_of(v),
        drawn=None if g.loan is None or sanctioned is None else place(clamp_share(amount_of(g.loan), sanctioned)),
        handover=handover,
        months=months,
        done=None if price is None else g.fig(price),
    )
    picture = Picture(
        today=v.r.today,
        rest=_flat_rest(g),
        quiet=_owed_on_it(g, "valued at"),
        says=(
            *own_says(g),
            *loan_says(g, "borrowed"),
            *_drawn_says(g, sanctioned),
            *each_says(v, being_built=True),
            *_handover_says(v, handover, month),
            *(() if draw.done is None else (PicSay(key="done", text=said(draw.done, NOT_ITS_VALUE)),)),
            PicSay(key="value", text=_flat_valued(g)),
        ),
        facts=(
            *loan_fact(g, "loan", "drawn"),
            *_sanctioned_fact(g, sanctioned),
            *owned_fact(g),
            *each_fact(v),
            *_handover_fact(v, handover),
            *_done_fact(draw.done),
        ),
        event="value",
        draw=draw,
    )
    return Made(picture, _flat_tried(g))


NOT_ITS_VALUE: Final = " is the price with its charges. It is not the flat\u2019s value."


def _flat_rest(g: Ground) -> tuple[Bit, ...]:
    if (over := ended(g.v)) is not None:
        return said(f"{over} Its last value on record is ", g.fig(g.value), ".")
    if g.owed is not None:
        if g.equity < 0:
            return said(g.fig(g.equity.copy_abs()), " more is owed on it than its ", g.fig(g.value), ".")
        return said(g.fig(g.equity), " of its ", g.fig(g.value), " is owned. The rest is the bank\u2019s loan.")
    if g.loan is not None and g.is_apart:
        left = fig(amount_of(g.loan), g.loan.record.ccy)
        return said("It is valued at ", g.fig(g.value), ", and ", left, " is owed on it.")
    return said("It is valued at ", g.fig(g.value), f", and all of it is {names_of(g.v)}\u2019s.")


def _drawn_says(g: Ground, sanctioned: Decimal | None) -> tuple[PicSay, ...]:
    if g.loan is None or sanctioned is None:
        return ()
    ccy, left = g.loan.record.ccy, WIDE.subtract(sanctioned, amount_of(g.loan))
    if left <= 0:
        text = said("All of the ", fig(sanctioned, ccy), " sanctioned is drawn.")
    else:
        share = part_text(ratio(amount_of(g.loan), sanctioned))
        text = said(f"{share} of the ", fig(sanctioned, ccy), " sanctioned is drawn. ", fig(left, ccy), " is not.")
    return (PicSay(key="drawn", text=text),)


def _sanctioned_fact(g: Ground, sanctioned: Decimal | None) -> tuple[PicFact, ...]:
    if g.loan is None or sanctioned is None:
        return ()
    ccy, left = g.loan.record.ccy, max(ZERO, WIDE.subtract(sanctioned, amount_of(g.loan)))
    sub = said(fig(left, ccy), " not drawn")
    return (
        PicFact(id="sanctioned", label="Sanctioned", fig=fig(sanctioned, ccy), sub=sub, lights=("drawn",), drawn=True),
    )


def _handover_says(v: View, handover: str | None, month: tuple[int, int] | None) -> tuple[PicSay, ...]:
    if handover is None:
        return ()
    if month is not None and f"{month[0]}-{month[1]:02}" < v.r.today[:7]:
        text = f"Handover was expected in {handover}, and the flat is still being built."
    else:
        stat = stat_of(v, "handover")
        soon = "" if stat is None else stat.note.removeprefix("expected")
        plain_year = len(handover) == A_YEAR_TEXT and handover.isdecimal()
        text = f"Handover is expected {'in ' if month is not None or plain_year else ''}{handover}{soon}."
    return (PicSay(key="handover", text=said(text)),)


def _handover_fact(v: View, handover: str | None) -> tuple[PicFact, ...]:
    if handover is None:
        return ()
    stat = stat_of(v, "handover")
    sub = () if stat is None else said(stat.note)
    return (PicFact(id="handover", label="Handover", text=handover, sub=sub, lights=("handover",), drawn=True),)


def _done_fact(done: Fig | None) -> tuple[PicFact, ...]:
    if done is None:
        return ()
    sub = said("the price with its charges; not its value")
    return (PicFact(id="done", label="At completion", fig=done, sub=sub, lights=("done",)),)


def _flat_valued(g: Ground) -> tuple[Bit, ...]:
    v, day = g.v, long_day(values_of(g.v)[-1].day)
    if not is_dated(v):
        return said("The whole flat went on record at ", g.fig(g.value), f" on {day}.{due_said(v)}")
    how = "estimated" if v.s.holding.state.attrs.get("estimate") is True else "valued"
    return said(f"{admin_name(v.s.a)} {how} the whole flat at ", g.fig(g.value), f" on {day}.{due_said(v)}")


def _flat_tried(g: Ground) -> WhatIf | None:
    """What of it would be owned at another value, from a quarter less to a quarter more."""
    if g.v.what_if is not None:
        return tried(g, g.v.what_if, gain=False)
    owed, ccy = g.owed, g.v.s.ccy
    if owed is None:
        return None

    def stop(value: Decimal) -> WhatIfStop:
        left = WIDE.subtract(value, owed)
        own = WhatIfOut(label="Owned", fig=whole(left, ccy), key="own")
        if left < 0:
            own = WhatIfOut(label=OWED_ABOVE, fig=whole(left.copy_abs(), ccy), up=False, key="own")
        loan = WhatIfOut(label="Loan on it", fig=whole(owed, ccy), key="loan")
        return WhatIfStop(say=Bit(fig=exact_fig(value, ccy)), outs=(own, loan))

    stops = around(g.value, HOME_STEP, lambda n: stop(round_to(n, g.value)), stop(g.value))
    return tried(g, WhatIf(label="If it were valued at", at=SIDES, stops=stops), gain=False)


# ---------- a finished home ----------


class Dated(NamedTuple):
    day: str
    amount: Decimal
    bought: bool = False


class Paid(NamedTuple):
    """What was paid for a home, the day if it is on record, all that went into it, the price and each payment since,
    and what it has gained or lost against that."""

    price: Decimal
    day: str | None
    put_in: Decimal
    change: Change | None

    @property
    def has_more(self) -> bool:
        return self.put_in != self.price


def values_of(v: View) -> list[Dated]:
    """Every value on record, oldest first, the last of them today's: what was paid stands on its own day, in the place
    of a value entered for that day, and is left out when the newest value is from before it."""
    held = [
        Dated(x.day.isoformat(), x.amount) for x in dated_valuations(v.s.holding, v.r.events) if x.day is not None
    ] or [Dated(v.s.holding.state.as_of.isoformat(), v.s.value)]
    *before, last = held
    now = Dated(last.day, v.s.value)
    price, day = money_attr(v.s.holding, "bought_for"), text_attr(v.s.holding, "bought_on")
    if price is None or not day or day > now.day:
        return [*before, now]
    if day == now.day and price == now.amount:
        return [*before, now._replace(bought=True)]
    kept = [x for x in before if x.day != day]
    return [*sorted([*kept, Dated(day, price, bought=True)]), now]


def home(v: View) -> Made | None:
    """The house as high as its value, with what is owed, owned and gained in it, beside itself at each value it had;
    None when it is worth nothing on record."""
    g = ground_of(v, "loan" if v.s.ccy == RUPEE else "mortgage")
    if g.value <= 0:
        return None
    paid = paid_of(g)
    values = values_of(v)
    top = max(x.amount for x in values)
    owned, owed = g.shares
    due = text_attr(v.s.holding, "valuation_due")
    draw = HomeDraw(
        owned=owned,
        owed=owed,
        put_y=place(ratio(paid.put_in, top)) if paid is not None and paid.has_more else None,
        owners=owners_of(v),
        values=tuple(
            PicValue(
                day=x.day, label=long_day(x.day), fig=g.fig(x.amount), y=place(ratio(x.amount, top)), bought=x.bought
            )
            for x in values
        ),
        due=long_day(due) if due and ended(v) is None else None,
    )
    picture = Picture(
        today=v.r.today,
        rest=_home_rest(g, paid),
        quiet=_home_quiet(g, paid),
        says=(
            *own_says(g),
            *loan_says(g, "owed"),
            *each_says(v, being_built=False),
            *_paid_says(g, paid),
            PicSay(key="value", text=_home_valued(g, values[-1])),
            *(PicSay(key=f"value:{i}", text=_value_said(g, x, values[-1])) for i, x in enumerate(values)),
        ),
        facts=(
            *loan_fact(g, "loan"),
            *_paid_facts(g, paid, values),
            *owned_fact(g),
            *each_fact(v),
            *(_valued_facts(g, values[-1]) if g.loan is None and paid is None else ()),
        ),
        asks=_home_asks(v, paid),
        event="value",
        draw=draw,
    )
    return Made(picture, None if v.what_if is None else tried(g, v.what_if, gain=True))


def paid_of(g: Ground) -> Paid | None:
    """Its gain is the trail's, so the picture, the What if and its row on Assets say the same."""
    r, price = g.v.r, money_attr(g.v.s.holding, "bought_for")
    m = read_moved(r.holding, r.events, r.growth, r.today)
    if price is None or m is None:
        return None
    put = PAID_FOR_IT if m.put_in == price else PUT_IN
    gained = of_record(m.gain, m.put_in, m.left, g.v.s.ccy, put=put)
    return Paid(price, text_attr(g.v.s.holding, "bought_on") or None, m.put_in, gained)


def _home_rest(g: Ground, paid: Paid | None) -> tuple[Bit, ...]:
    value, over = g.fig(g.value), ended(g.v)
    if over is not None:
        return said(f"{over} Its last value on record is ", value, ".")
    if paid is not None and paid.change is not None:
        moved = _moved_said(paid.change)
        return moved if g.owed is None else (*_equity_said(g), *said(" "), *moved)
    if g.owed is not None:
        return said(g.fig(g.equity), " of its ", value, " is owned.") if g.equity >= 0 else _equity_said(g)
    if g.loan is not None and g.is_apart:
        return said("It is worth ", value, ", and ", fig(amount_of(g.loan), g.loan.record.ccy), " is owed on it.")
    return said("It is worth ", value, f", and all of it is {names_of(g.v)}\u2019s.")


def _owed_on_it(g: Ground, how: Literal["worth", "valued at"]) -> tuple[Bit, ...] | None:
    """What it is worth and what is owed on it, and not which is more: a member who may read the loan is not told."""
    if g.owed is None or ended(g.v) is not None:
        return None
    return said(f"It is {how} ", g.fig(g.value), ", and ", g.fig(g.owed), " is owed on it.")


def _home_quiet(g: Ground, paid: Paid | None) -> tuple[Bit, ...] | None:
    quiet = _owed_on_it(g, "worth")
    if quiet is None or paid is None or paid.change is None:
        return quiet
    return (*quiet, *said(" "), *_moved_said(paid.change))


def _moved_said(change: Change) -> tuple[Bit, ...]:
    return said(f"It has {'gained' if change.way == 'up' else 'lost'} ", change.fig, " on paper.")


def _equity_said(g: Ground) -> tuple[Bit, ...]:
    end = " is owned." if g.equity >= 0 else " more is owed on it than it is worth."
    return said(g.fig(g.equity.copy_abs()), end)


def _paid_says(g: Ground, paid: Paid | None) -> tuple[PicSay, ...]:
    if paid is None:
        return ()
    put, how = g.fig(paid.put_in), "put in" if paid.has_more else "paid"
    if paid.change is None:
        gained = said("It is valued at the ", put, f" {how}, so it has gained nothing and lost nothing.")
    else:
        end = "On paper: nothing is sold." if ended(g.v) is None else "That is by its last value on record."
        gained = said(paid.change.fig, f" {than(paid.change)} the ", put, f" {how}. {end}")
    return PicSay(key="bought", text=_bought_said(g, paid.price, paid.day)), PicSay(key="gain", text=gained)


def _bought_said(g: Ground, price: Decimal, day: str | None) -> tuple[Bit, ...]:
    return said("Bought for ", g.fig(price), f" on {long_day(day)}." if day else ". The day is not on record.")


def _home_valued(g: Ground, now: Dated) -> tuple[Bit, ...]:
    end = f" on {long_day(now.day)}.{due_said(g.v)}"
    if not is_dated(g.v):
        return said("It went on record at ", g.fig(now.amount), end)
    return said(f"{admin_name(g.v.s.a)} gave its value as ", g.fig(now.amount), end)


def _value_said(g: Ground, x: Dated, now: Dated) -> tuple[Bit, ...]:
    if x.bought:
        return _bought_said(g, x.amount, x.day)
    if x == now:
        return _home_valued(g, now)
    return said("It was valued at ", g.fig(x.amount), f" on {long_day(x.day)}.")


def _paid_facts(g: Ground, paid: Paid | None, values: Sequence[Dated]) -> tuple[PicFact, ...]:
    if paid is None:
        return ()
    stat = stat_of(g.v, "bought")
    at = next((f"value:{i}" for i, x in enumerate(values) if x.bought), None)
    bought = PicFact(
        id="bought",
        label="Price paid",
        fig=g.fig(paid.price),
        sub=said(long_day(paid.day) if paid.day else "the day is not on record"),
        lights=("bought",) if at is None else ("bought", at),
        edit=None if stat is None else stat.edit,
        source=None if stat is None else stat.source,
    )
    if paid.change is None:
        return (bought,)
    if paid.has_more:
        of = of_what_went_in(paid.change)
    else:
        of = f"{paid.change.pct} on the price paid" if paid.change.pct is not None else "on the price paid"
    gain = PicFact(id="gain", label="Gain on paper", change=paid.change, sub=said(of), lights=("gain",))
    return (gain if paid.change.way == "up" else gain.model_copy(update={"label": "Loss on paper"})), bought


def _valued_facts(g: Ground, now: Dated) -> tuple[PicFact, ...]:
    dated = is_dated(g.v)
    valued = PicFact(
        id="valued",
        label="Last valued" if dated else "On record since",
        text=long_day(now.day),
        sub=said(f"by {admin_name(g.v.s.a)}" if dated else "when it was valued is not on record"),
        lights=("value",),
    )
    beside = g.v.sheet.alt
    if beside is None:
        return (valued,)
    label = f"In {MONEY_WORDS[beside.currency][0]}"
    same = PicFact(id="beside", label=label, fig=beside, sub=said("the same value"), lights=("value",), drawn=True)
    return valued, same


def _home_asks(v: View, paid: Paid | None) -> tuple[GapAsk, ...]:
    """The price it was bought at, asked of an admin while it is not on record: its gain is measured from it."""
    if paid is not None or not v.s.admin or ended(v) is not None:
        return ()
    name = shown_name(v.s.holding.record.record_id, name_of(v.s.holding))
    return (
        GapAsk(
            title="Say what was paid for it, and when",
            note="Then it shows its gain or its loss.",
            ask=f"Add what was paid for {name}, and when",
        ),
    )
