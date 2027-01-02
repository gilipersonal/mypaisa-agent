"""The Debts page, composed from the household's records (MA-447): the loans and the card with how much of each is
repaid, what is coming up, and beside them what we owe and how it runs off. A port of the stub's `buildDebts`
(`web/src/lib/stub/debts.ts`), function for function and word for word, with `loanOf`, the schedule each loan's figures
come from (`wealth/loans.py`), and the words the stub picks by household-v5 record id (Arun's answer D3 of 11 Dec 2026:
"Port as-is, follow-up").

**Where it differs from the stub, on purpose:**

- every figure is a `Decimal` from the records, worked out in `WIDE` and rounded once, where it is shown: the stub's
  floats agree with it to well within a unit, so a figure shown is the same, and a chart's place within 1e-9;
- a loan's overpayments are its `prepayment` events (the seed writes the file's `overpaid` as them), and its rate is
  the record's stored percentage divided by 100;
- a view the reader has no tab for is the household's (home-slice-design S1), as on Assets;
- By member lists the members who are not viewers (a viewer owns nothing), as Assets' Whose and where does;
- Debts are shown to everyone, viewers included (Arun, 20 Dec 2026): nothing here refuses or masks a viewer;
- a planned payoff clears a loan whose payment repays it too, when it comes first, and only the payments still to come
  are taken off today's balance, however many are on record (MA-480); the stub keeps `loanOf` as it was.

The sums are Assets' (`wealth/assets.py`): each record in the head's currency (in pounds and rupees each record counts
in that money; in dollars and euros a total is the pound total converted), By member's splits rounded by largest
remainder. A day and a month are compared as ISO text, as the stub compares them. Pure."""

from collections.abc import Callable, Mapping, Sequence
from datetime import date, timedelta
from decimal import ROUND_HALF_UP, Decimal
from typing import NamedTuple

from mypaisa_agent.domain.asset_sheet import LegendItem
from mypaisa_agent.domain.assets import (
    AssetFigures,
    ChartPart,
    DatedChip,
    DatedRow,
    KindNoun,
    PartCross,
    PartLine,
    PartList,
    PartsChart,
    PartTone,
    RecordTo,
    ShowAll,
    Stat,
    SummaryHero,
)
from mypaisa_agent.domain.debts import (
    ByMember,
    CardSummary,
    DebtGroup,
    DebtKindId,
    DebtRow,
    DebtsPage,
    DebtsSummary,
    JointLoan,
    LoanLeft,
    OweRow,
    Repaid,
    RunoffChart,
    RunoffMonth,
)
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, Holding, Reader
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.money import Currency, Money
from mypaisa_agent.domain.numbers import decimal_text
from mypaisa_agent.domain.rates import DayRates
from mypaisa_agent.domain.records import Event, Owner, RecordStatus
from mypaisa_agent.wealth.assets import (
    APOSTROPHE,
    COUNTRY_WORD,
    INDIA,
    fig,
    joint_share,
    share_noun,
    share_word,
    view_owner,
    view_share,
    whose_split,
)
from mypaisa_agent.wealth.charts import Axis, dot, points, x_ticks, y_ticks
from mypaisa_agent.wealth.deposits import add_months, months_from
from mypaisa_agent.wealth.folds import Fold
from mypaisa_agent.wealth.fx import CURRENCY_SYMBOL, MONEY_WORDS, in_head, to_gbp
from mypaisa_agent.wealth.home import resolve_view
from mypaisa_agent.wealth.loans import Payment, left_after, repays, schedule
from mypaisa_agent.wealth.money_text import format_money
from mypaisa_agent.wealth.own_owe import share_text
from mypaisa_agent.wealth.parts import (
    Amounts,
    Whole,
    alt_of,
    beside_fig,
    cross,
    figure_lines,
    of_words,
    split,
    switch,
    tone_at,
    view_link,
)
from mypaisa_agent.wealth.parts import Split as PartSplit
from mypaisa_agent.wealth.record_words import record_lead_of, shown_name
from mypaisa_agent.wealth.rounding import ONE, WIDE, ZERO, js_round, ratio, sum_of
from mypaisa_agent.wealth.rows import flag_attr, member_of, money_attr, name_of, name_of_member, number_attr, text_attr
from mypaisa_agent.wealth.shares import weight
from mypaisa_agent.wealth.totals import (
    Worth,
    amount_of,
    debts_of,
    figure_in,
    member_name,
    member_shares,
    owed_in,
    share_out,
)
from mypaisa_agent.wealth.words import CENTS, MONTH_NAMES, MONTHS, WEEKDAYS, list_words, month_of, plural

CARD_KIND = "credit_card"
MORTGAGE_KIND = "mortgage"
HUNDRED = Decimal(100)
MONTHS_A_YEAR = Decimal(12)
MINUS = "\u2212"  # the board's minus sign

# When a loan's fixed rate ends, as its terms say it (the mortgage's "fixed to 30 Jun 2028").
FIXED_UNTIL: Mapping[str, str] = {"mortgage": "2028-06-30"}
# What a loan is called inside a sentence.
SHORT: Mapping[str, str] = {"mortgage": "mortgage", "car": "car loan", "hdfc": "HDFC"}
OWN_SHORT: Mapping[str, str] = {"mortgage": "mortgage", "car": "car loan", "hdfc": "HDFC loan"}
NUMBER = (
    "no",
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "ten",
    "eleven",
    "twelve",
)
# Up to twelve debts the page lists them under their kinds, none folded away (MA-381, board Web v5 · Lists 1a).
DEBT_FEW = 12


class DebtKind(NamedTuple):
    name: str
    noun: KindNoun


DEBT_KINDS: Mapping[DebtKindId, DebtKind] = {
    "loans": DebtKind("Loans", KindNoun(one="loan", many="loans")),
    "cards": DebtKind("Cards", KindNoun(one="card", many="cards")),
}
# The runoff's scale: a line every one of these, the first that leaves four lines or fewer.
STEPS = tuple(
    Decimal(s)
    for s in (
        10_000,
        20_000,
        50_000,
        100_000,
        200_000,
        500_000,
        1_000_000,
        2_000_000,
        5_000_000,
        10_000_000,
        20_000_000,
        50_000_000,
    )
)
LAST_STEP = Decimal(100_000_000)
MOST_LINES = 4
YEARS_APART = 6  # the runoff marks a year every six
LONG_DATE = 10
MONTH_TEXT = 7
NAMED_LOANS = 3  # past this many debts, a member's line counts their own


class LoanKind(NamedTuple):
    """A kind of debt in the chart (MA-446): its name in a month's reading, its words beside a loan's name in its panel
    and in the chart's foot, and its colour. Each loan is its own part, coloured by its kind."""

    name: str
    words: str
    listed: str
    tone: PartTone


# The kinds of debt in the catalogue, in the chart's order (the board's legend).
LOAN_KINDS: Mapping[str, LoanKind] = {
    "mortgage": LoanKind("Mortgage", "mortgage", "mortgage", "c2"),
    "home_loan": LoanKind("Home loans", "home loans", "home loans", "c5"),
    "car_loan": LoanKind("Car loans", "car loans", "car loans", "c4"),
    "personal_loan": LoanKind("Personal loans", "personal loans", "personal loans", "c3"),
    "bnpl": LoanKind("Buy now, pay later", "buy now, pay later", "buy now pay later", "c1"),
    "credit_card": LoanKind("Cards", "cards", "cards", "owed"),
}


# ---------- days, as the stub writes them ----------


class Parts(NamedTuple):
    weekday: str
    day: str
    month: str
    year: str


def parts(iso: str) -> Parts:
    """The parts of "YYYY-MM-DD" (or "YYYY-MM", its 1st) as the stub's `dayParts` reads them: the day and month as
    written, the weekday of the day JavaScript's `Date.UTC` makes of them, so a loan paid on the 31st reads "31 Feb"
    on a Wednesday 3 March, as the stub's does."""
    year, month = int(iso[:4]), int(iso[5:7])
    day = int(iso[8:10]) if len(iso) >= LONG_DATE else 1
    on = date(year, month, 1) + timedelta(days=day - 1)
    return Parts(WEEKDAYS[on.weekday()], str(day), MONTHS[month - 1], str(year))


def day_label(iso: str, with_year: bool = False) -> str:  # noqa: FBT001, FBT002 - the stub's own signature
    """ "Wed 2 Dec", or "Sat 10 Mar 2029" with the year (`dayLabel`)."""
    p = parts(iso)
    return f"{p.weekday} {p.day} {p.month}{f' {p.year}' if with_year else ''}"


def month_year(day: str) -> str:
    """ "Dec 2026", the month and year of a day or a month (`monthYear`)."""
    return f"{parts(day).month} {day[:4]}"


def month_name(day: str) -> str:
    """ "December", the month of a day in full (`monthName`)."""
    return MONTH_NAMES[int(day[5:7]) - 1]


def ordinal(n: int) -> str:
    """ "1st", "2nd", "3rd", "11th" (the stub's own `ordinal`)."""
    if n % 10 == 1 and n != 11:  # noqa: PLR2004 - 11th, never 11st
        return f"{n}st"
    if n % 10 == 2 and n != 12:  # noqa: PLR2004 - 12th, never 12nd
        return f"{n}nd"
    if n % 10 == 3 and n != 13:  # noqa: PLR2004 - 13th, never 13rd
        return f"{n}rd"
    return f"{n}th"


def number_word(n: int) -> str:
    """A count as a word in a sentence, "no" to "twelve"; past twelve, its digits."""
    return NUMBER[n] if 0 <= n < len(NUMBER) else str(n)


def capital(text: str) -> str:
    return f"{text[:1].upper()}{text[1:]}"


def uncapital(text: str) -> str:
    return f"{text[:1].lower()}{text[1:]}"


def rate_text(pct: Decimal) -> str:
    """A stored rate (a percentage) as the stub writes a fraction's: "4.39%", "8.5%" (`String(Number((r * 100)
    .toFixed(2)))`)."""
    return f"{rate_digits(pct)}%"


def rate_digits(pct: Decimal) -> str:
    """A stored rate to two places, a half rounded up, trailing zeros dropped: "4.39", "8.5"."""
    return decimal_text(pct.quantize(CENTS, rounding=ROUND_HALF_UP, context=WIDE))


def money(n: Decimal, ccy: Currency) -> str:
    """A whole amount in words: "₹10,000" (`money`)."""
    return format_money(js_round(n), ccy, whole=True)


# ---------- a debt, as the records hold it ----------


class Statement(NamedTuple):
    day: str | None
    balance: Decimal
    minimum: Decimal | None
    due: str


class NextStatement(NamedTuple):
    day: str
    due: str


class PaymentChange(NamedTuple):
    start: str
    amount: Decimal


def _int_attr(holding: Holding, name: str) -> int | None:
    value = number_attr(holding, name)
    return None if value is None else int(value)


class Debt(NamedTuple):
    """A debt with its terms read from its view's attributes, each `None` where the record has none; `rate` is the
    stored percentage; `overpaid` its prepayments, each (day, amount), in the order recorded; `closed` the day its
    record was closed."""

    holding: Holding
    balance: Decimal
    rate: Decimal | None
    principal: Decimal | None
    payment: Decimal | None
    term_months: int | None
    first_payment: str | None
    payment_day: int | None
    payments_made: int | None
    overpaid: tuple[tuple[str, Decimal], ...]
    ends: str | None
    planned_payoff: str | None
    payment_change: PaymentChange | None
    statement: Statement | None
    next_statement: NextStatement | None
    closed: str | None

    @property
    def id(self) -> str:
        return self.holding.record.record_id

    @property
    def kind(self) -> str:
        return self.holding.record.kind

    @property
    def ccy(self) -> Currency:
        return self.holding.record.ccy

    @property
    def owners(self) -> tuple[Owner, ...]:
        return self.holding.record.owners

    @property
    def fraction(self) -> Decimal:
        """The rate as a fraction a year, 0 with none on record (`d.rate ?? 0`)."""
        return ZERO if self.rate is None else WIDE.divide(self.rate, HUNDRED)

    @property
    def autopay(self) -> bool:
        return flag_attr(self.holding, "autopay")

    @property
    def is_loan(self) -> bool:
        return self.kind != CARD_KIND

    def text(self, name: str) -> str | None:
        return text_attr(self.holding, name)


def debt_of(holding: Holding, events: Sequence[Event]) -> Debt:
    """A debt's terms from its record, and its prepayments and the day it was closed from its events."""
    statement = None
    s_balance, s_due = money_attr(holding, "statement_balance"), text_attr(holding, "statement_due")
    if s_balance is not None and s_due is not None:
        statement = Statement(
            text_attr(holding, "statement_date"), s_balance, money_attr(holding, "statement_minimum"), s_due
        )
    n_day, n_due = text_attr(holding, "next_statement_date"), text_attr(holding, "next_statement_due")
    c_from, c_amount = text_attr(holding, "payment_change_from"), money_attr(holding, "payment_change_amount")
    overpaid: list[tuple[str, Decimal]] = []
    for e in events:
        amount = e.payload.get("amount")
        if e.type is EventType.PREPAYMENT and isinstance(amount, Money):
            overpaid.append((e.effective_date.isoformat(), amount.amount))
    closing = [e.effective_date.isoformat() for e in events if e.type is EventType.CLOSURE]
    return Debt(
        holding=holding,
        balance=amount_of(holding),
        rate=number_attr(holding, "rate"),
        principal=money_attr(holding, "principal"),
        payment=money_attr(holding, "payment"),
        term_months=_int_attr(holding, "term_months"),
        first_payment=text_attr(holding, "first_payment"),
        payment_day=_int_attr(holding, "payment_day"),
        payments_made=_int_attr(holding, "payments_made"),
        overpaid=tuple(overpaid),
        ends=text_attr(holding, "ends"),
        planned_payoff=text_attr(holding, "planned_payoff"),
        payment_change=PaymentChange(c_from, c_amount) if c_from is not None and c_amount is not None else None,
        statement=statement,
        next_statement=NextStatement(n_day, n_due) if n_day is not None and n_due is not None else None,
        closed=closing[-1] if closing else None,
    )


def debts_in(a: AssetFigures) -> list[Debt]:
    """The household's open debts, in their order."""
    return [debt_of(h, a.history.get(h.record.record_id, ())) for h in debts_of(a.figures)]


def name_shown(d: Debt) -> str:
    """The debt's name on the page (`nameOf`)."""
    return shown_name(d.id, name_of(d.holding))


def short_of(d: Debt) -> str:
    """What a loan is called inside a sentence: "mortgage", "HDFC", or its name (`shortOf`)."""
    return SHORT.get(d.id) or name_shown(d)


def pc_of(d: Debt, member: str) -> Decimal:
    """A member's percentage of a record (`pcOf`)."""
    return next((o.share_pct for o in d.owners if o.member == member), ZERO)


def called(a: AssetFigures, member_id: str, otherwise: str) -> str:
    """What the household calls a member, or `otherwise` for one it does not list (`h.member(id)?.name ?? x`)."""
    member = member_of(a.figures, member_id)
    return member_name(member) if member is not None else otherwise


def first_owner(a: AssetFigures, d: Debt, otherwise: str = "") -> str:
    return called(a, d.owners[0].member, otherwise) if d.owners else otherwise


def is_closed(d: Debt) -> bool:
    return d.holding.state.status is not RecordStatus.OPEN


def is_clear(d: Debt) -> bool:
    """Whether nothing is left of a debt: closed, or its balance gone."""
    return is_closed(d) or d.balance <= 0


def has_gone(today: str, day: str) -> bool:
    """Whether a day, or a month, is over: the 5th on the 6th, October in November."""
    return day < today[: len(day)]


# ---------- a loan, worked out ----------


def payment_in(d: Debt, month: str) -> Decimal:
    """A loan's payment in a month: its own, or its new payment from the month it changes (MA-380: the car
    finance's)."""
    change = d.payment_change
    if change is not None and month >= change.start:
        return change.amount
    return d.payment if d.payment is not None else ZERO


def overpaid_in(d: Debt) -> dict[str, Decimal]:
    """What was overpaid in each month, two in one month added up (MA-496)."""
    out: dict[str, Decimal] = {}
    for day, amount in d.overpaid:
        out[day[:MONTH_TEXT]] = WIDE.add(out.get(day[:MONTH_TEXT], ZERO), amount)
    return out


def regular_of(p: Payment, over: Decimal) -> Decimal:
    """What a month's payment came to without what was overpaid that month, unrounded. The list of payments and the
    loan's drawing both read a payment here, so the two say the same of it (MA-505)."""
    return WIDE.subtract(WIDE.add(p.interest, p.principal), over)


class Loan(NamedTuple):
    """A loan worked out from its terms (`loanOf`): its first month, its next payment's, its history as paid, what is
    left from today and its original plan; `open` when no end is on record. `past` is its history by its terms up to the
    next payment: `as_paid`, and the months since that no one has recorded. `ahead` and `saved` are how many months
    sooner than its plan its payments alone would clear it, and the interest that saves: a planned payoff counts for
    neither. `amortises` when its payment repays something each month; `by_payoff` when its planned payoff is what
    clears it."""

    first: str
    next: str
    as_paid: tuple[Payment, ...]
    past: tuple[Payment, ...]
    left: tuple[Payment, ...]
    plan: tuple[Payment, ...]
    open: bool
    amortises: bool
    by_payoff: bool
    interest_left: Decimal
    interest_paid: Decimal
    last_month: str
    plan_balance: Decimal
    ahead: int
    saved: Decimal


def interest_in(payments: Sequence[Payment]) -> Decimal:
    return sum_of([p.interest for p in payments])


def payment_day_of(d: Debt) -> int:
    """The day of the month a loan is paid on: its own, else its first payment's, else the 1st."""
    if d.payment_day:
        return d.payment_day
    return int(d.first_payment[8:10]) if d.first_payment is not None else 1


def next_month_of(today: str, d: Debt, first: str) -> str:
    """The month of the first payment still to come: this month's, unless its day has gone. The balance is today's, so
    a payment due before now is never still to come, recorded or not (MA-480); one recorded ahead of the calendar, or a
    first payment later than now, is waited for. A loan with nothing left has none to come, so its dates do not move
    with the calendar."""
    this_month = today[:MONTH_TEXT]
    due = add_months(this_month, 1) if payment_day_of(d) < int(today[8:10]) else this_month
    if d.first_payment is None:
        return due
    recorded = add_months(first, d.payments_made or 0)
    return max(recorded, due) if d.balance > 0 else recorded


def loan_of(today: str, d: Debt) -> Loan:
    """A loan worked out from its terms (`loanOf`): one whose payment repays it runs off by its schedule, to its end
    date at the latest, or to its planned payoff when that comes first (MA-480); one that pays its interest only (a
    pre-EMI) or has no payment of record is held at its balance and cleared on its planned payoff (MA-380, as the future
    plans run it); with neither it has no end on record, `open`."""
    made = d.payments_made or 0
    first = (d.first_payment or today)[:MONTH_TEXT]
    extra = overpaid_in(d)
    r = d.fraction
    payment = d.payment if d.payment is not None else ZERO
    nxt = next_month_of(today, d, first)
    so_far = months_from(first, nxt) if d.first_payment is not None else made  # the payments due before the next one

    def pay(month: str) -> Decimal:
        return payment_in(d, month)

    amortises = repays(d.balance, r, pay(nxt))
    end_month = d.ends[:MONTH_TEXT] if d.ends is not None else None
    # A planned payoff whose month has gone clears what is left with the next payment.
    payoff = max(d.planned_payoff[:MONTH_TEXT], nxt) if d.planned_payoff is not None else None
    alone = schedule(d.balance, r, pay, nxt, None, end_month) if amortises else ()  # by its payments and its end date
    by_payoff = payoff is not None and (not amortises or (bool(alone) and payoff < alone[-1].month))
    interest_only = WIDE.divide(WIDE.multiply(d.balance, r), MONTHS_A_YEAR)
    left = schedule(d.balance, r, pay if amortises else interest_only, nxt, None, payoff) if by_payoff else alone
    if not amortises:
        alone = left

    principal = d.principal if d.first_payment is not None else None
    by_terms = schedule(principal, r, pay, first, extra) if principal is not None else ()
    as_paid, past = by_terms[:made], by_terms[:so_far]
    plan = schedule(principal, r, payment, first) if principal is not None and repays(principal, r, payment) else ()
    # A plan its payment would never clear is no plan to be ahead of: it runs to where the loan ends.
    planned = bool(plan) and plan[-1].balance == 0
    if not planned:
        plan = (*past, *left)
    return Loan(
        first=first,
        next=nxt,
        as_paid=as_paid,
        past=past,
        left=left,
        plan=plan,
        open=not amortises and not by_payoff,
        amortises=amortises,
        by_payoff=by_payoff,
        interest_left=interest_in(left),
        interest_paid=interest_in(as_paid),
        last_month=left[-1].month if left else nxt,
        plan_balance=plan[so_far - 1].balance if principal is not None and 1 <= so_far <= len(plan) else d.balance,
        ahead=len(plan) - (so_far + len(alone)) if planned else 0,
        saved=WIDE.subtract(interest_in(plan), interest_in((*past, *alone))) if planned else ZERO,
    )


def ends_at_payoff(today: str, d: Debt) -> bool:
    """Whether the end a debt's words give is its planned payoff: the one end on record, or, beside an end date, the one
    that clears it."""
    return d.planned_payoff is not None and (d.ends is None or loan_of(today, d).by_payoff)


def payoff_gone(today: str, d: Debt) -> bool:
    """Whether the month a loan was to be paid off in is over with money still owed on it."""
    return d.planned_payoff is not None and has_gone(today, d.planned_payoff[:MONTH_TEXT]) and not is_clear(d)


class Over(NamedTuple):
    """How a debt that is over is said: `word`, "Closed" or "Paid off", and the month its record gives for it."""

    word: str
    month: str | None

    @property
    def text(self) -> str:
        return f"{self.word} {self.month}" if self.month is not None else self.word


def over_of(today: str, d: Debt) -> Over | None:
    """How a debt that is over ended, None for one that is not: the month it was closed in, or of a loan's last payment
    on record where its payments lead to nothing by its terms. Else no month, for nobody said."""
    if is_closed(d):
        return Over("Closed", None if d.closed is None else month_year(d.closed))
    if not d.is_loan or d.balance > 0:
        return None
    paid = loan_of(today, d).as_paid
    leads = d.rate is not None and bool(paid) and paid[-1].balance <= ONE
    return Over("Paid off", month_year(paid[-1].month) if leads else None)


def ends_words(today: str, d: Debt) -> str:
    """The end a loan's words give: over, its planned payoff or its end date, each said as gone once it is; "" where
    none is on record."""
    over = over_of(today, d)
    if over is not None:
        return uncapital(over.text)
    if d.planned_payoff is not None and ends_at_payoff(today, d):
        was = "was to be" if payoff_gone(today, d) else "to be"
        return f"{was} paid off {month_year(d.planned_payoff)}"
    return "" if d.ends is None else f"{'was to end' if has_gone(today, d.ends) else 'ends'} {month_year(d.ends)}"


def end_day(d: Debt, month: str) -> str:
    """The day of a month a loan is paid on: "2026-12-05" (`endDay`), its day as the terms write it."""
    return f"{month}-{payment_day_of(d):02d}"


def asked_about(d: Debt, loan: Loan) -> str:
    """The month whose payment MyPaisa asks about: the last one due, for as long as a loan that keeps count of its
    payments has it missing, else the next (MA-480)."""
    missing = d.payments_made is not None and add_months(loan.first, d.payments_made) < loan.next
    return add_months(loan.next, -1) if missing and d.first_payment is not None else loan.next


# ---------- the page ----------


class Ctx(NamedTuple):
    """Who reads the page, in which currency, and what it is composed from."""

    a: AssetFigures
    reader: Reader
    head: Currency

    @property
    def today(self) -> str:
        return self.a.figures.today.isoformat()


def debt_line(items: Sequence[Debt]) -> str:
    """One plain line for a kind of debt: how many are joint and how many in India (`debtLine`)."""
    n = len(items)
    joint = len([d for d in items if len(d.owners) > 1])
    india = len([d for d in items if d.holding.record.country == INDIA])
    said = [
        "" if joint == 0 else (("Joint" if n == 1 else "All joint") if joint == n else f"{joint} joint"),
        "" if india == 0 else (("In India" if n == 1 else "All in India") if india == n else f"{india} in India"),
    ]
    return " · ".join(p for p in said if p) or ("In the UK" if n == 1 else "All in the UK")


def debt_group(  # noqa: PLR0913, PLR0917 - the stub's own signature
    kind: DebtKindId,
    items: Sequence[Debt],
    rows: Sequence[DebtRow],
    shown: Callable[[Debt], Decimal],
    gbp: Callable[[Debt], Decimal],
    all_gbp: Decimal,
    kind_total: Decimal,
    head: Currency,
) -> DebtGroup:
    """A kind of debt as the page's group (`debtGroup`): its count, total, share of what is owed and its line; opened,
    its first rows and the rest in one line, whose total keeps the shown rows and the rest adding up to the kind's."""
    k = DEBT_KINDS[kind]

    fold = Fold([shown(d) for d in items], k.noun, kind_total, head)
    rest = fold.rest()
    share = ZERO if all_gbp == 0 else WIDE.divide(sum_of([gbp(d) for d in items]), all_gbp)
    return DebtGroup(
        id=kind,
        label=f"{k.name} · {len(items)}",
        name=k.name,
        noun=k.noun,
        tone="owed",
        total=fig(kind_total, head),
        count=len(items),
        share=share,
        share_text=share_text(share),
        line=debt_line(items),
        rows=tuple(
            r.model_copy(update={"rest_if": fold.rest_if(i), "part": part})
            for i, (r, part) in enumerate(zip(rows, fold.parts, strict=True))
        ),
        rest=rest,
        all=ShowAll(label=f"Show all {len(items)} {k.noun.many}", href=f"/debts/kind/{kind}")
        if rest is not None
        else None,
    )


def note_of(c: Ctx, d: Debt, view: str) -> str:
    """The line under a debt's name (`noteOf`): whose, its payment and when it ends; a card's statement."""
    w = weight(d.owners, view)
    joint = len(d.owners) > 1
    if view == HOUSEHOLD_VIEW:
        who = "Joint" if joint else first_owner(c.a, d)
    else:
        who = view_share(c.a, c.reader, view, d.owners) if joint else ""
    if not d.is_loan:
        nxt = next_said(c.today, d)
        return " · ".join(p for p in (capital(" · ".join(p for p in (who, card_owes(d)) if p)), nxt) if p)
    pay = (
        ""
        if d.payment is None or is_clear(d)
        else f"{money(WIDE.multiply(payment_in(d, c.today[:MONTH_TEXT]), w), d.ccy)} a month"
    )
    return " · ".join(p for p in (who, pay, ends_words(c.today, d)) if p)


def row_of(c: Ctx, d: Debt, view: str) -> DebtRow:
    """A debt's row (`rowOf`), with how much of a loan is repaid."""
    w = weight(d.owners, view)
    value = WIDE.multiply(d.balance, w)
    share = WIDE.subtract(ONE, WIDE.divide(d.balance, d.principal)) if d.principal else None
    return DebtRow(
        id=d.id,
        href=f"/debts/{d.id}",
        lead=record_lead_of(d.id, name_of(d.holding)),
        name=name_shown(d),
        note=note_of(c, d, view),
        fig=fig(value, d.ccy),
        alt=beside_fig(value, d.ccy, c.head, c.a.figures.rates),
        repaid=Repaid(share=share, text=f"{js_round(WIDE.multiply(share, HUNDRED))}% repaid")
        if share is not None
        else None,
    )


def coming_up(c: Ctx, debts: Sequence[Debt], view: str) -> tuple[DatedRow, ...]:
    """What is coming up (`comingUp`): each loan's next payment and each card's bill, soonest first; a bill after a
    payment on the same day."""
    rows: list[tuple[str, DatedRow]] = []
    for d in debts:
        w = weight(d.owners, view)
        if w == 0:
            continue
        if d.is_loan and d.payment is not None and d.balance > 0:
            loan = loan_of(c.today, d)
            day = end_day(d, loan.next)
            pay = payment_in(d, day[:MONTH_TEXT])
            who = first_owner(c.a, d)
            if d.autopay:
                if d.kind == MORTGAGE_KIND:
                    share = f", at {view_owner(c.a, c.reader, view)} {share_noun(pc_of(d, view))}" if w < ONE else ""
                    note = f"autopay, assumed paid after a grace period{share}"
                else:
                    note = "autopay"
            else:
                asked = month_name(end_day(d, asked_about(d, loan)))
                note = f"MyPaisa asks {who}: was {asked}{APOSTROPHE}s EMI paid?"
            what = "HDFC EMI" if d.id == "hdfc" else name_shown(d).split(" · ")[0]
            rows.append(
                (
                    day,
                    DatedRow(
                        id=d.id,
                        icon="calendar" if d.autopay else "bell",
                        title=f"{day_label(day)} · {what}",
                        note=note,
                        fig=fig(WIDE.multiply(pay, w), d.ccy),
                        under=month_of(day),
                    ),
                )
            )
        elif (bill := bill_to_pay(c.today, d, c.a.history.get(d.id, ()))) is not None:
            rows.append(
                (
                    f"{bill.due}~",
                    DatedRow(
                        id=d.id,
                        icon="bell",
                        title=f"{day_label(bill.due)} · {name_shown(d)} bill",
                        note="MyPaisa asks: in full, the minimum, or part?",
                        fig=fig(WIDE.multiply(bill.left, w), d.ccy),
                        under=month_of(bill.due),
                    ),
                )
            )
        elif (nxt := next_statement(d)) is not None and not has_gone(c.today, nxt.due):
            late = ", which is not in yet" if not_in_yet(c.today, nxt) else ""
            rows.append(
                (
                    f"{nxt.due}~",
                    DatedRow(
                        id=d.id,
                        icon="bell",
                        title=f"{day_label(nxt.due)} · {name_shown(d)} bill",
                        note="MyPaisa asks: in full, the minimum, or part? The amount comes from the "
                        f"{day_label(nxt.day)} statement{late}",
                        under=month_of(nxt.due),
                    ),
                )
            )
    return tuple(row for _, row in sorted(rows, key=lambda x: x[0]))


class PaidSince(NamedTuple):
    """What a card's dated payments since its statement come to, and the day they reached all of it."""

    amount: Decimal
    day: str | None


def paid_since(s: Statement | None, events: Sequence[Event]) -> PaidSince:
    """Only what is dated after the statement: a payment on its own day is taken as one it already counts."""
    if s is None:
        return PaidSince(ZERO, None)
    made = sorted(
        (e.effective_date.isoformat(), amount.amount)
        for e in events
        if e.type is EventType.REPAYMENT
        and isinstance(amount := e.payload.get("amount"), Money)
        and (s.day is None or e.effective_date.isoformat() > s.day)
    )
    total = ZERO
    for day, amount in made:
        total = WIDE.add(total, amount)
        if total >= s.balance > 0:
            return PaidSince(total, day)
    return PaidSince(total, None)


class Bill(NamedTuple):
    """A card's statement that is still to pay: the day it is due and what is left of it."""

    due: str
    left: Decimal


def bill_to_pay(today: str, d: Debt, events: Sequence[Event]) -> Bill | None:
    """A card's last statement while any of it is still to pay and its day has not gone: what its dated payments have
    not covered, and never more than is owed. It comes before the next one, which nobody can pay yet (MA-496)."""
    s = d.statement
    if s is None or is_closed(d) or has_gone(today, s.due):
        return None
    left = min(WIDE.subtract(s.balance, paid_since(s, events).amount), d.balance)
    return Bill(s.due, left) if left > 0 else None


def next_statement(d: Debt) -> NextStatement | None:
    """A card's next statement, once and until it is in: one that is in is the last statement, and there is no next on
    record. A closed card waits for none."""
    nxt, last = d.next_statement, d.statement.day if d.statement is not None else None
    if nxt is None or is_closed(d) or (last is not None and last >= nxt.day):
        return None
    return nxt


def not_in_yet(today: str, nxt: NextStatement) -> bool:
    """From its own day on, a statement that is not on record is not in yet."""
    return nxt.day <= today


def next_said(today: str, d: Debt) -> str:
    """A card's next statement in a few words, "next statement Tue 1 Dec" or "Tue 1 Dec statement not in yet"; "" with
    none."""
    nxt = next_statement(d)
    if nxt is None:
        return ""
    day = day_label(nxt.day)
    return f"{day} statement not in yet" if not_in_yet(today, nxt) else f"next statement {day}"


def due_said(today: str, nxt: NextStatement) -> str:
    return f"{'was due' if has_gone(today, nxt.due) else 'due'} {day_label(nxt.due)}"


def paid_in_full(d: Debt) -> bool:
    """Whether a card's last statement was paid in full. Only a statement that asked for something can be."""
    return d.statement is not None and d.statement.balance > 0 and d.balance <= 0


def card_owes(d: Debt) -> str:
    """What is owed on a card in a few words, against its statement where it has one."""
    if d.balance < 0:
        return f"{money(abs(d.balance), d.ccy)} in credit"
    if d.balance == 0:
        return "paid in full" if paid_in_full(d) else "nothing owed"
    if d.statement is None:
        return f"{money(d.balance, d.ccy)} owed, no statement on record"
    owed = money(d.balance, d.ccy)
    return f"{owed} on the statement" if owed == money(d.statement.balance, d.ccy) else f"{owed} owed"


def card_text(d: Debt, paid: str | None) -> str:
    """A card's last statement and what became of it, in a sentence; `paid` the day it was, where a payment says. A
    balance left on a closed card is the last anyone recorded, and is not said to be owed."""
    s, owed, shut = d.statement, money(d.balance, d.ccy), is_closed(d)
    owes = f"{owed} was the last figure on record" if shut else f"{owed} is owed"
    if s is None:
        none = "No statement is on record."
        also = f"{owes}. {none}" if shut else f"{owes}, and {uncapital(none)}"
        return also if d.balance > 0 else none
    asked = money(s.balance, d.ccy)
    whose = f"The {day_label(s.day)} statement{APOSTROPHE}s" if s.day else f"The last statement{APOSTROPHE}s"
    was = f"{whose} {asked} was paid in full{'' if paid is None else f' on {day_label(paid)}'}"
    if d.balance > 0:
        if paid is not None:
            return f"{owes}. {was}."
        on_it = owed == asked and not shut
        return f"{owed} is on the statement." if on_it else f"{owes}. {whose} balance was {asked}."
    if s.balance <= 0:
        return f"{whose} balance was nothing."
    if d.balance < 0:
        return f"{money(abs(d.balance), d.ccy)} is in credit, and {uncapital(was)}."
    return f"{was}, so nothing is owed and no interest is charged."


ASKS = "; MyPaisa asks then"


def next_row(today: str, nxt: NextStatement) -> DatedRow:
    """A card's next statement among its events."""
    late = not_in_yet(today, nxt)
    return DatedRow(
        id="next",
        icon="calendar-clock",
        title=f"Next statement · {day_label(nxt.day)}",
        note=due_said(today, nxt) if has_gone(today, nxt.due) else f"{due_said(today, nxt)}{ASKS}",
        chip=None if late else DatedChip(tone="info", text="Next"),
        text="not in yet" if late else "to come",
    )


LEADS: Mapping[int, str] = {1: "Owed today.", 0: "Clear today.", -1: "Nothing owed today."}


def card_lead(today: str, d: Debt) -> str:
    """How a card stands, in a word or two: when it was closed, else whether anything is owed on it today."""
    over = over_of(today, d)
    return LEADS[(d.balance > 0) - (d.balance < 0)] if over is None else f"{over.text}."


def card_section(a: AssetFigures, d: Debt) -> CardSummary:
    """A card in words, with its statement, how it was paid and its next statement (`cardSection`). The day it was paid
    is said only where a dated payment gives one, never the day it was due (the owner, 29 Dec 2026, MA-496)."""
    s = d.statement
    paid = paid_since(s, a.history.get(d.id, ())).day
    rows: list[DatedRow] = []
    if s is not None and s.day:
        rows.append(
            DatedRow(
                id="statement",
                icon="receipt",
                title=f"Statement · {day_label(s.day)}",
                note=f"minimum {money(s.minimum or ZERO, d.ccy)}, due {day_label(s.due)}",
                fig=fig(s.balance, d.ccy),
            )
        )
    if s is not None and (paid_in_full(d) or paid is not None):
        paid_from = d.text("paid_from")
        source = f"from {called(a, paid_from, paid_from)}{APOSTROPHE}s account, " if paid_from else ""
        rows.append(
            DatedRow(
                id="paid",
                icon="circle-check",
                title="Paid in full" if paid is None else f"Paid in full · {day_label(paid)}",
                note=f"{source}a transfer, not spending",
                fig=fig(s.balance, d.ccy, MINUS),
            )
        )
    nxt = next_statement(d)
    if nxt is not None:
        rows.append(next_row(a.figures.today.isoformat(), nxt))
    return CardSummary(
        title=name_shown(d),
        aside="revolving",
        lead=card_lead(a.figures.today.isoformat(), d),
        text=card_text(d, paid),
        rows=tuple(rows),
        foot="A card has no end date: its balance, due date and minimum come from each statement.",
    )


class Worked(NamedTuple):
    """A loan in the view: the debt, how much of it counts, and the loan worked out."""

    d: Debt
    w: Decimal
    loan: Loan


def lefts_in(worked: Sequence[Worked], month: str, ccy: Currency, rates: DayRates) -> list[Decimal]:
    """What is left of each loan once `month`'s payments are made, at the view's share, in `ccy`, unrounded: the one
    reading Debts' line and Home's (MA-477, `wealth/home_page.py`) share, so the two pages never disagree."""
    return [
        in_head(WIDE.multiply(left_after(loan.left, month, d.balance), w), d.ccy, ccy, rates) for d, w, loan in worked
    ]


def loan_kind(d: Debt) -> LoanKind:
    """The kind of a debt in the chart; a kind the chart has no colour for is a fault, never a guess."""
    found = LOAN_KINDS.get(d.kind)
    if found is None:
        msg = f"the chart has no colour for the kind of debt {d.kind!r}"
        raise ValueError(msg)
    return found


def taken(x: Worked) -> bool:
    """Whether a loan's last month is only taken, its planned payoff having come before it with money still owed."""
    return x.loan.by_payoff and (x.d.planned_payoff or "")[:MONTH_TEXT] < x.loan.last_month


def ending_note(month: str, worked: Sequence[Worked]) -> str | None:
    """The loans whose last payment falls in `month`, in words: "last payment of the HDFC loan", "Personal loan · HSBC
    and Personal loan · Monzo cleared at their planned payoff", or taken as cleared where that has passed; none when no
    loan ends that month."""
    ending = [x for x in worked if not x.loan.open and x.loan.last_month == month]
    at_payoff = [x.d for x in ending if x.loan.by_payoff and not taken(x)]
    passed = [x.d for x in ending if taken(x)]
    paid = [x.d for x in ending if not x.loan.by_payoff]

    def named(d: Debt) -> str:
        return f"the {OWN_SHORT[d.id]}" if d.id in OWN_SHORT else name_shown(d)

    said: list[str] = []
    if paid:
        said.append(f"last payment of {list_words([named(d) for d in paid])}")
    if at_payoff:
        its = "its" if len(at_payoff) == 1 else "their"
        said.append(f"{list_words([named(d) for d in at_payoff])} cleared at {its} planned payoff")
    if passed:
        its, payoffs = ("its", "payoff has") if len(passed) == 1 else ("their", "payoffs have")
        said.append(f"{list_words([named(d) for d in passed])} taken as cleared: {its} planned {payoffs} passed")
    return "; ".join(said) or None


def never_over(left: Decimal, today: Decimal) -> Decimal:
    """What is owed at a month ahead, whole, given what is owed `today`: nothing on record is ever added to, so a month
    that rounds up over today's figure is today's (MA-488). Debts' readings and Home's months are both held to it."""
    return min(js_round(left), today)


def months_ahead(raws: Sequence[Sequence[Decimal]], today: Decimal, ccy: Currency) -> list[list[Decimal]]:
    """Each loan's part of each month's reading, whole, adding up to it. A month held to what is owed `today`
    (`never_over`) takes each unit it is over off the loan that falls the most by the month after, worked out from the
    last month back: its parts come to more than that month's, so there is one that falls, and no loan is made to read
    higher next month by it."""
    out: list[list[Decimal]] = []
    for raw in reversed(raws):
        whole = sum_of(raw)
        parts, after = list(share_out(raw, js_round(whole), ccy)), out[-1] if out else [ZERO] * len(raw)
        for _ in range(int(js_round(whole) - never_over(whole, today))):
            falls = [WIDE.subtract(now, then) for now, then in zip(parts, after, strict=True)]
            parts[falls.index(max(falls))] -= ONE
        out.append(parts)
    return out[::-1]


def runoff(c: Ctx, debts: Sequence[Debt], view: str, total: Decimal, today_left: Whole) -> RunoffChart:
    """What is owed month by month to the day the last loan ends, in the head's currency (`runoff`), and the line read
    at each of its months (MA-446): what is left, each loan still running and their sums by kind, all from each loan's
    one schedule (`left_after`), so the line and its readings never disagree. `today_left` is what the loans have of
    today's total, which no reading goes over."""
    rates, today = c.a.figures.rates, c.today
    this_month = today[:MONTH_TEXT]
    alt = alt_of(c.head)
    worked = [
        Worked(d, weight(d.owners, view), loan_of(today, d))
        for d in debts
        if d.is_loan and weight(d.owners, view) > 0 and d.balance > 0
    ]
    ending = sorted(x.loan.last_month for x in worked if not x.loan.open)
    last_month = ending[-1] if ending else this_month
    months = months_from(today, last_month)

    def lefts(k: int, ccy: Currency) -> list[Decimal]:
        return lefts_in(worked, add_months(this_month, k), ccy, rates)

    def owed_at(k: int) -> Decimal:
        return sum_of(lefts(k, c.head))

    each = months_ahead([lefts(k, c.head) for k in range(months + 1)], today_left.head, c.head)

    def reading(k: int) -> RunoffMonth:
        """The line read at month `k`: what is left, rounded once, each running loan's part of it, their sums by kind
        of loan, the same in the currency beside the head's, and what ends."""
        month = add_months(this_month, k)
        running = [(x, n) for x, r, n in zip(worked, lefts(k, c.head), each[k], strict=True) if r > 0]
        kinds = [
            PartLine(
                label=kind.name,
                fig=fig(sum_of([n for x, n in running if loan_kind(x.d) == kind]), c.head),
            )
            for kind in LOAN_KINDS.values()
            if any(loan_kind(x.d) == kind for x, _ in running)
        ]
        return RunoffMonth(
            month=month,
            label=month_year(f"{month}-01"),
            left=fig(sum_of(each[k]), c.head),
            alt=fig(never_over(sum_of(lefts(k, alt)), today_left.alt), alt),
            kinds=tuple(kinds),
            loans=tuple(LoanLeft(id=x.d.id, fig=fig(n, c.head)) for x, n in running),
            note=ending_note(month, worked),
        )

    top = max(owed_at(0), total)
    step = next((s for s in STEPS if WIDE.divide(top, s) <= MOST_LINES), LAST_STEP)
    axis = Axis(c.a.figures.today, date.fromisoformat(f"{last_month}-01"), ZERO, top)
    series = [(f"{add_months(this_month, k)}-01", owed_at(k)) for k in range(months + 1)]
    ends = sorted(
        (x for x in worked if not x.loan.open and x.loan.last_month < last_month), key=lambda x: x.loan.last_month
    )
    start_year, last_year = int(today[:4]), int(last_month[:4])
    years = [
        (today if y == start_year else f"{y}-01-01", str(y)) for y in range(start_year, last_year + 1, YEARS_APART)
    ]
    said: list[str] = []
    for i, x in enumerate(ends):
        what = SHORT.get(x.d.id) or name_shown(x.d)
        if taken(x):
            named = f"The {what} is taken as cleared" if i == 0 else f"then {what}, taken as cleared"
        else:
            named = f"The {what} ends" if i == 0 else f"then {what}"
        said.append(f"{named}, {month_year(f'{x.loan.last_month}-01')}")
    ys: list[Decimal] = []
    v = step
    while v < top:
        ys.append(v)
        v = WIDE.add(v, step)
    legend = [
        LegendItem(
            key="line",
            text=f"{owe_words(c, view)[1]}, from each loan{APOSTROPHE}s schedule, in {MONEY_WORDS[c.head][0]}",
        )
    ]
    if said:
        legend.append(LegendItem(key="dot", text="; ".join(said)))
    return RunoffChart(
        kind="runoff",
        value=points(axis, series),
        ys=y_ticks(axis, ys, c.head),
        scale_right=True,
        xs=x_ticks(axis, years),
        dots=tuple(dot(axis, f"{x.loan.last_month}-01", owed_at(months_from(today, x.loan.last_month))) for x in ends),
        legend=tuple(legend),
        aria=f"What is owed from {month_year(today)} to {month_year(f'{last_month}-01')}, falling as each loan is paid",
        months=tuple(reading(k) for k in range(months + 1)),
    )


# ---------- the chart at the top (MA-446, option A) ----------


def pay_words(today: str, d: Debt) -> str:
    """A debt's payment and when it ends, as the chart's list and panel say it: "£1,456 a month · ends Oct 2045",
    "£357 a month from Dec", "pre-EMI ₹16,473 a month · planned payoff Jan 2030", "planned payoff Sep 2027"; a card,
    "revolving" with its next statement. The loan's own payment, whole, whoever's share is shown."""
    if not d.is_loan:
        return " · ".join(p for p in ("revolving", next_said(today, d)) if p)
    if not is_clear(d) and d.planned_payoff is not None and ends_at_payoff(today, d):
        ends = f"planned payoff {'was ' if payoff_gone(today, d) else ''}{month_year(d.planned_payoff)}"
    else:
        ends = ends_words(today, d)
    if d.payment is None:
        return ends or "no payment on record"
    month = today[:MONTH_TEXT]
    change = d.payment_change
    if change is not None and change.start[:MONTH_TEXT] >= month:
        when = parts(change.start).month if change.start[:4] == today[:4] else month_year(change.start)
        pay = f"{money(change.amount, d.ccy)} a month from {when}"
    else:
        pay = f"{money(payment_in(d, month), d.ccy)} a month"
    if d.planned_payoff is not None and not loan_of(today, d).amortises:
        pay = f"pre-EMI {pay}"
    return " · ".join(p for p in (pay, ends) if p)


def _shares(c: Ctx, d: Debt, part: Decimal) -> PartList:
    """A joint debt's part split by owner, "Each half: Akash £111,540, Mashu £111,540", adding up to the part."""
    nouns = list(dict.fromkeys(share_noun(o.share_pct) for o in d.owners))
    amounts = [
        in_head(WIDE.multiply(d.balance, weight(d.owners, o.member)), d.ccy, c.head, c.a.figures.rates)
        for o in d.owners
    ]
    labels = [called(c.a, o.member, o.member) for o in d.owners]
    return PartList(
        title=f"Each {nouns[0]}" if len(nouns) == 1 else "Each share",
        kind="fact",
        lines=figure_lines(share_out(amounts, part, c.head), part, labels, c.head),
    )


def loan_facts(c: Ctx, d: Debt, view: str, part: Decimal) -> tuple[PartList, ...]:
    """A debt's panel: whose it is, its payment (a card's statement), and in the household's view a joint debt's
    share for each owner."""
    joint = len(d.owners) > 1
    if not joint:
        whose = first_owner(c.a, d)
    elif view == HOUSEHOLD_VIEW:
        words = [share_word(o.share_pct) for o in d.owners]
        whose = (
            f"Joint, {words[0]} each" if all(w == words[0] for w in words) else f"Joint: {whose_split(c.a, d.owners)}"
        )
    else:
        whose = view_share(c.a, c.reader, view, d.owners)
    lists = [PartList(title="Whose", kind="fact", lines=(PartLine(label=whose),))]
    if d.is_loan:
        lists.append(PartList(title="Payment", kind="fact", lines=(PartLine(label=pay_words(c.today, d)),)))
    elif d.statement is not None:
        s = d.statement
        due = f"minimum {money(s.minimum or ZERO, d.ccy)}, due {day_label(s.due)}"
        lists.append(PartList(title="Statement", kind="fact", lines=(PartLine(label=due),)))
    if joint and view == HOUSEHOLD_VIEW:
        lists.append(_shares(c, d, part))
    return tuple(lists)


def loan_part(c: Ctx, d: Debt, view: str, s: PartSplit) -> ChartPart:
    """A debt's part: coloured by its kind, its figure and share, its panel, and the button to its sheet."""
    kind = loan_kind(d)
    country = COUNTRY_WORD.get(d.holding.record.country, d.holding.record.country)
    return ChartPart(
        id=d.id,
        label=name_shown(d),
        sub=pay_words(c.today, d),
        head=f"{country} · {kind.words}",
        tone=kind.tone,
        fig=fig(s.head, c.head),
        alt=fig(s.alt, alt_of(c.head)),
        share=s.share,
        share_text=share_text(s.share),
        lists=loan_facts(c, d, view, s.head),
        to=RecordTo(record=d.id),
        open="Open the loan" if d.is_loan else "Open the card",
    )


def sole_name(d: Debt) -> str:
    """What a debt of one member's own is called in their line: "HSBC", "Monzo Flex", the "HDFC"."""
    return SHORT.get(d.id) or name_shown(d).split(" · ")[-1]


def their_words(own: Sequence[Debt], member: str) -> str:
    """A member's debts in a line, "their half of the mortgage, HSBC and Monzo Flex"; past three, their own counted,
    "their half of the mortgage and six loans of their own". Always "their", never a pronoun picked by a name."""
    joint = [d for d in own if len(d.owners) > 1]
    sole = [d for d in own if len(d.owners) == 1]

    def shared(d: Debt) -> str:
        return f"{share_noun(pc_of(d, member))} of the {SHORT.get(d.id) or 'loan'}"

    if len(own) <= NAMED_LOANS:
        return f"their {list_words([shared(d) if len(d.owners) > 1 else sole_name(d) for d in own])}"
    noun = "loan" if all(d.is_loan for d in sole) else "debt"
    counted = f"{number_word(len(sole))} {noun if len(sole) == 1 else f'{noun}s'} of their own"
    return f"their {list_words([*(shared(d) for d in joint), counted])}"


def debt_figs(c: Ctx, debts: Sequence[Debt], view: str, total: Decimal, ccy: Currency) -> tuple[Decimal, ...]:
    """What is owed on each of `debts` of `view`'s `total` in `ccy`, whole. What a card holds the other way is counted
    beside them with no figure of its own, so it is never taken off a loan."""
    rates = c.a.figures.rates

    def owed(d: Debt) -> Decimal:
        return in_head(WIDE.multiply(d.balance, weight(d.owners, view)), d.ccy, ccy, rates)

    credit = sum_of([owed(d) for d in debts_in(c.a) if d.balance < 0])
    return share_out([*(owed(d) for d in debts), credit], total, ccy)[:-1]


def member_parts(c: Ctx, owing: Sequence[Debt]) -> list[ChartPart]:
    """Each member's part, in the household's view: the same figures as By member, each member's debts adding up to
    it, and the button to their view when the reader has it. A member who owes nothing has no part."""
    rates, alt = c.a.figures.rates, alt_of(c.head)
    holdings = debts_of(c.a.figures)
    heads, alts = member_shares(c.a.figures, holdings, c.head), member_shares(c.a.figures, holdings, alt)
    all_gbp = sum_of([to_gbp(d.balance, d.ccy, rates) for d in owing])
    out: list[ChartPart] = []
    for i, m in enumerate(members_of(c.a)):
        own = [d for d in owing if weight(d.owners, m.member_id) > 0]
        if not own:
            continue
        lines = tuple(
            PartLine(
                label=f"{name_shown(d)} ({share_noun(pc_of(d, m.member_id))})" if len(d.owners) > 1 else name_shown(d),
                note=pay_words(c.today, d),
                fig=fig(n, c.head),
                to=RecordTo(record=d.id),
            )
            for d, n in zip(own, debt_figs(c, own, m.member_id, heads[m.member_id], c.head), strict=True)
        )
        share = ratio(
            sum_of([to_gbp(WIDE.multiply(d.balance, weight(d.owners, m.member_id)), d.ccy, rates) for d in own]),
            all_gbp,
        )
        name = member_name(m)
        words = their_words(own, m.member_id)
        to, button = view_link(c.reader, m.member_id, name)
        out.append(
            ChartPart(
                id=m.member_id,
                label=name,
                sub=words,
                head=words,
                tone=tone_at(i),
                fig=fig(heads[m.member_id], c.head),
                alt=fig(alts[m.member_id], alt),
                share=share,
                share_text=share_text(share),
                lists=(PartList(title="Their debts", kind="rows", lines=lines),),
                to=to,
                open=button,
            )
        )
    return out


def debts_chart(c: Ctx, mine: Sequence[Debt], view: str, whole: Whole) -> PartsChart | None:
    """The card at the top of Debts (MA-446, option A): what the view owes split by debt, largest first, and in the
    household's view by member too, each part with its panel; none when the view owes nothing."""
    rates, alt = c.a.figures.rates, alt_of(c.head)
    owe = owe_words(c, view)[1]
    owing = sorted((d for d in mine if d.balance > 0), key=lambda d: to_gbp(d.balance, d.ccy, rates), reverse=True)
    if not owing:
        return None

    # Each debt's figure is whole already and they add up, so the split keeps it and works out its share.
    heads, alts = debt_figs(c, owing, view, whole.head, c.head), debt_figs(c, owing, view, whole.alt, alt)
    gbps = [to_gbp(WIDE.multiply(d.balance, weight(d.owners, view)), d.ccy, rates) for d in owing]
    splits = split([Amounts(*x) for x in zip(heads, alts, gbps, strict=True)], whole)
    by_loan = [loan_part(c, d, view, s) for d, s in zip(owing, splits, strict=True)]
    switches = [switch("loan", "Loan", total=whole.head, head=c.head, whole=owe, by="loan", parts=by_loan)]
    both: tuple[PartCross, ...] | None = None
    if view == HOUSEHOLD_VIEW and len(members_of(c.a)) > 1:
        by_member = member_parts(c, owing)
        switches.append(
            switch("member", "Member", total=whole.head, head=c.head, whole=owe, by="member", parts=by_member)
        )
        both = cross([(d.id, d.owners, to_gbp(d.balance, d.ccy, rates)) for d in owing], [m.id for m in by_member])
    present = {loan_kind(d) for d in owing}
    listed = ", ".join(k.listed for k in LOAN_KINDS.values() if k in present)
    return PartsChart(
        title=f"{owe}, part by part",
        of=of_words(owe),
        switches=tuple(switches),
        foot=f"Colour is the kind of loan ({listed}); each loan is its own part, named in the list.",
        cross=both,
    )


def owe_words(c: Ctx, view: str) -> tuple[str, str]:
    """Whose view it is in words, and what they owe (`viewWords`): the household's, mine or a member's."""
    if view == HOUSEHOLD_VIEW:
        return "Household", "What we owe"
    if view == c.reader.member.member_id:
        return "Me", "What I owe"
    name = name_of_member(c.a.figures, view)
    return name, f"What {name} owes"


def rate_pair_text(a: AssetFigures) -> str:
    """ "£1 = ₹110.18", the rupee's rate to two places (`ratePairText`)."""
    inr = a.figures.rates.per_pound["INR"].quantize(CENTS, rounding=ROUND_HALF_UP, context=WIDE)
    return f"{CURRENCY_SYMBOL['GBP']}1 = {CURRENCY_SYMBOL['INR']}{format(inr, 'f')}"


def members_of(a: AssetFigures) -> list[Member]:
    """The members By member lists: every one who is not a viewer, in the household's order."""
    return [m for m in a.figures.members if m.role is not Role.VIEWER]


class Column(NamedTuple):
    """One of By member's columns: what is added up of each debt, and the household's total of it."""

    worth: Worth
    total: Decimal


def by_member(c: Ctx, debts: Sequence[Debt], live: Sequence[Debt], columns: tuple[Column, Column, Column]) -> ByMember:
    """What each member owes, pays each month and has left in interest, each their part of the household's as their own
    view says it (MA-488); and in words, whose loans are whose."""
    members, holdings = members_of(c.a), debts_of(c.a.figures)
    owes, months, interests = (member_shares(c.a.figures, holdings, c.head, x.worth) for x in columns)
    total, monthly, interest = (x.total for x in columns)
    rows = [
        OweRow(
            label=member_name(m),
            owes=fig(owes[m.member_id], c.head),
            month=fig(months[m.member_id], c.head),
            interest=fig(interests[m.member_id], c.head),
        )
        for m in members
    ]
    rows.append(
        OweRow(
            label="Household",
            owes=fig(total, c.head),
            month=fig(monthly, c.head),
            interest=fig(interest, c.head),
            total=True,
        )
    )

    def theirs(m: Member) -> str:
        own = sorted(
            (d for d in debts if d.is_loan and weight(d.owners, m.member_id) > 0),
            key=lambda d: (len(d.owners), d.ends or ""),
        )

        # "their", never a pronoun picked by a name (MA-380, Q9); a joint loan at the member's own share of it.
        def item(d: Debt) -> str:
            if len(d.owners) > 1:
                what = SHORT.get(d.id) or "loan"
                if len(own) == 1:
                    return f"their {share_noun(pc_of(d, m.member_id))} of the {what}"
                return f"{share_word(pc_of(d, m.member_id))} of the {what}"
            return f"their {OWN_SHORT.get(d.id) or name_shown(d)}"

        name = member_name(m)
        return f"{name} has none" if not own else f"{name}{APOSTROPHE}s are {list_words([item(d) for d in own])}"

    fixed = next((d for d in live if d.id in FIXED_UNTIL), None)
    fixed_words = (
        f" Interest left counts the {SHORT.get(fixed.id) or 'loan'} at {rate_text(fixed.rate)} after its "
        f"fixed rate ends on {day_label(FIXED_UNTIL[fixed.id], with_year=True)}, since the lender{APOSTROPHE}s "
        "variable rate is "
        "not known yet."
        if fixed is not None and fixed.rate is not None
        else ""
    )
    return ByMember(
        rows=tuple(rows),
        note=f"{'; '.join(theirs(m) for m in members)}. Each figure is rounded so the {number_word(len(members))} "
        f"members add to the household.{fixed_words}",
    )


def joint_loan(c: Ctx, joint: Debt, view: str) -> JointLoan:
    """In a member's view, the joint loan in words: whose, what is left in all and the view's share of it."""
    share = WIDE.multiply(joint.balance, weight(joint.owners, view))
    words = [share_word(o.share_pct) for o in joint.owners]
    each = f"{words[0]} to each" if all(w == words[0] for w in words) else "shared"
    what = SHORT.get(joint.id) or "loan"
    return JointLoan(
        title=f"The joint {what}",
        aside=each,
        text=f"The {what} is held by {whose_split(c.a, joint.owners)}: {money(joint.balance, joint.ccy)} is left in "
        f"all, and {view_owner(c.a, c.reader, view)} {share_noun(pc_of(joint, view))} is {money(share, joint.ccy)} "
        f"of it. The household{APOSTROPHE}s view shows it whole.",
    )


def compose_debts(a: AssetFigures, reader: Reader, view: str, currency: Currency) -> DebtsPage:  # noqa: C901, PLR0915 - the stub's own
    """The Debts page for `reader`, in `view` (the household when the reader has no tab for it), in `currency`
    (`buildDebts`)."""
    head = currency
    c = Ctx(a, reader, head)
    rates, today = a.figures.rates, c.today
    known = resolve_view(reader, view)
    who_words, owe = owe_words(c, known)
    debts = debts_in(a)
    mine = [d for d in debts if weight(d.owners, known) > 0]
    loans = [d for d in mine if d.is_loan]
    cards = [d for d in mine if not d.is_loan]

    def shown(d: Debt, ccy: Currency = head) -> Decimal:
        return in_head(WIDE.multiply(d.balance, weight(d.owners, known)), d.ccy, ccy, rates)

    def gbp(d: Debt) -> Decimal:
        return to_gbp(WIDE.multiply(d.balance, weight(d.owners, known)), d.ccy, rates)

    def on_each(total: Decimal, ccy: Currency) -> tuple[Decimal, ...]:
        """What the loans have of the `total` the view owes, then what the cards have: they add up to it (MA-488)."""
        return share_out([sum_of([shown(d, ccy) for d in items]) for items in (loans, cards)], total, ccy)

    total = owed_in(a.figures, known, head)
    # MA-446: the whole in the currency beside the page's, as the page would show it in that currency.
    alt = alt_of(head)
    alt_total = owed_in(a.figures, known, alt)
    on_loans, on_cards = on_each(total, head)
    what = " and ".join(
        p
        for p in (
            plural(len(loans), "loan") if loans else "",
            ("a card" if len(cards) == 1 else plural(len(cards), "card")) if cards else "",
        )
        if p
    )
    only_joint = known != HOUSEHOLD_VIEW and bool(mine) and all(len(d.owners) > 1 for d in mine)
    holdings = [d.holding for d in mine]
    who = "" if known == HOUSEHOLD_VIEW else f"{who_words} · "
    day = day_label(today)
    # MA-217 Q3 (the owner, 11 Dec 2026): never "Illustrative figures" on Debts either, so the records pages agree.
    if not mine:
        head_words = f"No debts on record · {day}"
    else:
        at_share = f", at {joint_share(a, reader, known, holdings)}" if only_joint else ""
        head_words = f"{who}{capital(what)}{at_share} · {day}"
    groups: list[DebtGroup] = []
    all_gbp = sum_of([gbp(d) for d in mine])
    if loans:
        ordered = sorted(loans, key=gbp, reverse=True)  # stable: ties keep their order
        rows = [row_of(c, d, known) for d in ordered]
        groups.append(debt_group("loans", ordered, rows, shown, gbp, all_gbp, on_loans, head))
    if cards:
        rows = [row_of(c, d, known) for d in cards]
        groups.append(debt_group("cards", cards, rows, shown, gbp, all_gbp, on_cards, head))

    live = [d for d in loans if d.balance > 0]
    month = today[:MONTH_TEXT]
    paying = [d for d in live if payment_in(d, month) > 0]
    terms = {d.id: Worked(d, weight(d.owners, known), loan_of(today, d)) for d in debts if d.is_loan and d.balance > 0}
    worked = [terms[d.id] for d in live]

    def pays(x: Holding) -> Decimal:
        loan = terms.get(x.record.record_id)
        return payment_in(loan.d, month) if loan is not None else ZERO

    def costs(x: Holding) -> Decimal:
        loan = terms.get(x.record.record_id)
        return loan.loan.interest_left if loan is not None else ZERO

    monthly, interest = (figure_in(a.figures, debts_of(a.figures), known, head, worth) for worth in (pays, costs))
    # A loan with no end on record never ends here: it is not the one the household is debt-free after, and while there
    # is one, no month is (MA-496).
    ending = sorted((x for x in worked if not x.loan.open), key=lambda x: x.loan.last_month)
    longest = ending[-1] if ending else None
    endless = [x for x in worked if x.loan.open]
    freed = longest if not endless else None
    # Words from the records (MA-380): the card by its name, the joint debts by theirs, each at the view's own share.
    if not cards or any(d.balance > 0 for d in cards):
        clear = ""
    elif len(cards) == 1:
        clear = f"; the {name_shown(cards[0])} is clear"
    else:
        clear = f"; the {number_word(len(cards))} cards are clear"
    joints = [] if known == HOUSEHOLD_VIEW else [d for d in mine if len(d.owners) > 1]
    joint_line = (
        ""
        if not joints
        else f" The joint {list_words([short_of(d) for d in joints])} at "
        f"{joint_share(a, reader, known, [d.holding for d in joints])}."
    )
    conversion = "Pounds in rupees" if head == "INR" else f"Rupees in {MONEY_WORDS[head][0]}"
    if only_joint:
        last = SHORT.get(longest.d.id if longest is not None else "") or "loan"
        whose = "yours" if known == reader.member.member_id else "theirs"
        line = (
            f"After the {last}{APOSTROPHE}s last payment, at {joint_share(a, reader, known, holdings)}. No other debt "
            f"is {whose}."
        )
    else:
        first = f"After each loan{APOSTROPHE}s last payment" if worked else "No loan is owed"
        line = f"{first}{clear}.{joint_line} {conversion} at {rate_pair_text(a)}."
    hero = SummaryHero(
        over=f"{owe} · Household" if known == HOUSEHOLD_VIEW else owe,
        aside=plural(len(mine), "debt"),
        total=fig(total, head),
        alt=fig(alt_total, alt),
        line=line,
        parts=(
            Stat(id="month", label="Each month", fig=fig(monthly, head), note=plural(len(paying), "loan")),
            Stat(id="interest", label="Interest left", fig=fig(interest, head), note=f"at today{APOSTROPHE}s rates"),
            Stat(
                id="free",
                label="Debt-free",
                text=month_year(f"{freed.loan.last_month}-01")
                if freed is not None
                else ("No end date" if total > 0 else "Today"),
                note=f"the {SHORT.get(freed.d.id) or name_shown(freed.d)} "
                f"{'is taken as cleared' if taken(freed) else 'ends'}"
                if freed is not None
                else ("no end is on record" if total > 0 else "nothing is owed"),
            ),
        ),
    )
    chart = runoff(c, debts, known, total, Whole(on_loans, on_each(alt_total, alt)[0]))
    if known == HOUSEHOLD_VIEW and len(members_of(a)) > 1:
        summary = DebtsSummary(
            hero=hero,
            runoff=chart,
            by_member=by_member(
                c, debts, live, (Column(amount_of, total), Column(pays, monthly), Column(costs, interest))
            ),
        )
    else:
        joint = next((d for d in mine if len(d.owners) > 1), None)
        summary = DebtsSummary(
            hero=hero, runoff=chart, joint=joint_loan(c, joint, known) if joint is not None else None
        )
    if cards:
        summary = summary.model_copy(update={"card": card_section(a, cards[0])})
    summary = summary.model_copy(update={"chart": debts_chart(c, mine, known, Whole(total, alt_total))})
    return DebtsPage(
        empty=not mine,
        head=head_words,
        admin=reader.member.writes,
        groups=tuple(groups),
        coming_up=coming_up(c, debts, known),
        summary=summary,
        currency=head,
        few=0 < len(mine) <= DEBT_FEW,
    )
