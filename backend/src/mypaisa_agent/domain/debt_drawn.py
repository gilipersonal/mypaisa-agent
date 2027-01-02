"""What the drawings of Debts are drawn from (MA-496, docs/backend/debts-page-design.md): the field `drawn` on the
page's document and on a debt's sheet. The range of what is owed, month by month, with every debt an island on its
chain; and one debt as its own mountain, a level one, one with no end, one that is cleared, or a card on its raft.

Names are snake_case here; the wire (`api/schemas/debt_drawn.py`) is the web's camelCase
(`web/src/lib/wealth/debt-drawn.ts`). An amount is a `Fig`. A length is a `Decimal` from 0 to 1 of a scale the document
names, to four places, and every one is decided on in `UNDRAWN` (`services/masking.py`): two lengths of one scale give
an amount away as surely as a figure does. No sentence holds an amount but as a `Bit`. What is on the document already
is pointed at by id, never repeated. The wealth maths composes it (`wealth/debt_drawn.py`, `wealth/debt_sheet_drawn.py`,
`wealth/debts_page.py`). Pure: no I/O."""

from decimal import Decimal
from typing import Annotated, Literal

from pydantic import Field

from mypaisa_agent.domain.assets import PartTone
from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.bits import Bit, DebtWhat, Form
from mypaisa_agent.domain.overview import Fig

DebtThing = Literal["mortgage", "home_loan", "car_loan", "personal_loan", "bnpl", "credit_card", "other"]
DebtHow = Literal["payments", "date", "payoff", "none", "revolving", "clear"]
LoanWay = Literal["repays", "level", "open", "clear"]
CardState = Literal["clear", "owed", "part", "credit", "none"]


class DebtEnd(DomainModel):
    """How a debt ends: by its payments, on its end date, on its planned payoff, or not on record; a card revolves, and
    a debt with nothing left is clear. `month` ("2027-03") and `label` ("Mar 2027") are both there or neither.
    `recorded` is the record's own end, only when it is another month. `lump` is cleared at once in that month, beyond
    its payment, and `frees` is what it gives back each month once it has ended."""

    how: DebtHow
    say: tuple[Bit, ...]
    month: str | None = None
    label: str | None = None
    recorded: str | None = None
    lump: Fig | None = None
    frees: Fig | None = None


# ---------- the page ----------


class DebtPay(DomainModel):
    """What a debt is paid each month, as the page's monthly total counts it; `own` the same in the debt's own currency
    when that is another."""

    fig: Fig
    own: Fig | None = None
    interest_only: bool = False


class DebtNext(DomainModel):
    """The day of the next payment or bill, and what it is called: its row in Coming up has the amount and the note."""

    day: str
    what: str


class DebtShare(DomainModel):
    """One owner's part of a joint debt, 0 to 1, from the record's owners."""

    id: str
    part: Decimal


class DebtOnPage(DomainModel):
    """One debt of the page. `size` is what is owed now on the page's one scale, `was` what was borrowed, and `lefts`
    what is left after each month of the run-off, to the month it ends, whose place in the run-off is `at`. `pct` is its
    part of all that is owed today, `after` what every debt after it in the list comes to. `what` it is, `where` it is
    kept ("GB") and the `form` of the home it bought are its picture's (MA-503); `held` is who it is with and no more,
    `by` without the place in its brackets, for the search (MA-502)."""

    id: str
    kind: DebtThing
    what: DebtWhat
    where: str
    form: Form | None = None
    title: str
    by: str | None = None
    held: str | None = None
    tone: PartTone
    owners: tuple[str, ...]
    who: str
    being_built: bool = False
    now: Fig
    size: Decimal
    was: Decimal | None = None
    pct: str | None = None
    after: Fig | None = None
    shares: tuple[DebtShare, ...] = ()
    lefts: tuple[Decimal, ...] = ()
    end: DebtEnd
    at: int | None = None
    pay: DebtPay | None = None
    next: DebtNext | None = None


class MonthEnds(DomainModel):
    """The debts that end in one month of the run-off, how many have ended by then, what they free each month and what
    is cleared at once."""

    at: int
    ids: tuple[str, ...]
    gone: int
    frees: Fig | None = None
    lump: Fig | None = None


class MonthLess(DomainModel):
    """How much less is owed after a month of the run-off than today."""

    less: Fig


class Rail(DomainModel):
    """A line of the scale: "each rail is £50,000"."""

    fig: Fig
    y: Decimal


class DebtType(DomainModel):
    """What the debts of one sort come to (MA-502): `count` of them, and what is owed on them together."""

    what: DebtWhat
    count: int
    fig: Fig


class DebtsDrawn(DomainModel):
    """The page: `debts` the largest first and a card that owes nothing last, `types` what each sort of them comes to,
    the largest first, `ends` one entry for each month in which something ends, `months` one for each of the run-off's,
    and `loans` how many loans are still owed."""

    today: str
    debts: tuple[DebtOnPage, ...]
    types: tuple[DebtType, ...] = ()
    ends: tuple[MonthEnds, ...] = ()
    months: tuple[MonthLess, ...] = ()
    loans: int
    rail: Rail | None = None
    rate_note: str | None = None


# ---------- one debt ----------


class LoanYear(DomainModel):
    """A calendar year's payments, in the debt's own currency. `made` of the `payments` have been, `paid` is `interest`
    and `off` together, and `over`, what was overpaid that year, is inside both. No `interest` without a rate."""

    year: int
    payments: int
    made: int
    paid: Fig
    off: Fig
    left: Fig
    off_y: Decimal
    left_y: Decimal
    interest: Fig | None = None
    interest_y: Decimal | None = None
    over: Fig | None = None


class LoanCut(DomainModel):
    """Everything paid from the loan's start to its end cut in four at one month; the four make one."""

    off: Decimal
    interest: Decimal
    interest_left: Decimal
    left: Decimal


class LoanPay(DomainModel):
    """One month's own payment (MA-505), as the payments list on the same page has it: `fig` without what was overpaid
    that month, which is `over`. `off` the loan and `interest` make `fig`, and are there only where the payments say
    what was interest. `off_y` and `interest_y` are the two as lengths of the loan's largest payment."""

    fig: Fig
    off: Fig | None = None
    interest: Fig | None = None
    over: Fig | None = None
    off_y: Decimal | None = None
    interest_y: Decimal | None = None


class LoanMonth(DomainModel):
    """A loan after one month's payment. `plan_y` is where its first plan stood and `below` how far under it the loan
    is. `n`, `paid`, `interest` and `off` are counted from `LoanDraw.since`; `interest_left` is the interest still to
    come, and `still` that with what is left. As shown, `off` and `interest` make `paid`. `pay` is that month's payment
    alone, none where nothing was paid."""

    month: str
    label: str
    left: Fig
    left_y: Decimal
    plan_y: Decimal | None = None
    below: Fig | None = None
    n: int | None = None
    paid: Fig | None = None
    interest: Fig | None = None
    off: Fig | None = None
    interest_left: Fig | None = None
    still: Fig | None = None
    cut: LoanCut | None = None
    pay: LoanPay | None = None


class SoFar(DomainModel):
    payments: int
    paid: Fig
    interest: Fig


class PlanEnd(DomainModel):
    month: str
    label: str


class LoanMark(DomainModel):
    """The day of a row of the sheet's events, by the row's id: "2028-06-30", or a month for a planned payoff."""

    id: str
    day: str


class LoanRead(DomainModel):
    """A day the balance was read, and what was left then."""

    day: str
    left: Fig
    left_y: Decimal


class LoanDraw(DomainModel):
    """A loan. `top` is what a length of 1 stands for: what was borrowed, what was sanctioned, or what is owed today, or
    the most its `reads` say when that is more.
    `so_far` is there only where the loan's terms lead to today's balance: a past worked out any other way would be made
    up. `to_come` counts its payments, `to_go` its months to the end, payments or none; `all` is everything paid from
    `since` to its end. `course` is how much of the scale one course of its rock stands for, `read` the day its balance
    is from, and `reads` its dated balances, soonest first, where its terms give no past and there are two or more
    (MA-505)."""

    kind: Literal["loan"] = "loan"
    way: LoanWay
    top: Fig
    top_is: Literal["borrowed", "sanctioned", "today"]
    left_y: Decimal
    off: Fig | None = None
    undrawn: Fig | None = None
    so_far: SoFar | None = None
    to_come: int
    to_go: int | None = None
    since: Literal["first", "today"] | None = None
    all: Fig | None = None
    years: tuple[LoanYear, ...] = ()
    months: tuple[LoanMonth, ...] = ()
    plan_end: PlanEnd | None = None
    marks: tuple[LoanMark, ...] = ()
    course: Decimal | None = None
    read: str | None = None
    reads: tuple[LoanRead, ...] = ()


class CardStatement(DomainModel):
    """A card's last statement: `days` from it to the day it is due, `minimum` and what is `left` of it as parts of it,
    and `paid_day` only from a dated payment, never the day it was due."""

    day: str
    fig: Fig
    due: str | None = None
    days: int | None = None
    minimum: Fig | None = None
    min_y: Decimal | None = None
    left: Fig | None = None
    left_y: Decimal | None = None
    paid_day: str | None = None


class CardNext(DomainModel):
    """The next statement's day; `late` once that day has come and there is no statement."""

    day: str
    due: str | None = None
    days: int | None = None
    late: bool = False


class CardDraw(DomainModel):
    kind: Literal["card"] = "card"
    state: CardState
    say: tuple[Bit, ...]
    statement: CardStatement | None = None
    next: CardNext | None = None


type DebtDraw = Annotated[LoanDraw | CardDraw, Field(discriminator="kind")]


class DebtDrawn(DomainModel):
    """One debt's own page: whose it is in words, what it is `on`, how it ends, and its drawing. `what`, `where` and
    `form` are its picture's, as on the page (MA-503). `on_id` is the record `on` names, where a press leads (MA-505);
    none for a reader who cannot open that one."""

    today: str
    kind: DebtThing
    what: DebtWhat
    where: str
    form: Form | None = None
    title: str
    by: str | None = None
    tone: PartTone
    who: str
    on: str | None = None
    on_id: str | None = None
    being_built: bool = False
    end: DebtEnd
    draw: DebtDraw
