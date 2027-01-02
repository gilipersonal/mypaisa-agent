"""A policy, a PPF or a certificate, from today to its last day (MA-489; domain/pictures.py); and any deposit that
`pictures/deposits.py` cannot draw: one whose day has passed, whose terms are not all on record, or whose interest is
not added each quarter, which is drawn with the amount its record holds.

The days between are only those the record gives:

- **A premium still to pay** needs the next day it is due, how often it is paid and until when. With one of the three
  missing none is drawn, and the premium is said as the record has it.
- **A year's interest** goes in on the day the record says it was last credited, each year to its last day. No amount
  is said of one to come: the rate can change.
- **Else a year at a time:** for a policy or a PPF the years to go; for a deposit or a certificate that says when it
  opened, the years gone too.

A record with no last day has none of this and is no term; nor is one closed or sold before its day, on any later day:
it never matured, so nothing here says that it did."""

from collections.abc import Mapping, Sequence
from decimal import Decimal
from typing import Final, Literal, NamedTuple

from mypaisa_agent.domain.assets import Bit, GapAsk
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.pictures import PicDay, PicFact, PicSay, Picture, TermDraw
from mypaisa_agent.domain.records import RecordStatus
from mypaisa_agent.wealth.asset_sheet import time_to
from mypaisa_agent.wealth.deposits import add_months, day_in, months_from
from mypaisa_agent.wealth.home import money as fig
from mypaisa_agent.wealth.parts import beside_fig, paise_fig
from mypaisa_agent.wealth.pictures.common import Made, View
from mypaisa_agent.wealth.pictures.deposits import (
    long_day,
    matures_notes,
    opened_fact,
    principal_fact,
    rate_fact,
    said,
    stat_of,
    whose_fact,
    whose_said,
)
from mypaisa_agent.wealth.record_words import shown_name
from mypaisa_agent.wealth.rounding import WIDE, js_round, ratio
from mypaisa_agent.wealth.rows import money_attr, name_of, number_attr, text_attr
from mypaisa_agent.wealth.tags import ended_early
from mypaisa_agent.wealth.words import capital, ordinal, plural, rate_pct_text, short_day

type Scheme = Literal["endowment", "ulip", "ppf", "certificate", "other"]

SCHEMES: Final[Mapping[str, Scheme]] = {"endowment": "endowment", "ulip": "ulip", "ppf": "ppf", "kvp": "certificate"}
POLICIES: Final = frozenset({"endowment", "ulip"})
A_YEAR: Final = 12
# How often a premium is paid, by the record's own word for it: the months between two, and each in a sentence.
OFTEN: Final[Mapping[str, tuple[int, str]]] = {
    "monthly": (1, "month"),
    "quarterly": (3, "quarter"),
    "half-yearly": (6, "six months"),
    "yearly": (A_YEAR, "year"),
}
NTHS: Final = ("first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth")
NO_NOMINEE: Final = "no nominee on record"
SURRENDER: Final = "surrender"  # what a policy's note calls its value when it is what giving it up pays


class Spell(NamedTuple):
    """A record from today to its day."""

    v: View
    scheme: Scheme
    matures: str

    def money(self, name: str) -> Decimal | None:
        return money_attr(self.v.s.holding, name)

    def text(self, name: str) -> str | None:
        return text_attr(self.v.s.holding, name)

    def fig(self, n: Decimal) -> Fig:
        return fig(n, self.v.s.ccy)

    @property
    def now(self) -> Fig:
        """Its value as the head of the page has it."""
        return self.v.sheet.value

    @property
    def end(self) -> str:
        """The key of its last day: a PPF opens on it."""
        return "open" if self.scheme == "ppf" else "end"

    @property
    def held(self) -> str:
        return "in" if self.scheme == "ppf" else "now"

    @property
    def is_over(self) -> bool:
        """Whether its day has passed; one whose day is today is over once its record says it matured."""
        today = self.v.r.today
        matured = self.v.s.holding.record.status is RecordStatus.MATURED
        return self.matures < today or (matured and self.matures == today)


class Premiums(NamedTuple):
    """The premiums still to pay: each one's day, what it is, and how often."""

    days: tuple[str, ...]
    each: Decimal
    every: str

    def left(self, v: View, paid: int = 0) -> Fig:
        """What is left to pay after so many of them."""
        return paise_fig(WIDE.multiply(self.each, Decimal(len(self.days) - paid)), v.s.ccy)


def spell_of(v: View) -> Spell | None:
    """A record with a last day on record."""
    matures = text_attr(v.s.holding, "maturity_date")
    return Spell(v, SCHEMES.get(v.s.holding.record.kind, "other"), matures) if matures else None


def term(v: View) -> Made | None:
    """The record and its days, or that its day has passed; None for one with no last day on record, and for one that
    was over before it."""
    x = spell_of(v)
    if x is None or ended_early(v.s.holding, v.r.events):
        return None
    if x.is_over:
        return Made(_matured(x))
    return Made(_to_come(x)) if v.s.holding.record.status is RecordStatus.OPEN else None


# ---------- the days between ----------


def _each_from(day: str, months: int, until: str) -> tuple[str, ...]:
    """`day` and every so many months after it, up to and on `until`."""
    count = max(months_from(day, until), 0) // months
    every = (day_in(add_months(day, k * months), int(day[8:10])) for k in range(count + 1))
    return tuple(d for d in every if d <= until)


def premiums_of(x: Spell) -> Premiums | None:
    """The premiums still to pay, when the record says the next one's day, how often and until when. One that was due
    before today says nothing of whether it was paid, so none is counted from it."""
    due, until, often = x.text("premium_due"), x.text("premiums_until"), x.text("premium_frequency")
    a_year = x.money("premium_year")
    every = OFTEN.get(often.lower()) if often else None
    if a_year is None or a_year <= 0 or not due or not until or every is None or due < x.v.r.today:
        return None
    months, word = every
    days = tuple(d for d in _each_from(due, months, until) if d < x.matures)
    each = WIDE.divide(WIDE.multiply(a_year, Decimal(months)), Decimal(A_YEAR))
    return Premiums(days, each, word) if days else None


def credits_of(x: Spell) -> tuple[str, ...]:
    """Each day a year's interest goes in, from the one last credited to its own last day."""
    credited = x.text("credited")
    if not credited:
        return ()
    return tuple(d for d in _each_from(credited, A_YEAR, x.matures) if d > credited and d >= x.v.r.today)


def _years(x: Spell) -> tuple[str, ...]:
    """The years between: from the day it opened, for a deposit or a certificate that says so, else those to go."""
    opened, today = x.text("opened"), x.v.r.today
    if opened and x.scheme in {"certificate", "other"}:
        return tuple(d for d in _each_from(opened, A_YEAR, x.matures) if opened < d < x.matures)
    count = months_from(today, x.matures) // A_YEAR + 1
    back = (day_in(add_months(x.matures, -A_YEAR * k), int(x.matures[8:10])) for k in range(count, 0, -1))
    return tuple(d for d in back if today < d)


def _days(x: Spell, premiums: Premiums | None, goes_in: Sequence[str]) -> tuple[PicDay, ...]:
    """Every day that matters, the record's own last one at the end."""
    what: Literal["premium", "credit", "year"]
    if premiums is not None:
        what, between = "premium", premiums.days
    elif goes_in:
        what, between = "credit", goes_in
    else:
        what, between = "year", _years(x)
    today = x.v.r.today
    return (
        *(
            PicDay(day=d, label=long_day(d), what=what, done=what == "year" and d <= today)
            for d in between
            if d != x.matures
        ),
        PicDay(day=x.matures, label=long_day(x.matures), what="end", done=x.matures < today),
    )


# ---------- a record whose day is to come ----------


def _to_come(x: Spell) -> Picture:
    v = x.v
    premiums = premiums_of(x) if x.scheme in POLICIES else None
    goes_in = credits_of(x)
    days = _days(x, premiums, goes_in)
    at, assured = x.money("at_maturity"), x.money("sum_assured")
    top = max(v.s.value, at or v.s.value, assured or v.s.value)
    gap = None if v.sheet.trail is None else v.sheet.trail.gap
    return Picture(
        today=v.r.today,
        rest=_rest(x, premiums, goes_in),
        says=(*_says(x, premiums), *_day_says(x, days, premiums, goes_in)),
        facts=_facts(x, days, premiums),
        asks=() if gap is None else gap.asks,
        notes=matures_notes(v, x.matures),
        draw=TermDraw(
            scheme=x.scheme,
            now_y=ratio(v.s.value, top),
            cover_y=None if assured is None else ratio(assured, top),
            end_y=None if at is None else ratio(at, top),
            days=days,
            given_up=_is_given_up(x),
        ),
    )


def _rest(x: Spell, premiums: Premiums | None, goes_in: Sequence[str]) -> tuple[Bit, ...]:
    on = long_day(x.matures)
    at, assured = x.money("at_maturity"), x.money("sum_assured")
    if x.scheme == "ppf":
        return said(f"Locked until {on}.{_still_goes_in(x, goes_in)}")
    if premiums is not None:
        n = len(premiums.days)
        stand = f"{plural(n, 'premium')} {'stands' if n == 1 else 'stand'} between "
        if at is None:
            return said(stand, x.now, " today and the day it matures.")
        return said(stand, x.now, " today and ", x.fig(at), " at maturity.")
    if at is not None:
        return said(x.now, " today, and ", x.fig(at), f" on {on}.")
    if assured is not None:
        return said(x.now, " today, and ", x.fig(assured), f" of cover until {on}.")
    return said(x.now, f" today. It matures on {on}.")


def _still_goes_in(x: Spell, goes_in: Sequence[str]) -> str:
    """How many times a PPF's interest is still to go in: the last is on the day it opens when that is a credit's."""
    if not goes_in:
        return ""
    once = len(goes_in) == 1
    times = "once more" if once else f"{len(goes_in)} more times"
    if x.matures not in goes_in:
        return f" Interest goes in {times} before then."
    return f" Interest goes in {times}, {'on that day' if once else 'the last on that day'}."


def _says(x: Spell, premiums: Premiums | None) -> tuple[PicSay, ...]:
    v = x.v
    out = [PicSay(key=x.held, text=now_said(x))]
    if (assured := x.money("sum_assured")) is not None:
        text = said(x.fig(assured), " is the sum assured: the life cover, until it matures.")
        out.append(PicSay(key="cover", text=text))
    if x.scheme != "ppf":
        out.append(PicSay(key="end", text=_end_said(x)))
    if x.scheme in POLICIES and x.money("premium_year") is not None:
        out.append(PicSay(key="premiums", text=_premiums_said(x, premiums)))
    if (rate := number_attr(v.s.holding, "rate")) is not None:
        text = f"{rate_pct_text(rate)} a year is the rate now."
        if x.scheme == "ppf":
            text += " It can change, so no amount is drawn for the years ahead."
        elif x.money("at_maturity") is not None:
            text = f"{rate_pct_text(rate)} a year is its rate. What it pays at maturity is fixed."
        out.append(PicSay(key="rate", text=said(text)))
    if x.scheme != "ppf" and _shows_principal(x):
        out.append(PicSay(key="in", text=_principal_said(x)))
    out.append(PicSay(key="whose", text=(*whose_said(v), *said(*_no_nominee(x)))))
    return tuple(out)


def _is_given_up(x: Spell) -> bool:
    """Whether its value today is, on its record, what giving the policy up pays."""
    return x.scheme in POLICIES and SURRENDER in (x.text("value_note") or "").lower()


def now_said(x: Spell) -> tuple[Bit, ...]:
    v, note = x.v, x.text("value_note")
    also: tuple[str | Fig, ...] = () if v.sheet.alt is None else (", ", v.sheet.alt)
    if x.scheme == "ppf":
        gap = " What was put in, and when, is not on record." if x.money("principal") is None else ""
        return said(x.now, " is in it today", *also, f".{gap}")
    if _is_given_up(x):
        return said(x.now, " is what it is worth if it is given up today", *also, ".")
    return said(x.now, " is its value today", *also, f". {capital(note)}." if note else ".")


def _end_said(x: Spell) -> tuple[Bit, ...]:
    v, at, on = x.v, x.money("at_maturity"), long_day(x.matures)
    if at is None:
        return said(f"It matures on {on}. What it pays then is not on record.")
    beside = beside_fig(at, v.s.ccy, v.s.head, v.s.h.rates)
    if beside is None:
        return said(x.fig(at), f" at maturity, on {on}.")
    return said(x.fig(at), f" at maturity, on {on}. That is ", beside, " at today\u2019s rate.")


def _principal_said(x: Spell) -> tuple[Bit, ...]:
    principal, opened = x.money("principal"), x.text("opened")
    if principal is None:
        return said("What was put in is not on record.")
    if not opened:
        return said(x.fig(principal), " was put in.")
    return said(x.fig(principal), f" {'goes' if opened > x.v.r.today else 'was put'} in on {long_day(opened)}.")


def _premiums_said(x: Spell, premiums: Premiums | None) -> tuple[Bit, ...]:
    v = x.v
    if premiums is not None:
        n, each = len(premiums.days), paise_fig(premiums.each, v.s.ccy)
        if n == 1:
            return said("One premium of ", each, " is still to pay, before it matures.")
        return said(f"{n} premiums of ", each, " are still to pay: ", premiums.left(v), " in all, before it matures.")
    if (until := _ended(x)) is not None:
        return said(f"Nothing is left to pay: the premiums ran until {long_day(until)}.")
    a_year = x.money("premium_year")
    if a_year is None:
        return ()
    return said(x.fig(a_year), f" goes in each year, {_premium_when(x)}.")


def _ended(x: Spell) -> str | None:
    """The day the premiums ran until, once it has gone."""
    until = x.text("premiums_until")
    return until if until and until < x.v.r.today else None


def _premium_when(x: Spell) -> str:
    """What the record says of when a premium is paid, when it does not say enough to count them."""
    due, until, often = x.text("premium_due"), x.text("premiums_until"), x.text("premium_frequency")
    parts = [f"paid {often.lower()}"] if often else []
    if due:
        parts.append(f"{'was due' if due < x.v.r.today else 'next'} {long_day(due)}")
    if until:
        parts.append(f"until {long_day(until)}")
    return ", ".join(parts) or "until a day that is not on record"


def _no_nominee(x: Spell) -> tuple[str, ...]:
    return () if x.text("nominee") else (" No nominee is on record.",)


def nth(i: int) -> str:
    return NTHS[i] if i < len(NTHS) else ordinal(i + 1)


def _day_says(
    x: Spell, days: Sequence[PicDay], premiums: Premiums | None, goes_in: Sequence[str]
) -> tuple[PicSay, ...]:
    """A sentence for each day; a PPF's last is said by `open` as well."""
    out: list[PicSay] = []
    for i, day in enumerate(days):
        if day.what == "premium" and premiums is not None:
            text = _premium_said(x, premiums, i, day)
        elif day.what == "credit":
            text = said(
                f"{day.label}: the {nth(i)} interest of {len(goes_in)} goes in. The amount is not known yet."
                if len(goes_in) > 1
                else f"{day.label}: the last interest goes in. The amount is not known yet."
            )
        elif day.what == "end":
            text = _last_said(x, day, goes_in)
        else:
            text = said(f"{day.label}: {plural(i + 1, 'year')} in." if day.done else f"{day.label}: still running.")
        out.append(PicSay(key=f"day:{i}", text=text))
    if x.scheme == "ppf":
        out.append(PicSay(key="open", text=out[-1].text))
    return tuple(out)


def _premium_said(x: Spell, premiums: Premiums, i: int, day: PicDay) -> tuple[Bit, ...]:
    n, each = len(premiums.days), paise_fig(premiums.each, x.v.s.ccy)
    which = f", the {nth(i)} of {n}. " if n > 1 else ", the last. "
    if i == n - 1:
        return said(f"{day.label}: ", each, f"{which}Nothing is then left to pay.")
    return said(f"{day.label}: ", each, which, premiums.left(x.v, i + 1), " is then left to pay.")


def _last_said(x: Spell, day: PicDay, goes_in: Sequence[str]) -> tuple[Bit, ...]:
    if x.scheme != "ppf":
        return _end_said(x)
    last = "the last interest goes in, and it opens" if x.matures in goes_in else "it opens"
    return said(f"{day.label}: {last}.")


def _facts(x: Spell, days: Sequence[PicDay], premiums: Premiums | None) -> tuple[PicFact, ...]:
    out = list(_premium_facts(x, premiums)) if x.scheme in POLICIES else []
    if (assured := x.money("sum_assured")) is not None:
        out.append(
            PicFact(
                id="assured",
                label="Sum assured",
                fig=x.fig(assured),
                sub=said("the life cover until it matures"),
                lights=("cover",),
                drawn=True,
                source=x.v.s.sources.of_field("sum_assured"),
            )
        )
    pencils = _terms_facts(x)
    if x.scheme == "ppf":
        out.extend(pencils)
        if days[0].what == "credit" or (x.matures in credits_of(x)):
            out.append(
                PicFact(
                    id="next",
                    label="Next interest",
                    text=days[0].label,
                    sub=said("the amount is not known yet"),
                    lights=("day:0",),
                )
            )
        out.append(_last_fact(x, len(days) - 1))
    else:
        out.extend((_last_fact(x, len(days) - 1), *pencils))
    return (*out, _whose(x))


def _last_fact(x: Spell, last: int) -> PicFact:
    """What it pays at maturity, or only its day when that is not on record."""
    v, at, lights = x.v, x.money("at_maturity"), (x.end, f"day:{last}")
    away = time_to(v.r.today, x.matures)
    if at is not None:
        return PicFact(
            id="at",
            label="At maturity",
            fig=x.fig(at),
            sub=said(f"{long_day(x.matures)}, {away}"),
            lights=lights,
            drawn=True,
            source=v.s.sources.of_field("at_maturity"),
        )
    ppf = x.scheme == "ppf"
    return PicFact(
        id="matures",
        label="Opens" if ppf else "Matures",
        text=long_day(x.matures),
        sub=said(away if ppf else "the amount is not on record"),
        lights=lights,
        drawn=ppf,
        source=v.s.sources.of_field("maturity_date"),
    )


def _premium_facts(x: Spell, premiums: Premiums | None) -> tuple[PicFact, ...]:
    v, a_year = x.v, x.money("premium_year")
    if a_year is None:
        return ()
    source = v.s.sources.of_field("premium_year")
    if premiums is not None:
        n, each = len(premiums.days), paise_fig(premiums.each, v.s.ccy)
        first = long_day(premiums.days[0])
        coming = PicFact(
            id="premium",
            label="Next premium",
            fig=each,
            sub=said(f"{first}, then each {premiums.every}" if n > 1 else f"{first}, the last"),
            lights=("day:0",),
            source=source,
        )
        left = PicFact(
            id="unpaid",
            label="Still to pay",
            fig=premiums.left(v),
            sub=said(f"{plural(n, 'premium')} of ", each),
            lights=("premiums", *(f"day:{i}" for i in range(1, n))),
            drawn=True,
        )
        return (coming, left)
    if (until := _ended(x)) is not None:
        ran = said(f"they ran until {long_day(until)}")
        return (PicFact(id="premium", label="Premiums", text="None left to pay", sub=ran, lights=("premiums",)),)
    stat = stat_of(v, "premium")
    return (
        PicFact(
            id="premium",
            label="Premium",
            fig=x.fig(a_year) if stat is None or stat.fig is None else stat.fig,
            sub=said(_premium_when(x)),
            lights=("premiums",),
            source=source,
        ),
    )


def _shows_principal(x: Spell) -> bool:
    """What was put in stands beside the value when it is another amount, or has its pencil there."""
    stat, principal = stat_of(x.v, "principal"), x.money("principal")
    if stat is not None and stat.edit is not None:
        return True
    return principal is not None and js_round(principal) != x.now.amount


def _terms_facts(x: Spell, *, lit: bool = True) -> tuple[PicFact, ...]:
    """The rate, what was put in and when, each with its pencil where the sheet has one there."""
    v = x.v
    out: list[PicFact] = []
    rate, opened = stat_of(v, "rate"), stat_of(v, "opened")
    if number_attr(v.s.holding, "rate") is not None or (rate is not None and rate.edit is not None):
        credited, compounding = x.text("credited"), x.text("compounding")
        note = f"a year, compounded {compounding}" if compounding else "a year"
        if credited:
            note = f"a year, credited each {short_day(credited)}"
        out.append(rate_fact(v, note, *(("rate",) if lit and number_attr(v.s.holding, "rate") is not None else ())))
    own = ("in",) if lit and x.scheme != "ppf" else ()
    if _shows_principal(x):
        out.append(principal_fact(v, *own))
    if opened is not None and opened.edit is not None:
        out.append(opened_fact(v, None, *(own if _shows_principal(x) else ())))
    return tuple(out)


def _whose(x: Spell) -> PicFact:
    return whose_fact(x.v, () if x.text("nominee") else said(NO_NOMINEE))


# ---------- a record whose day has passed ----------


def _matured(x: Spell) -> Picture:
    """What it was worth on its day, how long ago that was, and where the money went, until somebody says."""
    v, status = x.v, x.v.s.holding.record.status
    today = v.r.today
    since = months_from(x.matures, today) - (1 if int(today[8:10]) < int(x.matures[8:10]) else 0)
    ago = _ago(x, since)
    counted = any(h.record.record_id == v.s.holding.record.record_id for h in v.s.h.holdings)
    ended = status in {RecordStatus.CLOSED, RecordStatus.SOLD}
    asks = (_where(x),) if v.r.admin and not ended else ()
    on = long_day(x.matures)
    says = [
        PicSay(key="end", text=_since_said(x, since)),
        PicSay(key="out", text=_out_said(x, counted=counted, ended=ended)),
        PicSay(key="whose", text=(*whose_said(v), *said(*_no_nominee(x)))),
    ]
    facts = [
        PicFact(
            id="matures",
            label="Matured",
            text=on,
            sub=said(ago),
            lights=("end",),
            drawn=True,
            source=v.s.sources.of_field("maturity_date"),
        )
    ]
    if not counted:
        why = "the record is closed" if ended else "it matured before today"
        facts.append(PicFact(id="out", label="In the totals", text="Not counted", sub=said(why), lights=("out",)))
    if asks:
        text = said("Nobody has said where the ", x.now, " went. Once it is said, this record can close.")
        says.append(PicSay(key="where", text=text))
        facts.append(
            PicFact(
                id="where",
                label="Where it went",
                text="Not said yet",
                sub=said("say it and this record can close"),
                lights=("where",),
                drawn=True,
            )
        )
    end = PicDay(day=x.matures, label=on, what="end", done=True)
    return Picture(
        today=today,
        rest=said(f"It matured {ago}.{' Nobody has said where the money went.' if asks else ''}"),
        says=tuple(says),
        facts=(*facts, *_terms_facts(x, lit=False), _whose(x)),
        asks=asks,
        event="end",
        draw=TermDraw(scheme=x.scheme, days=(end,), since=since, counted=counted),
    )


def _ago(x: Spell, since: int) -> str:
    if x.matures == x.v.r.today:
        return "today"
    return f"{plural(since, 'month')} ago" if since else "less than a month ago"


def _since_said(x: Spell, since: int) -> tuple[Bit, ...]:
    on = long_day(x.matures)
    if x.matures == x.v.r.today:
        return said(f"{on} is its day.")
    passed = f"{plural(since, 'month')} {'has' if since == 1 else 'have'}" if since else "Less than a month has"
    return said(f"{on} was its day. {passed} passed since.")


def _out_said(x: Spell, *, counted: bool, ended: bool) -> tuple[Bit, ...]:
    if counted:
        return said(x.now, " is still in the totals, though its day has passed.")
    why = "The record is closed" if ended else "It matured before today"
    return said(x.now, f" is not counted. {why}, so it is kept out of the totals.")


def _where(x: Spell) -> GapAsk:
    name = shown_name(x.v.s.holding.record.record_id, name_of(x.v.s.holding))
    return GapAsk(
        title="Say where the money went",
        note="Then this record can close.",
        ask=f"Say where the money from {name} went",
    )
