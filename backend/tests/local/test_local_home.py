"""Home on the laptop (MA-388 AC5, S6; MA-417): the local app answers Home's reads through the real routes and the
real `CurrentMember`, from a stub session `POST /v1/auth/local` makes for a member of household-v5, with their own role;
the chat's stand-ins sign in to the stand-in chat alone; the household's day is pinned by MYPAISA_LOCAL_TODAY. The stub
lives in scripts/local alone (lesson 62), and no override of `CurrentMember` is left."""

import socket
from collections.abc import Iterator
from dataclasses import dataclass
from datetime import UTC, date, datetime
from decimal import Decimal
from pathlib import Path
from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient

from local import aws, config
from local.agents import ScriptedAgent
from local.app import DayClock, create_local_app, local_clock
from mypaisa_agent.api.app import create_app
from mypaisa_agent.api.container import Container
from mypaisa_agent.domain.household import HouseholdSettings, SeededFrom
from mypaisa_agent.domain.identity import Session
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.rates import DayRates
from mypaisa_agent.registry.records import DynamoMembers
from mypaisa_agent.repositories.system import SystemClock
from tests.conftest import fake_container
from tests.fakes import FakeStore

FAST = config.Pacing(active_poll_s=0.02, idle_poll_s=0.02, delta_flush_s=0.0, heartbeat_s=0.05)
POST = {"Origin": config.STUB_ORIGIN}
RATES = DayRates(
    day=date(2026, 12, 1),
    per_pound={"GBP": Decimal(1), "INR": Decimal("110.18"), "USD": Decimal("1.2485"), "EUR": Decimal("1.17")},
    source="ECB reference rates",
)


@pytest.fixture(autouse=True)
def stub_mode(monkeypatch: pytest.MonkeyPatch) -> None:
    """Every case runs the laptop's stub mode, whatever the shell that runs the tests set."""
    for name in (config.LOCAL_AUTH, "MYPAISA_ENVIRONMENT", "MYPAISA_WEB_ORIGIN", "MYPAISA_COGNITO_POOL_ID"):
        monkeypatch.delenv(name, raising=False)


@dataclass
class FakeStubSessions:
    store: FakeStore

    async def put(self, session: Session) -> None:
        self.store.sessions[session.session_hash] = session


def free_port() -> int:
    with socket.socket() as probe:
        probe.bind((config.HOST, 0))
        return int(probe.getsockname()[1])


@pytest.fixture(scope="module")
def stack() -> Iterator[aws.Stack]:
    port = free_port()
    server = aws.start_moto(port)
    endpoint = f"http://{config.HOST}:{port}"
    httpx.post(f"{endpoint}/moto-api/reset", timeout=5).raise_for_status()
    yield aws.connect(endpoint)
    server.stop()


def seeded() -> FakeStore:
    store = FakeStore()
    store.add_member(config.PORTFOLIO, Member(member_id="akash", role=Role.OWNER, display_name="Akash"))
    store.add_member(config.PORTFOLIO, Member(member_id="mashu", role=Role.MEMBER, display_name="Mashu"))
    store.of(config.PORTFOLIO).rates[RATES.day] = RATES
    store.of(config.PORTFOLIO).settings = HouseholdSettings(
        default_growth_pct=Decimal(6), property_cagr_pct=Decimal("4.5"), seeded_from=SeededFrom.HOUSEHOLD_V5
    )
    return store


@pytest.fixture
def client(stack: aws.Stack) -> TestClient:
    store = seeded()
    app = create_local_app(
        stack, ScriptedAgent(), FAST, container=fake_container(store), sessions=FakeStubSessions(store)
    )
    return TestClient(app, base_url="http://127.0.0.1", client=("127.0.0.1", 4000))


def sign_in(client: TestClient, member: str) -> Any:  # starlette's TestClient answers httpx2's Response
    return client.post("/v1/auth/local", json={"member": member}, headers=POST)


def test_ma388_ac5_a_household_member_signs_in_with_their_own_role(client: TestClient) -> None:
    for member, role in (("akash", "owner"), ("mashu", "member")):
        response = sign_in(client, member)
        assert response.status_code == 200
        assert response.json() == {"member": member, "role": role}
        assert "httponly" in response.headers["set-cookie"].lower()


def test_ma388_ac5_the_session_cookie_reads_home_as_that_member(client: TestClient) -> None:
    sign_in(client, "akash")
    response = client.get("/v1/rates")
    assert response.status_code == 200
    assert response.json()["perPound"]["INR"] == "110.18"


def test_ma417_a_bearer_stub_token_reads_home_no_more(client: TestClient) -> None:
    response = client.get("/v1/rates", headers={"Authorization": "Bearer local.mashu"})
    assert response.status_code == 401


def test_ma388_ac5_a_chat_stand_in_signs_in_to_the_chat_alone(client: TestClient) -> None:
    assert sign_in(client, "owner_arun").json()["role"] == "owner"
    response = client.get("/v1/rates")
    assert response.status_code == 401
    assert response.json()["type"] == "about:blank#unauthenticated"


def test_ma412_the_signed_in_member_and_the_households_names_come_from_the_database(client: TestClient) -> None:
    """The web shell's name in api mode (MA-412): signed in on the laptop, the members route names the household as
    the seed stored it."""
    sign_in(client, "mashu")
    response = client.get("/v1/members")
    assert response.status_code == 200
    assert response.json()["me"] == "mashu"
    assert [(m["id"], m["name"]) for m in response.json()["members"]][:2] == [("akash", "Akash"), ("mashu", "Mashu")]


def test_ma388_ac1_a_signed_in_member_reads_home_through_the_real_routes(client: TestClient) -> None:
    """The seeded household holds members and rates and no records yet: Home answers its empty documents."""
    sign_in(client, "akash")
    overview = client.get("/v1/overview", params={"view": "akash", "currency": "INR"})
    assert overview.status_code == 200
    assert (overview.json()["empty"], overview.json()["currency"]) == (True, "INR")
    assert "masked" not in overview.json()
    own_owe = client.get("/v1/own-owe")
    assert own_owe.status_code == 200
    assert own_owe.json()["state"] == "empty"
    assert client.get("/v1/overview", params={"currency": "JPY"}).status_code == 422
    assert client.get("/v1/overview", params={"view": "a#b"}).status_code == 422


@pytest.mark.parametrize("member", ["nobody", "household", "system:migration"])
def test_ma388_ac5_sign_in_refuses_anyone_not_in_the_household(client: TestClient, member: str) -> None:
    assert sign_in(client, member).status_code == 401


def test_ma388_ac5_sign_in_refuses_an_id_no_member_can_have(client: TestClient) -> None:
    assert sign_in(client, "a#b").status_code == 422


@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"Authorization": "Bearer akash"},
        {"Authorization": "local.akash"},
        {"Authorization": "Bearer local.akash"},
        {"Authorization": "Bearer local.system:migration"},
        {"Cookie": "mp_local_session=local.akash"},
        {"Cookie": "mp_session=local.akash"},
        {"X-Member": "akash"},
    ],
)
def test_ma388_ac5_no_session_is_a_401_problem(client: TestClient, headers: dict[str, str]) -> None:
    for path in ("/v1/rates", "/v1/overview", "/v1/own-owe"):
        response = client.get(path, headers=headers)
        assert response.status_code == 401, path
        assert response.json()["type"] in {"about:blank#unauthenticated", "about:blank#session_ended"}


def test_ma417_the_local_app_overrides_nothing(stack: aws.Stack) -> None:
    """The real `CurrentMember` answers on the laptop as everywhere: no dependency is swapped (MA-417)."""
    app = create_local_app(
        stack, ScriptedAgent(), FAST, container=fake_container(), sessions=FakeStubSessions(FakeStore())
    )
    assert app.dependency_overrides == {}
    assert create_app(container=fake_container()).dependency_overrides == {}


def test_with_no_container_the_local_app_reads_the_stacks_dynamodb(
    stack: aws.Stack, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv(config.LOCAL_TODAY, raising=False)
    app = create_local_app(stack, ScriptedAgent(), FAST)
    container: Container = app.state.container
    assert isinstance(container.members, DynamoMembers)
    assert isinstance(container.clock, SystemClock)
    client = TestClient(app, base_url="http://127.0.0.1", client=("127.0.0.1", 4000))
    assert sign_in(client, "akash").status_code == 401  # moto's table holds no household
    assert client.get("/v1/rates", headers={"Authorization": "Bearer local.akash"}).status_code == 401


# ---------- the household's day (S6) ----------


def test_the_pinned_day_is_that_day_in_london_all_day() -> None:
    clock = DayClock(date(2026, 12, 2))
    assert clock.now().tzinfo is UTC
    assert clock.now() == datetime(2026, 12, 2, 12, 0, tzinfo=UTC)
    summer = DayClock(date(2026, 7, 1)).now()
    assert summer == datetime(2026, 7, 1, 11, 0, tzinfo=UTC)


def test_mypaisa_local_today_pins_the_day(monkeypatch: pytest.MonkeyPatch, stack: aws.Stack) -> None:
    monkeypatch.setenv(config.LOCAL_TODAY, "2026-12-02")
    assert config.local_today() == date(2026, 12, 2)
    assert local_clock() == DayClock(date(2026, 12, 2))
    container: Container = create_local_app(stack, ScriptedAgent(), FAST).state.container
    assert container.clock == DayClock(date(2026, 12, 2))


@pytest.mark.parametrize("unset", [None, ""])
def test_with_no_pinned_day_the_clock_is_the_systems(monkeypatch: pytest.MonkeyPatch, unset: str | None) -> None:
    if unset is None:
        monkeypatch.delenv(config.LOCAL_TODAY, raising=False)
    else:
        monkeypatch.setenv(config.LOCAL_TODAY, unset)
    assert config.local_today() is None
    assert isinstance(local_clock(), SystemClock)


@pytest.mark.parametrize("bad", ["2 Dec 2026", "20261202", "2026-12-32", "2026-W49-3", "today"])
def test_a_pinned_day_that_is_not_yyyy_mm_dd_is_refused(monkeypatch: pytest.MonkeyPatch, bad: str) -> None:
    monkeypatch.setenv(config.LOCAL_TODAY, bad)
    with pytest.raises(ValueError, match="MYPAISA_LOCAL_TODAY is a day as YYYY-MM-DD"):
        config.local_today()


def test_compose_passes_the_pinned_day_to_the_api() -> None:
    compose = (Path(__file__).resolve().parents[3] / "scripts/local/compose.yaml").read_text()
    assert "MYPAISA_LOCAL_TODAY: ${MYPAISA_LOCAL_TODAY:-}" in compose
