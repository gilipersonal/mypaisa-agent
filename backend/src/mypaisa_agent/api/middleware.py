"""Correlation on every answer, a span per route (MA-266; docs/backend/auth-design.md §7 step 4), and the larger reads
compressed (MA-478).

`install(app, tracer_provider)` puts them on an app, once (`api/app.py` calls it):

- **A span per route.** OpenTelemetry's FastAPI instrumentation records one server span a request, named for its route
  template and carrying it as `http.route` (`GET /v1/assets/{record_id}`, never the id itself), through
  `tracer_provider`. `tracer_provider()` below is the process's provider once one is set (the exporter MA-232 brings,
  the laptop's collector), and until then one of the app's own that records spans and exports none, so every answer
  still names a real trace. No URL is left out, whatever `OTEL_PYTHON_*_EXCLUDED_URLS` says, and no span is made for
  each ASGI send and receive. FastAPI's own telemetry is off (`api/app.py`), so nothing is traced twice.
- **Two ids on every answer, 2xx to 5xx.** `x-request-id` is API Gateway's request id: the Lambda event's
  `requestContext.requestId`, which Mangum hands the app in its scope (`aws.event`); off API Gateway, one
  `x-amzn-requestid` header; else a fresh UUID. An id is taken only in a form safe in a header and a log line (letters,
  digits and `+/=_-`, at most 128), else the next source is read. `x-mypaisa-trace-id` is the current trace's id, 32
  hex digits: the server span's, read as the answer starts. With no span current (a provider that records nothing, or
  the instrumentation itself failing) it is the all-zero id W3C trace context reserves for "no trace", never a made-up
  one. Under `/v1` the answer is also `Cache-Control: no-store`, as `api/origin.py`'s guard makes it.
- **A larger read goes gzipped** to a caller whose `Accept-Encoding` takes gzip (`Compression`): a `GET` under `/v1`
  answered 200 with JSON of `COMPRESS_FROM` bytes or more. Everything else goes as the route made it, so that no
  secret is compressed beside text a caller chose, which is how BREACH reads a secret from an answer's length:
  nothing under `/v1/auth`, no answer that sets a cookie, no write (its answer can repeat what was sent, and a kept
  file's link is signed), no problem and no stream. A read keeps to this by never repeating a caller's own text in an
  answer large enough to compress: `backend/tests/api/test_compression.py` refuses a read that takes free text. The
  compressed body leaves the Lambda as base64, which API Gateway turns back into bytes only while the REST API's
  binary media types are `*/*` (`infra/modules/mypaisa/api.tf`).

The two ids have to reach the answers made outside every middleware an app adds, Starlette's own 500 above all, which
its error middleware writes outside them. So `Correlation` is not added with `add_middleware`: `install` wraps the
stack the app builds, after the instrumentation has wrapped it, and so sits outermost, outside the error middleware and
the span. Its send sees the span current, since the instrumentation sends inside it. The stack is still built when the
app first answers, so middleware and routes added after `create_app` (the local app's) are inside it too."""

import re
import uuid
from collections.abc import Callable, Mapping
from http import HTTPStatus
from typing import Final, cast, override

from fastapi import FastAPI
from opentelemetry import trace
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
from opentelemetry.sdk.trace import TracerProvider as RecordingTracerProvider
from starlette.datastructures import Headers, MutableHeaders
from starlette.middleware.gzip import GZipResponder
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from mypaisa_agent.api import origin

REQUEST_ID: Final = "x-request-id"
TRACE_ID: Final = "x-mypaisa-trace-id"
AMZN_REQUEST_ID: Final = b"x-amzn-requestid"
NO_TRACE: Final = trace.format_trace_id(trace.INVALID_TRACE_ID)  # W3C's all-zero id: there is no trace
SAFE_ID: Final = re.compile(r"[0-9A-Za-z+/=_-]{1,128}")  # API Gateway's: a UUID (REST), base64 (HTTP API)

AUTH: Final = "/v1/auth"
JSON: Final = "application/json"
COMPRESS_FROM: Final = 2048  # bytes: below it an answer is a packet or two either way
GZIP_LEVEL: Final = 6  # zlib's own default: Home is 12.4 KB of 98, against 12.0 at level 9 in over twice the time


def tracer_provider() -> trace.TracerProvider:
    """The process's tracer provider once one is set; until then a provider of the app's own that records spans and
    exports none. Set the process's before building the app: one set later is not read."""
    provider = trace.get_tracer_provider()
    if isinstance(provider, trace.ProxyTracerProvider):  # what the API answers until a provider is set
        return RecordingTracerProvider(shutdown_on_exit=False)
    return provider


class Correlation:
    """The outermost ASGI layer `install` puts on an app: the request id and the trace id on every answer, and
    `no-store` under `/v1`. Its inner app is `app`, as Starlette's middleware name theirs: FastAPI follows that chain
    to find the instrumentation, and turns its own off when it does."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        request_id = request_id_of(scope)
        if origin.versioned(scope["path"]):
            send = origin.no_store(send)

        async def sending(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                headers[REQUEST_ID] = request_id
                headers[TRACE_ID] = current_trace_id()
            await send(message)

        await self.app(scope, receive, sending)


class Compression:
    """Gzip for a larger read, and nothing else (the module's words say what is left alone, and why)."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if may_compress(scope):
            await _ReadResponder(self.app, COMPRESS_FROM, GZIP_LEVEL)(scope, receive, send)
        else:
            await self.app(scope, receive, send)


def may_compress(scope: Scope) -> bool:
    """Whether the request is a read whose answer may be gzipped: a `GET` under `/v1`, outside `/v1/auth`, from a
    caller that takes gzip."""
    if scope["type"] != "http" or scope["method"] != "GET":
        return False
    path: str = scope["path"]
    if not origin.versioned(path) or path == AUTH or path.startswith(f"{AUTH}/"):
        return False
    return "gzip" in Headers(scope=scope).get("accept-encoding", "")


class _ReadResponder(GZipResponder):
    """Starlette's gzip, for an answer that is 200, JSON and sets no cookie; any other goes on untouched."""

    left_alone = False

    @override
    async def send_with_compression(self, message: Message) -> None:
        if message["type"] == "http.response.start":
            headers = Headers(raw=message["headers"])
            media_type = headers.get("content-type", "").partition(";")[0].strip().lower()
            self.left_alone = message["status"] != HTTPStatus.OK or media_type != JSON or "set-cookie" in headers
        if self.left_alone:
            await self.send(message)
        else:
            await super().send_with_compression(message)


def request_id_of(scope: Scope) -> str:
    """API Gateway's request id from the Lambda event; else the one `x-amzn-requestid` header; else a fresh UUID.
    Each only in a safe form."""
    event = scope.get("aws.event")
    given = _section(cast("Mapping[str, object]", event), "requestContext").get("requestId") if event else None
    if isinstance(given, str) and SAFE_ID.fullmatch(given):
        return given
    headers = cast("list[tuple[bytes, bytes]]", scope["headers"])
    sent = [value for name, value in headers if name == AMZN_REQUEST_ID]
    if len(sent) == 1 and SAFE_ID.fullmatch(text := sent[0].decode("latin-1")):
        return text
    return str(uuid.uuid4())


def current_trace_id() -> str:
    """The current span's trace id as 32 hex digits, or `NO_TRACE` with no span current."""
    context = trace.get_current_span().get_span_context()
    return trace.format_trace_id(context.trace_id) if context.is_valid else NO_TRACE


def install(app: FastAPI, provider: trace.TracerProvider) -> None:
    """Instrument `app` through `provider`, put `Compression` around the request guard and the routes, and
    `Correlation` outermost, before the app first answers. A second install is a `RuntimeError`."""
    if getattr(app.state, "correlated", False):
        msg = "the correlation middleware is installed once"
        raise RuntimeError(msg)
    if app.middleware_stack is not None:
        msg = "the correlation middleware is installed before the app first answers"
        raise RuntimeError(msg)
    app.add_middleware(Compression)
    FastAPIInstrumentor.instrument_app(
        app, tracer_provider=provider, excluded_urls="", exclude_spans=["receive", "send"]
    )
    _wrap_stack(app, Correlation)
    app.state.correlated = True


def _wrap_stack(app: FastAPI, outer: Callable[[ASGIApp], ASGIApp]) -> None:
    """Make `app` build its stack as it does now, then put `outer` around it."""
    build = app.build_middleware_stack

    def build_middleware_stack() -> ASGIApp:
        return outer(build())

    app.build_middleware_stack = build_middleware_stack


def _section(holder: Mapping[str, object], name: str) -> Mapping[str, object]:
    """`holder[name]` if it is a mapping, else an empty one; `holder` itself may be anything Mangum put in the scope."""
    value = holder.get(name) if isinstance(holder, dict) else None
    return cast("dict[str, object]", value) if isinstance(value, dict) else {}
