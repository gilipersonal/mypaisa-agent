"""Shares or units at a price, and a fund bought every month (MA-489; domain/pictures.py).

A holding is a block as wide as the number held and as tall as the price, so its area is what it is worth; what went in,
over the same number, is a line across it. That line is the price paid only while nothing was sold or taken out: once
some was, what went in is no longer over the shares still held, and no line is drawn.

A fund's months are each payment grown at the one yearly rate its payments solve to, as today's chart draws them. Only
the last is a value on record, so every other is said to be about, and a note says how the line is made. With no such
rate there is no line, and the fund is drawn as a holding.

The number held is never in a sentence: a price is public, so it goes with the amounts as a fact that `counts`."""

from collections.abc import Callable, Mapping
from decimal import Decimal
from typing import Final

from mypaisa_agent.domain.asset_sheet import EventsSection
from mypaisa_agent.domain.assets import Bit, GapAsk, WhatIf, WhatIfStop
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.pictures import (
    HoldingDraw,
    PicFact,
    PicMonth,
    PicNote,
    PicSay,
    Picture,
    PlanDraw,
)
from mypaisa_agent.wealth.accounts import day_text
from mypaisa_agent.wealth.asset_sheet import UNIT_KINDS, exact, grown, iso, month_year, monthly
from mypaisa_agent.wealth.changes import of_record, of_what_went_in
from mypaisa_agent.wealth.curve import arrow, place, whole
from mypaisa_agent.wealth.pictures.common import Made, View
from mypaisa_agent.wealth.pictures.deposits import said, stat_of, whose_fact, whose_said
from mypaisa_agent.wealth.pictures.homes import ended, ended_first
from mypaisa_agent.wealth.rounding import WIDE, ZERO, clamp_share, js_round, sum_of
from mypaisa_agent.wealth.rows import number_attr
from mypaisa_agent.wealth.trail import Moved, read_moved
from mypaisa_agent.wealth.trail_sheet import asks_of, price_of
from mypaisa_agent.wealth.words import grouped_units

ROOM: Final = Decimal("1.15")  # the plot's top over the higher of the two prices, for the words over the block
NEXT: Final = "next"  # the sheet's event for a payment that is due
# The figure of the picture each answer of the What if stands in for, by the label the trail gives it.
ANSWERS: Final[Mapping[str, str]] = {"Worth": "value", "Gain": "gain", "Loss": "gain"}

LINE_NOTE: Final = PicNote(
    label="How each month is worked out",
    title="Only the last value is on record",
    text=said(
        "Each payment is grown at the one yearly rate that brings them all to today\u2019s value. "
        "The months between are worked out, not read from a statement."
    ),
)


# ---------- what the two share ----------


def moved_of(v: View) -> Moved | None:
    """What went in and what came of it, on a closed record too, which has no trail."""
    return read_moved(v.r.holding, v.r.events, v.r.growth, v.r.today)


def _noun(v: View) -> str:
    return "units" if v.s.holding.record.kind in UNIT_KINDS else "shares"


def _are(v: View) -> str:
    return "are" if ended(v) is None else "were"


def _price_word(v: View) -> str:
    return "NAV" if _noun(v) == "units" else "Price"


def went_in(v: View, m: Moved) -> tuple[Fig, tuple[Bit, ...]]:
    """What was put in, and what the page says of when: the fund's own figure, or its trail's first step."""
    if (paid := stat_of(v, "paid")) is not None and paid.fig is not None:
        return paid.fig, said(paid.note)
    steps = () if v.sheet.trail is None else v.sheet.trail.steps or ()
    return whole(m.put_in, v.s.ccy), next((s.note for s in steps if s.way == "in"), ())


def _put_facts(v: View, m: Moved | None) -> tuple[PicFact, ...]:
    """What went in and what came of it; neither when it is not on record, and no gain when nothing moved."""
    if m is None:
        return ()
    fig, when = went_in(v, m)
    source = v.s.sources.of_field("invested")
    put = PicFact(id="put", label="Put in", fig=fig, sub=when, lights=("put",), source=source)
    moved = of_record(m.gain, m.put_in, m.left, v.s.ccy)
    if moved is None:
        return (put,)
    label = "Gain" if moved.way == "up" else "Loss"
    return put, PicFact(id="gain", label=label, change=moved, sub=said(of_what_went_in(moved)), lights=("gain",))


def _held_facts(v: View, *, on_block: bool) -> tuple[PicFact, ...]:
    """The number held, with its pencil, and the price; a block says both itself, and keeps the number here only for
    its pencil. A price that is not on record is not shown as nothing."""
    out: list[PicFact] = []
    units, stat = number_attr(v.s.holding, "units_held"), stat_of(v, "units")
    edit = None if stat is None else stat.edit
    if units is not None:
        out.append(
            PicFact(
                id="units",
                label=_noun(v).capitalize(),
                text=grouped_units(units),
                sub=() if stat is None else said(stat.note),
                lights=("value",),
                counts=True,
                drawn=on_block and edit is None,
                edit=edit,
                source=None if stat is None else stat.source,
            )
        )
    if (priced := price_of(v.s.holding)) is not None:
        out.append(
            PicFact(
                id="price",
                label=_price_word(v),
                fig=exact(priced[1], v.s.ccy),
                sub=said(_close(v)),
                lights=("price", "value") if on_block else ("value",),
                drawn=on_block,
            )
        )
    return tuple(out)


def _close(v: View) -> str:
    """The day the price is of: "the Tue 1 Dec close", or the day a fund was last valued."""
    stat = stat_of(v, "price")
    return f"on {day_text(v.s.holding.state.as_of)}" if stat is None else stat.note


def _where(v: View) -> str | None:
    stat = stat_of(v, "units")
    return None if stat is None else stat.note


def _whose_fact(v: View) -> PicFact:
    where = _where(v)
    return whose_fact(v, () if where is None else said(where))


def _whose_say(v: View) -> PicSay:
    where = _where(v)
    return PicSay(key="whose", text=whose_said(v, "" if where is None else f", {where}"))


def _gain_said(v: View, m: Moved | None) -> tuple[Bit, ...]:
    if m is None:
        return said("What went in is not on record, so nothing says whether it rose or fell.")
    moved = of_record(m.gain, m.put_in, m.left, v.s.ccy)
    if moved is None:
        return said("It is worth what went in.")
    pieces: list[str | Fig] = [whole(m.gain.copy_abs(), v.s.ccy, arrow(m.gain))]
    pieces.append("" if moved.pct is None else f", {moved.pct} of what went in")
    if m.left > 0:
        pieces += [", counting the ", whole(m.left, v.s.ccy), " withdrawn"]
    return said(*(x for x in pieces if x != ""), ".")


def value_said(v: View) -> tuple[Bit, ...]:
    value, priced = whole(v.s.value, v.s.ccy), price_of(v.s.holding)
    if priced is None:
        return said("No price is on record. It is valued at ", value, ".")
    return said("All of them at ", exact(priced[1], v.s.ccy), " come to ", value, ".")


def _asks(v: View, m: Moved | None) -> tuple[GapAsk, ...]:
    """What an admin can send, while what went in is not on record."""
    return asks_of(v.r) if m is None and v.r.admin else ()


def _tried(w: WhatIf, heights: Callable[[WhatIfStop], tuple[Decimal, ...]]) -> WhatIf:
    """The trail's What if with the lengths the drawing has at each stop, and the figure each answer stands in for."""
    return w.model_copy(
        update={
            "stops": tuple(
                s.model_copy(
                    update={
                        "heights": heights(s),
                        "outs": tuple(o.model_copy(update={"key": ANSWERS.get(o.label)}) for o in s.outs),
                    }
                )
                for s in w.stops
            )
        }
    )


def _amount(fig: Fig | None) -> Decimal:
    return ZERO if fig is None else fig.amount


# ---------- shares or units at a price ----------


def holding(v: View) -> Made | None:
    """The block; None for a record that does not say how many it holds. With no price on record the height is what its
    value comes to a share, which is nothing for one valued at nothing."""
    units = number_attr(v.s.holding, "units_held")
    if units is None or units <= 0:
        return None
    ccy, noun, m, priced = v.s.ccy, _noun(v), moved_of(v), price_of(v.s.holding)
    price = WIDE.divide(v.s.value, units) if priced is None else priced[1]
    paid = None if m is None or m.put_in <= 0 or m.left > 0 else WIDE.divide(m.put_in, units)
    w = v.what_if
    tries = [] if w is None else [_amount(s.say.fig) for s in w.stops]
    top = max(WIDE.multiply(max(price, paid or ZERO), ROOM), *tries, ZERO)

    def heights(at: Decimal) -> tuple[Decimal, ...]:
        both = (at,) if paid is None else (at, paid)
        return tuple(place(clamp_share(n, top)) for n in both)

    own = heights(price)
    draw = HoldingDraw(
        held=grouped_units(units),
        noun=noun,
        price=exact(price, ccy),
        price_y=own[0],
        put=None if paid is None else exact(paid, ccy),
        put_y=None if paid is None else own[1],
        up=None if paid is None or paid == price else price > paid,
    )
    picture = Picture(
        today=v.s.today,
        rest=ended_first(v, said(f"{noun.capitalize()} wide, price tall: the area is what they {_are(v)} worth.")),
        says=(
            PicSay(key="put", text=_put_said(v, m, paid)),
            PicSay(key="gain", text=(*_gain_said(v, m), *_over_said(v, price, paid))),
            PicSay(key="value", text=value_said(v)),
            PicSay(key="price", text=_price_said(v)),
            _whose_say(v),
        ),
        facts=(*_put_facts(v, m), *_held_facts(v, on_block=True), _whose_fact(v)),
        asks=_asks(v, m),
        event="value",
        draw=draw,
    )
    return Made(picture, None if w is None else _tried(w, lambda s: heights(_amount(s.say.fig))))


def _put_said(v: View, m: Moved | None, paid: Decimal | None) -> tuple[Bit, ...]:
    if m is None:
        return said(whole(v.s.value, v.s.ccy), " is what it is worth. What went in is not on record.")
    fig, when = went_in(v, m)
    told = said(fig, " went in")
    if when:
        told = (*told, *said(", "), *when)
    if paid is None:
        return (*told, *said("."))
    return (*told, *said(": ", exact(paid, v.s.ccy), f" a {_noun(v)[:-1]} on average."))


def _over_said(v: View, price: Decimal, paid: Decimal | None) -> tuple[Bit, ...]:
    """How far a share stands from what was paid for it, once that shows in its pence; nothing without a price."""
    if paid is None or price_of(v.s.holding) is None:
        return ()
    ccy = v.s.ccy
    apart = WIDE.subtract(exact(price, ccy).amount, exact(paid, ccy).amount)
    if apart.is_zero():
        return ()
    way = "over" if apart > 0 else "under"
    return said(f" Each {_noun(v)[:-1]} is ", exact(apart.copy_abs(), ccy), f" {way} what was paid.")


def _price_said(v: View) -> tuple[Bit, ...]:
    priced = price_of(v.s.holding)
    if priced is None:
        return said("No price is on record.")
    close = _close(v)
    at = f"at {close}" if close.startswith("the ") else close
    return said(exact(priced[1], v.s.ccy), f" a {_noun(v)[:-1]}, {at}.")


# ---------- a fund bought every month ----------


def _months(v: View) -> list[tuple[str, Decimal, Decimal]]:
    """Each month's day, what had gone in by then less what came out, and what that was worth, whole: the payments at
    their yearly rate, and on the last day the value on record. None without a payment or a rate."""
    g = v.s.growth
    if g.method != "xirr" or g.solve is None or g.solve.rate is None:
        return []
    rate = g.solve.rate
    flows = [(iso(f.day), -f.amount) for f in g.flows if f.what != "value"]
    first = min((iso(f.day) for f in g.flows if f.what == "in"), default=None)
    valued = iso(v.s.holding.state.as_of)
    if first is None or first > valued:
        return []
    out: list[tuple[str, Decimal, Decimal]] = []
    for day in monthly(first, valued):
        by = [(d, n) for d, n in flows if d <= day]
        worth = v.s.value if day == valued else sum_of([grown(n, rate, d, day) for d, n in by])
        out.append((day, js_round(sum_of([n for _, n in by])), js_round(worth)))
    return out


def plan(v: View) -> Made | None:
    """The stairs and the line over them; None for a fund whose payments are not on record, or solve to no rate."""
    months = _months(v)
    if not months:
        return None
    ccy, m, w = v.s.ccy, moved_of(v), v.what_if

    def tried(s: WhatIfStop) -> Decimal:
        return next((_amount(o.fig) for o in s.outs if ANSWERS.get(o.label) == "value"), ZERO)

    last_in, own = months[-1][1], months[-1][2]
    tops = [n for _, paid, worth in months for n in (paid, worth)]
    top = max(WIDE.multiply(own, ROOM), *tops, *([] if w is None else [tried(s) for s in w.stops]))

    def y(n: Decimal) -> Decimal:
        return place(clamp_share(n, top))

    draw = PlanDraw(
        months=tuple(
            PicMonth(
                day=day,
                label=month_year(day),
                paid_in=whole(paid, ccy),
                worth=whole(worth, ccy),
                in_y=y(paid),
                y=y(worth),
            )
            for day, paid, worth in months
        ),
        count=sum(1 for f in v.s.growth.flows if f.what == "in"),
    )
    picture = Picture(
        today=v.s.today,
        rest=ended_first(v, said(f"Each step is a payment. The line is what they {_are(v)} worth.")),
        says=(
            PicSay(key="put", text=_paid_said(v, m)),
            PicSay(key="gain", text=_gain_said(v, m)),
            PicSay(key="value", text=value_said(v)),
            _whose_say(v),
            *(
                PicSay(key=f"month:{i}", text=_month_said(x, is_last=i == len(draw.months) - 1))
                for i, x in enumerate(draw.months)
            ),
        ),
        facts=(*_put_facts(v, m), *_held_facts(v, on_block=False), _whose_fact(v)),
        asks=_asks(v, m),
        notes=(LINE_NOTE,) if len(months) > 1 else (),
        event="put" if _is_due(v) else "value",
        draw=draw,
    )
    return Made(picture, None if w is None else _tried(w, lambda s: (y(tried(s)), y(last_in))))


def _paid_said(v: View, m: Moved | None) -> tuple[Bit, ...]:
    if m is None:
        return said("What went in is not on record.")
    fig, when = went_in(v, m)
    return (*said(fig, " went in: "), *when, *said("."))


def _month_said(x: PicMonth, *, is_last: bool) -> tuple[Bit, ...]:
    gain = WIDE.subtract(x.worth.amount, x.paid_in.amount)
    told = said(f"{x.label}: ", x.paid_in, " in, worth " if is_last else " in, worth about ", x.worth, ". ")
    if gain.is_zero():
        return (*told, *said("No gain yet."))
    return (*told, *said(whole(gain.copy_abs(), x.worth.currency, arrow(gain)), "."))


def _is_due(v: View) -> bool:
    """Whether the newest event is the next payment, which a fund that is over has none of."""
    return ended(v) is None and any(
        x.rows and x.rows[0].id == NEXT for x in v.sheet.sections if isinstance(x, EventsSection)
    )
