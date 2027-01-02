"""A record with one figure: cash, a savings account, and anything with nothing more to draw (MA-489).

It is drawn as its part of what it belongs to: the cash that can be used now, or everything of its kind. That whole is
the group's own total on Assets, in the record's currency when every record of it is held in that one, else in the
page's. A record that is no longer counted, one that matured or was closed, is set beside what is still open and the
words say so.

Every kind can land here, so each figure its sheet holds comes with it, with its pencil and its file."""

from collections.abc import Mapping, Sequence
from decimal import Decimal
from typing import Final, NamedTuple

from mypaisa_agent.domain.asset_sheet import CalloutSection, EventsSection, PayoutSection, PayoutsSection, StatsSection
from mypaisa_agent.domain.assets import Bit, Stat
from mypaisa_agent.domain.home import HouseholdFigures
from mypaisa_agent.domain.kinds import Liquidity
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.pictures import PicFact, PicNote, PicSay, Picture, SliceDraw
from mypaisa_agent.wealth.asset_sheet import equal_share, whose_of
from mypaisa_agent.wealth.assets import KINDS, kind_of, share_word
from mypaisa_agent.wealth.fx import CURRENCY_SYMBOL, in_head
from mypaisa_agent.wealth.home import money as fig
from mypaisa_agent.wealth.parts import beside_fig
from mypaisa_agent.wealth.pictures.common import Made, View
from mypaisa_agent.wealth.pictures.deposits import each_held, long_day, said, stat_of, whose_text
from mypaisa_agent.wealth.pictures.homes import ended, owner_keys, owners_of, part_text, parts_said, place
from mypaisa_agent.wealth.rounding import WIDE, clamp_share, js_round, sum_of
from mypaisa_agent.wealth.rows import text_attr
from mypaisa_agent.wealth.tags import ended_early, ended_of
from mypaisa_agent.wealth.totals import amount_of, assets_of, gbp_of, share_out, total_in
from mypaisa_agent.wealth.words import capital, day_of, how_soon, number_word

CASH: Final = "cash"
CASH_NOW: Final = "the cash the household can use now"
PLACES_HELD: Final[Mapping[str, str]] = {"GB": "the UK", "IN": "India"}
# What of the sheet the picture says in its own words, so it is not carried over.
SAID_HERE: Final = frozenset({"access", "whose", "value"})


class Whole(NamedTuple):
    """What the record is a part of, as it is drawn, with its words: `share` is the part it is, and `counted` whether
    the household's totals still hold it."""

    draw: SliceDraw
    label: str
    noun: str
    share: str
    counted: bool

    @property
    def is_cash_now(self) -> bool:
        return self.draw.of == CASH_NOW


def one_slice(v: View) -> Made | None:
    whole, carried = whole_of(v), carried_of(v)
    asks = v.sheet.trail.gap.asks if v.sheet.trail is not None and v.sheet.trail.gap is not None else ()
    pieces = tuple(capital(a.title.removeprefix("Say ").removeprefix("Send ")) for a in asks)
    draw = whole.draw.model_copy(update={"pieces": pieces})
    note = (text_attr(v.s.holding, "value_note") or "").removesuffix(".")
    is_cash = kind_of(v.s.holding) == CASH
    share, whose, age = _share_fact(whole), _whose_fact(v, drawn=not pieces), _age_fact(v, is_cash=is_cash)
    lead = (*_access_facts(v, whole), whose, share) if is_cash else (share, whose)
    picture = Picture(
        today=v.r.today,
        rest=_rest(v, whole, len(asks)),
        quiet=_quiet(v, whole, len(asks)),
        says=(
            *_share_says(v, whole),
            *_whose_says(v),
            PicSay(key="age", text=_age_said(v, is_cash=is_cash)),
            *_access_says(v, whole),
            *_from_says(v, note, alone=all(stat.fig is None for stat in carried)),
            *(PicSay(key=f"ask:{i}", text=said(f"{a.title}. {a.note}")) for i, a in enumerate(asks)),
        ),
        facts=(*lead, *_from_facts(note), age, *(_carried_fact(v, stat) for stat in carried)),
        asks=asks,
        notes=_notes(v),
        event="age" if any(isinstance(x, EventsSection) and x.rows for x in v.sheet.sections) else None,
        draw=draw,
    )
    return Made(picture)


# ---------- its part of the whole ----------


def whole_of(v: View) -> Whole:
    s, kind, own = v.s, kind_of(v.s.holding), v.s.holding
    held = [x for x in assets_of(s.h) if kind_of(x) == kind]
    counted = any(x.record.record_id == own.record.record_id for x in held)
    every = held if counted else [*held, own]
    ccy = s.ccy if all(x.record.ccy == s.ccy for x in every) else s.head
    this = js_round(in_head(s.value, s.ccy, ccy, s.h.rates))
    total = totals_of(s.h, ccy)[kind]
    if not counted:
        total = WIDE.add(total, this)
    usable = kind == CASH and all(x.record.liquidity is Liquidity.LIQUID for x in every)
    of = CASH_NOW if usable else f"everything in {next(k.label for k in KINDS if k.id == kind)}"
    share = place(clamp_share(gbp_of(own, s.h.rates), sum_of([gbp_of(x, s.h.rates) for x in every])))
    others = fig(WIDE.subtract(total, this), ccy) if len(every) > 1 else None
    taken = own.state.as_of.isoformat()
    return Whole(
        label="Of the cash to use now" if usable else f"Of {of}",
        noun="account" if kind == CASH else "record",
        share=part_text(share),
        draw=SliceDraw(
            share=share,
            of=of,
            total=fig(total, ccy),
            count=len(every),
            others=others,
            owners=owners_of(v),
            taken=taken,
            taken_label=long_day(taken),
        ),
        counted=counted,
    )


def totals_of(h: HouseholdFigures, ccy: Currency) -> dict[str, Decimal]:
    """Each kind's total as its group on Assets shows it to the household, rounded together so they add up to the
    head. Only what each record is worth is read: no growth is worked out for it."""
    every = assets_of(h)
    shown: dict[str, list[Decimal]] = {k.id: [] for k in KINDS}
    for x in every:
        shown[kind_of(x)].append(in_head(amount_of(x), x.record.ccy, ccy, h.rates))
    sums = [sum_of(xs) for xs in shown.values()]
    head = total_in(sum_of(sums), sum_of([gbp_of(x, h.rates) for x in every]), ccy, h.rates)
    return dict(zip(shown, share_out(sums, head, ccy), strict=True))


def _missing(asked: int) -> str:
    return f" {capital(number_word(asked))} {'piece is' if asked == 1 else 'pieces are'} missing." if asked else ""


def _quiet(v: View, w: Whole, asked: int) -> tuple[Bit, ...] | None:
    """What it is a part of, and not how large a part."""
    if w.draw.count == 1:
        return None
    if (over := ended(v)) is not None or not w.counted:
        return said(f"{f'{over} ' if over is not None else ''}It is not counted in {w.draw.of}.{_missing(asked)}")
    return said(f"{_this(v, w)} is part of {w.draw.of}.{_missing(asked)}")


def _this(v: View, w: Whole) -> str:
    return f"This {'pot' if v.s.holding.record.kind == CASH else w.noun}" if w.is_cash_now else "This"


def _rest(v: View, w: Whole, asked: int) -> tuple[Bit, ...]:
    over = ended(v)
    missing = _missing(asked)
    if over is not None or not w.counted:
        lead = f"{over} " if over is not None else ""
        if w.draw.count == 1:
            return said(f"{lead}Its last value on record is ", fig(v.s.value, v.s.ccy), f".{missing}")
        return said(f"{lead}With what is still open, it would be {w.share} of {w.draw.of}.{missing}")
    this = _this(v, w)
    if w.draw.count == 1:
        return said(f"{this} is {'all ' if w.is_cash_now else ''}{w.draw.of}.{missing}")
    return said(f"{this} is {w.share} of {w.draw.of}.{missing}")


def _share_says(v: View, w: Whole) -> tuple[PicSay, ...]:
    value = fig(v.s.value, v.s.ccy)
    if w.draw.others is None:
        return (PicSay(key="share", text=said(value, f" is all there is of {w.draw.of}."), apart=True),)
    if not w.counted:
        text = said(
            "With ", value, f" still counted, {w.draw.of} would come to ", w.draw.total, f": this is {w.share} of it."
        )
    elif w.is_cash_now:
        text = said(value, " of the household\u2019s ", w.draw.total, f" is here: {w.share}.")
    else:
        text = said(value, f" is {w.share} of {w.draw.of}, ", w.draw.total, ".")
    more = w.draw.count - 1
    many = f"{more} accounts" if w.noun == "account" else str(more)
    return PicSay(key="share", text=text, apart=True), PicSay(
        key="rest", text=said(w.draw.others, f" is in the other {'one' if more == 1 else many}.")
    )


def _share_fact(w: Whole) -> PicFact:
    count = f" in {w.draw.count} {w.noun}{'' if w.draw.count == 1 else 's'}{'' if w.counted else ', with this one'}"
    lights = ("share",) if w.draw.others is None else ("share", "rest")
    return PicFact(
        id="share", label=w.label, text=w.share, sub=said(w.draw.total, count), lights=lights, drawn=True, apart=True
    )


# ---------- whose it is, and how soon it can be used ----------


def _whose_fact(v: View, *, drawn: bool) -> PicFact:
    owners, country = v.s.holding.record.owners, v.s.holding.record.country
    if len(owners) == 1:
        sub, lights = said(f"held in {PLACES_HELD.get(country, country)}"), ("whose", "each", *owner_keys(v))
    else:
        each = each_held(v, v.s.value)[0][2]
        sub = said("shared, ", each, " each") if equal_share(owners) is not None else said("shared")
        lights = ("each", *owner_keys(v), "whose")
    text = whose_of(v.s).text if len(owners) == 1 else whose_text(v)
    return PicFact(id="whose", label="Whose", text=text, sub=sub, lights=lights, drawn=drawn and len(owners) > 1)


def _whose_says(v: View) -> tuple[PicSay, ...]:
    owners = v.s.holding.record.owners
    if len(owners) == 1:
        text = said(f"It is {whose_text(v)}.")
    elif equal_share(owners) is not None:
        text = said(f"{capital(share_word(owners[0].share_pct))} each: ", *parts_said(v), ".")
    else:
        text = said(*parts_said(v), ".")
    return tuple(PicSay(key=key, text=text) for key in ("whose", "each", *owner_keys(v)))


def _is_ready(v: View, w: Whole) -> bool:
    return w.counted and w.is_cash_now and stat_of(v, "access") is not None


def _access_facts(v: View, w: Whole) -> tuple[PicFact, ...]:
    stat = stat_of(v, "access")
    if stat is None or not _is_ready(v, w):
        return ()
    return (PicFact(id="access", label=stat.label, text=stat.text, sub=said(stat.note), lights=("access",)),)


def _access_says(v: View, w: Whole) -> tuple[PicSay, ...]:
    if not _is_ready(v, w):
        return ()
    if w.draw.count == 1:
        return (PicSay(key="access", text=said("It can be taken out today.")),)
    return (PicSay(key="access", text=said("It can be taken out today, like the rest of the ", w.draw.total, ".")),)


# ---------- its figure: the day it is of, and where it is from ----------


def ago(day: str, today: str) -> str:
    """How long ago a day was, "8 months ago", rounded: the day itself stands beside it."""
    days = (day_of(today) - day_of(day)).days
    if days < 2:  # noqa: PLR2004 - two days ago is the first that is counted
        return "yesterday" if days == 1 else "today"
    return f"{how_soon(days).removeprefix('in ')} ago"


def _age_said(v: View, *, is_cash: bool) -> tuple[Bit, ...]:
    day = v.s.holding.state.as_of.isoformat()
    what = " is the balance of " if is_cash else " is its value on "
    return said(fig(v.s.value, v.s.ccy), f"{what}{long_day(day)}, {ago(day, v.r.today)}.")


def _age_fact(v: View, *, is_cash: bool) -> PicFact:
    day = v.s.holding.state.as_of.isoformat()
    return PicFact(
        id="taken",
        label="Balance as of" if is_cash else "Value as of",
        text=long_day(day),
        sub=said(ago(day, v.r.today)),
        lights=("age",),
        edit=v.sheet.value_edit if is_cash else None,
    )


def _from_says(v: View, note: str, *, alone: bool) -> tuple[PicSay, ...]:
    if not note:
        return ()
    comes = " comes from " if note.startswith("the ") else ", "
    end = " It is the only figure here." if alone else ""
    return (PicSay(key="from", text=said(fig(v.s.value, v.s.ccy), f"{comes}{note}.{end}")),)


def _from_facts(note: str) -> tuple[PicFact, ...]:
    if not note:
        return ()
    label = "Figure from" if note.startswith("the ") else "About the figure"
    return (PicFact(id="from", label=label, text=capital(note), lights=("from",)),)


# ---------- what else its sheet holds ----------


def carried_of(v: View) -> Sequence[Stat]:
    """What is not said already; a record that is over has no next payout, and no interest by a day to come."""
    gone = SAID_HERE if ended(v) is None else SAID_HERE | {"next", "interest"}
    return [
        stat
        for x in v.sheet.sections
        if isinstance(x, StatsSection | PayoutSection | PayoutsSection)
        for stat in x.stats
        if stat.id not in gone
    ]


def _carried_fact(v: View, stat: Stat) -> PicFact:
    label, sub = _words_of(v, stat)
    return PicFact(
        id=stat.id,
        label=label,
        fig=stat.fig,
        text=None if stat.fig is not None else stat.text,
        sub=sub,
        counts=stat.id == "units",
        rate=stat.id == "rate",
        edit=stat.edit,
        source=stat.source,
    )


def _words_of(v: View, stat: Stat) -> tuple[str, tuple[Bit, ...]]:
    """A figure's name and its note. Of a record that was closed or sold, what was still to come is said as what it was
    to be: nothing is due, nothing is covered, and one that was over before its day never matured."""
    over = ended_of(v.s.holding)
    if over is None:
        return stat.label, _note_of(v, stat)
    match stat.id:
        case "at":
            return "It was to pay", said("at maturity")
        case "matures" if ended_early(v.s.holding, v.r.events):
            return "It was to mature", said(f"it was {over} first")
        case "assured":
            return stat.label, said("the life cover it had")
        case "premium" | "term":  # when the next is due, and the day it ends
            return stat.label, ()
        case _:
            return stat.label, _note_of(v, stat)


def _note_of(v: View, stat: Stat) -> tuple[Bit, ...]:
    """A figure's note; the one that names an amount has it as a figure, and any other that does is left out."""
    if stat.id == "at" and stat.fig is not None:
        beside = beside_fig(stat.fig.amount, stat.fig.currency, v.s.head, v.s.h.rates)
        if beside is not None:
            return said(beside, " at today\u2019s rate")
    has_amount = any(sign in stat.note for sign in CURRENCY_SYMBOL.values())
    return said(stat.note) if stat.note and not has_amount else ()


def _notes(v: View) -> tuple[PicNote, ...]:
    return tuple(
        PicNote(label="When it matures" if x.tone == "ask" else x.title, title=x.title, text=said(x.text))
        for x in v.sheet.sections
        if isinstance(x, CalloutSection)
    )
