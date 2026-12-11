"""Home's services (MA-388, home-slice-design §4 to §7): one read of the household's figures, in its own partition, the
asker a member of it; records joined to their views and kinds, open ones kept, in S3's order; the day on Europe/London;
a viewer's documents masked from the role the household gives them, never from the caller."""

from collections.abc import Sequence
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

import pytest

from mypaisa_agent.core.errors import NoRatesError, NotAMemberError, RecordUnreadableError
from mypaisa_agent.domain.home import HouseholdFigures, Reader
from mypaisa_agent.domain.members import Member, Principal, Role
from mypaisa_agent.domain.money import Currency, Money
from mypaisa_agent.domain.overview import Overview, OwnOwe
from mypaisa_agent.domain.rates import DayRates
from mypaisa_agent.domain.records import Owner, Record, RecordState, RecordStatus
from mypaisa_agent.services import home
from mypaisa_agent.services.home import HomeReader, OverviewService, OwnOweService, RatesService, ordered_members
from tests.fakes import FakeKinds, FakeMembers, FakeRates, FakeRecords, FakeStore, FixedClock
from tests.home_docs import full_overview, full_own_owe
from tests.household import SAVINGS

pytestmark = pytest.mark.anyio

PID = "household"
T0 = datetime(2026, 12, 2, 9, 0, tzinfo=UTC)
RATES = DayRates(
    day=date(2026, 12, 1),
    per_pound={"GBP": Decimal(1), "INR": Decimal("110.18"), "USD": Decimal("1.2485"), "EUR": Decimal("1.17")},
    source="ECB reference rates",
    prices_close=date(2026, 12, 1),
)
AKASH = Member(member_id="akash", role=Role.OWNER, joined_at=T0)
MASHU = Member(member_id="mashu", role=Role.MEMBER, joined_at=T0 + timedelta(milliseconds=1))
GUEST = Member(member_id="guest", role=Role.VIEWER, joined_at=T0 + timedelta(milliseconds=2))


def record(record_id: str, created: datetime, owner: str = "akash") -> Record:
    return Record(
        record_id=record_id,
        kind=SAVINGS.kind,
        kind_version=SAVINGS.version,
        owners=(Owner(member=owner, share_pct=Decimal(100)),),
        country="GB",
        ccy="GBP",
        liquidity=SAVINGS.grouping.liquidity,
        version=1,
        created_at=created,
        created_by="akash",
    )


def state(record_id: str, status: RecordStatus = RecordStatus.OPEN) -> RecordState:
    return RecordState(
        record_id=record_id,
        value=Money(amount=Decimal(1000), currency="GBP"),
        as_of=date(2026, 12, 1),
        status=status,
        seq=1,
        opened_on=date(2026, 1, 1),
    )


def household(*members: Member, rates: DayRates | None = RATES) -> FakeStore:
    store = FakeStore()
    for m in members or (AKASH, MASHU, GUEST):
        store.add_member(PID, m)
    if rates is not None:
        store.of(PID).rates[rates.day] = rates
    store.of(PID).kinds[(SAVINGS.kind, SAVINGS.version)] = SAVINGS
    return store


def put(store: FakeStore, rec: Record, view: RecordState | None) -> None:
    store.of(PID).records[rec.record_id] = rec
    if view is not None:
        store.of(PID).states[rec.record_id] = view


def reader_over(store: FakeStore, now: datetime = T0) -> HomeReader:
    return HomeReader(
        records=FakeRecords(store),
        kinds=FakeKinds(store),
        members=FakeMembers(store),
        rates=FakeRates(store),
        clock=FixedClock(now),
    )


def asking(member_id: str) -> Principal:
    return Principal(portfolio_id=PID, member_id=member_id)


@pytest.fixture
def tabs_of(monkeypatch: pytest.MonkeyPatch) -> None:
    """The tabs rule is the domain's (`access.tabs`, its own tests); here every non-viewer is a tab."""

    def tabs(reader: Member, members: Sequence[Member]) -> tuple[str, ...]:
        del reader
        return tuple(m.member_id for m in members if m.role is not Role.VIEWER)

    monkeypatch.setattr(home, "tabs", tabs)


# ---------- the read ----------


@pytest.mark.usefixtures("tabs_of")
async def test_the_read_keeps_open_records_with_their_views_and_specs_in_created_order() -> None:
    store = household()
    put(store, record("b_second", T0 + timedelta(seconds=1)), state("b_second"))
    put(store, record("a_third", T0 + timedelta(seconds=2)), state("a_third"))
    put(store, record("z_first", T0), state("z_first"))
    put(store, record("c_tie", T0 + timedelta(seconds=1)), state("c_tie"))  # same instant: by id
    put(store, record("matured", T0), state("matured", RecordStatus.MATURED))
    reader, figures = await reader_over(store).read(asking("akash"))
    assert [h.record.record_id for h in figures.holdings] == ["z_first", "b_second", "c_tie", "a_third"]
    assert all(h.spec == SAVINGS and h.state.record_id == h.record.record_id for h in figures.holdings)
    assert figures.rates == RATES
    assert reader.member == AKASH
    assert reader.tabs == ("akash", "mashu")


@pytest.mark.usefixtures("tabs_of")
async def test_members_are_in_the_order_they_joined_then_by_id() -> None:
    late = Member(member_id="aaa", role=Role.MEMBER, joined_at=T0 + timedelta(days=1))
    older = Member(member_id="zzz", role=Role.MEMBER)  # written before MA-388: no joined_at, so first
    _, figures = await reader_over(household(late, MASHU, AKASH, older)).read(asking("akash"))
    assert [m.member_id for m in figures.members] == ["zzz", "akash", "mashu", "aaa"]


def test_two_members_who_joined_at_one_instant_are_by_id() -> None:
    twin = Member(member_id="aardvark", role=Role.MEMBER, joined_at=AKASH.joined_at)
    assert [m.member_id for m in ordered_members([AKASH, twin])] == ["aardvark", "akash"]


@pytest.mark.usefixtures("tabs_of")
@pytest.mark.parametrize(
    ("now", "today"),
    [
        (datetime(2026, 12, 2, 0, 30, tzinfo=UTC), date(2026, 12, 2)),  # GMT: London is UTC
        (datetime(2026, 6, 30, 23, 30, tzinfo=UTC), date(2026, 7, 1)),  # BST: already tomorrow in London
        (datetime(2026, 12, 2, 23, 59, tzinfo=UTC), date(2026, 12, 2)),
    ],
)
async def test_the_households_day_is_the_clocks_on_europe_london(now: datetime, today: date) -> None:
    _, figures = await reader_over(household(), now).read(asking("akash"))
    assert figures.today == today


async def test_someone_not_in_the_household_is_refused_403() -> None:
    with pytest.raises(NotAMemberError) as refused:
        await reader_over(household()).read(asking("stranger"))
    assert refused.value.code == "not_a_member"
    assert refused.value.detail == "You are not a member of this household."


async def test_another_households_member_is_a_stranger_here() -> None:
    store = household()
    store.add_member("elsewhere", Member(member_id="other", role=Role.OWNER))
    with pytest.raises(NotAMemberError):
        await reader_over(store).read(asking("other"))


async def test_no_rates_is_a_503_naming_it() -> None:
    with pytest.raises(NoRatesError) as refused:
        await reader_over(household(AKASH, rates=None)).read(asking("akash"))
    assert refused.value.code == "no_rates"


async def test_the_newest_days_rates_are_read() -> None:
    store = household(AKASH)
    newer = RATES.model_copy(update={"day": date(2026, 12, 2)})
    store.of(PID).rates[newer.day] = newer
    service = RatesService(members=FakeMembers(store), rates=FakeRates(store))
    assert await service.rates(asking("akash")) == newer


@pytest.mark.parametrize("what", ["no view", "no spec", "a view with no record"])
async def test_a_record_that_cannot_be_read_is_a_503_never_left_out(what: str) -> None:
    store = household(AKASH)
    match what:
        case "no view":
            put(store, record("r1", T0), None)
        case "no spec":
            put(store, record("r1", T0).model_copy(update={"kind_version": 9}), state("r1"))
        case _:
            store.of(PID).states["ghost"] = state("ghost")
    with pytest.raises(RecordUnreadableError) as refused:
        await reader_over(store).read(asking("akash"))
    assert refused.value.code == "record_unreadable"


# ---------- the documents: composed by the wealth maths, masked for a viewer ----------


@pytest.fixture
def composed(monkeypatch: pytest.MonkeyPatch, tabs_of: None) -> list[tuple[str, str, Currency]]:
    """The composers stand in: they are the wealth maths' (their own tests and the parity gate); here they record what
    they were asked and answer the sample documents."""
    del tabs_of
    asked: list[tuple[str, str, Currency]] = []

    def overview(h: HouseholdFigures, reader: Reader, view: str, currency: Currency) -> Overview:
        del h
        asked.append((reader.member.member_id, view, currency))
        return full_overview()

    def own_owe(h: HouseholdFigures, reader: Reader, view: str, currency: Currency) -> OwnOwe:
        del h
        asked.append((reader.member.member_id, view, currency))
        return full_own_owe()

    monkeypatch.setattr(home, "compose_overview", overview)
    monkeypatch.setattr(home, "compose_own_owe", own_owe)
    return asked


@pytest.mark.parametrize("member", ["akash", "mashu"])
async def test_ma388_ac4_a_member_gets_the_document_as_composed(
    composed: list[tuple[str, str, Currency]], member: str
) -> None:
    store = household()
    reader = reader_over(store)
    assert await OverviewService(reader).overview(asking(member), "mashu", "INR") == full_overview()
    assert await OwnOweService(reader).own_owe(asking(member), "household", "EUR") == full_own_owe()
    assert composed == [(member, "mashu", "INR"), (member, "household", "EUR")]


async def test_ma388_ac4_a_viewer_gets_the_documents_masked(composed: list[tuple[str, str, Currency]]) -> None:
    reader = reader_over(household())
    overview = await OverviewService(reader).overview(asking("guest"), "household", "GBP")
    own_owe = await OwnOweService(reader).own_owe(asking("guest"), "household", "GBP")
    assert composed == [("guest", "household", "GBP"), ("guest", "household", "GBP")]
    assert overview.masked
    assert overview.hero.net is not None
    assert overview.hero.net.amount == 0
    assert own_owe.masked
    assert own_owe.own.amount == 0


async def test_rates_are_a_members_and_a_viewers_alike_and_no_strangers() -> None:
    store = household()
    service = RatesService(members=FakeMembers(store), rates=FakeRates(store))
    assert await service.rates(asking("guest")) == RATES
    with pytest.raises(NotAMemberError):
        await service.rates(asking("stranger"))
    with pytest.raises(NoRatesError):
        await RatesService(members=FakeMembers(store), rates=FakeRates(FakeStore())).rates(asking("akash"))
