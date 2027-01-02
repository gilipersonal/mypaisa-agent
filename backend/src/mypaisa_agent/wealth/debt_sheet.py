"""One debt's sheet (MA-447): a port of `web/src/lib/stub/debts.ts` `buildDebtSheet`, function for function and word for
word. A loan with its terms on record (its principal and first payment) is drawn against its plan: its balance as paid
and the schedule ahead, its terms, and for a rupee loan its interest and principal by year and the prepayment
what-ifs; a loan the records hold with no history is what is left, its payment and rate, and when it ends; a card is its
last statement. Each with its events and its files.

**Where it differs from the stub, on purpose:** every figure is a `Decimal` from the records, rounded once where it is
shown (`wealth/debts.py`); a correction in place is written by its own route (MA-459, `services/corrections.py`), which
answers who made it and when, so no sheet here says "after the correction" or carries the stub's `saved` note; a debt
is shown to everyone, viewers included (Arun, 20 Dec 2026); and a loan its planned payoff clears says so, one that ends
after its plan is not said to be on it, and months no one recorded are read from the schedule (MA-480). An id with no
debt on record (an asset's, a deleted record's, or none) is the `missing` sheet, never "Illustrative figures" (MA-217
Q3). The words the stub picks by household-v5 record id are ported as they are (D3). Every sheet but the missing one
has its key details just above Files (MA-452, `wealth/key_details.py`): a debt keeps no files yet, so its Read from is
Not applicable. Pure."""

from collections.abc import Sequence
from decimal import Decimal
from typing import NamedTuple

from mypaisa_agent.domain.asset_sheet import (
    ChartSection,
    EventsSection,
    FileRow,
    FilesSection,
    History,
    HistoryFrom,
    HistoryRow,
    KeyDetail,
    KeyDetailsSection,
    LegendItem,
    LineChart,
    SingleSection,
    StatsSection,
)
from mypaisa_agent.domain.assets import AssetFigures, Bit, DatedChip, DatedRow, RecChip, Stat
from mypaisa_agent.domain.debt_sheet import BarsSection, BarYear, DebtSection, DebtSheet, WhatIf, WhatIfsSection
from mypaisa_agent.domain.home import Holding, HouseholdFigures, Reader
from mypaisa_agent.domain.kinds import Side
from mypaisa_agent.domain.members import Role
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import RecordEdit
from mypaisa_agent.wealth.asset_sheet import lock_line
from mypaisa_agent.wealth.assets import COUNTRY_WORD, fig, whose_split
from mypaisa_agent.wealth.charts import Axis, dot, points, x_ticks, y_ticks
from mypaisa_agent.wealth.debts import (
    ASKS,
    CARD_KIND,
    FIXED_UNTIL,
    MONTH_TEXT,
    MORTGAGE_KIND,
    Debt,
    Loan,
    Over,
    PaidSince,
    Statement,
    asked_about,
    capital,
    card_section,
    day_label,
    debt_of,
    due_said,
    end_day,
    ends_words,
    first_owner,
    has_gone,
    is_clear,
    is_closed,
    loan_of,
    money,
    month_name,
    month_year,
    name_shown,
    next_said,
    next_statement,
    not_in_yet,
    number_word,
    ordinal,
    over_of,
    overpaid_in,
    paid_in_full,
    paid_since,
    parts,
    payment_day_of,
    payment_in,
    payoff_gone,
    rate_digits,
    rate_text,
    regular_of,
    uncapital,
)
from mypaisa_agent.wealth.deposits import add_months, months_from
from mypaisa_agent.wealth.history import history_of_rows
from mypaisa_agent.wealth.key_details import before_files, key_details
from mypaisa_agent.wealth.loans import Payment, payment_for, schedule
from mypaisa_agent.wealth.money_text import format_money
from mypaisa_agent.wealth.parts import beside_fig
from mypaisa_agent.wealth.record_words import kind_word
from mypaisa_agent.wealth.rounding import ONE, WIDE, ZERO, js_round, ratio, sum_of
from mypaisa_agent.wealth.rows import money_attr, name_of, text_attr
from mypaisa_agent.wealth.totals import assets_of
from mypaisa_agent.wealth.words import day_of, list_words, plural

NOT_FOUND = "Not found"
APOSTROPHE = "\u2019"
HDFC_FILES = "1 file"
LONG_SPAN = 12  # past twelve years the balance's axis marks every fifth year
EVERY_FIFTH = 5
NEAR_YEARS = 3  # an end within three years is written to the day
MILLION = Decimal(1_000_000)
LAKH = Decimal(100_000)
SMALL_STEP = Decimal(5000)
FIVE = Decimal(5)
FOUR_STATS = 4
ONE_BALANCE = "One balance on record"  # the note of a loan its terms give no line of
PLANNED_PAYOFF = "the planned payoff"
RAN = "a month, while it ran"  # the payment of a loan that is over
OF_INTEREST = frozenset({"interest", "paid"})  # what a loan's sheet says of its interest, known only with a rate
UNRATED = " No rate is on record, so no interest is counted."
RATE_SAVES = (
    "Save writes a correction with its audit row. The end date and the interest left follow from the rate; the "
    "{what} stays as recorded."
)


def rate_edit(d: Debt, what: str) -> RecordEdit:
    """The rate as an admin corrects it in place: a percentage a year."""
    return RecordEdit(
        record_id=d.id,
        field="rate",
        kind="rate",
        label="Rate, a year",
        current=rate_digits(d.rate or ZERO),
        unit="%",
        note=RATE_SAVES.format(what=what),
    )


class SheetCtx(NamedTuple):
    """One sheet's reading: the household, who reads it, and the currency at the head."""

    a: AssetFigures
    reader: Reader
    head: Currency

    @property
    def admin(self) -> bool:
        return self.reader.member.writes

    @property
    def today(self) -> str:
        return self.a.figures.today.isoformat()

    def asset(self, record_id: str) -> Holding | None:
        return next((h for h in assets_of(self.a.figures) if h.record.record_id == record_id), None)


def beside_text(c: SheetCtx, n: Decimal, ccy: Currency) -> str:
    """ " · ₹1,60,452", an amount in the head's currency after a record's own, when they differ."""
    beside = beside_fig(n, ccy, c.head, c.a.figures.rates)
    return f" · {format_money(beside.amount, c.head, whole=True)}" if beside is not None else ""


class Built(NamedTuple):
    """What a debt's builder gives the sheet: its line, chips, sections and the line under its title."""

    line: str
    chips: tuple[RecChip, ...]
    sections: tuple[DebtSection, ...]
    sub: str


def linked_ids(d: Debt) -> list[str]:
    """The records a debt is drawn against, from its `linked` text: ids split at commas (`linkedIds`)."""
    return [x.strip() for x in (d.text("linked") or "").split(",") if x.strip()]


def asset_under(h: HouseholdFigures, d: Debt) -> Holding | None:
    """The asset a debt is held against: the first of those it is linked to, or a mortgage's home."""
    ids = linked_ids(d)
    return next(
        (
            x
            for x in assets_of(h)
            if x.record.record_id in ids or (d.kind == MORTGAGE_KIND and x.record.record_id == "home")
        ),
        None,
    )


def on_words(c: SheetCtx, d: Debt) -> str:
    """The asset a loan is on, in words: "On the Pune flat", "On Flat, Pune" (`onWords`)."""
    linked = asset_under(c.a.figures, d)
    if linked is None:
        return ""
    return "On the Pune flat" if linked.record.record_id == "pune" else f"On {name_of(linked)}"


def joined(*items: str) -> str:
    return " · ".join(x for x in items if x)


# ---------- a loan with its terms: its balance against its plan ----------


def left_over(d: Debt, loan: Loan) -> bool:
    """Whether its payments leave a sum its end date asks for at once: it ends then by money still to be found, and not
    because it was paid sooner than its plan."""
    if d.ends is None or not loan.amortises:
        return False

    def pay(month: str) -> Decimal:
        return payment_in(d, month)

    rest = schedule(d.balance, d.fraction, pay, loan.next, None, d.ends[:MONTH_TEXT])
    if not rest:  # nothing is left to pay
        return False
    last = rest[-1]
    return WIDE.subtract(WIDE.add(last.interest, last.principal), payment_in(d, last.month)) >= ONE


def interest_paid(d: Debt, loan: Loan) -> Decimal:
    """The interest in the payments on record. Where they lead to the balance it is all that was paid less what is
    repaid, each as it is shown, as the loan's drawing and the list of its payments have them."""
    paid = loan.as_paid
    if d.principal is None or not paid or abs(WIDE.subtract(paid[-1].balance, d.balance)) > ONE:
        return loan.interest_paid
    came_to = js_round(sum_of([WIDE.add(p.interest, p.principal) for p in paid]))
    return max(WIDE.subtract(came_to, WIDE.subtract(js_round(d.principal), js_round(d.balance))), ZERO)


def balance_chart(d: Debt, loan: Loan, today: str) -> LineChart:
    """The balance as paid against the plan (`balanceChart`): with an overpayment, the original plan to its end;
    otherwise the schedule ahead from the next payment, of which one that is over, or that its payments do not clear,
    has none."""
    overpaid, over = bool(d.overpaid), is_clear(d) or loan.open
    plan_end = loan.plan[-1].month if loan.plan else loan.last_month
    now = max(loan.as_paid[-1].month if loan.as_paid else loan.first, add_months(loan.next, -1))
    to = plan_end if overpaid else (now if over else loan.last_month)
    principal = d.principal if d.principal is not None else d.balance
    axis = Axis(day_of(f"{loan.first}-01"), day_of(f"{to}-01"), ZERO, principal)

    def at(p: Payment) -> tuple[str, Decimal]:
        return f"{p.month}-01", p.balance

    past = [(f"{loan.first}-01", principal), *(at(p) for p in loan.as_paid)]
    ahead = (
        [(f"{loan.first}-01", principal), *(at(p) for p in loan.plan)]
        if overpaid
        else [(f"{loan.next}-01", d.balance), *(at(p) for p in loan.left)]
    )
    inr = d.ccy == "INR"
    first_year, last_year = int(loan.first[:4]), int(to[:4])
    span = last_year - first_year
    every = EVERY_FIFTH if span > LONG_SPAN else 1
    xs = [(f"{loan.first}-01", str(first_year) if span > LONG_SPAN and inr else month_year(f"{loan.first}-01"))]
    y = first_year + every
    while y < last_year - (2 if every > 1 else 0):
        label = str(js_round(WIDE.divide(Decimal(y), FIVE)) * FIVE) if inr else str(y)
        xs.append((f"{label}-01-01", label))
        y += every
    xs.append((f"{to}-01", to[:4] if span > LONG_SPAN and inr else month_year(f"{to}-01")))
    step = MILLION if principal > MILLION else (LAKH if principal > LAKH else SMALL_STEP)
    ys: list[Decimal] = []
    v = step
    while v < principal:
        ys.append(v)
        v = WIDE.add(v, step)
    if now > (loan.as_paid[-1].month if loan.as_paid else loan.first):
        # payments since the last on record: the line runs on to today's balance (MA-480)
        past.append((f"{now}-01", d.balance))
    if overpaid:
        day, amount = d.overpaid[0]
        legend = (
            LegendItem(
                key="line", text=f"Balance, as paid, with the {money(amount, d.ccy)} overpaid in {month_year(day)}"
            ),
            LegendItem(key="dash", text=f"The original plan, to {month_year(f'{plan_end}-01')}"),
        )
    elif inr:
        legend = (LegendItem(key="line", text="Balance, as paid"), LegendItem(key="dash", text="The original plan"))
    else:
        legend = (LegendItem(key="line", text="Paid down"), LegendItem(key="dash", text="The schedule ahead"))
    alone = over and not overpaid
    del today  # the stub's `h.today` stands in only for an overpayment with no day, which the records never hold
    return LineChart(
        kind="line",
        value=points(axis, past),
        dashed=None if alone else points(axis, ahead),
        ys=y_ticks(axis, ys, d.ccy),
        scale_right=True,
        xs=x_ticks(axis, xs),
        dots=(dot(axis, f"{now}-01", d.balance, fig(d.balance, d.ccy), "Now "),),
        legend=legend[:1] if alone else legend,
        aria=f"The balance from {month_year(f'{loan.first}-01')}, as paid, {'to' if alone else 'against the plan to'} "
        f"{month_year(f'{to}-01')}",
    )


class YearSums(NamedTuple):
    """A calendar year's EMIs: the year, the interest and principal they pay, and how many there are."""

    y: str
    interest: Decimal
    principal: Decimal
    n: int


def by_year(d: Debt, loan: Loan, today: str) -> BarsSection:
    """Interest and principal by calendar year, the years ahead faded (`byYear`); a month no one has recorded is from
    the schedule, as the months ahead are (MA-480)."""
    full = (*loan.past, *loan.left)
    years = list(dict.fromkeys(p.month[:4] for p in full))
    sums: list[YearSums] = []
    for y in years:
        ps = [p for p in full if p.month.startswith(y)]
        sums.append(YearSums(y, sum_of([p.interest for p in ps]), sum_of([p.principal for p in ps]), len(ps)))
    tall = max((WIDE.add(s.interest, s.principal) for s in sums), default=ZERO)
    this_year = today[:4]
    first = years[0] if years else this_year
    last_y = years[-1] if years else this_year
    bars = tuple(
        BarYear(
            label=s.y,
            interest=ratio(s.interest, tall),
            principal=ratio(s.principal, tall),
            ahead=s.y > this_year,
            now=s.y == this_year,
            tick=s.y in {first, last_y, this_year} or (int(s.y) % 5 == 0 and abs(int(s.y) - int(this_year)) > 2),  # noqa: PLR2004
        )
        for s in sums
    )
    now = next((s for s in sums if s.y == this_year), None)
    ahead = [parts(f"{p.month}-01").month for p in full[len(loan.as_paid) :] if p.month.startswith(this_year)]
    stats: tuple[Stat, ...] = (
        (
            Stat(
                id="interest",
                label=f"{this_year}, interest",
                fig=fig(now.interest, d.ccy),
                note=f"{list_words(ahead)} from the schedule" if ahead else "all paid",
            ),
            Stat(
                id="principal",
                label=f"{this_year}, principal",
                fig=fig(now.principal, d.ccy),
                note=plural(now.n, "EMI"),
            ),
        )
        if now is not None
        else ()
    )
    first_n = sums[0].n if sums else 0
    last_n = sums[-1].n if sums else 0
    turn = next((s.y for s in sums if s.principal > s.interest), None)
    return BarsSection(
        kind="bars",
        title="Interest and principal, by year",
        aside="faded: the schedule ahead",
        years=bars,
        stats=stats,
        note=f"Calendar years, {first} to {last_y}: {first} has {number_word(first_n)} EMIs and {last_y} "
        f"{number_word(last_n)}, the last on {day_label(end_day(d, loan.last_month), with_year=True)}. Early EMIs are "
        "mostly "
        f"interest{f'; from {turn} most of each EMI repays the loan' if turn else ''}.",
    )


def what_ifs(c: SheetCtx, d: Debt, loan: Loan) -> WhatIfsSection | None:
    """Prepay: what if (`whatIfs`): the NRE savings with the next EMI, shortening the term or lowering the EMI, and the
    SBI deposit when it matures. None for a loan with nothing left to pay, and none in its last month (MA-459): the next
    EMI clears it, so there is no balance after it to prepay and no EMI to lower. A planned payoff still clears whatever
    a prepayment leaves, so no EMI is worked out to reach it (MA-480). Each month pays its own EMI, and a loan whose EMI
    changed ends when the page says it does; one lower EMI is offered it only below every EMI still to come (MA-482).
    None for a viewer: each row says what a member's savings or deposit holds, and a viewer reads what is owed alone
    (MA-396)."""
    if c.reader.member.role is Role.VIEWER:
        return None
    nre, fd = c.asset("nre"), c.asset("sbi_fd")
    r = d.fraction

    def pay(month: str) -> Decimal:
        return payment_in(d, month)

    if not loan.left:
        return None
    after_next = loan.left[0].balance
    next_month = add_months(loan.next, 1)
    clear_by = loan.last_month if loan.by_payoff or d.payment_change is not None else None
    rest = schedule(after_next, r, pay, next_month, None, clear_by)
    if not rest:
        return None
    base = sum_of([p.interest for p in rest])
    emis = {pay(p.month) for p in rest}
    emi_word = "EMI" if len(emis) == 1 else "EMIs"
    rows: list[WhatIf] = []
    next_day = end_day(d, loan.next)
    if nre is not None:
        lump = nre.state.value.amount
        shorter = schedule(WIDE.subtract(after_next, lump), r, pay, next_month, None, clear_by)
        ends = shorter[-1].month if shorter else next_month
        sooner = len(rest) - len(shorter)
        rows.append(
            WhatIf(
                id="nre",
                icon="piggy-bank",
                title=f"Put in the NRE savings, {money(lump, d.ccy)}, with {month_name(next_day)}{APOSTROPHE}s EMI",
                note=f"Paid after the {day_label(next_day)} EMI, when the balance is {money(after_next, d.ccy)}: ends "
                f"{month_year(f'{ends}-01')}, {plural(sooner, 'month')} sooner, at the same {emi_word}",
                saves=f"Saves {money(WIDE.subtract(base, sum_of([p.interest for p in shorter])), d.ccy)} in interest",
            )
        )
    if nre is not None and not loan.by_payoff:
        lump = nre.state.value.amount
        lower = payment_for(WIDE.subtract(after_next, lump), r, len(rest))
        if d.payment_change is None or lower < min(emis):
            kept = schedule(WIDE.subtract(after_next, lump), r, lower, next_month)
            rows.append(
                WhatIf(
                    id="lower",
                    icon="trending-down",
                    title=f"The same {money(lump, d.ccy)}, keeping {month_year(f'{loan.last_month}-01')}",
                    note=f"The EMI falls to {money(lower, d.ccy)} instead",
                    saves=f"Saves {money(WIDE.subtract(base, sum_of([p.interest for p in kept])), d.ccy)} in interest",
                )
            )
    matures = text_attr(fd, "maturity_date") if fd is not None else None
    at_maturity = money_attr(fd, "at_maturity") if fd is not None else None
    if fd is not None and matures and at_maturity is not None:
        k = next((i for i, p in enumerate(rest) if end_day(d, p.month) >= matures), -1)
        before = k - 1 if k >= 0 and end_day(d, rest[k].month) > matures else k
        paid_by = len(rest) - 1 if k == -1 else before
        balance = rest[paid_by].balance if 0 <= paid_by < len(rest) else ZERO
        left = WIDE.subtract(at_maturity, balance)
        saved = sum_of([p.interest for p in rest[paid_by + 1 :]])
        rows.append(
            WhatIf(
                id="fd",
                icon="landmark",
                title=f"Put in the SBI FD{APOSTROPHE}s {money(at_maturity, d.ccy)} when it matures",
                note=f"{day_label(matures, with_year=True)}: clears the loan, "
                f"{plural(len(rest) - paid_by - 1, 'month')} sooner, "
                f"with {money(left, d.ccy)} of the FD left over",
                saves=f"Saves {money(saved, d.ccy)} in interest",
            )
        )
    who = first_owner(c.a, d, "an admin")
    return WhatIfsSection(
        kind="whatifs",
        title="Prepay: what if",
        aside=f"the engine{APOSTROPHE}s, from the loan{APOSTROPHE}s terms",
        rows=tuple(rows),
        note=f"What-ifs only: nothing changes unless {who} says so in the chat. A prepayment shortens the term unless "
        f"they ask for a lower EMI, India{APOSTROPHE}s default; no prepayment charge is assumed. The FD{APOSTROPHE}s "
        "own outcome is still to be asked.",
    )


# ---------- a loan the records hold with no history ----------


def payoff_row(today: str, d: Debt, payoff: str) -> DatedRow:
    """A loan's planned payoff, a month, among its events: to come, or gone by with money still owed."""
    if payoff_gone(today, d):
        note, text = "its month has gone and the loan is still owed; no new one is on record", "passed"
    else:
        note = "what is left is cleared then; on the Projection as a milestone"
        text = "this month" if payoff[:MONTH_TEXT] == today[:MONTH_TEXT] else "to come"
    return DatedRow(
        id="payoff", icon="calendar-range", title=f"Planned payoff · {month_year(payoff)}", note=note, text=text
    )


class End(NamedTuple):
    """How a loan's sheet says when it ends: its chip, its line under the title, and its figure, None where there is
    nothing to say."""

    chip: RecChip
    sub: str
    stat: Stat | None


def ends_stat(text: str, note: str, label: str = "Ends") -> Stat:
    return Stat(id="ends", label=label, text=text, note=note)


def over_end(d: Debt, over: Over) -> End:
    """The end of a loan that is over: when it was paid off or closed, where its record gives a month."""
    note = "nothing more is due on it" if is_closed(d) else "with its last payment"
    return End(
        chip=RecChip(tone="neutral" if is_closed(d) else "add", icon="circle-check", text=over.text),
        sub=over.text,
        stat=None if over.month is None else ends_stat(over.month, note, over.word),
    )


def autopay_words(d: Debt) -> str:
    return "autopay" if d.autopay else "not autopay"


def end_said(today: str, d: Debt, loan: Loan, note: str, day: str | None = None) -> End:
    """When a loan ends, the same in every place its sheet says it; `note` is how it gets there by its payments, or
    why it does not, and `day` its last payment's, for the chip. An end nobody recorded is not promised: a planned
    payoff that has gone is said to have, and the month taken for it is said to be taken."""
    over = over_of(today, d)
    if over is not None:
        return over_end(d, over)

    def calendar(text: str) -> RecChip:
        return RecChip(tone="neutral", icon="calendar", text=text)

    if loan.open:
        if d.ends is None:
            return End(calendar("No end on record"), "", ends_stat("Not on record", note))
        text = capital(ends_words(today, d))
        gone = ", which has gone" if has_gone(today, d.ends) else ""
        return End(calendar(text), text, ends_stat(month_year(d.ends), f"its end date on record{gone}"))
    label, planned = month_year(loan.last_month), month_year(d.planned_payoff or loan.last_month)
    if not loan.by_payoff or planned == label:
        return End(calendar(f"Ends {day or label}"), f"Ends {label}", ends_stat(label, note))
    stat = ends_stat(label, f"taken as cleared; planned for {planned}")
    if not payoff_gone(today, d):
        return End(calendar(f"Planned payoff {planned}"), f"Planned payoff {planned}", stat)
    text = f"Planned payoff {planned} has passed"
    return End(RecChip(tone="pause", icon="clock", text=text), text, stat)


def undated_sections(c: SheetCtx, d: Debt) -> Built:  # noqa: C901, PLR0912, PLR0915 - the stub's own
    """A loan the records hold with no history (MA-380: household-v5's own loans, a balance from the last statement):
    what is left, its payment and rate where they are on record, and when it ends: by its schedule, on its planned
    payoff, or not on record (`undatedSections`)."""
    loan = loan_of(c.today, d)
    inr = d.ccy == "INR"
    pay = payment_in(d, loan.next)
    next_day = end_day(d, loan.next)
    over = over_of(c.today, d)
    if loan.open:
        ends_note = "its payment does not clear it" if pay > 0 else "no payment or payoff on record"
    elif loan.by_payoff:
        ends_note = PLANNED_PAYOFF
    else:
        ends_note = f"after {plural(len(loan.left), 'payment')}"
    end = end_said(c.today, d, loan, ends_note)
    stats: list[Stat] = []
    if pay > 0:
        change = d.payment_change
        since = (
            f"from {month_year(f'{change.start}-01')}"
            if change is not None and loan.next >= change.start
            else "a month"
        )
        stats.append(
            Stat(
                id="payment",
                label="EMI" if inr else "Payment",
                fig=fig(pay, d.ccy),
                note=RAN if over else f"{since}{beside_text(c, pay, d.ccy)} · {autopay_words(d)}",
            )
        )
    if d.rate is not None:
        stats.append(
            Stat(
                id="rate",
                label="Rate",
                text=rate_text(d.rate),
                note="a year" if over or loan.open or loan.amortises else "interest only, until it is paid off",
                edit=rate_edit(d, "payment") if c.admin else None,
            )
        )
    sanctioned = money_attr(d.holding, "sanctioned")
    if sanctioned is not None and over is None:
        stats.append(
            Stat(
                id="sanctioned",
                label="Sanctioned",
                fig=fig(sanctioned, d.ccy),
                note=f"{money(d.balance, d.ccy)} drawn so far",
            )
        )
    if end.stat is not None:
        stats.append(end.stat)
    if (d.rate or ZERO) > 0 and not loan.open and over is None:
        stats.append(
            Stat(
                id="interest",
                label="Interest left",
                fig=fig(loan.interest_left, d.ccy),
                note=f"at {rate_text(d.rate or ZERO)}",
            )
        )
    events: list[DatedRow] = []
    if pay > 0 and over is None:
        events.append(
            DatedRow(
                id="next",
                icon="calendar-clock" if d.autopay else "bell",
                title=f"Next: {day_label(next_day)}",
                note="autopay"
                if d.autopay
                else f"MyPaisa asks: was {month_name(next_day)}{APOSTROPHE}s {'EMI' if inr else 'payment'} paid?",
                chip=DatedChip(tone="info", text="Next" if d.autopay else "Due"),
                fig=fig(pay, d.ccy),
            )
        )
    if d.planned_payoff and over is None:
        events.append(payoff_row(c.today, d, d.planned_payoff))
    estimate = d.holding.state.attrs.get("estimate") is True
    basis = d.text("estimate_basis")
    said = [
        x
        for x in (
            d.text("rate_note"),
            f"an estimate: {basis or 'the last figure on record'}" if estimate else d.text("value_note"),
        )
        if x
    ]
    on = on_words(c, d)
    rate_said = f" at {rate_text(d.rate)}" if d.rate is not None else ""
    pay_said = f", {money(pay, d.ccy)} a month" if pay > 0 else ""
    if over is not None:
        left = "was the last figure on record" if d.balance > 0 else "left to pay"
        lead = f"{money(d.balance, d.ccy)} {left}. {over.text}."
    else:
        lead = f"{money(d.balance, d.ccy)} left to pay{rate_said}{pay_said}."
        if d.ends is not None and loan.open:
            lead += (
                f" Its record says it {'was to end' if has_gone(c.today, d.ends) else 'ends'} in {month_year(d.ends)}; "
                "how it gets paid off is not on record."
            )
    aside = "tap the rate to correct it" if c.admin and d.rate is not None else "as recorded"
    sections: list[DebtSection] = []
    if over is None:
        sections.append(
            SingleSection(
                kind="single",
                title=ONE_BALANCE,
                text="A line needs two. The chart starts with the next statement.",
            )
        )
    if stats:
        cols = 4 if len(stats) == FOUR_STATS else 3
        sections.append(StatsSection(kind="stats", title="The loan", aside=aside, cols=cols, stats=tuple(stats)))
    if events:
        sections.append(
            EventsSection(kind="events", title="Events", aside=plural(len(events), "event"), rows=tuple(events))
        )
    sections.append(
        FilesSection(
            kind="files",
            aside="none yet",
            rows=(),
            empty="No files yet. A loan statement sent in the chat is kept with this record, and opens from here.",
        )
    )
    chips = [end.chip]
    if estimate:
        chips.append(RecChip(tone="pause", icon="circle-question-mark", text="An estimate"))
    return Built(
        line=" ".join([lead, *(f"{capital(x)}." for x in said)]),
        chips=tuple(chips),
        sections=tuple(sections),
        sub=joined(on, uncapital(end.sub) if on else end.sub),
    )


# ---------- a loan with its terms ----------


def loan_history(d: Debt, loan: Loan, terms: str) -> History | None:
    """Every payment made, newest first, an overpayment on its own day, and the terms they were worked out from: no
    payment of a loan is read one by one (MA-464). What they come to is the exact payments added up, then rounded, and
    a year is what its last payment brings that to less what the year before left it at, so the years make the whole
    and both are the drawing's (MA-496)."""
    word = "EMI" if d.ccy == "INR" else "Payment"
    lumps: dict[str, list[tuple[str, Decimal]]] = {}
    for day, amount in d.overpaid:
        lumps.setdefault(day[:7], []).append((day, amount))
    over = overpaid_in(d)
    paid: list[tuple[str, str, Decimal]] = []
    for p in loan.as_paid:
        paid += [(day, "Overpaid", amount) for day, amount in lumps.get(p.month, ())]
        paid.append((end_day(d, p.month), word, regular_of(p, over.get(p.month, ZERO))))
    paid.sort(key=lambda x: x[0], reverse=True)
    n = plural(len(loan.as_paid), "EMI" if word == "EMI" else "payment")

    rows: list[HistoryRow] = []
    by_then: dict[str, tuple[Decimal, Decimal]] = {}  # what had been paid before each row, and with it
    so_far = ZERO
    for i, (day, what, amount) in reversed(list(enumerate(paid))):
        same = sum(1 for x in paid[i + 1 :] if x[:2] == (day, what))
        row = HistoryRow(
            id=f"{day}.{what.lower()}{f'.{same + 1}' if same else ''}",
            day=day_label(day),
            on=day_label(day, with_year=True),
            what=what,
            fig=fig(amount, d.ccy),
        )
        before, so_far = so_far, WIDE.add(so_far, amount)
        by_then[row.id] = before, so_far
        rows.insert(0, row)

    def came_to(of: Sequence[HistoryRow]) -> tuple[Bit, ...]:
        before, after = by_then[of[-1].id][0], by_then[of[0].id][1]
        return (Bit(fig=fig(WIDE.subtract(js_round(after), js_round(before)), d.ccy)), Bit(text=" paid"))

    if not rows:
        return None
    return history_of_rows(
        rows,
        open_label=f"Show all {n}",
        title=f"Every {'EMI' if word == 'EMI' else 'payment'}",
        sub=(Bit(text=f"{n}: "), *came_to(rows)),
        said=came_to,
        worked=HistoryFrom(
            title=f"Worked out from the loan{APOSTROPHE}s terms",
            text=(Bit(fig=fig(d.principal or ZERO, d.ccy), strong=True), Bit(text=f" {terms}")),
        ),
    )


def loan_sections(c: SheetCtx, d: Debt) -> Built:  # noqa: C901, PLR0912, PLR0915 - the stub's own  # noqa: PLR0915 - the stub's own
    """A loan with its principal and first payment on record (`loanSections`): its balance against its plan, its
    terms, and for a rupee loan its years and its what-ifs; its events and files. A payment it shows is its own month's,
    since a loan's payment may change (MA-482). With no rate on record it says none, and nothing of its interest: "0%"
    is a rate somebody recorded (MA-505)."""
    if d.first_payment is None or d.principal is None:
        return undated_sections(c, d)
    loan = loan_of(c.today, d)
    inr = d.ccy == "INR"
    pay = payment_in(d, loan.next)
    made = d.payments_made or 0
    term = d.term_months if d.term_months is not None else len(loan.plan)
    years = int(js_round(WIDE.divide(Decimal(term), Decimal(12))))
    first_day = end_day(d, loan.first)
    ends = end_day(d, loan.last_month)
    rated = d.rate is not None
    at_rate = "" if d.rate is None else f"at {rate_text(d.rate)} "
    aside_words = "tap the rate to correct it" if c.admin and rated else "as recorded"
    over, taken = over_of(c.today, d), loan.by_payoff and d.planned_payoff != loan.last_month
    fixed = FIXED_UNTIL.get(d.id) if over is None else None
    near = ends <= f"{int(c.today[:4]) + NEAR_YEARS}{c.today[4:]}"
    if loan.open:
        ends_note = "its payment does not clear it, and no payoff is on record"
    elif fixed:
        plan_end = loan.plan[-1].month if loan.plan else loan.last_month
        ends_note = f"the plan said {month_year(f'{plan_end}-01')}"
    elif loan.by_payoff:
        ends_note = PLANNED_PAYOFF
    else:
        nth = ordinal(months_from(loan.first, loan.next) + len(loan.left))
        ends_note = f"the {nth} {'EMI' if inr else 'payment'}, {day_label(ends, with_year=True)}"
    end = end_said(c.today, d, loan, ends_note, day_label(ends, with_year=True) if near else None)
    stats: list[Stat] = [
        Stat(
            id="payment",
            label="EMI" if inr else "Payment",
            fig=fig(pay, d.ccy),
            note=RAN
            if over
            else f"on the {ordinal(payment_day_of(d))}{beside_text(c, pay, d.ccy)} · {autopay_words(d)}",
        ),
    ]
    if d.rate is not None:
        stats.append(
            Stat(
                id="rate",
                label="Rate",
                text=rate_text(d.rate),
                note=f"fixed until {day_label(fixed, with_year=True)}" if fixed else ("a year" if inr else "fixed"),
                edit=rate_edit(d, "EMI") if c.admin else None,
            )
        )
    ends_shown = () if end.stat is None else (end.stat,)
    if over is not None or loan.open:
        stats += ends_shown
    elif fixed:
        stats += [
            Stat(id="then", label="Then", text="Variable", note=f"the lender{APOSTROPHE}s rate, not known yet"),
            *ends_shown,
            Stat(
                id="below",
                label="Below plan",
                fig=fig(WIDE.subtract(loan.plan_balance, d.balance), d.ccy),
                note="than the original schedule",
            ),
            Stat(
                id="interest",
                label="Interest left",
                fig=fig(loan.interest_left, d.ccy),
                note=f"{at_rate}throughout",
            ),
        ]
    elif inr:
        stats += [
            *ends_shown,
            Stat(
                id="interest",
                label="Interest left",
                fig=fig(loan.interest_left, d.ccy),
                note=f"{at_rate.rstrip()}{beside_text(c, loan.interest_left, d.ccy)}",
            ),
            Stat(
                id="paid",
                label="Interest paid",
                fig=fig(interest_paid(d, loan), d.ccy),
                note=f"since {month_year(first_day)}",
            ),
            Stat(
                id="repaid",
                label="Repaid",
                fig=fig(WIDE.subtract(d.principal, d.balance), d.ccy),
                note=f"of {money(d.principal, d.ccy)}",
            ),
        ]
    elif taken:  # its end is only taken, so nothing is said to be free from then
        stats += [
            *ends_shown,
            Stat(
                id="interest",
                label="Interest left",
                fig=fig(loan.interest_left, d.ccy),
                note=f"if it is cleared in {month_year(ends)}",
            ),
        ]
    else:
        stats += [
            Stat(
                id="interest",
                label="Interest left",
                fig=fig(loan.interest_left, d.ccy),
                note=f"over {plural(len(loan.left), 'payment')}",
            ),
            Stat(
                id="frees",
                label="Then frees",
                fig=fig(payment_in(d, loan.last_month), d.ccy),
                note=f"a month, from {month_year(f'{add_months(loan.last_month, 1)}-01')}",
            ),
        ]
    if not rated:
        stats = [s for s in stats if s.id not in OF_INTEREST]
    overpaid = d.overpaid[0] if d.overpaid else None
    terms = f"{at_rate}over {plural(years, 'year')}"
    borrowed = f"Of {money(d.principal, d.ccy)} borrowed {terms}"
    if inr:
        line = (
            f"{borrowed}, EMIs from {day_label(first_day, with_year=True)}. {made} EMIs paid, "
            f"{'with prepayments' if overpaid else 'no prepayments'}."
        )
    else:
        then = ""
        if overpaid:
            then = f", and {money(overpaid[1], d.ccy)} overpaid on {day_label(overpaid[0], with_year=True)}"
        elif over is None and not loan.open and not taken:
            then = f", {len(loan.left)} to go"
        line = (
            f"{borrowed}, payments from {day_label(first_day, with_year=True)}. {plural(made, 'payment')} made{then}."
        )
    if over is not None:
        line = f"{line} {over.text}."
    chips = [end.chip]
    # one that ends after its plan is not on it (MA-480), one with no end but a taken one is neither, and one
    # that its end date clears of a sum still to be found is not ahead of it
    owing = left_over(d, loan)
    if loan.ahead >= 0 and over is None and not loan.open and not taken and not owing:
        on_plan = f"{plural(loan.ahead, 'month')} ahead of plan" if loan.ahead > 0 else "On its original plan"
        chips.insert(0, RecChip(tone="add", icon="circle-check", text=on_plan))
    next_day = end_day(d, loan.next)
    if d.autopay:
        next_note = "autopay, assumed paid after a grace period" if d.kind == MORTGAGE_KIND else "autopay"
    else:
        asked = month_name(end_day(d, asked_about(d, loan)))
        next_note = f"MyPaisa asks: was {asked}{APOSTROPHE}s EMI paid?"
    events: list[DatedRow] = []
    if over is None:
        events.append(
            DatedRow(
                id="next",
                icon="calendar-clock" if d.autopay else "bell",
                title=f"Next: {day_label(next_day)}",
                note=next_note,
                chip=DatedChip(tone="info", text="Next" if d.autopay else "Due"),
                fig=fig(pay, d.ccy),
            )
        )
    last_month = loan.as_paid[-1].month if loan.as_paid else loan.first
    last_paid = end_day(d, last_month)
    if over is not None:
        last_note = "the last on record"
    elif inr:
        last_note = f"paid, {first_owner(c.a, d, 'an admin')} tapped Paid on the check-in"
    elif d.kind == MORTGAGE_KIND:
        last_note = "autopay, in the weekly digest"
    else:
        last_note = f"autopay, in this week{APOSTROPHE}s digest"
    events.append(
        DatedRow(
            id="last",
            icon="calendar-check",
            title=f"{'EMI' if inr else 'Payment'} · {day_label(last_paid, with_year=True)}",
            note=last_note,
            fig=fig(payment_in(d, last_month), d.ccy),
        )
    )
    if inr:
        month_before = add_months(last_month, -1)
        events.append(
            DatedRow(
                id="before",
                icon="calendar-check",
                title=f"EMI · {day_label(end_day(d, month_before), with_year=True)}",
                note="paid",
                fig=fig(payment_in(d, month_before), d.ccy),
            )
        )
    if overpaid:
        events.append(
            DatedRow(
                id="overpaid",
                icon="arrow-down-to-line",
                title=f"Overpaid · {day_label(overpaid[0], with_year=True)}",
                note="all of it came off the loan"
                if owing
                else f"shortened the term by {plural(loan.ahead, 'month')}"
                f"{f'; saves {money(loan.saved, d.ccy)} in interest' if rated else ''}",
                fig=fig(overpaid[1], d.ccy),
            )
        )
    if fixed:
        events.append(
            DatedRow(
                id="fixed",
                icon="calendar-range",
                title=f"Fixed rate ends · {day_label(fixed, with_year=True)}",
                note="a dated change of terms; on the Projection as a milestone",
                text="to come",
            )
        )
    if loan.by_payoff and d.planned_payoff and over is None:
        events.append(payoff_row(c.today, d, d.planned_payoff))
    events.append(
        DatedRow(
            id="first",
            icon="flag",
            title=f"Borrowed · first {'EMI' if inr else 'payment'} {day_label(first_day, with_year=True)}",
            note=terms if inr or not rated else f"{plural(years, 'year')} {at_rate}".rstrip(),
            fig=fig(d.principal, d.ccy),
        )
    )
    fixed_note = (
        f" Interest left counts {rate_text(d.rate)} after the fixed rate ends, since the lender{APOSTROPHE}s variable "
        "rate is not known yet."
        if fixed and d.rate is not None
        else ""
    )
    stats_note: str | None
    if over is not None:
        stats_note = None
    elif loan.open:
        stats_note = f"The {'EMI' if inr else 'payment'} is worked out from the terms, so it is not edited itself."
    elif taken:
        when = "has passed" if payoff_gone(c.today, d) else "is this month"
        stats_note = (
            f"The {'EMI' if inr else 'payment'} is worked out from the terms, so it is not edited itself. The planned "
            f"payoff on record, {month_year(d.planned_payoff or ends)}, {when}: what is left is taken as cleared in "
            f"{month_year(ends)} until a new one is recorded.{fixed_note}"
        )
    elif loan.by_payoff:
        stats_note = (
            f"The {'EMI' if inr else 'payment'} is worked out from the terms, so it is not edited itself, and the end "
            f"is the planned payoff on record: what is left is cleared then.{fixed_note}"
        )
    elif fixed:
        stats_note = (
            "The payment and the end date are worked out from the terms, so they are not edited themselves."
            f"{fixed_note if rated else UNRATED}"
        )
    elif not rated:
        stats_note = (
            f"The {'EMI' if inr else 'payment'} and the end date are worked out from the terms, so they are not edited "
            f"themselves.{UNRATED}"
        )
    elif inr:
        stats_note = (
            "The EMI and the end date are worked out from the terms, so they are not edited themselves: correct the "
            "rate or the balance and they follow."
        )
    else:
        stats_note = (
            "The payment and the end date are worked out from the terms, so they are not edited themselves: correct "
            "the rate and they follow."
        )
    sections: list[DebtSection] = [
        ChartSection(kind="chart", chart=balance_chart(d, loan, c.today)),
        StatsSection(
            kind="stats",
            title="The mortgage" if d.kind == MORTGAGE_KIND else "The loan",
            aside=aside_words,
            cols=4 if len(stats) == FOUR_STATS else 3,
            stats=tuple(stats),
            note=stats_note,
            note_icon="square-function" if stats_note else None,
        ),
    ]
    if inr and rated:  # both are about its interest
        sections.append(by_year(d, loan, c.today))
        ifs = what_ifs(c, d, loan) if over is None else None
        if ifs is not None:
            sections.append(ifs)
    sections.append(
        EventsSection(
            kind="events",
            title="Events",
            aside=f"{made} EMIs paid" if inr else f"{plural(made, 'payment')} made",
            rows=tuple(events),
            history=loan_history(d, loan, terms),
        )
    )
    if inr:
        p = parts(last_paid)
        sections.append(
            FilesSection(
                kind="files",
                aside=HDFC_FILES,
                rows=(
                    FileRow(
                        name=f"HDFC statement, {month_year(last_paid)}.pdf",
                        note=f"PDF · the balance after the {p.day} {p.month} EMI",
                    ),
                ),
            )
        )
    else:
        sections.append(
            FilesSection(
                kind="files",
                aside="none yet",
                rows=(),
                empty=f"No files yet. {'A mortgage' if d.kind == MORTGAGE_KIND else 'A loan'} statement sent in the "
                "chat is kept with this record, and opens from here.",
            )
        )
    on = on_words(c, d)
    return Built(
        line=line,
        chips=tuple(chips),
        sections=tuple(sections),
        sub=joined(on, uncapital(end.sub) if on else end.sub),
    )


# ---------- a card ----------


def card_paid(d: Debt, s: Statement, paid: PaidSince) -> Stat:
    """What of a statement is paid: all of it where the card is clear or its dated payments came to it, with the day
    they did; else what they come to so far. A card with none has no day, and the day it was due is not one. A
    statement of nothing asked for nothing. Of a closed card nothing is still to be paid: only what is on record."""
    if s.balance <= 0:
        return Stat(id="paid", label="Paid", fig=fig(ZERO, d.ccy), note="nothing to pay")
    if d.balance <= 0 or paid.day is not None:
        note = "in full" if paid.day is None else f"in full, {day_label(paid.day)}"
        return Stat(id="paid", label="Paid", fig=fig(s.balance, d.ccy), note=note)
    if is_closed(d):
        note = "on record" if paid.amount > 0 else "none on record"
    else:
        note = "so far" if paid.amount > 0 else "not yet"
    return Stat(id="paid", label="Paid", fig=fig(paid.amount, d.ccy), note=note)


def card_chips(today: str, d: Debt) -> tuple[RecChip, ...]:
    """How a card stands: closed, in credit, its statement paid in full, or nothing owed; then its next statement."""

    def done(text: str) -> RecChip:
        return RecChip(tone="add", icon="circle-check", text=text)

    chips: list[RecChip] = []
    over = over_of(today, d)
    if over is not None:
        chips.append(over_end(d, over).chip)
    if d.balance < 0:
        chips.append(done("In credit"))
    if paid_in_full(d):
        chips.append(done("Paid in full"))
    elif d.balance == 0:
        chips.append(done("Nothing owed"))
    nxt = next_said(today, d)
    if nxt:
        chips.append(RecChip(tone="neutral", icon="calendar", text=capital(nxt)))
    return tuple(chips)


def card_sub(today: str, d: Debt) -> str:
    over = over_of(today, d)
    if over is not None:
        return over.text
    stands = "In credit today" if d.balance < 0 else ("Clear today" if d.balance == 0 else "Owed today")
    return joined(stands, next_said(today, d))


def card_sheet(c: SheetCtx, d: Debt) -> Built:
    """A card's sheet (`cardSheet`): its last statement, its events newest first, and its files."""
    s = d.statement
    card = card_section(c.a, d)
    stats: list[Stat] = []
    if s is not None:
        stats = [
            Stat(id="statement", label="Statement", fig=fig(s.balance, d.ccy), note=day_label(s.day) if s.day else ""),
            Stat(id="minimum", label="Minimum", fig=fig(s.minimum or ZERO, d.ccy), note=f"due {day_label(s.due)}"),
            card_paid(d, s, paid_since(s, c.a.history.get(d.id, ()))),
        ]
        nxt = next_statement(d)
        if nxt is not None:
            late = "not in yet; " if not_in_yet(c.today, nxt) else ""
            stats.append(
                Stat(
                    id="next",
                    label="Next statement",
                    text=day_label(nxt.day),
                    note=f"{late}{due_said(c.today, nxt)}",
                )
            )
    events = [
        r.model_copy(update={"note": f"{r.note}: in full, the minimum, or part?"}) if r.note.endswith(ASKS) else r
        for r in reversed(card.rows)
    ]
    return Built(
        line=f"{card.lead} {card.text}",
        chips=card_chips(c.today, d),
        sections=(
            StatsSection(
                kind="stats",
                title="The last statement",
                aside="from the statement",
                cols=4,
                stats=tuple(stats),
                note="A card has no end date and no pencil: its balance, due date and minimum come from each "
                "statement, sent in the chat.",
                note_icon="info",
            ),
            EventsSection(kind="events", title="Events", aside=plural(len(events), "event"), rows=tuple(events)),
            FilesSection(
                kind="files",
                aside="none yet",
                rows=(),
                empty="No files yet. A card statement sent in the chat is kept with this record, and opens from here.",
            ),
        ),
        sub=card_sub(c.today, d),
    )


# ---------- the sheet ----------


def missing_sheet(record_id: str, currency: Currency, admin: bool) -> DebtSheet:  # noqa: FBT001 - a sheet's own flag
    """No debt at this address: a mistyped link, an asset's id, or a record deleted in the chat. Never "Illustrative
    figures" (MA-217 Q3)."""
    return DebtSheet(
        id=record_id,
        missing=True,
        over="",
        title=NOT_FOUND,
        sub="",
        value=fig(ZERO, currency),
        chips=(),
        sections=(),
        admin=admin,
        ask="",
        update="",
    )


def debt_holding(a: AssetFigures, record_id: str) -> Holding | None:
    """The open debt with this id, else a closed one; never an asset, and never a deleted record."""
    return next(
        (h for h in (*a.figures.holdings, *a.others) if h.spec.side is Side.DEBT and h.record.record_id == record_id),
        None,
    )


def details_of(c: SheetCtx, d: Debt) -> KeyDetailsSection:
    """Its key details, and for an admin, on a loan with its terms and no rate, the rate to add: the sheet shows a rate
    only where one is on record, so the pencil that corrects it is not there (`loan_sections`)."""
    details = key_details(d.holding, c.admin)
    if not c.admin or not d.is_loan or d.rate is not None or d.first_payment is None or d.principal is None:
        return details
    edit = rate_edit(d, "EMI" if d.ccy == "INR" else "payment")
    row = KeyDetail(id="rate", label="Rate", value="Not on record", blank=True, edit=edit)
    return details.model_copy(update={"rows": (*details.rows[:-1], row, details.rows[-1])})


def value_word(d: Debt) -> str:
    """What the figure at the top is: a closed debt's is the last anyone recorded, and is not to pay."""
    if is_closed(d) and d.balance > 0:
        return "last on record"
    if d.is_loan:
        return "left to pay"
    return "in credit" if d.balance < 0 else "owed today"


def compose_debt(a: AssetFigures, reader: Reader, record_id: str, currency: Currency) -> DebtSheet:
    """One debt's sheet for `reader`, in `currency` (`buildDebtSheet`); the `missing` sheet for an id with no debt."""
    c = SheetCtx(a, reader, currency)
    holding = debt_holding(a, record_id)
    if holding is None:
        return missing_sheet(record_id, currency, c.admin)
    d = debt_of(holding, a.history.get(record_id, ()))
    name = name_shown(d)
    built = loan_sections(c, d) if d.kind != CARD_KIND else card_sheet(c, d)
    record = holding.record
    return DebtSheet(
        id=d.id,
        over=f"{kind_word(d.kind)} · {COUNTRY_WORD.get(record.country, record.country)} · {whose_split(a, d.owners)}",
        title=name,
        sub=built.sub,
        value=fig(d.balance, d.ccy),
        alt=beside_fig(d.balance, d.ccy, currency, a.figures.rates),
        value_note=value_word(d),
        line=built.line,
        chips=built.chips,
        sections=before_files(built.sections, details_of(c, d)),
        admin=c.admin,
        lock=None if c.admin else lock_line(a.figures),
        ask=f"Ask about {name}",
        update=f"Update {name}",
    )
