"""The days of a record that runs to a day of its own (MA-501, 1b): a deposit, an MIS, a policy, a PPF, a certificate,
and one whose day has come.

Each day is one the picture already has (`deposits.py`, `terms.py`), with the same figure on it; the day it opened and
today are added. A day whose figure nobody knows has none: a premium does not say what the policy is then worth, nor a
PPF's interest day what goes in. Nothing is said of a day that is not on record, so a term that does not say when it
began has no day it opened, and no part of it gone."""

from decimal import Decimal
from typing import Final

from mypaisa_agent.domain.assets import Bit
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.pictures import TimePair
from mypaisa_agent.wealth.home import money as fig
from mypaisa_agent.wealth.parts import paise_fig
from mypaisa_agent.wealth.pictures.common import Made, View
from mypaisa_agent.wealth.pictures.deposits import A_FLIGHT, A_ROW, Climb, Pays, climb_of, pays_of, plain_day, said
from mypaisa_agent.wealth.pictures.ruler import NOW, Stop, Tale, Try, lit, soonest
from mypaisa_agent.wealth.pictures.terms import POLICIES, Spell, credits_of, now_said, nth, premiums_of, spell_of
from mypaisa_agent.wealth.pictures.timeline import ONLY_OPENED
from mypaisa_agent.wealth.rounding import WIDE, js_round
from mypaisa_agent.wealth.rows import money_attr, number_attr
from mypaisa_agent.wealth.tags import was_due
from mypaisa_agent.wealth.words import rate_pct_text

NOT_KNOWN: Final = "not known yet"
IT_CAN_CHANGE: Final = " The rate can change, so the amount is not known."


def _put(n: Fig) -> TimePair:
    return TimePair(key="put", label="Put in", fig=n, tone="in")


def _interest(label: str, n: Fig) -> TimePair:
    return TimePair(key="interest", label=label, fig=n, tone="grew")


# ---------- a deposit that compounds ----------


def quarters_tale(v: View, made: Made) -> Tale:
    """The day it opened and each quarter: what the interest makes it, over what was put in, or for one whose interest
    is paid on its last day what was put in, until that day. Before a quarter is in nothing says which it is, so its
    figure is what was put in then too."""
    c = climb_of(v)
    if c is None:
        msg = "a deposit drawn in quarters has its terms on record"
        raise ValueError(msg)
    p, terms = made.picture, c.terms
    opened = Stop(
        id="opened",
        mark="opened",
        name="Put in",
        day=terms.opened,
        fig=c.put,
        under=terms.principal,
        text=said(c.put, f" was put in for {c.term}, at {rate_pct_text(terms.pct)} a year."),
        pairs=(_put(c.put), TimePair(key="interest", label="Interest", text="none yet", tone="grew")),
        lights=lit(p, "in"),
    )
    quarters = [_quarter(c, i, made) for i in range(len(c.qs))]
    last = c.qs[-1].day
    if last == terms.matures:
        ends = quarters.pop()._replace(id="end", mark="end", name=_matures(done=last <= v.r.today))
    else:
        ends = Stop(
            id="end",
            mark="end",
            name=_matures(done=terms.matures <= v.r.today),
            day=terms.matures,
            done=terms.matures <= v.r.today,
            fig=c.money(c.end),
            under=terms.principal,
            text=said(c.money(c.end), " is what it comes to on its last day."),
            pairs=(_put(c.put), _interest("Interest in all", c.interest)),
        )
    ends = ends._replace(lights=lit(p, "land", *ends.lights))
    if c.is_paid_at_end or c.is_not_said_yet:
        quarters = [_not_yet_its_own(c, i, s) for i, s in enumerate(quarters)]
    tried = [] if made.what_if is None else [s.steps[-1].value.amount for s in made.what_if.stops if s.steps]
    return Tale(
        shows="coins",
        stops=(opened, *quarters, ends),
        tries=[Try(n, terms.principal) for n in tried],
        term=(terms.opened, terms.matures),
    )


def _quarter(c: Climb, i: int, made: Made) -> Stop:
    q, added, done = c.qs[i], c.added[i], i < c.done
    value = c.money(q.value)
    return Stop(
        id=f"step:{i}",
        mark="interest",
        name="Interest added" if done else "Interest to come",
        day=q.day,
        done=done,
        fig=value,
        under=c.terms.principal,
        text=said(added, " of interest was added, which makes " if done else " will be added, to make ", value, "."),
        pairs=(_put(c.put), _interest("Interest by then", c.less(q.value, c.terms.principal))),
        lights=lit(made.picture, f"step:{i}", f"year:{i // A_FLIGHT}"),
    )


def _not_yet_its_own(c: Climb, i: int, s: Stop) -> Stop:
    """A quarter of a deposit whose interest is paid on its last day (QA-a1). Until then the record is worth what was
    put in, so that is the figure and the interest is said beside it; the coins rise by the interest all the same. The
    sentence names the figure, and is short: a phone shows two lines of it. Of one with no quarter in it does not say
    when the interest is paid, for the record does not say it yet."""
    added, all_in = c.added[i], c.less(c.qs[i].value, c.terms.principal)
    by_then = (", ", all_in, " in all by then") if i else ()
    if c.is_not_said_yet:
        text = said(added, " of interest is to come", *by_then, ", on top of ", c.put, ".")
    else:
        comes = " of interest was added" if s.done else " will be added"
        text = said(added, comes, *by_then, ". It is paid at maturity, on top of ", c.put, ".")
    return s._replace(
        fig=c.put,
        drawn=c.money(c.qs[i].value).amount,
        text=text,
    )


def _matures(*, done: bool) -> str:
    return "It matured" if done else "It matures"


# ---------- an MIS ----------


def payouts_tale(v: View, made: Made) -> Tale:
    """The day it opened and each payout: what was put in stays whole, and a payout goes out of it each month."""
    p = pays_of(v)
    if p is None:
        msg = "an MIS drawn as its payouts says what it pays"
        raise ValueError(msg)
    under = money_attr(v.s.holding, "principal")
    pays = ("pay ", p.times(1), f" a month until {plain_day(p.matures)}.")
    month = TimePair(key="month", label="Each month", fig=p.times(1), tone="grew")
    opened = Stop(
        id="opened",
        mark="opened",
        name="Opened" if under is None else "Put in",
        day=p.opened,
        fig=None if under is None else p.put,
        text=said("It was opened, to ", *pays) if under is None else said(p.put, " was put in, to ", *pays),
        pairs=(month,) if under is None else (_put(p.put), month),
        lights=lit(made.picture, "in", "month"),
    )
    payouts = [_payout(p, i, made) for i in range(p.total)]
    if p.days[-1] == p.matures:
        ends = payouts.pop()._replace(
            text=said("The last ", p.times(1), " is paid, and the ", p.put, " comes back."),
        )
    else:
        ends = Stop(id="end", mark="end", name="", day=p.matures, text=said("The ", p.put, " comes back."))
    done = p.matures <= v.r.today
    back = TimePair(key="back", label="Comes back", fig=p.put, tone="in")
    ends = ends._replace(
        id="end",
        mark="end",
        name=_matures(done=done),
        done=done,
        fig=p.put,
        pairs=(_paid_out(p, p.total), back),
        lights=lit(made.picture, "back", *ends.lights),
    )
    stops = tuple(s._replace(under=under) for s in (opened, *payouts, ends))
    return Tale(shows="coins", stops=stops, term=(p.opened, p.matures))


def _paid_out(p: Pays, n: int) -> TimePair:
    return TimePair(key="paid", label="Paid out by then", fig=p.times(n), tone="grew")


def _payout(p: Pays, i: int, made: Made) -> Stop:
    done = i < p.paid
    come = "next" if i == p.paid else "come"
    return Stop(
        id=f"day:{i}",
        mark="payout",
        name="Paid out" if done else "Payout to come",
        day=p.days[i],
        done=done,
        fig=p.put,
        text=said(p.times(1), f" {'was' if done else 'will be'} paid out, number {i + 1} of {p.total}."),
        pairs=(_paid_out(p, i + 1), TimePair(key="back", label="Still in it", fig=p.put, tone="in")),
        lights=lit(made.picture, "paid" if done else come, f"year:{i // A_ROW}"),
    )


# ---------- a policy, a PPF, a certificate, and any other deposit ----------


def term_tale(v: View, made: Made) -> Tale:
    """Today, each day between that is on record, and the last; for one whose day has come, that day alone."""
    x = spell_of(v)
    if x is None:
        msg = "a record drawn to its last day has one on record"
        raise ValueError(msg)
    opened = _opened(x, made)
    stops = (_matured(x, made),) if x.is_over else (_today(x, made), *_between(x, made), _last(x, made))
    began = opened[0].day if opened else None
    return Tale(shows="term", stops=soonest((*opened, *stops)), term=None if began is None else (began, x.matures))


def _opened(x: Spell, made: Made) -> tuple[Stop, ...]:
    """The day it opened, when that is on record. A policy and a PPF take money for years, so the sum of it is not
    what was put in on that day."""
    day = x.text("opened")
    if not day or day >= x.matures:
        return ()
    done, all_at_once = day <= x.v.r.today, x.scheme in {"certificate", "other"}
    principal = x.money("principal") if all_at_once else None
    if principal is None:
        text = said(ONLY_OPENED)
    else:
        rate = number_attr(x.v.s.holding, "rate")
        at = "" if rate is None else f", at {rate_pct_text(rate)} a year"
        text = said(x.fig(principal), f" {'was put' if done else 'goes'} in{at}.")
    return (
        Stop(
            id="opened",
            mark="opened",
            name="Put in" if principal is not None else "Opened",
            day=day,
            done=done,
            fig=None if principal is None else x.fig(principal),
            under=principal,
            text=text,
            lights=lit(made.picture, "in") if all_at_once else (),
        ),
    )


def _today(x: Spell, made: Made) -> Stop:
    assured, principal = x.money("sum_assured"), None if x.scheme in POLICIES else x.money("principal")
    return Stop(
        id=NOW,
        mark="value",
        name="Today",
        short="Now",
        day=x.v.r.today,
        fig=x.now,
        under=principal,
        text=now_said(x),
        pairs=(
            *(() if principal is None else (_put(x.fig(principal)),)),
            *(() if assured is None else (TimePair(key="cover", label="Life cover", fig=x.fig(assured)),)),
        ),
        lights=lit(made.picture, x.held, "cover", "rate"),
    )


def _between(x: Spell, made: Made) -> tuple[Stop, ...]:
    """Each premium still to pay, or each day interest goes in."""
    premiums = premiums_of(x) if x.scheme in POLICIES else None
    if premiums is not None:
        n, each = len(premiums.days), paise_fig(premiums.each, x.v.s.ccy)
        unknown = " What it is worth then is not known."
        out: list[Stop] = []
        for i, day in enumerate(premiums.days):
            which = f"the {nth(i)} of {n}" if n > 1 else "the last"
            left = TimePair(key="left", label="Left to pay after it", text="nothing")
            if i < n - 1:
                left = TimePair(key="left", label="Left to pay after it", fig=premiums.left(x.v, i + 1))
            out.append(
                Stop(
                    id=f"day:{i}",
                    mark="premium",
                    name="Premium",
                    day=day,
                    done=False,
                    text=said(each, f" to pay, {which}.{unknown}"),
                    pairs=(TimePair(key="pay", label="To pay", fig=each, tone="in"), left),
                    lights=lit(made.picture, f"day:{i}", "premiums"),
                )
            )
        return tuple(out)
    goes_in = credits_of(x)
    return tuple(
        Stop(
            id=f"day:{i}",
            mark="credit",
            name="Interest goes in",
            day=day,
            done=False,
            text=said(
                f"Interest goes in, {f'the {nth(i)} of {len(goes_in)}' if len(goes_in) > 1 else 'once more'}."
                f"{IT_CAN_CHANGE}"
            ),
            pairs=(TimePair(key="interest", label="Interest", text=NOT_KNOWN, tone="grew"),),
            lights=lit(made.picture, f"day:{i}"),
        )
        for i, day in enumerate(goes_in)
        if day != x.matures
    )


def _last(x: Spell, made: Made) -> Stop:
    """Its last day, with what it pays then when the record says."""
    at = x.money("at_maturity")
    days = [say.key for say in made.picture.says if say.key.startswith("day:")]
    return Stop(
        id="end",
        mark="end",
        name="It opens" if x.scheme == "ppf" else _matures(done=False),
        day=x.matures,
        done=False,
        fig=None if at is None else x.fig(at),
        under=None if at is None or x.scheme not in {"certificate", "other"} else x.money("principal"),
        text=_last_said(x, at),
        pairs=_last_pairs(x, at),
        lights=lit(made.picture, x.end, days[-1]),
    )


def _last_said(x: Spell, at: Decimal | None) -> tuple[Bit, ...]:
    if x.scheme == "ppf":
        lead = "The last interest goes in, and it opens." if x.matures in credits_of(x) else "It opens."
        return said(f"{lead}{IT_CAN_CHANGE}") if at is None else said(f"{lead} ", x.fig(at), " is then in it.")
    if at is None:
        return said("It matures. What it pays then is not on record.")
    return said("It pays ", x.fig(at), ", and the cover ends." if x.money("sum_assured") is not None else ".")


def _last_pairs(x: Spell, at: Decimal | None) -> tuple[TimePair, ...]:
    """What it adds by then: to what was put in, or for a policy to its value today, which is what it would pay now."""
    principal = None if x.scheme in POLICIES else x.money("principal")
    if at is None:
        unknown = TimePair(key="interest", label="Interest", text=NOT_KNOWN, tone="grew")
        return (unknown,) if x.scheme == "ppf" else ()
    if principal is not None:
        return _and_interest(x, principal, at)
    more = WIDE.subtract(js_round(at), x.now.amount)
    if more <= 0:
        return ()
    return (TimePair(key="more", label="More than its value today", fig=fig(more, x.v.s.ccy), tone="up"),)


def _and_interest(x: Spell, principal: Decimal, came_to: Decimal) -> tuple[TimePair, ...]:
    more = WIDE.subtract(js_round(came_to), js_round(principal))
    put = _put(x.fig(principal))
    return (put, _interest("Interest in all", fig(more, x.v.s.ccy))) if more > 0 else (put,)


def _matured(x: Spell, made: Made) -> Stop:
    """What it was worth on its day, and whether anybody has said where the money went. Where nobody has said that it
    matured, what it paid is not on record: its figure is the one still in the totals, and what it was to pay is said
    beside it."""
    principal = x.money("principal") if x.scheme in {"certificate", "other"} else None
    unsaid = " Nobody has said where the money went." if made.picture.asks else ""
    text = said("It matured at ", x.now, f".{unsaid}")
    pairs = () if principal is None else _and_interest(x, principal, x.v.s.value)
    if was_due(x.v.s.holding, x.v.r.today):
        text = said("Its day has passed, and ", x.now, f" is still in the totals.{unsaid}")
        at = x.money("at_maturity")
        due = () if at is None else (TimePair(key="due", label="It was to pay", fig=x.fig(at)),)
        pairs = (*pairs[:1], *due)
    return Stop(
        id="end",
        mark="end",
        name=_matures(done=True),
        day=x.matures,
        fig=x.now,
        under=principal,
        text=text,
        pairs=pairs,
        lights=lit(made.picture, "end", "where", "out"),
    )
