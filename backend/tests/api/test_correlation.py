"""MA-266 (docs/backend/auth-design.md §7 step 4): every answer the app makes, 2xx to 5xx, a refusal, a 422 and
Starlette's own 500 included, carries `x-request-id` and `x-mypaisa-trace-id`, and every `/v1` answer stays
`Cache-Control: no-store` (the 500 too); each request is one server span named for its route template, with
`http.route`. `api/middleware.py`. No test reaches AWS."""

import re
import uuid
from collections.abc import Awaitable, Callable

import pytest
from fastapi import FastAPI, Request, Response
from httpx import ASGITransport, AsyncClient
from opentelemetry import trace
from opentelemetry.sdk.trace import ReadableSpan, TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter
from starlette.types import Scope

from mypaisa_agent.api import middleware
from mypaisa_agent.api.app import create_app
from mypaisa_agent.core.config import Settings
from tests.conftest import fake_container

pytestmark = pytest.mark.anyio

WEB = "https://dashboard-dev.mypaisapp.com"
SETTINGS = Settings(environment="dev", version="0.0.0-test", web_origin=WEB)
HEX32 = re.compile(r"[0-9a-f]{32}")
API_GATEWAY_ID = "c6af9ac6-7b61-11e6-9a41-93e8deadbeef"


def recording() -> tuple[TracerProvider, InMemorySpanExporter]:
    exporter = InMemorySpanExporter()
    provider = TracerProvider(shutdown_on_exit=False)
    provider.add_span_processor(SimpleSpanProcessor(exporter))
    return provider, exporter


def planted(provider: trace.TracerProvider | None = None) -> FastAPI:
    """The shipped app, with two routes of a test's own: one whose query a caller can get wrong, one that raises."""
    app = create_app(SETTINGS, fake_container(), tracer_provider=provider)

    @app.get("/v1/needs-a-number")
    async def needs_a_number(n: int) -> dict[str, int]:
        return {"n": n}

    @app.get("/v1/boom")
    async def boom() -> None:
        msg = "an error the answer must not name"
        raise RuntimeError(msg)

    return app


async def ask(app: FastAPI, method: str, path: str, headers: dict[str, str] | None = None) -> Response:
    transport = ASGITransport(app=app, raise_app_exceptions=False)
    async with AsyncClient(transport=transport, base_url=WEB) as client:
        r = await client.request(method, path, headers=headers or {})
    return Response(content=r.content, status_code=r.status_code, headers=dict(r.headers))


ANSWERS = [
    ("GET", "/v1/health", 200),
    ("GET", "/v1/members", 401),  # no session
    ("POST", "/v1/members", 403),  # the request guard's refusal: no Origin
    ("GET", "/v1/no-such-thing", 404),
    ("OPTIONS", "/v1/members", 405),  # a read the route does not take
    ("GET", "/v1/needs-a-number?n=x", 422),
    ("GET", "/v1/boom", 500),  # written by Starlette's error middleware, outside every middleware an app adds
]


@pytest.mark.parametrize(("method", "path", "status"), ANSWERS)
async def test_ma266_every_answer_carries_a_request_id_and_a_trace_id_and_is_no_store(
    method: str, path: str, status: int
) -> None:
    r = await ask(planted(), method, path)
    assert r.status_code == status
    assert uuid.UUID(r.headers["x-request-id"]).version == 4  # a fresh one: no API Gateway here
    assert HEX32.fullmatch(r.headers["x-mypaisa-trace-id"])
    assert r.headers["x-mypaisa-trace-id"] != middleware.NO_TRACE
    assert r.headers["cache-control"] == "no-store"


async def test_ma266_the_500_says_nothing_of_the_error_and_still_carries_both_ids() -> None:
    r = await ask(planted(), "GET", "/v1/boom")
    assert (r.status_code, r.headers["content-type"]) == (500, "application/problem+json")
    assert b"must not name" not in r.body
    assert {"x-request-id", "x-mypaisa-trace-id"} <= set(r.headers)


async def test_ma266_an_answer_outside_v1_carries_both_ids_and_no_forced_no_store() -> None:
    r = await ask(planted(), "GET", "/not-versioned")
    assert r.status_code == 404
    assert {"x-request-id", "x-mypaisa-trace-id"} <= set(r.headers)
    assert "cache-control" not in r.headers


async def test_ma266_each_request_gets_its_own_request_id_and_trace_id() -> None:
    app = planted()
    first, second = await ask(app, "GET", "/v1/health"), await ask(app, "GET", "/v1/health")
    assert first.headers["x-request-id"] != second.headers["x-request-id"]
    assert first.headers["x-mypaisa-trace-id"] != second.headers["x-mypaisa-trace-id"]


# ---------- the span: one a request, named for the route template ----------


def server_spans(exporter: InMemorySpanExporter) -> list[ReadableSpan]:
    return [s for s in exporter.get_finished_spans() if s.kind is trace.SpanKind.SERVER]


async def test_ma266_a_request_is_one_span_named_for_its_route_template_not_its_path() -> None:
    provider, exporter = recording()
    r = await ask(planted(provider), "GET", "/v1/assets/r-123")
    assert r.status_code == 401  # matched, then refused for want of a session
    (span,) = exporter.get_finished_spans()  # one span: no span for each ASGI send and receive
    assert span.kind is trace.SpanKind.SERVER
    assert span.name == "GET /v1/assets/{record_id}"
    assert span.attributes is not None
    assert span.attributes["http.route"] == "/v1/assets/{record_id}"
    assert "r-123" not in span.name


@pytest.mark.parametrize(("method", "path", "status"), ANSWERS)
async def test_ma266_the_trace_id_sent_is_the_server_spans(method: str, path: str, status: int) -> None:
    provider, exporter = recording()
    r = await ask(planted(provider), method, path)
    assert r.status_code == status
    (span,) = server_spans(exporter)
    assert span.context is not None
    assert r.headers["x-mypaisa-trace-id"] == trace.format_trace_id(span.context.trace_id)


async def test_ma266_the_500s_span_records_the_error() -> None:
    provider, exporter = recording()
    await ask(planted(provider), "GET", "/v1/boom")
    (span,) = server_spans(exporter)
    assert span.status.status_code is trace.StatusCode.ERROR
    assert span.attributes is not None
    assert span.attributes["http.route"] == "/v1/boom"


async def test_ma266_with_a_provider_that_records_nothing_the_trace_id_says_there_is_none() -> None:
    """Never a made-up id: W3C's all-zero id, which no trace has."""
    r = await ask(planted(trace.NoOpTracerProvider()), "GET", "/v1/health")
    assert r.status_code == 200
    assert r.headers["x-mypaisa-trace-id"] == middleware.NO_TRACE == "0" * 32
    assert uuid.UUID(r.headers["x-request-id"])


def test_ma266_with_no_span_current_the_trace_id_is_the_all_zero_one() -> None:
    assert middleware.current_trace_id() == middleware.NO_TRACE


def test_ma266_until_the_process_sets_a_provider_the_app_records_with_its_own() -> None:
    made = middleware.tracer_provider()
    assert isinstance(made, TracerProvider)
    assert made is not middleware.tracer_provider()  # one each: no app shares the made one


def test_ma266_once_the_process_sets_a_provider_the_app_uses_it(monkeypatch: pytest.MonkeyPatch) -> None:
    process, _ = recording()
    monkeypatch.setattr(trace, "get_tracer_provider", lambda: process)
    assert middleware.tracer_provider() is process


# ---------- where the request id comes from ----------


def scope_of(headers: list[tuple[bytes, bytes]], event: object = None) -> Scope:
    scope: Scope = {"type": "http", "path": "/v1/health", "headers": headers}
    if event is not None:
        scope["aws.event"] = event
    return scope


def test_ma266_api_gateways_request_id_comes_from_the_lambda_event_first() -> None:
    event = {"requestContext": {"requestId": API_GATEWAY_ID}}
    other = str(uuid.uuid4()).encode()
    assert middleware.request_id_of(scope_of([(b"x-amzn-requestid", other)], event)) == API_GATEWAY_ID


def test_ma266_off_api_gateway_one_safe_x_amzn_requestid_header_is_taken() -> None:
    assert middleware.request_id_of(scope_of([(b"x-amzn-requestid", API_GATEWAY_ID.encode())])) == API_GATEWAY_ID


@pytest.mark.parametrize(
    "event",
    [
        {},
        {"requestContext": None},
        {"requestContext": {"requestId": 7}},
        {"requestContext": {"requestId": "has a space"}},
        {"requestContext": {"requestId": ""}},
        {"requestContext": {"requestId": "x" * 129}},
        {"requestContext": {"requestId": "line\r\nbreak"}},
        "not a mapping",
    ],
)
def test_ma266_an_event_with_no_safe_request_id_gets_a_fresh_one(event: object) -> None:
    got = middleware.request_id_of(scope_of([], event))
    assert uuid.UUID(got).version == 4


@pytest.mark.parametrize(
    "headers",
    [
        [(b"x-amzn-requestid", b"has a space")],
        [(b"x-amzn-requestid", b"x" * 129)],
        [(b"x-amzn-requestid", b"<script>")],
        [(b"x-amzn-requestid", b"a"), (b"x-amzn-requestid", b"b")],  # two: neither is taken
        [(b"x-request-id", API_GATEWAY_ID.encode())],  # the answer's header is never read from the request
    ],
)
def test_ma266_an_unsafe_or_doubled_header_is_never_taken(headers: list[tuple[bytes, bytes]]) -> None:
    got = middleware.request_id_of(scope_of(headers))
    assert got != API_GATEWAY_ID
    assert uuid.UUID(got).version == 4


async def test_ma266_a_safe_x_amzn_requestid_header_goes_back_as_x_request_id() -> None:
    r = await ask(planted(), "GET", "/v1/health", {"x-amzn-requestid": API_GATEWAY_ID})
    assert r.headers["x-request-id"] == API_GATEWAY_ID


async def test_ma266_a_route_cannot_set_its_own_request_id() -> None:
    app = planted()

    @app.get("/v1/sets-its-own")
    async def sets_its_own(response: Response) -> None:
        response.headers["x-request-id"] = "chosen-by-the-route"

    r = await ask(app, "GET", "/v1/sets-its-own")
    assert r.headers["x-request-id"] != "chosen-by-the-route"


# ---------- outermost, and installed once ----------


async def test_ma266_a_middleware_added_after_create_app_is_inside_it() -> None:
    """The local app adds its own after `create_app` (scripts/local/app.py): its refusal carries both ids too."""
    app = planted()

    @app.middleware("http")
    async def refuse(_: Request, __: Callable[[Request], Awaitable[Response]]) -> Response:
        return Response(status_code=403)

    r = await ask(app, "GET", "/v1/health")
    assert r.status_code == 403
    assert {"x-request-id", "x-mypaisa-trace-id"} <= set(r.headers)
    assert r.headers["cache-control"] == "no-store"


def test_ma266_a_second_install_is_refused() -> None:
    app = create_app(SETTINGS, fake_container())
    with pytest.raises(RuntimeError, match="installed once"):
        middleware.install(app, trace.NoOpTracerProvider())


async def test_ma266_an_install_after_the_app_first_answered_is_refused() -> None:
    app = FastAPI()
    await ask(app, "GET", "/")
    with pytest.raises(RuntimeError, match="before the app first answers"):
        middleware.install(app, trace.NoOpTracerProvider())
