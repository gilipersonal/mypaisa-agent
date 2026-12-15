"""MA-185, MA-172, MA-416: the `/v1/auth` routes (docs/backend/auth-design.md §5.1, the contract), over the shipped
app with a container of fakes, as the web app calls them: from its own origin, in JSON, with the cookies the api sets.

Each route answers §5.1's body and code; each refusal of §3.8 reaches the page as its problem `code`; the session and
pre-auth cookies are `__Host-`, HttpOnly, Secure, SameSite=Strict on `/`, and the session's value never appears in a
body. A session made here is the one `CurrentMember` reads on every other route. `/docs` and `/openapi.json` are
served on the laptop alone. Every person here is made up."""

import dataclasses
from collections.abc import Iterator
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any

import boto3
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from mypaisa_agent.api.app import create_app
from mypaisa_agent.api.container import Container, build_container
from mypaisa_agent.core.config import Settings
from mypaisa_agent.core.errors import SignInUnavailableError
from mypaisa_agent.domain.identity import CLAIM_FOR, FRESH_SIGN_IN_FOR, Claim
from mypaisa_agent.domain.members import Member, MemberStatus, Role
from mypaisa_agent.domain.system import SystemActor
from mypaisa_agent.gateways.cognito import CognitoAdmin, CognitoGateway
from mypaisa_agent.gateways.google_keys import GoogleKeys
from mypaisa_agent.gateways.ssm import SsmBrokerKey
from mypaisa_agent.identity.secrets import new_token, token_hash
from mypaisa_agent.registry.identity import (
    DynamoClaimStore,
    DynamoIdentityIndex,
    DynamoPasskeyStore,
    DynamoPreAuthStore,
    DynamoSessionStore,
)
from mypaisa_agent.registry.records import DynamoUnitOfWork
from mypaisa_agent.services.records import RecordWriteService
from tests.fakes import (
    FAKE_GOOGLE_CLIENT_ID,
    FAKE_ORIGIN,
    FAKE_RP_ID,
    CountingIds,
    FakeDynamoClient,
    FakeKinds,
    FakeMembers,
    FakeRates,
    FakeRecords,
    FakeSettings,
    FakeStore,
    FakeUnitOfWork,
    FixedClock,
    SignInWorld,
    SoftAuthenticator,
    sign_in_fakes,
)

NOW = datetime(2026, 12, 14, 9, 0, tzinfo=UTC)
PID = "demo"
AKASH_SUB = "104857600123456789012"
MANI_SUB = "204857600123456789012"
MANI_EMAIL = "mani@example.com"
SETTINGS = Settings(
    environment="local",
    version="0.0.0-test",
    web_origin=FAKE_ORIGIN,
    passkey_rp_id=FAKE_RP_ID,
    google_web_client_id=FAKE_GOOGLE_CLIENT_ID,
)
JSON_FROM_HOME = {"Origin": FAKE_ORIGIN}

type Response = Any  # starlette's TestClient answers httpx2's Response, which this project does not import
SESSION = "__Host-mp_session"
PRE = "__Host-mp_pre"


@dataclass
class Door:
    world: SignInWorld
    app: FastAPI
    client: TestClient

    @property
    def store(self) -> FakeStore:
        return self.world.store

    def post(self, path: str, body: object) -> Response:
        return self.client.post(path, json=body, headers=JSON_FROM_HOME)

    def google(self, sub: str = AKASH_SUB, *, claim: str | None = None, email: str | None = None) -> Response:
        nonce = self.post("/v1/auth/nonce", {"purpose": "google_sign_in" if claim is None else "claim"})
        assert nonce.status_code == 200, nonce.text
        token = self.world.google.token(sub=sub, nonce=nonce.json()["nonce"], now=self.world.clock.at, email=email)
        body: dict[str, str] = {"id_token": token} if claim is None else {"id_token": token, "claim": claim}
        return self.post("/v1/auth/google", body)

    def claim(self, member_id: str = "mani", email: str = MANI_EMAIL) -> str:
        token = new_token()
        store, clock = self.world.store, self.world.clock
        writes = RecordWriteService(
            kinds=FakeKinds(store),
            records=FakeRecords(store),
            members=FakeMembers(store),
            uow=FakeUnitOfWork(store),
            clock=clock,
            ids=CountingIds(),
        )
        made = Claim(
            token_hash=token_hash(token),
            portfolio_id=PID,
            member_id=member_id,
            email=email,
            created_by="system:migration",
            created_at=clock.at,
            expires_at=clock.at + CLAIM_FOR,
        )
        self.client.portal.call(writes.make_claim, SystemActor(portfolio_id=PID), made, f"claim-{token[:8]}")  # pyright: ignore[reportOptionalMemberAccess]
        return token


def container_for(world: SignInWorld, *, broker: bool = True) -> Container:
    store = world.store
    return Container(
        records=FakeRecords(store),
        kinds=FakeKinds(store),
        members=FakeMembers(store),
        household=FakeSettings(store),
        rates=FakeRates(store),
        clock=world.clock,
        **sign_in_fakes(store, world.keys),
        broker=world.broker if broker else None,
        broker_key=world.broker_key if broker else None,
        identity_admin=world.admin if broker else None,
    )


@pytest.fixture
def door() -> Iterator[Door]:
    world = SignInWorld(FakeStore(), FixedClock(NOW))
    world.linked(PID, Member(member_id="akash", role=Role.OWNER, display_name="Akash"), AKASH_SUB)
    world.store.add_member(PID, Member(member_id="mani", role=Role.MEMBER, display_name="Mani"))
    app = create_app(SETTINGS, container_for(world))
    with TestClient(app, base_url=FAKE_ORIGIN) as client:
        yield Door(world, app, client)


def set_cookie(response: Response, name: str) -> str:
    (header,) = [h for h in response.headers.get_list("set-cookie") if h.startswith(f"{name}=")]
    return header


def problem(response: Response) -> str:
    assert response.headers["content-type"] == "application/problem+json", response.text
    code: str = response.json()["type"].removeprefix("about:blank#")
    return code


# ---------- GET /v1/auth/config and POST /v1/auth/nonce ----------


def test_ma185_config_names_google_and_a_passkey_and_the_web_client_id(door: Door) -> None:
    response = door.client.get("/v1/auth/config")
    assert response.status_code == 200
    assert response.json() == {"providers": ["google", "passkey"], "google_client_id": FAKE_GOOGLE_CLIENT_ID}


def test_ma185_with_no_broker_the_sign_in_routes_answer_503() -> None:
    world = SignInWorld(FakeStore(), FixedClock(NOW))
    app = create_app(SETTINGS, container_for(world, broker=False))
    with TestClient(app, base_url=FAKE_ORIGIN) as client:
        answers = [
            client.get("/v1/auth/config"),
            client.post("/v1/auth/nonce", json={"purpose": "google_sign_in"}, headers=JSON_FROM_HOME),
            client.post("/v1/auth/google", json={"id_token": "x.y.z"}, headers=JSON_FROM_HOME),
            client.post("/v1/auth/claims/peek", json={"token": new_token()}, headers=JSON_FROM_HOME),
            client.post("/v1/auth/passkey/options", json={}, headers=JSON_FROM_HOME),
            client.post("/v1/auth/passkey", json={"credential": {}}, headers=JSON_FROM_HOME),
        ]
    assert [(a.status_code, problem(a)) for a in answers] == [(503, "sign_in_unavailable")] * len(answers)


def test_ma185_a_nonce_sets_the_pre_auth_cookie_for_10_minutes(door: Door) -> None:
    response = door.post("/v1/auth/nonce", {"purpose": "claim"})
    assert response.status_code == 200
    assert set(response.json()) == {"nonce"}
    cookie = set_cookie(response, PRE).lower()
    for part in ("httponly", "secure", "samesite=strict", "path=/", "max-age=600"):
        assert part in cookie


@pytest.mark.parametrize(("body", "status"), [({"purpose": "passkey_sign_in"}, 400), ({"purpose": 1}, 422), ({}, 422)])
def test_ma185_a_nonce_for_anything_but_google_or_a_claim_is_refused(door: Door, body: object, status: int) -> None:
    response = door.post("/v1/auth/nonce", body)
    assert response.status_code == status
    assert problem(response) == ("invalid" if status == 400 else "invalid_request")


def test_ma185_a_write_from_another_origin_or_not_json_is_refused(door: Door) -> None:
    elsewhere = door.client.post(
        "/v1/auth/nonce", json={"purpose": "claim"}, headers={"Origin": "https://dev.mypaisapp.com"}
    )
    assert (elsewhere.status_code, problem(elsewhere)) == (403, "origin_refused")
    form = door.client.post("/v1/auth/sign-out", data={"everywhere": "true"}, headers=JSON_FROM_HOME)
    assert (form.status_code, problem(form)) == (415, "unsupported_media")


# ---------- POST /v1/auth/google ----------


def test_ma185_google_signs_in_sets_the_session_and_clears_the_pre_auth_cookie(door: Door) -> None:
    response = door.google()
    assert response.status_code == 200, response.text
    assert response.json() == {"me": {"id": "akash", "name": "Akash", "role": "owner"}}
    session = set_cookie(response, SESSION).lower()
    for part in ("httponly", "secure", "samesite=strict", "path=/", "max-age=2592000"):
        assert part in session
    assert "max-age=0" in set_cookie(response, PRE).lower()
    (made,) = door.store.sessions.values()
    token = response.cookies[SESSION]
    assert made.session_hash == token_hash(token)
    assert token not in response.text
    members = door.client.get("/v1/members")  # the same session is who is asking everywhere else
    assert members.status_code == 200, members.text
    assert members.json()["me"] == "akash"


def test_ma185_an_account_linked_to_no_one_is_401_not_linked(door: Door) -> None:
    response = door.google(MANI_SUB)
    assert (response.status_code, problem(response)) == (401, "not_linked")
    assert SESSION not in response.cookies


def test_ma185_a_token_without_this_browsers_nonce_is_401_proof_refused(door: Door) -> None:
    door.post("/v1/auth/nonce", {"purpose": "google_sign_in"})
    token = door.world.google.token(sub=AKASH_SUB, nonce=new_token(), now=NOW)
    response = door.post("/v1/auth/google", {"id_token": token})
    assert (response.status_code, problem(response)) == (401, "proof_refused")


def test_ma185_a_paused_member_is_403_paused(door: Door) -> None:
    akash = door.store.of(PID).members["akash"]
    door.store.add_member(PID, akash.model_copy(update={"status": MemberStatus.PAUSED}))
    response = door.google()
    assert (response.status_code, problem(response)) == (403, "paused")


def test_ma185_cognito_out_of_reach_is_503(door: Door) -> None:
    door.world.broker.fails = SignInUnavailableError("Cognito is out of reach.")
    response = door.google()
    assert (response.status_code, problem(response)) == (503, "sign_in_unavailable")


def test_ma185_an_unknown_body_field_is_refused(door: Door) -> None:
    response = door.post("/v1/auth/google", {"id_token": "x.y.z", "member": "akash"})
    assert (response.status_code, problem(response)) == (422, "invalid_request")


# ---------- the claim (§3.2) ----------


def test_ma416_a_claim_is_peeked_then_redeemed(door: Door) -> None:
    token = door.claim()
    peek = door.post("/v1/auth/claims/peek", {"token": token})
    assert peek.status_code == 200
    assert peek.json() == {
        "member_name": "Mani",
        "login_hint": MANI_EMAIL,
        "expires_at": (NOW + CLAIM_FOR).isoformat().replace("+00:00", "Z"),
        "owner_name": "Akash",
    }
    response = door.google(MANI_SUB, claim=token, email=MANI_EMAIL)
    assert response.status_code == 200, response.text
    assert response.json() == {"me": {"id": "mani", "name": "Mani", "role": "member"}}
    used = door.post("/v1/auth/claims/peek", {"token": token})
    assert (used.status_code, problem(used)) == (410, "claim_used")


def test_ma416_each_claim_refusal_reaches_the_page_as_its_code(door: Door) -> None:
    unknown = door.post("/v1/auth/claims/peek", {"token": new_token()})
    assert (unknown.status_code, problem(unknown)) == (404, "claim_unknown")
    token = door.claim()
    wrong = door.google(MANI_SUB, claim=token, email="someone@example.com")
    assert (wrong.status_code, problem(wrong)) == (403, "claim_wrong_account")
    taken = door.google(AKASH_SUB, claim=token, email=MANI_EMAIL)
    assert (taken.status_code, problem(taken)) == (409, "already_linked")
    door.world.clock.tick(CLAIM_FOR)
    expired = door.google(MANI_SUB, claim=token, email=MANI_EMAIL)
    assert (expired.status_code, problem(expired)) == (410, "claim_expired")


def test_ma416_a_claim_for_a_member_already_linked_is_409(door: Door) -> None:
    token = door.claim()
    mani = door.store.of(PID).members["mani"]
    update = {"google_sub": "304857600123456789012", "cognito_username": "g_" + "c" * 32, "linked_at": NOW}
    door.store.add_member(PID, mani.model_copy(update=update))
    response = door.google(MANI_SUB, claim=token, email=MANI_EMAIL)
    assert (response.status_code, problem(response)) == (409, "member_already_linked")


# ---------- passkeys (§3.3, §3.4) ----------


def test_ma185_a_passkey_is_added_then_signs_in(door: Door) -> None:
    assert door.google().status_code == 200
    options = door.post("/v1/auth/passkey/register/options", {})
    assert options.status_code == 200, options.text
    created = options.json()
    assert created["rp"] == {"name": "MyPaisa", "id": FAKE_RP_ID}
    assert created["authenticatorSelection"] == {
        "residentKey": "required",
        "requireResidentKey": True,
        "userVerification": "required",
    }
    assert [p["alg"] for p in created["pubKeyCredParams"]] == [-7, -257]
    assert (created["attestation"], created["timeout"]) == ("none", 120000)
    assert "max-age=600" in set_cookie(options, PRE).lower()
    device = SoftAuthenticator(FAKE_ORIGIN)
    added = door.post("/v1/auth/passkey/register", {"credential": device.register(created)})
    assert (added.status_code, added.json()) == (201, {"passkeys": 1})
    door.client.cookies.clear()  # another visit, signed out
    request = door.post("/v1/auth/passkey/options", {})
    assert request.status_code == 200
    asked = request.json()
    assert (asked["rpId"], asked["allowCredentials"], asked["userVerification"]) == (FAKE_RP_ID, [], "required")
    signed = door.post("/v1/auth/passkey", {"credential": device.assertion(asked)})
    assert signed.status_code == 200, signed.text
    assert signed.json() == {"me": {"id": "akash", "name": "Akash", "role": "owner"}}
    assert SESSION in signed.cookies


def test_ma185_adding_a_passkey_needs_a_session(door: Door) -> None:
    response = door.post("/v1/auth/passkey/register/options", {})
    assert (response.status_code, problem(response)) == (401, "unauthenticated")


def test_ma185_adding_a_passkey_needs_a_session_made_in_the_last_10_minutes(door: Door) -> None:
    door.google()
    door.world.clock.tick(FRESH_SIGN_IN_FOR + timedelta(seconds=1))
    response = door.post("/v1/auth/passkey/register/options", {})
    assert (response.status_code, problem(response)) == (401, "sign_in_again")


def test_ma185_a_registration_that_does_not_hold_is_400_and_a_known_one_409(door: Door) -> None:
    door.google()
    device = SoftAuthenticator(FAKE_ORIGIN)
    created = door.post("/v1/auth/passkey/register/options", {}).json()
    wrong = door.post(
        "/v1/auth/passkey/register",
        {"credential": device.register(created, origin="https://dashboard-dev.mypaisapp.com")},
    )
    assert (wrong.status_code, problem(wrong)) == (400, "proof_refused")
    created = door.post("/v1/auth/passkey/register/options", {}).json()
    first = door.post("/v1/auth/passkey/register", {"credential": device.register(created)})
    assert first.status_code == 201
    created = door.post("/v1/auth/passkey/register/options", {}).json()
    again = door.post("/v1/auth/passkey/register", {"credential": device.register(created)})
    assert (again.status_code, problem(again)) == (409, "passkey_known")


def test_ma185_a_passkey_this_database_does_not_know_is_401_not_linked(door: Door) -> None:
    asked = door.post("/v1/auth/passkey/options", {}).json()
    stranger = SoftAuthenticator(FAKE_ORIGIN, user_handle="A" * 43)
    response = door.post("/v1/auth/passkey", {"credential": stranger.assertion(asked)})
    assert (response.status_code, problem(response)) == (401, "not_linked")


# ---------- signing out (§3.6, §3.7) ----------


def test_ma172_signing_out_is_204_and_clears_the_session_cookie(door: Door) -> None:
    door.google()
    response = door.post("/v1/auth/sign-out", {"everywhere": False})
    assert response.status_code == 204
    assert response.content == b""
    assert "max-age=0" in set_cookie(response, SESSION).lower()
    assert door.store.sessions == {}
    assert door.client.get("/v1/members").status_code == 401


def test_ma172_signing_out_with_no_session_is_still_204(door: Door) -> None:
    response = door.post("/v1/auth/sign-out", {"everywhere": True})
    assert response.status_code == 204
    assert "max-age=0" in set_cookie(response, SESSION).lower()


def test_ma172_signing_out_everywhere_ends_the_other_browsers_session(door: Door) -> None:
    door.google()
    other = door.client.cookies[SESSION]
    door.client.cookies.clear()
    door.google()
    assert door.post("/v1/auth/sign-out", {"everywhere": True}).status_code == 204
    door.client.cookies.set(SESSION, other)
    response = door.client.get("/v1/members")
    assert (response.status_code, problem(response)) == (401, "session_ended")


# ---------- the docs (§5.1, [S4]) ----------


@pytest.mark.parametrize(("environment", "served"), [("local", True), ("dev", False), ("prod", False)])
def test_ma185_the_docs_and_the_schema_are_served_on_the_laptop_alone(environment: str, *, served: bool) -> None:
    world = SignInWorld(FakeStore(), FixedClock(NOW))
    settings = Settings.model_validate({"environment": environment})
    with TestClient(create_app(settings, container_for(world)), base_url=FAKE_ORIGIN) as client:
        answers = (client.get("/docs").status_code, client.get("/openapi.json").status_code)
    assert answers == ((200, 200) if served else (404, 404))


# ---------- the composition root's sign-in (auth-design §5.6, §6.2) ----------


@pytest.fixture
def no_profile(monkeypatch: pytest.MonkeyPatch) -> None:
    """No credential file or profile of the laptop's is read while the composition root makes its clients."""
    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "testing")
    monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "testing")
    monkeypatch.setenv("AWS_CONFIG_FILE", "/dev/null")
    monkeypatch.setenv("AWS_SHARED_CREDENTIALS_FILE", "/dev/null")
    for name in ("AWS_PROFILE", "AWS_ENDPOINT_URL", "AWS_SESSION_TOKEN"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setattr(boto3, "DEFAULT_SESSION", None)


COGNITO = {
    "cognito_pool_id": "us-east-1_LocalPool1",
    "cognito_web_client_id": "localwebclient1",
    "broker_key_param": "/mypaisa-agent/dev/auth/local_broker_key",
}


@pytest.mark.usefixtures("no_profile")
def test_ma185_with_no_pool_named_the_container_has_the_tables_ports_and_no_cognito() -> None:
    client = FakeDynamoClient()
    built = build_container(Settings(environment="local"), dynamodb=client)  # pyright: ignore[reportArgumentType]
    assert isinstance(built.uow, DynamoUnitOfWork)
    assert isinstance(built.identities, DynamoIdentityIndex)
    assert isinstance(built.preauth, DynamoPreAuthStore)
    assert isinstance(built.sessions, DynamoSessionStore)
    assert isinstance(built.passkeys, DynamoPasskeyStore)
    assert isinstance(built.claims, DynamoClaimStore)
    assert isinstance(built.google_keys, GoogleKeys)
    assert (built.broker, built.broker_key, built.identity_admin, built.on_start) == (None, None, None, ())
    assert client.calls == []


@pytest.mark.usefixtures("no_profile")
def test_ma185_on_the_laptop_cognito_is_wired_with_its_admin_calls_and_two_start_steps() -> None:
    built = build_container(Settings.model_validate({"environment": "local", **COGNITO}), dynamodb=FakeDynamoClient())  # pyright: ignore[reportArgumentType]
    assert isinstance(built.broker, CognitoGateway)
    assert isinstance(built.broker_key, SsmBrokerKey)
    assert isinstance(built.identity_admin, CognitoAdmin)
    assert built.on_start == (built.broker_key.load, built.identity_admin.check_caller)
    assert not built.broker_key.loaded  # nothing is read while the container is built


@pytest.mark.usefixtures("no_profile")
@pytest.mark.parametrize("environment", ["dev", "prod"])
def test_ma266_on_dev_and_prod_the_admin_calls_run_as_the_lambdas_own_role_with_no_caller_check(
    environment: str,
) -> None:
    """MA-266 (§7 step 4): a claim works on dev, its admin calls made as the api Lambda's own role, which IAM holds to
    its own pool; only the laptop checks who it runs as."""
    settings = Settings.model_validate(
        {"environment": environment, **COGNITO, "broker_key_param": f"/mypaisa-agent/{environment}/auth/broker_key"}
    )
    built = build_container(settings, dynamodb=FakeDynamoClient())  # pyright: ignore[reportArgumentType]
    assert isinstance(built.broker, CognitoGateway)
    assert isinstance(built.broker_key, SsmBrokerKey)
    assert isinstance(built.identity_admin, CognitoAdmin)
    assert repr(built.identity_admin) == f"CognitoAdmin(pool_id={COGNITO['cognito_pool_id']!r}, role_name=None)"
    assert built.on_start == (built.broker_key.load,)  # the key alone: no caller check
    assert not built.broker_key.loaded


@pytest.mark.usefixtures("no_profile")
def test_ma266_on_dev_with_no_pool_named_there_are_no_admin_calls() -> None:
    built = build_container(Settings(environment="dev"), dynamodb=FakeDynamoClient())  # pyright: ignore[reportArgumentType]
    assert (built.broker, built.broker_key, built.identity_admin, built.on_start) == (None, None, None, ())


@pytest.mark.usefixtures("no_profile")
@pytest.mark.parametrize("left_out", list(COGNITO))
def test_ma266_on_dev_cognito_half_named_stops_the_container_too(left_out: str) -> None:
    named = {k: v for k, v in COGNITO.items() if k != left_out}
    if "broker_key_param" in named:
        named["broker_key_param"] = "/mypaisa-agent/dev/auth/broker_key"
    with pytest.raises(ValueError, match="set together"):
        build_container(Settings.model_validate({"environment": "dev", **named}), dynamodb=FakeDynamoClient())  # pyright: ignore[reportArgumentType]


@pytest.mark.parametrize("left_out", list(COGNITO))
def test_ma185_cognito_half_named_stops_the_container(left_out: str) -> None:
    named = {k: v for k, v in COGNITO.items() if k != left_out}
    with pytest.raises(ValueError, match="set together"):
        build_container(Settings.model_validate({"environment": "local", **named}), dynamodb=FakeDynamoClient())  # pyright: ignore[reportArgumentType]


def test_ma185_the_start_steps_run_once_in_order_as_the_app_starts() -> None:
    world = SignInWorld(FakeStore(), FixedClock(NOW))
    ran: list[str] = []

    async def first() -> None:
        ran.append("key")

    async def second() -> None:
        ran.append("caller")

    container = dataclasses.replace(container_for(world), on_start=(first, second))
    app = create_app(SETTINGS, container)
    assert ran == []
    with TestClient(app, base_url=FAKE_ORIGIN) as client:
        client.get("/v1/auth/config")
        client.get("/v1/auth/config")
    assert ran == ["key", "caller"]


def test_ma185_a_start_step_that_fails_stops_the_app_starting() -> None:
    world = SignInWorld(FakeStore(), FixedClock(NOW))

    async def unreadable() -> None:
        msg = "The broker key cannot be read just now: sign-in is not available."
        raise SignInUnavailableError(msg)

    app = create_app(SETTINGS, dataclasses.replace(container_for(world), on_start=(unreadable,)))
    with pytest.raises(SignInUnavailableError), TestClient(app, base_url=FAKE_ORIGIN):
        pass
