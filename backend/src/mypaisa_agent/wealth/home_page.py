"""Home, pick a month (MA-477, docs/backend/home-month-design.md §3): total wealth, what is owed each month until the
last loan ends, what pays out next, and what is owned by kind, member and country, ready for each part a member picks.

Today's total, owed and net worth are the Overview's (`wealth/totals.py`), and a month ahead is Debts' own reading of
the same loans (`debts.lefts_in`), so Home never says a figure another page does not. Nothing owned is grown: a month
ahead is today's total less what is owed then.

Every figure is worked out in `WIDE` and rounded once, where it is shown, and every split of one adds up to it
(`share_out`). What stays as it is month after month is rounded on its own, so it never moves by a pound as the month
does. Pure: no I/O."""

from collections.abc import Callable, Mapping, Sequence
from decimal import Decimal
from typing import NamedTuple

from mypaisa_agent.domain.asset_sheet import ChartTick
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, Holding, HouseholdFigures, Reader
from mypaisa_agent.domain.home_page import (
    Bar,
    Home,
    HomeLoan,
    HomeMonths,
    KindTone,
    LargestCard,
    Line,
    LoanLeft,
    Month,
    OwnCard,
    OwnedRow,
    Payout,
    Payouts,
    Pick,
    Slice,
    Stat,
    Total,
    TotalFig,
    WhoseCard,
)
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.numbers import decimal_text
from mypaisa_agent.domain.rates import CURRENCY_ORDER, POUND
from mypaisa_agent.wealth.assets import share_noun, shown
from mypaisa_agent.wealth.charts import THOUSAND, scale_label
from mypaisa_agent.wealth.debts import Worked, debt_of, lefts_in, loan_of, month_year, name_shown, payment_in
from mypaisa_agent.wealth.deposits import add_months, months_from
from mypaisa_agent.wealth.fx import CURRENCY_SYMBOL, in_head, rate_pair
from mypaisa_agent.wealth.home import FOOT, HOUSEHOLD_LABEL, money, rate_line, resolve_view, views_of
from mypaisa_agent.wealth.own_owe import KINDS, RingKind, ring_class, whose
from mypaisa_agent.wealth.record_words import SHORT_LOANS
from mypaisa_agent.wealth.rounding import ONE, WIDE, ZERO, clamp_share, js_round, largest_remainder, ratio, sum_of
from mypaisa_agent.wealth.rows import (
    asset_note,
    money_attr,
    name_of,
    name_of_member,
    owner_names,
    short_name,
    text_attr,
)
from mypaisa_agent.wealth.shares import weight
from mypaisa_agent.wealth.totals import Totals, amount_of, assets_of, debts_of, in_display, totals
from mypaisa_agent.wealth.words import (
    COUNTRY_LONG,
    COUNTRY_SHORT,
    HUNDRED,
    day_label,
    day_parts,
    possessive,
)

ALL = "all"
SOONEST = 5  # the payouts listed before the rest are counted
LARGEST = 7
MONTH_TEXT = 7
HEADROOM = Decimal("1.065")  # how much taller than the most owed the line's box is, as the board draws it
NICE = tuple(Decimal(n) for n in ("1", "1.5", "2", "2.5", "3", "4", "5", "6", "8"))
YEAR_STEPS = (1, 2, 5, 10, 20, 50, 100)
YEARS_SHOWN = 5  # beside "Today", so six labels at most
APART = Decimal("0.1")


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


def share_out(parts: Sequence[Decimal], total: Decimal) -> tuple[Decimal, ...]:
    """`parts` as whole numbers that add up to `total`, by largest remainder. A total rounded in pounds and then
    converted can sit some rupees from its parts' own sum: each part then takes its share of the total first, so what is
    left over is never given to a part that has nothing."""
    whole = sum_of(parts)
    if whole == 0 or js_round(whole) == total:
        return largest_remainder(parts, total)
    return largest_remainder([WIDE.divide(WIDE.multiply(p, total), whole) for p in parts], total)


def pct_words(part: Decimal, pct: Decimal) -> str:
    """A whole percentage, and "under 1%" for a part that is there and rounds to none."""
    return "under 1%" if part > 0 and pct == 0 else f"{decimal_text(pct)}%"


class Cut(NamedTuple):
    """One part of a split: its figure, its share of the whole, and that in words."""

    fig: Decimal
    share: Decimal
    pct: str


def cuts(parts: Sequence[Decimal], total: Decimal) -> tuple[Cut, ...]:
    """`parts` of a whole shown as `total`, adding up in money and in whole percentages."""
    whole = sum_of(parts)
    shares = [ratio(p, whole) for p in parts]
    pcts = share_out([WIDE.multiply(s, HUNDRED) for s in shares], HUNDRED if whole > 0 else ZERO)
    return tuple(
        Cut(fig, share, pct_words(part, pct))
        for part, share, pct, fig in zip(parts, shares, pcts, share_out(parts, total), strict=True)
    )


# ---------- the headline ----------


def headline(c: Ctx, t: Totals) -> Total:
    """The total in every currency, and what stands under it: what is ready to spend, and what every deposit with a
    maturity value on record brings it to."""
    own = {ccy: in_display(t, ccy, c.h.rates).own for ccy in CURRENCY_ORDER}
    stats = [
        Stat(
            id="ready",
            label="Ready to spend",
            note="cash and investments",
            fig=money(in_display(t, c.ccy, c.h.rates).liquid, c.ccy),
        )
    ]
    growing = [
        c.counts(WIDE.subtract(gets, amount_of(x)), x)
        for x in assets_of(c.h)
        if weight(x.record.owners, c.view) > 0 and (gets := money_attr(x, "at_maturity")) is not None
    ]
    if growing:
        to_come = js_round(sum_of(growing))
        at_maturity = WIDE.add(own[c.ccy], to_come)
        stats += [
            Stat(
                id="maturity",
                label="At maturity",
                note="once every deposit pays out",
                fig=money(at_maturity, c.ccy),
            ),
            Stat(id="to_come", label="Still to come", note="from deposits", fig=money(to_come, c.ccy)),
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
    is paid off (`ends`, "YYYY-MM") and that month's place on the page (`at`), and those that stay as they are."""

    falls: tuple[Worked, ...]
    ends: tuple[str, ...]
    at: tuple[int, ...]
    stays: tuple[Worked, ...]
    stay_raw: tuple[Decimal, ...]

    @property
    def last(self) -> int:
        return max(self.at, default=0)

    @property
    def lacks(self) -> Lack:
        """A date, or, when any of them has one, a payment that clears it."""
        return NO_DATE if all(x.d.ends is None for x in self.stays) else NO_PAYMENT


def owing(c: Ctx) -> Owing:
    live = [
        Worked(d, weight(d.owners, c.view), loan_of(c.today, d))
        for d in (debt_of(x, ()) for x in debts_of(c.h))
        if weight(d.owners, c.view) > 0 and d.balance > 0
    ]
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
        stay_raw=tuple(c.counts(x.d.balance, x.d.holding) for x in stays),
    )


class Lefts(NamedTuple):
    """What is owed at each month, and each debt's part of it, whole: every month's parts add up to that month's."""

    owed: tuple[Decimal, ...]
    falls: tuple[tuple[Decimal, ...], ...]  # a month, then a debt, in `Owing`'s order
    fall_raw: tuple[tuple[Decimal, ...], ...]
    stays: tuple[tuple[Decimal, ...], ...]


def lefts(c: Ctx, o: Owing, owed_today: Decimal) -> Lefts:
    """Month 0 is today, what is owed being the Overview's figure; a month ahead is Debts' reading, rounded once. What
    stays is rounded on its own and the rest shared among the loans that clear, so it is the same every month."""
    raw = [tuple(c.counts(x.d.balance, x.d.holding) for x in o.falls)]
    raw += [tuple(lefts_in(o.falls, add_months(c.month, m), c.ccy, c.h.rates)) for m in range(1, o.last + 1)]
    owed = [owed_today, *(js_round(sum_of([*month, *o.stay_raw])) for month in raw[1:])]
    kept = [min(n, js_round(sum_of(o.stay_raw))) if o.falls else n for n in owed]
    return Lefts(
        owed=tuple(owed),
        falls=tuple(share_out(month, n - k) for month, n, k in zip(raw, owed, kept, strict=True)),
        fall_raw=tuple(raw),
        stays=tuple(share_out(o.stay_raw, k) for k in kept),
    )


def month_of(c: Ctx, m: int, owed: Decimal, own: Decimal, top: Decimal) -> Month:
    """The page at month `m`. More owed than owned has no part that is ours, and says how much more."""
    if owed > own:
        owed_pct = WIDE.multiply(ratio(owed, own), HUNDRED) if own > 0 else HUNDRED
        ours, theirs = "0%", f"{decimal_text(js_round(owed_pct))}%"
    else:
        mine, owes = (cut.pct for cut in cuts([own - owed, owed], own))
        ours, theirs = ("100%" if own == 0 else mine), owes
    return Month(
        label=month_year(add_months(c.month, m)) if m else "Today",
        owed=money(owed, c.ccy),
        net=money(WIDE.subtract(own, owed), c.ccy),
        up=clamp_share(owed, top),
        owed_share=ONE if owed > own else clamp_share(owed, own),
        owed_pct=theirs,
        ours_pct=ours,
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

    years = every(next(step for step in YEAR_STEPS if fits(step)))
    return ChartTick(label="Today", at=ZERO), *(ChartTick(label=str(year), at=at) for year, at in years)


def line_of(c: Ctx, o: Owing, top: Decimal, peak: Decimal) -> Line:
    """What the line is drawn on, the part of it that never falls, and when the rest is paid."""
    by = month_year(max(o.ends))
    flat = js_round(sum_of(o.stay_raw))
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
    · Fern Bank" says "Fern Bank home loan"."""
    name = name_of(x.d.holding)
    _, bracket, inside = name.removesuffix(")").rpartition(" (")
    own = inside.partition(",")[0] if bracket and name.endswith(")") else name[len(short) :].lstrip(" ·,")
    if not own or not name.startswith(short):
        return name_shown(x.d)
    kind = short if short[1:2].isupper() else short[:1].lower() + short[1:]
    return f"{own.strip()} {kind}"


def buttons_of(debts: Sequence[Worked]) -> Mapping[str, str]:
    """What each debt's button says, no two alike: its short name, or what tells it apart, or its whole name."""
    shorts = [short_loan(x) for x in debts]
    said = [s if shorts.count(s) == 1 else told_apart(x, s) for x, s in zip(debts, shorts, strict=True)]
    return {x.d.id: s if said.count(s) == 1 else name_shown(x.d) for x, s in zip(debts, said, strict=True)}


def loans_of(c: Ctx, o: Owing, left: Lefts) -> tuple[HomeLoan, ...]:
    """Each debt with what is left of it: those that clear up to the month before they do, those that stay for every
    month."""
    buttons = buttons_of((*o.falls, *o.stays))

    def loan(x: Worked, ends: str | None, at: int | None, lefts_shown: Sequence[LoanLeft]) -> HomeLoan:
        payment = c.counts(payment_in(x.d, max(x.loan.next, c.month)), x.d.holding)
        no_payment = "Stays as it is" if ends is None else "No payment on record"
        said = ends or (x.d.ends or "")[:MONTH_TEXT]
        return HomeLoan(
            id=x.d.id,
            name=name_shown(x.d),
            short=buttons[x.d.id],
            href=f"/debts/{x.d.id}",
            payment=money(payment, c.ccy, post=" a month") if payment > 0 else None,
            stays=None if payment > 0 else no_payment,
            ends=f"Ends {month_year(said)}" if said else "No end date on record",
            end_label=month_year(ends) if ends is not None else None,
            at_month=at,
            left=tuple(lefts_shown),
        )

    falling = [
        loan(
            x,
            o.ends[i],
            o.at[i],
            [
                LoanLeft(
                    fig=money(left.falls[m][i], c.ccy), share=clamp_share(left.fall_raw[m][i], left.fall_raw[0][i])
                )
                for m in range(o.at[i])
            ],
        )
        for i, x in enumerate(o.falls)
    ]
    staying = [
        loan(x, None, None, [LoanLeft(fig=money(month[i], c.ccy), share=ONE) for month in left.stays])
        for i, x in enumerate(o.stays)
    ]
    return *falling, *staying


# ---------- what pays out ----------


def payouts_of(c: Ctx, last: int) -> Payouts | None:
    """Every asset with a day to pay out, the soonest first: what it pays, or what a policy assures, or what it is worth
    today, at the view's share."""

    def matures(x: Holding) -> str:
        return text_attr(x, "maturity_date") or ""

    paying = sorted((x for x in assets_of(c.h) if matures(x) and weight(x.record.owners, c.view) > 0), key=matures)
    items: list[Payout] = []
    so_far = ZERO
    for x in paying[:SOONEST]:
        gets, note = money_attr(x, "at_maturity"), None
        if gets is None:
            gets, note = money_attr(x, "sum_assured"), "sum assured"
        if gets is None:
            gets, note = amount_of(x), "worth today"
        shown_gets = js_round(c.counts(gets, x))
        so_far = WIDE.add(so_far, shown_gets)
        day = matures(x)
        p = day_parts(day)
        at = max(1, months_from(c.month, day))  # one due this month, or gone by, is paid by the first month ahead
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
            )
        )
    return Payouts(items=tuple(items), total=money(so_far, c.ccy), more=len(paying) - len(items)) if items else None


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
    """What `view` has of each asset worth something, the largest first."""
    held = [Piece(x, ring_class(x), c.counts(amount_of(x), x, view)) for x in assets_of(c.h)]
    return tuple(sorted((p for p in held if p.value > 0), key=lambda p: p.value, reverse=True))  # stable


class Owned(NamedTuple):
    """What the view owns and the parts a member may pick of it, each in the page's order: the kinds, the members (in
    the household's view alone) with what each has, and the countries."""

    pieces: tuple[Piece, ...]
    kinds: tuple[RingKind, ...]
    members: Mapping[str, tuple[Piece, ...]]
    countries: tuple[str, ...]


def owned(c: Ctx) -> Owned:
    pieces = pieces_of(c, c.view)
    members: dict[str, tuple[Piece, ...]] = {}
    if c.view == HOUSEHOLD_VIEW:
        # An owner the household no longer lists still has their part, so the bars add up.
        owners = [o.member for p in pieces for o in p.holding.record.owners]
        ids = dict.fromkeys([*(m.member_id for m in c.h.members), *owners])
        members = {i: theirs for i in ids if (theirs := pieces_of(c, i))}
    held = {p.country for p in pieces}
    return Owned(
        pieces=pieces,
        kinds=tuple(k for k in KINDS if any(p.kind == k.id for p in pieces)),
        members=members,
        countries=(*(i for i in COUNTRY_LONG if i in held), *sorted(held - COUNTRY_LONG.keys())),
    )


def worth(pieces: Sequence[Piece], keep: Keep) -> Decimal:
    return sum_of([p.value for p in pieces if keep(p)])


def slices(c: Ctx, o: Owned, pieces: Sequence[Piece], total: Decimal) -> tuple[Slice, ...]:
    """Every kind the view holds, with what `pieces` have of each: one they have none of stays, at nothing."""
    parts = cuts([worth(pieces, lambda p, k=k: p.kind == k.id) for k in o.kinds], total)
    return tuple(
        Slice(id=f"kind:{k.id}", label=k.label, tone=k.tone, fig=money(cut.fig, c.ccy), share=cut.share, pct=cut.pct)
        for k, cut in zip(o.kinds, parts, strict=True)
    )


def _bars(c: Ctx, named: Sequence[tuple[str, str]], values: Sequence[Decimal], total: Decimal) -> tuple[Bar, ...]:
    return tuple(
        Bar(id=i, label=label, fig=money(cut.fig, c.ccy), share=cut.share, pct=cut.pct)
        for (i, label), cut in zip(named, cuts(values, total), strict=True)
    )


def member_bars(c: Ctx, o: Owned, keep: Keep, total: Decimal) -> tuple[Bar, ...]:
    named = [(f"member:{i}", name_of_member(c.h, i)) for i in o.members]
    return _bars(c, named, [worth(theirs, keep) for theirs in o.members.values()], total)


def country_bars(c: Ctx, o: Owned, pieces: Sequence[Piece], total: Decimal) -> tuple[Bar, ...]:
    named = [(f"country:{i}", COUNTRY_LONG.get(i, i)) for i in o.countries]
    return _bars(c, named, [worth(pieces, lambda p, i=i: p.country == i) for i in o.countries], total)


def rows_of(c: Ctx, pieces: Sequence[Piece], view: str) -> tuple[OwnedRow, ...]:
    """The largest of `pieces`, each at its own worth: the record says the same when it opens. A part of a joint record
    says whose part it is."""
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
        )
        for p in pieces[:LARGEST]
    )


def picks_of(c: Ctx, own: Decimal) -> tuple[Pick, ...]:
    """The three cards for the whole and for each part of it. The group that holds the pick keeps the whole, so its bars
    stay where they are; the others hold the pick's part, and add up to it."""
    o = owned(c)
    if own <= 0 or not o.pieces:
        return ()
    title = f"What {whose(c.h, c.reader, c.view).what.removeprefix('what ')}"
    kinds = slices(c, o, o.pieces, own)
    members = member_bars(c, o, lambda _: True, own)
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
                members=member_bars(c, o, lambda p: p.kind == k.id, total),
                countries=country_bars(c, o, theirs, total),
            ),
            largest=LargestCard(title=f"Largest: {k.label.lower()}", rows=rows_of(c, theirs, c.view)),
        )

    def of_member(member_id: str, total: Decimal) -> Pick:
        name, theirs = name_of_member(c.h, member_id), o.members[member_id]
        return Pick(
            id=f"member:{member_id}",
            own=own_card(f"What {name} owns", total, slices(c, o, theirs, total)),
            whose=WhoseCard(sub=f"{name}, by country", members=members, countries=country_bars(c, o, theirs, total)),
            largest=LargestCard(title=f"{possessive(name)} largest", rows=rows_of(c, theirs, member_id)),
        )

    def of_country(code: str, total: Decimal) -> Pick:
        theirs = [p for p in o.pieces if p.country == code]
        where = f"in {'the UK' if code == 'GB' else COUNTRY_SHORT.get(code, code)}"
        return Pick(
            id=f"country:{code}",
            own=own_card(f"{title} {where}", total, slices(c, o, theirs, total)),
            whose=WhoseCard(
                sub=f"Members\u2019 shares {where}" if o.members else f"Only what is {where}",
                members=member_bars(c, o, lambda p: p.country == code, total),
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
        *(of_member(i, x.fig.amount) for i, x in zip(o.members, members, strict=True)),
        *(of_country(i, x.fig.amount) for i, x in zip(o.countries, countries, strict=True)),
    )


# ---------- the page ----------


def months_page(c: Ctx) -> HomeMonths:
    t = totals(c.h, c.view)
    shown_totals = in_display(t, c.ccy, c.h.rates)
    own = shown_totals.own
    o = owing(c)
    # A member's net worth is their part of the household's, rounded with everyone's, so it can sit a pound from what
    # they own less what they owe. That pound is never shown as owed by someone who owes nothing.
    owed_today = max(ZERO, shown_totals.owe) if o.falls or o.stays else ZERO
    left = lefts(c, o, owed_today)
    peak = max(left.owed)
    top = WIDE.multiply(peak, HEADROOM)
    whose_total = {HOUSEHOLD_VIEW: "our", c.reader.member.member_id: "my"}.get(c.view) or possessive(
        name_of_member(c.h, c.view)
    )
    return HomeMonths(
        total=headline(c, t),
        owed_label="Owed",
        net_label="Net worth",
        months=tuple(month_of(c, m, owed, own, top) for m, owed in enumerate(left.owed)),
        debt="falls" if o.falls else "stays" if o.stays else "none",
        line=line_of(c, o, top, peak) if o.falls else None,
        stays_text=f"{o.lacks.stays}, so there is no line to follow yet." if o.stays and not o.falls else None,
        none_text=None
        if o.falls or o.stays
        else f"Nothing is owed, so net worth is the whole of {whose_total} total wealth.",
        loans=loans_of(c, o, left),
        payouts=payouts_of(c, o.last),
        picks=picks_of(c, own),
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
