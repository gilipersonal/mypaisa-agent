"""The made-up households Debts is drawn from beside household-v5 (MA-496, docs/backend/debts-page-design.md, section
5): every hard case has a debt here, written through the real write service into the fakes, on 24 December 2026 at £1 =
₹110.18 (`tests/home_page.py`). No name, number or figure here is anyone's.

A loan with its terms on record has the balance they lead to, worked out here by the loan's own schedule, unless `left`
says another; so a case differs from an ordinary loan in the one thing its name says."""

import asyncio
from collections.abc import Mapping
from dataclasses import dataclass, field, replace
from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from functools import cache

from mypaisa_agent.domain.kinds import DraftValue, EventType
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.records import EventDraft, OpeningDraft, Owner, RecordDraft
from mypaisa_agent.wealth.loans import schedule
from tests.accounts import AKASH, Accounts, balance, money
from tests.fakes import TickingClock
from tests.home_page import NOW, OWNED, TODAY, household

DAY = TODAY.isoformat()
PENCE = Decimal("0.01")

type Number = Decimal | int | str


def dated(kind: EventType, day: str, **payload: DraftValue) -> EventDraft:
    return EventDraft(type=kind, effective_date=date.fromisoformat(day), payload=payload)


def overpaid(day: str, n: Number, ccy: Currency = "GBP") -> EventDraft:
    return dated(EventType.PREPAYMENT, day, amount=money(str(n), ccy))


def repaid(day: str, n: Number, ccy: Currency = "GBP") -> EventDraft:
    return dated(EventType.REPAYMENT, day, amount=money(str(n), ccy))


@dataclass(frozen=True)
class Owed:
    """A debt as its record holds it: `left` what is owed today, `since` the day it is on record from, `whose` its
    owner, or each owner and their percentage, and `events` what is dated after it opened."""

    name: str
    kind: str
    left: Number
    whose: str = "akash"
    ccy: Currency = "GBP"
    since: str = DAY
    events: tuple[EventDraft, ...] = ()
    attrs: Mapping[str, DraftValue] = field(default_factory=dict[str, DraftValue])

    def draft(self) -> RecordDraft:
        owners = [o.partition(":") for o in self.whose.split()]
        return RecordDraft(
            kind=self.kind,
            for_member=owners[0][0],
            owners=tuple(Owner(member=m, share_pct=Decimal(pc)) for m, _, pc in owners) if len(owners) > 1 else None,
            country="IN" if self.ccy == "INR" else "GB",
            ccy=self.ccy,
            attrs={"name": self.name, **self.attrs},
            opening=OpeningDraft(effective_date=date.fromisoformat(self.since), value=money(str(self.left), self.ccy)),
        )

    def later(self) -> tuple[EventDraft, ...]:
        """Its events in the order they were dated, and today's balance after them, where it opened before today."""
        held = sorted(self.events, key=lambda e: (e.effective_date, e.type is EventType.CLOSURE))
        return tuple(held) if self.since == DAY else (*held, balance(TODAY, str(self.left), self.ccy))


def owing(name: str, left: Number, kind: str = "personal_loan", *, ccy: Currency = "GBP", **attrs: object) -> Owed:
    """A debt with nothing on record but its balance, and what `attrs` add: an amount is given as a number."""
    whose = str(attrs.pop("whose", "akash"))
    return Owed(name, kind, left, whose, ccy, attrs=values(attrs, ccy))


AMOUNTS = frozenset(
    {"payment", "payment_change_amount", "principal", "sanctioned", "statement_balance", "statement_minimum"}
)


def values(attrs: Mapping[str, object], ccy: Currency) -> dict[str, DraftValue]:
    out: dict[str, DraftValue] = {}
    for name, value in attrs.items():
        if name in AMOUNTS:
            out[name] = money(str(value), ccy)
        elif name == "rate":
            out[name] = Decimal(str(value))
        else:
            out[name] = value  # type: ignore[assignment]
    return out


def balance_by_terms(  # noqa: PLR0913, PLR0917 - a loan's own terms
    principal: Number, rate: Number, pays: Number, first: str, made: int, extra: Mapping[str, Decimal] | None = None
) -> Decimal:
    """What is left once `made` payments are paid, to the penny, by the loan's own schedule."""
    paid = schedule(Decimal(principal), Decimal(rate) / 100, Decimal(pays), first[:7], extra)[:made]
    return (paid[-1].balance if paid else Decimal(principal)).quantize(PENCE, rounding=ROUND_HALF_UP)


def on_terms(  # noqa: PLR0913 - a loan's own terms
    name: str,
    kind: str = "personal_loan",
    *,
    principal: Number,
    rate: Number | None,
    pays: Number,
    first: str,
    made: int,
    left: Number | None = None,
    events: tuple[EventDraft, ...] = (),
    whose: str = "akash",
    ccy: Currency = "GBP",
    **attrs: object,
) -> Owed:
    """A loan with its principal and first payment on record, `made` payments paid."""
    extra: dict[str, Decimal] = {}
    for e in events:
        if e.type is EventType.PREPAYMENT:
            month, amount = e.effective_date.isoformat()[:7], e.payload["amount"]
            extra[month] = extra.get(month, Decimal(0)) + amount.amount  # type: ignore[union-attr]
    held = values({"principal": principal, "payment": pays, **({} if rate is None else {"rate": rate}), **attrs}, ccy)
    held |= {"first_payment": first, "payment_day": int(first[8:]), "payments_made": made}
    by_terms = balance_by_terms(principal, rate or 0, pays, first, made, extra)
    since = min((first, *(e.effective_date.isoformat() for e in events)))
    return Owed(name, kind, by_terms if left is None else left, whose, ccy, min(since, DAY), events, held)


def card(  # noqa: PLR0913 - a card's own parts
    name: str,
    left: Number,
    *,
    statement: tuple[str, Number, Number, str] | None = None,
    then: tuple[str, str] | None = None,
    events: tuple[EventDraft, ...] = (),
    whose: str = "akash",
) -> Owed:
    """A card: its last `statement` (its day, its balance, the minimum and the day it is due), the next one's day and
    due day, and what has been paid since."""
    attrs: dict[str, object] = {}
    if statement is not None:
        day, whole, least, due = statement
        attrs |= {"statement_date": day, "statement_balance": whole, "statement_minimum": least, "statement_due": due}
    if then is not None:
        attrs |= {"next_statement_date": then[0], "next_statement_due": then[1]}
    since = min((statement[0] if statement else DAY, *(e.effective_date.isoformat() for e in events)))
    return Owed(name, "credit_card", left, whose, "GBP", since, events, values(attrs, "GBP"))


def closed(owed: Owed, day: str = DAY) -> Owed:
    return replace(owed, events=(*owed.events, dated(EventType.CLOSURE, day, status="closed")))


def owing_world(debts: Mapping[str, Owed], owned: tuple[str, ...] = ("home", "flat_jaipur")) -> Accounts:
    """A household that owes `debts`, by their ids and in their order, and owns a little."""
    held = household({i: OWNED[i] for i in owned})

    async def write() -> None:
        for record_id, owed in debts.items():
            held.ids.expect(record_id)
            await held.writes.register(AKASH, owed.draft(), f"open:{record_id}")

    asyncio.run(write())
    for record_id, owed in debts.items():
        events = owed.later()
        ends = [e for e in events if e.type is EventType.CLOSURE]
        held.add(record_id, *(e for e in events if e.type is not EventType.CLOSURE), *ends)
    held.clock = TickingClock(NOW)
    return held


# ---------- one debt for each hard case ----------

CASES: Mapping[str, Owed] = {
    # interest only, and all of it cleared at its payoff: its past is its interest
    "interest_only": on_terms(
        "Mortgage · Willow",
        "mortgage",
        principal=180000,
        rate="4.8",
        pays=720,
        first="2023-02-01",
        made=47,
        whose="akash:50 mashu:50",
        planned_payoff="2031-06",
        linked="home",
    ),
    # overpaid twice in one month
    "overpaid": on_terms(
        "Car loan · Harbour",
        "car_loan",
        principal=12000,
        rate="6.5",
        pays="234.79",
        first="2024-03-05",
        made=34,
        events=(overpaid("2025-05-09", 400), overpaid("2025-05-21", 600)),
    ),
    # a planned payoff before its payments would finish
    "payoff_sooner": on_terms(
        "Personal loan · Lotus",
        principal=15000,
        rate="7.2",
        pays="298.43",
        first="2025-01-10",
        made=24,
        planned_payoff="2028-03",
        whose="mashu",
    ),
    # an end date before its payments would finish, and no opening amount
    "date_sooner": owing("Kitchen loan", 9000, rate="6", payment=200, ends="2028-06-15", payment_day=15, whose="mashu"),
    # terms that do not lead to today's balance
    "off_its_terms": on_terms(
        "Car loan · Banyan",
        "car_loan",
        principal=10000,
        rate="5.5",
        pays="191.01",
        first="2024-06-14",
        made=31,
        left=5200,
    ),
    # a rate that has changed since it began
    "rate_changed": on_terms(
        "Home loan · Lotus",
        "home_loan",
        principal=2500000,
        rate="8.6",
        pays="24584",
        first="2022-04-05",
        made=57,
        ccy="INR",
        events=(dated(EventType.RATE_CHANGE, "2024-04-05", rate=Decimal("8.6")),),
    ),
    # part of a sanctioned loan drawn, on a flat being built, interest only
    "pre_emi": owing(
        "Home loan · Banyan (pre-EMI)",
        1400000,
        "home_loan",
        ccy="INR",
        sanctioned=5200000,
        rate="8.7",
        payment=10150,
        payment_day=5,
        planned_payoff="2029-09",
        linked="flat_jaipur",
    ),
    # a planned payoff whose month has gone
    "payoff_gone": owing("Family loan", 3000, planned_payoff="2026-10"),
    # no payment and no payoff, with an end date of its own
    "date_alone": owing("Loan from a friend", 1200, ends="2027-05-31", whose="mashu"),
    # no payment and nothing else
    "nothing_known": owing("Old loan", 2100),
    # a payment that does not cover its interest
    "below_interest": owing("Personal loan · Harbour", 20000, rate="12", payment=150, payment_day=8),
    # three owners
    "three_owners": owing("Roof loan", 7000, rate="0", payment=250, payment_day=3, whose="akash:50 mashu:30 mani:20"),
    # nothing left, and still open on record
    "nothing_left": on_terms(
        "Sofa plan · Willow",
        "bnpl",
        principal=1200,
        rate="0",
        pays=100,
        first="2025-11-02",
        made=12,
    ),
    # closed, and reachable by its own page alone
    "closed": closed(
        on_terms(
            "Bike loan · Harbour",
            principal=2400,
            rate="5",
            pays="205.46",
            first="2025-09-01",
            made=12,
        ),
        "2026-09-02",
    ),
}
CARDS: Mapping[str, Owed] = {
    "owed": card(
        "Everyday card", 640, statement=("2026-12-10", 610, 25, "2027-01-04"), then=("2027-01-10", "2027-02-04")
    ),
    "part": card(
        "Travel card",
        900,
        statement=("2026-12-04", 1300, 40, "2026-12-29"),
        then=("2027-01-04", "2027-01-29"),
        events=(repaid("2026-12-12", 250), repaid("2026-12-18", 150)),
        whose="mashu",
    ),
    "cleared_on_a_day": card(
        "Harbour card",
        0,
        statement=("2026-11-26", 412, 25, "2026-12-21"),
        then=("2026-12-24", "2027-01-18"),
        events=(repaid("2026-12-19", 412),),
    ),
    "spent_since": card(
        "Willow card",
        85,
        statement=("2026-12-01", 300, 25, "2026-12-26"),
        then=("2027-01-01", "2027-01-26"),
        events=(repaid("2026-12-15", 300),),
    ),
    "credit": card("Lotus card", -35, statement=("2026-12-02", 120, 25, "2026-12-27"), whose="mashu"),
    "no_statement": card("New card", 0),
    "owed_no_statement": card("Shop card", 210),
}


def read_on_days(name: str, left: Number, *reads: tuple[str, Number], **attrs: object) -> Owed:
    """A loan with no terms, its balance read on each of `reads` before today's `left`."""
    events = tuple(balance(day, str(n)) for day, n in reads)
    return replace(owing(name, left, **attrs), since=reads[0][0], events=events)  # type: ignore[arg-type]


NO_BALANCE = ("2026-12-10", 0, 0, "2027-01-04")  # a statement that asked for nothing
LAST_BILL = ("2026-11-26", 75, 25, "2026-12-21")  # one whose due day has gone
TODAYS_BILL = ("2026-12-24", 300, 25, "2027-01-18")
# The debts a page says too much of most easily (MA-505): closed with money still on record, a payment or a rate that
# settles nothing, balances read and no terms, a statement for nothing, paid on no recorded day, or dated today.
HARD: Mapping[str, Owed] = {
    # closed with a balance: some of its payments made, most of them, and its last in the month it closed
    "closed_with_balance": closed(
        on_terms("Personal loan · Banyan", principal=5000, rate=6, pays=200, first="2026-02-10", made=5)
    ),
    "closed_mostly_paid": closed(
        on_terms("Personal loan · Lotus", principal=5000, rate=6, pays=250, first="2025-12-10", made=12)
    ),
    "closed_same_month": closed(
        on_terms("Personal loan · Fern", principal=3000, rate=6, pays=300, first="2026-07-10", made=6)
    ),
    # balances read of it and nothing else: closed with one left, paid off, and closed with none
    "closed_readings": closed(
        read_on_days("Old loan · Willow", 7400, ("2026-05-04", 9000), ("2026-09-07", 7400)),
    ),
    "paid_readings": read_on_days("Old loan · Harbour", 0, ("2026-05-04", 9000), ("2026-09-07", 7400)),
    "closed_readings_nothing": closed(
        read_on_days("Old loan · Reed", 0, ("2026-05-04", 9000), ("2026-09-07", 7400)),
    ),
    # one figure and nothing else, closed with it and with none of it left
    "closed_alone": closed(owing("Family loan · Willow", 300)),
    "nothing_alone": owing("Family loan · Reed", 0),
    # a rate that says nothing of how it is paid
    "rate_no_payment": owing("Personal loan · Willow", 5000, rate=6),
    "rate_readings": read_on_days("Personal loan · Reed", 4100, ("2026-06-01", 5000), ("2026-10-01", 4300), rate=5),
    # a payment under its interest, with a payoff planned and with none, and one with no rate to set it against
    "under_interest": owing(
        "Personal loan · Harbour", 12000, rate=6, payment=40, payment_day=8, planned_payoff="2027-06"
    ),
    "under_interest_open": owing("Personal loan · Reed", 12000, rate=6, payment=40, payment_day=8),
    "no_rate_payoff": owing("Personal loan · Fern", 4000, payment=40, payment_day=8, planned_payoff="2027-06"),
    # its terms on record but its rate: nothing of its interest is known, and "0%" is nobody's figure
    "terms_no_rate": on_terms("Personal loan · Oak", principal=3600, rate=None, pays=100, first="2026-01-10", made=12),
    # behind its first plan: three payments on record where seven have fallen due
    "behind_plan": on_terms("Personal loan · Holly", principal=2400, rate=6, pays=200, first="2026-06-10", made=3),
    # a statement for nothing, clear and with something spent since
    "for_nothing": card("Willow card", 0, statement=NO_BALANCE),
    "for_nothing_spent": card("Lotus card", 85, statement=NO_BALANCE),
    # a closed card: with its statement's figure, part of it paid, all of it paid, and a figure with no statement
    "closed_owing": closed(card("Banyan card", 75, statement=LAST_BILL)),
    "closed_owing_part": closed(
        card(
            "Reed card",
            75,
            statement=("2026-11-26", 100, 25, "2026-12-21"),
            events=(repaid("2026-12-15", 25),),
        )
    ),
    "closed_clear": closed(card("Fern card", 0, statement=LAST_BILL)),
    "closed_bare": closed(card("Oak card", 40)),
    # a statement paid, and no day on record that it was
    "no_day": card("Harbour card", 0, statement=("2026-11-26", 412, 25, "2026-12-21")),
    # a statement dated today, and one that is paid already
    "today": card("Holly card", 300, statement=TODAYS_BILL),
    "today_clear": card("Ivy card", 0, statement=TODAYS_BILL),
}
PAYOFFS: Mapping[str, Owed] = {
    "being_built": owing(
        "Home loan · Banyan (Jaipur, pre-EMI)",
        8400000,
        "home_loan",
        ccy="INR",
        rate=9,
        payment=64000,
        planned_payoff="2031-03",
    ),
    "flat_loan": owing("Home loan · Lotus", 4100000, "home_loan", ccy="INR", planned_payoff="2031-03"),
    "personal": owing("Personal loan · Willow", 12600, planned_payoff="2031-03"),
    "small": owing("Personal loan · Harbour", 3900, whose="mashu", planned_payoff="2028-05"),
    "plan": owing("Phone plan", 2400, "bnpl", payment=300, payment_day=3, whose="mashu"),
    "car": owing("Car finance", 10800, "car_loan", payment=180, payment_day=17),
}
MANY: Mapping[str, Owed] = {
    f"loan_{i:02d}": owing(
        f"Loan {i} · {('Willow', 'Harbour', 'Lotus', 'Banyan')[i % 4]}",
        500 + 610 * i,
        ("personal_loan", "car_loan", "home_loan", "bnpl", "mortgage")[i % 5],
        rate=str(3 + i % 6),
        payment=60 + 25 * i,
        payment_day=1 + i,
        whose=("akash", "mashu", "akash:50 mashu:50")[i % 3],
    )
    for i in range(25)
}


@cache
def cases() -> Accounts:
    return owing_world(CASES)


@cache
def cards() -> Accounts:
    return owing_world(CARDS)


@cache
def hard() -> Accounts:
    return owing_world(HARD)


@cache
def one() -> Accounts:
    """A household with one debt."""
    return owing_world({"only": owing("Car finance", 4200, "car_loan", payment=175, payment_day=9)})


@cache
def many() -> Accounts:
    """A household with twenty-five."""
    return owing_world(MANY)


@cache
def payoffs() -> Accounts:
    """A household whose large loans stand level until the month they are planned to be paid off, three of them the same
    one, over a small loan that repays and ends last: most of its paper is thick, flat bands."""
    return owing_world(PAYOFFS)


WORLDS = {"cases": cases, "cards": cards, "hard": hard, "one": one, "many": many, "payoffs": payoffs}
