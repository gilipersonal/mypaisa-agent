"""The Cognito broker's three triggers in one Lambda (MA-109; docs/backend/auth-design.md §4.2 and §4.3).

Define, Create and Verify dispatch on `triggerSource`, so one warm container serves a whole sign-in. Each pool has its
own function (`mypaisa-dev-auth`, `mypaisa-dev-auth-local`), whose `image_config.command` names `handler` below and
whose environment names that pool's key in SSM (`MYPAISA_BROKER_KEY_PARAM`).

- **Define** issues tokens only after exactly one CUSTOM_CHALLENGE answered correctly in this session: one attempt. An
  unknown user (`userNotFound`) is given a challenge anyway, which can never succeed, so a stranger looks like a member.
- **Create** puts C, 32 fresh random bytes, in the private challenge parameters for Verify and in the public ones for
  the api, which needs it to compute the MAC. C is not a secret: the key is.
- **Verify** answers correct only when the answer reads, its MAC matches over this event's pool, client, username and
  private C, its subject is the user's immutable anchor (`custom:google_sub`, else `custom:apple_sub`) and the user
  exists. The pool and the client are checked through the MAC, which binds them: the function's environment cannot
  name its own pool without a Terraform cycle (§4.2), and the api computes the MAC over the pool and client it expects.

What Cognito itself sends (the trigger source, the pool, the client, the challenge Create made) is trusted, and an event
that lacks it raises, loudly. What the caller sends (the username, the answer) is never trusted: a malformed one is
refused, never raised on, so no caller can trip the errors alarm. `clientMetadata` is never read.

The key is read from SSM at the first Verify of a container and kept for 10 minutes; boto3 is loaded only then, so the
import and Define and Create stay fast inside Cognito's fixed 5 seconds. It makes no other call of its own, and nothing
is written or consumed, since Cognito may retry a trigger: C is fresh per session, and Define allows one answer.

RunRecord: Planned, MA-29. Until it lands, each call logs one structured line (the trace id, the trigger, the verdict),
never the answer, C or the key. This module imports `identity/broker.py` and boto3's SSM client only, never FastAPI or
another layer: a lint-imports contract holds it.
"""

import functools
import json
import logging
import os
import time
from collections.abc import Callable, Mapping
from typing import TYPE_CHECKING, Final, cast

from mypaisa_agent.identity import broker

if TYPE_CHECKING:
    from mypy_boto3_ssm import SSMClient

type Event = dict[str, object]

KEY_PARAM_ENV: Final = "MYPAISA_BROKER_KEY_PARAM"
KEY_TTL_SECONDS: Final = 600.0
CUSTOM_CHALLENGE: Final = "CUSTOM_CHALLENGE"
DEFINE: Final = "DefineAuthChallenge_Authentication"
CREATE: Final = "CreateAuthChallenge_Authentication"
VERIFY: Final = "VerifyAuthChallengeResponse_Authentication"
ANCHORS: Final = ("custom:google_sub", "custom:apple_sub")  # the first one set is the user's anchor
QUIET_LOGGERS: Final = ("botocore", "urllib3")  # held at WARNING once the SSM client is made: they log bodies at DEBUG

_log = logging.getLogger(__name__)
_log.setLevel(logging.INFO)


class MalformedEventError(ValueError):
    """The event lacks what Cognito itself always sends: the trigger fails loudly, and the sign-in with it."""


class BrokerConfigError(RuntimeError):
    """The function's environment names no broker key: it fails loudly on every call until it does."""


class KeyCache:
    """The broker key, read through `read` when first needed and kept for `ttl_seconds`, so a container makes one SSM
    call and a rotated key reaches it within 10 minutes. A key that is refused is never kept: the next call reads again.
    Once the time is up, the old key is never used again, even if reading the new one fails."""

    def __init__(
        self,
        read: Callable[[], str],
        *,
        ttl_seconds: float = KEY_TTL_SECONDS,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._read = read
        self._ttl = ttl_seconds
        self._clock = clock
        self._key: bytes | None = None
        self._read_at = 0.0

    def __call__(self) -> bytes:
        now = self._clock()
        if self._key is None or now - self._read_at >= self._ttl:
            self._key = None
            self._key = broker.key_from_parameter(self._read())
            self._read_at = now
        return self._key


def ssm_client() -> SSMClient:
    """The SSM client the key is read through: made at the first Verify, never at import."""
    import boto3  # noqa: PLC0415 - loaded at the first Verify only, so the import, Define and Create stay fast
    from botocore.config import Config  # noqa: PLC0415 - as above

    # At DEBUG botocore logs every response body, GetParameter's decrypted value with it (R1-f5): its loggers and
    # urllib3's stay at WARNING whatever the root logger is set to, so the key never reaches a log line.
    for name in QUIET_LOGGERS:
        logging.getLogger(name).setLevel(logging.WARNING)
    # One call, no retry (total_max_attempts counts calls, the first included), with a 1 s connect and a 1 s read
    # timeout: the read itself waits at most about 2 s on the network, leaving the rest of Cognito's 5 seconds to the
    # cold start and the trigger (R1-f8). A failed read fails this Verify, and the sign-in with it, loudly.
    config = Config(connect_timeout=1, read_timeout=1, retries={"total_max_attempts": 1, "mode": "standard"})
    # boto3-stubs types the services it installs; this call is ssm's, the rest of its overloads are unknown
    make = boto3.client  # pyright: ignore[reportUnknownMemberType, reportUnknownVariableType]
    return make("ssm", config=config)


def ssm_reader(name: str, client: Callable[[], SSMClient] | None = None) -> Callable[[], str]:
    """A reader of the SecureString `name`, decrypted, through one SSM client made at its first read."""
    made: list[SSMClient] = []

    def read() -> str:
        if not made:
            made.append((client or ssm_client)())
        value = made[0].get_parameter(Name=name, WithDecryption=True)["Parameter"].get("Value")
        if value is None:
            msg = "SSM answered the broker key with no value"
            raise BrokerConfigError(msg)
        return value

    return read


def _section(holder: Mapping[str, object], name: str) -> Mapping[str, object]:
    value = holder.get(name)
    if not isinstance(value, dict):
        msg = f"the event has no {name}"
        raise MalformedEventError(msg)
    return cast("dict[str, object]", value)


def _text(holder: Mapping[str, object], name: str) -> str:
    value = holder.get(name)
    if not isinstance(value, str) or not value:
        msg = f"the event has no {name}"
        raise MalformedEventError(msg)
    return value


def _user_not_found(request: Mapping[str, object]) -> bool:
    """Cognito's flag, sent while the client prevents user existence errors; absent or null means the user exists."""
    value = request.get("userNotFound")
    if value is None:
        return False
    if not isinstance(value, bool):
        msg = "the event's userNotFound is not a boolean"
        raise MalformedEventError(msg)
    return value


def _anchor(request: Mapping[str, object]) -> str | None:
    """The user's immutable anchor sub: `custom:google_sub` if set, otherwise `custom:apple_sub`, otherwise none."""
    attributes = request.get("userAttributes")
    if attributes is None:
        return None
    if not isinstance(attributes, dict):
        msg = "the event's userAttributes is not an object"
        raise MalformedEventError(msg)
    held = cast("dict[str, object]", attributes)
    for name in ANCHORS:
        value = held.get(name)
        if isinstance(value, str) and value:
            return value
    return None


def _define(request: Mapping[str, object]) -> tuple[Event, str]:
    session = request.get("session")
    if session is None:  # absent or null: no challenge yet
        session = []
    if not isinstance(session, list):
        msg = "the event's session is not a list"
        raise MalformedEventError(msg)
    entries = cast("list[object]", session)
    if not entries:
        return {"challengeName": CUSTOM_CHALLENGE, "issueTokens": False, "failAuthentication": False}, "challenge"
    if _user_not_found(request):
        reason = "user_not_found"
    elif len(entries) > 1:
        reason = "second_answer"
    else:
        entry = entries[0]
        held = cast("dict[str, object]", entry) if isinstance(entry, dict) else {}
        if held.get("challengeName") != CUSTOM_CHALLENGE:
            reason = "not_the_broker_challenge"
        elif held.get("challengeResult") is not True:
            reason = "answer_refused"
        else:
            return {"issueTokens": True, "failAuthentication": False}, "issue_tokens"
    return {"issueTokens": False, "failAuthentication": True}, f"fail:{reason}"


def _create(request: Mapping[str, object]) -> tuple[Event, str]:
    asked = _text(request, "challengeName")
    if asked != CUSTOM_CHALLENGE:
        msg = f"Create was asked for {asked}, and Define only ever asks for {CUSTOM_CHALLENGE}"
        raise MalformedEventError(msg)
    challenge = broker.new_challenge()
    response: Event = {
        "publicChallengeParameters": {"c": challenge},
        "privateChallengeParameters": {"c": challenge},
        "challengeMetadata": broker.CHALLENGE_METADATA,
    }
    return response, "challenge_made"


class Triggers:
    """The three triggers over one broker key, read through `key` (a KeyCache in Lambda, a fake in a test)."""

    def __init__(self, key: Callable[[], bytes]) -> None:
        self._key = key

    def handle(self, event: Event, context: object = None) -> Event:
        """Answer one trigger: the event comes back with its `response` set, as Cognito expects."""
        source = event.get("triggerSource")
        started = time.perf_counter()
        try:
            response, verdict = self._answer(source, event)
        except Exception as error:
            _record(source, f"error:{type(error).__name__}", context, started)
            raise
        event["response"] = response
        _record(source, verdict, context, started)
        return event

    def _answer(self, source: object, event: Mapping[str, object]) -> tuple[Event, str]:
        request = _section(event, "request")
        if source == DEFINE:
            return _define(request)
        if source == CREATE:
            return _create(request)
        if source == VERIFY:
            return self._verify(event, request)
        msg = "the event's triggerSource is not one of the broker's three"
        raise MalformedEventError(msg)

    def _verify(self, event: Mapping[str, object], request: Mapping[str, object]) -> tuple[Event, str]:
        pool_id = _text(event, "userPoolId")
        client_id = _text(_section(event, "callerContext"), "clientId")
        challenge = _text(_section(request, "privateChallengeParameters"), "c")
        not_found = _user_not_found(request)
        anchor = _anchor(request)
        username, answer = event.get("userName"), request.get("challengeAnswer")  # the caller's: never trusted
        refusal: str | None
        if isinstance(username, str) and isinstance(answer, str):
            refusal = broker.check(
                self._key(),
                pool_id=pool_id,
                client_id=client_id,
                username=username,
                challenge=challenge,
                anchor=anchor,
                answer=answer,
            )
        else:
            refusal = broker.Refusal.MALFORMED
        if not_found:
            refusal = "user_not_found"
        verdict = "correct" if refusal is None else f"refused:{refusal}"
        return {"answerCorrect": refusal is None}, verdict


def _record(source: object, verdict: str, context: object, started: float) -> None:
    """The call's one log line: never the answer, C, the key, the username or a sub."""
    request_id = getattr(context, "aws_request_id", None)
    line = {
        "msg": "cognito_trigger",
        "trigger": source if isinstance(source, str) and source in {DEFINE, CREATE, VERIFY} else "unknown",
        "verdict": verdict,
        "trace_id": os.environ.get("_X_AMZN_TRACE_ID"),
        "request_id": request_id if isinstance(request_id, str) else None,
        "ms": round((time.perf_counter() - started) * 1000, 1),
    }
    _log.info(json.dumps(line))


@functools.cache
def live() -> Triggers:
    """The container's one Triggers, over the key its environment names, made at the first call."""
    name = os.environ.get(KEY_PARAM_ENV, "")
    if not name.startswith("/"):
        msg = f"{KEY_PARAM_ENV} names no SSM parameter"
        raise BrokerConfigError(msg)
    return Triggers(KeyCache(ssm_reader(name)))


def handler(event: Event, context: object) -> Event:
    """The Lambda entry point: `image_config.command = ["mypaisa_agent.handlers.cognito.handler"]`."""
    return live().handle(event, context)
