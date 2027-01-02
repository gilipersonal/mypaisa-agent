"""MA-477: what Home, pick a month must hold for any household (docs/backend/home-month-design.md §3 and §5), checked
over many made-up households drawn from a seeded random, each in every view the owner has and two currencies.

Written from the contract alone. Nothing here names a figure: each rule is checked against the Overview's sums, What we
own and owe, the Debts page's reading of the same month, or the records themselves. Every person and amount is drawn;
none is anyone's own. `faults` says what is wrong with one household's page in words, so a failure names the rule."""

import random
import re
from collections.abc import Callable, Iterator, Mapping, Sequence
from datetime import UTC, date, datetime, timedelta
from decimal import ROUND_CEILING, ROUND_DOWN, ROUND_UP, Decimal
from functools import cache
from itertools import pairwise
from typing import NamedTuple, cast

import pytest

from mypaisa_agent.domain.access import tabs
from mypaisa_agent.domain.asset_sheet import ChartTick
from mypaisa_agent.domain.assets import AssetFigures
from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.debts import RunoffMonth
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, Holding, HouseholdFigures, Reader
from mypaisa_agent.domain.home_page import Bar, Home, HomeLoan, HomeMonths, Line, Payout, Pick, Slice
from mypaisa_agent.domain.kinds import AttrValue, KindSpec, Side
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.money import Currency, Money
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.rates import CURRENCY_ORDER, DayRates
from mypaisa_agent.domain.records import Owner, Record, RecordState, RecordStatus
from mypaisa_agent.seed.catalogue import load_catalogue
from mypaisa_agent.services.masking import HIDDEN, mask_document
from mypaisa_agent.wealth.debts import compose_debts
from mypaisa_agent.wealth.fx import in_head, rate_pair
from mypaisa_agent.wealth.home import compose_overview
from mypaisa_agent.wealth.home_page import compose_home
from mypaisa_agent.wealth.loans import payment_for
from mypaisa_agent.wealth.own_owe import compose_own_owe, ring_class
from mypaisa_agent.wealth.rounding import WIDE, ZERO, sum_of
from mypaisa_agent.wealth.shares import weight
from mypaisa_agent.wealth.totals import in_display
from tests.unit.test_wealth_returns import v5_assets

SEEDS = range(60)
T0 = datetime(2026, 12, 2, 9, tzinfo=UTC)
MONTHS = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")
OWNER = Member(member_id="asha", role=Role.OWNER, display_name="Asha")
OTHERS = (
    Member(member_id="bela", role=Role.ADMIN, display_name="Bela"),
    Member(member_id="chand", role=Role.MEMBER, display_name="Chand", share_detail=True),
    Member(member_id="dev", role=Role.MEMBER),
)
GUEST = Member(member_id="guest", role=Role.VIEWER, display_name="Guest")
ASSETS = ("cash", "savings_account", "fixed_deposit", "endowment", "mutual_fund", "share", "sipp", "property")
LOANS = ("mortgage", "home_loan", "car_loan", "personal_loan", "bnpl")
CARD = "credit_card"
NEAR = Decimal("1E-9")


# ---------- made-up households ----------


@cache
def specs() -> dict[str, KindSpec]:
    """The newest version of each kind the seed knows."""
    out: dict[str, KindSpec] = {}
    for spec in load_catalogue():
        if spec.kind not in out or spec.version > out[spec.kind].version:
            out[spec.kind] = spec
    return out


def month_after(day: date, months: int) -> date:
    at = day.year * 12 + day.month - 1 + months
    return date(at // 12, at % 12 + 1, 1)


class Maker:
    """Draws one household from its seed: the same seed is the same household, on any machine."""

    def __init__(self, seed: int) -> None:
        self.r = random.Random(seed)  # noqa: S311 - made-up figures, not a secret
        self.today = self.r.choice(
            (date(2026, 12, 2), date(2026, 12, 31), date(2027, 1, 1), date(2027, 1, 31), date(2028, 2, 29))
        )
        self.members = (OWNER, *OTHERS[: self.r.randint(0, 3)], *((GUEST,) if self.r.random() < 0.3 else ()))
        self.rates = DayRates(
            day=self.today - timedelta(days=1),
            per_pound={
                "GBP": Decimal(1),
                "INR": Decimal(self.r.randint(9000, 13000)) / 100,
                "USD": Decimal(self.r.randint(11000, 14000)) / 10000,
                "EUR": Decimal(self.r.randint(10500, 12500)) / 10000,
            },
            source="made up",
        )
        self.n = 0

    def owners(self) -> tuple[Owner, ...]:
        able = [m.member_id for m in self.members if m.role is not Role.VIEWER]
        if len(able) == 1 or self.r.random() < 0.6:
            return (Owner(member=self.r.choice(able), share_pct=Decimal(100)),)
        a, b = self.r.sample(able, 2)
        part = self.r.choice((Decimal(50), Decimal("33.33"), Decimal(10), Decimal(1)))
        return (Owner(member=a, share_pct=part), Owner(member=b, share_pct=100 - part))

    def amount(self) -> Decimal:
        """From a few pence to millions: a part that rounds to nothing beside one that fills the page."""
        return Decimal(self.r.randint(100, 9999)) * 10 ** self.r.choice((0, 1, 2, 2, 3, 3)) / 100

    def holding(self, kind: str, value: Decimal, attrs: dict[str, object], ccy: Currency) -> Holding:
        self.n += 1
        spec = specs()[kind]
        record_id = f"r{self.n}"
        name = f"{kind.replace('_', ' ')} {self.n}"
        if self.r.random() < 0.1:
            name = f"{name}, a name a good deal longer than any card has the room to write on a single line"
        held = spec.coerce_attrs({"name": name, **attrs}, ccy)
        country = spec.grouping.country or self.r.choice(("GB", "IN"))
        record = Record(
            record_id=record_id,
            kind=kind,
            kind_version=spec.version,
            owners=self.owners(),
            country=country,
            ccy=ccy,
            liquidity=spec.grouping.liquidity,
            attrs=held,
            version=1,
            created_at=T0 + timedelta(milliseconds=self.n),
            created_by="system:migration",
        )
        state = RecordState(
            record_id=record_id,
            value=Money(amount=value, currency=ccy),
            as_of=self.today,
            status=RecordStatus.OPEN,
            attrs=held,
            seq=1,
            opened_on=date(2020, 1, 1),
        )
        return Holding(record=record, state=state, spec=spec)

    def ccy(self) -> Currency:
        return self.r.choice(("GBP", "GBP", "INR", "INR", "USD", "EUR"))

    def asset(self) -> Holding:
        kind, ccy, value = self.r.choice(ASSETS), self.ccy(), self.amount()
        if kind == "cash" and self.r.random() < 0.3:
            return self.holding(kind, -value / 10, {}, ccy)  # overdrawn
        attrs: dict[str, object] = {}
        if kind in {"fixed_deposit", "endowment"} and self.r.random() < 0.85:
            attrs["maturity_date"] = self.today + timedelta(days=self.r.choice((-40, -3, 0, 5, 30, 200, 900, 4000)))
        later = Money(amount=value * Decimal(self.r.randint(100, 180)) / 100, currency=ccy)
        if kind == "fixed_deposit" and self.r.random() < 0.8:
            attrs["at_maturity"] = later
        if kind == "endowment" and self.r.random() < 0.6:
            attrs["sum_assured"] = later
        return self.holding(kind, value, attrs, ccy)

    def loan(self) -> Holding:
        """One of every way a loan stands: repaid by its payment, repaid before or after its end date, paying its
        interest until a planned payoff, ending with nothing that clears it, paying so little that it would take over a
        hundred years, or with no end at all."""
        kind, ccy, balance = self.r.choice(LOANS), self.ccy(), max(self.amount(), Decimal(60))
        rate = Decimal(self.r.choice((0, 199, 439, 725, 1199))) / 100
        months = self.r.choice((1, 2, 11, 30, 85, 240))
        full = payment_for(balance, rate / 100, months).quantize(Decimal("0.01"), rounding=ROUND_UP)
        payment, interest = Money(amount=full, currency=ccy), balance * rate / 1200
        ends = {"ends": self.end(kind, self.r.choice((0, 1, months // 2, months + 6)))}
        attrs: dict[str, object] = {"rate": rate}
        match self.r.choice(("repaid", "repaid", "dated", "payoff", "stuck", "crawl", "open", "bare")):
            case "repaid":
                attrs |= {"payment": payment, "payment_day": self.r.choice((1, 5, 28))}
                if self.r.random() < 0.3:
                    more = Money(amount=full * 2, currency=ccy)
                    start = month_after(self.today, 3).isoformat()[:7]
                    attrs |= {"payment_change_from": start, "payment_change_amount": more}
            case "dated":
                attrs |= {"payment": payment, **ends}
            case "payoff":
                attrs["planned_payoff"] = month_after(self.today, self.r.choice((-2, 0, 1, 14))).isoformat()[:7]
            case "stuck":
                attrs |= {"payment": Money(amount=interest * Decimal("0.9"), currency=ccy), **ends}
            case "crawl":
                a_little = (balance / 1500).quantize(Decimal("0.01"), rounding=ROUND_DOWN)
                attrs |= {"rate": ZERO, "payment": Money(amount=a_little, currency=ccy)}
            case "open":
                attrs["payment"] = Money(amount=interest * Decimal("0.9"), currency=ccy)
            case _:
                pass
        return self.holding(kind, balance, attrs, ccy)

    def end(self, kind: str, months: int) -> str | date:
        day = month_after(self.today, months)
        return day.isoformat()[:7] if kind == "bnpl" else day

    def card(self) -> Holding:
        """A card that is clear, owes something, or was paid more than it owed."""
        return self.holding(CARD, self.r.choice((ZERO, self.amount(), -self.amount())), {}, self.ccy())

    def household(self) -> HouseholdFigures:
        n_assets, n_loans, n_cards = self.r.choice(((0, 2, 1), (3, 0, 0), (1, 3, 0), (6, 3, 1), (14, 6, 1), (9, 1, 0)))
        holdings = [
            *(self.asset() for _ in range(n_assets)),
            *(self.loan() for _ in range(n_loans)),
            *(self.card() for _ in range(n_cards)),
        ]
        self.r.shuffle(holdings)
        return HouseholdFigures(members=self.members, holdings=tuple(holdings), rates=self.rates, today=self.today)


# ---------- reading a page ----------


def reader_of(h: HouseholdFigures, member: Member = OWNER) -> Reader:
    return Reader(member=member, tabs=tabs(member, h.members))


def day_read(text: str) -> date:
    """ "12 Jan 2027" and "Was due 12 Dec 2026" as the day each names."""
    day, month, year = text.removeprefix("Was due ").split()
    return date(int(year), MONTHS.index(month) + 1, int(day))


def pct_read(text: str) -> int:
    return 0 if text == "under 1%" else int(text.removesuffix("%").replace(",", ""))


def month_label(day: date) -> str:
    return f"{MONTHS[day.month - 1]} {day.year}"


class Sums(NamedTuple):
    """The household's own records, added up here without the composer: what a figure on the page is checked by."""

    h: HouseholdFigures
    view: str
    currency: Currency

    @property
    def pound(self) -> Decimal:
        """A pound in the page's currency, a whole unit up: a total in dollars or euros is rounded in pounds before it
        is converted, so a figure may stand this far from the records' own sum. In rupees it is their sum (MA-486)."""
        if self.currency == "INR":
            return Decimal(1)
        return self.h.rates.per_pound[self.currency].to_integral_value(rounding=ROUND_CEILING)

    @property
    def loose(self) -> Decimal:
        """How far a rounded figure may stand from the unrounded sum, in a member's view too: theirs is their part of
        the household's total, so it stands no further from their records than the total does from everyone's."""
        return self.pound + 1

    def part(self, x: Holding, amount: Decimal) -> Decimal:
        counted = WIDE.multiply(amount, weight(x.record.owners, self.view))
        return in_head(counted, x.record.ccy, self.currency, self.h.rates)

    def side(self, side: Side) -> list[Holding]:
        return [x for x in self.h.holdings if x.spec.side is side and weight(x.record.owners, self.view) > 0]

    @property
    def owes(self) -> bool:
        return any(x.state.value.amount > 0 for x in self.side(Side.DEBT))

    @property
    def credit(self) -> Decimal:
        """What the cards hold the other way, nothing or less: taken off what is owed, and no loan of its own."""
        return sum_of([self.value(x) for x in self.side(Side.DEBT) if x.state.value.amount < 0])

    def value(self, x: Holding) -> Decimal:
        return self.part(x, x.state.value.amount)

    def later(self, x: Holding, *names: str) -> Decimal | None:
        """The record's first amount among `names`, in its own currency."""
        for name in names:
            held = x.state.attrs.get(name)
            if isinstance(held, Money):
                return held.amount
        return None

    def owned(self, *ids: str) -> Decimal:
        """What is owned in every one of the parts named: "kind:property", "member:asha", "country:GB"."""
        return sum_of([self.of(x, ids) for x in self.side(Side.ASSET)])

    def shared(self, whole: Decimal, parts: Sequence[str], within: Sequence[str] = ()) -> dict[str, Decimal]:
        """What each of `parts` is worth of `whole`. An overdraft comes off its own part; a part that is overdrawn as a
        whole has nothing, and the others bear it between them."""
        worth = {i: max(ZERO, self.owned(i, *within)) for i in parts}
        total = sum_of(list(worth.values()))
        return {i: WIDE.divide(WIDE.multiply(n, whole), total) if total else ZERO for i, n in worth.items()}

    def of(self, x: Holding, ids: Sequence[str]) -> Decimal:
        out = self.value(x)
        for part in ids:
            group, _, key = part.partition(":")
            if group == "kind" and ring_class(x) != key:
                return ZERO
            if group == "country" and x.record.country != key:
                return ZERO
            if group == "member":
                out = WIDE.multiply(out, weight(x.record.owners, key))
        return out


type Faults = Iterator[str]


def own_of(page: HomeMonths, s: Sums) -> Decimal:
    """The total in the page's currency."""
    return next(f.fig.amount for f in page.total.figs if f.currency == s.currency)


# ---------- the rules ----------


def today_agrees(page: HomeMonths, s: Sums) -> Faults:
    """§3.1: today is the Overview's in every view and currency, and What we own and owe's, to the unit (MA-486), a
    member's view as well (MA-488)."""
    t = in_display(s.h, s.view, s.currency)
    reader = reader_of(s.h)
    hero = compose_overview(s.h, reader, s.view, s.currency).hero.net
    ring = compose_own_owe(s.h, reader, s.view, s.currency)
    first = page.months[0]
    own = own_of(page, s)
    if first.label != "Today":
        yield f"month 0 is called {first.label!r}"
    apart = s.loose if s.credit else 0  # What we own and owe leaves out what a card holds the other way
    if s.owes and t.owe >= 0:
        if (first.owed.amount, first.net.amount) != (t.owe, t.net):
            yield f"today owes {first.owed.amount} and is worth {first.net.amount}, not {t.owe} and {t.net}"
        if hero is None or first.net.amount != hero.amount:
            yield "today's net worth is not the Overview's"
    # Nothing is owed, so net worth is the whole of the total (§3.4 and §3.6 over §3.1), and the Overview says the same.
    # So Home says too when a card holds more than everything else owes, which the Overview adds to the net worth.
    elif (first.owed.amount, first.net.amount) != (0, own) or not own <= t.net <= own - s.credit + apart:
        yield f"nothing is owed: today owes {first.owed.amount} and is worth {first.net.amount} of {own}"
    if abs(own - ring.own.amount) > apart or abs(first.owed.amount - max(ZERO, ring.owe.amount + s.credit)) > apart:
        yield f"today is {own} and {first.owed.amount}, and What we own and owe {ring.own.amount} and {ring.owe.amount}"
    yield from total_agrees(page, s)


def total_agrees(page: HomeMonths, s: Sums) -> Faults:
    """§2 `Total`: the same total in each currency, each as the page in that currency says it (MA-486)."""
    if tuple(f.currency for f in page.total.figs) != CURRENCY_ORDER:
        yield f"the total is in {[f.currency for f in page.total.figs]}"
    for f in page.total.figs:
        there = in_display(s.h, s.view, f.currency).own
        if f.fig.amount != there or f.fig.currency != f.currency:
            yield f"the total in {f.currency} is {f.fig}"
        if f.rate != (None if f.currency == "GBP" else rate_pair(f.currency, s.h.rates)):
            yield f"the {f.currency} rate says {f.rate!r}"


def stats_agree(page: HomeMonths, s: Sums) -> Faults:
    """§3.7: ready to spend, at maturity and still to come."""
    stats = {x.id: x.fig.amount for x in page.total.stats}
    t = in_display(s.h, s.view, s.currency)
    if stats.get("ready") != t.liquid:
        yield f"ready to spend is {stats.get('ready')}, not {t.liquid}"
    grown = [(x, n) for x in s.side(Side.ASSET) if (n := s.later(x, "at_maturity")) is not None]
    if set(stats) != ({"ready", "maturity", "to_come"} if grown else {"ready"}):
        yield f"the stats are {sorted(stats)} with {len(grown)} deposits that have a maturity value"
    if not grown or "maturity" not in stats or "to_come" not in stats:
        return
    if stats["maturity"] - t.own != stats["to_come"]:
        yield "still to come is not at maturity less the total"
    more = sum_of([s.part(x, n) - s.value(x) for x, n in grown])
    if abs(stats["to_come"] - more) > s.loose:
        yield f"still to come is {stats['to_come']}, and the deposits say {more}"


def months_agree(page: HomeMonths, s: Sums) -> Faults:
    """§3.3 and §3.4: the months follow one another, net is the total less what is owed, and that never rises."""
    own = own_of(page, s)
    for i, m in enumerate(page.months):
        if i > 0 and m.label != month_label(month_after(s.h.today, i)):
            yield f"month {i} is called {m.label!r}"
        if m.net.amount != own - m.owed.amount:
            yield f"month {i}: net {m.net.amount} is not {own} less {m.owed.amount}"
        if m.owed.currency != s.currency or m.net.currency != s.currency:
            yield f"month {i} is in another currency"
        if not 0 <= m.up <= 1:
            yield f"month {i}: the line stands at {m.up}"
        if m.owed_share is None or m.owed_pct is None or m.ours_pct is None:
            yield f"month {i} does not say what is owed of what is owned"
        else:
            yield from shares_agree(i, own, m.owed.amount, m.owed_share, m.owed_pct, m.ours_pct)
    for i, (a, b) in enumerate(pairwise(page.months)):
        if b.owed.amount > a.owed.amount:
            yield f"what is owed rises from {a.owed.amount} to {b.owed.amount} in month {i + 1}"
        if i > 0 and b.up > a.up + NEAR:
            yield f"the line rises in month {i + 1}"


def shares_agree(i: int, own: Decimal, owed: Decimal, share: Decimal, owed_pct: str, ours_pct: str) -> Faults:  # noqa: PLR0913, PLR0917
    """§2 `Month` and §3.12: the ours and owed bar."""
    want = Decimal(1) if own <= 0 < owed or owed > own else (owed / own if own else ZERO)
    if abs(share - want) > NEAR and owed >= 0:
        yield f"month {i}: owed_share is {share}, not {want}"
    if owed > own:
        if ours_pct != "0%":
            yield f"month {i}: more is owed than owned, and ours is {ours_pct}"
        if own > 0 and abs(pct_read(owed_pct) - owed / own * 100) > 1:
            yield f"month {i}: owed_pct is {owed_pct}, not the true figure"
    elif own > 0 and pct_read(owed_pct) + pct_read(ours_pct) != 100:
        yield f"month {i}: {owed_pct} owed and {ours_pct} ours do not add up"


def debts_agree(page: HomeMonths, s: Sums) -> Faults:
    """§3.2 and §3.5: a month ahead is the Debts page's reading for it, with the cards' balances, which that line
    leaves out; each loan is what Debts says is left of it, until the month it is paid off."""
    reading = {m.label: m for m in debts_months(s)}
    cards = sum_of([s.value(x) for x in s.side(Side.DEBT) if x.record.kind == CARD])
    paying = [x for x in page.loans if x.id in {y.id for m in reading.values() for y in m.loans}]
    for i, m in enumerate(page.months[1:], start=1):
        on_debts = reading.get(m.label)
        if on_debts is None:
            continue
        gap = abs(m.owed.amount - max(ZERO, on_debts.left.amount + cards))
        if gap > (1 if cards else 0):
            yield f"{m.label}: owed {m.owed.amount}, and Debts reads {on_debts.left.amount} beside cards of {cards}"
        there = {x.id: x.fig.amount for x in on_debts.loans}
        for loan in page.loans:
            if loan.id not in there:
                if loan.at_month is None and not is_card(s, loan.id):
                    yield f"{m.label}: Debts has cleared {loan.id}, which Home says stays"
                elif loan.at_month is not None and i < loan.at_month:
                    yield f"{m.label}: Debts has cleared {loan.id}, and Home has not"
            elif loan.at_month is not None and i >= loan.at_month:
                yield f"{m.label}: Home has cleared {loan.id}, and Debts has not"
            # one held at its balance is rounded on its own, and the ones being paid share what that leaves
            elif abs(loan.left[i].fig.amount - there[loan.id]) > max(1, len(paying) // 2 + 1):
                yield f"{m.label}: {loan.id} has {loan.left[i].fig.amount} left, and Debts reads {there[loan.id]}"


def debts_months(s: Sums) -> tuple[RunoffMonth, ...]:
    a = AssetFigures(figures=s.h, settings=v5_assets().settings, history={}, others=())
    return compose_debts(a, reader_of(s.h), s.view, s.currency).summary.runoff.months


def is_card(s: Sums, record_id: str) -> bool:
    return any(x.record.record_id == record_id and x.record.kind == CARD for x in s.h.holdings)


def loans_agree(page: HomeMonths, s: Sums) -> Faults:
    """§2 `Loan` and §3.4: each month's loans add up to what is owed, and `left` ends where `at_month` says."""
    last = len(page.months) - 1
    owing = {x.record.record_id for x in s.side(Side.DEBT) if x.state.value.amount > 0}
    if {x.id for x in page.loans} != owing or len(page.loans) != len(owing):
        yield f"the loans are {[x.id for x in page.loans]}, and {sorted(owing)} are owed"
    for loan in page.loans:
        yield from left_agrees(loan, last)
        if loan.at_month is not None and not 1 <= loan.at_month <= last:
            yield f"{loan.id} is paid off in month {loan.at_month} of {last}"
        if (loan.payment is None) == (loan.stays is None):
            yield f"{loan.id} says both a payment and that it stays, or neither"
        if loan.href != f"/debts/{loan.id}":
            yield f"{loan.id} opens {loan.href}"
        yield from ends_agree(page, loan, s)
    for i, m in enumerate(page.months):
        left = sum_of([x.left[i].fig.amount for x in page.loans if i < len(x.left)])
        if page.loans and abs(max(ZERO, left + s.credit) - m.owed.amount) > (s.pound if s.credit else 0):
            yield f"month {i}: the loans add up to {left}, cards hold {s.credit}, and {m.owed.amount} is owed"


def left_agrees(loan: HomeLoan, last: int) -> Faults:
    until = last + 1 if loan.at_month is None else loan.at_month
    if len(loan.left) != until:
        yield f"{loan.id} has {len(loan.left)} months left, and is paid off in month {loan.at_month} of {last}"
    if any(not 0 <= x.share <= 1 or x.fig.amount < 0 for x in loan.left):
        yield f"{loan.id} has a share or a figure out of its range"
    if loan.left and abs(loan.left[0].share - 1) > NEAR:
        yield f"{loan.id} is {loan.left[0].share} of itself today"
    if any(b.share > a.share + NEAR for a, b in pairwise(loan.left)):
        yield f"{loan.id}: its bar grows"
    if loan.stays == "Stays as it is" and any(x.share != 1 for x in loan.left):
        yield f"{loan.id} stays as it is, and its share moves"


def ends_agree(page: HomeMonths, loan: HomeLoan, s: Sums) -> Faults:
    """A loan that clears says the month a tap on it opens; one cleared by the end of this month opens month 1. One paid
    off before its end on record says so, one whose planned payoff has gone by with money still owed is only taken as
    cleared, and one that never clears says that end, and whether it has gone by."""
    attrs = next(x.state.attrs for x in s.h.holdings if x.record.record_id == loan.id)
    held = attrs.get("ends")
    on_record = "" if held is None else str(held)[:7]
    at, label = loan.at_month, loan.end_label

    def named(month: str) -> str:
        return month_label(date.fromisoformat(f"{month}-01"))

    if at is None:
        gone = on_record < s.h.today.isoformat()[:7]
        want = f"{'Was due to end' if gone else 'Ends'} {named(on_record)}" if on_record else "No end date on record"
        if label is not None or loan.ends != want:
            yield f"{loan.id} never clears, says {loan.ends!r} for {on_record!r}, and has the button {label!r}"
        return
    month, year = (label or "").split()
    clears = f"{year}-{MONTHS.index(month) + 1:02d}"
    if str(attrs.get("planned_payoff") or clears)[:7] < clears:
        want = "Taken as cleared"
    else:
        want = "Clears" if on_record > clears else "Ends"
    if loan.ends != f"{want} {label}":
        yield f"{loan.id} says {loan.ends!r} beside {label!r}, with {on_record!r} on record"
    if at < len(page.months) and at > 1 and label != page.months[at].label:
        yield f"{loan.id} ends in {label}, and picks {page.months[at].label}"


def debt_word_agrees(page: HomeMonths, s: Sums) -> Faults:
    """§3.5 and §3.6: which of falls, stays and none, and the parts of the page that go with each."""
    clearing = [x.at_month for x in page.loans if x.at_month is not None]
    want = "none" if not page.loans else "falls" if clearing else "stays"
    if page.debt != want:
        yield f"debt is {page.debt!r} with {len(page.loans)} loans, {len(clearing)} of them clearing"
    given = {"falls": page.line, "stays": page.stays_text, "none": page.none_text}
    if [k for k, v in given.items() if v is not None] != [page.debt]:
        yield f"debt is {page.debt!r}, and the page has {[k for k, v in given.items() if v is not None]}"
    if len(page.months) != (max(clearing) + 1 if clearing else 1):
        yield f"{len(page.months)} months, and the last loan clears in month {max(clearing, default=0)}"
    if page.debt == "none" and page.months[0].owed.amount != 0:
        yield f"nothing is owed, and today owes {page.months[0].owed.amount}"
    if page.line is not None:
        yield from line_agrees(page, page.line, max(clearing, default=0), s)


def line_agrees(page: HomeMonths, line: Line, last: int, s: Sums) -> Faults:
    """§3.5: the flat part is what is left at the line's end, the line ends on it, and the words name the last month."""
    flat = sum_of([x.left[-1].fig.amount for x in page.loans if x.at_month is None])
    if (line.flat is None) != (not staying(page)):
        yield f"the flat part is {line.flat}, and {sorted(staying(page))} stay"
    if line.flat is not None and line.flat.amount != flat:
        yield f"the flat part is {line.flat.amount}, and {flat} stays"
    if line.flat is None and (line.flat_up != 0 or line.flat_text is not None):
        yield "nothing stays, and the line has a flat part"
    if abs(page.months[-1].owed.amount - max(ZERO, flat + s.credit)) > (s.pound if s.credit else 0):
        yield f"the last month owes {page.months[-1].owed.amount}, and {flat} stays"
    yield from axis_agrees(line.xs, line.ys, page, s)
    for text in (line.clear_text, line.clear_short):
        if last > 1 and not text.endswith(f"by {page.months[-1].label}"):
            yield f"{text!r}, and the last month is {page.months[-1].label}"
    if (line.clear_text, line.clear_short) not in clear_words(page, s):
        yield f"{line.clear_text!r} and {line.clear_short!r}, with {sorted(staying(page))} staying"


def clear_words(page: HomeMonths, s: Sums) -> set[tuple[str, str]]:
    """§2 `Line`: how the last loan to clear is said, by what stays: nothing, loans with no date, or one with a
    date. The month is checked apart, so any month of the page will do here."""
    dated = any(x.record.record_id in staying(page) and "ends" in x.state.attrs for x in s.side(Side.DEBT))
    if not staying(page):
        full = short = "Everything is paid off by"
    elif dated:
        full = short = "The other loans are clear by"
    else:
        full, short = "Loans with an end date are clear by", "Loans that end are clear by"
    labels = [month_label(s.h.today), *(m.label for m in page.months[1:])]
    return {(f"{full} {label}", f"{short} {label}") for label in labels}


def staying(page: HomeMonths) -> set[str]:
    return {x.id for x in page.loans if x.at_month is None}


def axis_agrees(xs: Sequence[ChartTick], ys: Sequence[ChartTick], page: HomeMonths, s: Sums) -> Faults:
    """§2 `Line`: the labels under the line and beside it."""
    if not xs or (xs[0].label, xs[0].at) != ("Today", 0) or len(xs) > 6:
        yield f"under the line: {[x.label for x in xs]}"
    if any(b.at - a.at < Decimal("0.1") - NEAR for a, b in pairwise(xs)) or any(not 0 <= x.at <= 1 for x in xs):
        yield f"the labels under the line stand at {[x.at for x in xs]}"
    for x in xs[1:]:
        at = (int(x.label) - s.h.today.year) * 12 + 1 - s.h.today.month
        if abs(x.at - Decimal(at) / (len(page.months) - 1)) > NEAR:
            yield f"{x.label} stands at {x.at}, and January is month {at}"
    fewest = 1 if page.months[0].owed.amount >= 2 else 0  # under two units there is no round amount to mark
    if not fewest <= len(ys) <= 2 or any(not y.amount or not 0 <= y.at <= 1 for y in ys):
        yield f"beside the line: {ys}"


def payouts_agree(page: HomeMonths, s: Sums) -> Faults:
    """§3.8: what pays out, the soonest first, and what each adds: the first five and the rest of the fifth's day, then
    every later one, which adds on to them (MA-504)."""
    due = sorted(
        ((str(day), x) for x in s.side(Side.ASSET) if (day := x.state.attrs.get("maturity_date")) is not None),
        key=lambda pair: pair[0],
    )
    if page.payouts is None:
        if due:
            yield f"{len(due)} deposits have a day to pay out, and the page lists none"
        return
    items, later = page.payouts.items, page.payouts.rest
    soonest = len([day for day, _ in due if day <= due[:5][-1][0]])
    if (len(items), len(later), page.payouts.more) != (soonest, len(due) - soonest, len(later)):
        yield f"{len(items)} payouts and {len(later)} later, called {page.payouts.more}, of {len(due)}"
    if [day_read(p.day).isoformat() for p in (*items, *later)] != [day for day, _ in due]:
        yield f"the payouts are on {[p.day for p in (*items, *later)]}"
    by_id = {x.record.record_id: x for _, x in due}
    so_far = ZERO
    for p in (*items, *later):
        x = by_id[p.id]
        so_far += p.gets.amount
        if p.so_far.amount != so_far:
            yield f"{p.id}: {p.so_far.amount} so far, and the rows add up to {so_far}"
        gets = s.later(x, "at_maturity", "sum_assured")
        if abs(p.gets.amount - s.part(x, x.state.value.amount if gets is None else gets)) > 1:
            yield f"{p.id} gets {p.gets.amount}"
        if (p.note is None) != (s.later(x, "at_maturity") is not None):
            yield f"{p.id} gets a figure noted {p.note!r}"
        yield from payout_day_agrees(p.id, p.day, p.at_month, s.h.today, len(page.months) - 1)
        yield from payout_shown_agrees(p, page.payouts.total.amount if p in items else None, s.h.today)
    if (listed := sum_of([p.gets.amount for p in items])) != page.payouts.total.amount:
        yield f"the soonest add up to {listed}, and the page says {page.payouts.total.amount}"


def payout_shown_agrees(p: Payout, total: Decimal | None, today: date) -> Faults:
    """MA-481: the leaf's own day, how far it is, and how large one of the soonest is beside the others, `total`."""
    day = day_read(p.day)
    if (p.on, p.days) != (day.isoformat(), (day - today).days):
        yield f"{p.id} is on {p.on}, {p.days} days ahead, and says {p.day!r}"
    if (p.share is None) != (total is None) or (total and p.share and round(p.share * total) != p.gets.amount):
        yield f"{p.id} is {p.share} of {total}, and gets {p.gets.amount}"


def payout_day_agrees(record: str, words: str, at: int | None, today: date, last: int) -> Faults:
    day = day_read(words)
    if words.startswith("Was due") != (day < today):
        yield f"{record} says {words!r} on {today}"
    want = max(1, (day.year - today.year) * 12 + day.month - today.month)
    if at != (want if want <= last else None):
        yield f"{record}, {words}, is paid by month {at}, not {want} of {last}"


def picks_agree(page: HomeMonths, s: Sums) -> Faults:
    """§3.9 to §3.11: each pick shows only its part, every split adds up to what it claims, and every part of every
    card opens a pick that is there."""
    own = own_of(page, s)
    picks = {p.id: p for p in page.picks}
    if not s.side(Side.ASSET):
        if page.picks:
            yield "nothing is owned, and the page has picks"
        return
    if own <= 0:  # a few pence owned round to nothing: there is no split of nothing to check
        return
    if not page.picks or page.picks[0].id != "all" or len(picks) != len(page.picks):
        yield f"the picks are {[p.id for p in page.picks]}"
        return
    whole = page.picks[0]
    for p in page.picks:
        for part in (*p.own.kinds, *p.whose.members, *p.whose.countries):
            if part.id not in picks:
                yield f"{p.id}: {part.id} has no pick"
        yield from pick_agrees(p, whole, own, s)
        yield from largest_agrees(p, s)
    if s.view != HOUSEHOLD_VIEW and any(p.whose.members for p in page.picks):
        yield "one member's view splits what is owned by member"


def pick_agrees(p: Pick, whole: Pick, own: Decimal, s: Sums) -> Faults:
    group = p.id.partition(":")[0]
    mine = [] if group == "all" else [p.id]
    kind_fig = p.whose.sub_fig
    if (kind_fig is None) != (group != "kind"):
        yield f"{p.id}: the line under Whose it is has the figure {kind_fig}"
    part = own if group == "all" else kind_fig.amount if kind_fig is not None else p.own.fig.amount
    if group in {"all", "kind"} and p.own.fig.amount != own:
        yield f"{p.id}: {p.own.fig.amount} is owned, and the total is {own}"
    want = own if group == "all" else s.shared(own, [x.id for x in group_of(whole, group)])[p.id]
    if abs(part - want) > s.loose:
        yield f"{p.id} is {part}, and its records are worth {want}"
    groups: tuple[tuple[str, Sequence[Slice | Bar], Sequence[Slice | Bar]], ...] = (
        ("kind", p.own.kinds, whole.own.kinds),
        ("member", p.whose.members, whole.whose.members),
        ("country", p.whose.countries, whole.whose.countries),
    )
    for name, parts, at_first in groups:
        if name == "member" and s.view != HOUSEHOLD_VIEW:
            continue
        if name == group and list(parts) != list(at_first):
            yield f"{p.id}: its own group moves when it is picked"
        yield from split_agrees(f"{p.id}, by {name}", parts, own if name == group else part)
        held = s.shared(own if name == group else part, [x.id for x in at_first], () if name == group else mine)
        for bar in parts:
            if abs(bar.fig.amount - held[bar.id]) > s.loose:
                yield f"{p.id}: {bar.id} is {bar.fig.amount}, and its records are worth {held[bar.id]}"
            if name == group and bar.id == p.id and bar.fig.amount != part:
                yield f"{p.id} is {part} on its own cards and {bar.fig.amount} on its bar"


def group_of(whole: Pick, group: str) -> Sequence[Slice | Bar]:
    return {"kind": whole.own.kinds, "member": whole.whose.members, "country": whole.whose.countries}[group]


def split_agrees(where: str, parts: Sequence[Slice | Bar], claimed: Decimal) -> Faults:
    if sum_of([x.fig.amount for x in parts]) != claimed:
        yield f"{where}: {[int(x.fig.amount) for x in parts]} do not add up to {claimed}"
    if claimed <= 0:
        return
    if sum(pct_read(x.pct) for x in parts) != 100:
        yield f"{where}: {[x.pct for x in parts]} do not add up to 100"
    if abs(sum_of([x.share for x in parts]) - 1) > NEAR:
        yield f"{where}: the shares add up to {sum_of([x.share for x in parts])}"
    for x in parts:
        if not 0 <= x.share <= 1 or x.fig.amount < 0:
            yield f"{where}: {x.id} is {x.share} and {x.fig.amount}"
        if abs(pct_read(x.pct) - x.share * 100) > 1 + NEAR:
            yield f"{where}: {x.id} is {x.pct} and {x.share}"
        if (x.share == 0) != (x.pct == "0%") or (x.share == 0 and x.fig.amount != 0):
            yield f"{where}: {x.id} has {x.fig.amount}, a share of {x.share}, and says {x.pct}"
        if x.pct == "under 1%" and (x.share == 0 or x.share * 100 >= 1 + NEAR):
            yield f"{where}: {x.id} says under 1% of a share of {x.share}"


def largest_agrees(p: Pick, s: Sums) -> Faults:
    rows, ids = p.largest.rows, [] if p.id == "all" else [p.id]
    worth = sorted((n for x in s.side(Side.ASSET) if (n := s.of(x, ids)) > 0), reverse=True)
    if len(rows) != min(7, len(worth)):
        yield f"{p.id}: {len(rows)} largest of {len(worth)}"
    for row, want in zip(rows, worth, strict=False):
        if abs(row.fig.amount - want) > 1:
            yield f"{p.id}: {row.id} is listed at {row.fig.amount}, where {want} is the next largest"
        if row.href != f"/assets/{row.id}":
            yield f"{p.id}: {row.id} opens {row.href}"


def house_agrees(page: HomeMonths, s: Sums) -> Faults:
    """MA-504: the cloth covers as much of the house as is owed of what is owned, and never more than all of it; what is
    paid each month changes only at a step, and a step says there is nothing to pay only once nothing is owed."""
    own, owed = own_of(page, s), page.months[0].owed.amount
    if (page.house is None) != (own <= 0):
        yield f"{own} is owned, and the house is {page.house}"
    if page.house is not None:
        tall = sum_of([x.tall for x in page.house.loans])
        if not Decimal("0.24") <= page.house.wide <= 1 or not 0 <= tall <= 1:
            yield f"the cloth is {page.house.wide} wide and {tall} tall"
        if abs(tall * page.house.wide - min(Decimal(1), owed / own)) > Decimal("0.0001") * (len(page.loans) + 1):
            yield f"the cloth is {tall * page.house.wide} of the house, and {owed} of {own} is owed"
    if page.outgoing is None:
        if page.loans:
            yield "something is owed, and nothing says what is paid"
        return
    months = [x.at_month for x in page.outgoing.steps]
    if months != sorted(set(months)) or months[0] != 0 or months[-1] >= len(page.months):
        yield f"the steps are at {months}, of {len(page.months)}"
    attrs = {x.record.record_id: x.state.attrs for x in s.side(Side.DEBT)}
    for m in range(len(page.months)):
        month = month_after(s.h.today, m).isoformat()[:7]
        due = [x for x in s.side(Side.DEBT) if (i := ends_in(page, x.record.record_id)) is not None and m < i]
        paid = sum_of([s.part(x, payment_then(attrs[x.record.record_id], month)) for x in due])
        step = [x for x in page.outgoing.steps if x.at_month <= m][-1]
        if abs(step.fig.amount - paid) > s.loose or step.none != (not due):
            yield f"month {m} pays {step.fig.amount} (none: {step.none}), and the records say {paid}, on {len(due)}"


def ends_in(page: HomeMonths, record_id: str) -> int | None:
    """The month a loan is gone from the page; past the last for one that stays, None for one that is not there."""
    at = {x.id: len(page.months) if x.at_month is None else x.at_month for x in page.loans}
    return at.get(record_id)


def payment_then(attrs: Mapping[str, AttrValue], month: str) -> Decimal:
    """A loan's payment in a month, by its record."""
    start, more, pays = (attrs.get(k) for k in ("payment_change_from", "payment_change_amount", "payment"))
    held = more if isinstance(start, str) and month >= start else pays
    return held.amount if isinstance(held, Money) else ZERO


def parts_of(value: object, field: str = "") -> Iterator[tuple[str, object]]:
    """Every model and every text in a document, at any depth, each with the name of the field that holds it."""
    if isinstance(value, DomainModel):
        yield field, value
        for name in type(value).model_fields:
            yield from parts_of(getattr(value, name), name)
    elif isinstance(value, tuple):
        for item in cast("tuple[object, ...]", value):
            yield from parts_of(item, field)
    elif isinstance(value, str):
        yield field, value


AMOUNT = re.compile(r"[£₹$€]\s?\d|\d,\d{2,3}")


def amounts_shown(doc: Home) -> Faults:
    """AC5 and §3.13: what a viewer's document gives away. A day's rate is public, and is no amount of theirs."""
    for field, x in parts_of(mask_document(doc)):
        if isinstance(x, Fig) and x.amount != 0:
            yield f"{field} is {x.amount}"
        if isinstance(x, ChartTick) and x.amount and x.label != HIDDEN:
            yield f"the line's label says {x.label}"
        if isinstance(x, str) and field != "rate" and AMOUNT.search(x):
            yield f"{field} says {x!r}"


RULES: tuple[Callable[[HomeMonths, Sums], Faults], ...] = (
    today_agrees,
    stats_agree,
    months_agree,
    debts_agree,
    loans_agree,
    debt_word_agrees,
    payouts_agree,
    picks_agree,
    house_agrees,
)


def page_of(s: Sums) -> HomeMonths:
    page = compose_home(s.h, reader_of(s.h), s.view, s.currency).page
    assert page is not None
    return page


def held(seed: int, rule: Callable[[HomeMonths, Sums], Faults]) -> list[str]:
    """What breaks `rule` in the household of a seed: the household's own view and each of its members', in the pound
    and in one other currency, turn by turn."""
    h = Maker(seed).household()
    out: list[str] = []
    for i, view in enumerate((HOUSEHOLD_VIEW, *reader_of(h).tabs)):
        for ccy in ("GBP", CURRENCY_ORDER[1 + (seed + i) % 3]):
            s = Sums(h, view, ccy)
            out += [f"seed {seed}, {view}, {ccy}: {fault}" for fault in rule(page_of(s), s)]
    return out


# ---------- the tests ----------


@pytest.mark.parametrize("seed", SEEDS)
def test_ma477_ac1_today_is_the_overviews_and_what_we_own_and_owes(seed: int) -> None:
    assert held(seed, today_agrees) == []


@pytest.mark.parametrize("seed", SEEDS)
def test_ma477_ac1_ready_to_spend_at_maturity_and_still_to_come(seed: int) -> None:
    assert held(seed, stats_agree) == []


@pytest.mark.parametrize("seed", SEEDS)
def test_ma477_ac2_what_is_owed_never_rises_and_net_is_the_total_less_it(seed: int) -> None:
    assert held(seed, months_agree) == []


@pytest.mark.parametrize("seed", SEEDS)
def test_ma477_ac2_a_month_ahead_is_what_the_debts_page_reads_for_it(seed: int) -> None:
    assert held(seed, debts_agree) == []


@pytest.mark.parametrize("seed", SEEDS)
def test_ma477_ac2_a_loan_with_no_end_is_flat_and_the_line_says_so(seed: int) -> None:
    assert held(seed, debt_word_agrees) == []


@pytest.mark.parametrize("seed", SEEDS)
def test_ma477_ac3_each_months_loans_add_up_and_end_where_they_say(seed: int) -> None:
    assert held(seed, loans_agree) == []


@pytest.mark.parametrize("seed", SEEDS)
def test_ma477_ac3_the_payouts_are_soonest_first_and_add_up(seed: int) -> None:
    assert held(seed, payouts_agree) == []


@pytest.mark.parametrize("seed", SEEDS)
def test_ma477_ac4_every_pick_shows_its_part_and_every_split_adds_up(seed: int) -> None:
    assert held(seed, picks_agree) == []


@pytest.mark.parametrize("seed", SEEDS)
def test_ma504_the_house_is_covered_by_what_is_owed_and_each_month_is_paid_as_recorded(seed: int) -> None:
    assert held(seed, house_agrees) == []


@pytest.mark.parametrize("seed", SEEDS)
def test_ma477_ac5_a_viewers_copy_has_no_amount_in_any_field_or_word(seed: int) -> None:
    h = Maker(seed).household()
    for ccy in CURRENCY_ORDER:
        assert list(amounts_shown(compose_home(h, reader_of(h), HOUSEHOLD_VIEW, ccy))) == []


@pytest.mark.parametrize("currency", CURRENCY_ORDER)
def test_ma477_ac6_household_v5_holds_every_rule_in_every_view(currency: Currency) -> None:
    h = v5_assets().figures
    akash = next(m for m in h.members if m.member_id == "akash")
    reader = Reader(member=akash, tabs=tabs(akash, h.members))
    for view in (HOUSEHOLD_VIEW, *reader.tabs):
        doc = compose_home(h, reader, view, currency)
        assert doc.page is not None
        assert (doc.empty, doc.view, doc.currency, doc.masked) == (False, view, currency, False)
        overview = compose_overview(h, reader, view, currency)
        assert (doc.head, doc.views, doc.rate, doc.foot) == (
            overview.head,
            overview.views,
            overview.hero.rate,
            overview.foot,
        )
        assert list(amounts_shown(doc)) == []


def only(h: HouseholdFigures, side: Side) -> HouseholdFigures:
    return h.model_copy(update={"holdings": tuple(x for x in h.holdings if x.spec.side is side)})


@pytest.mark.parametrize("seed", range(12))
@pytest.mark.parametrize("side", [Side.ASSET, Side.DEBT])
def test_ma477_ac6_a_household_that_owes_nothing_or_owns_nothing_holds_every_rule(seed: int, side: Side) -> None:
    h = only(Maker(seed).household(), side)
    if not h.holdings:
        return
    s = Sums(h, HOUSEHOLD_VIEW, "GBP")
    page = page_of(s)
    assert [fault for rule in RULES for fault in rule(page, s)] == []
    if side is Side.ASSET:
        assert (page.debt, page.loans, page.line, len(page.months)) == ("none", (), None, 1)
    else:
        assert page.picks == ()


def test_ma477_ac6_a_household_with_no_records_has_no_page() -> None:
    h = only(Maker(1).household(), Side.ASSET).model_copy(update={"holdings": ()})
    doc = compose_home(h, reader_of(h), HOUSEHOLD_VIEW, "GBP")
    assert (doc.empty, doc.page) == (True, None)


def test_ma477_ac6_a_view_the_reader_has_no_tab_for_is_the_households() -> None:
    maker = Maker(4)
    maker.members = (OWNER, *OTHERS, GUEST)
    h = maker.household()
    guest = reader_of(h, GUEST)  # sees only Chand, who shares detail
    whole = compose_home(h, guest, HOUSEHOLD_VIEW, "GBP")
    assert compose_home(h, guest, "bela", "GBP") == whole
    assert compose_home(h, guest, "no-one", "GBP") == whole
    assert compose_home(h, guest, "chand", "GBP").view == "chand"


def lone_loan(**attrs: object) -> HouseholdFigures:
    """One loan of £100,000 at 5%, whose interest is £416.67 a month, and £250,000 of cash to pay it from."""
    maker = Maker(0)
    maker.members, maker.today = (OWNER,), date(2026, 12, 2)
    pounds: Currency = "GBP"
    loan = maker.holding("personal_loan", Decimal(100_000), {"rate": Decimal(5), **attrs}, pounds)
    cash = maker.holding("cash", Decimal(250_000), {}, pounds)
    return HouseholdFigures(members=maker.members, holdings=(cash, loan), rates=maker.rates, today=maker.today)


def test_ma477_ac2_a_loan_no_payment_ever_clears_is_never_called_paid_off() -> None:
    """A penny over the interest repays something, yet leaves most of the loan after a hundred years of payments."""
    s = Sums(lone_loan(payment=Money(amount=Decimal("416.68"), currency="GBP")), HOUSEHOLD_VIEW, "GBP")
    page = page_of(s)
    (loan,) = page.loans
    assert (loan.at_month, page.debt, len(page.months)) == (None, "stays", 1)


@pytest.mark.parametrize(
    ("attrs", "words", "clear", "short"),
    [
        ({}, "has no end date on record", "Loans with an end date are clear by", "Loans that end are clear by"),
        (
            {"ends": date(2031, 6, 1)},
            "has no payment that clears it on record",
            "The other loans are clear by",
            "The other loans are clear by",
        ),
    ],
)
def test_ma477_ac2_the_flat_part_says_why_it_stays(
    attrs: dict[str, object], words: str, clear: str, short: str
) -> None:
    """A loan that stays with an end date on record is never among "loans with an end date" that are clear."""
    h = lone_loan(**attrs)
    maker = Maker(0)
    maker.members, maker.today, maker.n = (OWNER,), h.today, 50
    pays: dict[str, object] = {"rate": Decimal(0), "payment": Money(amount=Decimal(100), currency="GBP")}
    h = h.model_copy(update={"holdings": (*h.holdings, maker.holding("car_loan", Decimal(1200), pays, "GBP"))})
    page = page_of(Sums(h, HOUSEHOLD_VIEW, "GBP"))
    assert page.line is not None
    assert page.line.flat is not None
    assert (page.line.flat.amount, page.line.flat_text) == (100_000, words)
    stays, clears = (next(x for x in page.loans if x.id == record) for record in ("r1", "r51"))
    assert stays.ends == ("Ends Jun 2031" if attrs else "No end date on record")
    assert (stays.at_month, clears.ends, clears.at_month) == (None, "Ends Dec 2027", 12)
    assert (page.line.clear_text, page.line.clear_short) == (f"{clear} Dec 2027", f"{short} Dec 2027")
