"""MA-185: Cognito's gateway (docs/backend/auth-design.md §3.1 steps 8 and 9, §3.2 step 7, §6.2).

The broker's public calls: InitiateAuth with CUSTOM_AUTH gives back Cognito's session and C; RespondToAuthChallenge
sends the answer as `identity/broker.py` writes it; RevokeToken ends the refresh token. The admin calls:
AdminCreateUser with the anchor and SUPPRESS, AdminSetUserPassword permanent, AdminGetUser reading back a user made
before, accepted only with this anchor. Every Cognito error is read as the port names it: a refusal is
`ProofRefusedError`, an unknown user `NotLinkedError`, throttling, Cognito out of reach, expired credentials and a
pool not set up `SignInUnavailableError`; an error with no reason to come is raised as it came. The admin calls run
only as the local api role, in dev's account: any other caller is refused before an admin call is made. No test
reaches AWS: every call is botocore's Stubber, or a canned HTTP answer handed to botocore before it sends. Every
value here is made up."""

import base64
import json
import logging
from collections.abc import Callable, Iterator
from typing import cast

import boto3
import pytest
from botocore.awsrequest import AWSPreparedRequest, AWSResponse, HTTPHeaders
from botocore.client import BaseClient
from botocore.exceptions import ClientError, EndpointConnectionError, NoCredentialsError, ReadTimeoutError
from botocore.stub import ANY, Stubber
from mypy_boto3_cognito_idp import CognitoIdentityProviderClient
from mypy_boto3_sts import STSClient
from pydantic import SecretStr

from mypaisa_agent.core.errors import NotLinkedError, ProofRefusedError, SignInUnavailableError
from mypaisa_agent.domain.identity import Anchor, BrokerAnswer, BrokerChallenge, Provider
from mypaisa_agent.gateways import cognito
from mypaisa_agent.gateways.cognito import CognitoAdmin, CognitoGateway
from mypaisa_agent.identity import broker
from mypaisa_agent.identity.secrets import PASSWORD_LENGTH
from mypaisa_agent.repositories.identity import CognitoBroker, IdentityAdmin

pytestmark = pytest.mark.anyio

POOL = "us-east-1_TestPool1"
CLIENT = "3abcdefghij0123456789klmno"
USERNAME = "g_0123456789abcdef0123456789abcdef"
SUB = "100000000000000000001"
OTHER_SUB = "100000000000000000002"
C = "C0123456789abcdefghijklmnopqrstuvwxyzABCDEF"
SESSION = "cognito-session-AYABeD0123456789"
MAC = bytes(range(32))
ID_TOKEN, ACCESS_TOKEN, REFRESH_TOKEN = "eyJ.id-token.sig", "eyJ.access-token.sig", "eyJ.refresh-token.sig"
PASSWORD = "Aa1!" + "x" * 124
ACCOUNT = cognito.DEV_ACCOUNT_ID
ROLE_ARN = f"arn:aws:sts::{ACCOUNT}:assumed-role/mypaisa-dev-local-api/arun-cli-1700000000"
GOOGLE = Anchor(provider=Provider.GOOGLE, subject=SUB)


@pytest.fixture(autouse=True)
def no_profile(monkeypatch: pytest.MonkeyPatch) -> None:
    """No credential file or profile of the laptop's is read: the chain finds this dummy pair first."""
    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "testing")
    monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "testing")
    monkeypatch.setenv("AWS_DEFAULT_REGION", "us-east-1")
    monkeypatch.setenv("AWS_CONFIG_FILE", "/dev/null")
    monkeypatch.setenv("AWS_SHARED_CREDENTIALS_FILE", "/dev/null")
    for name in ("AWS_PROFILE", "AWS_ENDPOINT_URL", "AWS_SESSION_TOKEN"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setattr(boto3, "DEFAULT_SESSION", None)


@pytest.fixture(autouse=True)
def quiet_loggers_put_back() -> Iterator[None]:
    """Making a gateway sets botocore's and urllib3's loggers for the whole process: put them back after."""
    held = {name: logging.getLogger(name).level for name in ("botocore", "urllib3")}
    yield
    for name, level in held.items():
        logging.getLogger(name).setLevel(level)


def idp() -> CognitoIdentityProviderClient:
    return boto3.client("cognito-idp", region_name="us-east-1")  # pyright: ignore[reportUnknownMemberType]


def sts_client() -> STSClient:
    return boto3.client("sts", region_name="us-east-1")  # pyright: ignore[reportUnknownMemberType]


def stubbed[T: BaseClient](client: T) -> tuple[T, Stubber]:
    stubber = Stubber(client)
    stubber.activate()
    return client, stubber


def gateway() -> tuple[CognitoGateway, Stubber]:
    client, stubber = stubbed(idp())
    return CognitoGateway(client, pool_id=POOL, client_id=CLIENT), stubber


def challenge(**changes: str) -> BrokerChallenge:
    fields = {"pool_id": POOL, "client_id": CLIENT, "username": USERNAME, "challenge": C, **changes}
    return BrokerChallenge.model_validate({**fields, "session": SecretStr(SESSION)})


def answer() -> BrokerAnswer:
    return BrokerAnswer(provider=Provider.GOOGLE, subject=SUB, mac=MAC)


START_PARAMS = {"AuthFlow": "CUSTOM_AUTH", "ClientId": CLIENT, "AuthParameters": {"USERNAME": USERNAME}}
ANSWER_TEXT = broker.answer_text(provider="google", subject=SUB, mac=MAC)
ANSWER_PARAMS = {
    "ClientId": CLIENT,
    "ChallengeName": "CUSTOM_CHALLENGE",
    "Session": SESSION,
    "ChallengeResponses": {"USERNAME": USERNAME, "ANSWER": ANSWER_TEXT},
}
TOKENS = {"AuthenticationResult": {"IdToken": ID_TOKEN, "AccessToken": ACCESS_TOKEN, "RefreshToken": REFRESH_TOKEN}}
CUSTOM = {
    "ChallengeName": "CUSTOM_CHALLENGE",
    "Session": SESSION,
    "ChallengeParameters": {"c": C, "USERNAME": USERNAME},
}


def test_the_gateways_meet_their_ports() -> None:
    broker_port: CognitoBroker = gateway()[0]
    admin_port: IdentityAdmin = CognitoAdmin(idp(), sts_client(), pool_id=POOL)
    assert broker_port is not None
    assert admin_port is not None


# ---------- the broker: InitiateAuth, RespondToAuthChallenge, RevokeToken ----------


async def test_start_asks_for_custom_auth_and_returns_the_session_and_c() -> None:
    g, stubber = gateway()
    stubber.add_response("initiate_auth", CUSTOM, START_PARAMS)
    made = await g.start(USERNAME)
    assert (made.pool_id, made.client_id, made.username, made.challenge) == (POOL, CLIENT, USERNAME, C)
    assert made.session.get_secret_value() == SESSION
    assert SESSION not in repr(made)
    stubber.assert_no_pending_responses()


@pytest.mark.parametrize(
    "response",
    [
        pytest.param(TOKENS, id="tokens-with-no-challenge"),
        pytest.param({**CUSTOM, "ChallengeName": "PASSWORD_VERIFIER"}, id="another-challenge"),
        pytest.param({**CUSTOM, "ChallengeParameters": {"USERNAME": USERNAME}}, id="no-c"),
        pytest.param({**CUSTOM, "ChallengeParameters": {"c": "short"}}, id="c-not-32-bytes"),
        pytest.param({"ChallengeName": "CUSTOM_CHALLENGE", "ChallengeParameters": {"c": C}}, id="no-session"),
    ],
)
async def test_a_start_cognito_answers_unlike_the_broker_is_not_set_up(response: dict[str, object]) -> None:
    g, stubber = gateway()
    stubber.add_response("initiate_auth", response, START_PARAMS)
    with pytest.raises(SignInUnavailableError):
        await g.start(USERNAME)


async def test_answer_sends_the_brokers_answer_text_and_returns_the_tokens() -> None:
    g, stubber = gateway()
    stubber.add_response("respond_to_auth_challenge", TOKENS, ANSWER_PARAMS)
    tokens = await g.answer(challenge(), answer())
    assert json.loads(ANSWER_TEXT) == {
        "v": 1,
        "provider": "google",
        "subject": SUB,
        "mac": base64.urlsafe_b64encode(MAC).rstrip(b"=").decode(),
    }
    got = (tokens.id_token, tokens.access_token, tokens.refresh_token)
    assert [t.get_secret_value() for t in got] == [ID_TOKEN, ACCESS_TOKEN, REFRESH_TOKEN]
    assert all(t not in repr(tokens) for t in (ID_TOKEN, ACCESS_TOKEN, REFRESH_TOKEN))
    stubber.assert_no_pending_responses()


async def test_an_answer_to_another_pools_challenge_is_a_fault_here() -> None:
    g, _ = gateway()
    with pytest.raises(ValueError, match="another pool or client"):
        await g.answer(challenge(pool_id="us-east-1_OtherPool2"), answer())


async def test_a_second_challenge_in_place_of_tokens_is_refused() -> None:
    g, stubber = gateway()
    stubber.add_response("respond_to_auth_challenge", CUSTOM, ANSWER_PARAMS)
    with pytest.raises(ProofRefusedError):
        await g.answer(challenge(), answer())


async def test_tokens_with_one_missing_are_not_set_up() -> None:
    g, stubber = gateway()
    result = {"AuthenticationResult": {"IdToken": ID_TOKEN, "AccessToken": ACCESS_TOKEN}}
    stubber.add_response("respond_to_auth_challenge", result, ANSWER_PARAMS)
    with pytest.raises(SignInUnavailableError):
        await g.answer(challenge(), answer())


@pytest.mark.parametrize(
    ("code", "raised"),
    [
        ("NotAuthorizedException", ProofRefusedError),
        ("CodeMismatchException", ProofRefusedError),
        ("ExpiredCodeException", ProofRefusedError),
        ("UserNotConfirmedException", ProofRefusedError),
        ("UserNotFoundException", NotLinkedError),
        ("TooManyRequestsException", SignInUnavailableError),
        ("InternalErrorException", SignInUnavailableError),
        ("ResourceNotFoundException", SignInUnavailableError),
        ("UnexpectedLambdaException", SignInUnavailableError),
        ("InvalidLambdaResponseException", SignInUnavailableError),
        ("UserLambdaValidationException", SignInUnavailableError),
        ("InvalidUserPoolConfigurationException", SignInUnavailableError),
    ],
)
async def test_each_cognito_error_on_the_answer_is_read_as_the_port_names_it(
    code: str, raised: type[Exception]
) -> None:
    g, stubber = gateway()
    stubber.add_client_error("respond_to_auth_challenge", code, "made up", 400, expected_params=ANSWER_PARAMS)
    with pytest.raises(raised) as caught:
        await g.answer(challenge(), answer())
    assert isinstance(caught.value.__cause__, ClientError)


async def test_a_refused_start_is_refused() -> None:
    g, stubber = gateway()
    stubber.add_client_error("initiate_auth", "NotAuthorizedException", "User is disabled.", 400)
    with pytest.raises(ProofRefusedError):
        await g.start(USERNAME)


async def test_an_error_cognito_has_no_reason_to_send_is_raised_as_it_came() -> None:
    g, stubber = gateway()
    stubber.add_client_error("initiate_auth", "InvalidParameterException", "made up", 400)
    with pytest.raises(ClientError):
        await g.start(USERNAME)


async def test_revoke_ends_the_refresh_token_on_the_web_client() -> None:
    g, stubber = gateway()
    stubber.add_response("revoke_token", {}, {"Token": REFRESH_TOKEN, "ClientId": CLIENT})
    await g.revoke(SecretStr(REFRESH_TOKEN))
    stubber.assert_no_pending_responses()


@pytest.mark.parametrize("code", ["UnauthorizedException", "TooManyRequestsException", "UnsupportedOperationException"])
async def test_a_revoke_cognito_will_not_make_is_unavailable(code: str) -> None:
    g, stubber = gateway()
    stubber.add_client_error("revoke_token", code, "made up", 400)
    with pytest.raises(SignInUnavailableError):
        await g.revoke(SecretStr(REFRESH_TOKEN))


class Raising:
    """A client whose every call raises `error`, as botocore does when it cannot reach AWS or find credentials."""

    def __init__(self, error: Exception) -> None:
        self.error = error

    def __getattr__(self, _: str) -> Callable[..., object]:
        def call(**_: object) -> object:
            raise self.error

        return call


@pytest.mark.parametrize(
    ("error", "words"),
    [
        (EndpointConnectionError(endpoint_url="https://cognito-idp.us-east-1.amazonaws.com"), cognito.UNAVAILABLE),
        (ReadTimeoutError(endpoint_url="https://cognito-idp.us-east-1.amazonaws.com"), cognito.UNAVAILABLE),
        (NoCredentialsError(), cognito.CREDENTIALS_EXPIRED),
    ],
)
async def test_cognito_out_of_reach_is_unavailable(error: Exception, words: str) -> None:
    g = CognitoGateway(cast("CognitoIdentityProviderClient", Raising(error)), pool_id=POOL, client_id=CLIENT)
    with pytest.raises(SignInUnavailableError) as caught:
        await g.start(USERNAME)
    assert caught.value.detail == words


def test_the_gateways_repr_names_its_pool_and_client_alone() -> None:
    assert repr(gateway()[0]) == f"CognitoGateway(pool_id={POOL!r}, client_id={CLIENT!r})"


def json_headers() -> HTTPHeaders:
    headers = HTTPHeaders()
    headers["Content-Type"] = "application/x-amz-json-1.1"
    return headers


class Raw:
    """A canned HTTP body, as urllib3's response would stream it to botocore."""

    def __init__(self, body: bytes) -> None:
        self.body = body

    def stream(self, **_: object) -> Iterator[bytes]:
        yield self.body


async def test_no_token_session_or_answer_reaches_a_log_line_even_at_debug(
    caplog: pytest.LogCaptureFixture,
) -> None:
    """botocore logs request and response bodies at DEBUG: the gateway holds its loggers at WARNING, so the answer, the
    session and the tokens Cognito sends back never reach a log, whatever the root logger is set to."""
    client = idp()
    body = json.dumps(TOKENS).encode()

    def respond(request: AWSPreparedRequest, **_: object) -> AWSResponse:
        return AWSResponse(request.url, 200, json_headers(), Raw(body))

    client.meta.events.register("before-send", cast("Callable[..., None]", respond))
    with caplog.at_level(logging.DEBUG):
        logging.getLogger("botocore").setLevel(logging.DEBUG)
        g = CognitoGateway(client, pool_id=POOL, client_id=CLIENT)
        tokens = await g.answer(challenge(), answer())
    assert tokens.refresh_token.get_secret_value() == REFRESH_TOKEN
    assert logging.getLogger("botocore").level == logging.WARNING
    secrets = (ID_TOKEN, ACCESS_TOKEN, REFRESH_TOKEN, SESSION, SUB, ANSWER_TEXT)
    assert [s for s in secrets if s in caplog.text] == []


# ---------- the admin calls: the caller check, then create, confirm or read back ----------


def admin(password: Callable[[], str] | None = None) -> tuple[CognitoAdmin, Stubber, Stubber]:
    client, idp_stub = stubbed(idp())
    sts, sts_stub = stubbed(sts_client())
    made = (
        CognitoAdmin(client, sts, pool_id=POOL)
        if password is None
        else CognitoAdmin(client, sts, pool_id=POOL, password=password)
    )
    return made, idp_stub, sts_stub


def caller(stub: Stubber, arn: str = ROLE_ARN, account: str = ACCOUNT) -> None:
    stub.add_response("get_caller_identity", {"UserId": "AROAEXAMPLE:arun", "Account": account, "Arn": arn}, {})


CREATE_PARAMS = {
    "UserPoolId": POOL,
    "Username": USERNAME,
    "UserAttributes": [{"Name": "custom:google_sub", "Value": SUB}],
    "MessageAction": "SUPPRESS",
}
PASSWORD_PARAMS = {"UserPoolId": POOL, "Username": USERNAME, "Password": PASSWORD, "Permanent": True}
GET_PARAMS = {"UserPoolId": POOL, "Username": USERNAME}


def user(sub: str | None = SUB, status: str = "CONFIRMED") -> dict[str, object]:
    attributes = [{"Name": "sub", "Value": "11111111-2222-3333-4444-555555555555"}]
    if sub is not None:
        attributes.append({"Name": "custom:google_sub", "Value": sub})
    return {"Username": USERNAME, "UserAttributes": attributes, "UserStatus": status, "Enabled": True}


async def test_a_new_user_is_made_with_its_anchor_suppressed_and_confirmed_with_a_permanent_password() -> None:
    a, idp_stub, sts_stub = admin(lambda: PASSWORD)
    caller(sts_stub)
    idp_stub.add_response("admin_create_user", {"User": {"Username": USERNAME}}, CREATE_PARAMS)
    idp_stub.add_response("admin_set_user_password", {}, PASSWORD_PARAMS)
    await a.ensure_user(USERNAME, GOOGLE)
    idp_stub.assert_no_pending_responses()
    sts_stub.assert_no_pending_responses()


async def test_an_apple_anchor_is_set_as_custom_apple_sub() -> None:
    a, idp_stub, sts_stub = admin(lambda: PASSWORD)
    caller(sts_stub)
    apple = Anchor(provider=Provider.APPLE, subject="000123.0123456789abcdef.0123")
    params = {**CREATE_PARAMS, "UserAttributes": [{"Name": "custom:apple_sub", "Value": apple.subject}]}
    idp_stub.add_response("admin_create_user", {"User": {"Username": USERNAME}}, params)
    idp_stub.add_response("admin_set_user_password", {}, PASSWORD_PARAMS)
    await a.ensure_user(USERNAME, apple)
    idp_stub.assert_no_pending_responses()


async def test_the_default_password_is_lane_sevens_random_password_fresh_each_time() -> None:
    a, idp_stub, sts_stub = admin()
    caller(sts_stub)
    sent: list[str] = []

    def capture(params: dict[str, object], **_: object) -> None:
        sent.append(cast("str", params["Password"]))

    idp_stub.client.meta.events.register("provide-client-params.cognito-idp.AdminSetUserPassword", capture)
    for _ in range(2):
        idp_stub.add_response("admin_create_user", {"User": {"Username": USERNAME}}, CREATE_PARAMS)
        idp_stub.add_response("admin_set_user_password", {}, {**PASSWORD_PARAMS, "Password": ANY})
        await a.ensure_user(USERNAME, GOOGLE)
    assert [len(p) for p in sent] == [PASSWORD_LENGTH, PASSWORD_LENGTH]
    assert sent[0] != sent[1]


async def test_a_user_made_before_with_this_anchor_is_accepted_as_it_is() -> None:
    a, idp_stub, sts_stub = admin(lambda: PASSWORD)
    caller(sts_stub)
    idp_stub.add_client_error(
        "admin_create_user", "UsernameExistsException", "exists", 400, expected_params=CREATE_PARAMS
    )
    idp_stub.add_response("admin_get_user", user(), GET_PARAMS)
    await a.ensure_user(USERNAME, GOOGLE)
    idp_stub.assert_no_pending_responses()  # no password set on a confirmed user


async def test_a_user_left_waiting_for_its_password_is_confirmed_now() -> None:
    a, idp_stub, sts_stub = admin(lambda: PASSWORD)
    caller(sts_stub)
    idp_stub.add_client_error("admin_create_user", "UsernameExistsException", "exists", 400)
    idp_stub.add_response("admin_get_user", user(status="FORCE_CHANGE_PASSWORD"), GET_PARAMS)
    idp_stub.add_response("admin_set_user_password", {}, PASSWORD_PARAMS)
    await a.ensure_user(USERNAME, GOOGLE)
    idp_stub.assert_no_pending_responses()


@pytest.mark.parametrize("held", [OTHER_SUB, None])
async def test_a_user_made_before_with_another_anchor_or_none_is_refused(held: str | None) -> None:
    a, idp_stub, sts_stub = admin(lambda: PASSWORD)
    caller(sts_stub)
    idp_stub.add_client_error("admin_create_user", "UsernameExistsException", "exists", 400)
    idp_stub.add_response("admin_get_user", user(sub=held, status="FORCE_CHANGE_PASSWORD"), GET_PARAMS)
    with pytest.raises(ProofRefusedError):
        await a.ensure_user(USERNAME, GOOGLE)
    idp_stub.assert_no_pending_responses()  # and no password is set on it


@pytest.mark.parametrize(
    ("call", "code", "raised"),
    [
        ("admin_create_user", "TooManyRequestsException", SignInUnavailableError),
        ("admin_create_user", "NotAuthorizedException", ProofRefusedError),
        ("admin_create_user", "AccessDeniedException", SignInUnavailableError),
        ("admin_create_user", "InvalidParameterException", ClientError),
        ("admin_get_user", "TooManyRequestsException", SignInUnavailableError),
        ("admin_set_user_password", "InternalErrorException", SignInUnavailableError),
        ("admin_set_user_password", "InvalidPasswordException", ClientError),
    ],
)
async def test_each_admin_error_is_read_as_the_port_names_it(call: str, code: str, raised: type[Exception]) -> None:
    a, idp_stub, sts_stub = admin(lambda: PASSWORD)
    caller(sts_stub)
    if call == "admin_create_user":
        idp_stub.add_client_error(call, code, "made up", 400)
    elif call == "admin_get_user":
        idp_stub.add_client_error("admin_create_user", "UsernameExistsException", "exists", 400)
        idp_stub.add_client_error(call, code, "made up", 400)
    else:
        idp_stub.add_response("admin_create_user", {"User": {"Username": USERNAME}}, CREATE_PARAMS)
        idp_stub.add_client_error(call, code, "made up", 400)
    with pytest.raises(raised):
        await a.ensure_user(USERNAME, GOOGLE)


async def test_an_expired_credential_on_an_admin_call_says_how_to_renew_it() -> None:
    a, idp_stub, sts_stub = admin(lambda: PASSWORD)
    caller(sts_stub)
    idp_stub.add_client_error("admin_create_user", "ExpiredTokenException", "expired", 400)
    with pytest.raises(SignInUnavailableError) as caught:
        await a.ensure_user(USERNAME, GOOGLE)
    assert caught.value.detail == cognito.CREDENTIALS_EXPIRED


async def test_an_admin_call_out_of_reach_is_unavailable() -> None:
    sts, sts_stub = stubbed(sts_client())
    caller(sts_stub)
    unreachable = cast(
        "CognitoIdentityProviderClient", Raising(EndpointConnectionError(endpoint_url="https://cognito-idp"))
    )
    a = CognitoAdmin(unreachable, sts, pool_id=POOL, password=lambda: PASSWORD)
    with pytest.raises(SignInUnavailableError):
        await a.ensure_user(USERNAME, GOOGLE)


async def test_the_caller_is_checked_once_and_not_asked_again() -> None:
    a, idp_stub, sts_stub = admin(lambda: PASSWORD)
    caller(sts_stub)  # one answer only: a second GetCallerIdentity would find none and fail
    for _ in range(2):
        idp_stub.add_response("admin_create_user", {"User": {"Username": USERNAME}}, CREATE_PARAMS)
        idp_stub.add_response("admin_set_user_password", {}, PASSWORD_PARAMS)
        await a.ensure_user(USERNAME, GOOGLE)
    await a.check_caller()
    sts_stub.assert_no_pending_responses()


@pytest.mark.parametrize(
    ("arn", "account"),
    [
        pytest.param(f"arn:aws:iam::{ACCOUNT}:root", ACCOUNT, id="root"),
        pytest.param(f"arn:aws:iam::{ACCOUNT}:user/arun", ACCOUNT, id="a-user"),
        pytest.param(f"arn:aws:sts::{ACCOUNT}:assumed-role/mypaisa-dev-developer/arun", ACCOUNT, id="developer-role"),
        pytest.param(f"arn:aws:sts::{ACCOUNT}:assumed-role/mypaisa-dev-local-api-x/arun", ACCOUNT, id="longer-name"),
        pytest.param(f"arn:aws:sts::{ACCOUNT}:assumed-role/x-mypaisa-dev-local-api/arun", ACCOUNT, id="prefixed-name"),
        pytest.param("arn:aws:sts::111122223333:assumed-role/mypaisa-dev-local-api/arun", "111122223333", id="account"),
        pytest.param(ROLE_ARN, "111122223333", id="account-field-differs"),
        pytest.param(f"arn:aws:sts::{ACCOUNT}:assumed-role/mypaisa-dev-local-api", ACCOUNT, id="no-session"),
        pytest.param(f"arn:aws:iam::{ACCOUNT}:role/mypaisa-dev-local-api", ACCOUNT, id="the-role-not-assumed"),
    ],
)
async def test_a_caller_other_than_the_local_api_role_is_refused_before_any_admin_call(arn: str, account: str) -> None:
    a, idp_stub, sts_stub = admin(lambda: PASSWORD)
    caller(sts_stub, arn=arn, account=account)
    with pytest.raises(SignInUnavailableError, match="mypaisa-dev-local-api"):
        await a.ensure_user(USERNAME, GOOGLE)
    idp_stub.assert_no_pending_responses()  # nothing was queued, and nothing was called: Stubber would have raised
    caller(sts_stub, arn=arn, account=account)
    with pytest.raises(SignInUnavailableError):
        await a.check_caller()  # a refusal is never remembered as a pass


async def test_the_caller_check_names_the_role_it_is_given() -> None:
    client, _ = stubbed(idp())
    sts, sts_stub = stubbed(sts_client())
    a = CognitoAdmin(client, sts, pool_id=POOL, role_name="mypaisa-dev-api", account_id="111122223333")
    caller(sts_stub, arn="arn:aws:sts::111122223333:assumed-role/mypaisa-dev-api/fn", account="111122223333")
    await a.check_caller()
    caller(sts_stub, arn=ROLE_ARN)
    a2 = CognitoAdmin(client, sts, pool_id=POOL, role_name="mypaisa-dev-api", account_id="111122223333")
    with pytest.raises(SignInUnavailableError):
        await a2.check_caller()


@pytest.mark.parametrize("code", ["ExpiredToken", "InvalidClientTokenId", "AccessDenied"])
async def test_sts_refusing_the_credentials_is_unavailable(code: str) -> None:
    a, _, sts_stub = admin(lambda: PASSWORD)
    sts_stub.add_client_error("get_caller_identity", code, "made up", 403)
    with pytest.raises(SignInUnavailableError):
        await a.check_caller()


async def test_no_credentials_at_all_says_how_to_get_them() -> None:
    client, _ = stubbed(idp())
    a = CognitoAdmin(client, cast("STSClient", Raising(NoCredentialsError())), pool_id=POOL)
    with pytest.raises(SignInUnavailableError) as caught:
        await a.check_caller()
    assert caught.value.detail == cognito.CREDENTIALS_EXPIRED


@pytest.mark.parametrize(("role", "account"), [("", ACCOUNT), ("a/b", ACCOUNT), (cognito.LOCAL_API_ROLE, "12345")])
def test_the_admins_caller_must_be_a_role_name_and_an_account_id(role: str, account: str) -> None:
    with pytest.raises(ValueError, match="role name"):
        CognitoAdmin(idp(), sts_client(), pool_id=POOL, role_name=role, account_id=account)


# ---------- as the process's own role (the api Lambda's on dev and prod, MA-266): no caller to check ----------


async def test_ma266_as_its_own_role_the_admin_makes_the_user_with_no_sts_call() -> None:
    client, idp_stub = stubbed(idp())
    a = CognitoAdmin(client, None, pool_id=POOL, password=lambda: PASSWORD)
    idp_stub.add_response("admin_create_user", {"User": {"Username": USERNAME}}, CREATE_PARAMS)
    idp_stub.add_response("admin_set_user_password", {}, PASSWORD_PARAMS)
    await a.ensure_user(USERNAME, GOOGLE)
    idp_stub.assert_no_pending_responses()


async def test_ma266_as_its_own_role_an_existing_users_anchor_is_still_checked() -> None:
    client, idp_stub = stubbed(idp())
    a = CognitoAdmin(client, None, pool_id=POOL, password=lambda: PASSWORD)
    idp_stub.add_client_error("admin_create_user", "UsernameExistsException", "made up", 400)
    idp_stub.add_response("admin_get_user", user(sub="999"), GET_PARAMS)
    with pytest.raises(ProofRefusedError):
        await a.ensure_user(USERNAME, GOOGLE)
    idp_stub.assert_no_pending_responses()


async def test_ma266_an_admin_with_no_sts_refuses_to_be_asked_for_its_caller() -> None:
    """It never passes without asking: a check asked of it is a fault in the wiring, raised."""
    client, _ = stubbed(idp())
    a = CognitoAdmin(client, None, pool_id=POOL)
    with pytest.raises(RuntimeError, match="own role"):
        await a.check_caller()
    with pytest.raises(RuntimeError, match="own role"):
        await a.check_caller()  # and not remembered as a pass


def test_ma266_the_own_role_admins_repr_names_no_role() -> None:
    a = CognitoAdmin(idp(), None, pool_id=POOL, password=lambda: PASSWORD)
    assert repr(a) == f"CognitoAdmin(pool_id={POOL!r}, role_name=None)"


def test_the_admins_repr_names_its_pool_and_role_alone() -> None:
    a = CognitoAdmin(idp(), sts_client(), pool_id=POOL, password=lambda: PASSWORD)
    assert repr(a) == f"CognitoAdmin(pool_id={POOL!r}, role_name='mypaisa-dev-local-api')"
