"""`CurrentMember` answered by the api's own session cookie (MA-75; docs/backend/auth-design.md §3.5 and §5.3), through
a real route (`GET /v1/members`): no cookie is 401 `unauthenticated`; only the configured cookie name is read; an
ended session is 401 `session_ended` with the cookie cleared; a paused member is 403 `paused`; no header or query
vouches for anyone. And `api/cookies.py`'s helpers, the one place a cookie is named. Every person here is made up."""

from dataclasses import replace
from datetime import UTC, datetime, timedelta
from http.cookies import Morsel, SimpleCookie
from typing import Any

import pytest
from fastapi import FastAPI, Response
from fastapi.testclient import TestClient
from starlette.requests import Request

from mypaisa_agent.api import cookies
from mypaisa_agent.api.app import create_app
from mypaisa_agent.core.config import Settings
from mypaisa_agent.core.errors import SessionEndedError
from mypaisa_agent.domain.identity import Session, SessionWay
from mypaisa_agent.domain.members import Member, MemberStatus, Role
from mypaisa_agent.identity.secrets import new_token, token_hash
from tests.conftest import fake_container
from tests.fakes import FakeSessionStore, FakeStore, FixedClock

PID = "household"
NOW = datetime(2026, 12, 14, 9, 30, tzinfo=UTC)
WEB = "https://dashboard-dev.mypaisapp.com"
LAPTOP = "http://localhost:5173"
LINKED = {"google_sub": "1098765432", "cognito_username": "g_" + "a" * 32, "linked_at": NOW - timedelta(days=60)}
DEV = Settings(environment="dev", version="0", web_origin=WEB)
STUB = Settings(environment="local", version="0", web_origin=LAPTOP, session_cookie_secure=False, local_auth="stub")
SECURE_SESSION = "__Host-mp_session"


class World:
    """One household, its sessions and the app over them, on a fixed clock."""

    def __init__(self, settings: Settings = DEV) -> None:
        self.store = FakeStore()
        akash = {"member_id": "akash", "role": Role.OWNER, "display_name": "Akash", **LINKED}
        self.store.add_member(PID, Member.model_validate(akash))
        self.store.add_member(PID, Member(member_id="mashu", role=Role.MEMBER, display_name="Mashu"))
        self.sessions = FakeSessionStore(self.store)
        container = replace(fake_container(self.store), sessions=self.sessions, clock=FixedClock(NOW))
        self.app: FastAPI = create_app(settings, container)

    def session(self, member_id: str = "akash", /, **changes: object) -> str:
        token = new_token()
        fields: dict[str, object] = {
            "session_hash": token_hash(token),
            "portfolio_id": PID,
            "member_id": member_id,
            "way": SessionWay.GOOGLE,
            "created_at": NOW - timedelta(days=1),
            "last_seen_at": NOW - timedelta(minutes=5),
            "idle_until": NOW + timedelta(days=7),
            "expires_at": NOW + timedelta(days=29),
        }
        s = Session.model_validate(fields | changes)
        self.store.sessions[s.session_hash] = s
        return token

    def member(self, member_id: str, **changes: object) -> None:
        held = self.store.of(PID).members[member_id]
        self.store.add_member(PID, Member.model_validate({**held.model_dump(), **changes}))

    def get(self, path: str = "/v1/members", **headers: str) -> Any:  # starlette's TestClient answers httpx2's Response
        with TestClient(self.app, base_url="https://test") as client:
            return client.get(path, headers=headers)


def morsel(set_cookie: str) -> Morsel[str]:
    jar: SimpleCookie = SimpleCookie()
    jar.load(set_cookie)
    (only,) = jar.values()
    return only


def problem_code(response: Any) -> str:
    body: dict[str, object] = response.json()
    return str(body["type"]).removeprefix("about:blank#")


# ---------- who is asking ----------


def test_ma75_with_no_cookie_the_answer_is_401_unauthenticated_and_nothing_is_cleared() -> None:
    response = World().get()
    assert response.status_code == 401
    assert problem_code(response) == "unauthenticated"
    assert "set-cookie" not in response.headers


def test_ma75_a_live_session_cookie_answers_its_member() -> None:
    world = World()
    response = world.get(cookie=f"{SECURE_SESSION}={world.session()}")
    assert response.status_code == 200, response.text
    assert response.json()["me"] == "akash"
    assert "set-cookie" not in response.headers


@pytest.mark.parametrize(
    "headers",
    [
        pytest.param({"x-member": "akash"}, id="a-member-header"),
        pytest.param({"authorization": "Bearer local.akash"}, id="the-old-stub-bearer"),
        pytest.param({"cookie": "mp_local_session=akash"}, id="the-old-stub-cookie"),
    ],
)
def test_ma75_no_header_query_or_other_cookie_vouches_for_anyone(headers: dict[str, str]) -> None:
    response = World().get("/v1/members?member=akash&as=akash", **headers)
    assert response.status_code == 401
    assert problem_code(response) == "unauthenticated"
    assert "Akash" not in response.text


def test_ma75_over_https_a_plain_mp_session_cookie_is_never_read() -> None:
    world = World()
    response = world.get(cookie=f"mp_session={world.session()}")
    assert response.status_code == 401
    assert problem_code(response) == "unauthenticated"


def test_ma75_in_stub_mode_over_plain_http_mp_session_is_read_and_the_host_cookie_is_not() -> None:
    world = World(STUB)
    token = world.session("mashu", way=SessionWay.STUB)
    assert world.get(cookie=f"mp_session={token}").json()["me"] == "mashu"
    refused = world.get(cookie=f"{SECURE_SESSION}={token}")
    assert (refused.status_code, problem_code(refused)) == (401, "unauthenticated")


@pytest.mark.parametrize(
    "ended",
    [
        pytest.param({"created_at": NOW - timedelta(days=31), "expires_at": NOW - timedelta(seconds=1)}, id="expired"),
        pytest.param({"last_seen_at": NOW - timedelta(days=8), "idle_until": NOW - timedelta(days=1)}, id="idle"),
        pytest.param({"way": SessionWay.STUB}, id="a-stub-session-on-dev"),
    ],
)
def test_ma75_an_ended_session_is_401_session_ended_and_its_cookie_is_cleared(ended: dict[str, object]) -> None:
    world = World()
    if "last_seen_at" in ended:
        ended = {**ended, "created_at": NOW - timedelta(days=9)}
    response = world.get(cookie=f"{SECURE_SESSION}={world.session(**ended)}")
    assert (response.status_code, problem_code(response)) == (401, "session_ended")
    cleared = morsel(response.headers["set-cookie"])
    assert (cleared.key, cleared.value, cleared["max-age"]) == (SECURE_SESSION, "", "0")
    assert (cleared["path"], cleared["samesite"], cleared["httponly"], cleared["secure"]) == ("/", "strict", True, True)


def test_ma75_a_cookie_no_session_has_is_session_ended_and_cleared() -> None:
    response = World().get(cookie=f"{SECURE_SESSION}={new_token()}")
    assert (response.status_code, problem_code(response)) == (401, "session_ended")
    assert morsel(response.headers["set-cookie"]).key == SECURE_SESSION


def test_ma75_signing_out_everywhere_ends_this_session_through_the_api() -> None:
    world = World()
    token = world.session(created_at=NOW - timedelta(hours=2))
    world.member("akash", session_epoch=NOW - timedelta(hours=1))
    response = world.get(cookie=f"{SECURE_SESSION}={token}")
    assert (response.status_code, problem_code(response)) == (401, "session_ended")


@pytest.mark.parametrize("status", [MemberStatus.LEFT, None], ids=["left", "unlinked"])
def test_ma75_a_member_who_left_or_lost_their_link_is_session_ended(status: MemberStatus | None) -> None:
    world = World()
    token = world.session("mashu")  # mashu is unlinked
    if status is not None:
        world.member("mashu", status=status, **LINKED)
    response = world.get(cookie=f"{SECURE_SESSION}={token}")
    assert (response.status_code, problem_code(response)) == (401, "session_ended")


def test_ma75_in_stub_mode_an_ended_session_clears_mp_session_without_secure() -> None:
    world = World(STUB)
    response = world.get(cookie=f"mp_session={new_token()}")
    cleared = morsel(response.headers["set-cookie"])
    assert (cleared.key, cleared["max-age"], cleared["secure"], cleared["httponly"]) == ("mp_session", "0", "", True)


def test_ma75_a_paused_member_is_403_paused_and_keeps_their_cookie() -> None:
    world = World()
    world.member("akash", status=MemberStatus.PAUSED)
    response = world.get(cookie=f"{SECURE_SESSION}={world.session()}")
    assert (response.status_code, problem_code(response)) == (403, "paused")
    assert "set-cookie" not in response.headers


def test_ma75_a_call_after_an_hour_moves_the_session_on() -> None:
    world = World()
    token = world.session(last_seen_at=NOW - timedelta(hours=2))
    assert world.get(cookie=f"{SECURE_SESSION}={token}").status_code == 200
    held = world.store.sessions[token_hash(token)]
    assert (held.last_seen_at, held.idle_until) == (NOW, NOW + timedelta(days=7))


def test_ma75_session_ended_from_any_route_clears_the_cookie() -> None:
    world = World()

    @world.app.get("/v1/planted")
    async def planted() -> None:
        msg = "planted"
        raise SessionEndedError(msg)

    response = world.get("/v1/planted")
    assert (response.status_code, problem_code(response)) == (401, "session_ended")
    assert morsel(response.headers["set-cookie"]).key == SECURE_SESSION


def test_ma75_who_is_asking_is_never_cached() -> None:
    world = World()
    for response in (world.get(), world.get(cookie=f"{SECURE_SESSION}={world.session()}")):
        assert response.headers["cache-control"] == "no-store"


# ---------- api/cookies.py ----------


def request_with(cookie: str) -> Request:
    return Request({"type": "http", "method": "GET", "path": "/", "headers": [(b"cookie", cookie.encode())]})


def set_cookies(response: Response) -> list[Morsel[str]]:
    return [morsel(h) for h in response.headers.getlist("set-cookie")]


def test_ma75_the_session_cookie_is_host_prefixed_secure_strict_and_lives_session_days() -> None:
    response, token = Response(), new_token()
    cookies.set_session(response, Settings(environment="dev", version="0", session_days=20, session_idle_days=7), token)
    (c,) = set_cookies(response)
    assert (c.key, c.value, c["max-age"], c["path"], c["domain"]) == (SECURE_SESSION, token, "1728000", "/", "")
    assert (c["secure"], c["httponly"], c["samesite"]) == (True, True, "strict")


def test_ma75_the_pre_auth_cookie_lives_ten_minutes_and_clears() -> None:
    response, token = Response(), new_token()
    cookies.set_pre(response, DEV, token)
    cookies.clear_pre(response, DEV)
    made, cleared = set_cookies(response)
    assert (made.key, made.value, made["max-age"], made["secure"], made["samesite"]) == (
        "__Host-mp_pre",
        token,
        "600",
        True,
        "strict",
    )
    assert (cleared.key, cleared.value, cleared["max-age"], cleared["secure"]) == ("__Host-mp_pre", "", "0", True)


def test_ma75_over_plain_http_both_cookies_drop_the_prefix_and_secure_alone() -> None:
    response = Response()
    cookies.set_session(response, STUB, new_token())
    cookies.set_pre(response, STUB, new_token())
    cookies.clear_session(response, STUB)
    assert [(c.key, c["secure"], c["httponly"], c["samesite"]) for c in set_cookies(response)] == [
        ("mp_session", "", True, "strict"),
        ("mp_pre", "", True, "strict"),
        ("mp_session", "", True, "strict"),
    ]


def test_ma75_each_cookie_is_read_by_its_configured_name_alone() -> None:
    session, pre = new_token(), new_token()
    both = request_with(f"mp_session=a; mp_pre=b; {SECURE_SESSION}={session}; __Host-mp_pre={pre}")
    assert (cookies.read_session(both, DEV), cookies.read_pre(both, DEV)) == (session, pre)
    assert (cookies.read_session(both, STUB), cookies.read_pre(both, STUB)) == ("a", "b")
    assert cookies.read_session(request_with(f"{SECURE_SESSION}="), DEV) is None
    assert cookies.read_pre(request_with("other=1"), DEV) is None


@pytest.mark.parametrize(
    "value",
    ["", "a" * 42, "a" * 44, "a" * 42 + "=", "a" * 42 + ";", "a" * 42 + " ", "a" * 42 + "+"],
    ids=["empty", "short", "long", "padded", "semicolon", "space", "not-url-safe"],
)
def test_ma75_a_cookie_is_set_only_to_a_token_as_identity_secrets_makes_it(value: str) -> None:
    for setter in (cookies.set_session, cookies.set_pre):
        with pytest.raises(ValueError, match="43 characters"):
            setter(Response(), DEV, value)
