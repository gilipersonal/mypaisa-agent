"""Six made-up investment accounts, exactly the picked board's (MA-459; docs/design/app-v1, Web v4 · Investment account,
1a: its accounts, balances, payments and the rate £1 = ₹110), written through the real write service into the fakes.

Each account is recorded the way a real one is: opened on its newest balance's day with that balance, and only then
given its older balances and its payments, every one of them dated before the opening. `order` shuffles what is
recorded after the opening, which must change nothing."""

import asyncio
import random
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

from mypaisa_agent.domain.assets import AssetFigures
from mypaisa_agent.domain.home import Reader
from mypaisa_agent.domain.household import HouseholdSettings
from mypaisa_agent.domain.inside import Part, inside_text
from mypaisa_agent.domain.kinds import DraftValue, EventType, KindSpec
from mypaisa_agent.domain.members import Member, Principal, Role
from mypaisa_agent.domain.money import Currency, Money
from mypaisa_agent.domain.rates import DayRates
from mypaisa_agent.domain.records import EventDraft, EventSource, OpeningDraft, Owner, RecordDraft
from mypaisa_agent.seed.catalogue import load_catalogue
from mypaisa_agent.seed.run import PlannedIds
from mypaisa_agent.services.assets import AssetsReader
from mypaisa_agent.services.records import RecordWriteService
from tests.fakes import (
    FakeKinds,
    FakeMembers,
    FakeRates,
    FakeRecords,
    FakeSettings,
    FakeStore,
    FakeUnitOfWork,
    TickingClock,
)
from tests.seedkit import PORTFOLIO

NOW = datetime(2026, 12, 21, 9, 0, tzinfo=UTC)
TODAY = date(2026, 12, 21)
RATES = DayRates(
    day=TODAY,
    per_pound={"GBP": Decimal(1), "INR": Decimal(110), "USD": Decimal("1.25"), "EUR": Decimal("1.17")},
    source="made-up rates for the board",
)
SETTINGS = HouseholdSettings(default_growth_pct=Decimal(6), property_cagr_pct=Decimal(4))
MEMBERS = (
    Member(member_id="akash", role=Role.OWNER, display_name="Akash", joined_at=NOW - timedelta(days=30)),
    Member(member_id="mashu", role=Role.MEMBER, display_name="Mashu", joined_at=NOW - timedelta(days=29)),
    Member(member_id="mani", role=Role.MEMBER, display_name="Mani", joined_at=NOW - timedelta(days=28)),
    Member(member_id="guest", role=Role.VIEWER, display_name="Guest", joined_at=NOW - timedelta(days=27)),
)
AKASH = Principal(portfolio_id=PORTFOLIO, member_id="akash")
ACCOUNT: KindSpec = next(s for s in load_catalogue() if s.kind == "investment_account")


@dataclass(frozen=True)
class Board:
    """An account as the board gives it: each balance and payment as `day:amount`, a payment taken out below nothing."""

    owner: str
    ccy: Currency
    country: str
    attrs: Mapping[str, DraftValue]
    balances: str
    flows: str = ""
    invested: str | None = None
    kind: str = "investment_account"
    owners: tuple[Owner, ...] | None = None


BOARD: dict[str, Board] = {
    "isa": Board(
        owner="akash",
        ccy="GBP",
        country="GB",
        attrs={
            "name": "Stocks and Shares ISA",
            "held_with": "Harbour Invest",
            "account_number": "123456780001",
            "holders": "Akash",
            "scheme": "Stocks and Shares ISA",
            "opened": "2023-07-03",
            "inside": inside_text(
                (
                    Part("Global Index Fund", Decimal(16500), None),
                    Part("UK Equity Index Fund", Decimal(5400), None),
                    Part("Short Gilt Fund", Decimal(3900), None),
                    Part("Cash in the account", Decimal(1260), None),
                )
            ),
        },
        invested=None,
        balances=(
            "2023-10-05:4960 2024-01-05:6820 2024-04-05:8690 2024-07-05:10420 2024-10-05:11940 "
            "2025-01-05:13900 2025-04-05:13760 2025-07-05:14980 2025-10-05:17360 2026-01-05:19240 "
            "2026-04-05:20310 2026-07-05:23050 2026-10-05:25480 2026-11-05:26010 2026-12-05:26480 "
            "2026-12-21:27060"
        ),
        flows=(
            "2023-07-03:3500 2023-08-01:500 2023-09-01:500 2023-10-02:500 2023-11-01:500 2023-12-01:500 "
            "2024-01-02:500 2024-02-01:500 2024-03-01:500 2024-04-01:500 2024-05-01:500 2024-06-03:500 "
            "2024-07-01:500 2024-08-01:500 2024-09-02:500 2024-10-01:500 2024-11-01:500 2024-12-02:500 "
            "2025-01-02:500 2025-02-03:500 2025-03-03:500 2025-04-01:500 2025-05-01:500 2025-06-02:500 "
            "2025-06-17:-1500 2025-07-01:500 2025-08-01:500 2025-09-01:500 2025-10-01:500 2025-11-03:500 "
            "2025-12-01:500 2026-01-02:500 2026-02-02:500 2026-03-02:500 2026-04-01:500 2026-05-01:500 "
            "2026-06-01:500 2026-07-01:500 2026-08-03:500 2026-09-01:500 2026-10-01:500 2026-11-02:500 "
            "2026-12-01:500"
        ),
    ),
    "demat": Board(
        owner="akash",
        ccy="INR",
        country="IN",
        attrs={
            "name": "Demat account",
            "held_with": "Tulsi Securities",
            "account_number": "123456780003",
            "holders": "Akash",
            "scheme": "Demat and trading account",
            "opened": "2023-08-10",
            "inside": inside_text(
                (
                    Part("Banyan Steel", Decimal(330000), None),
                    Part("Lotus Pharma", Decimal(275000), None),
                    Part("Saffron Software", Decimal(220000), None),
                    Part("Monsoon Power", Decimal(165000), None),
                    Part("Cash with the broker", Decimal(110000), None),
                )
            ),
        },
        invested=None,
        balances=(
            "2023-09-30:206800 2023-12-31:217800 2024-03-31:346500 2024-06-30:378400 2024-09-30:551100 "
            "2024-12-31:530200 2025-03-31:584100 2025-06-30:647900 2025-09-30:775500 2025-12-31:801900 "
            "2026-03-31:853600 2026-06-30:928400 2026-09-30:1041700 2026-12-21:1100000"
        ),
        flows=(
            "2023-08-10:198000 2024-02-12:121000 2024-08-08:165000 2025-02-10:99000 2025-08-11:143000 "
            "2026-02-09:77000 2026-08-10:77000"
        ),
    ),
    "isa_m": Board(
        owner="mashu",
        ccy="GBP",
        country="GB",
        attrs={
            "name": "Stocks and Shares ISA",
            "held_with": "Elm Invest",
            "account_number": "123456780004",
            "holders": "Mashu",
            "scheme": "Stocks and Shares ISA",
        },
        invested="9000",
        balances=("2026-12-18:8640"),
        flows="",
    ),
    "gia": Board(
        owner="akash",
        ccy="GBP",
        country="GB",
        attrs={
            "name": "General investment account",
            "held_with": "Harbour Invest",
            "account_number": "123456780002",
            "holders": "Akash",
            "scheme": "General investment account",
            "opened": "2024-02-06",
            "inside": inside_text(
                (
                    Part("Clean Energy Fund", Decimal(4270), None),
                    Part("Small Companies Fund", Decimal(2490), None),
                    Part("Cash in the account", Decimal(360), None),
                )
            ),
        },
        invested=None,
        balances=(
            "2024-04-05:2050 2024-07-05:3480 2024-10-05:3390 2025-01-05:5420 2025-04-05:4830 "
            "2025-07-05:6310 2025-10-05:6440 2026-01-05:6180 2026-04-05:6950 2026-07-05:7240 "
            "2026-10-05:6980 2026-12-21:7120"
        ),
        flows=("2024-02-06:2000 2024-06-12:1500 2024-11-14:2000 2025-06-03:1500 2026-02-10:1000"),
    ),
    "folio": Board(
        owner="mashu",
        ccy="INR",
        country="IN",
        attrs={
            "name": "Fund folio",
            "held_with": "Neem Mutual Fund",
            "account_number": "123456780005",
            "holders": "Mashu",
        },
        invested=None,
        balances=(
            "2024-03-31:33660 2024-06-30:69300 2024-09-30:107800 2024-12-31:139700 2025-03-31:169400 "
            "2025-06-30:217800 2025-09-30:255200 2025-12-31:299200 2026-03-31:330000 2026-06-30:382800 "
            "2026-09-30:431200 2026-12-21:475200"
        ),
        flows=(
            "2024-01-10:11000 2024-02-12:11000 2024-03-11:11000 2024-04-10:11000 2024-05-10:11000 "
            "2024-06-10:11000 2024-07-10:11000 2024-08-12:11000 2024-09-10:11000 2024-10-10:11000 "
            "2024-11-11:11000 2024-12-10:11000 2025-01-10:11000 2025-02-10:11000 2025-03-10:11000 "
            "2025-04-10:11000 2025-05-12:11000 2025-06-10:11000 2025-07-10:11000 2025-08-11:11000 "
            "2025-09-10:11000 2025-10-10:11000 2025-11-10:11000 2025-12-10:11000 2026-01-12:11000 "
            "2026-02-10:11000 2026-03-10:11000 2026-04-10:11000 2026-05-11:11000 2026-06-10:11000 "
            "2026-07-10:11000 2026-08-10:11000 2026-09-10:11000 2026-10-12:11000 2026-11-10:11000 "
            "2026-12-10:11000"
        ),
    ),
    "demat_m": Board(
        owner="mani",
        ccy="INR",
        country="IN",
        attrs={
            "name": "Demat account",
            "held_with": "Tulsi Securities",
            "account_number": "123456780006",
            "holders": "Mani",
            "scheme": "Demat account",
        },
        invested=None,
        balances=("2026-09-30:220000"),
        flows="",
    ),
}


def dated(text: str) -> list[tuple[date, Decimal]]:
    return [(date.fromisoformat(day), Decimal(n)) for day, n in (item.split(":") for item in text.split())]


def money(n: Decimal | str, ccy: Currency = "GBP") -> Money:
    return Money(amount=Decimal(n), currency=ccy)


def paid(day: date | str, n: Decimal | str, ccy: Currency = "GBP", note: str | None = None) -> EventDraft:
    """A payment in, or one withdrawn when `n` is below nothing; a withdrawal whose note opens with "Fee" is a fee."""
    amount = Decimal(n)
    payload: dict[str, DraftValue] = {"amount": money(abs(amount), ccy)}
    if note is not None:
        payload["note"] = note
    return EventDraft(
        type=EventType.CONTRIBUTION if amount > 0 else EventType.WITHDRAWAL,
        effective_date=date.fromisoformat(day) if isinstance(day, str) else day,
        payload=payload,
    )


def balance(day: date | str, n: Decimal | str, ccy: Currency = "GBP") -> EventDraft:
    return EventDraft(
        type=EventType.BALANCE_CHECKPOINT,
        effective_date=date.fromisoformat(day) if isinstance(day, str) else day,
        payload={"value": money(n, ccy)},
    )


def amended(target: int, day: str, n: str, ccy: Currency = "GBP") -> EventDraft:
    return EventDraft(
        type=EventType.AMENDMENT,
        effective_date=date.fromisoformat(day),
        payload={"target": target, "amount": money(n, ccy)},
        source=EventSource.INLINE_EDIT,
    )


def drafts(b: Board) -> tuple[RecordDraft, list[EventDraft]]:
    """The account's opening, on its newest balance's day, and everything recorded after it."""
    held = dated(b.balances)
    opened, value = held[-1]
    attrs = dict(b.attrs)
    if b.invested is not None:
        attrs["invested"] = money(b.invested, b.ccy)
    draft = RecordDraft(
        kind=b.kind,
        for_member=b.owner,
        owners=b.owners,
        country=b.country,
        ccy=b.ccy,
        attrs=attrs,
        opening=OpeningDraft(effective_date=opened, value=money(value, b.ccy)),
    )
    return draft, [*(balance(d, n, b.ccy) for d, n in held[:-1]), *(paid(d, n, b.ccy) for d, n in dated(b.flows))]


@dataclass
class Accounts:
    """A household holding `boards`, written through the write service."""

    boards: Mapping[str, Board] = field(default_factory=lambda: BOARD)
    order: random.Random | None = None
    store: FakeStore = field(default_factory=FakeStore)
    clock: TickingClock = field(default_factory=lambda: TickingClock(NOW))
    ids: PlannedIds = field(default_factory=PlannedIds)
    writes: RecordWriteService = field(init=False)

    def __post_init__(self) -> None:
        household = self.store.of(PORTFOLIO)
        household.settings, household.rates[RATES.day] = SETTINGS, RATES
        for member in MEMBERS:
            self.store.add_member(PORTFOLIO, member)
        for spec in load_catalogue():
            household.kinds[spec.kind, spec.version] = spec
        self.writes = RecordWriteService(
            kinds=FakeKinds(self.store),
            records=FakeRecords(self.store),
            members=FakeMembers(self.store),
            uow=FakeUnitOfWork(self.store),
            clock=self.clock,
            ids=self.ids,
        )
        asyncio.run(self._write())

    async def _write(self) -> None:
        for record_id, b in self.boards.items():
            draft, later = drafts(b)
            if self.order is not None:
                self.order.shuffle(later)
            self.ids.expect(record_id)
            await self.writes.register(AKASH, draft, f"open:{record_id}")
            for event in later:
                await self._add(record_id, event)

    async def _add(self, record_id: str, event: EventDraft) -> None:
        version = self.store.of(PORTFOLIO).records[record_id].version
        await self.writes.append_event(AKASH, record_id, event, version, f"{record_id}:{version + 1}")

    def add(self, record_id: str, *events: EventDraft) -> Accounts:
        async def write() -> None:
            for event in events:
                await self._add(record_id, event)

        asyncio.run(write())
        return self

    def seq_of(self, record_id: str, matches: Callable[[EventType, date], bool]) -> int:
        """The seq of the first event of a type on a day."""
        events = self.store.of(PORTFOLIO).events[record_id]
        return next(e.seq for e in events if matches(e.type, e.effective_date))

    def read(self, member_id: str = "akash") -> tuple[Reader, AssetFigures]:
        """What the service reads, for `member_id`."""
        reader = AssetsReader(
            records=FakeRecords(self.store),
            kinds=FakeKinds(self.store),
            members=FakeMembers(self.store),
            household=FakeSettings(self.store),
            rates=FakeRates(self.store),
            clock=self.clock,
        )
        return asyncio.run(reader.read(Principal(portfolio_id=PORTFOLIO, member_id=member_id)))


def only(*ids: str) -> dict[str, Board]:
    return {i: BOARD[i] for i in ids}


def account(  # noqa: PLR0913 - an account's own parts, each with a plain default
    balances: str,
    flows: str = "",
    *,
    ccy: Currency = "GBP",
    country: str = "GB",
    owner: str = "akash",
    invested: str | None = None,
    attrs: Mapping[str, DraftValue] | None = None,
    owners: Sequence[Owner] | None = None,
) -> Board:
    """An account of a test's own."""
    return Board(
        owner=owner,
        ccy=ccy,
        country=country,
        attrs={"name": "Account", **(attrs or {})},
        balances=balances,
        flows=flows,
        invested=invested,
        owners=None if owners is None else tuple(owners),
    )
