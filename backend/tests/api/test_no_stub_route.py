"""MA-417, planted test 5's route half (docs/backend/auth-design.md §6.6, [S9]): no route `create_app()` builds is
`/v1/auth/local`, in any environment, with Cognito or without, and in the laptop's either sign-in mode; and every
method sent there answers 404, so nothing matches the path at all. The stub sign-in lives beside the local app alone
(`scripts/local/app.py`, lesson 62).

The walk reads every route the app holds through FastAPI's `iter_route_contexts` (an included router has no path of
its own) and into every mount. It must see the real sign-in routes, so it can never pass by seeing nothing (lesson 49);
and a planted stub route, included, added or mounted, in any case, proves it bites (lessons 12 and 16)."""

from collections.abc import Sequence
from datetime import UTC, datetime

import boto3
import pytest
from fastapi import APIRouter, FastAPI
from fastapi.routing import iter_route_contexts
from fastapi.testclient import TestClient
from starlette.routing import BaseRoute, Mount

from mypaisa_agent.api.app import create_app
from mypaisa_agent.api.container import Container
from mypaisa_agent.core.config import Settings
from tests.fakes import (
    FakeKinds,
    FakeMembers,
    FakeRates,
    FakeRecords,
    FakeSettings,
    FakeStore,
    FixedClock,
    sign_in_fakes,
)

STUB = "/v1/auth/local"
NOW = datetime(2026, 12, 14, 9, 0, tzinfo=UTC)
LOCAL_ORIGIN = "https://local.dashboard-dev.mypaisapp.com"
SIGN_IN_ROUTES = {"/v1/auth/config", "/v1/auth/nonce", "/v1/auth/google", "/v1/auth/passkey", "/v1/auth/sign-out"}
METHODS = ("GET", "POST", "PUT", "PATCH", "DELETE")

# Each environment as it runs, its Cognito named where it has one (made, never called: no request reaches them).
SETTINGS = {
    "local, stub mode": Settings(
        environment="local", web_origin="http://localhost:5173", session_cookie_secure=False, local_auth="stub"
    ),
    "local, cognito mode": Settings(
        environment="local",
        web_origin=LOCAL_ORIGIN,
        local_auth="cognito",
        cognito_pool_id="us-east-1_LocalPool1",
        cognito_web_client_id="localwebclient1",
        broker_key_param="/mypaisa-agent/dev/auth/local_broker_key",
        dynamodb_endpoint="http://127.0.0.1:8000",
    ),
    "dev": Settings(
        environment="dev",
        web_origin="https://dashboard-dev.mypaisapp.com",
        cognito_pool_id="us-east-1_DevPool1",
        cognito_web_client_id="devwebclient1",
        broker_key_param="/mypaisa-agent/dev/auth/broker_key",
    ),
    "prod": Settings(environment="prod", web_origin="https://dashboard.mypaisapp.com"),
}


@pytest.fixture(autouse=True)
def no_profile(monkeypatch: pytest.MonkeyPatch) -> None:
    """No credential file or profile of the laptop's is read while the composition root makes its clients."""
    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "testing")
    monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "testing")
    monkeypatch.setenv("AWS_CONFIG_FILE", "/dev/null")
    monkeypatch.setenv("AWS_SHARED_CREDENTIALS_FILE", "/dev/null")
    for name in ("AWS_PROFILE", "AWS_ENDPOINT_URL", "AWS_SESSION_TOKEN"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setattr(boto3, "DEFAULT_SESSION", None)


def fakes() -> Container:
    store = FakeStore()
    return Container(
        records=FakeRecords(store),
        kinds=FakeKinds(store),
        members=FakeMembers(store),
        household=FakeSettings(store),
        rates=FakeRates(store),
        clock=FixedClock(NOW),
        **sign_in_fakes(store),
    )


def paths(routes: Sequence[BaseRoute], prefix: str = "") -> list[str]:
    """Every path `routes` answer, through included routers and into mounts."""
    found: list[str] = []
    for context in iter_route_contexts(routes):
        route = context.original_route
        if isinstance(route, Mount):
            found += paths(route.routes, prefix + route.path)
        elif context.path is not None:
            found.append(prefix + context.path)
    return found


def stub_paths(app: FastAPI) -> list[str]:
    """The paths the app answers that are the stub's or under it, in any case."""
    return [p for p in paths(app.routes) if p.lower().rstrip("/") == STUB or p.lower().startswith(f"{STUB}/")]


@pytest.mark.parametrize("name", list(SETTINGS))
def test_ma417_no_app_create_app_builds_has_the_stub_route(name: str) -> None:
    built = create_app(SETTINGS[name])  # the composition root's own container, Cognito included where named
    assert set(paths(built.routes)) >= SIGN_IN_ROUTES  # the walk sees the real routes
    assert stub_paths(built) == []
    assert stub_paths(create_app(SETTINGS[name], fakes())) == []


@pytest.mark.parametrize("name", list(SETTINGS))
def test_ma417_every_method_on_the_stub_path_is_404(name: str) -> None:
    settings = SETTINGS[name]
    origin = settings.web_origin or "http://test"
    client = TestClient(create_app(settings, fakes()), base_url=origin)
    for path in (STUB, f"{STUB}/"):
        for method in METHODS:
            response = client.request(method, path, json={"member": "akash"}, headers={"Origin": origin})
            assert (method, response.status_code) == (method, 404), response.text
            assert response.json()["type"] == "about:blank#not_found"
            assert "mp_session" not in response.headers.get("set-cookie", "")


async def _stub() -> None:
    return None


def test_ma417_the_walk_finds_a_planted_stub_route_included_added_or_mounted() -> None:
    planted = create_app(SETTINGS["local, stub mode"], fakes())
    included = APIRouter(prefix="/v1/auth")
    included.add_api_route("/local", _stub, methods=["POST"], include_in_schema=False)
    planted.include_router(included)
    planted.add_api_route("/V1/AUTH/LOCAL", _stub, methods=["POST"])
    mounted = FastAPI()
    mounted.add_api_route("/local/", _stub, methods=["POST"])
    planted.mount("/v1/Auth", mounted)
    assert sorted(stub_paths(planted)) == sorted([STUB, "/V1/AUTH/LOCAL", "/v1/Auth/local/"])
