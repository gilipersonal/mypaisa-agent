"""Every investment together (MA-459, docs/backend/investments-design.md §3): one curve of the accounts that have a
history, one return over them all, and each under whose it is.

**The group** is every open record in the Investments class that counts in the view, accounts and single funds and
shares alike, each at the view's share of it, so its total is the list's own (`assets.kind_total`).

**The combined curve** draws the accounts with two balances or more and a dated payment in. There is a dot on each day
any of them was read. It adds each one's last known balance by then, and the money in by that balance's own day, never
by the dot's: so a dot's gain is exactly the sum of the gains on record. An account joins at its first balance.

**The combined return** has two parts. The accounts with a dated payment in (D) are solved together: every counted
payment and each balance on its own day, at today's rate. The rest (R) are at the household's default. Each part weighs
as much as its balance today. Where D cannot be solved there is no return, and the default never stands in for it.

A return is worked out in pounds, so it is the same whatever currency the page is in. Every sum is in `WIDE`, rounded
once, where it is shown. Pure."""

from collections.abc import Sequence
from datetime import date
from decimal import Decimal
from typing import Final, NamedTuple

from mypaisa_agent.domain.asset_sheet import CurveSection, ReturnCell, ReturnsSection, SingleSection
from mypaisa_agent.domain.assets import AssetFigures, Bit, XirrChip, XirrMark, XirrPart, XirrWorking
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, Holding, Reader
from mypaisa_agent.domain.investments import AccountGroup, AccountRow, InvestmentsPage, InvestmentsPart
from mypaisa_agent.domain.members import Role
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.rates import POUND
from mypaisa_agent.wealth.accounts import (
    ASSUMED,
    MINUS,
    SEND_BOTH,
    Account,
    Gained,
    day_text,
    fees_said,
    gain_cell,
    gained,
    rate_way,
    read_account,
)
from mypaisa_agent.wealth.assets import APOSTROPHE, Held, Page, growths_of, is_account, kind_total, shown
from mypaisa_agent.wealth.curve import TWO_BALANCES, Curve, Dot, Told, amount, curve_section, gain_fig, gain_pct, whole
from mypaisa_agent.wealth.curve import words as said
from mypaisa_agent.wealth.fx import CURRENCY_SYMBOL, MONEY_WORDS, in_head, rate_text
from mypaisa_agent.wealth.home import resolve_view
from mypaisa_agent.wealth.parts import alt_of, beside_fig
from mypaisa_agent.wealth.returns import Flow, Growth, Solve, flow_of, xirr
from mypaisa_agent.wealth.rounding import WIDE, ZERO, js_round, largest_remainder, ratio, sum_of
from mypaisa_agent.wealth.rows import owner_names, text_attr
from mypaisa_agent.wealth.totals import INDIA, RUPEE, UK, member_name
from mypaisa_agent.wealth.words import (
    COUNTRY_SHORT,
    HUNDRED,
    capital,
    list_words,
    number_word,
    places_pct,
    plural,
    rate_pct_text,
)
from mypaisa_agent.wealth.xirr_steps import Solved, steps_working
from mypaisa_agent.wealth.xirr_words import (
    FROM_WORDS,
    NO_ROOT_INTRO,
    NOT_WORKED_OUT,
    ONE_SIDED_INTRO,
    assumed_title,
    payments_of,
    xirr_mark,
)

TITLE: Final = "Investments"
BOTH: Final = 2
NAMED: Final = 3  # past this many accounts, a line counts them
NOT_SOLVED: Final = "Not worked out"
NO_CURVE: Final = (
    "The curve draws the accounts with at least two balances and their payments by date, and none has both yet."
)
ADMIN_SENDS: Final = "An admin can send both in the chat."
ACCOUNTS_BELOW: Final = "assumed, not earned: the accounts are below what went in"
NOTHING_LEFT: Final = "The investments are worth nothing today, so there is no balance to weigh a return by."
DEFAULT_INTRO: Final = (
    "No dated payment is on record for any of them, so there is nothing to solve: this is the household\u2019s default "
    "growth. When the payments and their dates are on record, a real XIRR replaces it."
)
POOLED_INTRO: Final = (
    "Every payment in and out of every account is grown from its own day to the day that account\u2019s balance was "
    "read. The engine tries rates until one makes them all meet their balances together. The balances were read on "
    "different days, so there is no single total to check here: open an account to see its payments add up."
)


class Counted(NamedTuple):
    """An investment in the view: its ledger as read, how much of it counts, and the row's own figures."""

    held: Held
    account: Account

    @property
    def weight(self) -> Decimal:
        return self.held.weight

    @property
    def holding(self) -> Holding:
        return self.held.holding

    @property
    def solved(self) -> bool:
        """Whether its payments say when the money went in, so its return can be solved with the others'."""
        return bool(self.account.paid)


class Combined(NamedTuple):
    """The return over them all, as a percentage a year, or None: the solved part's rate, how many flows it was solved
    over, and each part's balance today in the page's currency."""

    rate: Decimal | None
    solved_rate: Decimal | None
    flows: int
    solve: Solve | None
    solved_value: Decimal
    assumed_value: Decimal


class Whole(NamedTuple):
    """The page being composed: who reads it, every investment in it, its total, and what to call them."""

    page: Page
    items: Sequence[Counted]
    total: Decimal

    @property
    def a(self) -> AssetFigures:
        return self.page.a

    @property
    def head(self) -> Currency:
        return self.page.head

    def counting(self, n: int) -> str:
        return plural(n, self.noun)

    def every(self, n: int) -> str:
        """ "both accounts", "all 6 accounts"; one alone is "1 account"."""
        if n == 1:
            return self.counting(n)
        return f"both {self.noun}s" if n == BOTH else f"all {self.counting(n)}"

    @property
    def noun(self) -> str:
        """ "account" while every one is; "investment" with a fund or a share among them."""
        return "account" if all(is_account(x.holding) for x in self.items) else "investment"

    def named(self, x: Counted) -> str:
        """ "Mashu\u2019s Stocks and Shares ISA"."""
        return f"{owner_names(self.a.figures, x.holding.record.owners)}{APOSTROPHE}s {shown(x.holding)}"

    def in_head(self, n: Decimal, x: Counted) -> Decimal:
        """An amount of the account's own, at the view's share of it, in the page's currency, unrounded."""
        return in_head(WIDE.multiply(n, x.weight), x.account.ccy, self.head, self.a.figures.rates)


# ---------- the curve ----------


def _drawn(items: Sequence[Counted]) -> list[Counted]:
    return [x for x in items if len(x.account.balances) >= TWO_BALANCES and x.solved]


def combined_dots(w: Whole, drawn: Sequence[Counted]) -> list[Dot]:
    """A dot on each day any of them was read: each account's last known balance by then, with its own money in by that
    balance's day."""
    read = [(x, [x.account.dot(b) for b in x.account.balances]) for x in drawn]
    out: list[Dot] = []
    for day in sorted({d.day for _, dots in read for d in dots}):
        last = [(x, [d for d in dots if d.day <= day][-1:]) for x, dots in read]
        known = [(x, d) for x, found in last for d in found]
        out.append(
            Dot(
                day,
                sum_of([w.in_head(d.balance, x) for x, d in known]),
                sum_of([w.in_head(d.paid, x) for x, d in known]),
                sum_of([w.in_head(d.taken, x) for x, d in known]),
            )
        )
    return out


def _curve(w: Whole) -> CurveSection | SingleSection:
    drawn = _drawn(w.items)
    if not drawn:
        sends = SEND_BOTH if w.page.reader.member.writes else ADMIN_SENDS
        return SingleSection(kind="single", title="No curve yet", text=f"{NO_CURVE} {sends}")
    dots = combined_dots(w, drawn)
    n, left = len(drawn), len(w.items) - len(drawn)
    held_in: list[Currency] = [x.account.ccy for x in drawn if x.account.ccy != w.head]
    others = list(dict.fromkeys(held_in))
    at_rate = f", {list_words([MONEY_WORDS[c][0] for c in others])} at today{APOSTROPHE}s rate" if others else ""
    rest = (
        f" The other {w.counting(left) if left > 1 else w.noun} {'are' if left > 1 else 'is'} not in it."
        if left
        else ""
    )
    last = dots[-1]
    way = "down" if last.gain < 0 else "up"
    gained_by = gain_pct(last.gain, last.paid).removeprefix(MINUS)
    return curve_section(
        Curve(
            dots=dots,
            steps=[(d.day, d.net) for d in dots],
            marks=(),
            ccy=w.head,
            today=w.a.figures.today,
            india=all(x.holding.record.country == INDIA for x in w.items),
            joined=max(x.account.balances[0].day for x in drawn),
        ),
        Told(
            title="Balance against money in",
            foot=(
                f"Drawn from the balances on record of {w.counting(n)}, a dot on each of the {len(dots)} days one "
                f"was read. Last known "
                f"balance: each dot adds what every account held when it was last read by then{at_rate}. Between them "
                f"the line is only a join.{rest}"
            ),
            aria=(
                f"The balances of {w.counting(n)} together against the money in, on {len(dots)} days from "
                f"{day_text(dots[0].day)} to {day_text(last.day)}, {way} {gained_by} by the last."
            ),
        ),
    )


# ---------- the return ----------


def pooled_flows(w: Whole) -> list[Flow]:
    """Every counted payment of the accounts that have one paid in, and each account's balance on its own day, summed by
    day, all in pounds and in day order."""
    rates = w.a.figures.rates
    solved = [x for x in w.items if x.solved]

    def pounds(n: Decimal, x: Counted) -> Decimal:
        return in_head(WIDE.multiply(n, x.weight), x.account.ccy, POUND, rates)

    flows = [f._replace(amount=pounds(f.amount, x)) for x in solved for f in map(flow_of, x.account.counted)]
    closing: dict[date, Decimal] = {}
    for x in solved:
        closing[x.account.as_of] = WIDE.add(closing.get(x.account.as_of, ZERO), pounds(x.account.value, x))
    flows += [Flow(day, n, "value") for day, n in closing.items()]
    return sorted(flows, key=lambda f: f.day)


def combined_return(w: Whole) -> Combined:
    """The return over every investment: what was solved and what was assumed, each by its balance today."""
    default = w.a.settings.default_growth_pct
    solved = sum_of([w.in_head(x.account.value, x) for x in w.items if x.solved])
    assumed = sum_of([w.in_head(x.account.value, x) for x in w.items if not x.solved])
    flows = pooled_flows(w)
    solve = xirr(flows) if flows else None
    found = None if solve is None or solve.rate is None else WIDE.multiply(solve.rate, HUNDRED)
    total = WIDE.add(solved, assumed)
    rate: Decimal | None = None
    if total > 0 and (solve is None or found is not None):
        parts = WIDE.add(WIDE.multiply(found or ZERO, solved), WIDE.multiply(default, assumed))
        rate = WIDE.divide(parts, total)
    return Combined(rate, found, len(flows), solve, solved, assumed)


def _names(w: Whole, items: Sequence[Counted]) -> str:
    return "" if len(items) > NAMED else f", {list_words([w.named(x) for x in items])},"


def _mixed_working(w: Whole, c: Combined, rate: Decimal, solved_rate: Decimal) -> XirrWorking:
    """The two parts and the sum that joins them, its balances rounded together so they add up to the total."""
    solved, rest = [x for x in w.items if x.solved], [x for x in w.items if not x.solved]
    default = w.a.settings.default_growth_pct
    of_solved, of_rest = largest_remainder([c.solved_value, c.assumed_value], w.total)
    those = (
        f"that {w.noun} are on record, it is"
        if len(rest) == 1
        else f"those {number_word(len(rest))} {w.noun}s are on record, they are"
    )
    together = "together " if len(solved) > 1 else ""
    solved_text, default_text = places_pct(solved_rate, 2), places_pct(default, 2)
    return XirrWorking(
        title=f"XIRR {places_pct(rate, 1)} a year, part of it assumed",
        intro=(
            f"{capital(w.every(len(w.items)))} count, in two parts. Each part weighs as much as its balance today, in "
            f"{MONEY_WORDS[w.head][0]}."
        ),
        parts=(
            XirrPart(
                label=f"Solved: {solved_text}",
                fig=whole(of_solved, w.head),
                share_text=places_pct(WIDE.multiply(ratio(of_solved, w.total), HUNDRED), 1),
                note=f"{w.counting(len(solved))} with dated payments, solved {together}over {c.flows} flows",
            ),
            XirrPart(
                label=f"Assumed: {default_text}",
                fig=whole(of_rest, w.head),
                share_text=places_pct(WIDE.multiply(ratio(of_rest, w.total), HUNDRED), 1),
                note=(
                    f"{w.counting(len(rest))} with no dated payment in{_names(w, rest)} at the household{APOSTROPHE}s "
                    "default"
                ),
            ),
        ),
        sum=(
            said("("),
            amount(of_solved, w.head),
            said(f" × {solved_text} + "),  # noqa: RUF001 - the board's multiplication sign
            amount(of_rest, w.head),
            said(f" × {default_text}) ÷ "),  # noqa: RUF001 - as above
            amount(w.total, w.head),
            said(f" = {places_pct(rate, 2)}"),
        ),
        note=f"The assumed part is not a measured return. When the dates for {those} solved too.",
    )


def _pooled_working(w: Whole, rate_pct: Decimal) -> XirrWorking:
    """Every account solved. When their balances were read on one day it is one account's working over all their
    payments (MA-462), in the page's currency at the day's rates, each payment naming its account when there are
    several. Read on different days, no one total closes the sum, so it says how they are joined."""
    days = {x.account.as_of for x in w.items}
    if len(days) > 1:
        return XirrWorking(title=f"XIRR: how {places_pct(rate_pct, 1)} a year is worked out", intro=POOLED_INTRO)
    several = len(w.items) > 1
    paid = [
        p._replace(
            amount=w.in_head(p.amount, x),
            what=" · ".join(t for t in (w.named(x) if several else None, p.what) if t) or None,
        )
        for x in w.items
        for p in payments_of(w.a, x.holding)
    ]
    return steps_working(
        Solved(
            payments=sorted(paid, key=lambda p: p.day),
            closing=next(iter(days)),
            balance=sum_of([w.in_head(x.account.value, x) for x in w.items]),
            rate=WIDE.divide(rate_pct, HUNDRED),
            ccy=w.head,
            today=w.a.figures.today,
            writes=w.page.reader.member.writes,
            accounts=len(w.items),
        )
    )


def _unsolved(intro: str) -> XirrWorking:
    return XirrWorking(title="XIRR not worked out", intro=intro)


def _xirr_cell(w: Whole, c: Combined, made: Gained | None) -> ReturnCell:
    """The combined return and its chip, which says at once how much of it is assumed."""
    default = w.a.settings.default_growth_pct
    n, rest = len(w.items), sum(1 for x in w.items if not x.solved)
    if c.rate is None:
        failed = c.solve is not None and c.solve.rate is None
        one_way = c.solve is not None and c.solve.reason == "one_sided"
        intro = (ONE_SIDED_INTRO if one_way else NO_ROOT_INTRO) if failed else NOTHING_LEFT
        why = "the flows on record give no yearly rate" if failed else "there is no balance to weigh it by"
        chip = XirrChip(method="xirr", text=NOT_SOLVED, tone="pause", working=_unsolved(intro))
        return ReturnCell(id="xirr", label="XIRR", text=NOT_SOLVED, note=(said(why),), chip=chip)
    text, up = places_pct(c.rate, 1), rate_way(c.rate)
    if c.solved_rate is None:
        up, rate = None, rate_pct_text(default)
        working = XirrWorking(title=assumed_title(rate), intro=DEFAULT_INTRO)
        chip = XirrChip(method="default", text=FROM_WORDS["default"], tone="pause", working=working)
        note = ACCOUNTS_BELOW if made is not None and js_round(made.gain) < 0 else ASSUMED
    elif rest == 0:
        working = _pooled_working(w, c.solved_rate)
        chip = XirrChip(method="xirr", text=FROM_WORDS["xirr"], tone="neutral", working=working)
        note = f"a year, from {plural(sum(len(x.account.counted) for x in w.items), 'payment')}"
    else:
        working = _mixed_working(w, c, c.rate, c.solved_rate)
        chip = XirrChip(method="xirr", text=f"{rest} of {n} default", tone="pause", working=working)
        note = f"a year, part assumed: {n - rest} solved, {rest} at the default {rate_pct_text(default)}"
    return ReturnCell(id="xirr", label="XIRR", text=text, up=up, note=(said(note),), chip=chip)


def _left_out(w: Whole) -> tuple[tuple[Bit, ...], ...]:
    """The investments in the total but not in the gain, by name up to three; and the payments no balance holds yet."""
    unknown = [x for x in w.items if x.account.gain is None]
    out: list[tuple[Bit, ...]] = []
    if len(unknown) > NAMED:
        many = f"{w.counting(len(unknown))} are in the total but not in the gain"
        out.append((said(f"{many}: nothing says yet what was put in."),))
        unknown = []
    for x in unknown:
        beside = beside_fig(x.held.value, x.account.ccy, w.head, w.a.figures.rates)
        why = "nothing says yet what was put in" if x.account.put_in is None else "no balance is on record yet"
        out.append(
            (
                said(f"{w.named(x)} ("),
                amount(x.held.value, x.account.ccy),
                *([] if beside is None else [said(", "), Bit(fig=beside)]),
                said(f") is in the total but not in the gain: {why}."),
            )
        )
    later = sum(len(x.account.later) for x in w.items)
    if later:
        verb = "is" if later == 1 else "are"
        out.append(
            (said(f"{plural(later, 'payment')} made after an account{APOSTROPHE}s last balance {verb} left out here."),)
        )
    return tuple(out)


def _returns(w: Whole) -> ReturnsSection:
    held = [(x.account, x.weight) for x in w.items]
    made = gained(held, w.a.figures.rates, w.head)
    known = [x for x in w.items if x.account.gain is not None]
    n, k = len(w.items), len(known)
    if made is None:
        put = ReturnCell(id="put_in", label="Put in", text="Not on record", note=(said("no payment sent yet"),))
        out = ReturnCell(id="taken_out", label="Withdrawn", text="Not on record")
        gain = gain_cell(None, None, w.head)
    else:
        whose = w.every(n) if k == n else f"{k} of the {w.counting(n)}"
        put = ReturnCell(id="put_in", label="Put in", fig=whole(made.put_in, w.head), note=(said(whose),))
        sources = [x for x in known if x.account.taken_out > 0]
        if sources:
            where = f"from {w.named(sources[0]) if len(sources) == 1 else w.counting(len(sources))}"
            out = ReturnCell(
                id="taken_out",
                label="Withdrawn",
                fig=whole(made.taken_out, w.head),
                note=(said(where), *fees_said(made.fees, made.taken_out, w.head)),
            )
        else:
            none = (said("no withdrawal on record"),)
            out = ReturnCell(id="taken_out", label="Withdrawn", text="Nothing", note=none)
        gain = gain_cell(made.gain, made.put_in, w.head)
    cells = (put, out, gain, _xirr_cell(w, combined_return(w), made))
    return ReturnsSection(kind="returns", cells=cells, foot=_left_out(w) or None)


# ---------- the accounts ----------


def _row_mark(growth: Growth) -> XirrMark:
    """The row's chip, shorter than the list's, as the board draws it: "XIRR 9.4%" where it is solved, for the row is
    under "Gain, XIRR" already; "6% · Default" where it is assumed, which always says so."""
    mark = xirr_mark(growth) or XirrMark(method="default", text=NOT_WORKED_OUT, tone="pause")
    if growth.rate_pct is None:
        return mark
    text = mark.text.removeprefix("XIRR ") if mark.method == "default" else mark.text.partition(" · ")[0]
    return mark.model_copy(update={"text": text})


def _row(w: Whole, x: Counted) -> AccountRow:
    account, holding = x.account, x.holding
    put_in, gain, ccy = account.put_in, account.gain, account.ccy
    country = COUNTRY_SHORT.get(holding.record.country, holding.record.country)
    holder = text_attr(holding, "held_with") or text_attr(holding, "account")
    return AccountRow(
        id=holding.record.record_id,
        href=f"/assets/{holding.record.record_id}",
        name=shown(holding),
        sub=f"{holder} · {country}" if holder else country,
        put_in=None if put_in is None else whole(WIDE.multiply(put_in, x.weight), ccy),
        gain=None
        if put_in is None or gain is None
        else gain_fig(WIDE.multiply(gain, x.weight), WIDE.multiply(put_in, x.weight), ccy),
        xirr=_row_mark(account.growth),
        fig=whole(x.held.value, ccy),
        alt=beside_fig(x.held.value, ccy, w.head, w.a.figures.rates),
        when="today" if account.as_of == w.a.figures.today else f"on {day_text(account.as_of)}",
    )


def _groups(w: Whole) -> tuple[AccountGroup, ...]:
    """The investments by whose they are: each member's own in the members' order, then the joint ones; each group's
    largest first, and the groups' totals adding up to the page's."""
    order = {m.member_id: i for i, m in enumerate(w.a.figures.members)}
    by: dict[tuple[int, ...], list[Counted]] = {}
    for x in sorted(w.items, key=lambda x: x.held.gbp, reverse=True):  # stable: ties keep their order
        whose = tuple(sorted(order.get(o.member, len(order)) for o in x.holding.record.owners))
        by.setdefault(whose, []).append(x)
    found = sorted(by.items(), key=lambda g: (len(g[0]), g[0]))
    totals = largest_remainder([sum_of([x.held.shown for x in items]) for _, items in found], w.total)
    return tuple(
        AccountGroup(
            label=owner_names(w.a.figures, items[0].holding.record.owners),
            total=whole(total, w.head),
            rows=tuple(_row(w, x) for x in items),
        )
        for (_, items), total in zip(found, totals, strict=True)
    )


# ---------- the page ----------


def _over(w: Whole) -> str:
    """ "6 accounts · Akash, Mashu and Mani · UK and India"."""
    owners = {o.member for x in w.items for o in x.holding.record.owners}
    people = [member_name(m) for m in w.a.figures.members if m.member_id in owners]
    held_in = {x.holding.record.country for x in w.items}
    places = [COUNTRY_SHORT.get(c, c) for c in (UK, INDIA, *sorted(held_in - {UK, INDIA})) if c in held_in]
    return " · ".join(x for x in (w.counting(len(w.items)), list_words(people), list_words(places)) if x)


def rate_note(a: AssetFigures, head: Currency) -> str:
    """The rate the totals are at: "£1 = ₹110 today", "£1 = $1.25 today"; the day's own, no figure of the
    household's."""
    to = RUPEE if head == POUND else head
    return f"{CURRENCY_SYMBOL[POUND]}1 = {rate_text(to, a.figures.rates).removesuffix('.00')} today"


def _empty_text(a: AssetFigures, reader: Reader, view: str) -> str:
    if view != HOUSEHOLD_VIEW:
        return "No investment is on record in this view."
    if not reader.member.writes:
        return "No investment is on record yet. An admin adds one in the chat, from a statement or a screenshot."
    others = [
        member_name(m)
        for m in a.figures.members
        if m.member_id != reader.member.member_id and m.role is not Role.VIEWER
    ]
    who = f"{', '.join(['you', *others[:-1]])} or {others[-1]}" if others else "you"
    return (
        f"No investment account yet. Send a statement or a screenshot in the chat, for {who}, in pounds or rupees. "
        "MyPaisa shows what it read and saves it when you confirm."
    )


def compose_investments(a: AssetFigures, reader: Reader, view: str, currency: Currency) -> InvestmentsPage:
    """Every investment in `view` (the household's when the reader has no tab for it), in `currency`."""
    known = resolve_view(reader, view)
    growths = growths_of(a)
    page = Page(a, reader, known, currency)
    items, total = kind_total(page, "investments", growths)
    beside = alt_of(currency)
    _, alt = kind_total(Page(a, reader, known, beside), "investments", growths)
    counted = [
        Counted(x, read_account(x.holding, a.history.get(x.holding.record.record_id, ()), x.growth)) for x in items
    ]
    w = Whole(page, counted, total)
    sections: tuple[InvestmentsPart, ...] = (_curve(w), _returns(w)) if counted else ()
    return InvestmentsPage(
        empty=not counted,
        empty_text=None if counted else _empty_text(a, reader, known),
        admin=reader.member.writes,
        over=_over(w) if counted else "",
        title=TITLE,
        total=whole(total, currency),
        alt=whole(alt, beside),
        alt_note=rate_note(a, currency),
        currency=currency,
        ask=f"Ask about {TITLE}",
        update=f"Update {TITLE}",
        sections=sections,
        aside="each in its own currency",
        groups=_groups(w) if counted else (),
    )
