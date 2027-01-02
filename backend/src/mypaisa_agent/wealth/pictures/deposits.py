"""A deposit that compounds, as stairs, and an MIS, as a calendar (MA-489; domain/pictures.py).

Both are of a deposit that is running: one whose day has passed, or that has ended, is `pictures/terms.py`'s, which
also takes a deposit that does not say enough to be drawn here. The quarters are `wealth/deposits.py`'s and the rates
tried are the trail's, so the picture, the figures and the What if never disagree.

**Only a deposit that compounds each quarter is stairs:** its record says so and holds no other amount at maturity
(`terms_of`), or it does not say how it compounds and its own terms prove it: compounded each quarter from the day it
opened, they come to the maturity value it holds, to the penny (`comes_to`). Any other is not guessed at: it is a term,
with the amount on its record.

What the two families share, the sentences' pieces, whose a record is and the pencils its sheet has, is here too."""

from decimal import Decimal
from typing import Final, NamedTuple

from mypaisa_agent.domain.asset_sheet import (
    CalloutSection,
    PayoutSection,
    PayoutsSection,
    StatsSection,
)
from mypaisa_agent.domain.assets import Bit, Stat, TriedStep, WhatIf, WhatIfStop
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.pictures import (
    PayoutsDraw,
    PicDay,
    PicFact,
    PicNote,
    PicSay,
    PicStep,
    PicSum,
    Picture,
    StepsDraw,
)
from mypaisa_agent.domain.records import RecordStatus
from mypaisa_agent.wealth.asset_sheet import count_word, equal_share, term_count, term_words
from mypaisa_agent.wealth.assets import share_word, whose_split
from mypaisa_agent.wealth.deposits import Quarter, months_from, payout_days, quarters
from mypaisa_agent.wealth.home import money as fig
from mypaisa_agent.wealth.parts import beside_fig, paise_fig
from mypaisa_agent.wealth.pictures.common import Made, View
from mypaisa_agent.wealth.rounding import WIDE, js_round, largest_remainder, ratio
from mypaisa_agent.wealth.rows import money_attr, name_of_member, number_attr, text_attr
from mypaisa_agent.wealth.trail import HUNDRED, MONTHS_A_YEAR, payouts_of
from mypaisa_agent.wealth.trail_sheet import QUARTERLY, added_shown, comes_to, rates_tried, terms_of, terms_on_record
from mypaisa_agent.wealth.words import (
    capital,
    day_label,
    day_of,
    day_parts,
    grouped_units,
    list_words,
    ordinal,
    plural,
    rate_pct_text,
    short_day,
)

A_FLIGHT: Final = 4  # quarters in a year, one flight of the stairs
A_ROW: Final = 12  # payouts in a year, one row of the calendar
DAYS_NAMED: Final = 4  # so many days are named in a sentence; more are counted
MATURES: Final = "When it matures"
UNDECIDED: Final = "Nothing is decided yet"
SAID: Final = ": nothing is decided yet"  # the callout's own words for the note's title
NOT_ON_RECORD: Final = "Not on record"
# The keys a What if's answers stand in for, by the label the trail gives them.
ANSWERS: Final = {"At maturity": "land", "Interest in all": "interest"}


# ---------- what the two families share ----------


def said(*pieces: str | Fig) -> tuple[Bit, ...]:
    """A sentence from its words and its amounts."""
    return tuple(Bit(text=x) if isinstance(x, str) else Bit(fig=x) for x in pieces)


def long_day(day: str) -> str:
    return day_label(day, with_year=True)


def plain_day(day: str) -> str:
    """A day with its year and no weekday: "5 Feb 2027"."""
    return f"{short_day(day)} {day_parts(day).year}"


def days_from(a: str, b: str) -> int:
    return (day_of(b) - day_of(a)).days


def stat_of(v: View, stat_id: str) -> Stat | None:
    """A figure of today's sheet by its id, from its figures, its payout or its payouts."""
    return next(
        (
            x
            for section in v.sheet.sections
            if isinstance(section, StatsSection | PayoutSection | PayoutsSection)
            for x in section.stats
            if x.id == stat_id
        ),
        None,
    )


def is_running(v: View, opened: str, matures: str) -> bool:
    """Whether the deposit is open, has started and has not passed its day: today may be either of the two."""
    return v.s.holding.record.status is RecordStatus.OPEN and opened <= v.r.today <= matures and opened < matures


def whose_text(v: View) -> str:
    """ "Akash\u2019s, all of it", or how a joint record is held."""
    owners = v.s.holding.record.owners
    split = whose_split(v.s.a, owners)
    return f"{split}, all of it" if len(owners) == 1 else split


def each_held(v: View, n: Decimal) -> list[tuple[str, str, Fig]]:
    """Each owner in the record's order: their name, their share in words and their part of `n` as it is shown, which
    they add up to. Held equally, each part is the same: with its pence when `n` is odd between two, and whole when no
    pence make them add up, as in thirds."""
    owners, ccy, whole = v.s.holding.record.owners, v.s.ccy, js_round(n)
    if equal_share(owners) is not None:
        count = Decimal(len(owners))
        part = paise_fig(WIDE.divide(whole, count), ccy)
        if WIDE.multiply(part.amount, count) != whole:
            part = fig(part.amount, ccy)
        parts = [part] * len(owners)
    else:
        wide = [WIDE.divide(WIDE.multiply(n, o.share_pct), HUNDRED) for o in owners]
        parts = [fig(x, ccy) for x in largest_remainder(wide, whole)]
    return [
        (name_of_member(v.s.h, o.member), share_word(o.share_pct), part) for o, part in zip(owners, parts, strict=True)
    ]


def whose_said(v: View, tail: str = "") -> tuple[Bit, ...]:
    """Whose the record is, in a sentence, with each owner's part of its value today when it is shared."""
    owners = v.s.holding.record.owners
    if len(owners) == 1:
        return said(f"All of it is {whose_split(v.s.a, owners)}{tail}.")
    held = each_held(v, v.s.value)
    if equal_share(owners) is not None:
        names = list_words([name for name, _, _ in held])
        return said(f"{names} each hold {held[0][1]}: ", held[0][2], f" of its value today{tail}.")
    pieces: list[str | Fig] = []
    for i, (name, share, part) in enumerate(held):
        joint = "" if i == 0 else (" and " if i == len(held) - 1 else ", ")
        pieces.extend((f"{joint}{name} holds {share}, ", part))
    return said(*pieces, f", of its value today{tail}.")


def whose_fact(v: View, alone: tuple[Bit, ...], shared: tuple[Bit, ...] | None = None) -> PicFact:
    """Whose it is: `alone` under one owner's, and what each holds under a record held equally."""
    owners = v.s.holding.record.owners
    if len(owners) == 1:
        sub = alone
    elif equal_share(owners) is not None:
        sub = shared if shared is not None else said(each_held(v, v.s.value)[0][2], " each of its value")
    else:
        sub = ()
    return PicFact(id="whose", label="Whose", text=whose_text(v), sub=sub, lights=("whose",))


def principal_fact(v: View, *lights: str) -> PicFact:
    """What was put in, with its pencil; a phone leaves it out only when there is nothing to correct there."""
    stat, principal = stat_of(v, "principal"), money_attr(v.s.holding, "principal")
    edit = None if stat is None else stat.edit
    return PicFact(
        id="principal",
        label="Put in",
        fig=None if principal is None else fig(principal, v.s.ccy),
        text=NOT_ON_RECORD if principal is None else None,
        sub=said("the principal"),
        lights=lights,
        drawn=edit is None,
        edit=edit,
        source=v.s.sources.of_field("principal"),
    )


def rate_fact(v: View, note: str, *lights: str) -> PicFact:
    stat, rate = stat_of(v, "rate"), number_attr(v.s.holding, "rate")
    return PicFact(
        id="rate",
        label="Rate",
        text=NOT_ON_RECORD if rate is None else rate_pct_text(rate),
        sub=said(note),
        lights=lights,
        rate=rate is not None,
        edit=None if stat is None else stat.edit,
        source=v.s.sources.of_field("rate"),
    )


def opened_fact(v: View, note: str | None, *lights: str) -> PicFact:
    stat, opened = stat_of(v, "opened"), text_attr(v.s.holding, "opened")
    return PicFact(
        id="opened",
        label="Opened",
        text=long_day(opened) if opened else NOT_ON_RECORD,
        sub=said(note) if note else (),
        lights=lights,
        edit=None if stat is None else stat.edit,
        source=v.s.sources.of_field("opened"),
    )


def matures_notes(v: View, matures: str) -> tuple[PicNote, ...]:
    """What the sheet says is still to be asked on the day, until the day has gone."""
    if matures < v.r.today:
        return ()
    return tuple(
        PicNote(label=MATURES, title=UNDECIDED, text=said(x.text.replace(SAID, "")))
        for x in v.sheet.sections
        if isinstance(x, CalloutSection)
    )


# ---------- a deposit that compounds ----------


class Terms(NamedTuple):
    """A compounding deposit's terms, its rate a fraction."""

    principal: Decimal
    rate: Decimal
    opened: str
    matures: str

    def at(self, pct: Decimal) -> tuple[Quarter, ...]:
        """Its quarters were its rate `pct` per cent. A term that is no whole number of quarters ends on the day it
        matures, never after it."""
        qs = quarters(self.principal, WIDE.divide(pct, HUNDRED), self.opened, self.matures)
        return (*qs[:-1], qs[-1]._replace(day=min(qs[-1].day, self.matures))) if qs else ()

    @property
    def pct(self) -> Decimal:
        return WIDE.multiply(self.rate, HUNDRED)


def deposit_terms(v: View) -> Terms | None:
    """The terms of a deposit that says it compounds each quarter, or whose maturity value proves that it does."""
    if (said_so := terms_of(v.s.holding)) is not None:
        return Terms(*said_so)
    terms, at_maturity = terms_on_record(v.s.holding), money_attr(v.s.holding, "at_maturity")
    if terms is None or at_maturity is None or text_attr(v.s.holding, "compounding") is not None:
        return None
    proved = Terms(*terms)
    return proved if proved.rate > 0 and comes_to(terms, at_maturity) else None


class Climb(NamedTuple):
    """A running deposit as its stairs are drawn: its terms, its quarters and how many of them are in."""

    v: View
    terms: Terms
    qs: tuple[Quarter, ...]
    done: int

    def money(self, n: Decimal) -> Fig:
        return fig(n, self.v.s.ccy)

    @property
    def added(self) -> tuple[Fig, ...]:
        """What each quarter adds."""
        return tuple(self.money(n) for n in added_shown(self.terms.principal, self.qs))

    @property
    def end(self) -> Decimal:
        return self.qs[-1].value

    @property
    def now(self) -> Decimal:
        """What it has come to with every quarter's interest that is in."""
        return self.qs[self.done - 1].value if self.done else self.terms.principal

    @property
    def put(self) -> Fig:
        return self.money(self.terms.principal)

    @property
    def interest(self) -> Fig:
        """All of its interest: what the two figures beside it leave, so the three add up as they are shown."""
        return self.less(self.end, self.terms.principal)

    @property
    def so_far(self) -> Fig:
        return self.less(self.now, self.terms.principal)

    def less(self, more: Decimal, less: Decimal) -> Fig:
        return self.money(WIDE.subtract(js_round(more), js_round(less)))

    @property
    def term(self) -> str:
        return term_count(months_from(self.terms.opened, self.terms.matures))

    @property
    def compounded(self) -> str:
        return f"a year, compounded {text_attr(self.v.s.holding, 'compounding') or QUARTERLY}"

    @property
    def is_in_value(self) -> bool:
        """Whether the record's value has the interest in it: many a deposit stays its principal until its day."""
        return js_round(self.v.s.value) == js_round(self.now)

    @property
    def is_paid_at_end(self) -> bool:
        """Whether its interest waits for its last day: some is in, and the record is still worth what was put in."""
        return not self.is_in_value and js_round(self.v.s.value) == js_round(self.terms.principal)

    @property
    def is_not_said_yet(self) -> bool:
        """Whether nothing says yet which of the two it is: no quarter is in, and it is worth what was put in."""
        return not self.done and self.is_in_value

    @property
    def flights(self) -> tuple[tuple[Quarter, ...], ...]:
        """The quarters a year at a time; none for a term of one year or less, whose steps say it all."""
        if len(self.qs) <= A_FLIGHT:
            return ()
        return tuple(self.qs[i : i + A_FLIGHT] for i in range(0, len(self.qs), A_FLIGHT))

    def added_in(self, flight: int) -> Fig:
        """What a year adds: the years add up to all of the interest."""
        first = flight * A_FLIGHT
        before = self.qs[first - 1].value if first else self.terms.principal
        return self.less(self.flights[flight][-1].value, before)


def climb_of(v: View) -> Climb | None:
    """A running deposit that compounds; None when its terms are not on record."""
    terms = deposit_terms(v)
    if terms is None or terms.principal <= 0 or not is_running(v, terms.opened, terms.matures):
        return None
    qs = terms.at(terms.pct)
    return Climb(v, terms, qs, sum(1 for q in qs if q.day <= v.r.today)) if qs else None


def steps(v: View) -> Made | None:
    """A running deposit as a step a quarter, up to what it pays at maturity; None when its terms are not on record."""
    c = climb_of(v)
    if c is None:
        return None
    terms, qs = c.terms, c.qs
    draw = StepsDraw(
        put_y=ratio(terms.principal, c.end),
        steps=tuple(
            PicStep(
                day=q.day,
                label=long_day(q.day),
                added=added,
                value=c.money(q.value),
                y=ratio(q.value, c.end),
                done=i < c.done,
            )
            for i, (q, added) in enumerate(zip(qs, c.added, strict=True))
        ),
        years=tuple(c.added_in(k) for k in range(len(c.flights))),
        gone=days_from(terms.opened, v.r.today),
        days=days_from(terms.opened, terms.matures),
    )
    picture = Picture(
        today=v.r.today,
        rest=_steps_rest(c),
        says=(*_steps_says(c, draw), *_quarter_says(c), *_year_says(c)),
        facts=_steps_facts(c, draw),
        sums=(
            PicSum(key="in", label="put in", fig=c.put, sign="+"),
            PicSum(key="interest", label="interest in all", fig=c.interest, sign="="),
            PicSum(key="land", label="at maturity", fig=c.money(c.end)),
        ),
        notes=matures_notes(v, terms.matures),
        event=f"step:{c.done - 1}" if c.done else "in",
        draw=draw,
    )
    return Made(picture, _tried(c))


def _steps_rest(c: Climb) -> tuple[Bit, ...]:
    n = count_word(len(c.qs))
    opening = "Interest is added each quarter."
    if c.done == len(c.qs):
        when = " It matures today." if c.terms.matures == c.v.r.today else ""
        whole = "The one quarter is in." if c.done == 1 else f"All {n} are in."
        return said(f"{opening} {whole}{when}")
    if not c.done:
        return said(f"{opening} None of the {n} is in.")
    return said(f"{opening} {capital(count_word(c.done))} of the {n} {'is' if c.done == 1 else 'are'} in.")


def _steps_says(c: Climb, draw: StepsDraw) -> tuple[PicSay, ...]:
    v, terms = c.v, c.terms
    beside = beside_fig(c.end, v.s.ccy, v.s.head, v.s.h.rates)
    lands = f" lands on {plain_day(terms.matures)}"
    gone, days = grouped_units(Decimal(draw.gone)), grouped_units(Decimal(draw.days))
    left = grouped_units(Decimal(draw.days - draw.gone))
    return (
        PicSay(key="in", text=said(c.put, f" was put in on {long_day(terms.opened)}, for {c.term}.")),
        PicSay(
            key="interest", text=said(c.interest, f" interest in all, at {rate_pct_text(terms.pct)} {c.compounded}.")
        ),
        PicSay(
            key="land",
            text=said(c.money(c.end), f"{lands}.")
            if beside is None
            else said(c.money(c.end), f"{lands}: ", beside, " at today\u2019s rate."),
        ),
        PicSay(key="sofar", text=_so_far_said(c)),
        PicSay(key="days", text=said(f"{gone} of its {days} days are gone. {left} to go.")),
        PicSay(key="whose", text=whose_said(v)),
    )


def _so_far_said(c: Climb) -> tuple[Bit, ...]:
    if not c.done:
        return said("No interest is in yet.")
    days = [short_day(q.day) for q in c.qs[: c.done]]
    when = f"on {list_words(days)}" if c.done <= DAYS_NAMED else f"over {c.done} quarters, the last on {days[-1]}"
    if c.is_in_value:
        return said(c.so_far, f" of today\u2019s value is interest, added {when}.")
    if c.is_paid_at_end:
        return said(
            c.so_far, f" was added {when}. It is paid at maturity; until then the value on record stays ", c.put, "."
        )
    return said(c.so_far, f" was added {when}, worked out from its rate.")


def _quarter_says(c: Climb) -> tuple[PicSay, ...]:
    """What each quarter adds and makes it. Where its interest waits for its last day, or nothing says yet that it does
    not, a quarter before that day makes it no more: the interest by then is said."""
    waits = c.is_paid_at_end or c.is_not_said_yet

    def text(i: int, q: Quarter, added: Fig) -> tuple[Bit, ...]:
        day, went = f"{plain_day(q.day)}: ", " added" if i < c.done else " to come"
        if not waits or q.day == c.terms.matures:
            return said(day, added, f"{went} makes it ", c.money(q.value), ".")
        if not i:
            return said(day, added, f"{went}.")
        return said(day, added, f"{went}, ", c.less(q.value, c.terms.principal), " in all by then.")

    return tuple(
        PicSay(key=f"step:{i}", text=text(i, q, added)) for i, (q, added) in enumerate(zip(c.qs, c.added, strict=True))
    )


def _year_says(c: Climb) -> tuple[PicSay, ...]:
    out: list[PicSay] = []
    for k, flight in enumerate(c.flights):
        n = min(max(c.done - k * A_FLIGHT, 0), len(flight))
        verb = "added" if n == len(flight) else "adds"
        some = f" {n} of {len(flight)} {'is' if n == 1 else 'are'} in." if 0 < n < len(flight) else ""
        text = said(f"Year {k + 1} {verb} ", c.added_in(k), f" interest by {plain_day(flight[-1].day)}.{some}")
        out.append(PicSay(key=f"year:{k}", text=text))
    return tuple(out)


def _steps_facts(c: Climb, draw: StepsDraw) -> tuple[PicFact, ...]:
    v, terms, left = c.v, c.terms, draw.days - draw.gone
    if c.is_in_value:
        kept = "in its value today"
    elif c.is_paid_at_end:
        kept = "paid at maturity"
    else:
        kept = "worked out from its rate"
    facts = [
        rate_fact(v, c.compounded, "interest"),
        PicFact(
            id="sofar",
            label="Interest so far",
            fig=c.so_far,
            sub=said(kept if c.done else "none is in yet"),
            lights=("sofar", *(f"step:{i}" for i in range(c.done))),
        ),
    ]
    if c.done < len(c.qs):
        coming = c.qs[c.done]
        facts.append(
            PicFact(
                id="next",
                label="Next interest",
                fig=c.added[c.done],
                sub=said(long_day(coming.day)),
                lights=(f"step:{c.done}",),
                drawn=not c.flights,  # a short stair has each step's amount on it
            )
        )
    facts.append(
        PicFact(
            id="left",
            label="Left to run",
            text=f"{grouped_units(Decimal(left))} {'day' if left == 1 else 'days'}" if left else "Matures today",
            sub=said(f"to {long_day(terms.matures)}"),
            lights=("days",),
            drawn=True,
        )
    )
    return (
        *facts,
        principal_fact(v, "in"),
        opened_fact(v, None, "in"),
        whose_fact(v, said(f"for {c.term}")),
    )


def _tried(c: Climb) -> WhatIf | None:
    """The trail's What if with the stairs at each rate, all against what the highest rate comes to, so the scale
    stays put while it moves."""
    what_if = c.v.what_if
    if what_if is None:
        return None
    rates = rates_tried(c.terms.pct)
    top = c.terms.at(rates[-1])[-1].value

    def stop(was: WhatIfStop, pct: Decimal) -> WhatIfStop:
        qs = c.terms.at(pct)
        return was.model_copy(
            update={
                "outs": tuple(x.model_copy(update={"key": ANSWERS.get(x.label)}) for x in was.outs),
                "steps": tuple(
                    TriedStep(added=c.money(added), value=c.money(q.value), y=ratio(q.value, top))
                    for q, added in zip(qs, added_shown(c.terms.principal, qs), strict=True)
                ),
            }
        )

    stops = tuple(stop(was, pct) for was, pct in zip(what_if.stops, rates, strict=True))
    return what_if.model_copy(update={"stops": stops})


# ---------- an MIS ----------


class Pays(NamedTuple):
    """A running MIS as its calendar is drawn: what each payout is, every payout's day, and how many are paid."""

    v: View
    each: Decimal
    days: tuple[str, ...]
    paid: int
    principal: Decimal
    opened: str
    matures: str

    def times(self, n: int) -> Fig:
        """So many payouts, to the paise."""
        return paise_fig(WIDE.multiply(self.each, Decimal(n)), self.v.s.ccy)

    @property
    def total(self) -> int:
        return len(self.days)

    @property
    def left(self) -> int:
        return self.total - self.paid

    @property
    def put(self) -> Fig:
        return fig(self.principal, self.v.s.ccy)

    @property
    def on(self) -> str:
        return ordinal(int(self.opened[8:10]))


def pays_of(v: View) -> Pays | None:
    """A running MIS; None when it does not say what it pays, or from when to when."""
    paying = payouts_of(v.s.holding, v.r.today)
    opened, matures = text_attr(v.s.holding, "opened"), text_attr(v.s.holding, "maturity_date")
    if paying is None or not opened or not matures or paying.each <= 0 or not is_running(v, opened, matures):
        return None
    days = payout_days(opened, matures)
    if not days:
        return None
    principal = money_attr(v.s.holding, "principal") or v.s.value
    return Pays(v, paying.each, days, len(paying.paid), principal, opened, matures)


def payouts(v: View) -> Made | None:
    """A running MIS as a leaf a payout; None when it does not say enough to be one (`pays_of`)."""
    p = pays_of(v)
    if p is None:
        return None
    days, matures = p.days, p.matures
    paid, come = p.times(p.paid), p.times(p.left)
    in_all = paise_fig(WIDE.add(paid.amount, come.amount), v.s.ccy)
    picture = Picture(
        today=v.r.today,
        rest=_payouts_rest(p),
        says=(*_payouts_says(p, paid, come, in_all), *_row_says(p)),
        facts=_payouts_facts(p),
        sums=(
            PicSum(key="paid", label="paid out", fig=paid, sign="+"),
            PicSum(key="come", label="to come", fig=come, sign="="),
            PicSum(key="all", label="in payouts", fig=in_all),
        ),
        notes=matures_notes(v, matures),
        event="paid" if p.paid else "in",
        draw=PayoutsDraw(
            leaves=tuple(
                PicDay(day=d, label=long_day(d), what="end" if d == matures else "payout", done=i < p.paid)
                for i, d in enumerate(days)
            ),
            paid=p.paid,
            next=p.paid if p.left else None,
        ),
    )
    return Made(picture)


def _payouts_rest(p: Pays) -> tuple[Bit, ...]:
    if not p.left:
        when = "today" if p.matures == p.v.r.today else f"on {long_day(p.matures)}"
        whole = "The one payout is in." if p.total == 1 else f"All {p.total} payouts are in."
        return said(f"{whole} The principal comes back {when}.")
    coming = long_day(p.days[p.paid])
    if p.total == 1:
        return said(f"There is one payout, on {coming}.")
    if not p.paid:
        return said(f"None of the {p.total} payouts is in yet. The first is on {coming}.")
    return said(f"{p.paid} of the {p.total} payouts {'is' if p.paid == 1 else 'are'} in. The next is on {coming}.")


def _payouts_says(p: Pays, paid: Fig, come: Fig, in_all: Fig) -> tuple[PicSay, ...]:
    each, months = p.times(1), term_words(months_from(p.opened, p.matures))
    ends = long_day(p.days[-1])
    says = [
        PicSay(
            key="paid",
            text=said(paid, f" is paid out: {plural(p.paid, 'payout')}, the last on {long_day(p.days[p.paid - 1])}.")
            if p.paid
            else said(f"Nothing is paid out yet. The first is on {long_day(p.days[0])}."),
        ),
        PicSay(
            key="come",
            text=said(come, f" is to come: {plural(p.left, 'payout')}, the last on {ends}.")
            if p.left
            else said("Nothing more is to come: every payout is in."),
        ),
        PicSay(key="all", text=said(in_all, f" in payouts over the {months}, on top of the ", p.put, ".")),
        PicSay(
            key="month",
            text=said(
                each, f" is paid out on the {p.on} of every month. That is ", p.times(int(MONTHS_A_YEAR)), " a year."
            ),
        ),
        PicSay(
            key="back",
            text=said("The whole ", p.put, f" comes back on {long_day(p.matures)}, with the last ", each, ".")
            if p.days[-1] == p.matures
            else said("The whole ", p.put, f" comes back on {long_day(p.matures)}."),
        ),
        PicSay(key="in", text=said(p.put, f" was put in on {long_day(p.opened)}. It stays whole to the end.")),
        PicSay(key="whose", text=_payouts_whose(p)),
    ]
    if p.left:
        number = f". It is number {p.paid + 1} of {p.total}."
        text = said("The next payout is ", each, f", on {long_day(p.days[p.paid])}{number}")
        says.append(PicSay(key="next", text=text))
    return tuple(says)


def _payouts_whose(p: Pays) -> tuple[Bit, ...]:
    owners = p.v.s.holding.record.owners
    if len(owners) == 1:
        whose = whose_split(p.v.s.a, owners)
        return said(f"All of it is {whose}: the payouts, and the ", p.put, " when it comes back.")
    if equal_share(owners) is None:
        return whose_said(p.v)
    held = each_held(p.v, p.principal)
    part = _payout_part(p)
    names = list_words([name for name, _, _ in held])
    text = f"{names} each hold {held[0][1]}: "
    return said(text, part, " a month, and ", held[0][2], " when it comes back.")


def _payout_part(p: Pays) -> Fig:
    """Each one's part of a payout held equally."""
    return paise_fig(WIDE.divide(p.each, Decimal(len(p.v.s.holding.record.owners))), p.v.s.ccy)


def _row_says(p: Pays) -> tuple[PicSay, ...]:
    """A sentence for each row of the calendar, twelve payouts from the first."""
    out: list[PicSay] = []
    for k, start in enumerate(range(0, p.total, A_ROW)):
        row = p.days[start : start + A_ROW]
        done = min(max(p.paid - start, 0), len(row))
        left, ends = len(row) - done, plain_day(row[-1])
        if not left:
            text = said(f"Year {k + 1}: ", p.times(done), f" was paid out, a payout a month to {ends}.")
        elif done:
            text = said(
                f"Year {k + 1}: ",
                p.times(done),
                f" is paid out, {done} of its {len(row)}. ",
                p.times(left),
                " is to come.",
            )
        else:
            span = f", from {plain_day(row[0])} to {ends}." if left > 1 else f", on {ends}."
            text = said(f"Year {k + 1}: {plural(left, 'payout')} to come, ", p.times(left), span)
        out.append(PicSay(key=f"year:{k}", text=text))
    return tuple(out)


def _payouts_facts(p: Pays) -> tuple[PicFact, ...]:
    v = p.v
    facts = [
        PicFact(
            id="payout",
            label="Each month",
            fig=p.times(1),
            sub=said(f"on the {p.on}, ", p.times(int(MONTHS_A_YEAR)), " a year"),
            lights=("month",),
            source=v.s.sources.of_field("monthly_payout"),
        ),
        rate_fact(v, "a year, paid out each month", "month"),
    ]
    if p.left:
        facts.append(
            PicFact(
                id="next",
                label="Next payout",
                text=long_day(p.days[p.paid]),
                sub=said(f"number {p.paid + 1} of {p.total}"),
                lights=("next",),
                drawn=True,
            )
        )
    back = PicFact(
        id="back",
        label="Comes back",
        fig=p.put,
        sub=said(f"on {long_day(p.matures)}"),
        lights=("back", "in"),
        drawn=True,
        source=v.s.sources.of_field("principal"),
    )
    return (
        *facts,
        back,
        opened_fact(v, f"the payouts fall on the {p.on}", "in"),
        whose_fact(v, said("payouts and principal"), said(_payout_part(p), " a month each")),
    )
