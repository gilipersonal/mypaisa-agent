"""What the drawings of Debts are drawn from, on the wire (MA-496, docs/backend/debts-page-design.md): the `drawn` of
the page and of a debt's sheet, as the web's `web/src/lib/wealth/debt-drawn.ts` names its fields, so the generated
client reads it with no cast (`web/src/lib/stub/golden-debts.test.ts` holds it).

The rules are `api/schemas/assets.py`'s: camelCase, an amount a decimal string, an optional field left out and never
null, and an optional list that is empty left out too. A length goes out to four places (`place_out`)."""

from decimal import Decimal
from typing import Annotated, Literal

from pydantic import Field
from pydantic.json_schema import SkipJsonSchema

from mypaisa_agent.api.schemas.bits import Bit, bits_out, fig_or_none, fig_out, place_out, true_or_none
from mypaisa_agent.api.schemas.wealth import Fig, Wire
from mypaisa_agent.domain import debt_drawn as d
from mypaisa_agent.domain.bits import DebtWhat, Form

type PartTone = Literal["c1", "c2", "c3", "c4", "c5", "owed"]
type DebtThing = Literal["mortgage", "home_loan", "car_loan", "personal_loan", "bnpl", "credit_card", "other"]


class DebtEnd(Wire):
    how: Literal["payments", "date", "payoff", "none", "revolving", "clear"]
    say: list[Bit]
    month: str | SkipJsonSchema[None] = None
    label: str | SkipJsonSchema[None] = None
    recorded: str | SkipJsonSchema[None] = None
    lump: Fig | SkipJsonSchema[None] = None
    frees: Fig | SkipJsonSchema[None] = None


# ---------- the page ----------


class DebtPay(Wire):
    fig: Fig
    own: Fig | SkipJsonSchema[None] = None
    interest_only: Literal[True] | SkipJsonSchema[None] = None


class DebtNext(Wire):
    day: str
    what: str


class DebtShare(Wire):
    id: str
    part: float


class DebtOnPage(Wire):
    """One debt of the page. `size`, `was` and `lefts` are on the page's one scale; `lefts[i]` goes with
    `summary.runoff.months[i]`, to the month it ends, whose place is `at`. `held` is who it is with, `by` without the
    place in its brackets."""

    id: str
    kind: DebtThing
    what: DebtWhat
    where: str
    form: Form | SkipJsonSchema[None] = None
    title: str
    by: str | SkipJsonSchema[None] = None
    held: str | SkipJsonSchema[None] = None
    tone: PartTone
    owners: list[str]
    who: str
    being_built: Literal[True] | SkipJsonSchema[None] = None
    now: Fig
    size: float
    was: float | SkipJsonSchema[None] = None
    pct: str | SkipJsonSchema[None] = None
    after: Fig | SkipJsonSchema[None] = None
    shares: list[DebtShare] | SkipJsonSchema[None] = None
    lefts: list[float] | SkipJsonSchema[None] = None
    end: DebtEnd
    at: int | SkipJsonSchema[None] = None
    pay: DebtPay | SkipJsonSchema[None] = None
    next: DebtNext | SkipJsonSchema[None] = None


class MonthEnds(Wire):
    at: int
    ids: list[str]
    gone: int
    frees: Fig | SkipJsonSchema[None] = None
    lump: Fig | SkipJsonSchema[None] = None


class MonthLess(Wire):
    less: Fig


class Rail(Wire):
    fig: Fig
    y: float


class DebtType(Wire):
    what: DebtWhat
    count: int
    fig: Fig


class DebtsDrawn(Wire):
    """What the drawing of the Debts page is drawn from."""

    today: str
    debts: list[DebtOnPage]
    types: list[DebtType] | SkipJsonSchema[None] = None
    ends: list[MonthEnds] | SkipJsonSchema[None] = None
    months: list[MonthLess] | SkipJsonSchema[None] = None
    loans: int
    rail: Rail | SkipJsonSchema[None] = None
    rate_note: str | SkipJsonSchema[None] = None


# ---------- one debt ----------


class LoanYear(Wire):
    year: int
    payments: int
    made: int
    paid: Fig
    off: Fig
    left: Fig
    off_y: float
    left_y: float
    interest: Fig | SkipJsonSchema[None] = None
    interest_y: float | SkipJsonSchema[None] = None
    over: Fig | SkipJsonSchema[None] = None


class LoanCut(Wire):
    off: float
    interest: float
    interest_left: float
    left: float


class LoanPay(Wire):
    """One month's own payment: `off` and `interest` make `fig`, and `over` is beside it. The lengths are parts of the
    loan's largest payment."""

    fig: Fig
    off: Fig | SkipJsonSchema[None] = None
    interest: Fig | SkipJsonSchema[None] = None
    over: Fig | SkipJsonSchema[None] = None
    off_y: float | SkipJsonSchema[None] = None
    interest_y: float | SkipJsonSchema[None] = None


class LoanMonth(Wire):
    """A loan after one month's payment; `n`, `paid`, `interest` and `off` are counted from the drawing's `since`, and
    `pay` is that month's alone."""

    month: str
    label: str
    left: Fig
    left_y: float
    plan_y: float | SkipJsonSchema[None] = None
    below: Fig | SkipJsonSchema[None] = None
    n: int | SkipJsonSchema[None] = None
    paid: Fig | SkipJsonSchema[None] = None
    interest: Fig | SkipJsonSchema[None] = None
    off: Fig | SkipJsonSchema[None] = None
    interest_left: Fig | SkipJsonSchema[None] = None
    still: Fig | SkipJsonSchema[None] = None
    cut: LoanCut | SkipJsonSchema[None] = None
    pay: LoanPay | SkipJsonSchema[None] = None


class SoFar(Wire):
    payments: int
    paid: Fig
    interest: Fig


class PlanEnd(Wire):
    month: str
    label: str


class LoanMark(Wire):
    id: str
    day: str


class LoanRead(Wire):
    day: str
    left: Fig
    left_y: float


class LoanDraw(Wire):
    """A loan's drawing; `top` is what a length of 1 stands for, `course` the part of it that is one course of the
    rock."""

    kind: Literal["loan"]
    way: Literal["repays", "level", "open", "clear"]
    top: Fig
    top_is: Literal["borrowed", "sanctioned", "today"]
    left_y: float
    off: Fig | SkipJsonSchema[None] = None
    undrawn: Fig | SkipJsonSchema[None] = None
    so_far: SoFar | SkipJsonSchema[None] = None
    to_come: int
    to_go: int | SkipJsonSchema[None] = None
    since: Literal["first", "today"] | SkipJsonSchema[None] = None
    all: Fig | SkipJsonSchema[None] = None
    years: list[LoanYear] | SkipJsonSchema[None] = None
    months: list[LoanMonth] | SkipJsonSchema[None] = None
    plan_end: PlanEnd | SkipJsonSchema[None] = None
    marks: list[LoanMark] | SkipJsonSchema[None] = None
    course: float | SkipJsonSchema[None] = None
    read: str | SkipJsonSchema[None] = None
    reads: list[LoanRead] | SkipJsonSchema[None] = None


class CardStatement(Wire):
    day: str
    fig: Fig
    due: str | SkipJsonSchema[None] = None
    days: int | SkipJsonSchema[None] = None
    minimum: Fig | SkipJsonSchema[None] = None
    min_y: float | SkipJsonSchema[None] = None
    left: Fig | SkipJsonSchema[None] = None
    left_y: float | SkipJsonSchema[None] = None
    paid_day: str | SkipJsonSchema[None] = None


class CardNext(Wire):
    day: str
    due: str | SkipJsonSchema[None] = None
    days: int | SkipJsonSchema[None] = None
    late: Literal[True] | SkipJsonSchema[None] = None


class CardDraw(Wire):
    kind: Literal["card"]
    state: Literal["clear", "owed", "part", "credit", "none"]
    say: list[Bit]
    statement: CardStatement | SkipJsonSchema[None] = None
    next: CardNext | SkipJsonSchema[None] = None


class DebtDrawn(Wire):
    """What the drawing of one debt's own page is drawn from. MA-505: `onId` is the record id of the asset `on` names,
    only when the reader can open that asset."""

    today: str
    kind: DebtThing
    what: DebtWhat
    where: str
    form: Form | SkipJsonSchema[None] = None
    title: str
    by: str | SkipJsonSchema[None] = None
    tone: PartTone
    who: str
    on: str | SkipJsonSchema[None] = None
    on_id: str | SkipJsonSchema[None] = None
    being_built: Literal[True] | SkipJsonSchema[None] = None
    end: DebtEnd
    draw: Annotated[LoanDraw | CardDraw, Field(discriminator="kind")]


# ---------- from the domain's shapes ----------


def _y(length: Decimal | None) -> float | None:
    return None if length is None else place_out(length)


def _end(e: d.DebtEnd) -> DebtEnd:
    return DebtEnd(
        how=e.how,
        say=bits_out(e.say),
        month=e.month,
        label=e.label,
        recorded=e.recorded,
        lump=fig_or_none(e.lump),
        frees=fig_or_none(e.frees),
    )


def _on_page(x: d.DebtOnPage) -> DebtOnPage:
    pay = x.pay
    return DebtOnPage(
        id=x.id,
        kind=x.kind,
        what=x.what,
        where=x.where,
        form=x.form,
        title=x.title,
        by=x.by,
        held=x.held,
        tone=x.tone,
        owners=list(x.owners),
        who=x.who,
        being_built=true_or_none(x.being_built),
        now=fig_out(x.now),
        size=place_out(x.size),
        was=_y(x.was),
        pct=x.pct,
        after=fig_or_none(x.after),
        shares=[DebtShare(id=s.id, part=place_out(s.part)) for s in x.shares] or None,
        lefts=[place_out(y) for y in x.lefts] or None,
        end=_end(x.end),
        at=x.at,
        pay=None
        if pay is None
        else DebtPay(fig=fig_out(pay.fig), own=fig_or_none(pay.own), interest_only=true_or_none(pay.interest_only)),
        next=None if x.next is None else DebtNext(day=x.next.day, what=x.next.what),
    )


def debts_drawn_out(x: d.DebtsDrawn | None) -> DebtsDrawn | None:
    if x is None:
        return None
    return DebtsDrawn(
        today=x.today,
        debts=[_on_page(o) for o in x.debts],
        types=[DebtType(what=t.what, count=t.count, fig=fig_out(t.fig)) for t in x.types] or None,
        ends=[
            MonthEnds(at=e.at, ids=list(e.ids), gone=e.gone, frees=fig_or_none(e.frees), lump=fig_or_none(e.lump))
            for e in x.ends
        ]
        or None,
        months=[MonthLess(less=fig_out(m.less)) for m in x.months] or None,
        loans=x.loans,
        rail=None if x.rail is None else Rail(fig=fig_out(x.rail.fig), y=place_out(x.rail.y)),
        rate_note=x.rate_note,
    )


def _year(y: d.LoanYear) -> LoanYear:
    return LoanYear(
        year=y.year,
        payments=y.payments,
        made=y.made,
        paid=fig_out(y.paid),
        off=fig_out(y.off),
        left=fig_out(y.left),
        off_y=place_out(y.off_y),
        left_y=place_out(y.left_y),
        interest=fig_or_none(y.interest),
        interest_y=_y(y.interest_y),
        over=fig_or_none(y.over),
    )


def _pay(p: d.LoanPay | None) -> LoanPay | None:
    if p is None:
        return None
    return LoanPay(
        fig=fig_out(p.fig),
        off=fig_or_none(p.off),
        interest=fig_or_none(p.interest),
        over=fig_or_none(p.over),
        off_y=_y(p.off_y),
        interest_y=_y(p.interest_y),
    )


def _month(m: d.LoanMonth) -> LoanMonth:
    cut = m.cut
    return LoanMonth(
        month=m.month,
        label=m.label,
        left=fig_out(m.left),
        left_y=place_out(m.left_y),
        plan_y=_y(m.plan_y),
        below=fig_or_none(m.below),
        n=m.n,
        paid=fig_or_none(m.paid),
        interest=fig_or_none(m.interest),
        off=fig_or_none(m.off),
        interest_left=fig_or_none(m.interest_left),
        still=fig_or_none(m.still),
        cut=None
        if cut is None
        else LoanCut(
            off=place_out(cut.off),
            interest=place_out(cut.interest),
            interest_left=place_out(cut.interest_left),
            left=place_out(cut.left),
        ),
        pay=_pay(m.pay),
    )


def _loan(x: d.LoanDraw) -> LoanDraw:
    done = x.so_far
    return LoanDraw(
        kind=x.kind,
        way=x.way,
        top=fig_out(x.top),
        top_is=x.top_is,
        left_y=place_out(x.left_y),
        off=fig_or_none(x.off),
        undrawn=fig_or_none(x.undrawn),
        so_far=None
        if done is None
        else SoFar(payments=done.payments, paid=fig_out(done.paid), interest=fig_out(done.interest)),
        to_come=x.to_come,
        to_go=x.to_go,
        since=x.since,
        all=fig_or_none(x.all),
        years=[_year(y) for y in x.years] or None,
        months=[_month(m) for m in x.months] or None,
        plan_end=None if x.plan_end is None else PlanEnd(month=x.plan_end.month, label=x.plan_end.label),
        marks=[LoanMark(id=m.id, day=m.day) for m in x.marks] or None,
        course=_y(x.course),
        read=x.read,
        reads=[LoanRead(day=r.day, left=fig_out(r.left), left_y=place_out(r.left_y)) for r in x.reads] or None,
    )


def _card(x: d.CardDraw) -> CardDraw:
    s, n = x.statement, x.next
    return CardDraw(
        kind=x.kind,
        state=x.state,
        say=bits_out(x.say),
        statement=None
        if s is None
        else CardStatement(
            day=s.day,
            fig=fig_out(s.fig),
            due=s.due,
            days=s.days,
            minimum=fig_or_none(s.minimum),
            min_y=_y(s.min_y),
            left=fig_or_none(s.left),
            left_y=_y(s.left_y),
            paid_day=s.paid_day,
        ),
        next=None if n is None else CardNext(day=n.day, due=n.due, days=n.days, late=true_or_none(n.late)),
    )


def debt_drawn_out(x: d.DebtDrawn | None) -> DebtDrawn | None:
    if x is None:
        return None
    return DebtDrawn(
        today=x.today,
        kind=x.kind,
        what=x.what,
        where=x.where,
        form=x.form,
        title=x.title,
        by=x.by,
        tone=x.tone,
        who=x.who,
        on=x.on,
        on_id=x.on_id,
        being_built=true_or_none(x.being_built),
        end=_end(x.end),
        draw=_card(x.draw) if isinstance(x.draw, d.CardDraw) else _loan(x.draw),
    )
