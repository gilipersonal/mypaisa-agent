"""MA-266 (docs/backend/auth-design.md §7 step 4): the api's Lambda handler, `handlers/api.py`.

Mangum over `create_app()`, built once per container from the environment's settings; it answers API Gateway's REST
proxy event, with API Gateway's request id going back as `x-request-id` and every problem as text, never base64. The
app's start steps (the broker key read from SSM) run on a cold start before any route answers, and a key that cannot
be read fails the invocation closed; the next invocation reads it again. It never runs as the laptop. No test reaches
AWS: SSM is botocore's Stubber, the rest the fakes."""

import asyncio
import base64
import dataclasses
import json
import os
import re
from collections.abc import Iterator
from types import SimpleNamespace
from typing import Any, cast

import boto3
import pytest
from botocore.stub import Stubber
from mangum.exceptions import LifespanFailure
from mangum.types import LambdaContext
from mypy_boto3_ssm import SSMClient

from mypaisa_agent.api.app import create_app
from mypaisa_agent.api.container import Container
from mypaisa_agent.core.config import Settings, get_settings
from mypaisa_agent.gateways.ssm import SsmBrokerKey
from mypaisa_agent.handlers import api as api_handler
from tests.conftest import fake_container

API_GATEWAY_ID = "c6af9ac6-7b61-11e6-9a41-93e8deadbeef"
HOST = "api-dev.mypaisapp.com"
WEB = "https://dashboard-dev.mypaisapp.com"
DEV = Settings(environment="dev", version="0.0.0-test", web_origin=WEB)
KEY_PARAM = "/mypaisa-agent/dev/auth/broker_key"
KEY_VALUE = base64.b64encode(bytes(range(48))).decode()  # made up here
CONTEXT = cast("LambdaContext", SimpleNamespace(aws_request_id="0b2c7b0e-1111-2222-3333-444455556666"))
HEX32 = re.compile(r"[0-9a-f]{32}")


@pytest.fixture(autouse=True)
def no_profile(monkeypatch: pytest.MonkeyPatch) -> None:
    """No credential file or profile of the laptop's is read, and no MYPAISA_ setting of the shell's reaches a test."""
    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "testing")
    monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "testing")
    monkeypatch.setenv("AWS_CONFIG_FILE", "/dev/null")
    monkeypatch.setenv("AWS_SHARED_CREDENTIALS_FILE", "/dev/null")
    for name in ("AWS_PROFILE", "AWS_ENDPOINT_URL", "AWS_ENDPOINT_URL_SSM", "AWS_SESSION_TOKEN"):
        monkeypatch.delenv(name, raising=False)
    for name in [n for n in os.environ if n.startswith("MYPAISA_")]:
        monkeypatch.delenv(name)
    monkeypatch.setattr(boto3, "DEFAULT_SESSION", None)


@pytest.fixture(autouse=True)
def event_loop_of_its_own() -> Iterator[None]:
    """Mangum runs each invocation on the thread's event loop, as the Lambda runtime has one: a fresh one per test."""
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    yield
    loop.close()
    asyncio.set_event_loop(None)


@pytest.fixture(autouse=True)
def a_fresh_container() -> Iterator[None]:
    """Each test is a cold start: no adapter or settings kept from another."""
    api_handler.container_adapter.cache_clear()
    get_settings.cache_clear()
    yield
    api_handler.container_adapter.cache_clear()
    get_settings.cache_clear()


def rest_event(method: str, path: str, headers: dict[str, str] | None = None) -> dict[str, Any]:
    """API Gateway's REST proxy event (payload 1.0) for `{proxy+}`, as the custom domain with no base path sends it."""
    sent = {"Host": HOST, "X-Forwarded-Proto": "https", **(headers or {})}
    return {
        "resource": "/{proxy+}",
        "path": path,
        "httpMethod": method,
        "headers": sent,
        "multiValueHeaders": {k: [v] for k, v in sent.items()},
        "queryStringParameters": None,
        "multiValueQueryStringParameters": None,
        "pathParameters": {"proxy": path.lstrip("/")},
        "stageVariables": None,
        "requestContext": {
            "resourcePath": "/{proxy+}",
            "httpMethod": method,
            "path": f"/dev{path}",
            "stage": "dev",
            "requestId": API_GATEWAY_ID,
            "identity": {"sourceIp": "203.0.113.7"},
        },
        "body": None,
        "isBase64Encoded": False,
    }


@dataclasses.dataclass
class StartedProbe:
    """A readiness probe that passes only once the start steps have run: a route reached before them fails it."""

    started: list[str]
    asked: list[str] = dataclasses.field(default_factory=list[str])
    name: str = "started"

    async def check(self) -> None:
        self.asked.append("asked")
        if not self.started:
            msg = "a route answered before the start steps ran"
            raise RuntimeError(msg)


def stubbed_ssm() -> tuple[SSMClient, Stubber]:
    client: SSMClient = boto3.client("ssm", region_name="us-east-1")  # pyright: ignore[reportUnknownMemberType]
    stubber = Stubber(client)
    stubber.activate()
    return client, stubber


def key_answer() -> dict[str, object]:
    return {"Parameter": {"Name": KEY_PARAM, "Type": "SecureString", "Value": KEY_VALUE, "Version": 2}}


GET_KEY = {"Name": KEY_PARAM, "WithDecryption": True}


# ---------- the answer ----------


def test_ma266_the_handler_answers_a_rest_proxy_event_for_health() -> None:
    out = api_handler.adapter(DEV, fake_container())(rest_event("GET", "/v1/health"), CONTEXT)
    assert out["statusCode"] == 200
    assert out["isBase64Encoded"] is False
    assert json.loads(out["body"]) == {"status": "ok", "version": "0.0.0-test", "environment": "dev"}
    headers = out["headers"]
    assert headers["x-request-id"] == API_GATEWAY_ID  # API Gateway's own, from the event
    assert HEX32.fullmatch(headers["x-mypaisa-trace-id"])
    assert headers["x-mypaisa-trace-id"] != "0" * 32
    assert headers["cache-control"] == "no-store"


def test_ma266_a_problem_goes_back_as_text_never_base64() -> None:
    """Mangum would base64 `application/problem+json`, and API Gateway would hand the browser the base64."""
    out = api_handler.adapter(DEV, fake_container())(rest_event("GET", "/v1/members"), CONTEXT)
    assert (out["statusCode"], out["isBase64Encoded"]) == (401, False)
    assert out["headers"]["content-type"] == "application/problem+json"
    assert json.loads(out["body"])["type"] == "about:blank#unauthenticated"
    assert out["headers"]["cache-control"] == "no-store"
    assert out["headers"]["x-request-id"] == API_GATEWAY_ID


def test_ma266_the_problem_type_is_named_beside_mangums_text_types() -> None:
    assert api_handler.PROBLEM_JSON in api_handler.TEXT_TYPES
    assert "application/json" in api_handler.TEXT_TYPES


# ---------- the start steps on a cold start ----------


def test_ma266_the_start_steps_run_on_a_cold_start_before_any_route_answers() -> None:
    started: list[str] = []

    async def read_the_key() -> None:
        started.append("key")

    probe = StartedProbe(started)
    container = dataclasses.replace(fake_container(probes=[probe]), on_start=(read_the_key,))
    adapter = api_handler.adapter(DEV, container)
    assert started == []  # building it reads nothing
    out = adapter(rest_event("GET", "/v1/health/ready"), CONTEXT)
    assert (out["statusCode"], started, probe.asked) == (200, ["key"], ["asked"])


def test_ma266_a_broker_key_that_cannot_be_read_fails_the_invocation_closed() -> None:
    ssm, stubber = stubbed_ssm()
    stubber.add_client_error("get_parameter", "ParameterNotFound", "made up", 400, expected_params=GET_KEY)
    key = SsmBrokerKey(ssm, KEY_PARAM)
    probe = StartedProbe(["the key is not read: the probe must never be asked"])
    container: Container = dataclasses.replace(fake_container(probes=[probe]), on_start=(key.load,))
    adapter = api_handler.adapter(DEV, container)
    with pytest.raises(LifespanFailure, match="SignInUnavailableError"):
        adapter(rest_event("GET", "/v1/health/ready"), CONTEXT)
    assert probe.asked == []  # no route answered without the key
    assert not key.loaded
    stubber.assert_no_pending_responses()


def test_ma266_a_key_put_after_a_failed_start_is_read_by_the_next_invocation() -> None:
    ssm, stubber = stubbed_ssm()
    stubber.add_client_error("get_parameter", "ParameterNotFound", "made up", 400, expected_params=GET_KEY)
    stubber.add_response("get_parameter", key_answer(), GET_KEY)
    key = SsmBrokerKey(ssm, KEY_PARAM)
    adapter = api_handler.adapter(DEV, dataclasses.replace(fake_container(), on_start=(key.load,)))
    with pytest.raises(LifespanFailure):
        adapter(rest_event("GET", "/v1/health"), CONTEXT)
    assert adapter(rest_event("GET", "/v1/health"), CONTEXT)["statusCode"] == 200
    assert key.loaded
    assert adapter(rest_event("GET", "/v1/health"), CONTEXT)["statusCode"] == 200  # warm: SSM is not asked again
    stubber.assert_no_pending_responses()


# ---------- built once per container, never as the laptop ----------


def test_ma266_the_handler_is_built_once_per_container_from_the_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MYPAISA_ENVIRONMENT", "dev")
    monkeypatch.setenv("MYPAISA_VERSION", "1.2.3")
    built: list[Settings] = []
    real = create_app

    def counted(settings: Settings | None = None, container: Container | None = None) -> Any:
        assert settings is not None
        built.append(settings)
        return real(settings, container)

    monkeypatch.setattr(api_handler, "create_app", counted)
    first = api_handler.handler(rest_event("GET", "/v1/health"), CONTEXT)
    second = api_handler.handler(rest_event("GET", "/v1/health"), CONTEXT)
    assert (first["statusCode"], second["statusCode"]) == (200, 200)
    assert json.loads(second["body"]) == {"status": "ok", "version": "1.2.3", "environment": "dev"}
    assert [s.environment for s in built] == ["dev"]


@pytest.mark.parametrize("environment", [None, "local"])
def test_ma266_the_handler_never_runs_as_the_laptop(monkeypatch: pytest.MonkeyPatch, environment: str | None) -> None:
    if environment is not None:
        monkeypatch.setenv("MYPAISA_ENVIRONMENT", environment)
    with pytest.raises(api_handler.ApiConfigError, match="dev or prod"):
        api_handler.handler(rest_event("GET", "/v1/health"), CONTEXT)
    with pytest.raises(api_handler.ApiConfigError):
        api_handler.adapter(Settings(environment="local"), fake_container())


def test_ma266_a_build_that_failed_is_not_kept(monkeypatch: pytest.MonkeyPatch) -> None:
    with pytest.raises(api_handler.ApiConfigError):
        api_handler.handler(rest_event("GET", "/v1/health"), CONTEXT)
    monkeypatch.setenv("MYPAISA_ENVIRONMENT", "dev")
    get_settings.cache_clear()
    assert api_handler.handler(rest_event("GET", "/v1/health"), CONTEXT)["statusCode"] == 200
