"""MA-185: the broker key from SSM (docs/backend/auth-design.md §2, §4.4, §6.2).

The SecureString is read once, with decryption, at `load`; the placeholder, anything not base64 and a key under 32
bytes are refused as `identity/broker.py` refuses them; `mac` is that module's `digest` under the key, and refuses
before the key is read. SSM out of reach, throttled, the parameter missing or not allowed are each
`SignInUnavailableError`. The key is never in a repr, a str, a pickle or a log line, even with botocore at DEBUG,
where it logs response bodies. No test reaches AWS: every call is botocore's Stubber, or a canned HTTP answer handed
to botocore before it sends. The key here is made up."""

import asyncio
import base64
import copy
import json
import logging
import pickle
from collections.abc import Callable, Iterator
from typing import cast

import boto3
import pytest
from botocore.awsrequest import AWSPreparedRequest, AWSResponse, HTTPHeaders
from botocore.exceptions import ClientError, EndpointConnectionError, NoCredentialsError
from botocore.stub import Stubber
from mypy_boto3_ssm import SSMClient

from mypaisa_agent.core.errors import SignInUnavailableError
from mypaisa_agent.gateways import ssm
from mypaisa_agent.gateways.ssm import SsmBrokerKey
from mypaisa_agent.identity import broker
from mypaisa_agent.repositories.identity import BrokerKey

pytestmark = pytest.mark.anyio

KEY = bytes(range(48))
KEY_VALUE = base64.b64encode(KEY).decode()
PARAM = "/mypaisa-agent/dev/auth/local_broker_key"
MESSAGE = b"mp-auth-v1|us-east-1_TestPool1|3abc|g_0123456789abcdef0123456789abcdef|C|google|1001"


@pytest.fixture(autouse=True)
def no_profile(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "testing")
    monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "testing")
    monkeypatch.setenv("AWS_DEFAULT_REGION", "us-east-1")
    monkeypatch.setenv("AWS_CONFIG_FILE", "/dev/null")
    monkeypatch.setenv("AWS_SHARED_CREDENTIALS_FILE", "/dev/null")
    for name in ("AWS_PROFILE", "AWS_ENDPOINT_URL", "AWS_ENDPOINT_URL_SSM", "AWS_SESSION_TOKEN"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setattr(boto3, "DEFAULT_SESSION", None)


@pytest.fixture(autouse=True)
def quiet_loggers_put_back() -> Iterator[None]:
    held = {name: logging.getLogger(name).level for name in ssm.QUIET_LOGGERS}
    for name in held:
        logging.getLogger(name).setLevel(logging.NOTSET)
    yield
    for name, level in held.items():
        logging.getLogger(name).setLevel(level)


def ssm_client() -> SSMClient:
    return boto3.client("ssm", region_name="us-east-1")  # pyright: ignore[reportUnknownMemberType]


def stubbed(value: str | None = KEY_VALUE) -> tuple[SsmBrokerKey, Stubber]:
    client = ssm_client()
    stubber = Stubber(client)
    parameter: dict[str, object] = {"Name": PARAM, "Type": "SecureString", "Version": 2}
    if value is not None:
        parameter["Value"] = value
    stubber.add_response("get_parameter", {"Parameter": parameter}, {"Name": PARAM, "WithDecryption": True})
    stubber.activate()
    return SsmBrokerKey(client, PARAM), stubber


def test_the_key_meets_its_port() -> None:
    port: BrokerKey = SsmBrokerKey(ssm_client(), PARAM)
    assert port is not None


def test_making_it_reads_nothing() -> None:
    client = ssm_client()
    stubber = Stubber(client)
    stubber.activate()  # no response queued: any call would raise
    key = SsmBrokerKey(client, PARAM)
    assert not key.loaded


async def test_the_key_is_read_once_decrypted_and_macs_as_the_broker_does() -> None:
    key, stubber = stubbed()
    await key.load()
    await key.load()  # a second load reads nothing: one response was queued
    stubber.assert_no_pending_responses()
    assert key.loaded
    assert key.mac(MESSAGE) == broker.digest(KEY, MESSAGE)
    assert len(key.mac(MESSAGE)) == broker.MAC_BYTES


async def test_loads_at_once_share_one_read() -> None:
    key, stubber = stubbed()
    await asyncio.gather(key.load(), key.load(), key.load())
    stubber.assert_no_pending_responses()
    assert key.mac(MESSAGE) == broker.digest(KEY, MESSAGE)


def test_a_mac_before_the_key_is_read_is_refused() -> None:
    key, _ = stubbed()
    with pytest.raises(SignInUnavailableError, match="not read at start"):
        key.mac(MESSAGE)


@pytest.mark.parametrize(
    ("value", "words"),
    [
        pytest.param(broker.PLACEHOLDER, "placeholder", id="placeholder"),
        pytest.param(base64.b64encode(bytes(31)).decode(), "shorter than 32 bytes", id="short"),
        pytest.param("not base64 at all!", "not standard base64", id="not-base64"),
        pytest.param(KEY_VALUE + "\n", "not standard base64", id="trailing-newline"),
    ],
)
async def test_a_key_that_cannot_be_used_is_refused_and_never_kept(value: str, words: str) -> None:
    key, _ = stubbed(value)
    with pytest.raises(SignInUnavailableError, match=words) as caught:
        await key.load()
    assert isinstance(caught.value.__cause__, broker.BrokerKeyError)
    assert not key.loaded
    with pytest.raises(SignInUnavailableError):
        key.mac(MESSAGE)


async def test_an_answer_with_no_value_is_unavailable() -> None:
    key, _ = stubbed(value=None)
    with pytest.raises(SignInUnavailableError):
        await key.load()
    assert not key.loaded


@pytest.mark.parametrize(
    "code",
    [
        "ParameterNotFound",
        "AccessDeniedException",
        "ThrottlingException",
        "InternalServerError",
        "ExpiredTokenException",
    ],
)
async def test_each_ssm_error_that_means_the_key_cannot_be_read_is_unavailable(code: str) -> None:
    client = ssm_client()
    stubber = Stubber(client)
    stubber.add_client_error("get_parameter", code, "made up", 400)
    stubber.activate()
    key = SsmBrokerKey(client, PARAM)
    with pytest.raises(SignInUnavailableError) as caught:
        await key.load()
    assert isinstance(caught.value.__cause__, ClientError)
    assert not key.loaded


async def test_an_error_ssm_has_no_reason_to_send_is_raised_as_it_came() -> None:
    client = ssm_client()
    stubber = Stubber(client)
    stubber.add_client_error("get_parameter", "ValidationException", "made up", 400)
    stubber.activate()
    with pytest.raises(ClientError):
        await SsmBrokerKey(client, PARAM).load()


class Raising:
    def __init__(self, error: Exception) -> None:
        self.error = error

    def get_parameter(self, **_: object) -> object:
        raise self.error


@pytest.mark.parametrize("error", [EndpointConnectionError(endpoint_url="https://ssm"), NoCredentialsError()])
async def test_ssm_out_of_reach_is_unavailable(error: Exception) -> None:
    key = SsmBrokerKey(cast("SSMClient", Raising(error)), PARAM)
    with pytest.raises(SignInUnavailableError):
        await key.load()


async def test_no_repr_str_or_pickle_holds_the_key() -> None:
    key, _ = stubbed()
    await key.load()
    shown = (repr(key), str(key), f"{key}", f"{key!r}")
    assert all(PARAM in s and "loaded=True" in s for s in shown)
    held = (KEY_VALUE, KEY.hex(), repr(KEY), str(KEY))
    assert [(s, h) for s in shown for h in held if h in s] == []
    with pytest.raises(TypeError, match="never pickled"):
        pickle.dumps(key)
    with pytest.raises(TypeError, match="never pickled"):
        copy.copy(key)


def json_headers() -> HTTPHeaders:
    headers = HTTPHeaders()
    headers["Content-Type"] = "application/x-amz-json-1.1"
    return headers


class Raw:
    def __init__(self, body: bytes) -> None:
        self.body = body

    def stream(self, **_: object) -> Iterator[bytes]:
        yield self.body


async def test_the_key_reaches_no_log_line_even_with_botocore_at_debug(caplog: pytest.LogCaptureFixture) -> None:
    """MA-109 R1-f5, here too: botocore logs GetParameter's decrypted body at DEBUG. Making the gateway holds its
    loggers at WARNING, so the key's value never reaches a log, whatever the root logger is set to."""
    client = ssm_client()
    body = json.dumps({"Parameter": {"Name": PARAM, "Type": "SecureString", "Value": KEY_VALUE, "Version": 2}})
    sent: list[str] = []

    def respond(request: AWSPreparedRequest, **_: object) -> AWSResponse:
        sent.append(request.url)
        return AWSResponse(request.url, 200, json_headers(), Raw(body.encode()))

    client.meta.events.register("before-send", cast("Callable[..., None]", respond))
    with caplog.at_level(logging.DEBUG):
        logging.getLogger("botocore").setLevel(logging.DEBUG)  # as a laptop's debug run would set it
        key = SsmBrokerKey(client, PARAM)
        await key.load()
        logging.getLogger(__name__).debug("loaded %r", key)
    assert len(sent) == 1
    assert key.mac(MESSAGE) == broker.digest(KEY, MESSAGE)
    assert all(logging.getLogger(n).level == logging.WARNING for n in ssm.QUIET_LOGGERS)
    assert "loaded SsmBrokerKey" in caplog.text  # the log was captured, and holds no key
    assert KEY_VALUE not in caplog.text


async def test_with_its_loggers_left_at_debug_botocore_would_log_the_key(caplog: pytest.LogCaptureFixture) -> None:
    """The planted half of the test above: the same read with botocore's logger put back to DEBUG after the gateway is
    made logs the value, so the test above is proved to see it if it were there."""
    client = ssm_client()
    body = json.dumps({"Parameter": {"Name": PARAM, "Type": "SecureString", "Value": KEY_VALUE, "Version": 2}})

    def respond(request: AWSPreparedRequest, **_: object) -> AWSResponse:
        return AWSResponse(request.url, 200, json_headers(), Raw(body.encode()))

    client.meta.events.register("before-send", cast("Callable[..., None]", respond))
    with caplog.at_level(logging.DEBUG):
        key = SsmBrokerKey(client, PARAM)
        logging.getLogger("botocore").setLevel(logging.DEBUG)
        await key.load()
    assert KEY_VALUE in caplog.text
