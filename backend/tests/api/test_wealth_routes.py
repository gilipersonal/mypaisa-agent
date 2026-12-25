"""Home's three routes (MA-388 AC1, AC3, AC4, AC5): `GET /v1/overview`, `GET /v1/own-owe` and `GET /v1/rates`, over
household-v5 as the seed writes it into the fakes (`tests/golden/seeded.py`), with a viewer joined after the seed (the
seed writes no viewer). Who asks is set as the local app sets it, by overriding `CurrentMember`; the shipped app with no
override is refused everyone. Every person and figure here is made up."""

import copy
import json
import re
from collections.abc import Callable, Iterator
from datetime import date, timedelta
from decimal import Decimal
from typing import cast

import pytest
from fastapi.dependencies.models import Dependant
from fastapi.dependencies.utils import get_dependant
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient

from mypaisa_agent.api.deps import get_current_member
from mypaisa_agent.api.routers import wealth
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.rates import DayRates
from tests.fakes import FakeStore, TickingClock
from tests.golden.seeded import app_for, asking, seeded
from tests.household import T0
from tests.seedkit import PORTFOLIO

type Json = object
type Doc = dict[str, Json]

ROUTES = ("/v1/overview", "/v1/own-owe", "/v1/rates")
VIEWS = ("household", "akash", "mashu", "mani")
CURRENCIES = ("GBP", "INR", "USD", "EUR")
SEVEN = {"own-owe", "by-country", "by-member", "liquidity", "largest", "maturing", "runoff"}
HELD = {"cash-flow", "due"}
VIEWER = "guest"


@pytest.fixture(scope="module")
def world() -> tuple[FakeStore, TickingClock]:
    """household-v5 as the seed writes it, and a viewer who joined after every member the seed wrote."""
    store, clock = seeded()
    joined = max(m.joined_at for m in store.of(PORTFOLIO).members.values() if m.joined_at) + timedelta(seconds=1)
    store.add_member(PORTFOLIO, Member(member_id=VIEWER, role=Role.VIEWER, display_name="Guest", joined_at=joined))
    return store, clock


def client_for(world: tuple[FakeStore, TickingClock], member_id: str) -> Iterator[TestClient]:
    with asking(app_for(*world), member_id) as client:
        yield client


@pytest.fixture
def akash(world: tuple[FakeStore, TickingClock]) -> Iterator[TestClient]:
    yield from client_for(world, "akash")


@pytest.fixture
def mashu(world: tuple[FakeStore, TickingClock]) -> Iterator[TestClient]:
    yield from client_for(world, "mashu")


@pytest.fixture
def viewer(world: tuple[FakeStore, TickingClock]) -> Iterator[TestClient]:
    yield from client_for(world, VIEWER)


def get(client: TestClient, path: str, **params: str) -> Doc:
    response = client.get(path, params=params)
    assert response.status_code == 200, f"{path} {params}: {response.status_code} {response.text}"
    return cast("Doc", response.json())


def cards(overview: Doc) -> list[Doc]:
    rows = cast("list[Doc]", overview["rows"])
    return [card for row in rows for column in cast("list[list[Doc]]", row["columns"]) for card in column]


def walk(value: Json, key: str | None = None) -> Iterator[tuple[str | None, Json]]:
    """Every (key, value) pair in a JSON document, a list's items under their list's key."""
    if isinstance(value, dict):
        for k, v in cast("Doc", value).items():
            yield k, v
            yield from walk(v, k)
    elif isinstance(value, list):
        for item in cast("list[Json]", value):
            yield key, item
            yield from walk(item, key)


def amounts(doc: Json) -> list[str]:
    return [v for k, v in walk(doc) if k == "amount" and isinstance(v, str)]


def problem_of(client: TestClient, path: str, status: int, **params: str) -> Doc:
    response = client.get(path, params=params)
    assert response.status_code == status, f"{path}: {response.status_code} {response.text}"
    assert response.headers["content-type"].startswith("application/problem+json")
    return cast("Doc", response.json())


# ---------- AC1: the routes and what they answer ----------


def test_ma388_ac1_overview_is_the_hero_and_seven_cards(akash: TestClient) -> None:
    doc = get(akash, "/v1/overview")
    hero = cast("Doc", doc["hero"])
    assert cast("Doc", hero["net"])["amount"] == "859224"
    assert cast("Doc", hero["net"])["currency"] == "GBP"
    drawn = [card for card in cards(doc) if card["parts"]]
    held = [card for card in cards(doc) if not card["parts"]]
    assert sorted(str(card["id"]) for card in drawn) == sorted(SEVEN)
    assert {str(card["id"]) for card in held} == HELD
    for card in held:  # a held card is its id alone: the web puts the stub's card in its place
        assert card == {"id": card["id"], "title": "", "aside": "", "parts": []}
    assert doc["view"] == "household"
    assert doc["currency"] == "GBP"
    assert "masked" not in doc


def test_ma388_ac1_own_owe_and_rates_answer(akash: TestClient) -> None:
    own_owe = get(akash, "/v1/own-owe")
    assert own_owe["state"] == "ready"
    kinds = cast("list[Doc]", own_owe["kinds"])
    assert kinds
    own = Decimal(cast("str", cast("Doc", own_owe["own"])["amount"]))
    assert sum(Decimal(cast("str", cast("Doc", k["fig"])["amount"])) for k in kinds) == own
    rates = get(akash, "/v1/rates")
    assert rates == {"day": "2026-12-01", "perPound": {"GBP": "1", "INR": "110.18", "USD": "1.2485", "EUR": "1.17"}}


def test_ma388_ac1_a_stranger_is_403(world: tuple[FakeStore, TickingClock]) -> None:
    app = app_for(*world)
    for who, household in (("stranger", PORTFOLIO), ("akash", "another-household")):
        with asking(app, who, household) as client:
            for path in ROUTES:
                body = problem_of(client, path, 403)
                assert body["type"] == "about:blank#not_a_member"
                assert "859224" not in json.dumps(body)


def test_ma388_ac1_no_rates_is_503() -> None:
    store = FakeStore()
    store.add_member(PORTFOLIO, Member(member_id="akash", role=Role.OWNER, joined_at=T0))
    with asking(app_for(store, TickingClock(T0)), "akash") as client:
        for path in ROUTES:
            assert problem_of(client, path, 503)["type"] == "about:blank#no_rates"


def no_view(store: FakeStore) -> None:
    states = store.of(PORTFOLIO).states
    del states[next(iter(states))]


def no_record(store: FakeStore) -> None:
    records = store.of(PORTFOLIO).records
    del records[next(iter(records))]


def no_kind(store: FakeStore) -> None:
    household = store.of(PORTFOLIO)
    record = next(iter(household.records.values()))
    del household.kinds[(record.kind, record.kind_version)]


@pytest.mark.parametrize("fault", [no_view, no_record, no_kind], ids=["no view", "a view with no record", "no kind"])
def test_ma388_ac1_an_unreadable_record_is_503(fault: Callable[[FakeStore], None]) -> None:
    store, clock = seeded()
    fault(store)
    with asking(app_for(store, clock), "akash") as client:
        for path in ("/v1/overview", "/v1/own-owe"):
            body = problem_of(client, path, 503)
            assert body["type"] == "about:blank#record_unreadable"
            assert "859224" not in json.dumps(body)
        assert get(client, "/v1/rates")["perPound"] == {"GBP": "1", "INR": "110.18", "USD": "1.2485", "EUR": "1.17"}


def test_ma388_ac1_the_newest_rates_are_answered() -> None:
    store, clock = seeded()
    newer = DayRates(
        day=date(2026, 12, 2),
        per_pound={"GBP": Decimal(1), "INR": Decimal("111.5"), "USD": Decimal("1.25"), "EUR": Decimal("1.18")},
        source="made-up rates for the test",
    )
    store.of(PORTFOLIO).rates[newer.day] = newer
    with asking(app_for(store, clock), "akash") as client:
        assert get(client, "/v1/rates") == {
            "day": "2026-12-02",
            "perPound": {"GBP": "1", "INR": "111.5", "USD": "1.25", "EUR": "1.18"},
        }


# ---------- AC3: views and currencies ----------


def test_ma388_ac3_every_view_and_currency_answers(akash: TestClient) -> None:
    for view in VIEWS:
        for currency in CURRENCIES:
            overview = get(akash, "/v1/overview", view=view, currency=currency)
            assert (overview["view"], overview["currency"]) == (view, currency)
            assert {a["id"] for a in cast("list[Doc]", overview["views"])} == set(VIEWS)
            assert cast("Doc", cast("Doc", overview["hero"])["net"])["currency"] == currency
            own_owe = get(akash, "/v1/own-owe", view=view, currency=currency)
            # what we own and owe, and each kind of asset, in the currency asked; a loan keeps its own currency
            figures = [own_owe["own"], own_owe["owe"], *(k["fig"] for k in cast("list[Doc]", own_owe["kinds"]))]
            assert {cast("Doc", f)["currency"] for f in figures} == {currency}


def test_ma388_ac3_a_member_tab_is_that_members_share(akash: TestClient) -> None:
    household = Decimal(cast("str", cast("Doc", cast("Doc", get(akash, "/v1/overview")["hero"])["net"])["amount"]))
    split = [
        Decimal(cast("str", cast("Doc", cast("Doc", get(akash, "/v1/overview", view=v)["hero"])["net"])["amount"]))
        for v in VIEWS[1:]
    ]
    assert all(part < household for part in split)
    assert abs(sum(split) - household) <= len(split)  # each tab rounds to the whole pound once


def test_ma388_ac3_a_view_without_a_tab_is_the_household(mashu: TestClient) -> None:
    household = get(mashu, "/v1/overview", currency="INR")
    household_own_owe = get(mashu, "/v1/own-owe", currency="INR")
    assert household["view"] == "household"
    assert [v["id"] for v in cast("list[Doc]", household["views"])] == ["household", "mashu"]
    assert get(mashu, "/v1/overview", view="mashu")["view"] == "mashu"
    for view in ("akash", "mani", "nobody", VIEWER):
        overview = get(mashu, "/v1/overview", view=view, currency="INR")
        assert overview == household, view
        assert get(mashu, "/v1/own-owe", view=view, currency="INR") == household_own_owe, view


def test_ma388_ac3_a_currency_it_does_not_know_is_422(akash: TestClient) -> None:
    for path in ("/v1/overview", "/v1/own-owe"):
        for params in ({"currency": "JPY"}, {"currency": "gbp"}, {"currency": ""}, {"view": "Not A View!"}):
            body = problem_of(akash, path, 422, **params)
            assert body["type"] == "about:blank#invalid_request"


# ---------- AC4: the viewer's household, masked by the api ----------


def masked_copy(doc: Doc, views: list[Doc]) -> Doc:
    """`doc` as S7 masks it: every amount "0", no `edit`, `masked` true; and the viewer's own tabs."""

    def mask(value: Json) -> Json:
        if isinstance(value, dict):
            out: Doc = {}
            for k, v in cast("Doc", value).items():
                if k == "edit":
                    continue
                out[k] = "0" if k == "amount" else mask(v)
            return out
        if isinstance(value, list):
            return [mask(v) for v in cast("list[Json]", value)]
        return value

    out = cast("Doc", mask(copy.deepcopy(doc)))
    out["masked"] = True
    if "views" in out:
        out["views"] = views
    return out


def to_four_places(doc: Doc) -> Doc:
    """`doc` with every share as a viewer is sent it (MA-479)."""
    return cast("Doc", json.loads(json.dumps(doc), parse_float=lambda n: round(float(n), 4)))


def parts_of(overview: Doc, kind: str) -> list[Doc]:
    return [part for card in cards(overview) for part in cast("list[Doc]", card["parts"]) if part["kind"] == kind]


def grouped(amount: str) -> set[str]:
    """An amount as it could be written in words: bare, grouped in threes, and grouped the Indian way."""
    sign, digits = ("-", amount[1:]) if amount.startswith("-") else ("", amount)
    whole = digits.split(".", 1)[0]
    threes = f"{int(whole):,}"
    head, tail = whole[:-3], whole[-3:]
    indian = (re.sub(r"(\d)(?=(\d\d)+$)", r"\1,", head) + "," + tail) if head else tail
    return {sign + digits, sign + threes, sign + indian, whole, threes, indian}


def test_ma388_ac4_a_viewer_gets_the_household_masked(akash: TestClient, viewer: TestClient) -> None:
    for currency in CURRENCIES:
        for view in ("household", "akash", "mashu"):
            doc = get(viewer, "/v1/overview", view=view, currency=currency)
            assert doc["masked"] is True
            assert doc["view"] == "household"
            assert doc["views"] == [{"id": "household", "label": "Household"}]
            assert amounts(doc)
            assert set(amounts(doc)) == {"0"}
            assert "edit" not in {k for k, _ in walk(doc)}
            own_owe = get(viewer, "/v1/own-owe", view=view, currency=currency)
            assert own_owe["masked"] is True
            assert set(amounts(own_owe)) == {"0"}
        # the leak check: no amount of three or more digits the owner sees appears anywhere in the viewer's answers
        seen = json.dumps(
            [get(viewer, "/v1/overview", currency=currency), get(viewer, "/v1/own-owe", currency=currency)],
            ensure_ascii=False,
        )
        owners = amounts(get(akash, "/v1/overview", currency=currency)) + amounts(
            get(akash, "/v1/own-owe", currency=currency)
        )
        long = {a for a in owners if len(a.lstrip("-").split(".", 1)[0]) >= 3}
        assert long, "the owner's documents hold amounts to look for"
        leaked = sorted(
            form for a in long for form in grouped(a) if re.search(rf"(?<![\d,]){re.escape(form)}(?![\d,])", seen)
        )
        assert not leaked, f"{currency}: the viewer's documents carry the household's amounts {leaked}"


def test_ma388_ac4_the_mask_changes_only_the_amounts_and_the_pencil(akash: TestClient, viewer: TestClient) -> None:
    owners = get(akash, "/v1/overview")
    assert "edit" in {k for k, _ in walk(owners)}, "the admin's largest rows carry the pencil to drop"
    viewers = get(viewer, "/v1/overview")
    expected = to_four_places(masked_copy(owners, [{"id": "household", "label": "Household"}]))
    for meter in [m for part in parts_of(expected, "meters") for m in cast("list[Doc]", part["items"])]:
        del meter["share"]  # MA-479: a share of net worth is one less the other
        meter["note"] = str(meter["note"]).split(" · ", 1)[1]
        meter["aria"] = meter["label"]
    (said,), (joint,) = ([t for t in parts_of(d, "text") if "Joint" in str(t["text"])] for d in (viewers, expected))
    assert str(said["text"]).startswith("Joint, by share: ")
    joint["text"] = said["text"]  # its order alone is a viewer's own: tests/api/test_viewer_shares.py
    assert viewers == expected


def test_ma479_the_mask_tells_what_is_owned_and_owed_apart_and_leaves_the_rest(
    akash: TestClient, viewer: TestClient
) -> None:
    viewers = get(viewer, "/v1/own-owe")
    expected = to_four_places(masked_copy(get(akash, "/v1/own-owe"), []))
    for name in ("oweShare", "oweShareText"):
        del expected[name]
    for name in ("aside", "key", "aria"):
        assert "%" not in str(viewers[name]) or name == "aria"
        expected[name] = viewers[name]
    for ring in ("kinds", "loans"):
        for part, seen in zip(cast("list[Doc]", expected[ring]), cast("list[Doc]", viewers[ring]), strict=True):
            part["arc"], part["from"] = part["share"], seen["from"]
    assert viewers == expected


def test_ma388_ac4_a_viewer_reads_the_rates(viewer: TestClient) -> None:
    assert get(viewer, "/v1/rates")["perPound"] == {"GBP": "1", "INR": "110.18", "USD": "1.2485", "EUR": "1.17"}


# ---------- AC5: one CurrentMember, and no other way in ----------

WAYS_IN: list[tuple[str, dict[str, str], dict[str, str]]] = [
    ("nothing", {}, {}),
    ("a local bearer token", {"Authorization": "Bearer local.akash"}, {}),
    ("the local session cookie", {}, {"mp_local_session": "local.akash"}),
    ("X-Member", {"X-Member": "akash"}, {}),
    ("X-Dev-Member", {"X-Dev-Member": "akash"}, {}),
    ("X-Forwarded-User", {"X-Forwarded-User": "akash"}, {}),
]


@pytest.mark.parametrize(("way", "headers", "cookies"), WAYS_IN, ids=[w[0] for w in WAYS_IN])
def test_ma388_ac5_a_deployed_app_has_no_other_way_in(
    world: tuple[FakeStore, TickingClock], way: str, headers: dict[str, str], cookies: dict[str, str]
) -> None:
    app = app_for(*world)
    assert get_current_member not in app.dependency_overrides
    with TestClient(app, base_url="http://test", cookies=cookies) as client:
        for path in ROUTES:
            for params in ({}, {"member": "akash", "as": "akash", "view": "akash"}):
                response = client.get(path, headers=headers, params=params)
                assert response.status_code == 401, f"{way} {path} {params}: {response.status_code}"
                body = response.json()
                assert body["type"] == "about:blank#unauthenticated"
                assert "859224" not in response.text


def every_dependant(root: Dependant) -> Iterator[Dependant]:
    yield root
    for sub in root.dependencies:
        yield from every_dependant(sub)


def test_ma388_ac5_current_member_reads_no_header_cookie_or_query() -> None:
    dependant = get_dependant(path="/", call=get_current_member)
    assert dependant.header_params == []
    assert dependant.cookie_params == []
    assert dependant.query_params == []
    assert dependant.path_params == []
    assert dependant.body_params == []
    assert dependant.dependencies == []
    # nor does anything else a wealth route depends on: the only way to say who asks is CurrentMember
    routes = [r for r in wealth.router.routes if isinstance(r, APIRoute)]
    assert sorted(r.path for r in routes) == sorted((*ROUTES, "/v1/home"))  # MA-477's, `test_home_page.py`
    for route in routes:
        found = list(every_dependant(route.dependant))
        assert [p.name for d in found for p in d.header_params] == [], route.path
        assert [p.name for d in found for p in d.cookie_params] == [], route.path
        assert {p.name for d in found for p in d.query_params} <= {"view", "currency"}, route.path
        calls = [d.call for d in route.dependant.dependencies]
        assert get_current_member in calls, route.path
