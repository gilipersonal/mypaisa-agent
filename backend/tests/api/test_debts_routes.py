"""MA-447: Debts' two routes, `GET /v1/debts` and `GET /v1/debts/{record_id}`, over household-v5 as the seed writes it
into the fakes (`tests/golden/seeded.py`), with a viewer joined after the seed (the seed writes no viewer). Who asks is
set as the local app sets it, by overriding `CurrentMember`; the shipped app with no override is refused everyone.

Arun, 20 Dec 2026: Debts are shown to everyone, viewers included, so a viewer reads them in figures where Assets are
masked (MA-396); every other answer is Assets' own. Each test that changes the records takes its own seeded store. Every
person and figure here is made up."""

import json
from collections.abc import Iterator
from typing import cast

import pytest
from fastapi.dependencies.models import Dependant
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient

from mypaisa_agent.api.deps import get_current_member
from mypaisa_agent.api.routers import debts as debts_router
from tests.fakes import FakeStore, TickingClock
from tests.golden.seeded import app_for, asking, seeded, with_viewer
from tests.seedkit import PORTFOLIO, v5

type Json = object
type Doc = dict[str, Json]
type World = tuple[FakeStore, TickingClock]

PAGE = "/v1/debts"
VIEWS = ("household", "akash", "mashu", "mani")
CURRENCIES = ("GBP", "INR", "USD", "EUR")
DEBT_IDS = tuple(str(cast("Doc", d)["id"]) for d in cast("list[Json]", v5()["debts"]))
# The mortgage's balance and the household's total owed, in pounds: neither may reach a refused asker
LEAKS = ("223080", "319303")
LOCK = "Only an admin corrects a figure; Akash is one. Ask about any figure in the chat."


def sheet_path(record_id: str) -> str:
    return f"/v1/debts/{record_id}"


@pytest.fixture(scope="module")
def world() -> World:
    store, clock = seeded()
    with_viewer(store)
    return store, clock


@pytest.fixture
def fresh() -> World:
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


def no_nulls(value: Json) -> bool:
    if value is None:
        return False
    if isinstance(value, dict):
        return all(no_nulls(v) for v in cast("Doc", value).values())
    if isinstance(value, list):
        return all(no_nulls(v) for v in cast("list[Json]", value))
    return True


# ---------- the page ----------


def test_the_page_answers_every_view_and_currency(akash: TestClient) -> None:
    for view in VIEWS:
        for currency in CURRENCIES:
            page = get(akash, PAGE, view=view, currency=currency)
            assert page["currency"] == currency
            assert no_nulls(page)
            hero = cast("Doc", cast("Doc", page["summary"])["hero"])
            assert cast("Doc", hero["total"])["currency"] == currency
    household = get(akash, PAGE)
    assert household == get(akash, PAGE, view="household", currency="GBP")
    assert household["head"] == "9 loans and a card · Wed 2 Dec"
    assert [g["label"] for g in cast("list[Doc]", household["groups"])] == ["Loans · 9", "Cards · 1"]


def test_a_view_without_a_tab_is_the_households(mashu: TestClient) -> None:
    assert get(mashu, PAGE, view="mani") == get(mashu, PAGE, view="household")
    assert get(mashu, PAGE, view="mashu")["head"] == "Me · 3 loans · Wed 2 Dec"


def member_parts(page: Doc) -> list[Doc]:
    """The chart's Member switch's parts (MA-446): one per member who owes."""
    chart = cast("Doc", cast("Doc", page["summary"])["chart"])
    switch = next(s for s in cast("list[Doc]", chart["switches"]) if s["id"] == "member")
    return cast("list[Doc]", switch["parts"])


def test_a_viewer_gets_the_page_and_every_sheet(viewer: TestClient, akash: TestClient) -> None:
    """Arun, 20 Dec 2026: Debts are shown to everyone, viewers included. A viewer has no tab, so every view is the
    household's; they correct nothing, so they read the lock in place of the pencil. MA-446: the one other difference
    is the chart's Member parts, which go to a member's view: the admin has a tab for each, so each carries its `to`
    and `open`; the viewer has none, so none carries either, while every loan's part still opens its sheet."""
    page = get(viewer, PAGE, view="akash")
    admin = get(akash, PAGE)
    assert page["admin"] is False
    theirs, ours = member_parts(page), member_parts(admin)
    assert [p["id"] for p in theirs] == [p["id"] for p in ours] == ["akash", "mashu"]
    assert [(p["to"], p["open"]) for p in ours] == [
        ({"view": "akash"}, "See Akash\u2019s view"),
        ({"view": "mashu"}, "See Mashu\u2019s view"),
    ]
    assert not [p["id"] for p in theirs if "to" in p or "open" in p]
    loans = cast(
        "list[Doc]", cast("list[Doc]", cast("Doc", cast("Doc", page["summary"])["chart"])["switches"])[0]["parts"]
    )
    assert all(cast("Doc", p["to"]) == {"record": p["id"]} for p in loans)
    without_views = json.loads(json.dumps(admin))
    for part in member_parts(without_views):
        del part["to"], part["open"]
    assert {**page, "admin": True} == without_views
    for record_id in DEBT_IDS:
        sheet = get(viewer, sheet_path(record_id))
        assert (sheet.get("missing"), sheet["admin"], sheet["lock"]) == (None, False, LOCK)
        stats = [t for s in cast("list[Doc]", sheet["sections"]) for t in cast("list[Doc]", s.get("stats", []))]
        assert all("edit" not in t for t in stats), record_id


# ---------- the sheet ----------


def test_every_debt_answers_its_sheet(akash: TestClient) -> None:
    for record_id in DEBT_IDS:
        for currency in ("GBP", "INR"):
            sheet = get(akash, sheet_path(record_id), currency=currency)
            assert (sheet["id"], sheet["kind"], "missing" in sheet) == (record_id, "debt", False)
            assert no_nulls(sheet)
    hdfc = get(akash, sheet_path("hdfc"), currency="INR")
    assert [s["kind"] for s in cast("list[Doc]", hdfc["sections"])] == [
        "chart",
        "stats",
        "bars",
        "whatifs",
        "events",
        "details",
        "files",
    ]
    assert hdfc["value"] == {"amount": "1484587", "currency": "INR"}
    assert "alt" not in hdfc


def test_an_admin_is_offered_the_rate_and_a_member_reads_the_lock(akash: TestClient, mashu: TestClient) -> None:
    def rate(sheet: Doc) -> Doc:
        stats = next(s for s in cast("list[Doc]", sheet["sections"]) if s["kind"] == "stats")
        return next(t for t in cast("list[Doc]", stats["stats"]) if t["id"] == "rate")

    admin = get(akash, sheet_path("mortgage"))
    assert "lock" not in admin
    assert cast("Doc", rate(admin)["edit"])["current"] == "4.39"
    member = get(mashu, sheet_path("mortgage"))
    assert member["lock"] == LOCK
    assert "edit" not in rate(member)


@pytest.mark.parametrize("record_id", ["no_such_record", "ppfas", "home"])
def test_no_debt_at_the_address_is_the_missing_sheet(akash: TestClient, record_id: str) -> None:
    """An id with no record, or an asset's: a 200 with the missing sheet, never a 404."""
    assert get(akash, sheet_path(record_id), currency="INR") == {
        "id": record_id,
        "kind": "debt",
        "missing": True,
        "over": "",
        "title": "Not found",
        "sub": "",
        "value": {"amount": "0", "currency": "INR"},
        "chips": [],
        "admin": True,
        "ask": "",
        "update": "",
        "sections": [],
    }


def test_a_deleted_debt_is_the_missing_sheet_and_off_the_page(fresh: World) -> None:
    store, clock = fresh
    household = store.of(PORTFOLIO)
    household.states["car"] = household.states["car"].model_copy(update={"status": "deleted"})
    with asking(app_for(store, clock), "akash") as client:
        assert get(client, sheet_path("car"))["missing"] is True
        page = get(client, PAGE)
        assert "car" not in [r["id"] for g in cast("list[Doc]", page["groups"]) for r in cast("list[Doc]", g["rows"])]


# ---------- what is refused, as on Assets ----------


@pytest.mark.parametrize(
    "params", [{"currency": "JPY"}, {"view": "two words"}, {"view": "a#b"}], ids=["currency", "space", "hash"]
)
def test_an_unknown_currency_or_a_malformed_view_is_422(akash: TestClient, params: dict[str, str]) -> None:
    assert problem_of(akash, PAGE, 422, **params)["type"] == "about:blank#invalid_request"
    if "currency" in params:
        assert problem_of(akash, sheet_path("hdfc"), 422, **params)["type"] == "about:blank#invalid_request"


@pytest.mark.parametrize("record_id", ["a b", "a%23b"])
def test_a_malformed_id_is_422(akash: TestClient, record_id: str) -> None:
    assert problem_of(akash, sheet_path(record_id), 422)["type"] == "about:blank#invalid_request"


def test_a_stranger_is_403(world: World) -> None:
    app = app_for(*world)
    for who, household in (("stranger", PORTFOLIO), ("akash", "another-household")):
        with asking(app, who, household) as client:
            for path in (PAGE, sheet_path("mortgage"), sheet_path("no_such_record")):
                body = problem_of(client, path, 403)
                assert body["type"] == "about:blank#not_a_member"
                assert not any(leak in json.dumps(body) for leak in LEAKS)


def test_no_rates_is_503(fresh: World) -> None:
    store, clock = fresh
    store.of(PORTFOLIO).rates.clear()
    with asking(app_for(store, clock), "akash") as client:
        for path in (PAGE, sheet_path("mortgage")):
            assert problem_of(client, path, 503)["type"] == "about:blank#no_rates"


def test_no_settings_is_503(fresh: World) -> None:
    store, clock = fresh
    store.of(PORTFOLIO).settings = None
    with asking(app_for(store, clock), "akash") as client:
        for path in (PAGE, sheet_path("mortgage")):
            body = problem_of(client, path, 503)
            assert body["type"] == "about:blank#no_settings"
            assert not any(leak in json.dumps(body) for leak in LEAKS)


def test_a_debt_with_no_view_is_503(fresh: World) -> None:
    store, clock = fresh
    del store.of(PORTFOLIO).states["mortgage"]
    with asking(app_for(store, clock), "akash") as client:
        assert problem_of(client, PAGE, 503)["type"] == "about:blank#record_unreadable"


def test_the_shipped_app_lets_no_one_in_without_a_session(world: World) -> None:
    app = app_for(*world)
    assert get_current_member not in app.dependency_overrides
    with TestClient(app, base_url="http://test") as client:
        for path in (PAGE, sheet_path("mortgage")):
            for headers in ({}, {"X-Member": "akash"}, {"X-Dev-Member": "akash"}):
                response = client.get(path, headers=headers, params={"view": "akash", "as": "akash"})
                assert response.status_code == 401, f"{path} {headers}: {response.status_code}"
                assert response.json()["type"] == "about:blank#unauthenticated"
                assert not any(leak in response.text for leak in LEAKS)


def every_dependant(root: Dependant) -> Iterator[Dependant]:
    yield root
    for sub in root.dependencies:
        yield from every_dependant(sub)


def test_the_routes_read_no_header_or_cookie_and_take_who_asks_from_the_session() -> None:
    routes = [r for r in debts_router.router.routes if isinstance(r, APIRoute)]
    assert sorted(r.path for r in routes) == ["/v1/debts", "/v1/debts/{record_id}"]
    for route in routes:
        found = list(every_dependant(route.dependant))
        assert [p.name for d in found for p in d.header_params] == [], route.path
        assert [p.name for d in found for p in d.cookie_params] == [], route.path
        assert {p.name for d in found for p in d.query_params} <= {"view", "currency"}
        assert get_current_member in [d.call for d in route.dependant.dependencies], route.path


def test_the_published_answers_name_no_viewer_refusal(world: World) -> None:
    paths = cast("dict[str, dict[str, Doc]]", app_for(*world).openapi()["paths"])
    for path in ("/v1/debts", "/v1/debts/{record_id}"):
        responses = cast("dict[str, Doc]", paths[path]["get"]["responses"])
        assert set(responses) >= {"200", "401", "403", "422", "503"}
        assert "not_for_viewers" not in json.dumps(responses)
