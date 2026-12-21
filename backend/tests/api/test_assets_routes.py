"""Assets' two routes (MA-217 AC1, AC2, AC3, AC6, AC10): `GET /v1/assets` and `GET /v1/assets/{record_id}`, over
household-v5 as the seed writes it into the fakes (`tests/golden/seeded.py`), with a viewer joined after the seed (the
seed writes no viewer). Who asks is set as the local app sets it, by overriding `CurrentMember`; the shipped app with no
override is refused everyone. Each test that changes the records takes its own seeded store. Every person and figure
here is made up."""

import json
from collections.abc import Callable, Iterator
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from decimal import Decimal
from typing import cast

import pytest
from fastapi.dependencies.models import Dependant
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient

from mypaisa_agent.api.deps import get_current_member
from mypaisa_agent.api.routers import assets as assets_router
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.money import Money
from mypaisa_agent.domain.rates import DayRates
from mypaisa_agent.domain.records import Event, RecordStatus
from tests.fakes import FakeStore, TickingClock
from tests.golden.seeded import app_for, asking, seeded, with_viewer
from tests.seedkit import PORTFOLIO

type Json = object
type Doc = dict[str, Json]
type World = tuple[FakeStore, TickingClock]

PAGE = "/v1/assets"
VIEWS = ("household", "akash", "mashu", "mani")
CURRENCIES = ("GBP", "INR", "USD", "EUR")
KINDS = ("property", "pensions", "investments", "deposits", "cash")
FILTERS: tuple[dict[str, str], ...] = (
    {},
    *({"kind": k} for k in KINDS),
    {"country": "UK"},
    {"country": "IN"},
    *({"matures": m} for m in ("year", "five", "later", "none")),
    {"kind": "deposits", "country": "IN", "matures": "year"},
    {"kind": "pensions", "country": "IN", "matures": "year"},
)
NO_FILTER = {"kind": "all", "country": "all", "matures": "any"}
PENSION_DEFAULT = (
    "No second dated valuation is on record, so this uses the household\u2019s default growth of 6% a year. Send an "
    "earlier statement with its date and the real XIRR replaces it."
)
NOT_WORKED_OUT = (
    "The dated flows on record do not meet at one yearly rate between \u221299% and 1,000%, so no XIRR is shown.",
    "The flows on record all go one way, so no XIRR can be worked out.",
)
# mutual_fund_1's figure in its own currency, and the household's total in pounds: neither may reach a refused asker
LEAKS = ("636274", "5775")


def sheet_path(record_id: str) -> str:
    return f"/v1/assets/{record_id}"


@pytest.fixture(scope="module")
def world() -> World:
    """household-v5 as the seed writes it, and a viewer who joined after every member the seed wrote."""
    store, clock = seeded()
    with_viewer(store)
    return store, clock


@pytest.fixture
def fresh() -> World:
    """A store of the test's own, to change."""
    return seeded()


def client_for(world: World, member_id: str) -> Iterator[TestClient]:
    with asking(app_for(*world), member_id) as client:
        yield client


@pytest.fixture
def akash(world: World) -> Iterator[TestClient]:
    yield from client_for(world, "akash")


@pytest.fixture
def mashu(world: World) -> Iterator[TestClient]:
    yield from client_for(world, "mashu")


@pytest.fixture
def viewer(world: World) -> Iterator[TestClient]:
    yield from client_for(world, "guest")


def get(client: TestClient, path: str, **params: str) -> Doc:
    response = client.get(path, params=params)
    assert response.status_code == 200, f"{path} {params}: {response.status_code} {response.text}"
    return cast("Doc", response.json())


def problem_of(client: TestClient, path: str, status: int, **params: str) -> Doc:
    response = client.get(path, params=params)
    assert response.status_code == status, f"{path} {params}: {response.status_code} {response.text}"
    assert response.headers["content-type"].startswith("application/problem+json")
    return cast("Doc", response.json())


def rows_of(page: Doc) -> list[Doc]:
    return [row for group in cast("list[Doc]", page["groups"]) for row in cast("list[Doc]", group["rows"])]


def xirr_of(sheet: Doc) -> Doc:
    assert "xirr" in sheet, f"{sheet['id']} has no XIRR chip"
    return cast("Doc", sheet["xirr"])


def working_of(sheet: Doc) -> Doc:
    return cast("Doc", xirr_of(sheet)["working"])


def figures(value: Json) -> list[Doc]:
    """Every `{amount, currency}` figure anywhere in a document."""
    out: list[Doc] = []
    if isinstance(value, dict):
        doc = cast("Doc", value)
        if isinstance(doc.get("amount"), str) and isinstance(doc.get("currency"), str):
            out.append(doc)
        for v in doc.values():
            out += figures(v)
    elif isinstance(value, list):
        for v in cast("list[Json]", value):
            out += figures(v)
    return out


# ---------- AC1: the page ----------


def test_ma217_ac1_assets_answer_every_view_currency_and_filter(akash: TestClient) -> None:
    for view in VIEWS:
        for currency in CURRENCIES:
            page = get(akash, PAGE, view=view, currency=currency)
            assert page["currency"] == currency
            assert page["filters"] == NO_FILTER
            assert page["empty"] is False
            assert page["admin"] is True
            hero = cast("Doc", cast("Doc", page["summary"])["hero"])
            assert cast("Doc", hero["total"])["currency"] == currency
            for group in cast("list[Doc]", page["groups"]):
                assert cast("Doc", group["total"])["currency"] == currency, (view, currency, group["id"])
    for currency in ("GBP", "INR"):
        for asked in FILTERS:
            page = get(akash, PAGE, currency=currency, **asked)
            assert page["filters"] == NO_FILTER | asked
            kind = asked.get("kind", "all")
            if kind != "all":
                assert {g["id"] for g in cast("list[Doc]", page["groups"])} <= {kind}, asked
    # a filter that matches nothing says so, and lists nothing
    none = get(akash, PAGE, kind="pensions", country="IN", matures="year")
    assert none["groups"] == []
    assert "noMatch" in none
    assert "noMatch" not in get(akash, PAGE)


def test_ma217_ac1_the_rows_wear_the_method_their_sheet_does(akash: TestClient) -> None:
    rows = {str(r["id"]): r for r in rows_of(get(akash, PAGE))}
    for record_id in ("ppfas", "mutual_fund_1", "workplace_pension_1", "nps_1"):
        mark = cast("Doc", rows[record_id]["xirr"])
        chip = xirr_of(get(akash, sheet_path(record_id)))
        assert (mark["method"], mark["text"], mark["tone"]) == (chip["method"], chip["text"], chip["tone"]), record_id
    assert "xirr" not in rows["savings_account_1"]  # cash takes no XIRR
    methods = cast("Doc", cast("Doc", get(akash, PAGE)["summary"])["methods"])
    assert [r["method"] for r in cast("list[Doc]", methods["rows"])] == ["xirr", "valuation_xirr", "default"]


@pytest.mark.parametrize(
    "params",
    [
        {"kind": "bonds"},
        {"kind": "Property"},
        {"kind": ""},
        {"country": "US"},
        {"country": "uk"},
        {"matures": "soon"},
        {"matures": "YEAR"},
        {"currency": "JPY"},
        {"currency": "gbp"},
        {"view": "Not A View!"},
        {"view": "v" * 129},
    ],
    ids=lambda p: f"{next(iter(p))}={next(iter(p.values()))[:12]!r}",
)
def test_ma217_ac1_an_unknown_filter_is_422(akash: TestClient, params: dict[str, str]) -> None:
    body = problem_of(akash, PAGE, 422, **params)
    assert body["type"] == "about:blank#invalid_request"
    if "currency" in params:
        assert problem_of(akash, sheet_path("ppfas"), 422, **params)["type"] == "about:blank#invalid_request"


def test_ma217_ac1_a_stranger_is_403(world: World) -> None:
    app = app_for(*world)
    for who, household in (("stranger", PORTFOLIO), ("akash", "another-household")):
        with asking(app, who, household) as client:
            for path in (PAGE, sheet_path("mutual_fund_1"), sheet_path("no_such_record")):
                body = problem_of(client, path, 403)
                assert body["type"] == "about:blank#not_a_member"
                assert not any(leak in json.dumps(body) for leak in LEAKS)


def test_ma217_ac1_no_rates_is_503(fresh: World) -> None:
    store, clock = fresh
    store.of(PORTFOLIO).rates.clear()
    with asking(app_for(store, clock), "akash") as client:
        for path in (PAGE, sheet_path("ppfas")):
            assert problem_of(client, path, 503)["type"] == "about:blank#no_rates"


def test_ma217_ac1_no_settings_is_503(fresh: World) -> None:
    store, clock = fresh
    store.of(PORTFOLIO).settings = None
    with asking(app_for(store, clock), "akash") as client:
        for path in (PAGE, sheet_path("ppfas")):
            body = problem_of(client, path, 503)
            assert body["type"] == "about:blank#no_settings"
            assert not any(leak in json.dumps(body) for leak in LEAKS)


def no_view(store: FakeStore) -> None:
    del store.of(PORTFOLIO).states["mutual_fund_1"]


def no_kind(store: FakeStore) -> None:
    household = store.of(PORTFOLIO)
    record = household.records["mutual_fund_1"]
    del household.kinds[(record.kind, record.kind_version)]


@pytest.mark.parametrize("fault", [no_view, no_kind], ids=["a record with no view", "a record whose kind is gone"])
def test_ma217_ac1_an_unreadable_record_is_503(fresh: World, fault: Callable[[FakeStore], None]) -> None:
    store, clock = fresh
    fault(store)
    with asking(app_for(store, clock), "akash") as client:
        body = problem_of(client, PAGE, 503)
        assert body["type"] == "about:blank#record_unreadable"
        assert not any(leak in json.dumps(body) for leak in LEAKS)


def test_ma217_ac1_two_asks_at_once_answer_alike(akash: TestClient) -> None:
    def page(_: int) -> Json:
        return cast("Json", akash.get(PAGE, params={"currency": "INR"}).json())

    def sheet(_: int) -> Json:
        return cast("Json", akash.get(sheet_path("ppfas")).json())

    with ThreadPoolExecutor(max_workers=4) as pool:
        pages = list(pool.map(page, range(4)))
        sheets = list(pool.map(sheet, range(4)))
    assert all(p == pages[0] for p in pages)
    assert all(s == sheets[0] for s in sheets)


# ---------- AC2: one asset's sheet ----------


def test_ma217_ac2_an_asset_answers_its_sheet(akash: TestClient) -> None:
    for currency in CURRENCIES:
        sheet = get(akash, sheet_path("mutual_fund_1"), currency=currency)
        assert sheet["id"] == "mutual_fund_1"
        assert sheet["kind"] == "asset"
        assert "missing" not in sheet
        assert sheet["admin"] is True
        assert sheet["value"] == {"amount": "636274", "currency": "INR"}  # the record's own figure
        if currency == "INR":
            assert "alt" not in sheet
        else:
            assert cast("Doc", sheet["alt"])["currency"] == currency  # and beside it, the currency asked
        assert sheet["sections"]
        kinds = {s["kind"] for s in cast("list[Doc]", sheet["sections"])}
        assert kinds <= {"chart", "single", "stats", "callout", "events", "details", "files"}
        assert "working" not in kinds  # 2c: the working is the chip's, not a section
    # a matured record has a sheet too, though it is on no page
    matured = get(akash, sheet_path("fixed_deposit_1"))
    assert "missing" not in matured
    assert "fixed_deposit_1" not in {r["id"] for r in rows_of(get(akash, PAGE))}


def test_ma217_ac2_files_are_empty_until_ma80(akash: TestClient) -> None:
    for record_id in ("ppfas", "mutual_fund_1", "workplace_pension_1", "nasdaq"):
        for section in cast("list[Doc]", get(akash, sheet_path(record_id))["sections"]):
            if section["kind"] == "files":
                assert section["rows"] == [], record_id


def test_ma217_ac2_no_record_is_a_missing_sheet(fresh: World) -> None:
    store, clock = fresh
    household = store.of(PORTFOLIO)
    household.records["mutual_fund_1"] = household.records["mutual_fund_1"].model_copy(
        update={"status": RecordStatus.DELETED}
    )
    household.states["mutual_fund_1"] = household.states["mutual_fund_1"].model_copy(
        update={"status": RecordStatus.DELETED}
    )
    with asking(app_for(store, clock), "akash") as client:
        for record_id in ("no_such_record", "mutual_fund_1", "x" * 128):
            sheet = get(client, sheet_path(record_id))
            assert sheet["missing"] is True, record_id
            assert sheet["id"] == record_id
            assert sheet["sections"] == []
            assert "xirr" not in sheet
            assert {f["amount"] for f in figures(sheet)} <= {"0"}, record_id
            assert "636274" not in json.dumps(sheet)
        # a deleted record is on no page either
        assert "mutual_fund_1" not in {r["id"] for r in rows_of(get(client, PAGE))}


@pytest.mark.parametrize(
    "record_id", ["x" * 129, "has%20space", "caf%C3%A9", "a%23b"], ids=["129 long", "a space", "not ASCII", "a hash"]
)
def test_ma217_ac2_a_malformed_id_is_422(akash: TestClient, record_id: str) -> None:
    assert problem_of(akash, sheet_path(record_id), 422)["type"] == "about:blank#invalid_request"


# ---------- AC3: XIRR from the records ----------


def drop_events(store: FakeStore, record_id: str, keep: Callable[[Event], bool]) -> None:
    events = store.of(PORTFOLIO).events
    events[record_id] = [e for e in events[record_id] if keep(e)]


def flows(e: Event) -> bool:
    return e.type in {EventType.CONTRIBUTION, EventType.WITHDRAWAL, EventType.BUY, EventType.SELL}


def test_ma217_ac3_xirr_comes_from_the_records(akash: TestClient, fresh: World) -> None:
    # a fund with dated flows is XIRR over them (the figure set's own 0.1069 is the cross-check, S11)
    ppfas = xirr_of(get(akash, sheet_path("ppfas")))
    assert ppfas["method"] == "xirr"
    assert "10.7%" in str(ppfas["text"])
    # two dated valuations give 18.8% from valuations
    pension = xirr_of(get(akash, sheet_path("workplace_pension_1")))
    assert pension["method"] == "valuation_xirr"
    assert "18.8%" in str(pension["text"])
    # one dated valuation is the default, in the pension's words
    for record_id in ("workplace_pension_2", "nps_1"):
        sheet = get(akash, sheet_path(record_id))
        assert xirr_of(sheet)["method"] == "default", record_id
        assert xirr_of(sheet)["text"] == "XIRR 6% · Default", record_id
        assert working_of(sheet)["intro"] == PENSION_DEFAULT, record_id

    store, clock = fresh
    drop_events(store, "ppfas", lambda e: not flows(e))  # the same fund, with no dated flow
    drop_events(store, "workplace_pension_1", lambda e: e.seq != 2)  # the pension, with only its newest valuation
    with asking(app_for(store, clock), "akash") as client:
        without = xirr_of(get(client, sheet_path("ppfas")))
        assert (without["method"], without["text"]) == ("default", "XIRR 6% · Default")
        one = get(client, sheet_path("workplace_pension_1"))
        assert xirr_of(one)["method"] == "default"
        assert working_of(one)["intro"] == PENSION_DEFAULT
        # the default is the household's, never code's: at 7% it reads 7%
        settings = store.of(PORTFOLIO).settings
        assert settings is not None
        store.of(PORTFOLIO).settings = settings.model_copy(update={"default_growth_pct": Decimal(7)})
        for record_id in ("ppfas", "mutual_fund_1", "ppf"):
            assert xirr_of(get(client, sheet_path(record_id)))["text"] == "XIRR 7% · Default", record_id
        row = {r["id"]: r for r in rows_of(get(client, PAGE))}["mutual_fund_1"]
        assert cast("Doc", row["xirr"])["text"] == "XIRR 7% · Default"


def test_ma217_ac3_three_dated_valuations_take_the_first_and_the_newest(fresh: World) -> None:
    """Q4 (b): a valuation between the two leaves the rate as it was; it shows in Events, and "Last valued" counts 3."""
    store, clock = fresh
    events = store.of(PORTFOLIO).events["workplace_pension_1"]
    newest = events[-1]
    between = newest.model_copy(
        update={
            "seq": newest.seq + 1,
            "effective_date": date(2025, 10, 1),
            "payload": {"value": Money(amount=Decimal("51000.00"), currency="GBP")},
        }
    )
    events.append(between)
    with asking(app_for(store, clock), "akash") as client:
        sheet = get(client, sheet_path("workplace_pension_1"))
        assert xirr_of(sheet)["method"] == "valuation_xirr"
        assert "18.8%" in str(xirr_of(sheet)["text"])
        assert "the newest of 3 dated valuations" in json.dumps(sheet, ensure_ascii=False)


def test_ma217_ac3_flows_with_no_rate_are_not_worked_out(fresh: World) -> None:
    """Q4 (c): Parag Parikh's 46 pay-ins of 10,000 against a value of 1 on its day meet at no rate above -99%."""
    store, clock = fresh
    household = store.of(PORTFOLIO)
    events = household.events["ppfas"]
    last = events[-1]
    assert last.type is EventType.VALUATION
    tiny = Money(amount=Decimal("1.00"), currency=household.states["ppfas"].value.currency)
    events[-1] = last.model_copy(update={"payload": {**last.payload, "value": tiny}})
    household.states["ppfas"] = household.states["ppfas"].model_copy(update={"value": tiny})
    with asking(app_for(store, clock), "akash") as client:
        sheet = get(client, sheet_path("ppfas"))
        chip = xirr_of(sheet)
        assert (chip["text"], chip["tone"]) == ("XIRR · Not worked out", "pause")
        assert working_of(sheet)["title"] == "XIRR not worked out"
        assert working_of(sheet)["intro"] in NOT_WORKED_OUT
        assert "offer" in working_of(sheet)  # the offer as for the default


def test_ma217_ac4_an_admin_gets_the_offer_and_a_member_the_lock(akash: TestClient, mashu: TestClient) -> None:
    admins = working_of(get(akash, sheet_path("mutual_fund_1")))
    assert "offer" in admins
    assert "lock" not in admins
    assert "Mutual funds" in str(cast("Doc", admins["offer"])["ask"])  # the chat opens on the record
    members = working_of(get(mashu, sheet_path("mutual_fund_1")))
    assert "offer" not in members
    assert members["lock"]


# ---------- AC6: views, members and viewers ----------


def test_ma217_ac6_a_view_without_a_tab_is_the_household(mashu: TestClient) -> None:
    household = get(mashu, PAGE, currency="INR")
    assert household["admin"] is False
    for view in ("akash", "mani", "nobody", "guest"):
        assert get(mashu, PAGE, view=view, currency="INR") == household, view
    own = get(mashu, PAGE, view="mashu", currency="INR")
    assert own != household  # her own tab is hers


def test_ma217_ac6_a_member_opens_any_open_record(akash: TestClient, mashu: TestClient) -> None:
    """Q2, as on Home: the household view lists every open record to a member, and any of them opens."""
    akash_rows = [r["id"] for r in rows_of(get(akash, PAGE))]
    assert [r["id"] for r in rows_of(get(mashu, PAGE))] == akash_rows
    for record_id in ("mutual_fund_1", "workplace_pension_1"):  # Akash's own
        sheet = get(mashu, sheet_path(record_id))
        assert "missing" not in sheet
        assert sheet["admin"] is False


def test_ma217_ac6_a_viewer_is_refused_until_ma396(viewer: TestClient) -> None:
    for path in (PAGE, sheet_path("mutual_fund_1"), sheet_path("no_such_record")):
        for params in ({}, {"currency": "INR", "view": "household"}):
            body = problem_of(viewer, path, 403, **params)
            assert body["type"] == "about:blank#not_for_viewers"
            assert not any(leak in json.dumps(body) for leak in LEAKS)


def test_ma217_ac6_the_newest_rates_are_used(fresh: World) -> None:
    store, clock = fresh
    newer = DayRates(
        day=date(2026, 12, 2),
        per_pound={"GBP": Decimal(1), "INR": Decimal(100), "USD": Decimal("1.25"), "EUR": Decimal("1.18")},
        source="made-up rates for the test",
    )
    store.of(PORTFOLIO).rates[newer.day] = newer
    with asking(app_for(store, clock), "akash") as client:
        # 636,274 rupees at 100 to the pound
        assert cast("Doc", get(client, sheet_path("mutual_fund_1"))["alt"]) == {"amount": "6363", "currency": "GBP"}


# ---------- AC10: one CurrentMember, and no other way in ----------

WAYS_IN: list[tuple[str, dict[str, str], dict[str, str]]] = [
    ("nothing", {}, {}),
    ("a local bearer token", {"Authorization": "Bearer local.akash"}, {}),
    ("the local session cookie", {}, {"mp_local_session": "local.akash"}),
    ("X-Member", {"X-Member": "akash"}, {}),
    ("X-Dev-Member", {"X-Dev-Member": "akash"}, {}),
    ("X-Forwarded-User", {"X-Forwarded-User": "akash"}, {}),
]


@pytest.mark.parametrize(("way", "headers", "cookies"), WAYS_IN, ids=[w[0] for w in WAYS_IN])
def test_ma217_ac10_the_deployed_app_has_no_other_way_in(
    world: World, way: str, headers: dict[str, str], cookies: dict[str, str]
) -> None:
    app = app_for(*world)
    assert get_current_member not in app.dependency_overrides
    with TestClient(app, base_url="http://test", cookies=cookies) as client:
        for path in (PAGE, sheet_path("mutual_fund_1")):
            for params in ({}, {"member": "akash", "as": "akash", "view": "akash"}):
                response = client.get(path, headers=headers, params=params)
                assert response.status_code == 401, f"{way} {path} {params}: {response.status_code}"
                assert response.json()["type"] == "about:blank#unauthenticated"
                assert not any(leak in response.text for leak in LEAKS)


def every_dependant(root: Dependant) -> Iterator[Dependant]:
    yield root
    for sub in root.dependencies:
        yield from every_dependant(sub)


def test_ma217_ac10_the_routes_read_no_header_or_cookie() -> None:
    routes = [r for r in assets_router.router.routes if isinstance(r, APIRoute)]
    assert sorted(r.path for r in routes) == ["/v1/assets", "/v1/assets/{record_id}"]
    for route in routes:
        found = list(every_dependant(route.dependant))
        assert [p.name for d in found for p in d.header_params] == [], route.path
        assert [p.name for d in found for p in d.cookie_params] == [], route.path
        assert {p.name for d in found for p in d.query_params} <= {"view", "currency", "kind", "country", "matures"}
        assert get_current_member in [d.call for d in route.dependant.dependencies], route.path
