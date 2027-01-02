"""The Debts page as the range of what is owed (MA-496, docs/backend/debts-page-design.md): every debt on the page's one
scale, month by month to the month it ends, what ends when and what that frees. Nothing is worked out a second way: a
length is the run-off's own reading before it is rounded (`lefts_in`), a figure is the page's own total shared out, so
what is shown adds up, and a loan's end is `loan_of`'s.

`thing_of`, `named_apart`, `end_of` and `being_built` serve a debt's own page too (`debt_sheet_drawn.py`). An amount is
sent as a `Fig` or a `Bit`, never in a string; the scale is the largest amount borrowed or owed in the view. Pure."""

from collections.abc import Mapping, Sequence
from decimal import Decimal
from typing import Final, NamedTuple, get_args

from mypaisa_agent.domain.assets import AssetFigures, PartTone
from mypaisa_agent.domain.bits import Bit, DebtWhat
from mypaisa_agent.domain.debt_drawn import (
    DebtEnd,
    DebtNext,
    DebtOnPage,
    DebtPay,
    DebtsDrawn,
    DebtShare,
    DebtThing,
    DebtType,
    MonthEnds,
    MonthLess,
    Rail,
)
from mypaisa_agent.domain.debts import DebtsPage
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, HouseholdFigures, Reader
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.wealth.assets import fig
from mypaisa_agent.wealth.debt_sheet import asset_under
from mypaisa_agent.wealth.debts import (
    HUNDRED,
    LAST_STEP,
    LOAN_KINDS,
    MONTH_TEXT,
    MONTHS_A_YEAR,
    STEPS,
    Bill,
    Ctx,
    Debt,
    Loan,
    Worked,
    bill_to_pay,
    capital,
    debt_figs,
    debts_in,
    end_day,
    first_owner,
    has_gone,
    is_clear,
    is_closed,
    lefts_in,
    loan_of,
    month_year,
    name_shown,
    number_word,
    over_of,
    payment_in,
    payoff_gone,
)
from mypaisa_agent.wealth.deposits import day_in, months_from
from mypaisa_agent.wealth.fx import in_head, to_gbp
from mypaisa_agent.wealth.home import resolve_view
from mypaisa_agent.wealth.loans import CLEARED
from mypaisa_agent.wealth.record_words import BEING_BUILT
from mypaisa_agent.wealth.rounding import ONE, WIDE, ZERO, js_round, ratio, sum_of
from mypaisa_agent.wealth.rows import money_attr
from mypaisa_agent.wealth.shares import weight
from mypaisa_agent.wealth.totals import member_name, share_out
from mypaisa_agent.wealth.what import debt_what, form_of_home

MOST_RAILS = 7
THINGS: Mapping[str, DebtThing] = {
    "mortgage": "mortgage",
    "home_loan": "home_loan",
    "car_loan": "car_loan",
    "personal_loan": "personal_loan",
    "bnpl": "bnpl",
    "credit_card": "credit_card",
}
OTHER_TONE: PartTone = "owed"
JOINT = "Joint"
NOTHING_LEFT = "Nothing is left to pay."
CLOSED_WORDS = "It is closed."
WHAT_ORDER: Final[tuple[DebtWhat, ...]] = get_args(DebtWhat)


# ---------- what the page and a debt's own page both say of it ----------


def thing_of(d: Debt) -> tuple[DebtThing, PartTone]:
    """What a debt is and its colour, as the chart has it; a kind the drawings have no island for is `other`."""
    kind = LOAN_KINDS.get(d.kind)
    return THINGS.get(d.kind, "other"), OTHER_TONE if kind is None else kind.tone


def named_apart(d: Debt) -> tuple[str, str | None]:
    """A debt's name, and who it is with where the name says so: "Home loan", "HDFC"."""
    title, _, by = name_shown(d).partition(" · ")
    return title, by or None


def held_with(h: HouseholdFigures, d: Debt) -> str | None:
    """Who a debt is with and no more, as a search offers it (MA-502): `named_apart`'s without the place or the way it
    is paid in its brackets, and none where that is one of the members, whose loan it is."""
    held = (named_apart(d)[1] or "").partition("(")[0].strip()
    return None if held in {member_name(m) for m in h.members} else held or None


def a_day(iso: str) -> str:
    """A day of the calendar: a payment on the 31st falls on the 28th of February."""
    if len(iso) == MONTH_TEXT:
        return iso
    return day_in(iso[:MONTH_TEXT], int(iso[8:]))


def said(text: str) -> tuple[Bit, ...]:
    return (Bit(text=text),)


def over_words(today: str, d: Debt) -> tuple[Bit, ...]:
    """What a debt that is over says of itself, with its month where its record gives one."""
    over = over_of(today, d)
    if over is None or over.month is None:
        return said(CLOSED_WORDS if is_closed(d) else NOTHING_LEFT)
    return said(f"It was {over.word.lower()} in {over.month}.")


def pays_interest_only(d: Debt, loan: Loan) -> bool:
    """Whether a loan's payment is its interest and no more, to the unit a lender rounds it to: a pre-EMI, or an
    interest only mortgage. One that falls short of the interest is neither."""
    if loan.amortises or not d.rate:
        return False
    interest = WIDE.divide(WIDE.multiply(d.balance, d.fraction), MONTHS_A_YEAR)
    return payment_in(d, loan.next) > WIDE.subtract(interest, ONE)


def being_built(h: HouseholdFigures, d: Debt) -> bool:
    """Whether the home a loan is for is still being built: the asset it is held against is, or the loan itself pays
    its interest alone on a part of what was sanctioned. Its name is never read for it."""
    asset, sanctioned = asset_under(h, d), money_attr(d.holding, "sanctioned")
    if asset is not None and asset.record.kind in BEING_BUILT:
        return True
    today = h.today.isoformat()
    drawing = sanctioned is not None and d.balance < sanctioned and not is_clear(d)
    return d.is_loan and drawing and pays_interest_only(d, loan_of(today, d))


class Ends(NamedTuple):
    """How a debt ends, before its amounts are in anyone's currency or share: `month` with the words for it, and `lump`
    what is cleared at once that month beyond its payment, 0 when nothing is."""

    end: DebtEnd
    lump: Decimal


def _with_no_end(today: str, d: Debt, loan: Loan) -> DebtEnd:
    """No end is worked out; a date on record is said beside it, whether it is to come or gone."""
    ends = None if d.ends is None else month_year(d.ends)
    its = "" if ends is None else f" Its end date {'was' if has_gone(today, d.ends or '') else 'is'} {ends}."
    if payment_in(d, loan.next) <= 0:
        if ends is None:
            return DebtEnd(how="none", say=said("No payment and no end on record."))
        return DebtEnd(how="none", say=said(f"No payment and no payoff on record.{its}"), recorded=ends)
    why = "It pays interest only" if pays_interest_only(d, loan) else "Its payment does not cover the interest"
    return DebtEnd(how="none", say=said(f"{why}, and no payoff is planned.{its}"), recorded=ends)


def _at_payoff(today: str, d: Debt, loan: Loan, label: str, owed: Fig) -> DebtEnd:
    """What is left cleared on its planned payoff. One whose month has gone with money still `owed` is only taken as
    cleared with the next payment, so that the run-off has an end, and says so."""
    planned = month_year(d.planned_payoff or loan.last_month)
    if payment_in(d, loan.next) <= 0:
        first, what = "No payment on record.", "What is left"
    elif loan.amortises:
        first, what = "", "What its payments leave"
    elif pays_interest_only(d, loan):
        first, what = "It pays interest only.", "All of it"
    else:
        first, what = "Its payment does not cover the interest.", "What is left"
    lead = f"{first} " if first else ""
    if planned == label:
        words = said(f"{lead}{what} is cleared in {label}, the planned payoff.")
        return DebtEnd(how="payoff", month=loan.last_month, label=label, say=words)
    when = "has passed" if payoff_gone(today, d) else "is this month"
    say = (
        Bit(text=f"{lead}Its planned payoff, {planned}, {when} and "),
        Bit(fig=owed),
        Bit(text=f" is still owed. {what} is taken as cleared in {label} until a new payoff is recorded."),
    )
    return DebtEnd(how="payoff", month=loan.last_month, label=label, recorded=planned, say=say)


def _by_payments(today: str, d: Debt, loan: Loan, label: str) -> DebtEnd:
    """The month the payments clear it wins over a date on record that is another (docs, section 6), and both are
    said."""
    recorded = None if d.ends is None else month_year(d.ends)
    if recorded is not None and recorded != label:
        ended = "was to end in" if has_gone(today, d.ends or "") else "ends"
        words = f"Its payments clear it in {label}. On record it {ended} {recorded}."
    elif d.ends is None and d.planned_payoff is not None:
        recorded = month_year(d.planned_payoff)
        words = f"Its payments clear it in {label}, before its planned payoff in {recorded}."
        if recorded == label:
            words = f"Its last payment is in {label}, the month of its planned payoff."
        elif payoff_gone(today, d):
            words = f"Its last payment is in {label}. Its planned payoff was {recorded}."
    elif d.ends is None and (d.first_payment is None or d.principal is None):
        words = f"No end on record. Its payments clear it in {label}."
    else:
        words = f"Its last payment is in {label}."
    return DebtEnd(
        how="payments",
        month=loan.last_month,
        label=label,
        recorded=None if recorded == label else recorded,
        say=said(words),
    )


def end_of(today: str, d: Debt, loan: Loan | None, owed: Fig) -> Ends:  # noqa: PLR0911 - one return per way of ending
    """How a debt ends: a card never does, a loan by its payments unless its end date or its planned payoff comes
    sooner, and one with neither has no end on record. `owed` is what is owed on it as the page it is said on has it."""
    if is_closed(d):
        return Ends(DebtEnd(how="clear", say=over_words(today, d)), ZERO)
    if loan is None:
        return Ends(DebtEnd(how="revolving", say=said("A card has no end date.")), ZERO)
    if d.balance <= 0:
        return Ends(DebtEnd(how="clear", say=over_words(today, d)), ZERO)
    if loan.open or not loan.left:
        return Ends(_with_no_end(today, d, loan), ZERO)
    label, last = month_year(loan.last_month), loan.left[-1]
    pays = payment_in(d, loan.last_month) if loan.amortises else last.interest
    lump = WIDE.subtract(WIDE.add(last.interest, last.principal), pays)
    if loan.by_payoff:
        return Ends(_at_payoff(today, d, loan, label, owed), max(lump, ZERO))
    if d.ends is not None and d.ends[:MONTH_TEXT] == loan.last_month and lump >= ONE:
        words = said(f"What its payments leave is cleared in {label}, its end date.")
        return Ends(DebtEnd(how="date", month=loan.last_month, label=label, say=words), lump)
    return Ends(_by_payments(today, d, loan, label), ZERO)


def some(n: Decimal, ccy: Currency) -> Fig | None:
    """An amount, or none for one that would be shown as nothing."""
    return fig(n, ccy) if js_round(n) != 0 else None


# ---------- the page ----------


class Row(NamedTuple):
    """One debt of the view: how much of it counts, its loan (none for a card), and what is owed of it now in the
    page's currency, `raw` before it is rounded and `now` as shown."""

    d: Debt
    w: Decimal
    loan: Loan | None
    raw: Decimal
    now: Decimal


class Page(NamedTuple):
    """What every debt of the page is placed by: whose view, the scale, and the run-off's month before its first."""

    c: Ctx
    view: str
    top: Decimal
    rows: tuple[Row, ...]

    def shown(self, n: Decimal, r: Row) -> Decimal:
        """An amount of a debt at the view's share, in the page's currency."""
        return in_head(WIDE.multiply(n, r.w), r.d.ccy, self.c.head, self.c.a.figures.rates)

    def y(self, n: Decimal) -> Decimal:
        return ratio(max(n, ZERO), self.top)


def rows_of(c: Ctx, view: str, total: Decimal) -> tuple[Row, ...]:
    """The view's debts, the largest first, then by name, and those that owe nothing last, with figures that add up to
    `total`: what is owed as the chart shares it out, and what a card holds the other way the rest of it."""
    rates = c.a.figures.rates
    mine = [d for d in debts_in(c.a) if weight(d.owners, view) > 0]

    def raw(d: Debt) -> Decimal:
        return in_head(WIDE.multiply(d.balance, weight(d.owners, view)), d.ccy, c.head, rates)

    # The chart's own order, so that the unit a rounding leaves falls where it does there.
    owing = sorted((d for d in mine if d.balance > 0), key=lambda d: to_gbp(d.balance, d.ccy, rates), reverse=True)
    credit = [d for d in mine if d.balance < 0]
    now = {d.id: n for d, n in zip(owing, debt_figs(c, owing, view, total, c.head), strict=True)}
    rest = WIDE.subtract(total, sum_of(list(now.values())))
    now |= {d.id: n for d, n in zip(credit, share_out([raw(d) for d in credit], rest, c.head), strict=True)}
    rows = [
        Row(d, weight(d.owners, view), loan_of(c.today, d) if d.is_loan else None, raw(d), now.get(d.id, ZERO))
        for d in mine
    ]
    return tuple(sorted(rows, key=lambda r: (-r.raw, not r.d.is_loan, name_shown(r.d), r.d.id)))


def scale_of(c: Ctx, rows: Sequence[Row]) -> Decimal:
    """The largest amount borrowed or owed in the view."""
    p = Page(c, "", ZERO, ())
    borrowed = [p.shown(r.d.principal, r) for r in rows if r.d.principal is not None]
    return max((*borrowed, *(r.raw for r in rows), ZERO))


def ended(page: Page, r: Row, pays: Fig | None) -> DebtEnd:
    """How a debt ends, its amounts at the view's share. All of a balance cleared at once is the figure it has now, and
    a payment freed is the figure it is paid, so the page's sums are of figures it shows."""
    today, head = page.c.today, page.c.head
    end, lump = end_of(today, r.d, r.loan, fig(r.now, head))
    if r.loan is None or end.month is None:
        return end
    frees = payment_in(r.d, end.month)
    same = pays is not None and frees == payment_in(r.d, today[:MONTH_TEXT])
    whole = abs(WIDE.subtract(lump, r.d.balance)) <= CLEARED
    return end.model_copy(
        update={
            "lump": some(r.now if whole else page.shown(lump, r), head),
            "frees": pays if same else some(page.shown(frees, r), head),
        }
    )


def paid_monthly(page: Page, monthly: Decimal) -> dict[str, Fig]:
    """What each loan is paid this month, whole, adding up to the page's monthly total."""
    month = page.c.today[:MONTH_TEXT]
    paying = [r for r in page.rows if r.loan is not None and r.d.balance > 0 and payment_in(r.d, month) > 0]
    figs = share_out([page.shown(payment_in(r.d, month), r) for r in paying], monthly, page.c.head)
    return {r.d.id: fig(n, page.c.head) for r, n in zip(paying, figs, strict=True)}


class Words(NamedTuple):
    """What the page already says of a debt, by its id: its share of all that is owed, and what is coming up."""

    pct: Mapping[str, str]
    coming: Mapping[str, str]

    @classmethod
    def of(cls, doc: DebtsPage) -> Words:
        chart = doc.summary.chart
        parts = chart.switches[0].parts if chart is not None else ()
        return cls(
            pct={p.id: p.share_text for p in parts},
            coming={r.id: r.title.partition(" · ")[2] for r in doc.coming_up},
        )


def on_page(  # noqa: PLR0913, PLR0917 - a debt, and each thing the page has said of it
    page: Page, r: Row, pays: Fig | None, lefts: Sequence[Decimal], after: Decimal, words: Words
) -> DebtOnPage:
    """One debt of the page, but for what is said of the run-off as a whole."""
    c, d = page.c, r.d
    kind, tone = thing_of(d)
    title, by = named_apart(d)
    end = ended(page, r, pays)
    at = months_from(c.today, end.month) if end.month is not None else None
    interest_only = r.loan is not None and pays_interest_only(d, r.loan)
    own = fig(WIDE.multiply(payment_in(d, c.today[:MONTH_TEXT]), r.w), d.ccy) if d.ccy != c.head else None
    shares = page.view == HOUSEHOLD_VIEW and len(d.owners) > 1
    built = being_built(c.a.figures, d)
    return DebtOnPage(
        id=d.id,
        kind=kind,
        what=debt_what(d.kind, being_built=built),
        where=d.holding.record.country,
        form=form_of_home(asset_under(c.a.figures, d)),
        title=title,
        by=by,
        held=held_with(c.a.figures, d),
        tone=tone,
        owners=tuple(o.member for o in d.owners),
        who=JOINT if len(d.owners) > 1 else first_owner(c.a, d),
        being_built=built,
        now=fig(r.now, c.head),
        size=page.y(r.raw),
        was=page.y(page.shown(d.principal, r)) if d.principal is not None else None,
        pct=words.pct.get(d.id),
        after=some(after, c.head),
        shares=tuple(DebtShare(id=o.member, part=WIDE.divide(o.share_pct, HUNDRED)) for o in d.owners)
        if shares
        else (),
        lefts=tuple(page.y(n) for n in (lefts if at is None else lefts[: at + 1])),
        end=end,
        at=at,
        pay=None if pays is None else DebtPay(fig=pays, own=own, interest_only=interest_only),
        next=next_of(c.today, d, r.loan, words, bill_to_pay(c.today, d, c.a.history.get(d.id, ()))),
    )


def next_of(today: str, d: Debt, loan: Loan | None, words: Words, bill: Bill | None) -> DebtNext | None:
    """The day of the next payment or bill, under the name Coming up gives it; none once that day has gone. A card's is
    the `bill` still to pay, else the next statement's."""
    what = words.coming.get(d.id)
    if what is None:
        return None
    due = bill.due if bill is not None else (d.next_statement.due if d.next_statement is not None else "")
    day = a_day(end_day(d, loan.next)) if loan is not None else due
    return DebtNext(day=day, what=what) if day >= today else None


def ends_in(debts: Sequence[DebtOnPage], head: Currency) -> tuple[MonthEnds, ...]:
    """The months in which something ends, soonest first, each with what it adds up to."""
    held: dict[int, list[DebtOnPage]] = {}
    for x in debts:
        if x.at is not None:
            held.setdefault(x.at, []).append(x)
    out: list[MonthEnds] = []
    gone = 0
    for at in sorted(held):
        ending = held[at]
        gone += len(ending)
        out.append(
            MonthEnds(
                at=at,
                ids=tuple(x.id for x in ending),
                gone=gone,
                frees=some(sum_of([x.end.frees.amount for x in ending if x.end.frees is not None]), head),
                lump=some(sum_of([x.end.lump.amount for x in ending if x.end.lump is not None]), head),
            )
        )
    return tuple(out)


def types_of(debts: Sequence[DebtOnPage], head: Currency) -> tuple[DebtType, ...]:
    """What the debts of each sort come to, in the figures the page shows of them, so that they add up to its total: the
    largest first, and two that come to the same in the words' own order (MA-502)."""
    held: dict[DebtWhat, list[Decimal]] = {}
    for x in debts:
        held.setdefault(x.what, []).append(x.now.amount)
    types = [DebtType(what=w, count=len(held[w]), fig=fig(sum_of(held[w]), head)) for w in WHAT_ORDER if w in held]
    return tuple(sorted(types, key=lambda t: t.fig.amount, reverse=True))


def rail_of(top: Decimal, head: Currency, most: int = MOST_RAILS) -> Rail | None:
    """The first of the chart's steps that leaves `most` rails or fewer; none when all of it is under one."""
    step = next((s for s in STEPS if WIDE.divide(top, s) <= most), LAST_STEP)
    return Rail(fig=fig(step, head), y=ratio(step, top)) if 0 < step <= top else None


def rate_note(rows: Sequence[Row]) -> str | None:
    """How many of the loans still owed have no rate on record."""
    n = sum(1 for r in rows if r.loan is not None and r.d.balance > 0 and r.d.rate is None)
    if n == 0:
        return None
    have, add = ("loan has", "it adds") if n == 1 else ("loans have", "they add")
    return f"{capital(number_word(n))} {have} no rate on record, so {add} nothing to the interest left."


def debts_drawn(a: AssetFigures, reader: Reader, view: str, currency: Currency, doc: DebtsPage) -> DebtsDrawn | None:
    """What the drawing of the page `doc` is drawn from; none while the view has no debt."""
    c, known = Ctx(a, reader, currency), resolve_view(reader, view)
    total, runoff = doc.summary.hero.total.amount, doc.summary.runoff.months
    rows = rows_of(c, known, total)
    if not rows:
        return None
    page = Page(c, known, scale_of(c, rows), rows)
    worked = [Worked(r.d, r.w, r.loan) for r in rows if r.loan is not None and r.d.balance > 0]
    each = [lefts_in(worked, m.month, currency, a.figures.rates) for m in runoff]
    lefts = {x.d.id: [month[i] for month in each] for i, x in enumerate(worked)}
    pays = paid_monthly(page, next(s.fig.amount for s in doc.summary.hero.parts if s.id == "month" and s.fig))
    words, left, debts = Words.of(doc), total, list[DebtOnPage]()
    for r in rows:
        left = WIDE.subtract(left, r.now)
        debts.append(on_page(page, r, pays.get(r.d.id), lefts.get(r.d.id, ()), left, words))
    return DebtsDrawn(
        today=c.today,
        debts=tuple(debts),
        types=types_of(debts, currency),
        ends=ends_in(debts, currency),
        months=tuple(MonthLess(less=fig(WIDE.subtract(total, m.left.amount), currency)) for m in runoff),
        loans=len(worked),
        rail=rail_of(page.top, currency),
        rate_note=rate_note(rows),
    )
