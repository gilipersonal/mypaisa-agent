"""MA-109: the broker's three Cognito triggers in one handler (docs/backend/auth-design.md §4.2, §4.3).

Define issues tokens only after exactly one CUSTOM_CHALLENGE answered correctly, and never for an unknown user, who is
given a challenge that looks like a member's. Create puts a fresh C in the private parameters (and the public ones, for
the api's MAC). Verify refuses a wrong MAC, a wrong C, another pool, client or username, a wrong subject, the
placeholder key, a short key, an unknown user and a malformed answer; a second answer is Define's to refuse; the correct
answer passes, again on Cognito's retry, since nothing is consumed. clientMetadata is trusted for nothing. The key is
read once per container and kept 10 minutes; the module loads no boto3, FastAPI or Pydantic on import. No test reaches
AWS: the SSM call is botocore's Stubber, or a canned HTTP answer handed to botocore before it sends, and the credential
chain stops at a dummy pair. The SSM client makes one call, never a retry (R1-f8), and the key reaches no log line even
with the root logger at DEBUG, where botocore logs response bodies (R1-f5). Every value here is made up."""

import base64
import json
import logging
import subprocess
import sys
from collections.abc import Callable, Iterator
from typing import cast

import boto3
import pytest
from botocore.awsrequest import AWSPreparedRequest, AWSResponse, HTTPHeaders
from botocore.exceptions import ClientError
from botocore.stub import Stubber
from mypy_boto3_ssm import SSMClient

from mypaisa_agent.handlers import cognito
from mypaisa_agent.handlers.cognito import BrokerConfigError, KeyCache, MalformedEventError, Triggers
from mypaisa_agent.identity import broker
from mypaisa_agent.identity.broker import BrokerKeyError

KEY = bytes(range(48))
KEY_VALUE = base64.b64encode(KEY).decode()
NEW_KEY = bytes(range(100, 148))
POOL = "us-east-1_TestPool1"
OTHER_POOL = "us-east-1_OtherPool2"
CLIENT = "3abcdefghij0123456789klmno"
OTHER_CLIENT = "4abcdefghij0123456789klmno"
USERNAME = "g_0123456789abcdef0123456789abcdef"
OTHER_USERNAME = "g_ffffffffffffffffffffffffffffffff"
SUB = "100000000000000000001"
OTHER_SUB = "100000000000000000002"
APPLE_SUB = "000123.0123456789abcdef0123456789abcdef.0123"
CHALLENGE = "C0123456789abcdefghijklmnopqrstuvwxyzABCDEF"
OTHER_CHALLENGE = "D0123456789abcdefghijklmnopqrstuvwxyzABCDEF"
PARAM = "/mypaisa-agent/dev/auth/broker_key"
GOOGLE = {"custom:google_sub": SUB}


@pytest.fixture(autouse=True)
def no_profile(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    """No credential file or profile of the laptop's is read: the chain finds this dummy pair first. The container's
    Triggers is made afresh in each test that reaches `handler`."""
    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "testing")
    monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "testing")
    monkeypatch.setenv("AWS_DEFAULT_REGION", "us-east-1")
    monkeypatch.setenv("AWS_CONFIG_FILE", "/dev/null")
    monkeypatch.setenv("AWS_SHARED_CREDENTIALS_FILE", "/dev/null")
    for name in ("AWS_PROFILE", "AWS_ENDPOINT_URL", "AWS_ENDPOINT_URL_SSM", "AWS_SESSION_TOKEN", "_X_AMZN_TRACE_ID"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setattr(boto3, "DEFAULT_SESSION", None)
    cognito.live.cache_clear()
    yield
    cognito.live.cache_clear()


@pytest.fixture(autouse=True)
def quiet_loggers_put_back() -> Iterator[None]:
    """botocore's and urllib3's loggers start unset in each test, as in a fresh container, and are put back after, since
    making the SSM client sets them for the whole process."""
    held = {name: logging.getLogger(name).level for name in cognito.QUIET_LOGGERS}
    for name in held:
        logging.getLogger(name).setLevel(logging.NOTSET)
    yield
    for name, level in held.items():
        logging.getLogger(name).setLevel(level)


class Reader:
    """A fake SSM read: hands out its values in turn, the last one again once they run out, and counts the reads."""

    def __init__(self, *values: str) -> None:
        self.values = values or (KEY_VALUE,)
        self.reads = 0

    def __call__(self) -> str:
        self.reads += 1
        return self.values[min(self.reads, len(self.values)) - 1]


class Clock:
    def __init__(self) -> None:
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now


def triggers(*values: str, clock: Clock | None = None) -> tuple[Triggers, Reader]:
    reader = Reader(*values)
    return Triggers(KeyCache(reader, clock=clock or Clock())), reader


def event(
    source: str, request: dict[str, object], *, pool: str = POOL, client: str = CLIENT, username: str = USERNAME
) -> dict[str, object]:
    """A Cognito trigger event, as the custom-auth docs show it."""
    return {
        "version": "1",
        "region": "us-east-1",
        "userPoolId": pool,
        "userName": username,
        "callerContext": {"awsSdkVersion": "aws-sdk-unknown-unknown", "clientId": client},
        "triggerSource": source,
        "request": request,
        "response": {},
    }


def entry(*, result: object = True, name: str = "CUSTOM_CHALLENGE") -> dict[str, object]:
    return {"challengeName": name, "challengeResult": result, "challengeMetadata": broker.CHALLENGE_METADATA}


def define(session: object, *, not_found: bool = False) -> dict[str, object]:
    return event(cognito.DEFINE, {"userAttributes": GOOGLE, "session": session, "userNotFound": not_found})


def create(*, not_found: bool = False, name: object = "CUSTOM_CHALLENGE") -> dict[str, object]:
    request: dict[str, object] = {"userAttributes": GOOGLE, "challengeName": name, "session": []}
    return event(cognito.CREATE, request | {"userNotFound": not_found})


def verify(  # noqa: PLR0913 - one event's parts, each keyword-only
    text: object,
    *,
    attributes: object = GOOGLE,
    challenge: str = CHALLENGE,
    not_found: bool = False,
    metadata: dict[str, object] | None = None,
    pool: str = POOL,
    client: str = CLIENT,
    username: str = USERNAME,
) -> dict[str, object]:
    request: dict[str, object] = {
        "userAttributes": attributes,
        "privateChallengeParameters": {"c": challenge},
        "challengeAnswer": text,
        "clientMetadata": metadata or {},
        "userNotFound": not_found,
    }
    return event(cognito.VERIFY, request, pool=pool, client=client, username=username)


def answer(*, key: bytes = KEY, provider: str = "google", subject: str = SUB, **made: str) -> str:
    """The api's answer: the MAC over this pool, client, username and C unless `made` says otherwise."""
    text = broker.message(
        pool_id=made.get("pool", POOL),
        client_id=made.get("client", CLIENT),
        username=made.get("username", USERNAME),
        challenge=made.get("challenge", CHALLENGE),
        provider=provider,
        subject=subject,
    )
    return broker.answer_text(provider=provider, subject=subject, mac=broker.digest(key, text))


def reply(done: dict[str, object]) -> dict[str, object]:
    return cast("dict[str, object]", done["response"])


def correct(t: Triggers, e: dict[str, object]) -> object:
    return reply(t.handle(e))["answerCorrect"]


def lines(caplog: pytest.LogCaptureFixture) -> list[dict[str, object]]:
    return [json.loads(r.getMessage()) for r in caplog.records if r.name == cognito.__name__]


# ---------- Define: one attempt, tokens only after one correct answer ----------

CHALLENGE_REPLY = {"challengeName": "CUSTOM_CHALLENGE", "issueTokens": False, "failAuthentication": False}
FAIL_REPLY = {"issueTokens": False, "failAuthentication": True}


@pytest.mark.parametrize("session", [[], None])
def test_define_asks_the_broker_challenge_first(session: object) -> None:
    t, _ = triggers()
    assert reply(t.handle(define(session))) == CHALLENGE_REPLY


def test_define_asks_the_challenge_when_cognito_sends_no_session() -> None:
    t, _ = triggers()
    e = define([])
    del cast("dict[str, object]", e["request"])["session"]
    assert reply(t.handle(e)) == CHALLENGE_REPLY


def test_define_issues_tokens_after_one_correct_answer() -> None:
    t, _ = triggers()
    assert reply(t.handle(define([entry(result=True)]))) == {"issueTokens": True, "failAuthentication": False}


@pytest.mark.parametrize(
    "session",
    [
        [entry(result=True), entry(result=True)],  # a second answer, both correct
        [entry(result=False), entry(result=True)],  # a second try after a wrong answer
        [entry(result=False)],  # one wrong answer: no second try
        [entry(result=True, name="SRP_A")],  # not the broker's challenge
        [entry(result=True, name="PASSWORD_VERIFIER")],
        [entry(result="true")],  # only the boolean true counts
        [entry(result=1)],
        [entry(result=None)],
        ["CUSTOM_CHALLENGE"],
        [None],
    ],
)
def test_define_fails_anything_but_exactly_one_correct_answer(session: list[object]) -> None:
    t, _ = triggers()
    assert reply(t.handle(define(session))) == FAIL_REPLY


def test_an_unknown_user_is_asked_the_same_challenge_as_a_member() -> None:
    """No existence leak: a stranger is challenged just as a member is."""
    t, _ = triggers()
    assert reply(t.handle(define([], not_found=True))) == reply(t.handle(define([])))


def test_an_unknown_user_never_gets_tokens() -> None:
    t, _ = triggers()
    assert reply(t.handle(define([entry(result=True)], not_found=True))) == FAIL_REPLY


@pytest.mark.parametrize("session", ["[]", {}, 0])
def test_define_raises_on_a_session_cognito_never_sends(session: object) -> None:
    t, _ = triggers()
    with pytest.raises(MalformedEventError):
        t.handle(define(session))


def test_define_raises_on_a_user_not_found_flag_that_is_not_a_boolean() -> None:
    t, _ = triggers()
    e = define([entry()])
    cast("dict[str, object]", e["request"])["userNotFound"] = "false"
    with pytest.raises(MalformedEventError):
        t.handle(e)


def test_a_null_user_not_found_flag_means_the_user_exists() -> None:
    t, _ = triggers()
    e = define([entry()])
    cast("dict[str, object]", e["request"])["userNotFound"] = None
    assert reply(t.handle(e))["issueTokens"] is True


def test_define_and_create_never_read_the_key() -> None:
    t, reader = triggers()
    t.handle(define([]))
    t.handle(create())
    t.handle(define([entry()]))
    assert reader.reads == 0


# ---------- Create: a fresh C ----------


def test_create_issues_a_fresh_challenge_for_verify_and_the_api() -> None:
    t, _ = triggers()
    made = reply(t.handle(create()))
    private = cast("dict[str, str]", made["privateChallengeParameters"])
    assert set(made) == {"publicChallengeParameters", "privateChallengeParameters", "challengeMetadata"}
    assert set(private) == {"c"}
    assert len(private["c"]) == 43
    assert len(base64.urlsafe_b64decode(private["c"] + "=")) == 32
    assert made["publicChallengeParameters"] == private  # C is no secret: the api needs it for the MAC
    assert made["challengeMetadata"] == "MP_BROKER_V1"


def test_each_sign_in_gets_its_own_challenge() -> None:
    t, _ = triggers()
    made = {cast("dict[str, str]", reply(t.handle(create()))["privateChallengeParameters"])["c"] for _ in range(32)}
    assert len(made) == 32


def test_an_unknown_user_gets_a_challenge_of_the_same_shape() -> None:
    t, _ = triggers()
    stranger, member = reply(t.handle(create(not_found=True))), reply(t.handle(create()))
    assert set(stranger) == set(member)
    assert stranger["challengeMetadata"] == member["challengeMetadata"]


@pytest.mark.parametrize("name", ["SRP_A", "PASSWORD_VERIFIER", "", None])
def test_create_raises_on_a_challenge_define_never_asks_for(name: object) -> None:
    t, _ = triggers()
    with pytest.raises(MalformedEventError):
        t.handle(create(name=name))


# ---------- Verify: the planted refusals, and the one answer that passes ----------


def test_the_correct_answer_passes() -> None:
    t, _ = triggers()
    assert correct(t, verify(answer())) is True


def test_a_passkey_sign_in_passes_with_the_members_anchor_sub() -> None:
    t, _ = triggers()
    assert correct(t, verify(answer(provider="passkey"))) is True


def test_an_apple_anchored_user_passes_with_the_apple_sub() -> None:
    """Apple's slot (§9): with no Google anchor, `custom:apple_sub` is the anchor."""
    t, _ = triggers()
    assert correct(t, verify(answer(provider="apple", subject=APPLE_SUB), attributes={"custom:apple_sub": APPLE_SUB}))


def test_the_google_anchor_wins_over_the_apple_one() -> None:
    t, _ = triggers()
    both = {"custom:google_sub": SUB, "custom:apple_sub": APPLE_SUB}
    assert correct(t, verify(answer(provider="apple", subject=APPLE_SUB), attributes=both)) is False
    assert correct(t, verify(answer(provider="apple"), attributes=both)) is True


def _flipped() -> str:
    good = json.loads(answer())
    mac = good["mac"]
    return json.dumps(good | {"mac": mac[:7] + ("A" if mac[7] != "A" else "B") + mac[8:]})


HERE = (POOL, CLIENT, USERNAME)
# Each planted fault: the answer, the event's (pool, client, username), and the verdict its log line gives.
PLANTED: dict[str, tuple[str, tuple[str, str, str], str]] = {
    "a wrong MAC": (_flipped(), HERE, "refused:mac"),
    "a MAC under another key": (answer(key=NEW_KEY), HERE, "refused:mac"),
    "a wrong C": (answer(challenge=OTHER_CHALLENGE), HERE, "refused:mac"),
    "another pool": (answer(), (OTHER_POOL, CLIENT, USERNAME), "refused:mac"),
    "a MAC made for another pool": (answer(pool=OTHER_POOL), HERE, "refused:mac"),
    "another client": (answer(), (POOL, OTHER_CLIENT, USERNAME), "refused:mac"),
    "a MAC made for another client": (answer(client=OTHER_CLIENT), HERE, "refused:mac"),
    "another username": (answer(), (POOL, CLIENT, OTHER_USERNAME), "refused:mac"),
    "a MAC made for another username": (answer(username=OTHER_USERNAME), HERE, "refused:mac"),
    "a wrong subject, its MAC correct": (answer(subject=OTHER_SUB), HERE, "refused:subject"),
}


@pytest.mark.parametrize(("text", "at", "verdict"), PLANTED.values(), ids=PLANTED.keys())
def test_a_planted_fault_is_refused(
    caplog: pytest.LogCaptureFixture, text: str, at: tuple[str, str, str], verdict: str
) -> None:
    pool, client, username = at
    t, _ = triggers()
    with caplog.at_level(logging.INFO, logger=cognito.__name__):
        assert correct(t, verify(text, pool=pool, client=client, username=username)) is False
    assert lines(caplog)[-1]["verdict"] == verdict


@pytest.mark.parametrize("attributes", [{}, None, {"custom:google_sub": ""}, {"email": "someone@example.com"}])
def test_a_user_with_no_anchor_is_refused(attributes: object) -> None:
    t, _ = triggers()
    assert correct(t, verify(answer(), attributes=attributes)) is False


def test_an_unknown_user_is_refused_even_with_a_correct_answer(caplog: pytest.LogCaptureFixture) -> None:
    """The flag alone refuses: here the MAC and the anchor would both pass."""
    t, _ = triggers()
    with caplog.at_level(logging.INFO, logger=cognito.__name__):
        assert correct(t, verify(answer(), not_found=True)) is False
    assert lines(caplog)[-1]["verdict"] == "refused:user_not_found"


@pytest.mark.parametrize(
    "text",
    [
        "",
        "not json",
        "{}",
        json.dumps({k: v for k, v in json.loads(answer()).items() if k != "mac"}),
        json.dumps(json.loads(answer()) | {"v": 2}),
        json.dumps(json.loads(answer()) | {"provider": "facebook"}),
        json.dumps(json.loads(answer()) | {"subject": SUB + "|x"}),
        answer() + " " * 1100,
        None,
        42,
        {"v": 1},
    ],
)
def test_a_malformed_answer_is_refused_never_raised(text: object) -> None:
    t, _ = triggers()
    assert correct(t, verify(text)) is False


@pytest.mark.parametrize("username", [None, 7, "", "g_a|b"])
def test_a_malformed_username_is_refused_never_raised(username: object) -> None:
    t, _ = triggers()
    e = verify(answer())
    e["userName"] = username
    assert correct(t, e) is False


def test_a_missing_answer_is_refused() -> None:
    t, _ = triggers()
    e = verify(answer())
    del cast("dict[str, object]", e["request"])["challengeAnswer"]
    assert correct(t, e) is False


def test_the_placeholder_key_fails_closed() -> None:
    t, _ = triggers(broker.PLACEHOLDER)
    e = verify(answer())
    with pytest.raises(BrokerKeyError, match="placeholder"):
        t.handle(e)
    assert e["response"] == {}  # no answerCorrect was ever set


def test_a_short_key_fails_closed() -> None:
    t, _ = triggers(base64.b64encode(KEY[:31]).decode())
    e = verify(answer(key=KEY[:31] + b"\x00"))
    with pytest.raises(BrokerKeyError):
        t.handle(e)
    assert e["response"] == {}


def test_a_key_that_is_not_base64_fails_closed() -> None:
    t, _ = triggers("a long passphrase that is not base64 at all")
    with pytest.raises(BrokerKeyError):
        t.handle(verify(answer()))


def test_a_retried_verify_answers_the_same_and_consumes_nothing() -> None:
    """Cognito may retry a trigger: the same event answers the same, and nothing is spent between the two."""
    t, reader = triggers()
    assert correct(t, verify(answer())) is True
    assert correct(t, verify(answer())) is True
    assert reader.reads == 1


def test_client_metadata_is_trusted_for_nothing() -> None:
    """The caller fills clientMetadata (RespondToAuthChallenge's ClientMetadata): nothing in it moves a verdict."""
    t, _ = triggers()
    hostile: dict[str, object] = {
        "answerCorrect": "true",
        "c": OTHER_CHALLENGE,
        "userPoolId": OTHER_POOL,
        "clientId": OTHER_CLIENT,
        "subject": OTHER_SUB,
        "custom:google_sub": OTHER_SUB,
        "key": base64.b64encode(NEW_KEY).decode(),
    }
    assert correct(t, verify(answer(challenge=OTHER_CHALLENGE), metadata=hostile)) is False
    assert correct(t, verify(answer(subject=OTHER_SUB), metadata=hostile)) is False
    assert correct(t, verify(answer(key=NEW_KEY), metadata=hostile)) is False
    assert correct(t, verify(answer(), metadata=hostile)) is True


@pytest.mark.parametrize(
    ("path", "value"),
    [
        (("userPoolId",), None),
        (("userPoolId",), ""),
        (("callerContext",), None),
        (("callerContext", "clientId"), None),
        (("request", "privateChallengeParameters"), None),
        (("request", "privateChallengeParameters", "c"), None),
        (("request", "userAttributes"), "custom:google_sub"),
        (("request", "userNotFound"), "no"),
        (("request",), None),
    ],
)
def test_verify_raises_when_cognitos_own_part_of_the_event_is_missing(path: tuple[str, ...], value: object) -> None:
    """What Cognito itself sends is trusted, so its absence is a fault to raise on, loudly, not a caller to refuse."""
    t, reader = triggers()
    e = verify(answer())
    holder = e
    for name in path[:-1]:
        holder = cast("dict[str, object]", holder[name])
    holder[path[-1]] = value
    with pytest.raises(MalformedEventError):
        t.handle(e)
    assert e["response"] == {}
    assert reader.reads == 0


@pytest.mark.parametrize("source", ["PreSignUp_SignUp", "PostAuthentication_Authentication", "", None, {"a": 1}])
def test_a_trigger_that_is_not_the_brokers_raises(caplog: pytest.LogCaptureFixture, source: object) -> None:
    t, _ = triggers()
    e = define([])
    e["triggerSource"] = source
    with caplog.at_level(logging.INFO, logger=cognito.__name__), pytest.raises(MalformedEventError):
        t.handle(e)
    assert lines(caplog)[-1] == lines(caplog)[-1] | {"trigger": "unknown", "verdict": "error:MalformedEventError"}


# ---------- the key: read once per container, kept 10 minutes ----------


def test_the_key_is_read_once_for_many_sign_ins() -> None:
    t, reader = triggers()
    for _ in range(5):
        assert correct(t, verify(answer())) is True
    assert reader.reads == 1


def test_the_key_is_read_again_after_ten_minutes() -> None:
    clock = Clock()
    t, reader = triggers(clock=clock)
    t.handle(verify(answer()))
    clock.now += cognito.KEY_TTL_SECONDS - 1
    t.handle(verify(answer()))
    assert reader.reads == 1
    clock.now += 1
    t.handle(verify(answer()))
    assert reader.reads == 2


def test_a_rotated_key_takes_over_within_ten_minutes() -> None:
    clock = Clock()
    t, _ = triggers(KEY_VALUE, base64.b64encode(NEW_KEY).decode(), clock=clock)
    assert correct(t, verify(answer())) is True
    clock.now += cognito.KEY_TTL_SECONDS
    assert correct(t, verify(answer())) is False
    assert correct(t, verify(answer(key=NEW_KEY))) is True


def test_a_refused_key_is_never_kept() -> None:
    """Once the owner puts the key, the next sign-in has it: the placeholder was refused, not cached."""
    t, reader = triggers(broker.PLACEHOLDER, KEY_VALUE)
    with pytest.raises(BrokerKeyError):
        t.handle(verify(answer()))
    assert correct(t, verify(answer())) is True
    assert reader.reads == 2


def test_an_expired_key_is_never_used_again_when_its_refresh_fails() -> None:
    clock = Clock()
    t, _ = triggers(KEY_VALUE, broker.PLACEHOLDER, clock=clock)
    assert correct(t, verify(answer())) is True
    clock.now += cognito.KEY_TTL_SECONDS
    for _ in range(2):
        with pytest.raises(BrokerKeyError):
            t.handle(verify(answer()))


# ---------- the log line: one per call, never a secret ----------


class Context:
    aws_request_id = "req-0001"


def test_each_call_logs_one_line_with_its_trace_and_verdict(
    caplog: pytest.LogCaptureFixture, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("_X_AMZN_TRACE_ID", "Root=1-00000000-000000000000000000000001")
    t, _ = triggers()
    with caplog.at_level(logging.INFO, logger=cognito.__name__):
        t.handle(define([]), Context())
        t.handle(create(), Context())
        t.handle(verify(answer()), Context())
        t.handle(define([entry()]), Context())
    found = lines(caplog)
    assert [(line["trigger"], line["verdict"]) for line in found] == [
        (cognito.DEFINE, "challenge"),
        (cognito.CREATE, "challenge_made"),
        (cognito.VERIFY, "correct"),
        (cognito.DEFINE, "issue_tokens"),
    ]
    assert {line["trace_id"] for line in found} == {"Root=1-00000000-000000000000000000000001"}
    assert {line["request_id"] for line in found} == {"req-0001"}
    assert all(isinstance(line["ms"], float) for line in found)


def test_a_define_refusal_logs_why(caplog: pytest.LogCaptureFixture) -> None:
    t, _ = triggers()
    with caplog.at_level(logging.INFO, logger=cognito.__name__):
        t.handle(define([entry(), entry()]))
        t.handle(define([entry(result=False)]))
        t.handle(define([entry(name="SRP_A")]))
        t.handle(define([entry()], not_found=True))
    assert [line["verdict"] for line in lines(caplog)] == [
        "fail:second_answer",
        "fail:answer_refused",
        "fail:not_the_broker_challenge",
        "fail:user_not_found",
    ]


def test_no_line_ever_holds_the_answer_c_the_key_the_username_or_a_sub(caplog: pytest.LogCaptureFixture) -> None:
    t, _ = triggers()
    with caplog.at_level(logging.DEBUG):
        made = reply(t.handle(create()))
        challenge = cast("dict[str, str]", made["privateChallengeParameters"])["c"]
        good = answer(challenge=challenge)
        t.handle(verify(good, challenge=challenge))
        t.handle(verify(answer(subject=OTHER_SUB), challenge=challenge))
    text = "\n".join(r.getMessage() for r in caplog.records)
    assert text.count("cognito_trigger") == 3  # a check that saw no lines proves nothing
    secrets = [challenge, good, json.loads(good)["mac"], KEY_VALUE, USERNAME, SUB, OTHER_SUB, POOL, CLIENT]
    assert [s for s in secrets if s in text] == []


def test_an_error_is_logged_before_it_is_raised(caplog: pytest.LogCaptureFixture) -> None:
    t, _ = triggers(broker.PLACEHOLDER)
    with caplog.at_level(logging.INFO, logger=cognito.__name__), pytest.raises(BrokerKeyError):
        t.handle(verify(answer()))
    assert lines(caplog)[-1]["verdict"] == "error:BrokerKeyError"
    assert broker.PLACEHOLDER not in caplog.text


# ---------- the Lambda entry point: the key named by the environment, read from SSM ----------


def stubbed_ssm(value: str | None = KEY_VALUE) -> tuple[SSMClient, Stubber]:
    """An SSM client whose one call is botocore's Stubber: nothing leaves the process."""
    client = boto3.client("ssm", region_name="us-east-1")  # pyright: ignore[reportUnknownMemberType]
    stubber = Stubber(client)
    parameter: dict[str, object] = {"Name": PARAM, "Type": "SecureString", "Version": 2}
    if value is not None:
        parameter["Value"] = value
    stubber.add_response("get_parameter", {"Parameter": parameter}, {"Name": PARAM, "WithDecryption": True})
    stubber.activate()
    return client, stubber


def test_the_handler_runs_a_whole_sign_in_reading_the_key_once(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv(cognito.KEY_PARAM_ENV, PARAM)
    client, stubber = stubbed_ssm()
    monkeypatch.setattr(cognito, "ssm_client", lambda: client)
    assert reply(cognito.handler(define([]), Context()))["challengeName"] == "CUSTOM_CHALLENGE"
    made = reply(cognito.handler(create(), Context()))
    challenge = cast("dict[str, str]", made["publicChallengeParameters"])["c"]  # what the api reads back
    good = answer(challenge=challenge)
    assert reply(cognito.handler(verify(good, challenge=challenge), Context()))["answerCorrect"] is True
    assert reply(cognito.handler(verify(good, challenge=challenge), Context()))["answerCorrect"] is True
    assert reply(cognito.handler(define([entry()]), Context()))["issueTokens"] is True
    stubber.assert_no_pending_responses()  # one get_parameter, no more


def test_ssm_answering_with_no_value_fails_loudly(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv(cognito.KEY_PARAM_ENV, PARAM)
    client, _ = stubbed_ssm(value=None)
    monkeypatch.setattr(cognito, "ssm_client", lambda: client)
    with pytest.raises(BrokerConfigError):
        cognito.handler(verify(answer()), Context())


@pytest.mark.parametrize("name", [None, "", "mypaisa-agent/dev/auth/broker_key"])
def test_a_function_whose_environment_names_no_key_fails_loudly(
    monkeypatch: pytest.MonkeyPatch, name: str | None
) -> None:
    if name is None:
        monkeypatch.delenv(cognito.KEY_PARAM_ENV, raising=False)
    else:
        monkeypatch.setenv(cognito.KEY_PARAM_ENV, name)
    with pytest.raises(BrokerConfigError):
        cognito.handler(define([]), Context())


def test_the_ssm_client_makes_one_call_with_a_one_second_connect_and_read_timeout() -> None:
    """Made, never called (R1-f8): one call and no retry, waiting at most 1 s to connect and 1 s to read, in the
    function's own region. Two attempts and their backoff could take about 5 s, all of Cognito's time."""
    client = cognito.ssm_client()
    assert client.meta.region_name == "us-east-1"
    options = vars(client.meta.config)  # botocore-stubs leave Config's options untyped
    assert (options["connect_timeout"], options["read_timeout"]) == (1, 1)
    assert options["retries"] == {"total_max_attempts": 1, "mode": "standard"}  # one call in all: no retry


def json_headers() -> HTTPHeaders:
    headers = HTTPHeaders()
    headers["Content-Type"] = "application/x-amz-json-1.1"
    return headers


def answering(respond: Callable[..., AWSResponse]) -> Callable[..., None]:
    """A before-send handler that answers in place of the network: botocore takes the first response one returns,
    though botocore-stubs type every handler as returning None."""
    return cast("Callable[..., None]", respond)


class Raw:
    """A canned HTTP body, as urllib3's response would stream it to botocore."""

    def __init__(self, body: bytes) -> None:
        self.body = body

    def stream(self, **_: object) -> Iterator[bytes]:
        yield self.body


def test_a_failed_ssm_read_is_tried_once(monkeypatch: pytest.MonkeyPatch) -> None:
    """R1-f8: a throttled GetParameter fails the Verify at once; botocore sends it once and never again."""
    client = cognito.ssm_client()
    sent: list[str] = []

    def respond(request: AWSPreparedRequest, **_: object) -> AWSResponse:
        sent.append(request.url)
        body = b'{"__type":"ThrottlingException","message":"Rate exceeded"}'
        return AWSResponse(request.url, 400, json_headers(), Raw(body))

    client.meta.events.register("before-send.ssm.GetParameter", answering(respond))
    monkeypatch.setenv(cognito.KEY_PARAM_ENV, PARAM)
    monkeypatch.setattr(cognito, "ssm_client", lambda: client)
    with pytest.raises(ClientError, match="ThrottlingException"):
        cognito.handler(verify(answer()), Context())
    assert len(sent) == 1


def get_parameter_reply(value: str) -> Callable[..., AWSResponse]:
    """SSM's own answer to GetParameter, as JSON on the wire, for botocore to parse (and, at DEBUG, to log)."""
    body = json.dumps(
        {"Parameter": {"Name": PARAM, "Type": "SecureString", "Value": value, "Version": 2, "DataType": "text"}}
    ).encode()

    def respond(request: AWSPreparedRequest, **_: object) -> AWSResponse:
        return AWSResponse(request.url, 200, json_headers(), Raw(body))

    return respond


def leaked(caplog: pytest.LogCaptureFixture, value: str) -> list[str]:
    """The captured records that hold `value`, in their message or their arguments."""
    return [r.name for r in caplog.records if value in r.getMessage() or value in repr(r.args)]


def test_the_key_reaches_no_log_line_when_the_root_logger_is_at_debug(caplog: pytest.LogCaptureFixture) -> None:
    """R1-f5: at DEBUG botocore logs each response body. A real GetParameter answer, parsed by botocore with the root
    logger at DEBUG, leaves the decrypted value in no record once the SSM client is made; and the same read with
    botocore's logger unset again does log it, so the capture would have seen a leak."""
    caplog.set_level(logging.DEBUG)  # the root logger, as a function at DEBUG would set it
    secret = base64.b64encode(bytes(range(200, 248))).decode()  # made up, and found nowhere else in this file
    client = cognito.ssm_client()
    client.meta.events.register("before-send.ssm.GetParameter", answering(get_parameter_reply(secret)))
    read = cognito.ssm_reader(PARAM, lambda: client)
    assert read() == secret  # botocore parsed the wire answer
    assert leaked(caplog, secret) == []
    assert all(logging.getLogger(name).level == logging.WARNING for name in cognito.QUIET_LOGGERS)

    logging.getLogger("botocore").setLevel(logging.NOTSET)  # the fix taken away: the capture sees the body
    assert read() == secret
    assert "botocore.parsers" in leaked(caplog, secret)


def test_the_reader_makes_its_client_once() -> None:
    client, stubber = stubbed_ssm()
    stubber.add_response("get_parameter", {"Parameter": {"Value": KEY_VALUE}}, {"Name": PARAM, "WithDecryption": True})
    made: list[SSMClient] = []

    def make() -> SSMClient:
        made.append(client)
        return client

    read = cognito.ssm_reader(PARAM, make)
    assert (read(), read()) == (KEY_VALUE, KEY_VALUE)
    assert len(made) == 1


def test_importing_the_triggers_loads_no_boto3_fastapi_or_pydantic() -> None:
    """The import stays light for Cognito's 5 seconds: boto3 waits for the first Verify, and nothing heavy comes."""
    code = (
        "import sys, mypaisa_agent.handlers.cognito\n"
        "heavy = {'boto3', 'botocore', 'fastapi', 'starlette', 'pydantic', 'pydantic_settings', 'anthropic'}\n"
        "print(sorted({m.split('.')[0] for m in sys.modules} & heavy))\n"
        "print('mypaisa_agent.handlers.cognito' in sys.modules)\n"
    )
    run = [sys.executable, "-c", code]
    done = subprocess.run(run, capture_output=True, text=True, check=True, timeout=60)  # noqa: S603 - our interpreter, our script
    assert done.stdout.split("\n")[:2] == ["[]", "True"]
