"""One debt as its own drawing (MA-496, docs/backend/debts-page-design.md, sections 3, 5 and 11): a loan's mountain,
year by year and month by month, a level one, one with no end, one that is cleared, or a card on its raft, all in the
debt's own currency.

Nothing is worked out a second way: every payment is `loan_of`'s, past, ahead and planned. A loan's past is split into
interest and principal only where its terms lead to the balance on record, to one unit, and its rate never changed: a
split that ends anywhere else would be made up. Figures are rounded so that what is shown adds up. What has come off is
the top less what is left; what was interest is what was paid less that; and a year is where its last month stands less
where the year before left it, so the years make the whole. A month's own payment is the schedule's, rounded once as the
payments list rounds it (MA-505): two rounded totals may be a unit further apart than what was paid between them.
Pure."""

from collections.abc import Mapping, Sequence
from datetime import date
from decimal import Decimal
from typing import Literal, NamedTuple

from mypaisa_agent.domain.access import reads_asset, sharers
from mypaisa_agent.domain.asset_sheet import EventsSection
from mypaisa_agent.domain.assets import AssetFigures
from mypaisa_agent.domain.bits import Bit
from mypaisa_agent.domain.debt_drawn import (
    CardDraw,
    CardNext,
    CardStatement,
    DebtDrawn,
    DebtEnd,
    LoanCut,
    LoanDraw,
    LoanMark,
    LoanMonth,
    LoanPay,
    LoanRead,
    LoanWay,
    LoanYear,
    PlanEnd,
    SoFar,
)
from mypaisa_agent.domain.debt_sheet import DebtSheet
from mypaisa_agent.domain.home import Holding, Reader
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.records import Event
from mypaisa_agent.wealth.assets import APOSTROPHE, fig, whose_split
from mypaisa_agent.wealth.debt_drawn import (
    a_day,
    being_built,
    end_of,
    named_apart,
    over_words,
    pays_interest_only,
    rail_of,
    said,
    some,
    thing_of,
)
from mypaisa_agent.wealth.debt_sheet import asset_under, debt_holding
from mypaisa_agent.wealth.debts import (
    FIXED_UNTIL,
    Debt,
    Loan,
    PaidSince,
    day_label,
    debt_of,
    end_day,
    is_clear,
    is_closed,
    loan_of,
    month_year,
    next_statement,
    not_in_yet,
    overpaid_in,
    paid_since,
    payment_in,
    regular_of,
)
from mypaisa_agent.wealth.deposits import add_months, months_from
from mypaisa_agent.wealth.ledger import entries
from mypaisa_agent.wealth.loans import Payment, left_after
from mypaisa_agent.wealth.rounding import ONE, WIDE, ZERO, js_round, ratio, sum_of
from mypaisa_agent.wealth.rows import money_attr, name_of
from mypaisa_agent.wealth.what import debt_what, form_of_home

PLACES = Decimal("0.0001")
MOST_COURSES = 15  # of a loan's rock, past which they are too thin to count
MOST_EACH = 40  # the most payments of a loan that is over to have a course each

type Top = tuple[Decimal, Literal["borrowed", "sanctioned", "today"]]


# ---------- a loan ----------


class Paid(NamedTuple):
    """A month of a loan as it is drawn: how many payments had been made by then, what they came to and the interest in
    them, unrounded, and what is left; `made` once it is paid. A month whose payment nobody has recorded has none, and
    leaves the loan where it was. `due` is the month's own payment, without `over`, what was overpaid that month, and
    without what is cleared at once at the end; `interest` is the interest in it."""

    month: str
    n: int
    paid: Decimal
    left: Decimal
    made: bool
    pays: int
    due: Decimal = ZERO
    interest: Decimal = ZERO
    over: Decimal = ZERO


class Shown(NamedTuple):
    """The same month's figures as they are shown, adding up."""

    paid: Decimal
    interest: Decimal
    off: Decimal
    left: Decimal


class Read(NamedTuple):
    """One loan, read once: what its drawing's length of 1 is, its past where its terms give one, its months from the
    first of those, or from today, and the balances read of it where its terms give no past."""

    d: Debt
    loan: Loan
    way: LoanWay
    top: Top
    past: tuple[Payment, ...] | None
    months: tuple[Paid, ...]
    shown: tuple[Shown, ...]
    reads: tuple[tuple[str, Decimal], ...]

    @property
    def splits(self) -> bool:
        """Whether its payments say what was interest: it pays something, that covers its interest, and its rate is on
        record."""
        return self.d.rate is not None and (self.way != "level" or pays_interest_only(self.d, self.loan))

    @property
    def base(self) -> Decimal:
        """What `off` is counted down from: what was borrowed, or what is owed today."""
        return js_round(self.top[0] if self.past is not None else self.d.balance)

    def fig(self, n: Decimal) -> Fig:
        return fig(n, self.d.ccy)

    def y(self, n: Decimal) -> Decimal:
        return ratio(n, self.top[0])


def top_of(d: Debt, reads: Sequence[tuple[str, Decimal]]) -> Top:
    """What a length of 1 stands for: what was borrowed, else what was sanctioned, else what is owed today, or the most
    that was ever read of it. An amount the loan has outgrown is no scale for it."""
    if d.principal is not None and d.principal >= d.balance:
        return d.principal, "borrowed"
    sanctioned = money_attr(d.holding, "sanctioned")
    if sanctioned is not None and sanctioned >= d.balance:
        return sanctioned, "sanctioned"
    return max(d.balance, ZERO, *(left for _, left in reads)), "today"


def past_of(d: Debt, loan: Loan, events: Sequence[Event]) -> tuple[Payment, ...] | None:
    """The payments that led to today's balance, by the loan's terms: those on record, or, when the count is behind,
    those that have fallen due (MA-480). None where neither leads to it to one unit, where the rate has changed since,
    or where the terms do not say."""
    if d.principal is None or d.first_payment is None or d.rate is None:
        return None
    if any(e.type is EventType.RATE_CHANGE for e in events):
        return None
    for payments in (loan.as_paid, loan.past):
        reached = payments[-1].balance if payments else d.principal
        if abs(WIDE.subtract(reached, d.balance)) <= ONE:
            return payments
    return None


def reads_of(events: Sequence[Event]) -> tuple[tuple[str, Decimal], ...]:
    """The record's dated balances as they stand, soonest first; none where there is only one, which is today's."""
    read = sorted((e.day.isoformat(), max(e.amount, ZERO)) for e in entries(events) if e.is_balance and not e.is_empty)
    return tuple(read) if len(read) > 1 else ()


def tells_left_on(today: str, holding: Holding, events: Sequence[Event], day: str) -> bool:
    """Whether the loan's own page says what was left of it on an earlier day: its terms give its past, or a balance of
    it had been read by then. What is bought with it then does not say that nobody knows."""
    d = debt_of(holding, events)
    if d.is_loan and past_of(d, loan_of(today, d), events) is not None:
        return True
    return any(e.is_balance and not e.is_empty and e.day.isoformat() <= day for e in entries(events))


def way_of(d: Debt, loan: Loan) -> LoanWay:
    if is_clear(d):
        return "clear"
    if loan.open:
        return "open"
    return "repays" if loan.amortises else "level"


def months_of(d: Debt, loan: Loan, way: LoanWay, past: Sequence[Payment] | None, lump: Decimal) -> tuple[Paid, ...]:
    """Every month from the loan's first payment, where its past is known, or from its next, to its end. The balance on
    record takes the place of the terms' own at the last of the past, a unit away at most. `lump` is what is cleared at
    once in the last month, which is in that month's total and in no payment."""
    out: list[Paid] = []
    paid, n, over = ZERO, 0, overpaid_in(d)
    for i, p in enumerate(past or ()):
        paid, n = WIDE.add(paid, WIDE.add(p.interest, p.principal)), n + 1
        last = i + 1 == len(past or ())
        left, extra = max(d.balance, ZERO) if last else p.balance, over.get(p.month, ZERO)
        out.append(
            Paid(p.month, n, paid, left, made=True, pays=1, due=regular_of(p, extra), interest=p.interest, over=extra)
        )
    if way in {"clear", "open"}:
        return tuple(out)
    if out:  # the months since the last on record, whose payments nobody has recorded
        month = add_months(out[-1].month, 1)
        while month < loan.next:
            out.append(Paid(month, n, paid, d.balance, made=False, pays=0))
            month = add_months(month, 1)
    pays = payment_in(d, loan.next) > 0
    covers = loan.amortises or pays_interest_only(d, loan)
    for p in loan.left:
        n += 1 if pays else 0
        if way == "repays":
            due = WIDE.add(p.interest, p.principal)
        elif covers:
            due = p.interest  # what is cleared at its payoff is the end's `lump`, never a payment
        else:
            due = payment_in(d, p.month)
        paid = WIDE.add(paid, due)
        its = WIDE.subtract(due, lump) if p is loan.left[-1] else due
        out.append(Paid(p.month, n, paid, p.balance, made=False, pays=1 if pays else 0, due=its, interest=p.interest))
    return tuple(out)


def shown_of(way: LoanWay, base: Decimal, months: Sequence[Paid], to_come: Decimal | None = None) -> tuple[Shown, ...]:
    """The months' figures, adding up: `off` is `base` less what is left, and nothing for a loan that stays level, and
    `interest` is what was paid less that. Interest never falls from one month to the next, nor passes what it comes to
    in the end: where a rounding would have it, the payments take the unit. `to_come` is the interest still to pay
    today, which is rounded once, as the sheet's own figures have it: the whole is that and what was paid by now."""
    if not months:
        return ()

    def off_at(m: Paid) -> Decimal:
        return ZERO if way == "level" else WIDE.subtract(base, js_round(m.left))

    whole = max(WIDE.subtract(js_round(months[-1].paid), off_at(months[-1])), ZERO)
    out: list[Shown] = []
    so_far = ZERO
    today = next((i for i, m in enumerate(months) if not m.made), None)
    for i, m in enumerate(months):
        off = off_at(m)
        if i == today and to_come is not None:
            whole = WIDE.add(so_far, js_round(to_come))
        least = whole if i + 1 == len(months) else so_far
        so_far = min(max(WIDE.subtract(js_round(m.paid), off), least), whole)
        out.append(Shown(WIDE.add(off, so_far), so_far, off, js_round(m.left)))
    return tuple(out)


def read_loan(today: str, d: Debt, events: Sequence[Event]) -> Read:
    loan = loan_of(today, d)
    way, past = way_of(d, loan), past_of(d, loan, events)
    reads = reads_of(events) if past is None else ()
    top = top_of(d, reads)
    lump = end_of(today, d, loan, fig(d.balance, d.ccy)).lump if way == "repays" else ZERO
    months = months_of(d, loan, way, past, lump)
    base = js_round(top[0] if past is not None else d.balance)
    splits = d.rate is not None and (way == "repays" or pays_interest_only(d, loan))
    shown = shown_of(way, base, months, loan.interest_left if splits and way in {"repays", "level"} else None)
    return Read(d, loan, way, top, past, months, shown, reads)


def lump_of(r: Read, today: str) -> Decimal:
    """What is cleared at once in the last month, as shown: 0 for a loan its payments clear."""
    return js_round(end_of(today, r.d, r.loan, fig(r.d.balance, r.d.ccy)).lump) if r.way == "repays" else ZERO


def years_of(r: Read, today: str) -> tuple[LoanYear, ...]:
    """Each calendar year's payments. A year is where its last month stands less where the year before left it; what is
    cleared at once at the end is in no year."""
    if not any(m.pays for m in r.months) or (r.way == "level" and not r.splits):
        return ()
    over, out = overpaid_in(r.d), list[LoanYear]()
    before = Shown(ZERO, ZERO, ZERO, r.base)
    lump = lump_of(r, today)
    for year in sorted({m.month[:4] for m in r.months}):
        held = [(m, s) for m, s in zip(r.months, r.shown, strict=True) if m.month.startswith(year)]
        last = held[-1][1]
        cleared = lump if held[-1][0] is r.months[-1] else ZERO
        off = WIDE.subtract(WIDE.subtract(last.off, before.off), cleared)
        interest = WIDE.subtract(last.interest, before.interest)
        extra = sum_of([over[m.month] for m, _ in held if m.made and m.month in over])
        out.append(
            LoanYear(
                year=int(year),
                payments=sum(m.pays for m, _ in held),
                made=sum(m.pays for m, _ in held if m.made),
                paid=r.fig(WIDE.add(off, interest)),
                off=r.fig(off),
                left=r.fig(last.left),
                off_y=r.y(off),
                left_y=r.y(last.left),
                interest=r.fig(interest) if r.splits else None,
                interest_y=r.y(interest) if r.splits else None,
                over=some(extra, r.d.ccy),
            )
        )
        before = last
    return tuple(out)


def cut_of(off: Decimal, interest: Decimal, to_come: Decimal, whole: Decimal) -> LoanCut:
    """Everything paid from its start to its end, in four, to four places: what is left takes what the rounding leaves,
    and when that is less than nothing the largest of the others gives it back."""
    parts = [ratio(n, whole).quantize(PLACES, context=WIDE) for n in (off, interest, to_come)]
    left = WIDE.subtract(ONE, sum_of(parts))
    if left < 0:
        largest = parts.index(max(parts))
        parts[largest], left = WIDE.add(parts[largest], left), ZERO
    return LoanCut(off=parts[0], interest=parts[1], interest_left=parts[2], left=left)


def strays(r: Read) -> bool:
    """Whether the loan has left its first plan: a plan it is still on is the loan itself, and is not drawn twice."""
    if r.past is None or not r.loan.plan:
        return False
    return any(
        abs(WIDE.subtract(left_after(r.loan.plan, m.month, r.top[0]), m.left)) >= ONE for m in r.months if m.pays
    )


def largest_payment(r: Read) -> Decimal:
    """What a payment's length of 1 stands for: the most its terms ask in any of its months, which is its payment unless
    that changes; for a loan that is over, the largest it was paid."""
    asked = [m.due if r.way == "clear" else payment_in(r.d, m.month) for m in r.months if m.pays]
    return max(asked, default=ZERO)


def pay_out(r: Read, m: Paid, largest: Decimal) -> LoanPay | None:
    """A month's own payment, rounded once, as the payments list has it; what came off the loan is that less its
    interest. All of an interest only loan's is interest, as in its years."""
    paid = js_round(m.due)
    if not m.pays or paid <= 0:
        return None
    over = some(m.over, r.d.ccy)
    if not r.splits:
        return LoanPay(fig=r.fig(paid), over=over)
    of_it = m.due if r.way == "level" else min(m.interest, m.due)
    interest, length = js_round(of_it), min(ratio(of_it, largest), ONE)
    return LoanPay(
        fig=r.fig(paid),
        off=r.fig(WIDE.subtract(paid, interest)),
        interest=r.fig(interest),
        over=over,
        # the last payment may take a balance under one unit with it, and is drawn no longer than the others
        off_y=min(ratio(WIDE.subtract(m.due, of_it), largest), WIDE.subtract(ONE, length)),
        interest_y=length,
    )


def course_of(r: Read) -> Decimal | None:
    """How much of the scale one course of the rock stands for: a round step that leaves fifteen or fewer, or one
    payment of a loan that is over and was paid in a few equal ones, so that each has a course of its own. None when all
    of it is under the smallest step."""
    dues = [m.due for m in r.months if m.pays]
    if r.way == "clear" and 0 < len(dues) <= MOST_EACH and not any(m.over for m in r.months):
        first, last = dues[0], dues[-1]
        if first > 0 and last < WIDE.add(first, ONE) and all(abs(WIDE.subtract(n, first)) < ONE for n in dues[:-1]):
            return min(r.y(first), ONE)
    rail = rail_of(r.top[0], r.d.ccy, MOST_COURSES)
    return None if rail is None else rail.y


def month_out(  # noqa: PLR0913, PLR0917 - a month, and what every month of its loan is set against
    r: Read, m: Paid, s: Shown, whole: Shown, planned: Decimal | None, largest: Decimal
) -> LoanMonth:
    """One month, with the figures its terms can give it and no other."""
    counted = m.n > 0 or m.made
    to_come = WIDE.subtract(whole.interest, s.interest)
    splits = counted and r.splits
    cuts = splits and r.way == "repays"
    return LoanMonth(
        month=m.month,
        label=month_year(m.month),
        left=r.fig(s.left),
        left_y=r.y(m.left),
        plan_y=None if planned is None else r.y(planned),
        below=None if planned is None else r.fig(WIDE.subtract(js_round(planned), s.left)),
        n=m.n if counted else None,
        paid=r.fig(s.paid if r.splits or r.way != "level" else m.paid) if counted else None,
        interest=r.fig(s.interest) if splits else None,
        off=r.fig(s.off) if splits or (counted and r.way == "repays") else None,
        interest_left=r.fig(to_come) if splits else None,
        still=r.fig(WIDE.add(s.left, to_come)) if splits else None,
        cut=cut_of(s.off, s.interest, to_come, r.months[-1].paid) if cuts else None,
        pay=pay_out(r, m, largest),
    )


def months_out(r: Read) -> tuple[LoanMonth, ...]:
    if not r.months:
        return ()
    off_plan, whole, largest = strays(r), r.shown[-1], largest_payment(r)
    return tuple(
        month_out(r, m, s, whole, left_after(r.loan.plan, m.month, r.top[0]) if off_plan else None, largest)
        for m, s in zip(r.months, r.shown, strict=True)
    )


def marks_of(d: Debt, loan: Loan, sheet: DebtSheet) -> tuple[LoanMark, ...]:
    """The day of each row of the sheet's events that has one, soonest first. A payment nobody has made has none,
    nor has the next one of a loan with nothing left."""
    paid = [p.month for p in loan.as_paid]
    days: Mapping[str, str | None] = {
        "first": end_day(d, loan.first),
        "overpaid": d.overpaid[0][0] if d.overpaid else None,
        "before": end_day(d, paid[-2]) if len(paid) > 1 else None,
        "last": end_day(d, paid[-1]) if paid else None,
        "next": None if is_clear(d) else end_day(d, loan.next),
        "fixed": FIXED_UNTIL.get(d.id),
        "payoff": d.planned_payoff,
    }
    rows = {row.id for s in sheet.sections if isinstance(s, EventsSection) for row in s.rows}
    marks = [LoanMark(id=i, day=a_day(day)) for i, day in days.items() if day is not None and i in rows]
    return tuple(sorted(marks, key=lambda m: m.day))


def loan_draw(today: str, d: Debt, events: Sequence[Event], sheet: DebtSheet) -> LoanDraw:
    """A loan's drawing. One that is closed, or has nothing left, is its past alone; one with no end is where it stands
    today; and one with an end is every month to it."""
    r = read_loan(today, d, events)
    top, top_is = r.top
    left = ZERO if r.way == "clear" else d.balance
    ends = r.way in {"repays", "level"}
    drawn = r.way != "open"
    done = next((s for m, s in reversed(list(zip(r.months, r.shown, strict=True))) if m.made), None)
    known = top_is == "borrowed" and not (is_closed(d) and d.balance > 0)
    plan_end = r.loan.plan[-1].month if r.months and strays(r) else None
    return LoanDraw(
        way=r.way,
        top=r.fig(top),
        top_is=top_is,
        left_y=r.y(left),
        off=r.fig(WIDE.subtract(js_round(top), js_round(left))) if known else None,
        undrawn=some(WIDE.subtract(js_round(top), js_round(left)), d.ccy)
        if top_is == "sanctioned" and not r.loan.amortises
        else None,
        so_far=None
        if done is None
        else SoFar(payments=len(r.past or ()), paid=r.fig(done.paid), interest=r.fig(done.interest)),
        to_come=sum(m.pays for m in r.months if not m.made) if ends else 0,
        to_go=months_from(today, r.loan.last_month) if ends else None,
        since=("first" if r.past is not None else "today") if r.months and drawn else None,
        all=r.fig(r.shown[-1].paid) if r.way == "repays" and r.splits else None,
        years=years_of(r, today) if drawn else (),
        months=months_out(r) if drawn else (),
        plan_end=None if plan_end is None else PlanEnd(month=plan_end, label=month_year(plan_end)),
        marks=marks_of(d, r.loan, sheet),
        course=course_of(r),
        read=d.holding.state.as_of.isoformat(),
        reads=tuple(LoanRead(day=day, left=r.fig(n), left_y=min(r.y(n), ONE)) for day, n in r.reads),
    )


# ---------- a card ----------


def day_words(iso: str, today: str) -> str:
    """ "Fri 20 Nov", with its year when that is not this one."""
    return day_label(iso, with_year=iso[:4] != today[:4])


def days_between(first: str, last: str) -> int:
    return (date.fromisoformat(last) - date.fromisoformat(first)).days


def card_next(today: str, d: Debt) -> CardNext | None:
    """The next statement's day, once and until it is in: `late` from that day on."""
    nxt = next_statement(d)
    if nxt is None:
        return None
    return CardNext(day=nxt.day, due=nxt.due, days=days_between(nxt.day, nxt.due), late=not_in_yet(today, nxt))


def next_words(today: str, nxt: CardNext | None) -> tuple[Bit, ...]:
    if nxt is None:
        return ()
    day = day_words(nxt.day, today)
    if not nxt.late:
        return said(f" The next statement{APOSTROPHE}s day is {day}.")
    was = f"is today, {day}" if nxt.day == today else f"was {day}"
    return said(f" The next statement{APOSTROPHE}s day {was}. It is not in yet.")


def merged(bits: Sequence[Bit]) -> tuple[Bit, ...]:
    """The bits with words beside words made one."""
    out: list[Bit] = []
    for bit in bits:
        if out and bit.text is not None and out[-1].text is not None and bit.strong == out[-1].strong:
            out[-1] = out[-1].model_copy(update={"text": f"{out[-1].text}{bit.text}"})
        else:
            out.append(bit)
    return tuple(out)


def card_words(today: str, d: Debt, paid: PaidSince, part: bool) -> tuple[Bit, ...]:  # noqa: FBT001 - the card's state
    """What a card says of itself: what is owed, and what became of its last statement."""
    s = d.statement
    amount = Bit(fig=fig(abs(d.balance), d.ccy))
    owed: tuple[Bit, ...] = (amount, Bit(text=" is owed today.")) if d.balance > 0 else said("Nothing is owed.")
    if d.balance < 0:
        owed = (amount, Bit(text=" is in credit, so nothing is owed."))
    if s is None:
        return (*owed, *said(" No statement is on record."))
    whose = f" The {day_words(s.day, today)} statement{APOSTROPHE}s " if s.day else f" The last statement{APOSTROPHE}s "
    whole = Bit(fig=fig(s.balance, d.ccy))
    due = f"{'was' if s.due < today else 'is'} due {day_words(s.due, today)}"
    if s.balance <= 0:
        return (*owed, *said(f"{whose}balance was nothing."))
    if paid.day is not None:
        return (*owed, Bit(text=whose), whole, Bit(text=f" was paid in full on {day_words(paid.day, today)}."))
    if d.balance <= 0:
        return (*owed, Bit(text=whose), whole, Bit(text=" was paid in full."))
    if part:
        left = Bit(fig=fig(WIDE.subtract(js_round(s.balance), js_round(paid.amount)), d.ccy))
        still = (Bit(text=" is part paid: "), left, Bit(text=f" of it is left, and {due}."))
        return (*owed, Bit(text=whose), whole, *still)
    return (*owed, Bit(text=whose), whole, Bit(text=f" {due}."))


def card_statement(d: Debt, paid: PaidSince) -> CardStatement | None:
    """A card's last statement. What is left of it is said once it is cleared, or a dated payment says so."""
    s = d.statement
    if s is None or s.day is None:
        return None
    settled = d.balance <= 0 or paid.day is not None
    told = settled or paid.amount > 0
    left = ZERO if settled else WIDE.subtract(js_round(s.balance), js_round(paid.amount))
    return CardStatement(
        day=s.day,
        fig=fig(s.balance, d.ccy),
        due=s.due,
        days=days_between(s.day, s.due),
        minimum=None if s.minimum is None else fig(s.minimum, d.ccy),
        min_y=None if s.minimum is None or s.balance <= 0 else ratio(s.minimum, s.balance),
        left=fig(left, d.ccy) if told else None,
        left_y=ratio(left, js_round(s.balance)) if told else None,
        paid_day=paid.day,
    )


def card_draw(today: str, d: Debt, events: Sequence[Event]) -> CardDraw:
    """A card's drawing: `part` paid only where a dated payment since the statement says so, `credit` while it owes the
    household, and `none` with nothing owed and no statement."""
    paid = paid_since(d.statement, events)
    part = d.balance > 0 and paid.amount > 0 and paid.day is None
    if is_closed(d):
        return CardDraw(state="clear", say=over_words(today, d), statement=card_statement(d, paid))
    if d.balance != 0:
        state = "credit" if d.balance < 0 else ("part" if part else "owed")
    else:
        state = "none" if d.statement is None else "clear"
    nxt = card_next(today, d)
    return CardDraw(
        state=state,
        say=merged((*card_words(today, d, paid, part), *next_words(today, nxt))),
        statement=card_statement(d, paid),
        next=nxt,
    )


# ---------- a debt's own page ----------


def end_out(today: str, d: Debt, loan: Loan | None) -> DebtEnd:
    """How it ends, its amounts whole and in its own currency."""
    end, lump = end_of(today, d, loan, fig(d.balance, d.ccy))
    if end.month is None:
        return end
    return end.model_copy(update={"lump": some(lump, d.ccy), "frees": some(payment_in(d, end.month), d.ccy)})


#: What a home's record may add to its name while it is being built; `being_built` says it apart.
BUILDING = " (under construction)"


def bought_with(asset: Holding, *, built: bool) -> str:
    """The name of what a loan is on, as the picture writes it by its island. A home still being built is said to be,
    once: its own name does not say it again."""
    return name_of(asset).removesuffix(BUILDING) if built else name_of(asset)


def debt_drawn(a: AssetFigures, reader: Reader, record_id: str, sheet: DebtSheet) -> DebtDrawn | None:
    """What the drawing of a debt's own page is drawn from, whole and in its own currency; none with no debt there. The
    asset it is on is named to everyone, and its id, which leads to it, goes only where `reader` can open it."""
    holding = debt_holding(a, record_id)
    if holding is None:
        return None
    today, events = a.figures.today.isoformat(), a.history.get(record_id, ())
    d = debt_of(holding, events)
    loan = loan_of(today, d) if d.is_loan else None
    (kind, tone), (title, by), built = thing_of(d), named_apart(d), being_built(a.figures, d)
    under = asset_under(a.figures, d)
    opens = under is not None and reads_asset(reader.member, under.record, sharers(a.figures.members))
    return DebtDrawn(
        today=today,
        kind=kind,
        what=debt_what(d.kind, being_built=built),
        where=holding.record.country,
        form=form_of_home(under),
        title=title,
        by=by,
        tone=tone,
        who=whose_split(a, d.owners),
        on=None if under is None else bought_with(under, built=built),
        on_id=under.record.record_id if under is not None and opens else None,
        being_built=built,
        end=end_out(today, d, loan),
        draw=loan_draw(today, d, events, sheet) if d.is_loan else card_draw(today, d, events),
    )
