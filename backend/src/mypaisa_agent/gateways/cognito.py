"""Cognito's calls (MA-185, MA-416; docs/backend/auth-design.md §3.1 steps 8 and 9, §3.2 step 7, §4.1, §6.2).

`CognitoGateway` is the `CognitoBroker` port: Cognito's public calls, made with the pool's web client id and no IAM.
`start` is InitiateAuth with CUSTOM_AUTH, which the broker's Define and Create triggers answer with a fresh C;
`answer` is RespondToAuthChallenge with the answer written by `identity/broker.py`'s `answer_text`, the one place that
form is made; `revoke` is RevokeToken on the refresh token, so Cognito's tokens end at sign-in [S1].

`CognitoAdmin` is the `IdentityAdmin` port: the admin calls a claim alone makes (AdminCreateUser with the anchor and
MessageAction SUPPRESS, AdminSetUserPassword with a permanent password nobody keeps, AdminGetUser to read back a user
made before). On the laptop they run only as the role they are given (§6.2): STS GetCallerIdentity must answer that
role, assumed, in that account, before the first admin call; any other caller, root included, is refused.
`check_caller` runs the same check at start-up. On dev and prod they run as the process's own role, the api Lambda's
(MA-266, §7 step 4), which IAM holds to its own pool: given no STS client, there is no caller to check, and
`check_caller` refuses to be asked.

How Cognito's answers are read: a refusal (a wrong answer, a disabled user, a used session) is a `ProofRefusedError`;
an unknown user a `NotLinkedError`; throttling, Cognito out of reach, expired or missing credentials and a pool, client
or trigger that is not set up a `SignInUnavailableError`. An error Cognito has no reason to send (a bad parameter, a
password the policy refuses) is a fault in this code and is raised as boto3 raised it, loudly.

boto3 calls run off the event loop. Nothing here logs: no token, session, answer, password or sub reaches a log line,
and botocore's own loggers are held at WARNING (`gateways/ssm.py`'s `quiet_aws_logs`), where they log no bodies."""

import asyncio
import re
from collections.abc import Callable, Mapping
from typing import TYPE_CHECKING, Final, NoReturn, cast, override

from botocore.exceptions import (
    ClientError,
    CredentialRetrievalError,
    NoCredentialsError,
    PartialCredentialsError,
    ReadTimeoutError,
)
from botocore.exceptions import ConnectionError as BotoConnectionError
from pydantic import SecretStr, ValidationError

from mypaisa_agent.core.errors import NotLinkedError, ProofRefusedError, SignInUnavailableError
from mypaisa_agent.domain.identity import Anchor, BrokerAnswer, BrokerChallenge, CognitoTokens
from mypaisa_agent.gateways.ssm import quiet_aws_logs
from mypaisa_agent.identity import broker
from mypaisa_agent.identity.secrets import random_password

if TYPE_CHECKING:
    from mypy_boto3_cognito_idp import CognitoIdentityProviderClient
    from mypy_boto3_sts import STSClient

CUSTOM_AUTH: Final = "CUSTOM_AUTH"
CUSTOM_CHALLENGE: Final = "CUSTOM_CHALLENGE"
CHALLENGE_KEY: Final = "c"  # the public challenge parameter Create puts C in (§4.3)
SUPPRESS: Final = "SUPPRESS"  # no welcome message: the pool sends nothing to anyone
AWAITING_CONFIRMATION: Final = "FORCE_CHANGE_PASSWORD"  # a user status: made, no password set yet

# §6.2: on the laptop, in Cognito mode, the admin calls run only as this role, in dev's account (aws-changes.md).
LOCAL_API_ROLE: Final = "mypaisa-dev-local-api"
DEV_ACCOUNT_ID: Final = "545595341442"
_ROLE_NAME: Final = re.compile(r"[\w+=,.@-]{1,64}")
_ACCOUNT_ID: Final = re.compile(r"[0-9]{12}")

# Cognito's (and IAM's and STS's) own words, read as the three answers the ports name.
REFUSED_CODES: Final = frozenset(
    {
        "NotAuthorizedException",  # a wrong answer, a used or expired session, a disabled (paused) user
        "CodeMismatchException",
        "ExpiredCodeException",
        "UserNotConfirmedException",
        "PasswordResetRequiredException",
    }
)
NOT_LINKED_CODES: Final = frozenset({"UserNotFoundException"})
UNAVAILABLE_CODES: Final = frozenset(
    {
        # too busy, or not there just now
        "TooManyRequestsException",
        "LimitExceededException",
        "ThrottlingException",
        "Throttling",
        "InternalErrorException",
        "ServiceUnavailable",
        "ServiceUnavailableException",
        # the pool, its client or its triggers are not set up as §4.1 and §4.2 draw them
        "ResourceNotFoundException",
        "InvalidUserPoolConfigurationException",
        "UnexpectedLambdaException",
        "UserLambdaValidationException",
        "InvalidLambdaResponseException",
        "UnauthorizedException",
        "UnsupportedOperationException",
        "OperationNotEnabledException",
        "FeatureUnavailableInTierException",
        "ForbiddenException",
        # the credentials: expired (they last an hour on the laptop, §6.2), unknown or not allowed
        "AccessDeniedException",
        "AccessDenied",
        "ExpiredTokenException",
        "ExpiredToken",
        "UnrecognizedClientException",
        "InvalidClientTokenId",
    }
)
_CREDENTIAL_CODES: Final = frozenset(
    {"ExpiredTokenException", "ExpiredToken", "UnrecognizedClientException", "InvalidClientTokenId"}
)
_UNREACHABLE: Final = (
    BotoConnectionError,
    ReadTimeoutError,
    NoCredentialsError,
    PartialCredentialsError,
    CredentialRetrievalError,
)

UNAVAILABLE: Final = "Sign-in is not available just now; try again shortly."
CREDENTIALS_EXPIRED: Final = "dev's credentials have expired: run stack.sh auth (auth-design §6.2)."
REFUSED: Final = "Cognito refused the sign-in."
NOT_LINKED: Final = "No member here is linked to that account."
NOT_SET_UP: Final = "Cognito answered in a form the broker does not draw: sign-in is not set up here."


def error_code(error: ClientError) -> str:
    return str(error.response.get("Error", {}).get("Code", ""))


def _raise_mapped(error: Exception) -> NoReturn:
    """Raise `error` as the port's answer: refused, not linked or unavailable; anything else as it is."""
    if isinstance(error, _UNREACHABLE):
        detail = CREDENTIALS_EXPIRED if not isinstance(error, (BotoConnectionError, ReadTimeoutError)) else UNAVAILABLE
        raise SignInUnavailableError(detail) from error
    if isinstance(error, ClientError):
        code = error_code(error)
        if code in REFUSED_CODES:
            raise ProofRefusedError(REFUSED) from error
        if code in NOT_LINKED_CODES:
            raise NotLinkedError(NOT_LINKED) from error
        if code in UNAVAILABLE_CODES:
            raise SignInUnavailableError(CREDENTIALS_EXPIRED if code in _CREDENTIAL_CODES else UNAVAILABLE) from error
    raise error


def _section(holder: Mapping[str, object], name: str) -> Mapping[str, object]:
    value = holder.get(name)
    return cast("dict[str, object]", value) if isinstance(value, dict) else {}


def _text(holder: Mapping[str, object], name: str) -> str | None:
    value = holder.get(name)
    return value if isinstance(value, str) and value else None


async def _call[T](call: Callable[[], T]) -> T:
    """One boto3 call, off the event loop, with its error read as the port's answer."""
    try:
        return await asyncio.to_thread(call)
    except (ClientError, *_UNREACHABLE) as error:
        _raise_mapped(error)


class CognitoGateway:
    """The `CognitoBroker` port over one pool's web client (§3.1 steps 8 and 9). `client` needs no credentials: the
    three calls are Cognito's public ones."""

    __slots__ = ("_client", "_client_id", "_pool_id")

    def __init__(self, client: CognitoIdentityProviderClient, *, pool_id: str, client_id: str) -> None:
        quiet_aws_logs()
        self._client = client
        self._pool_id = pool_id
        self._client_id = client_id

    @override
    def __repr__(self) -> str:
        return f"CognitoGateway(pool_id={self._pool_id!r}, client_id={self._client_id!r})"

    async def start(self, username: str) -> BrokerChallenge:
        """InitiateAuth with CUSTOM_AUTH: Cognito's session and the C its Create trigger issued."""
        out = await _call(
            lambda: self._client.initiate_auth(
                AuthFlow=CUSTOM_AUTH, ClientId=self._client_id, AuthParameters={"USERNAME": username}
            )
        )
        read = cast("Mapping[str, object]", out)  # read as Cognito may answer it, not as the stubs promise
        session, challenge = _text(read, "Session"), _text(_section(read, "ChallengeParameters"), CHALLENGE_KEY)
        if read.get("ChallengeName") != CUSTOM_CHALLENGE or session is None or challenge is None:
            raise SignInUnavailableError(NOT_SET_UP)
        try:
            return BrokerChallenge(
                pool_id=self._pool_id,
                client_id=self._client_id,
                username=username,
                session=SecretStr(session),
                challenge=challenge,
            )
        except ValidationError as error:  # a C that is not 32 bytes as base64url: not the broker's Create
            raise SignInUnavailableError(NOT_SET_UP) from error

    async def answer(self, challenge: BrokerChallenge, answer: BrokerAnswer) -> CognitoTokens:
        """RespondToAuthChallenge with `answer` as `identity/broker.py`'s `answer_text`."""
        if (challenge.pool_id, challenge.client_id) != (self._pool_id, self._client_id):
            msg = "the challenge was issued for another pool or client than this gateway's"
            raise ValueError(msg)
        text = broker.answer_text(provider=answer.provider.value, subject=answer.subject, mac=answer.mac)
        out = await _call(
            lambda: self._client.respond_to_auth_challenge(
                ClientId=self._client_id,
                ChallengeName=CUSTOM_CHALLENGE,
                Session=challenge.session.get_secret_value(),
                ChallengeResponses={"USERNAME": challenge.username, "ANSWER": text},
            )
        )
        read = cast("Mapping[str, object]", out)
        if read.get("ChallengeName") is not None or read.get("AuthenticationResult") is None:
            # Define fails a wrong answer outright (§4.3); a second challenge would be another pool's flow
            raise ProofRefusedError(REFUSED)
        result = _section(read, "AuthenticationResult")
        id_token, access, refresh = (
            _text(result, "IdToken"),
            _text(result, "AccessToken"),
            _text(result, "RefreshToken"),
        )
        if id_token is None or access is None or refresh is None:
            raise SignInUnavailableError(NOT_SET_UP)
        return CognitoTokens(
            id_token=SecretStr(id_token), access_token=SecretStr(access), refresh_token=SecretStr(refresh)
        )

    async def revoke(self, refresh_token: SecretStr) -> None:
        """RevokeToken on the refresh token, which ends every token issued with it [S1]."""
        await _call(lambda: self._client.revoke_token(Token=refresh_token.get_secret_value(), ClientId=self._client_id))


class CognitoAdmin:
    """The `IdentityAdmin` port over one pool (§3.2 step 7). With `sts`, its calls are made only as `role_name` in
    `account_id` (§6.2): `LOCAL_API_ROLE` in `DEV_ACCOUNT_ID` on the laptop, `sts` answering who the calls run as. With
    `sts` None, as the process's own role (the api Lambda's on dev and prod, MA-266), with no caller check. `password`
    makes the permanent password nobody keeps (`identity/secrets.py`'s `random_password`)."""

    __slots__ = ("_account_id", "_caller_checked", "_client", "_password", "_pool_id", "_role_name", "_sts")

    def __init__(  # noqa: PLR0913 - the pool, the caller it must be, and how a password is made, each keyword-only
        self,
        client: CognitoIdentityProviderClient,
        sts: STSClient | None,
        *,
        pool_id: str,
        role_name: str = LOCAL_API_ROLE,
        account_id: str = DEV_ACCOUNT_ID,
        password: Callable[[], str] = random_password,
    ) -> None:
        if not _ROLE_NAME.fullmatch(role_name) or not _ACCOUNT_ID.fullmatch(account_id):
            msg = "the admin calls' caller is a role name and a 12-digit account id"
            raise ValueError(msg)
        quiet_aws_logs()
        self._client = client
        self._sts = sts
        self._pool_id = pool_id
        self._role_name = role_name
        self._account_id = account_id
        self._password = password
        self._caller_checked = False

    @override
    def __repr__(self) -> str:
        caller = repr(self._role_name) if self._sts is not None else "None"  # None: the process's own role
        return f"CognitoAdmin(pool_id={self._pool_id!r}, role_name={caller})"

    async def check_caller(self) -> None:
        """STS GetCallerIdentity must answer `arn:aws:sts::<account>:assumed-role/<role>/<session>` (§6.2). Anything
        else, root, a user or another role included, is a `SignInUnavailableError`, and no admin call is made. Once it
        has passed it is not asked again: the credentials may be refreshed, never swapped for another role's. Asked of
        an admin with no STS client, which runs as the process's own role, it is a `RuntimeError`: it never passes
        without asking."""
        sts = self._sts
        if sts is None:
            msg = "these admin calls run as the process's own role: there is no caller to check"
            raise RuntimeError(msg)
        if self._caller_checked:
            return
        out = await _call(sts.get_caller_identity)
        expected = re.compile(
            rf"arn:aws:sts::{re.escape(self._account_id)}:assumed-role/{re.escape(self._role_name)}/[\w+=,.@-]{{1,64}}"
        )
        if not expected.fullmatch(out.get("Arn", "")) or out.get("Account") != self._account_id:
            msg = f"Cognito's admin calls run only as the {self._role_name} role (auth-design §6.2)."
            raise SignInUnavailableError(msg)
        self._caller_checked = True

    async def ensure_user(self, username: str, anchor: Anchor) -> None:
        """Make the user with its anchor and confirm it with a password nobody keeps; or, if it exists, go on only if
        its anchor is this one, confirming it if an earlier attempt stopped before its password was set. The caller is
        checked first, where there is one to check."""
        if self._sts is not None:
            await self.check_caller()
        try:
            await asyncio.to_thread(
                lambda: self._client.admin_create_user(
                    UserPoolId=self._pool_id,
                    Username=username,
                    UserAttributes=[{"Name": anchor.attribute, "Value": anchor.subject}],
                    MessageAction=SUPPRESS,
                )
            )
        except ClientError as error:
            if error_code(error) != "UsernameExistsException":
                _raise_mapped(error)
            if not await self._holds(username, anchor):
                return
        except _UNREACHABLE as error:
            _raise_mapped(error)
        await self._confirm(username)

    async def _holds(self, username: str, anchor: Anchor) -> bool:
        """Read back a user made before: a `ProofRefusedError` unless its anchor is `anchor`; `True` if it still waits
        for its password (an attempt that stopped after AdminCreateUser), `False` once it is confirmed."""
        out = await _call(lambda: self._client.admin_get_user(UserPoolId=self._pool_id, Username=username))
        held = {a["Name"]: a.get("Value") for a in out.get("UserAttributes", [])}
        if held.get(anchor.attribute) != anchor.subject:
            msg = "That Cognito user has another anchor."
            raise ProofRefusedError(msg)
        return out.get("UserStatus") == AWAITING_CONFIRMATION

    async def _confirm(self, username: str) -> None:
        await _call(
            lambda: self._client.admin_set_user_password(
                UserPoolId=self._pool_id, Username=username, Password=self._password(), Permanent=True
            )
        )
