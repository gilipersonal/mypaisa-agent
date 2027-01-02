"""Home, pick a month (MA-477, docs/backend/home-month-design.md §3): total wealth, what is owed each month until the
last loan ends, what pays out next, and what is owned by kind, member and country, ready for each part a member picks.

Today's total, owed and net worth are the Overview's (`wealth/totals.py`), which are Assets' and Debts' own totals
(MA-486), and a month ahead is Debts' own reading of the same loans (`debts.lefts_in`), so Home never says a figure
another page does not. Nothing owned is grown: a month ahead is today's total less what is owed then.

Every figure is worked out in `WIDE` and rounded once, where it is shown, and every split of one adds up to it
(`totals.share_out`). A loan kept in the page's currency reads its own balance today, and what stays as it is month
after month is rounded on its own, so it never moves by a pound as the month does (`totals.share_held`). Pure: no
I/O."""

from collections.abc import Callable, Mapping, Sequence
from decimal import ROUND_DOWN, Decimal
from typing import NamedTuple

from mypaisa_agent.domain.asset_sheet import ChartTick
from mypaisa_agent.domain.bits import Bit
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, Holding, HouseholdFigures, Reader
from mypaisa_agent.domain.home_page import (
    Bar,
    Home,
    HomeLoan,
    HomeMonths,
    House,
    HouseLoan,
    KindTone,
    LargestCard,
    Line,
    LoanLeft,
    Month,
    Outgoing,
    OutgoingStep,
    OwnCard,
    OwnedRow,
    PaidTogether,
    Payout,
    Payouts,
    PayoutStory,
    Pick,
    Slice,
    Stat,
    Total,
    TotalFig,
    WhoseCard,
)
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.numbers import decimal_text
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.rates import CURRENCY_ORDER, POUND
from mypaisa_agent.wealth.assets import share_noun, shown
from mypaisa_agent.wealth.changes import cleared, of_loan, of_month, to_come
from mypaisa_agent.wealth.charts import THOUSAND, days_between, scale_label
from mypaisa_agent.wealth.debt_drawn import being_built
from mypaisa_agent.wealth.debt_sheet import asset_under
from mypaisa_agent.wealth.debts import (
    Worked,
    debt_of,
    lefts_in,
    loan_of,
    month_year,
    name_shown,
    never_over,
    payment_in,
    taken,
)
from mypaisa_agent.wealth.deposits import add_months, months_from
from mypaisa_agent.wealth.fx import CURRENCY_SYMBOL, in_head, rate_pair
from mypaisa_agent.wealth.home import FOOT, HOUSEHOLD_LABEL, money, rate_line, resolve_view, views_of
from mypaisa_agent.wealth.own_owe import KINDS, RingKind, ring_class, whose
from mypaisa_agent.wealth.record_words import SHORT_LOANS
from mypaisa_agent.wealth.rounding import ONE, WIDE, ZERO, clamp_share, js_round, ratio, sum_of
from mypaisa_agent.wealth.rows import (
    asset_note,
    money_attr,
    name_of,
    name_of_member,
    number_attr,
    owner_names,
    place_in,
    short_name,
    text_attr,
)
from mypaisa_agent.wealth.shares import weight
from mypaisa_agent.wealth.tags import POLICIES, side_of
from mypaisa_agent.wealth.totals import (
    Totals,
    amount_of,
    assets_of,
    debts_of,
    figure_in,
    in_display,
    member_shares,
    owned_in,
    share_held,
    share_out,
)
from mypaisa_agent.wealth.trail import MIS, drawn_of
from mypaisa_agent.wealth.what import debt_what, form_of, form_of_home, what_of
from mypaisa_agent.wealth.words import (
    COUNTRY_LONG,
    COUNTRY_SHORT,
    HUNDRED,
    day_label,
    day_parts,
    how_soon,
    name_parts,
    possessive,
    rate_pct_text,
)

ALL = "all"
SOONEST = 5  # the payouts said to come next, and every other one of the fifth's day
LARGEST = 7
# the deposits one sum is put into and one sum comes out of
ONE_SUM = frozenset({"fixed_deposit", "kvp", "fixed_saver"})
SUM_ASSURED, WORTH_TODAY = "sum assured", "worth today"
MONTH_TEXT = 7
HEADROOM = Decimal("1.065")  # how much taller than the most owed the line's box is, as the board draws it
NICE = tuple(Decimal(n) for n in ("1", "1.5", "2", "2.5", "3", "4", "5", "6", "8"))
YEAR_STEPS = (1, 2, 5, 10, 20, 50, 100, 200, 500, 1000)  # a mistyped year still has its labels
YEARS_SHOWN = 5  # beside "Today", so six labels at most
APART = Decimal("0.1")
NARROWEST = Decimal("0.24")  # the cloth over the house: any less and a loan on it could not be seen or pressed
DRAWN_TO = Decimal("0.0001")


class Lack(NamedTuple):
    """What keeps the debts that stay from ending: said after their figure, and in place of the line; and what the rest
    are called, in full and on a phone, when the page says by when they are clear."""

    flat: str
    stays: str
    rest: str
    rest_short: str


NO_DATE = Lack(
    "has no end date on record",
    "None of these loans has an end date on record",
    "Loans with an end date",
    "Loans that end",
)
NO_PAYMENT = Lack(
    "has no payment that clears it on record",
    "None of these loans has a payment that clears it on record",
    "The other loans",
    "The other loans",
)


class Ctx(NamedTuple):
    """Whose figures, who reads them, in which view and currency, and the day."""

    h: HouseholdFigures
    reader: Reader
    view: str
    ccy: Currency
    today: str

    @property
    def month(self) -> str:
        return self.today[:MONTH_TEXT]

    def counts(self, value: Decimal, holding: Holding, view: str | None = None) -> Decimal:
        """`value` of a record's own currency at the view's share of it, in the page's, unrounded."""
        ccy, share = holding.record.ccy, weight(holding.record.owners, self.view if view is None else view)
        return in_head(WIDE.multiply(value, share), ccy, self.ccy, self.h.rates)


# ---------- splits that add up ----------


def pct_words(part: Decimal, pct: Decimal) -> str:
    """A whole percentage, and "under 1%" for a part that is there and rounds to none."""
    return "under 1%" if part > 0 and pct == 0 else f"{decimal_text(pct)}%"


class Cut(NamedTuple):
    """One part of a split: its figure, its share of the whole, and that in words."""

    fig: Decimal
    share: Decimal
    pct: str


def cuts(parts: Sequence[Decimal], total: Decimal, currency: Currency = POUND) -> tuple[Cut, ...]:
    """`parts` of a whole shown as `total` of `currency`, adding up in money and in whole percentages."""
    whole = sum_of(parts)
    shares = [ratio(p, whole) for p in parts]
    pcts = share_out([WIDE.multiply(s, HUNDRED) for s in shares], HUNDRED if whole > 0 else ZERO)
    return tuple(
        Cut(fig, share, pct_words(part, pct))
        for part, share, pct, fig in zip(parts, shares, pcts, share_out(parts, total, currency), strict=True)
    )


# ---------- the headline ----------


def last_day(c: Ctx, growing: Sequence[Holding]) -> str | None:
    """The month the last of the deposits pays out, "Nov 2029"; None when one of them has no day on record, or every day
    has gone by: then nothing says by when."""
    days = [text_attr(x, "maturity_date") or "" for x in growing]
    return month_year(max(days)[:MONTH_TEXT]) if all(days) and max(days) >= c.today else None


def headline(c: Ctx, t: Totals) -> Total:
    """The total in every currency, and what stands under it: what is ready to spend, and what every deposit with a
    maturity value on record brings it to. `t` is in the page's currency; the total in each of the others is Assets' own
    in it, so a change of currency moves nothing (MA-486)."""
    own = {ccy: owned_in(c.h, c.view, ccy) for ccy in CURRENCY_ORDER}
    stats = [
        Stat(
            id="ready",
            label="Ready to spend",
            note="cash and investments",
            fig=money(t.liquid, c.ccy),
        )
    ]
    growing = [
        (x, c.counts(WIDE.subtract(gets, amount_of(x)), x))
        for x in assets_of(c.h)
        if weight(x.record.owners, c.view) > 0 and (gets := money_attr(x, "at_maturity")) is not None
    ]
    if growing:
        coming = js_round(sum_of([n for _, n in growing]))
        at_maturity = WIDE.add(own[c.ccy], coming)
        by = last_day(c, [x for x, _ in growing])
        stats += [
            Stat(
                id="maturity",
                label="At maturity",
                note="once every deposit pays out",
                fig=money(at_maturity, c.ccy),
            ),
            Stat(
                id="to_come",
                label="Still to come",
                note="from deposits",
                fig=money(coming, c.ccy),
                change=None if by is None else to_come(coming, own[c.ccy], c.ccy, by),
            ),
        ]
    return Total(
        label="Total wealth",
        kept="kept at today\u2019s value",
        figs=tuple(
            TotalFig(currency=ccy, fig=money(own[ccy], ccy), rate=None if ccy == POUND else rate_pair(ccy, c.h.rates))
            for ccy in CURRENCY_ORDER
        ),
        stats=tuple(stats),
    )


# ---------- what is owed, month by month ----------


def clears(loan: Worked) -> bool:
    """Whether a debt's payments, or its planned payoff, bring it to nothing. One with no end worked out does not, nor
    does one whose payment leaves something after a hundred years of them."""
    return not loan.loan.open and bool(loan.loan.left) and loan.loan.left[-1].balance == 0


class Owing(NamedTuple):
    """The debts of the view with something owed on them, the largest first: those that clear, each with the month it
    is paid off (`ends`, "YYYY-MM") and that month's place on the page (`at`), and those that never do. `credit` is what
    a card holds the other way, nothing or less: no loan of its own, it is taken off what is owed in every month."""

    falls: tuple[Worked, ...]
    ends: tuple[str, ...]
    at: tuple[int, ...]
    stays: tuple[Worked, ...]
    credit: Decimal

    @property
    def last(self) -> int:
        return max(self.at, default=0)

    @property
    def lacks(self) -> Lack:
        """A date, or, when any of them has one, a payment that clears it."""
        return NO_DATE if all(x.d.ends is None for x in self.stays) else NO_PAYMENT


def owing(c: Ctx) -> Owing:
    held = [d for d in (debt_of(x, ()) for x in debts_of(c.h)) if weight(d.owners, c.view) > 0]
    live = [Worked(d, weight(d.owners, c.view), loan_of(c.today, d)) for d in held if d.balance > 0]
    live.sort(key=lambda x: c.counts(x.d.balance, x.d.holding), reverse=True)  # stable: ties keep their order
    falls = tuple(x for x in live if clears(x))
    stays = tuple(x for x in live if not clears(x))
    # A loan whose last payment is due this month is gone by the first month ahead.
    ends = tuple(max(x.loan.last_month, c.month) for x in falls)
    return Owing(
        falls=falls,
        ends=ends,
        at=tuple(max(1, months_from(c.month, end)) for end in ends),
        stays=stays,
        credit=js_round(sum_of([c.counts(d.balance, d.holding) for d in held if d.balance < 0])),
    )


type Months = tuple[tuple[Decimal, ...], ...]  # a month, then a debt, in `Owing`'s order


class Lefts(NamedTuple):
    """What is owed at each month, and each debt's part of it, whole: every month's parts add up to that month's, before
    what a card holds the other way."""

    owed: tuple[Decimal, ...]
    falls: Months
    fall_raw: Months
    stays: Months
    stay_raw: Months


def lefts(c: Ctx, o: Owing, owed_today: Decimal) -> Lefts:
    """Month 0 is today, what is owed being the Overview's figure; a month ahead is Debts' reading, rounded once and
    never over today's (`never_over`). The debts that never clear are rounded on their own and the rest shared among the
    loans that do. A month ahead, one still at today's balance (no payment, or held until its planned payoff) reads
    today's figure, and the ones being paid share the rest: so none that stays as it is reads a unit more next month
    (MA-488)."""
    debts, n = (*o.falls, *o.stays), len(o.falls)
    raw: Months = (
        tuple(c.counts(x.d.balance, x.d.holding) for x in debts),
        *(tuple(lefts_in(debts, add_months(c.month, m), c.ccy, c.h.rates)) for m in range(1, o.last + 1)),
    )
    gross = [max(ZERO, owed_today - o.credit)]
    gross += [never_over(sum_of(month), gross[0]) for month in raw[1:]]
    own_money = [c.ccy != POUND and x.d.ccy == c.ccy for x in debts]  # these read their own balance (MA-486)

    def still(m: int) -> list[bool]:
        return [p == was for p, was in zip(raw[m], raw[0], strict=True)]

    def together(first: Sequence[bool], theirs: Decimal) -> tuple[Decimal, ...]:
        """Today's figures, the debts that are `first` having `theirs` of the total and the others the rest."""
        parts = [([p if f is one else ZERO for p, f in zip(raw[0], first, strict=True)], one) for one in (True, False)]
        figs = [share_held(p, own_money, theirs if one else gross[0] - theirs, c.ccy) for p, one in parts]
        return tuple(WIDE.add(a, b) for a, b in zip(*figs, strict=True))

    def ahead(m: int) -> tuple[Decimal, ...]:
        kept = [t if s else ZERO for t, s in zip(today, still(m), strict=True)]
        paid = [ZERO if s else p for p, s in zip(raw[m], still(m), strict=True)]
        rest = WIDE.subtract(gross[m], sum_of(kept))
        if rest < 0 or not any(paid):
            return share_out(kept if rest <= 0 else raw[m], gross[m], c.ccy)
        return tuple(WIDE.add(a, b) for a, b in zip(kept, share_out(paid, rest, c.ccy), strict=True))

    never = [i >= n for i in range(len(debts))]
    today = together(never, min(gross[0], js_round(sum_of(raw[0][n:]))) if o.falls else gross[0])
    gone = o.falls and all(s or p == 0 for p, s in zip(raw[1], still(1), strict=True))
    if gone and not all(still(1)):
        today = together(still(1), gross[1])  # all that is left next month is there today, and is that month's total
    shown = [today, *(ahead(m) for m in range(1, o.last + 1))]
    return Lefts(
        owed=tuple(max(ZERO, g + o.credit) for g in gross),
        falls=tuple(x[:n] for x in shown),
        fall_raw=tuple(x[:n] for x in raw),
        stays=tuple(x[n:] for x in shown),
        stay_raw=tuple(x[n:] for x in raw),
    )


def label_of(c: Ctx, m: int) -> str:
    """A month ahead, "May 2027"."""
    return month_year(add_months(c.month, m))


def month_of(c: Ctx, m: int, owes: Sequence[Decimal], own: Decimal, top: Decimal) -> Month:
    """The page at month `m`, of what is owed at each (`owes`). More owed than owned has no part that is ours, and says
    how much more. What is owed and net worth say how far each has come from today; today's own what is on its way, at
    the last month (MA-492)."""
    owed, to = owes[m], m or len(owes) - 1
    by, ahead = label_of(c, to), m == 0
    if owed > own:
        owed_pct = WIDE.multiply(ratio(owed, own), HUNDRED) if own > 0 else HUNDRED
        ours, theirs = "0%", f"{decimal_text(js_round(owed_pct))}%"
    else:
        mine, others = (cut.pct for cut in cuts([own - owed, owed], own))
        ours, theirs = ("100%" if own == 0 else mine), others
    return Month(
        label=label_of(c, m) if m else "Today",
        owed=money(owed, c.ccy),
        net=money(WIDE.subtract(own, owed), c.ccy),
        up=clamp_share(owed, top),
        owed_share=ONE if owed > own else clamp_share(owed, own),
        owed_pct=theirs,
        ours_pct=ours,
        owed_change=of_month(owes[to], owes[0], c.ccy, by, owed=True, ahead=ahead),
        net_change=of_month(
            WIDE.subtract(own, owes[to]), WIDE.subtract(own, owes[0]), c.ccy, by, owed=False, ahead=ahead
        ),
    )


def amount_marks(peak: Decimal) -> tuple[Decimal, ...]:
    """The amounts marked up the line's scale: a round one near half the most owed, and twice it. Under two units there
    is nothing round to mark, so the most owed itself."""
    half = WIDE.divide(peak, Decimal(2))
    if half < 1:
        return (peak,) if peak > 0 else ()
    unit = ONE.scaleb(half.adjusted())
    round_ones = [n for step in NICE if (n := WIDE.multiply(step, unit)) <= half and n == n.to_integral_value()]
    return round_ones[-1], WIDE.multiply(round_ones[-1], Decimal(2))


def amount_label(n: Decimal, ccy: Currency) -> str:
    """The charts' label, "£150k"; under a thousand the amount itself, never "£0.15k"."""
    return scale_label(n, ccy) if n >= THOUSAND else f"{CURRENCY_SYMBOL[ccy]}{decimal_text(n)}"


def year_ticks(c: Ctx, last: int) -> tuple[ChartTick, ...]:
    """Today, then the January of every year, or of every second, fifth or tenth, that leaves the labels apart."""
    first = int(c.today[:4]) + 1
    marks = [
        (year, WIDE.divide(Decimal(month), Decimal(last)))
        for year in range(first, first + last // 12 + 1)
        if (month := months_from(c.month, f"{year}-01")) <= last
    ]

    def every(step: int) -> list[tuple[int, Decimal]]:
        return [(year, at) for year, at in marks if year % step == 0 and at >= APART]

    def fits(step: int) -> bool:
        return len(every(step)) <= YEARS_SHOWN and WIDE.divide(Decimal(12 * step), Decimal(last)) >= APART

    years = every(next((step for step in YEAR_STEPS if fits(step)), YEAR_STEPS[-1]))
    return ChartTick(label="Today", at=ZERO), *(ChartTick(label=str(year), at=at) for year, at in years)


def line_of(c: Ctx, o: Owing, left: Lefts, top: Decimal, peak: Decimal) -> Line:
    """What the line is drawn on, the part of it that never clears, as it stands at the line's end, and when the rest is
    paid."""
    by = month_year(max(o.ends))
    flat = sum_of(left.stays[-1])
    paid_off = f"Everything is paid off by {by}"
    return Line(
        xs=year_ticks(c, o.last),
        ys=tuple(
            ChartTick(label=amount_label(n, c.ccy), at=clamp_share(n, top), amount=True) for n in amount_marks(peak)
        ),
        flat=money(flat, c.ccy) if o.stays else None,
        flat_up=clamp_share(flat, top),
        flat_text=o.lacks.flat if o.stays else None,
        clear_text=f"{o.lacks.rest} are clear by {by}" if o.stays else paid_off,
        clear_short=f"{o.lacks.rest_short} are clear by {by}" if o.stays else paid_off,
    )


def short_loan(x: Worked) -> str:
    """What a loan's button says: its name before its lender or its place, "Car loan"."""
    name = short_name(name_of(x.d.holding))
    return SHORT_LOANS.get(x.d.id) or name.partition(", ")[0] or name


def told_apart(x: Worked, short: str) -> str:
    """The button of a loan whose short name another shares, what tells it apart first, so it is still there when the
    button is too narrow for the rest: the place in its brackets, or its lender or its place after the name. "Home loan
    · Fern Bank" says "Fern Bank home loan", and so does "Home loan · Fern Bank (pre-EMI)"."""
    name = name_of(x.d.holding)
    before, bracket, inside = name.removesuffix(")").rpartition(" (")
    in_brackets = bool(bracket) and name.endswith(")")
    own = (place_in(inside) if in_brackets else "") or (before if in_brackets else name)[len(short) :].lstrip(" ·,")
    if not own or not name.startswith(short):
        return name_shown(x.d)
    kind = short if short[1:2].isupper() else short[:1].lower() + short[1:]
    return f"{own.strip()} {kind}"


def buttons_of(debts: Sequence[Worked]) -> Mapping[str, str]:
    """What each debt's button says, no two alike: its short name, or what tells it apart, or its whole name."""
    shorts = [short_loan(x) for x in debts]
    said = [s if shorts.count(s) == 1 else told_apart(x, s) for x, s in zip(debts, shorts, strict=True)]
    return {x.d.id: s if said.count(s) == 1 else name_shown(x.d) for x, s in zip(debts, said, strict=True)}


def end_words(c: Ctx, x: Worked, ends: str | None) -> str:
    """When a debt ends, in words: the month it clears, told apart from an end on record that comes after it and from a
    month that is only taken, its planned payoff having gone; or, for one that never clears, the end on record, and
    whether that has gone by."""
    on_record = (x.d.ends or "")[:MONTH_TEXT]
    if ends is not None and taken(x):
        return f"Taken as cleared {month_year(ends)}"
    if ends is not None:
        return f"{'Clears' if on_record > ends else 'Ends'} {month_year(ends)}"
    if not on_record:
        return "No end date on record"
    return f"{'Was due to end' if on_record < c.month else 'Ends'} {month_year(on_record)}"


def loans_of(c: Ctx, o: Owing, left: Lefts) -> tuple[HomeLoan, ...]:
    """Each debt with what is left of it: those that clear up to the month before they do, those that stay for every
    month."""
    buttons = buttons_of((*o.falls, *o.stays))

    now_raw = (*left.fall_raw[0], *left.stay_raw[0])
    owed_now = sum_of(now_raw)
    debts = (*o.falls, *o.stays)
    pcts = {x.d.id: cut.pct for x, cut in zip(debts, cuts(now_raw, js_round(owed_now), c.ccy), strict=True)}
    paid = {x.d.id: c.counts(payment_in(x.d, c.month), x.d.holding) for x in debts}
    paid_now = sum_of(list(paid.values()))

    def left_at(m: int, shown_lefts: Months, raw: Months, i: int) -> LoanLeft:
        now, today = shown_lefts[m][i], shown_lefts[0][i]
        return LoanLeft(
            fig=money(now, c.ccy),
            share=clamp_share(raw[m][i], raw[0][i]),
            change=of_loan(now, today, c.ccy, label_of(c, m)) if m else None,
        )

    def loan(x: Worked, ends: str | None, at: int | None, lefts_shown: Sequence[LoanLeft], now: Decimal) -> HomeLoan:
        payment = c.counts(payment_in(x.d, max(x.loan.next, c.month)), x.d.holding)
        no_payment = "Stays as it is" if ends is None else "No payment on record"
        return HomeLoan(
            id=x.d.id,
            name=name_shown(x.d),
            short=buttons[x.d.id],
            href=f"/debts/{x.d.id}",
            what=debt_what(x.d.kind, being_built=being_built(c.h, x.d)),
            where=x.d.holding.record.country,
            form=form_of_home(asset_under(c.h, x.d)),
            whose=owner_names(c.h, x.d.owners),
            payment=money(payment, c.ccy, post=" a month") if payment > 0 else None,
            stays=None if payment > 0 else no_payment,
            ends=end_words(c, x, ends),
            end_label=month_year(ends) if ends is not None else None,
            at_month=at,
            left=tuple(lefts_shown),
            part=clamp_share(now, owed_now),
            part_pct=pcts[x.d.id],
            pays=clamp_share(paid[x.d.id], paid_now) if paid[x.d.id] > 0 else None,
            cleared=cleared(lefts_shown[0].fig.amount, c.ccy, month_year(ends)) if ends is not None else None,
        )

    falling = [
        loan(
            x,
            o.ends[i],
            o.at[i],
            [left_at(m, left.falls, left.fall_raw, i) for m in range(o.at[i])],
            left.fall_raw[0][i],
        )
        for i, x in enumerate(o.falls)
    ]
    staying = [
        loan(
            x,
            None,
            None,
            [left_at(m, left.stays, left.stay_raw, i) for m in range(len(left.stays))],
            left.stay_raw[0][i],
        )
        for i, x in enumerate(o.stays)
    ]
    return *falling, *staying


def house_of(o: Owing, left: Lefts, own: Decimal) -> House | None:
    """What is owed today over what is owned (MA-504): as large a part of the house as is owed of what is owned, or all
    of it when more is. A small debt is drawn no narrower than `NARROWEST`, and so much the lower. The heights are cut
    to four places, never up, so they come to no more than the house. None when nothing is owned: there is no house."""
    if own <= 0:
        return None
    wide = max(NARROWEST, clamp_share(left.owed[0], own))
    whole = min(ONE, WIDE.divide(ratio(left.owed[0], own), wide))
    raw = (*left.fall_raw[0], *left.stay_raw[0])
    owed = sum_of(raw)

    def tall(now: Decimal) -> Decimal:
        part = WIDE.multiply(clamp_share(now, owed), whole)
        return part.quantize(DRAWN_TO, rounding=ROUND_DOWN, context=WIDE)

    debts = (*o.falls, *o.stays)
    return House(wide=wide, loans=tuple(HouseLoan(id=x.d.id, tall=tall(n)) for x, n in zip(debts, raw, strict=True)))


def outgoing_of(c: Ctx, o: Owing) -> Outgoing | None:
    """What is paid each month, today and from each month it changes (MA-504), by Debts' own calls, so today's figure
    and the interest left are the ones at the head of that page. A loan is paid up to the month it is gone from the
    page; a planned payoff's lump is no monthly payment, and is not in it. A member's figure is their part of the
    household's (`figure_in`), so the debts that are none of theirs are counted too, each as it is today: what another
    member pays off moves nothing of theirs. A month that pays nothing is one with nothing left to pay (`none`) only
    when every debt has ended: one with no payment on record is still owed."""
    debts = (*o.falls, *o.stays)
    if not debts:
        return None
    ends = {x.d.id: at for x, at in zip(o.falls, o.at, strict=True)}
    others = [d for x in debts_of(c.h) if (d := debt_of(x, ())).balance > 0 and weight(d.owners, c.view) == 0]
    theirs = {d.id: payment_in(d, c.month) for d in others}

    def together(of: Mapping[str, Decimal]) -> Decimal:
        return figure_in(c.h, debts_of(c.h), c.view, c.ccy, lambda x: of.get(x.record.record_id, ZERO))

    def paid_in(m: int) -> dict[str, Decimal]:
        month = add_months(c.month, m)
        return {x.d.id: payment_in(x.d, month) for x in debts if x.d.id not in ends or ends[x.d.id] > m}

    def says(n: Decimal) -> tuple[Bit, ...]:
        more = WIDE.subtract(n, today)
        if more == 0:
            return ()
        by = money(more.copy_abs(), c.ccy)
        return Bit(fig=by), Bit(text=f" {'more' if more > 0 else 'less'} than today")

    today = together({**theirs, **paid_in(0)})
    changes = [months_from(c.month, x.d.payment_change.start) for x in debts if x.d.payment_change is not None]
    steps: list[OutgoingStep] = []
    for m in sorted({0, *o.at, *(k for k in changes if 0 < k <= o.last)}):
        paid = paid_in(m)
        n = together({**theirs, **paid})
        step = OutgoingStep(at_month=m, fig=money(n, c.ccy), says=says(n), none=not paid)
        if not steps or (step.fig, step.none) != (steps[-1].fig, steps[-1].none):
            steps.append(step)
    mine = {x.d.id: x.loan.interest_left for x in debts}
    interest = together({**{d.id: loan_of(c.today, d).interest_left for d in others}, **mine})
    return Outgoing(steps=tuple(steps), interest=money(interest, c.ccy) if any(mine.values()) else None)


# ---------- what pays out ----------


def no_sum(x: Holding, note: str | None) -> str | None:
    """Why a payout is no sum of what was put in and what that earned, in words with no figure; None when it is one."""
    kind = x.spec.kind
    if note == WORTH_TODAY:
        return "What it pays on its day is not on record."
    if kind in POLICIES or note == SUM_ASSURED:
        return "A policy, paid for by its premiums, so no one sum became this."
    if kind == MIS:
        return "Its interest is paid out as it goes, and this is what comes back at the end."
    if kind not in ONE_SUM:
        return "Paid into as it goes, so no one sum became this."
    return None if money_attr(x, "principal") is not None else "What was put in is not on record."


def story_of(c: Ctx, x: Holding, gets: Decimal, note: str | None) -> PayoutStory:
    """How what was put in became what the payout pays (MA-483), from what the record holds and nothing else. What it
    earned is what is shown to be paid less what is shown as put in, so the two always add up to it."""
    opened, day, rate = text_attr(x, "opened"), text_attr(x, "maturity_date"), number_attr(x, "rate")
    story = PayoutStory(rate=rate_pct_text(rate) if rate is not None and rate > 0 else None)
    if opened is not None and day is not None and opened < day:
        p = day_parts(opened)
        gone = clamp_share(Decimal(days_between(opened, c.today)), Decimal(days_between(opened, day)))
        story = story.model_copy(update={"opened": f"{p.day} {p.month} {p.year}", "gone": gone})
    principal, says = money_attr(x, "principal"), no_sum(x, note)
    if says is not None or principal is None:
        return story.model_copy(update={"says": says})
    put = js_round(c.counts(principal, x))
    if put > gets:
        return story.model_copy(update={"put": money(put, c.ccy), "says": "It pays back less than was put in."})
    earned = WIDE.subtract(gets, put)
    return story.model_copy(update={"put": money(put, c.ccy), "earned": money(earned, c.ccy)})


def together(c: Ctx, items: Sequence[Payout]) -> tuple[PaidTogether, ...]:
    """The days two or more of the soonest payouts share, each added up from the figures shown (MA-483); a day with one
    that is no sum of what was put in and earned is not added up."""
    out: list[PaidTogether] = []
    for on in dict.fromkeys(p.on for p in items):
        same = [p for p in items if p.on == on]
        stories = [p.story for p in same if p.story is not None]
        put = [s.put.amount for s in stories if s.put is not None and s.earned is not None]
        if len(same) == 1 or len(put) < len(same):
            continue
        gets, first = sum_of([p.gets.amount for p in same]), stories[0]
        out.append(
            PaidTogether(
                on=on,
                gets=money(gets, c.ccy),
                story=PayoutStory(
                    rate=first.rate if all(s.rate == first.rate for s in stories) else None,
                    put=money(sum_of(put), c.ccy),
                    earned=money(WIDE.subtract(gets, sum_of(put)), c.ccy),
                    opened=first.opened if all(s.opened == first.opened for s in stories) else None,
                    gone=first.gone if all(s.gone == first.gone for s in stories) else None,
                ),
            )
        )
    return tuple(out)


def payouts_of(c: Ctx, last: int, liquid: Decimal) -> Payouts | None:
    """Every asset with a day to pay out, the soonest first: what it pays, or what a policy assures, or what it is worth
    today, at the view's share. Each has its day, how soon that is, its name in its parts, how it came to be (MA-483),
    and what is then ready to spend (MA-504): the `liquid` of today and every payout up to that day's last. One that is
    ready to spend already, as a deposit that has matured is, adds only what it pays over its value today, or it would
    count twice.

    The soonest are the first `SOONEST` and the others of the last one's day, so that no day and no sum stops in the
    middle of one, each with its share of them together (MA-481); every later one is in `rest`."""

    def matures(x: Holding) -> str:
        return text_attr(x, "maturity_date") or ""

    paying = sorted((x for x in assets_of(c.h) if matures(x) and weight(x.record.owners, c.view) > 0), key=matures)
    items: list[Payout] = []
    so_far, ready = ZERO, liquid
    ready_on: dict[str, Decimal] = {}  # a day's figure is its last row's
    for x in paying:
        gets, note = money_attr(x, "at_maturity"), None
        if gets is None:
            gets, note = money_attr(x, "sum_assured"), SUM_ASSURED
        if gets is None:
            gets, note = amount_of(x), WORTH_TODAY
        shown_gets = js_round(c.counts(gets, x))
        so_far = WIDE.add(so_far, shown_gets)
        day = matures(x)
        already = js_round(c.counts(amount_of(x), x)) if side_of(x, c.today) == "liquid" else ZERO
        ready = ready_on[day] = WIDE.add(ready, WIDE.subtract(shown_gets, already))
        p = day_parts(day)
        at = max(1, months_from(c.month, day))  # one due this month, or gone by, is paid by the first month ahead
        days, named = days_between(c.today, day), name_parts(shown(x))
        items.append(
            Payout(
                id=x.record.record_id,
                name=shown(x),
                href=f"/assets/{x.record.record_id}",
                gets=money(shown_gets, c.ccy),
                note=note,
                whose=owner_names(c.h, x.record.owners),
                day=f"{'Was due ' if day < c.today else ''}{p.day} {p.month} {p.year}",
                at_month=at if at <= last else None,
                so_far=money(so_far, c.ccy),
                ready=money(ready, c.ccy),
                on=day,
                days=days,
                wait=how_soon(days),
                place=named.place,
                term=named.what,
                what=what_of(x),
                where=x.record.country,
                form=form_of(x),
                digits=named.digits,
                story=story_of(c, x, shown_gets, note),
            )
        )
    if not items:
        return None
    last_day = items[:SOONEST][-1].on
    soonest = [p for p in items if p.on <= last_day]
    total = soonest[-1].so_far

    def ready_then(p: Payout) -> Fig:
        return money(ready_on[p.on], c.ccy)

    shared = tuple(
        p.model_copy(update={"share": clamp_share(p.gets.amount, total.amount), "ready": ready_then(p)})
        for p in soonest
    )
    rest = tuple(p.model_copy(update={"ready": ready_then(p)}) for p in items[len(soonest) :])
    return Payouts(items=shared, rest=rest, total=total, more=len(rest), together=together(c, shared))


# ---------- what is owned, and each part of it picked ----------


class Piece(NamedTuple):
    """An asset as a pick holds it: its kind on the page, and what the pick has of it, in the page's currency."""

    holding: Holding
    kind: str
    value: Decimal

    @property
    def country(self) -> str:
        return self.holding.record.country


type Keep = Callable[[Piece], bool]


def pieces_of(c: Ctx, view: str) -> tuple[Piece, ...]:
    """What `view` has of each asset, the largest first and an account that is overdrawn last. One worth nothing is no
    part of the page."""
    held = [Piece(x, ring_class(x), c.counts(amount_of(x), x, view)) for x in assets_of(c.h)]
    return tuple(sorted((p for p in held if p.value != 0), key=lambda p: p.value, reverse=True))  # stable


class Owned(NamedTuple):
    """What the view owns and the parts a member may pick of it, each in the page's order: the kinds, the members (in
    the household's view alone) with what each has, and the countries; one with nothing but an overdraft is left out.
    `open_to` are the members whose own part the reader may see beyond their share of the whole: those they have a tab
    for (ARCHITECTURE §4.5)."""

    pieces: tuple[Piece, ...]
    kinds: tuple[RingKind, ...]
    members: Mapping[str, tuple[Piece, ...]]
    open_to: frozenset[str]
    countries: tuple[str, ...]

    @property
    def told(self) -> bool:
        """Whether each member's part of a kind or a country is shown: only to a reader with every member's tab, for the
        one left out could be worked out from the rest."""
        return bool(self.members) and self.open_to >= self.members.keys()


def owned(c: Ctx) -> Owned:
    pieces = pieces_of(c, c.view)
    members: dict[str, tuple[Piece, ...]] = {}
    if c.view == HOUSEHOLD_VIEW:
        # An owner the household no longer lists still has their part, so the bars add up.
        owners = [o.member for p in pieces for o in p.holding.record.owners]
        ids = dict.fromkeys([*(m.member_id for m in c.h.members), *owners])
        members = {i: theirs for i in ids if (theirs := pieces_of(c, i)) and theirs[0].value > 0}
    held = {p.country for p in pieces if p.value > 0}
    return Owned(
        pieces=pieces,
        kinds=tuple(k for k in KINDS if any(p.kind == k.id and p.value > 0 for p in pieces)),
        members=members,
        open_to=frozenset(members) if c.reader.member.sees_everything else frozenset(c.reader.tabs),
        countries=(*(i for i in COUNTRY_LONG if i in held), *sorted(held - COUNTRY_LONG.keys())),
    )


def worth(pieces: Sequence[Piece], keep: Keep) -> Decimal:
    """What `keep` keeps comes to, an overdraft taken off what is beside it, as What we own and owe has it; never under
    nothing, for no bar or slice can draw less."""
    return max(ZERO, sum_of([p.value for p in pieces if keep(p)]))


def slices(c: Ctx, o: Owned, pieces: Sequence[Piece], total: Decimal, *, of_whole: bool = False) -> tuple[Slice, ...]:
    """Every kind the view holds, with what `pieces` have of each: one they have none of stays, at nothing. `of_whole`
    says what part of all the view has of the kind that is (MA-504)."""

    def by_kind(held: Sequence[Piece]) -> list[Decimal]:
        return [worth(held, lambda p, k=k: p.kind == k.id) for k in o.kinds]

    theirs = by_kind(pieces)
    of = [clamp_share(n, whole) if of_whole else None for n, whole in zip(theirs, by_kind(o.pieces), strict=True)]
    return tuple(
        Slice(
            id=f"kind:{k.id}",
            label=k.label,
            tone=k.tone,
            fig=money(cut.fig, c.ccy),
            share=cut.share,
            pct=cut.pct,
            of=part,
        )
        for k, cut, part in zip(o.kinds, cuts(theirs, total, c.ccy), of, strict=True)
    )


def whole_bars(c: Ctx, o: Owned, total: Decimal) -> tuple[Bar, ...]:
    """Each member's part of all the view owns, which is their figure on every page (`member_shares`, MA-488). No bar
    can draw less than nothing, so one who is overdrawn as a whole has an empty one, and the others share the total."""
    theirs = member_shares(c.h, assets_of(c.h), c.ccy)
    figs = share_out([max(ZERO, theirs[i]) for i in o.members], total, c.ccy)
    bars = member_bars(c, o, lambda _: True, total)
    return tuple(bar.model_copy(update={"fig": money(n, c.ccy)}) for bar, n in zip(bars, figs, strict=True))


def _bars(c: Ctx, named: Sequence[tuple[str, str]], values: Sequence[Decimal], total: Decimal) -> tuple[Bar, ...]:
    return tuple(
        Bar(id=i, label=label, fig=money(cut.fig, c.ccy), share=cut.share, pct=cut.pct)
        for (i, label), cut in zip(named, cuts(values, total, c.ccy), strict=True)
    )


def member_bars(c: Ctx, o: Owned, keep: Keep, total: Decimal) -> tuple[Bar, ...]:
    """Each member's part of what `keep` keeps."""
    named = [(f"member:{i}", name_of_member(c.h, i)) for i in o.members]
    return _bars(c, named, [worth(theirs, keep) for theirs in o.members.values()], total)


def country_bars(c: Ctx, o: Owned, pieces: Sequence[Piece], total: Decimal) -> tuple[Bar, ...]:
    named = [(f"country:{i}", COUNTRY_LONG.get(i, i)) for i in o.countries]
    return _bars(c, named, [worth(pieces, lambda p, i=i: p.country == i) for i in o.countries], total)


def rows_of(c: Ctx, pieces: Sequence[Piece], view: str) -> tuple[OwnedRow, ...]:
    """The largest of `pieces`, each at its own worth: the record says the same when it opens. A part of a joint record
    says whose part it is. An overdrawn account is none of the largest."""
    tones: Mapping[str, KindTone] = {k.id: k.tone for k in KINDS}

    def note(p: Piece) -> str:
        share = weight(p.holding.record.owners, view)
        if share == 1:
            return asset_note(c.h, p.holding)
        mine = view == c.view and view == c.reader.member.member_id
        whose_part = "Your" if mine else possessive(name_of_member(c.h, view))
        return f"{whose_part} {share_noun(WIDE.multiply(share, HUNDRED))}"

    return tuple(
        OwnedRow(
            id=p.holding.record.record_id,
            name=shown(p.holding),
            tone=tones[p.kind],
            note=note(p),
            fig=money(p.value, c.ccy),
            href=f"/assets/{p.holding.record.record_id}",
            what=what_of(p.holding),
            where=p.country,
            form=form_of(p.holding),
            side=WIDE.sqrt(clamp_share(p.value, pieces[0].value)),
            drawn=drawn_of(c.h, p.holding),
        )
        for p in pieces[:LARGEST]
        if p.value > 0
    )


def picks_of(c: Ctx, own: Decimal) -> tuple[Pick, ...]:
    """The three cards for the whole and for each part of it the reader may see. The group that holds the pick keeps the
    whole, so its bars stay where they are; the others hold the pick's part, and add up to it."""
    o = owned(c)
    if own <= 0 or not o.pieces:
        return ()
    title = f"What {whose(c.h, c.reader, c.view).what.removeprefix('what ')}"
    kinds = slices(c, o, o.pieces, own)
    members = whole_bars(c, o, own)
    countries = country_bars(c, o, o.pieces, own)

    def own_card(
        said: str, fig: Decimal, held: tuple[Slice, ...], link: str = "Assets", href: str = "/assets"
    ) -> OwnCard:
        return OwnCard(
            title=said, fig=money(fig, c.ccy), note="at today\u2019s values", link=link, href=href, kinds=held
        )

    def of_kind(k: RingKind, total: Decimal) -> Pick:
        theirs = [p for p in o.pieces if p.kind == k.id]
        return Pick(
            id=f"kind:{k.id}",
            own=own_card(title, own, kinds, k.label, f"/assets/kind/{k.id}"),
            whose=WhoseCard(
                sub=k.label,
                sub_fig=money(total, c.ccy),
                members=member_bars(c, o, lambda p: p.kind == k.id, total) if o.told else (),
                countries=country_bars(c, o, theirs, total),
            ),
            largest=LargestCard(title=f"Largest: {k.label.lower()}", rows=rows_of(c, theirs, c.view)),
        )

    def of_member(member_id: str, total: Decimal) -> Pick:
        name, theirs = name_of_member(c.h, member_id), o.members[member_id]
        return Pick(
            id=f"member:{member_id}",
            own=own_card(f"What {name} owns", total, slices(c, o, theirs, total, of_whole=True)),
            whose=WhoseCard(sub=f"{name}, by country", members=members, countries=country_bars(c, o, theirs, total)),
            largest=LargestCard(title=f"{possessive(name)} largest", rows=rows_of(c, theirs, member_id)),
        )

    def of_country(code: str, total: Decimal) -> Pick:
        theirs = [p for p in o.pieces if p.country == code]
        where = f"in {'the UK' if code == 'GB' else COUNTRY_SHORT.get(code, code)}"
        return Pick(
            id=f"country:{code}",
            own=own_card(f"{title} {where}", total, slices(c, o, theirs, total, of_whole=True)),
            whose=WhoseCard(
                sub=f"Members\u2019 shares {where}" if o.told else f"Only what is {where}",
                members=member_bars(c, o, lambda p: p.country == code, total) if o.told else (),
                countries=countries,
            ),
            largest=LargestCard(title=f"Largest {where}", rows=rows_of(c, theirs, c.view)),
        )

    whole = Pick(
        id=ALL,
        own=own_card(title, own, kinds),
        whose=WhoseCard(sub="Tap a bar to see only that part", members=members, countries=countries),
        largest=LargestCard(title="Largest", rows=rows_of(c, o.pieces, c.view)),
    )
    return (
        whole,
        *(of_kind(k, x.fig.amount) for k, x in zip(o.kinds, kinds, strict=True)),
        *(of_member(i, x.fig.amount) for i, x in zip(o.members, members, strict=True) if i in o.open_to),
        *(of_country(i, x.fig.amount) for i, x in zip(o.countries, countries, strict=True)),
    )


# ---------- the page ----------


def months_page(c: Ctx) -> HomeMonths:
    t = in_display(c.h, c.view, c.ccy)
    own = t.own
    o = owing(c)
    # With nothing owed but a card in credit there is no debt to follow, so nothing is owed here.
    left = lefts(c, o, t.owe if o.falls or o.stays else ZERO)
    peak = max(left.owed)
    top = WIDE.multiply(peak, HEADROOM)
    whose_total = {HOUSEHOLD_VIEW: "our", c.reader.member.member_id: "my"}.get(c.view) or possessive(
        name_of_member(c.h, c.view)
    )
    return HomeMonths(
        total=headline(c, t),
        owed_label="Owed",
        net_label="Net worth",
        months=tuple(month_of(c, m, left.owed, own, top) for m in range(len(left.owed))),
        debt="falls" if o.falls else "stays" if o.stays else "none",
        line=line_of(c, o, left, top, peak) if o.falls else None,
        stays_text=f"{o.lacks.stays}, so there is no line to follow yet." if o.stays and not o.falls else None,
        none_text=None
        if o.falls or o.stays
        else f"Nothing is owed, so net worth is the whole of {whose_total} total wealth.",
        loans=loans_of(c, o, left),
        payouts=payouts_of(c, o.last, t.liquid),
        picks=picks_of(c, own),
        house=house_of(o, left, own),
        outgoing=outgoing_of(c, o),
    )


def compose_home(h: HouseholdFigures, reader: Reader, view: str, currency: Currency) -> Home:
    """Home for `reader`, in `view` (the household when the reader has no tab for it) and `currency`."""
    known = resolve_view(reader, view)
    views = views_of(h, reader)
    who = next((v.label for v in views if v.id == known), HOUSEHOLD_LABEL)
    today = h.today.isoformat()
    return Home(
        empty=not h.holdings,
        head=f"{who} · {day_label(today)}",
        view=known,
        views=views,
        currency=currency,
        rate=rate_line(h, currency),
        foot=FOOT,
        page=months_page(Ctx(h, reader, known, currency, today)) if h.holdings else None,
    )
