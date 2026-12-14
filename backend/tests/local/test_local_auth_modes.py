"""The laptop's two sign-in modes (MA-417; docs/backend/auth-design.md §6.1 to §6.4, planted tests 1 and 2 of §6.6).

Planted test 1: stub mode refuses to start on a table whose household is not marked household-v5 (marked `owner`, or
marked not at all), and on no such table can `POST /v1/auth/local` answer 200, whether the marker was wrong when the
app started or became wrong after. Planted test 2: Cognito mode has no stub route (`/v1/auth/local` is a 404), and
`Authorization: Bearer local.akash` is a 401, on Home's reads and on the stand-in chat alike. Around them: a stub
session is a real `SESSION#` item the real `CurrentMember` reads, written with no audit row; the stub refuses to start
beside an AWS credential; Cognito mode refuses to start unless Cognito's admin calls run as the local api role.

The app is built on the in-memory fakes, and its real DynamoDB parts on moto in this process: nothing reaches AWS."""

import asyncio
import socket
from collections.abc import Iterator
from dataclasses import dataclass, replace
from datetime import date
from decimal import Decimal
from typing import TYPE_CHECKING, Any

import boto3
import httpx
import pytest
from botocore.stub import Stubber
from fastapi import FastAPI
from fastapi.testclient import TestClient

from local import aws, config
from local.agents import ScriptedAgent
from local.app import (
    CHAT_COOKIE,
    DynamoStubSessions,
    LocalStartRefusedError,
    StubSessions,
    create_local_app,
    credential_variables,
    local_settings,
    refuse_to_start,
    stub_session,
)
from local.run import start_settings
from mypaisa_agent.api.container import Container
from mypaisa_agent.core.config import Settings
from mypaisa_agent.domain.household import HouseholdSettings, SeededFrom
from mypaisa_agent.domain.identity import Session, SessionWay
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.rates import DayRates
from mypaisa_agent.gateways.cognito import DEV_ACCOUNT_ID, LOCAL_API_ROLE, CognitoAdmin
from mypaisa_agent.registry import keys
from mypaisa_agent.registry.client import DynamoTable
from mypaisa_agent.registry.identity import DynamoSessionStore
from mypaisa_agent.registry.records import DynamoHousehold
from mypaisa_agent.registry.serde import number, to_item
from mypaisa_agent.registry.uow import SCHEMA, SCHEMA_VERSION
from tests.conftest import TEST_NOW, fake_container
from tests.fakes import FakeStore, FixedClock

if TYPE_CHECKING:
    from mypy_boto3_cognito_idp import CognitoIdentityProviderClient
    from mypy_boto3_sts import STSClient

FAST = config.Pacing(active_poll_s=0.02, idle_poll_s=0.02, delta_flush_s=0.0, heartbeat_s=0.05)
STUB_POST = {"Origin": config.STUB_ORIGIN}
LAPTOP_POST = {"Origin": config.LAPTOP_ORIGIN}
RATES = DayRates(
    day=date(2026, 12, 1),
    per_pound={"GBP": Decimal(1), "INR": Decimal("110.18"), "USD": Decimal("1.2485"), "EUR": Decimal("1.17")},
    source="ECB reference rates",
)
STUBBED = "stubbed"  # a made-up key pair for botocore's Stubber, which sends nothing
POOL_ID = "us-east-1_LocalPool0"
CLIENT_ID = "localwebclient1"
GOOGLE_ID = "123456789012-abcdefghijklmnopqrstuvwxyz012345.apps.googleusercontent.com"
MODE_VARIABLES = (
    config.LOCAL_AUTH,
    "MYPAISA_ENVIRONMENT",
    "MYPAISA_WEB_ORIGIN",
    "MYPAISA_COGNITO_POOL_ID",
    "MYPAISA_COGNITO_WEB_CLIENT_ID",
    "MYPAISA_BROKER_KEY_PARAM",
    "MYPAISA_GOOGLE_WEB_CLIENT_ID",
    "MYPAISA_PASSKEY_RP_ID",
    "MYPAISA_SESSION_COOKIE_SECURE",
)


@pytest.fixture(autouse=True)
def no_mode_from_the_shell(monkeypatch: pytest.MonkeyPatch) -> None:
    """Each case reads only the mode it sets: nothing of the shell that runs the tests."""
    for name in MODE_VARIABLES:
        monkeypatch.delenv(name, raising=False)


@dataclass
class FakeStubSessions:
    """Stub sessions kept in the fakes' store, where `FakeSessionStore` (the container's) reads them back."""

    store: FakeStore

    async def put(self, session: Session) -> None:
        assert session.session_hash not in self.store.sessions
        self.store.sessions[session.session_hash] = session


def household(marker: SeededFrom | None, *, with_settings: bool = True) -> FakeStore:
    """household-v5's members and rates, its HOUSEHOLD item marked `marker` (or no item at all)."""
    store = FakeStore()
    store.add_member(config.PORTFOLIO, Member(member_id="akash", role=Role.OWNER, display_name="Akash"))
    store.add_member(config.PORTFOLIO, Member(member_id="mashu", role=Role.MEMBER, display_name="Mashu"))
    store.of(config.PORTFOLIO).rates[RATES.day] = RATES
    if with_settings:
        store.of(config.PORTFOLIO).settings = HouseholdSettings(
            default_growth_pct=Decimal(6), property_cagr_pct=Decimal("4.5"), seeded_from=marker
        )
    return store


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


def stub_app(stack: aws.Stack, store: FakeStore, sessions: StubSessions | None = None) -> TestClient:
    app = create_local_app(
        stack, ScriptedAgent(), FAST, container=fake_container(store), sessions=sessions or FakeStubSessions(store)
    )
    return TestClient(app, base_url="http://127.0.0.1", client=("127.0.0.1", 4000))


def cognito_settings() -> Settings:
    return Settings(
        environment="local",
        table_name=config.TABLE,
        local_auth="cognito",
        web_origin=config.LAPTOP_ORIGIN,
        passkey_rp_id=config.LAPTOP_HOST,
        google_web_client_id=GOOGLE_ID,
        cognito_pool_id=POOL_ID,
        cognito_web_client_id=CLIENT_ID,
        broker_key_param=config.LOCAL_BROKER_KEY_PARAM,
    )


def sign_in(client: TestClient, member: str) -> Any:  # starlette's TestClient answers httpx2's Response
    return client.post("/v1/auth/local", json={"member": member}, headers=STUB_POST)


# ---------- planted test 1: stub mode on a table that is not household-v5's (§6.6) ----------


@pytest.mark.parametrize(
    ("marker", "says"),
    [(SeededFrom.OWNER, "household is the owner's"), (None, "carries no seed marker")],
)
def test_planted_1_stub_mode_refuses_to_start_on_a_table_not_marked_household_v5(
    stack: aws.Stack, marker: SeededFrom | None, says: str
) -> None:
    client = stub_app(stack, household(marker))
    with pytest.raises(LocalStartRefusedError, match=says), client:
        pass


@pytest.mark.parametrize("marker", [SeededFrom.OWNER, None])
@pytest.mark.parametrize("member", ["akash", "mashu", "owner_arun"])
def test_planted_1_on_such_a_table_no_stub_sign_in_answers_200(
    stack: aws.Stack, marker: SeededFrom | None, member: str
) -> None:
    """Even an app that never ran its start-up check: every sign-in reads the marker itself."""
    store = household(marker)
    response = sign_in(stub_app(stack, store), member)
    assert response.status_code == 401
    assert "set-cookie" not in response.headers
    assert store.sessions == {}


def test_planted_1_a_marker_that_changes_after_start_closes_the_stub(stack: aws.Stack) -> None:
    store = household(SeededFrom.HOUSEHOLD_V5)
    with stub_app(stack, store) as client:
        assert sign_in(client, "akash").status_code == 200
        chat = {"Authorization": "Bearer local.owner_arun", **STUB_POST}
        sent = client.post("/v1/chat/messages", json={"client_id": "c1", "text": "Hello"}, headers=chat)
        assert sent.status_code == 202
        settings = store.of(config.PORTFOLIO).settings
        assert settings is not None
        store.of(config.PORTFOLIO).settings = settings.model_copy(update={"seeded_from": SeededFrom.OWNER})
        assert sign_in(client, "mashu").status_code == 401
        assert sign_in(client, "owner_arun").status_code == 401
        refused = client.post("/v1/chat/messages", json={"client_id": "c2", "text": "Hello"}, headers=chat)
        assert refused.status_code == 401


def test_a_fresh_table_starts_but_signs_no_member_in_until_the_seed_marks_it(stack: aws.Stack) -> None:
    """`stack.sh up` then `stack.sh seed` on a fresh volume: the api starts before the seed has written anything."""
    store = household(None, with_settings=False)
    with stub_app(stack, store) as client:
        assert sign_in(client, "akash").status_code == 401
        store.of(config.PORTFOLIO).settings = HouseholdSettings(
            default_growth_pct=Decimal(6), property_cagr_pct=Decimal("4.5"), seeded_from=SeededFrom.HOUSEHOLD_V5
        )
        assert sign_in(client, "akash").status_code == 200


def test_stub_mode_starts_on_household_v5_and_signs_a_member_in_with_a_real_session(stack: aws.Stack) -> None:
    store = household(SeededFrom.HOUSEHOLD_V5)
    with stub_app(stack, store) as client:
        response = sign_in(client, "akash")
        assert response.status_code == 200
        assert response.json() == {"member": "akash", "role": "owner"}
        cookie = response.headers["set-cookie"]
        assert cookie.startswith("mp_session=")
        assert "httponly" in cookie.lower()
        assert "samesite=strict" in cookie.lower()
        assert "secure" not in cookie.lower().replace("samesite", "")
        [session] = store.sessions.values()
        assert (session.member_id, session.portfolio_id, session.way) == ("akash", "household", SessionWay.STUB)
        assert session.session_hash not in cookie  # the cookie holds S; only its hash is kept
        rates = client.get("/v1/rates")
        assert rates.status_code == 200
        assert rates.json()["perPound"]["INR"] == "110.18"
        assert client.get("/v1/members").json()["me"] == "akash"


def test_a_stub_sign_in_writes_no_audit_row(stack: aws.Stack) -> None:
    store = household(SeededFrom.HOUSEHOLD_V5)
    sign_in(stub_app(stack, store), "mashu")
    assert len(store.sessions) == 1
    assert store.of(config.PORTFOLIO).audit == []


@pytest.mark.parametrize("member", ["nobody", "household", "system:migration"])
def test_stub_sign_in_refuses_anyone_not_in_household_v5(stack: aws.Stack, member: str) -> None:
    store = household(SeededFrom.HOUSEHOLD_V5)
    assert sign_in(stub_app(stack, store), member).status_code == 401
    assert store.sessions == {}


@pytest.mark.parametrize(
    "headers",
    [
        {"Authorization": "Bearer local.akash"},
        {"Authorization": "Bearer local.mashu"},
        {"Cookie": "mp_local_session=local.akash"},
        {"Cookie": f"{CHAT_COOKIE}=local.akash"},
        {"X-Member": "akash"},
    ],
)
def test_in_stub_mode_no_stub_token_reads_home(stack: aws.Stack, headers: dict[str, str]) -> None:
    """The old `Bearer local.<id>` path and `mp_local_session` cookie are gone: only a session reads Home."""
    client = stub_app(stack, household(SeededFrom.HOUSEHOLD_V5))
    for path in ("/v1/rates", "/v1/overview", "/v1/own-owe", "/v1/members"):
        response = client.get(path, headers=headers)
        assert response.status_code == 401, path
        assert response.json()["type"] == "about:blank#unauthenticated"


def test_a_chat_stand_in_gets_its_chat_token_and_no_session(stack: aws.Stack) -> None:
    store = household(SeededFrom.HOUSEHOLD_V5)
    client = stub_app(stack, store)
    response = sign_in(client, "owner_arun")
    assert response.status_code == 200
    assert response.json() == {"token": "local.owner_arun", "member": "owner_arun", "role": "owner"}
    assert response.headers["set-cookie"].startswith(f"{CHAT_COOKIE}=")
    assert store.sessions == {}
    assert client.get("/v1/rates").status_code == 401  # the chat token reads no real route


@pytest.mark.parametrize("name", config.AWS_CREDENTIAL_VARIABLES)
def test_stub_mode_refuses_to_start_beside_an_aws_credential(monkeypatch: pytest.MonkeyPatch, name: str) -> None:
    """§6.4 item 4: the process names the variable it found, never its value."""
    monkeypatch.setenv(name, "planted-value-never-shown")
    with pytest.raises(SystemExit) as refused:
        start_settings()
    assert name in str(refused.value)
    assert "planted-value-never-shown" not in str(refused.value)


def test_with_no_aws_credential_stub_mode_starts_with_plain_http_cookies(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in config.AWS_CREDENTIAL_VARIABLES:
        monkeypatch.delenv(name, raising=False)
    settings = start_settings()
    assert (settings.local_auth, settings.environment, settings.web_origin) == ("stub", "local", config.STUB_ORIGIN)
    assert settings.session_cookie_secure is False
    assert credential_variables({"AWS_PROFILE": "", "AWS_REGION": "us-east-1"}) == []


def test_stub_mode_takes_another_page_for_playwright(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MYPAISA_WEB_ORIGIN", "http://localhost:4173")
    assert local_settings().web_origin == "http://localhost:4173"


def test_stub_mode_refuses_any_cognito_setting(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MYPAISA_COGNITO_POOL_ID", POOL_ID)
    with pytest.raises(ValueError, match="no Cognito setting"):
        local_settings()


# ---------- the stub's session in the real table ----------


def test_a_stub_session_written_to_the_table_is_read_back_by_the_registry(stack: aws.Stack) -> None:
    """The item the stub writes is the one `registry/identity.py` reads: same key, deadline and schema_version."""
    table = DynamoTable(stack.dynamodb, config.TABLE)
    token, session = stub_session(local_settings(), FixedClock(TEST_NOW), "akash")

    async def round_trip() -> Session | None:
        await DynamoStubSessions(table).put(session)
        return await DynamoSessionStore(table).get(session.session_hash)

    assert asyncio.run(round_trip()) == session
    assert len(token) == 43
    assert session.idle_until == TEST_NOW + (session.idle_until - session.created_at)
    assert (session.expires_at - session.created_at).days == 30
    assert (session.idle_until - session.created_at).days == 7


def marked_table(stack: aws.Stack, name: str, marker: SeededFrom | None) -> DynamoHousehold:
    """A table of its own, `name`, holding one household marked `marker`, read through the registry."""
    aws.ensure_table(stack.dynamodb, name)
    settings = HouseholdSettings(default_growth_pct=Decimal(6), property_cagr_pct=Decimal(4), seeded_from=marker)
    k = keys.key(keys.portfolio_pk(config.PORTFOLIO), keys.household_sk())
    stack.dynamodb.put_item(TableName=name, Item={**to_item(settings, k), SCHEMA: number(SCHEMA_VERSION)})
    return DynamoHousehold(DynamoTable(stack.dynamodb, name))


@pytest.mark.parametrize(
    ("marker", "refused"),
    [(SeededFrom.OWNER, True), (None, True), (SeededFrom.HOUSEHOLD_V5, False)],
)
def test_planted_1_the_start_check_reads_the_marker_from_the_table_itself(
    stack: aws.Stack, marker: SeededFrom | None, *, refused: bool
) -> None:
    name = f"mypaisa-test-marker-{marker or 'none'}"
    container = replace(fake_container(), household=marked_table(stack, name, marker))
    if refused:
        with pytest.raises(LocalStartRefusedError, match="stub mode refuses to start"):
            asyncio.run(refuse_to_start(local_settings(), container))
    else:
        asyncio.run(refuse_to_start(local_settings(), container))


# ---------- planted test 2: Cognito mode has no stub (§6.6) ----------


@pytest.fixture
def cognito_app(stack: aws.Stack) -> FastAPI:
    container = fake_container(household(SeededFrom.HOUSEHOLD_V5))
    return create_local_app(stack, ScriptedAgent(), FAST, container=container, settings=cognito_settings())


@pytest.fixture
def cognito_client(cognito_app: FastAPI) -> TestClient:
    return TestClient(cognito_app, base_url="http://127.0.0.1", client=("127.0.0.1", 4000))


def test_planted_2_cognito_mode_has_no_stub_route(cognito_app: FastAPI, cognito_client: TestClient) -> None:
    for member in ("akash", "owner_arun"):
        response = cognito_client.post("/v1/auth/local", json={"member": member}, headers=LAPTOP_POST)
        assert response.status_code == 404
    assert "/v1/auth/local" not in {getattr(r, "path", "") for r in cognito_app.routes}


@pytest.mark.parametrize("path", ["/v1/rates", "/v1/overview", "/v1/own-owe", "/v1/members", "/v1/assets"])
def test_planted_2_bearer_local_akash_is_a_401_in_cognito_mode(cognito_client: TestClient, path: str) -> None:
    response = cognito_client.get(path, headers={"Authorization": "Bearer local.akash"})
    assert response.status_code == 401
    assert response.json()["type"] == "about:blank#unauthenticated"


@pytest.mark.parametrize(
    "headers",
    [
        {"Authorization": "Bearer local.owner_arun"},
        {"Authorization": "Bearer local.akash"},
        {"Cookie": f"{CHAT_COOKIE}=local.owner_arun"},
    ],
)
def test_planted_2_in_cognito_mode_the_stand_in_chat_takes_no_stub_token(
    cognito_client: TestClient, headers: dict[str, str]
) -> None:
    sent = cognito_client.post(
        "/v1/chat/messages", json={"client_id": "c1", "text": "Hello"}, headers={**headers, **LAPTOP_POST}
    )
    assert sent.status_code == 401
    assert cognito_client.get("/v1/stream", headers=headers).status_code == 401


def test_cognito_mode_answers_the_laptops_own_host(cognito_app: FastAPI) -> None:
    """Vite on 443 passes the laptop's host on to the api; nothing else but loopback is answered."""
    laptop = TestClient(cognito_app, base_url=config.LAPTOP_ORIGIN, client=("127.0.0.1", 4000))
    assert laptop.get("/v1/health").status_code == 200
    elsewhere = TestClient(cognito_app, base_url="https://evil.example", client=("127.0.0.1", 4000))
    assert elsewhere.get("/v1/health").status_code == 403


def test_stub_mode_does_not_answer_the_laptops_https_host(stack: aws.Stack) -> None:
    app = stub_app(stack, household(SeededFrom.HOUSEHOLD_V5)).app
    laptop = TestClient(app, base_url=config.LAPTOP_ORIGIN, client=("127.0.0.1", 4000))
    assert laptop.get("/v1/health").status_code == 403


def test_cognito_mode_refuses_to_start_until_the_laptop_pools_ids_are_in_config(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv(config.LOCAL_AUTH, "cognito")
    monkeypatch.setattr(config, "LOCAL_POOL_ID", None)
    monkeypatch.setattr(config, "LOCAL_WEB_CLIENT_ID", CLIENT_ID)
    monkeypatch.setattr(config, "GOOGLE_WEB_CLIENT_ID", None)
    with pytest.raises(LocalStartRefusedError, match="cognito_pool_id, google_web_client_id is not set"):
        local_settings()
    with pytest.raises(SystemExit, match="Cognito mode needs the laptop pool's public ids"):
        start_settings()


def test_cognito_mode_takes_the_laptops_host_and_pool_from_config(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv(config.LOCAL_AUTH, "cognito")
    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "the-role-s-own")  # Cognito mode runs with the local api role's
    monkeypatch.setattr(config, "LOCAL_POOL_ID", POOL_ID)
    monkeypatch.setattr(config, "LOCAL_WEB_CLIENT_ID", CLIENT_ID)
    monkeypatch.setattr(config, "GOOGLE_WEB_CLIENT_ID", GOOGLE_ID)
    settings = start_settings()
    assert settings.web_origin == "https://local.dashboard-dev.mypaisapp.com"
    assert settings.passkey_rp_id == "local.dashboard-dev.mypaisapp.com"
    assert settings.broker_key_param == "/mypaisa-agent/dev/auth/local_broker_key"
    assert (settings.cognito_pool_id, settings.cognito_web_client_id) == (POOL_ID, CLIENT_ID)
    assert settings.session_cookie_secure is True


# ---------- Cognito mode starts only as the local api role (§6.2) ----------


def admin_answering(arn: str, account: str = DEV_ACCOUNT_ID) -> CognitoAdmin:
    """A `CognitoAdmin` whose STS answers `arn` once, through botocore's Stubber: no network, and a made-up pair so no
    profile of the shell is read."""
    make = boto3.client  # pyright: ignore[reportUnknownMemberType, reportUnknownVariableType]
    sts: STSClient = make("sts", region_name="us-east-1", aws_access_key_id=STUBBED, aws_secret_access_key=STUBBED)
    stubber = Stubber(sts)
    stubber.add_response("get_caller_identity", {"UserId": "AROAEXAMPLE:laptop", "Account": account, "Arn": arn})
    stubber.activate()
    cognito: CognitoIdentityProviderClient = make(
        "cognito-idp", region_name="us-east-1", aws_access_key_id=STUBBED, aws_secret_access_key=STUBBED
    )
    return CognitoAdmin(cognito, sts, pool_id=POOL_ID)


def with_admin(admin: CognitoAdmin | None) -> Container:
    return replace(fake_container(household(SeededFrom.HOUSEHOLD_V5)), identity_admin=admin)


@pytest.mark.parametrize(
    "arn",
    [
        f"arn:aws:iam::{DEV_ACCOUNT_ID}:root",
        f"arn:aws:sts::{DEV_ACCOUNT_ID}:assumed-role/mypaisa-dev-developer/arun",
        f"arn:aws:sts::{DEV_ACCOUNT_ID}:assumed-role/mypaisa-dev-agent-readonly/agent",
        f"arn:aws:iam::{DEV_ACCOUNT_ID}:user/mypaisa-owner",
    ],
)
def test_cognito_mode_refuses_to_start_as_any_caller_but_the_local_api_role(arn: str) -> None:
    with pytest.raises(LocalStartRefusedError, match=LOCAL_API_ROLE):
        asyncio.run(refuse_to_start(cognito_settings(), with_admin(admin_answering(arn))))


def test_cognito_mode_refuses_to_start_with_no_admin_calls() -> None:
    with pytest.raises(LocalStartRefusedError, match="has none to make them with"):
        asyncio.run(refuse_to_start(cognito_settings(), with_admin(None)))


def test_cognito_mode_starts_as_the_local_api_role() -> None:
    arn = f"arn:aws:sts::{DEV_ACCOUNT_ID}:assumed-role/{LOCAL_API_ROLE}/laptop"
    asyncio.run(refuse_to_start(cognito_settings(), with_admin(admin_answering(arn))))
