"""MA-447: Debts' services and their wire. One read of what Debts is composed from, as Assets reads it, in the
household's partition: the asker a member of it, a viewer included (Arun, 20 Dec 2026: Debts are shown to everyone);
open debts for the page, a closed one for its sheet only, a deleted one in neither; the household's rates and settings
or a 503. Then the documents on the wire: the web's names in camelCase, amounts as text, ratios and a chart's places as
numbers, an optional field omitted and never null, `missing`, `total` and `few` only when true. Every person and figure
here is made up."""

import json
from datetime import timedelta
from typing import cast

import pytest

from mypaisa_agent.api.problems import status_of
from mypaisa_agent.api.schemas.debts import debt_sheet_out, debts_page_out
from mypaisa_agent.core.errors import NoRatesError, NoSettingsError, NotAMemberError
from mypaisa_agent.domain.members import Principal
from mypaisa_agent.domain.records import RecordStatus
from mypaisa_agent.services.debts import DebtsReader, DebtsService
from tests.fakes import FakeKinds, FakeMembers, FakeRates, FakeRecords, FakeSettings, FakeStore, FixedClock
from tests.golden.seeded import seeded, with_viewer
from tests.seedkit import PORTFOLIO
from tests.unit.test_assets_service import AKASH, GUEST, MASHU, T0, asking, household, put, record, state

pytestmark = pytest.mark.anyio

type Doc = dict[str, object]


def reader_over(store: FakeStore) -> DebtsReader:
    return DebtsReader(
        records=FakeRecords(store),
        kinds=FakeKinds(store),
        members=FakeMembers(store),
        household=FakeSettings(store),
        rates=FakeRates(store),
        clock=FixedClock(T0),
    )


@pytest.fixture
def v5() -> FakeStore:
    """household-v5 as the seed writes it, with a viewer joined after the seed (which writes none). Seeded here, in a
    plain fixture, since the seed runs its own event loop."""
    store, _ = seeded()
    with_viewer(store)
    return store


def as_v5(member_id: str) -> Principal:
    return Principal(portfolio_id=PORTFOLIO, member_id=member_id)


# ---------- the read ----------


async def test_a_viewer_is_read_like_any_member() -> None:
    """Arun, 20 Dec 2026: Debts are shown to everyone, viewers included, where Assets refuses a viewer."""
    reader, a = await reader_over(household()).read(asking("guest"))
    assert reader.member == GUEST
    assert reader.tabs == ()  # a viewer's tabs are the members who share detail: none, here
    assert a.figures.today.isoformat() == "2026-12-02"


async def test_a_viewer_reaches_the_rates_so_a_missing_rate_is_the_viewers_503() -> None:
    with pytest.raises(NoRatesError) as refused:
        await reader_over(household(AKASH, GUEST, rates=None)).read(asking("guest"))
    assert (refused.value.code, status_of(refused.value)) == ("no_rates", 503)


async def test_no_settings_is_a_503_as_on_assets() -> None:
    with pytest.raises(NoSettingsError) as refused:
        await reader_over(household(AKASH, settings=None)).read(asking("akash"))
    assert (refused.value.code, status_of(refused.value)) == ("no_settings", 503)


async def test_someone_not_in_the_household_is_refused_403() -> None:
    with pytest.raises(NotAMemberError) as refused:
        await reader_over(household()).read(asking("stranger"))
    assert (refused.value.code, status_of(refused.value)) == ("not_a_member", 403)


async def test_open_records_are_the_pages_closed_ones_the_sheets_and_a_deleted_one_neither() -> None:
    store = household(AKASH, MASHU)
    put(store, record("open"), state("open"))
    put(store, record("closed", T0 + timedelta(seconds=1)), state("closed", RecordStatus.CLOSED))
    put(store, record("deleted"), state("deleted", RecordStatus.DELETED))
    _, a = await reader_over(store).read(asking("akash"))
    assert [h.record.record_id for h in a.figures.holdings] == ["open"]
    assert [h.record.record_id for h in a.others] == ["closed"]
    assert set(a.history) == {"open", "closed"}


# ---------- the documents, over household-v5 as the seed writes it ----------


async def test_the_page_is_composed_for_the_view_and_currency(v5: FakeStore) -> None:
    service = DebtsService(reader_over(v5))
    page = await service.debts(as_v5("akash"), "mashu", "GBP")
    assert page.head == "Mashu · 3 loans · Wed 2 Dec"
    household_page = await service.debts(as_v5("akash"), "household", "INR")
    assert (household_page.head, household_page.currency) == ("9 loans and a card · Wed 2 Dec", "INR")


async def test_a_viewer_gets_the_households_page_and_a_sheet_with_the_lock(v5: FakeStore) -> None:
    service = DebtsService(reader_over(v5))
    page = await service.debts(as_v5("guest"), "akash", "GBP")
    admin_page = await service.debts(as_v5("akash"), "household", "GBP")
    assert page.admin is False
    assert page.summary.hero.total == admin_page.summary.hero.total
    sheet = await service.debt(as_v5("guest"), "mortgage", "GBP")
    assert (sheet.missing, sheet.admin) == (False, False)
    assert sheet.lock == "Only an admin corrects a figure; Akash is one. Ask about any figure in the chat."


async def test_an_asset_id_or_a_deleted_debt_is_the_missing_sheet_and_off_the_page(v5: FakeStore) -> None:
    store, service = v5, DebtsService(reader_over(v5))
    assert (await service.debt(as_v5("akash"), "ppfas", "GBP")).missing is True
    view = store.of(PORTFOLIO).states["bnpl_1"]
    store.of(PORTFOLIO).states["bnpl_1"] = view.model_copy(update={"status": RecordStatus.DELETED})
    assert (await service.debt(as_v5("akash"), "bnpl_1", "GBP")).missing is True
    page = await service.debts(as_v5("akash"), "household", "GBP")
    assert "bnpl_1" not in [r.id for g in page.groups for r in g.rows]
    assert page.head == "8 loans and a card · Wed 2 Dec"


# ---------- the wire ----------


async def test_the_page_on_the_wire_is_camel_case_with_nothing_null(v5: FakeStore) -> None:
    service = DebtsService(reader_over(v5))
    page = debts_page_out(await service.debts(as_v5("akash"), "household", "GBP"))
    doc = cast("Doc", json.loads(page.model_dump_json(by_alias=True, exclude_none=True)))
    assert set(doc) == {"empty", "head", "admin", "groups", "comingUp", "summary", "currency", "few", "drawn"}
    assert doc["few"] is True
    summary = cast("Doc", doc["summary"])
    assert set(summary) == {"hero", "runoff", "byMember", "card", "chart"}
    chart = cast("Doc", summary["chart"])
    assert set(chart) == {"title", "of", "switches", "foot", "cross"}
    part = cast("list[Doc]", cast("list[Doc]", chart["switches"])[0]["parts"])[0]
    assert {"shareText", "head", "lists", "to", "open"} <= set(part)
    assert isinstance(part["share"], float)
    rows = cast("list[Doc]", cast("Doc", summary["byMember"])["rows"])
    assert [("total" in r) for r in rows] == [False, False, False, True]
    group = cast("list[Doc]", doc["groups"])[0]
    assert {"shareText", "noun", "rest", "all"} <= set(group)
    row = cast("list[Doc]", group["rows"])[0]
    assert row["fig"] == {"amount": "223080", "currency": "GBP"}
    repaid = cast("Doc", row["repaid"])
    assert isinstance(repaid["share"], float)
    assert "alt" not in row
    runoff = cast("Doc", summary["runoff"])
    assert runoff["scaleRight"] is True
    assert all(isinstance(x, float) for point in cast("list[list[object]]", runoff["value"]) for x in point)
    assert "null" not in page.model_dump_json(by_alias=True, exclude_none=True)


async def test_the_sheet_on_the_wire_carries_its_bars_and_what_ifs(v5: FakeStore) -> None:
    service = DebtsService(reader_over(v5))
    sheet = debt_sheet_out(await service.debt(as_v5("akash"), "hdfc", "INR"))
    doc = cast("Doc", json.loads(sheet.model_dump_json(by_alias=True, exclude_none=True)))
    assert (doc["kind"], "missing" in doc, doc["valueNote"]) == ("debt", False, "left to pay")
    sections = cast("list[Doc]", doc["sections"])
    assert [s["kind"] for s in sections] == ["chart", "stats", "bars", "whatifs", "events", "details", "files"]
    bars = sections[2]
    year = cast("list[Doc]", bars["years"])[0]
    assert set(year) == {"label", "interest", "principal", "ahead", "now", "tick"}
    assert isinstance(year["interest"], float)
    stats = cast("list[Doc]", sections[1]["stats"])
    edit = cast("Doc", stats[1]["edit"])
    assert (edit["recordId"], edit["field"], edit["current"]) == ("hdfc", "rate", "8.5")
    missing = debt_sheet_out(await service.debt(as_v5("akash"), "no_such_record", "GBP"))
    assert json.loads(missing.model_dump_json(by_alias=True, exclude_none=True)) == {
        "id": "no_such_record",
        "kind": "debt",
        "missing": True,
        "over": "",
        "title": "Not found",
        "sub": "",
        "value": {"amount": "0", "currency": "GBP"},
        "chips": [],
        "admin": True,
        "ask": "",
        "update": "",
        "sections": [],
    }


async def test_another_households_member_reads_nothing_of_this_one(v5: FakeStore) -> None:
    """The read is made under the asker's own household: household-v5's Akash is no member of another."""
    with pytest.raises(NotAMemberError):
        await DebtsService(reader_over(v5)).debts(
            Principal(portfolio_id="elsewhere", member_id="akash"), "household", "GBP"
        )
