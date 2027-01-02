"""Assets' services and their wire (MA-217 §7, §8): one read of what Assets is composed from, in the household's
partition, the asker a member of it; open records for the page, matured, closed and sold ones for the sheet only, a
deleted one in neither; each record's events in `seq` order; the household's settings or a 503; any member reads any
open record's sheet, as on Home (Q2), and a viewer both documents masked, over what is shared with them alone (MA-396).
Then the documents on the wire: the web's names in camelCase, amounts as text (whole, or a price to its 2 places),
ratios and a chart's places as numbers, an optional field omitted and never null, `missing`, `masked` and `strong` only
when true; and the two routes as published. Every person and figure here is made up."""

import json
from collections.abc import Sequence
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from typing import Any, cast

import pytest
from fastapi import FastAPI
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient

from mypaisa_agent.api.app import create_app
from mypaisa_agent.api.deps import get_current_member
from mypaisa_agent.api.problems import status_of
from mypaisa_agent.api.routers import assets as assets_router
from mypaisa_agent.api.schemas.assets import assets_page_out, record_sheet_out
from mypaisa_agent.api.schemas.bits import amount_text
from mypaisa_agent.core.config import Settings
from mypaisa_agent.core.errors import NoRatesError, NoSettingsError, NotAMemberError, RecordUnreadableError
from mypaisa_agent.domain import asset_sheet as s
from mypaisa_agent.domain import assets as d
from mypaisa_agent.domain.assets import AssetFigures, AssetFilters
from mypaisa_agent.domain.documents import DocumentLink
from mypaisa_agent.domain.home import Reader
from mypaisa_agent.domain.household import HouseholdSettings
from mypaisa_agent.domain.kinds import EventType, Side
from mypaisa_agent.domain.members import Member, Principal, Role
from mypaisa_agent.domain.money import Currency, Money
from mypaisa_agent.domain.overview import Fig, RecordEdit
from mypaisa_agent.domain.rates import DayRates
from mypaisa_agent.domain.records import Event, EventSource, Owner, Record, RecordState, RecordStatus
from mypaisa_agent.services import assets
from mypaisa_agent.services.assets import AssetsReader, AssetsService
from mypaisa_agent.services.masking import mask_asset, mask_assets
from tests.conftest import fake_container
from tests.fakes import FakeKinds, FakeMembers, FakeRates, FakeRecords, FakeSettings, FakeStore, FixedClock
from tests.household import SAVINGS
from tests.isles_docs import asset_isles

pytestmark = pytest.mark.anyio

PID = "household"
T0 = datetime(2026, 12, 2, 9, 0, tzinfo=UTC)
RATES = DayRates(
    day=date(2026, 12, 1),
    per_pound={"GBP": Decimal(1), "INR": Decimal("110.18"), "USD": Decimal("1.2485"), "EUR": Decimal("1.17")},
    source="ECB reference rates",
    prices_close=date(2026, 12, 1),
)
SETTINGS = HouseholdSettings(default_growth_pct=Decimal(6), property_cagr_pct=Decimal(5))
AKASH = Member(member_id="akash", role=Role.OWNER, joined_at=T0)
MASHU = Member(member_id="mashu", role=Role.MEMBER, joined_at=T0 + timedelta(milliseconds=1))
GUEST = Member(member_id="guest", role=Role.VIEWER, joined_at=T0 + timedelta(milliseconds=2))


def record(record_id: str, created: datetime = T0, owner: str = "akash") -> Record:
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


def event(record_id: str, seq: int, kind: EventType = EventType.VALUATION) -> Event:
    return Event(
        record_id=record_id,
        seq=seq,
        type=kind,
        effective_date=date(2026, 1, seq),
        payload={"value": Money(amount=Decimal(1000 + seq), currency="GBP")},
        source=EventSource.MIGRATION,
        actor="akash",
        recorded_at=T0,
    )


def household(
    *members: Member, rates: DayRates | None = RATES, settings: HouseholdSettings | None = SETTINGS
) -> FakeStore:
    store = FakeStore()
    for m in members or (AKASH, MASHU, GUEST):
        store.add_member(PID, m)
    if rates is not None:
        store.of(PID).rates[rates.day] = rates
    store.of(PID).settings = settings
    store.of(PID).kinds[(SAVINGS.kind, SAVINGS.version)] = SAVINGS
    return store


def put(store: FakeStore, rec: Record, view: RecordState | None, *events: Event) -> None:
    store.of(PID).records[rec.record_id] = rec
    if view is not None:
        store.of(PID).states[rec.record_id] = view
    if events:
        store.of(PID).events[rec.record_id] = list(events)


def reader_over(store: FakeStore, now: datetime = T0) -> AssetsReader:
    return AssetsReader(
        records=FakeRecords(store),
        kinds=FakeKinds(store),
        members=FakeMembers(store),
        household=FakeSettings(store),
        rates=FakeRates(store),
        clock=FixedClock(now),
    )


def asking(member_id: str) -> Principal:
    return Principal(portfolio_id=PID, member_id=member_id)


# ---------- the read ----------


async def test_ma217_ac1_open_records_are_the_pages_and_ended_ones_the_sheets_only() -> None:
    store = household()
    put(store, record("open_b", T0 + timedelta(seconds=1)), state("open_b"))
    put(store, record("open_a", T0), state("open_a"))
    put(store, record("matured", T0), state("matured", RecordStatus.MATURED))
    put(store, record("closed", T0 + timedelta(seconds=2)), state("closed", RecordStatus.CLOSED))
    put(store, record("sold", T0 + timedelta(seconds=1)), state("sold", RecordStatus.SOLD))
    put(store, record("deleted", T0), state("deleted", RecordStatus.DELETED))
    reader, a = await reader_over(store).read(asking("akash"))
    assert [h.record.record_id for h in a.figures.holdings] == ["open_a", "open_b"]
    assert [h.record.record_id for h in a.others] == ["matured", "sold", "closed"]
    assert a.settings == SETTINGS
    assert a.figures.rates == RATES
    assert a.figures.today == date(2026, 12, 2)
    assert reader.member == AKASH


async def test_ma217_ac3_each_records_events_are_its_history_in_seq_order_and_a_deleted_ones_are_not() -> None:
    store = household()
    put(store, record("fund"), state("fund"), event("fund", 3), event("fund", 1), event("fund", 2))
    put(store, record("quiet"), state("quiet"))
    put(store, record("gone"), state("gone", RecordStatus.DELETED), event("gone", 1))
    put(store, record("matured"), state("matured", RecordStatus.MATURED), event("matured", 1))
    _, a = await reader_over(store).read(asking("akash"))
    assert {k: [e.seq for e in v] for k, v in a.history.items()} == {"fund": [1, 2, 3], "quiet": [], "matured": [1]}
    assert all(e.record_id == "fund" for e in a.history["fund"])


async def test_ma217_ac1_an_event_whose_record_is_not_on_file_is_a_503_never_left_out() -> None:
    store = household(AKASH)
    put(store, record("fund"), state("fund"))
    store.of(PID).events["ghost"] = [event("ghost", 1)]
    with pytest.raises(RecordUnreadableError) as refused:
        await reader_over(store).read(asking("akash"))
    assert refused.value.code == "record_unreadable"


async def test_ma217_ac2_an_ended_record_that_cannot_be_read_is_a_503_too() -> None:
    store = household(AKASH)
    put(store, record("old").model_copy(update={"kind_version": 9}), state("old", RecordStatus.MATURED))
    with pytest.raises(RecordUnreadableError):
        await reader_over(store).read(asking("akash"))


async def test_ma217_ac1_someone_not_in_the_household_is_refused_403() -> None:
    with pytest.raises(NotAMemberError) as refused:
        await reader_over(household()).read(asking("stranger"))
    assert refused.value.code == "not_a_member"


SHARING = MASHU.model_copy(update={"share_detail": True})
LOAN = SAVINGS.model_copy(update={"kind": "home_loan", "side": Side.DEBT})


def shared_household() -> FakeStore:
    """A record of each of two members, one of whom shares; one of both; a closed one of each; and a loan of the one
    who does not."""
    store = household(AKASH, SHARING, GUEST)
    store.of(PID).kinds[LOAN.kind, LOAN.version] = LOAN
    both = tuple(Owner(member=m, share_pct=Decimal(50)) for m in ("akash", "mashu"))
    put(store, record("his"), state("his"), event("his", 1))
    put(store, record("hers", owner="mashu"), state("hers"), event("hers", 1))
    put(store, record("theirs").model_copy(update={"owners": both}), state("theirs"))
    put(store, record("his_old"), state("his_old", RecordStatus.CLOSED), event("his_old", 1))
    put(store, record("hers_old", owner="mashu"), state("hers_old", RecordStatus.CLOSED))
    put(store, record("loan").model_copy(update={"kind": LOAN.kind}), state("loan"))
    return store


async def test_ma396_a_viewer_reads_what_a_member_shares_and_every_debt() -> None:
    reader, a = await reader_over(shared_household()).read(asking("guest"))
    assert reader == Reader(member=GUEST, tabs=("mashu",))
    assert {h.record.record_id for h in a.figures.holdings} == {"hers", "theirs", "loan"}
    assert [h.record.record_id for h in a.others] == ["hers_old"]
    assert set(a.history) == {"hers", "theirs", "loan", "hers_old"}
    for member in ("akash", "mashu"):
        _, whole = await reader_over(shared_household()).read(asking(member))
        assert len(whole.figures.holdings) == 4, member
        assert len(whole.others) == 2, member


async def test_ma396_what_someone_typed_about_a_figure_is_not_read_for_a_viewer() -> None:
    """No rule can promise that typed words hold no amount, in digits or not."""
    typed = dict.fromkeys(("estimate_basis", "undated_note", "value_note"), "about four lakh, the broker said")
    store = shared_household()
    for record_id in ("hers", "loan"):
        put(
            store,
            store.of(PID).records[record_id],
            state(record_id).model_copy(update={"attrs": typed | {"name": "N"}}),
        )
    _, a = await reader_over(store).read(asking("guest"))
    attrs = {h.record.record_id: dict(h.state.attrs) for h in a.figures.holdings}
    assert attrs["hers"] == {"name": "N"}
    assert attrs["loan"] == typed | {"name": "N"}  # Debts shows a viewer everything it holds
    _, whole = await reader_over(store).read(asking("mashu"))
    assert {**typed, "name": "N"} in [dict(h.state.attrs) for h in whole.figures.holdings]


async def test_ma217_ac1_no_rates_is_a_503_naming_it() -> None:
    with pytest.raises(NoRatesError) as refused:
        await reader_over(household(AKASH, rates=None)).read(asking("akash"))
    assert refused.value.code == "no_rates"


async def test_ma217_ac1_no_settings_is_a_503_naming_it() -> None:
    """S12: the default rate and the property CAGR are the household's, never code's."""
    with pytest.raises(NoSettingsError) as refused:
        await reader_over(household(AKASH, settings=None)).read(asking("akash"))
    assert refused.value.code == "no_settings"
    assert status_of(refused.value) == 503


@pytest.mark.parametrize(
    ("now", "today"),
    [
        (datetime(2026, 12, 2, 0, 30, tzinfo=UTC), date(2026, 12, 2)),
        (datetime(2026, 6, 30, 23, 30, tzinfo=UTC), date(2026, 7, 1)),  # BST: already tomorrow in London
    ],
)
async def test_ma217_ac1_the_households_day_is_the_clocks_on_europe_london(now: datetime, today: date) -> None:
    _, a = await reader_over(household(AKASH), now).read(asking("akash"))
    assert a.figures.today == today


# ---------- the documents: composed by the wealth maths ----------

type Asked = list[tuple[str, object, Currency, object]]


@pytest.fixture
def composed(monkeypatch: pytest.MonkeyPatch) -> Asked:
    """The composers stand in: they are the wealth maths' (their own tests and the parity gate); here they record what
    they were asked and answer the sample documents."""
    asked: Asked = []

    def page(a: AssetFigures, reader: Reader, view: str, currency: Currency, filters: AssetFilters) -> d.AssetsPage:
        del a
        asked.append((reader.member.member_id, view, currency, filters))
        return full_page()

    def sheet(
        a: AssetFigures, reader: Reader, record_id: str, currency: Currency, files: Sequence[DocumentLink] = ()
    ) -> s.AssetSheet:
        assert not files  # these households keep no file; the files' own tests are test_document_service.py's
        asked.append((reader.member.member_id, record_id, currency, [h.record.record_id for h in a.figures.holdings]))
        return full_sheet()

    monkeypatch.setattr(assets, "compose_assets_page", page)
    monkeypatch.setattr(assets, "compose_asset_page", sheet)
    return asked


async def test_ma217_ac1_the_page_is_composed_for_the_view_currency_and_filters(composed: Asked) -> None:
    store = household()
    filters = AssetFilters(kind="investments", country="IN", matures="five")
    doc = await AssetsService(reader_over(store)).assets(asking("mashu"), "akash", "INR", filters)
    assert doc == full_page()
    assert composed == [("mashu", "akash", "INR", filters)]


async def test_ma217_q2_a_member_opens_another_members_record(composed: Asked) -> None:
    """Q2 (Arun, 11 Dec 2026): as on Home, any member opens any open record's sheet; the service filters nothing."""
    store = household()
    put(store, record("akash_fund", owner="akash"), state("akash_fund"))
    doc = await AssetsService(reader_over(store)).asset(asking("mashu"), "akash_fund", "GBP")
    assert doc == full_sheet()
    assert composed == [("mashu", "akash_fund", "GBP", ["akash_fund"])]


async def test_ma396_a_viewer_gets_both_documents_masked(composed: Asked) -> None:
    service = AssetsService(reader_over(shared_household()))
    page = await service.assets(asking("guest"), "household", "GBP", AssetFilters())
    sheet = await service.asset(asking("guest"), "hers", "GBP")
    assert (page, sheet) == (mask_assets(full_page()), mask_asset(full_sheet()))
    assert (page.masked, sheet.masked) == (True, True)
    assert composed == [
        ("guest", "household", "GBP", AssetFilters()),
        ("guest", "hers", "GBP", ["hers", "loan", "theirs"]),
    ]


# ---------- sample documents: every optional part set, and the fewest ----------


def gbp(amount: str, pre: str | None = None) -> Fig:
    return Fig(amount=Decimal(amount), currency="GBP", pre=pre)


MINUS = "\u2212"  # the working's sign for money in
EDIT = RecordEdit(record_id="fund", field="value", kind="amount", label="Value", current="4175", note="Saved.")
REST = d.GroupRest(label="The other 21 funds", total=gbp("49909"))
MARK = d.XirrMark(method="default", text="XIRR 6% · Default", tone="pause")


def full_page() -> d.AssetsPage:
    row = d.ListRow(
        id="fund",
        href="/assets/fund",
        lead="PP",
        name="Parag Parikh",
        note="Akash · paid in £4,175",
        chip=d.RecChip(tone="liquid", icon="droplet", text="Liquid", hidden="Liquid"),
        xirr=MARK,
        fig=gbp("4175"),
        alt=Fig(amount=Decimal(460002), currency="INR"),
        when="2027-03-01",
        period="2027-q1",
        rest_if=REST,
        what="mutual_fund",
        where="IN",
        form="silver",  # no fund has one: here so that every field is filled once
    )
    group = d.ListGroup(
        id="investments",
        label="Investments",
        tone="c3",
        total=gbp("49909"),
        rows=(
            row,
            d.ListRow(id="b", href="/assets/b", lead="B", name="B", note="n", fig=gbp("1"), what="share", where="GB"),
        ),
        name="Investments",
        noun=d.KindNoun(one="investment", many="investments"),
        count=30,
        share=Decimal("0.25"),
        share_text="25%",
        line="1 from pay-ins · 29 at the default",
        rest=REST,
        all=d.ShowAll(label="Show all 30 investments", href="/assets/kind/investments"),
    )
    summary = d.AssetsSummary(
        hero=d.SummaryHero(
            over="What we own · Household",
            aside="87 records",
            under="India",
            total=gbp("859224"),
            alt=Fig(amount=Decimal(94669300), currency="INR"),
            line="Up this year",
            parts=(d.Stat(id="liquid", label="Liquid", fig=gbp("1200"), up=True, note="ready", edit=EDIT),),
        ),
        by_kind=(d.KindBar(id="cash", label="Cash", tone="c5", fig=gbp("10"), share=Decimal("0.5"), share_text="50%"),),
        methods=d.XirrMethods(
            title="How each XIRR is worked out",
            aside="36 records take one",
            rows=(d.MethodRow(method="xirr", label="From pay-ins", count="1", note="over 47 dated flows"),),
            foot="51 records take no XIRR.",
        ),
        maturing=d.Maturing(
            rows=(
                d.DatedRow(
                    id="fd",
                    icon="calendar",
                    title="SBI FD",
                    note="Mon 4 Jan",
                    fig=gbp("5000"),
                    sub=Fig(amount=Decimal(550900), currency="INR"),
                    sub_text="at maturity",
                    text="open",
                    chip=d.DatedChip(tone="info", text="This month"),
                ),
            ),
            foot="2 mature this month",
        ),
        whose=d.Whose(
            title="Whose and where",
            members=(d.Split(label="Akash", fig=gbp("1"), note="60%"),),
            places=(d.Split(label="UK", fig=gbp("2"), note="40%"),),
            foot="Joint split by shares",
        ),
        foot="Filtered",
        look=(
            d.LookRow(id="l1", icon="clock", title="Flat", note="overdue", to=d.RecordTo(record="flat")),
            d.LookRow(id="l2", icon="clock", title="Deposits", note="3 soon", to=d.KindTo(kind="deposits")),
        ),
    )
    return d.AssetsPage(
        empty=False,
        head="87 assets in the UK and India",
        admin=True,
        admin_name="Akash",
        filters=AssetFilters(kind="investments", country="IN", matures="five"),
        menus=(
            d.FilterMenu(
                id="kind",
                label="Kind",
                heading="Kind",
                value="investments",
                value_label="Investments",
                options=(d.FilterOption(id="all", title="All", sub="87", count=87),),
                footer="Counts",
            ),
        ),
        matching="3 of 17 records",
        no_match=d.NoMatch(line="Nothing matches", text="India · within a year"),
        groups=(group,),
        summary=summary,
        currency="GBP",
        few=d.Few(title="Few", text="All shown"),
        periods=(
            d.KindPeriod(id="2027-q1", label="Jan to Mar 2027", short="Q1", count=2, total=gbp("9"), share=Decimal(1)),
        ),
        isles=asset_isles(),
    )


def bare_page() -> d.AssetsPage:
    hero = d.SummaryHero(over="What we own", aside="", total=gbp("0"), line="", parts=())
    return d.AssetsPage(
        empty=True,
        head="No assets yet",
        admin=False,
        admin_name="Akash",
        filters=AssetFilters(),
        menus=(),
        groups=(),
        summary=d.AssetsSummary(hero=hero, maturing=d.Maturing(rows=(), foot="")),
        currency="EUR",
    )


WORKING = d.XirrWorking(
    title="XIRR 10.7% a year, from pay-ins",
    intro="Every pound in and out, dated.",
    heads=("Date and flow", "Amount", "Years"),
    rows=(
        d.WorkingRow(label="Tue 10 Jan 2023 · SIP", fig=gbp("5000", MINUS), years="0.00"),
        d.WorkingRow(label="45 more SIPs", text="…", years="…"),
        d.WorkingRow(label="Wed 2 Dec 2026 · value at the close", fig=gbp("62000", "+"), years="3.89", strong=True),
    ),
    solve=("solve  Σ flow ÷ (1 + r)^years = 0", "newton 8% → 10.501% → 10.686% → 10.687%"),
    note="Years count 365.25 days.",
    offer=d.XirrOffer(label="Give MyPaisa the past pay-ins", note="Opens the chat", ask="Give the past pay-ins"),
    lock="Only an admin adds pay-ins or valuations; ask one in the chat.",
)


def full_sheet() -> s.AssetSheet:
    chart = s.LineChart(
        kind="line",
        value=((Decimal(0), Decimal("0.25")), (Decimal(1), Decimal("0.75"))),
        steps=True,
        dashed=((Decimal("0.5"), Decimal("0.5")),),
        ys=(s.ChartTick(label="£200k", at=Decimal("0.5"), amount=True),),
        xs=(s.ChartTick(label="2024", at=Decimal(0)),),
        scale_right=True,
        dots=(s.ChartDot(x=Decimal("0.2"), y=Decimal("0.4"), label="now", amount=gbp("1"), pre="≈", below=True),),
        legend=(s.LegendItem(key="line", text="Value"),),
        aria="Value over time",
    )
    sections: tuple[s.SheetSection, ...] = (
        s.ChartSection(kind="chart", chart=chart),
        s.SingleSection(kind="single", title="What it is", text="A fund"),
        s.StatsSection(
            kind="stats",
            title="Figures",
            aside="as of today",
            cols=3,
            stats=(d.Stat(id="nav", label="NAV", fig=gbp("87.30"), note="Fri 23 Oct close"),),
            note="Prices close daily",
            note_icon="info",
        ),
        s.CalloutSection(kind="callout", tone="ask", title="On Mon", text="MyPaisa will ask"),
        s.EventsSection(
            kind="events",
            title="Events",
            aside="3",
            rows=(d.DatedRow(id="e1", icon="repeat", title="SIP", note="went through", fig=gbp("5000")),),
            history=s.History(
                open="Show all 2 SIPs",
                title="Every SIP",
                sub=(d.Bit(text="2 SIPs"),),
                years=(
                    s.HistoryYear(
                        label="2026",
                        said=(d.Bit(fig=gbp("5000")),),
                        rows=(
                            s.HistoryRow(
                                id="event.2",
                                day="Thu 10 Sep",
                                on="Thu 10 Sep 2026",
                                what="SIP",
                                fig=gbp("5000"),
                                source=d.RowSource(kind="file", file="doc", n=1, changed=True),
                                edits=s.LedgerEdits(amount=EDIT, day=EDIT),
                            ),
                        ),
                    ),
                ),
                worked=s.HistoryFrom(title="Worked out", text=(d.Bit(text="terms"),), source=d.RowSource(kind="file")),
                foot=(d.Bit(text="1 typed in"),),
            ),
            foot="Oldest first",
        ),
        s.FilesSection(kind="files", aside="0 files", rows=(s.FileRow(name="a.pdf", note="Nov"),), empty="None yet"),
    )
    return s.AssetSheet(
        id="fund",
        over="Mutual funds · Akash",
        title="Parag Parikh Flexi Cap",
        sub="Direct Growth",
        value=gbp("62000"),
        alt=Fig(amount=Decimal(6831160), currency="INR"),
        value_note="valued Fri 23 Oct",
        value_edit=EDIT,
        line="710.2 units at",
        secret="£87.30",  # noqa: S106 - the part of the line that gives the value away, not a password
        chips=(d.RecChip(tone="liquid", text="Liquid"),),
        xirr=d.XirrChip(method="xirr", text="XIRR 10.7% · From pay-ins", tone="neutral", working=WORKING),
        sections=sections,
        admin=True,
        lock="Only an admin corrects a figure",
        ask="Ask about Parag Parikh",
        update="Update Parag Parikh",
        what="mutual_fund",
        where="IN",
        form="silver",  # no fund has one: here so that every field is filled once
    )


def missing_sheet() -> s.AssetSheet:
    return s.AssetSheet(
        id="nope",
        missing=True,
        over="Assets",
        title="Not found",
        sub="",
        value=gbp("0"),
        chips=(),
        sections=(),
        admin=False,
        ask="",
        update="",
    )


# ---------- the wire ----------


def wire(model: Any) -> Any:
    """The body as FastAPI sends it for these routes: by alias, with every None left out."""
    return json.loads(model.model_dump_json(by_alias=True, exclude_none=True))


def nulls_anywhere(node: Any) -> int:
    if node is None:
        return 1
    if isinstance(node, dict):
        return sum(nulls_anywhere(v) for v in cast("dict[str, Any]", node).values())
    if isinstance(node, list):
        return sum(nulls_anywhere(v) for v in cast("list[Any]", node))
    return 0


def keys_anywhere(node: Any) -> set[str]:
    if isinstance(node, dict):
        found = cast("dict[str, Any]", node)
        return set(found) | {k for v in found.values() for k in keys_anywhere(v)}
    if isinstance(node, list):
        return {k for v in cast("list[Any]", node) for k in keys_anywhere(v)}
    return set()


@pytest.mark.parametrize(
    ("amount", "text"),
    [
        ("4175", "4175"),
        ("87.30", "87.30"),
        ("0.00", "0.00"),
        ("4175.0", "4175"),
        ("1E+3", "1000"),
        ("0", "0"),
        ("-12", "-12"),
    ],
)
def test_ma217_ac5_an_amount_is_whole_or_a_price_to_its_two_places(amount: str, text: str) -> None:
    assert amount_text(Decimal(amount)) == text


@pytest.mark.parametrize("amount", ["87.3", "87.305", "0.5"])
def test_ma217_ac5_an_amount_neither_whole_nor_to_two_places_is_refused_never_rounded(amount: str) -> None:
    with pytest.raises(ValueError, match="whole or to 2 places"):
        amount_text(Decimal(amount))


def test_ma217_ac1_the_page_is_camel_case_with_amounts_as_text_and_ratios_as_numbers() -> None:
    body = wire(assets_page_out(full_page()))
    assert nulls_anywhere(body) == 0
    assert body["adminName"] == "Akash"
    assert body["noMatch"] == {"line": "Nothing matches", "text": "India · within a year"}
    assert body["filters"] == {"kind": "investments", "country": "IN", "matures": "five"}
    group = body["groups"][0]
    assert group["shareText"] == "25%"
    assert group["share"] == 0.25
    assert group["rest"] == {"label": "The other 21 funds", "total": {"amount": "49909", "currency": "GBP"}}
    row = group["rows"][0]
    assert row["restIf"] == group["rest"]
    assert row["xirr"] == {"method": "default", "text": "XIRR 6% · Default", "tone": "pause"}
    assert row["alt"] == {"amount": "460002", "currency": "INR"}
    assert group["rows"][1] == {
        "id": "b",
        "href": "/assets/b",
        "lead": "B",
        "name": "B",
        "note": "n",
        "fig": {"amount": "1", "currency": "GBP"},
        "what": "share",
        "where": "GB",
    }
    assert (row["what"], row["where"], row["form"]) == ("mutual_fund", "IN", "silver")
    assert body["menus"][0]["valueLabel"] == "Investments"
    summary = body["summary"]
    assert summary["byKind"][0]["shareText"] == "50%"
    assert summary["hero"]["parts"][0]["edit"]["recordId"] == "fund"
    assert summary["maturing"]["rows"][0]["subText"] == "at maturity"
    assert summary["methods"]["rows"][0]["method"] == "xirr"
    assert [r["to"] for r in summary["look"]] == [{"record": "flat"}, {"kind": "deposits"}]
    assert body["periods"][0]["share"] == 1.0


def test_ma217_ac1_an_optional_field_of_the_page_is_left_out_never_null() -> None:
    body = wire(assets_page_out(bare_page()))
    assert nulls_anywhere(body) == 0
    assert set(body) == {"empty", "head", "admin", "adminName", "filters", "menus", "groups", "summary", "currency"}
    assert set(body["summary"]) == {"hero", "maturing"}
    assert body["filters"] == {"kind": "all", "country": "all", "matures": "any"}


def test_ma217_ac2_the_sheet_is_camel_case_with_its_xirr_working_and_sections() -> None:
    body = wire(record_sheet_out(full_sheet()))
    assert nulls_anywhere(body) == 0
    assert "missing" not in body
    assert body["kind"] == "asset"
    assert body["valueNote"] == "valued Fri 23 Oct"
    assert body["valueEdit"]["recordId"] == "fund"
    working = body["xirr"]["working"]
    assert body["xirr"]["method"] == "xirr"
    assert working["heads"] == ["Date and flow", "Amount", "Years"]
    assert [r.get("strong") for r in working["rows"]] == [None, None, True]  # present only when true
    assert working["rows"][0]["fig"] == {"amount": "5000", "currency": "GBP", "pre": MINUS}
    assert working["offer"]["ask"] == "Give the past pay-ins"
    assert [x["kind"] for x in body["sections"]] == ["chart", "single", "stats", "callout", "events", "files"]
    chart = body["sections"][0]["chart"]
    assert chart["value"] == [[0.0, 0.25], [1.0, 0.75]]
    assert chart["dashed"] == [[0.5, 0.5]]
    assert chart["scaleRight"] is True
    assert chart["dots"][0]["amount"] == {"amount": "1", "currency": "GBP"}
    assert chart["ys"][0] == {"label": "£200k", "at": 0.5, "amount": True}
    stats = body["sections"][2]
    assert stats["noteIcon"] == "info"
    assert stats["stats"][0]["fig"] == {"amount": "87.30", "currency": "GBP"}
    assert body["sections"][5]["rows"] == [{"name": "a.pdf", "note": "Nov"}]
    assert (body["what"], body["where"], body["form"]) == ("mutual_fund", "IN", "silver")


def test_ma217_ac2_the_missing_sheet_says_so_and_nothing_else_optional() -> None:
    body = wire(record_sheet_out(missing_sheet()))
    assert body["missing"] is True
    assert nulls_anywhere(body) == 0
    assert set(body) == {
        "id",
        "kind",
        "missing",
        "over",
        "title",
        "sub",
        "value",
        "chips",
        "sections",
        "admin",
        "ask",
        "update",
    }


def test_ma217_ac1_no_snake_case_key_reaches_the_wire() -> None:
    keys = keys_anywhere(wire(assets_page_out(full_page()))) | keys_anywhere(wire(record_sheet_out(full_sheet())))
    assert {k for k in keys if "_" in k} == set()


# ---------- the routes, as published ----------

WEB_TYPES = {
    "AssetsPage",
    "RecordSheet",
    "AssetFilters",
    "RecChip",
    "XirrMark",
    "XirrChip",
    "XirrWorking",
    "WorkingRow",
    "XirrOffer",
    "XirrMethods",
    "MethodRow",
    "GroupRest",
    "ListRow",
    "ListGroup",
    "KindNoun",
    "ShowAll",
    "FilterMenu",
    "FilterOption",
    "Stat",
    "SummaryHero",
    "KindBar",
    "DatedRow",
    "DatedChip",
    "Split",
    "Maturing",
    "Whose",
    "RecordTo",
    "KindTo",
    "LookRow",
    "AssetsSummary",
    "NoMatch",
    "Few",
    "KindPeriod",
    "ChartTick",
    "ChartDot",
    "LegendItem",
    "LineChart",
    "ChartSection",
    "SingleSection",
    "StatsSection",
    "CalloutSection",
    "EventsSection",
    "FileRow",
    "FilesSection",
}


@pytest.fixture
def published() -> dict[str, Any]:
    return create_app(Settings(environment="local", version="0"), fake_container()).openapi()


def test_ma217_ac1_the_schema_names_the_webs_types(published: dict[str, Any]) -> None:
    assert set(published["components"]["schemas"]) >= WEB_TYPES


def test_ma217_ac1_no_field_of_assets_documents_is_nullable(published: dict[str, Any]) -> None:
    schemas = published["components"]["schemas"]
    assert "null" not in json.dumps({name: schemas[name] for name in WEB_TYPES})


def test_ma217_ac1_an_optional_field_is_not_required_and_missing_and_strong_are_only_true(
    published: dict[str, Any],
) -> None:
    schemas = published["components"]["schemas"]
    sheet = schemas["RecordSheet"]
    assert "missing" not in sheet["required"]
    assert sheet["properties"]["missing"] == {"const": True, "title": "Missing", "type": "boolean"}
    for document in (sheet, schemas["AssetsPage"], schemas["Overview"]):
        assert "masked" not in document["required"]
        assert document["properties"]["masked"] == {"const": True, "title": "Masked", "type": "boolean"}
    assert "xirr" not in sheet["required"]
    assert {"id", "kind", "value", "sections", "admin"} <= set(sheet["required"])
    assert schemas["WorkingRow"]["properties"]["strong"] == {"const": True, "title": "Strong", "type": "boolean"}
    assert schemas["XirrWorking"]["properties"]["heads"]["maxItems"] == 3
    assert set(schemas["ListRow"]["required"]) == {"id", "href", "lead", "name", "note", "fig", "what", "where"}
    assert not {"what", "where", "form"} & set(sheet["required"]), "a missing sheet is of no thing"


def test_ma217_ac1_the_two_routes_are_published_with_their_refusals(published: dict[str, Any]) -> None:
    page = published["paths"]["/v1/assets"]["get"]
    sheet = published["paths"]["/v1/assets/{record_id}"]["get"]
    assert page["responses"]["200"]["content"]["application/json"]["schema"] == {
        "$ref": "#/components/schemas/AssetsPage"
    }
    assert sheet["responses"]["200"]["content"]["application/json"]["schema"] == {
        "$ref": "#/components/schemas/RecordSheet"
    }
    for route in (page, sheet):
        assert {"401", "403", "422", "503"} <= set(route["responses"])
        assert route["responses"]["403"]["description"] == "The member is not one of the household's (not_a_member)"
        assert "no_settings" in route["responses"]["503"]["description"]
    params = {p["name"]: p["schema"] for p in page["parameters"]}
    assert set(params) == {"view", "currency", "kind", "country", "matures"}
    assert params["kind"]["enum"] == ["all", "property", "pensions", "investments", "deposits", "cash"]


@pytest.fixture
def app_of() -> tuple[FastAPI, FakeStore]:
    store = household()
    put(store, record("akash_fund"), state("akash_fund"))
    return create_app(Settings(environment="local", version="0"), fake_container(store)), store


def as_member(app: FastAPI, member_id: str) -> TestClient:
    app.dependency_overrides[get_current_member] = lambda: Principal(portfolio_id=PID, member_id=member_id)
    return TestClient(app, base_url="http://test")


@pytest.mark.usefixtures("composed")
def test_ma217_ac1_ac2_the_routes_answer_the_composed_documents(app_of: tuple[FastAPI, FakeStore]) -> None:
    app, _ = app_of
    with as_member(app, "mashu") as client:
        page = client.get("/v1/assets", params={"view": "akash", "currency": "INR", "kind": "cash"})
        sheet = client.get("/v1/assets/akash_fund", params={"currency": "USD"})
    assert page.status_code == 200, page.text
    assert page.json() == wire(assets_page_out(full_page()))
    assert sheet.status_code == 200, sheet.text
    assert sheet.json() == wire(record_sheet_out(full_sheet()))


@pytest.mark.usefixtures("composed")
@pytest.mark.parametrize(
    ("path", "params"),
    [
        ("/v1/assets", {"kind": "loans"}),
        ("/v1/assets", {"country": "US"}),
        ("/v1/assets", {"matures": "soon"}),
        ("/v1/assets", {"currency": "JPY"}),
        ("/v1/assets", {"view": "has space"}),
        ("/v1/assets/has%20space", {}),
        ("/v1/assets/a%23b", {}),
    ],
)
def test_ma217_ac1_ac2_what_cannot_be_read_is_422(
    app_of: tuple[FastAPI, FakeStore], path: str, params: dict[str, str]
) -> None:
    app, _ = app_of
    with as_member(app, "akash") as client:
        response = client.get(path, params=params)
    assert response.status_code == 422, response.text
    assert response.json()["type"] == "about:blank#invalid_request"


@pytest.mark.usefixtures("composed")
@pytest.mark.parametrize("path", ["/v1/assets", "/v1/assets/akash_fund"])
def test_ma396_a_viewer_gets_both_routes_masked(app_of: tuple[FastAPI, FakeStore], path: str) -> None:
    app, _ = app_of
    with as_member(app, "guest") as client:
        response = client.get(path)
    assert response.status_code == 200, response.text
    whole = (
        assets_page_out(mask_assets(full_page()))
        if path == "/v1/assets"
        else record_sheet_out(mask_asset(full_sheet()))
    )
    assert response.json() == wire(whole)
    assert response.json()["masked"] is True


@pytest.mark.parametrize("path", ["/v1/assets", "/v1/assets/akash_fund"])
def test_ma217_ac1_no_settings_is_503_on_both_routes(app_of: tuple[FastAPI, FakeStore], path: str) -> None:
    app, store = app_of
    store.of(PID).settings = None
    with as_member(app, "akash") as client:
        response = client.get(path)
    assert response.status_code == 503
    assert response.json()["type"] == "about:blank#no_settings"


@pytest.mark.parametrize("path", ["/v1/assets", "/v1/assets/akash_fund"])
def test_ma217_ac10_the_shipped_app_refuses_everyone(path: str) -> None:
    app = create_app(Settings(environment="local", version="0"), fake_container(household()))
    with TestClient(app, base_url="http://test", cookies={"mp_local_session": "local.akash"}) as client:
        response = client.get(path, headers={"X-Dev-Member": "akash"})
    assert response.status_code == 401
    assert response.json()["type"] == "about:blank#unauthenticated"


def test_ma217_ac10_only_current_member_says_who_asks() -> None:
    routes: Sequence[APIRoute] = [r for r in assets_router.router.routes if isinstance(r, APIRoute)]
    assert sorted(r.path for r in routes) == ["/v1/assets", "/v1/assets/{record_id}"]
    for route in routes:
        dependants = [route.dependant]
        while dependants:
            dep = dependants.pop()
            assert dep.header_params == [], route.path
            assert dep.cookie_params == [], route.path
            assert {p.name for p in dep.query_params} <= {"view", "currency", "kind", "country", "matures"}
            dependants.extend(dep.dependencies)
        assert get_current_member in [dep.call for dep in route.dependant.dependencies], route.path
