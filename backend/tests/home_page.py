"""The made-up households Home is drawn from (MA-477, docs/backend/home-month-design.md §6), written through the real
write service into the fakes. No name, number or figure here is anyone's.

`board()` is the picked board's household (`docs/design/reviews/MA-477/kit/figures.py`): its records and debts at £1 =
₹110.18 on 24 Dec 2026, what is held in India kept in rupees. The board adds a bank's deposits up into one line; here
each is a record of its own, so what pays out next is one of them, and every total is the board's.

A household is an `Accounts`, reachable both ways: `figures(held)` is what the wealth maths composes from, and
`served(held)` the api's parts over the same records."""

import asyncio
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field, replace
from datetime import UTC, date, datetime
from decimal import Decimal

from mypaisa_agent.api.container import Container
from mypaisa_agent.domain.home import HouseholdFigures, Reader
from mypaisa_agent.domain.kinds import DraftValue
from mypaisa_agent.domain.members import Principal
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.rates import DayRates
from mypaisa_agent.domain.records import OpeningDraft, Owner, RecordDraft
from mypaisa_agent.services.home import HomeReader
from tests.accounts import AKASH, Accounts, money
from tests.fakes import FakeKinds, FakeMembers, FakeRates, FakeRecords, TickingClock
from tests.golden.seeded import container
from tests.seedkit import PORTFOLIO

NOW = datetime(2026, 12, 24, 9, 0, tzinfo=UTC)
TODAY = date(2026, 12, 24)
RATES = DayRates(
    day=TODAY,
    per_pound={"GBP": Decimal(1), "INR": Decimal("110.18"), "USD": Decimal("1.33"), "EUR": Decimal("1.15")},
    source="made-up rates for the board",
)
VIEWER = "guest"  # `tests/accounts.py` MEMBERS' viewer
BOTH = "akash:50 mashu:50"
CENT = Decimal("0.01")
LONG_MEMBER = "Wilhelmina-Alexandrina Featherstonehaugh"


@dataclass(frozen=True)
class Item:
    """A record as the board gives it: `worth` and every figure of `sums` in pounds, held at the day's rate in the
    money of its country; `whose` its owner, or each owner and their percentage."""

    name: str
    kind: str
    worth: Decimal | int | str
    whose: str = "akash"
    ccy: Currency = "GBP"
    sums: Mapping[str, Decimal | int | str] = field(default_factory=dict[str, "Decimal | int | str"])
    attrs: Mapping[str, DraftValue] = field(default_factory=dict[str, DraftValue])

    def draft(self) -> RecordDraft:
        def held(pounds: Decimal | int | str) -> Decimal:
            return (Decimal(pounds) * RATES.per_pound[self.ccy]).quantize(CENT)

        owners = [o.partition(":") for o in self.whose.split()]
        joint = len(owners) > 1
        return RecordDraft(
            kind=self.kind,
            for_member=owners[0][0],
            owners=tuple(Owner(member=m, share_pct=Decimal(pc)) for m, _, pc in owners) if joint else None,
            country="IN" if self.ccy == "INR" else "GB",
            ccy=self.ccy,
            attrs={"name": self.name, **{k: money(held(n), self.ccy) for k, n in self.sums.items()}, **self.attrs},
            opening=OpeningDraft(effective_date=TODAY, value=money(held(self.worth), self.ccy)),
        )


def deposit(  # noqa: PLR0913, PLR0917 - a deposit's own terms
    name: str,
    worth: int,
    matures: str,
    gets: int | None = None,
    whose: str = "akash",
    ccy: Currency = "INR",
    kind: str = "fixed_deposit",
) -> Item:
    return Item(
        name, kind, worth, whose, ccy, {} if gets is None else {"at_maturity": gets}, {"maturity_date": matures}
    )


def loan(  # noqa: PLR0913 - a loan's own terms
    name: str,
    owed: Decimal | int | str,
    kind: str = "personal_loan",
    *,
    rate: str | None = None,
    pays: Decimal | int | str | None = None,
    ends: str | None = None,
    whose: str = "akash",
    ccy: Currency = "GBP",
    **attrs: DraftValue,
) -> Item:
    """A loan at `rate` percent, paying `pays` a month, last on `ends`: a day, or a month for a `bnpl`."""
    terms: dict[str, DraftValue] = dict(attrs)
    if rate is not None:
        terms["rate"] = Decimal(rate)
    if ends is not None:
        terms["ends"] = ends
    return Item(name, kind, owed, whose, ccy, {} if pays is None else {"payment": pays}, terms)


def with_terms(item: Item, **attrs: DraftValue) -> Item:
    """The item with more of its record's own fields: a loan's first payment, what it was, its planned payoff."""
    return replace(item, attrs={**item.attrs, **attrs})


OWNED: dict[str, Item] = {
    "home": Item("Home, Reading", "property", 412000, BOTH, attrs={"valued": "2026-10-05"}),
    "flat_pune": Item("Flat, Pune", "property", 168400, BOTH, "INR", attrs={"valued": "2026-08-14"}),
    "flat_jaipur": Item("Flat, Jaipur", "property_under_construction", 112000, ccy="INR"),
    "family_house": Item("Family house, Nashik", "property", 60000, "mani", "INR", attrs={"valued": "2026-01-20"}),
    "northgate": Item("Northgate pension", "workplace_pension", 64200, attrs={"unlocks_at": 57}),
    "harbour": Item("Harbour pension", "workplace_pension", 38900, "mashu", attrs={"unlocks_at": 57}),
    "nps": Item("NPS, Tier I", "nps", 7583, "mashu", "INR", attrs={"unlocks_at": 60}),
    "isa": Item("Stocks and shares ISA", "investment_account", 71450),
    "index_funds": Item("Index funds", "oeic", 38260, "mashu"),
    "mutual_funds": Item("Mutual funds", "mutual_fund", 32600, ccy="INR"),
    "saver": deposit("Fixed-rate saver", 10000, "2027-01-12", 10460, "mashu", "GBP", "fixed_saver"),
    "post_office_1": deposit("Post Office term deposit", 10700, "2027-05-25", 12400, "mani"),
    "post_office_2": deposit("Post Office term deposit 2", 35614, "2028-08-09", 45720, "mani"),
    "bank_fd_2": deposit("Bank fixed deposit 2", 9100, "2027-03-02", 9870),
    "bank_fd_3": deposit("Bank fixed deposit 3", 12600, "2027-09-18", 14150),
    "bank_fd_4": deposit("Bank fixed deposit 4", 9300, "2028-01-25", 11020),
    "bank_fd_5": deposit("Bank fixed deposit 5", 30364, "2029-11-14", 39860),
    "current": Item("Joint current account", "cash", 8240, BOTH),
    "easy_access": Item("Easy-access savings", "savings_account", 41000, attrs={"rate": Decimal("4.1")}),
    "savings": Item("Savings accounts", "savings_account", 6216, "mani", "INR"),
}
FAMILY_LOAN = loan("Family loan, Jaipur flat", 73730, ccy="INR")
OWED: dict[str, Item] = {
    "mortgage_1": loan("Mortgage, Reading", 223080, "mortgage", rate="4.39", pays=1456, ends="2045-10-01", whose=BOTH),
    "home_loan": loan(
        "Home loan, Pune flat", 13474, "home_loan", rate="8.4", pays=358, ends="2030-07-05", ccy="INR", payment_day=5
    ),
    "car_loan": loan("Car loan", 8644, "car_loan", rate="5.9", pays=347, ends="2029-02-20", payment_day=20),
    "phone": loan("Phone plan", 375, "bnpl", rate="0", pays=75, ends="2027-05", whose="mashu"),
    "family_loan": FAMILY_LOAN,
}
# What the board's totals are, typed from `figures.py`'s own print, so a slip in the records above is caught.
BOARD_OWN = 1178527
BOARD_OWE = 319303
BOARD_AT_MATURITY = 1204329
BOARD_READY = 197766


def household(items: Mapping[str, Item], names: Mapping[str, str] | None = None) -> Accounts:
    """A household holding `items`, by their ids and in their order, on the board's day; `names` calls a member
    something else."""
    held = Accounts({}, clock=TickingClock(NOW))
    store = held.store.of(PORTFOLIO)
    store.rates.clear()
    store.rates[RATES.day] = RATES
    for member_id, name in (names or {}).items():
        held.store.add_member(PORTFOLIO, store.members[member_id].model_copy(update={"display_name": name}))

    async def write() -> None:
        for record_id, item in items.items():
            held.ids.expect(record_id)
            await held.writes.register(AKASH, item.draft(), f"open:{record_id}")

    asyncio.run(write())
    held.clock = TickingClock(NOW)
    return held


def figures(held: Accounts, member_id: str = "akash") -> tuple[HouseholdFigures, Reader]:
    """What `compose_home` takes, for `member_id`; `VIEWER` reads as the household's viewer."""
    reader = HomeReader(
        records=FakeRecords(held.store),
        kinds=FakeKinds(held.store),
        members=FakeMembers(held.store),
        rates=FakeRates(held.store),
        clock=held.clock,
    )
    who, read = asyncio.run(reader.read(Principal(portfolio_id=PORTFOLIO, member_id=member_id)))
    return read, who


def served(held: Accounts) -> Container:
    """The api's parts over the household."""
    return container(held.store, held.clock)


# ---------- the households the page is drawn from ----------


def board() -> Accounts:
    """The picked board's household."""
    return household({**OWNED, **OWED})


def nothing_owed() -> Accounts:
    return household(OWNED)


def nothing_ends() -> Accounts:
    """Owing only what has no end worked out: a loan with nothing on record but its balance, and a card."""
    return household({**OWNED, "family_loan": FAMILY_LOAN, "card": Item("Everyday card", "credit_card", 640, "mashu")})


def owes_more() -> Accounts:
    """Owing more than is owned, until enough of the mortgage is paid."""
    return household(
        {
            **{i: OWNED[i] for i in ("saver", "current", "easy_access")},
            "flat": Item("Flat, Leeds", "property", 176000, BOTH, attrs={"valued": "2026-10-05"}),
            **OWED,
        }
    )


def long_names() -> Accounts:
    """The board's household with the longest names a member might give a record, and a member with a long name."""
    called: Sequence[tuple[str, str]] = (
        ("home", "The family home on Lower Willow Bank Crescent, Reading, with the garden room and the garage"),
        ("isa", "Harbour Invest Stocks and Shares ISA, moved from Northgate Investments in 2023"),
        ("saver", "Fixed-rate saver, one year, interest paid at the end · Willow and Harbour Building Society"),
        ("bank_fd_2", "Reinvestment fixed deposit opened by post for the school fees · Lotus Cooperative Bank"),
        ("mortgage_1", "Repayment mortgage on the family home, five-year fixed · Willow and Harbour Building Society"),
        ("family_loan", "Interest-free loan from the wider family towards the flat being built in Jaipur"),
    )
    items = {**OWNED, **OWED}
    for record_id, name in called:
        items[record_id] = replace(items[record_id], name=name)
    return household(items, {"mashu": LONG_MEMBER})


def empty() -> Accounts:
    return household({})
