"""The FastAPI application, built by a factory so each test, handler and the local stack gets its own.

    uv run uvicorn mypaisa_agent.api.app:create_app --factory --reload

`create_app(settings, container)`: the settings, and the ports every service reads through (`api/container.py`).
With no container it builds the registry's over DynamoDB (making a client, calling nothing); a test, the local app
and the parity gate pass their own.

Since MA-75 and MA-185 (docs/backend/auth-design.md §5.1, §5.4): every request passes `api/origin.py`'s guard (the
exact Origin and JSON on every write, `no-store` under `/v1`); the sign-in routes are `/v1/auth/...`; and `/docs` and
`/openapi.json` are served only where `environment` is local [S4]. The container's start steps (reading the broker key
from SSM, checking the admin calls' caller) run once as the app starts, in order, and one that fails stops the start;
on Lambda, Mangum runs them as each invocation starts, and once done they return at once (`handlers/api.py`).
No route `/v1/auth/local` is ever built here, in any environment: the laptop's stub sign-in is mounted beside the local
app alone (§6.4, planted test 5).

Since MA-266 (§7 step 4): every answer, 2xx to 5xx, carries `x-request-id` and `x-mypaisa-trace-id`, and each request
is a span named for its route template, through `tracer_provider` (else `api/middleware.py`'s `tracer_provider()`);
FastAPI's own telemetry is off, so nothing is traced twice and no request body reaches a span processor. The api's
Lambda handler, `handlers/api.py`, puts Mangum over this app; the stream's comes with MA-30.

Since MA-478: a `GET` under `/v1` answered 200 with JSON of 2 KB or more goes gzipped to a caller that takes it; the
sign-in routes, any answer that sets a cookie, the writes, the problems and the streams do not (`api/middleware.py`).

Since MA-459: `PATCH /v1/records/{record_id}` corrects one figure of a record in place (`api/routers/records.py`), the
first route that writes to the records.

Since MA-148: `POST /v1/documents/{document_id}/open` opens a kept file (`api/routers/documents.py`).
"""

from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from typing import Final

from fastapi import FastAPI
from fastapi.telemetry import TelemetryConfig
from opentelemetry.trace import TracerProvider

from mypaisa_agent.api import middleware, origin, problems
from mypaisa_agent.api.container import Container, build_container
from mypaisa_agent.api.routers import assets, auth, debts, documents, health, members, records, wealth
from mypaisa_agent.core.config import Settings, get_settings

# FastAPI's own OpenTelemetry, off: the spans are OpenTelemetry's FastAPI instrumentation's (`api/middleware.py`)
NO_NATIVE_TELEMETRY: Final[TelemetryConfig] = {
    "tracing": False,
    "metrics": False,
    "logs": False,
    "operation_spans": False,
    "auto_configure": False,
}


def create_app(
    settings: Settings | None = None,
    container: Container | None = None,
    *,
    tracer_provider: TracerProvider | None = None,
) -> FastAPI:
    settings = settings or get_settings()
    ports = container or build_container(settings)

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncGenerator[None]:
        for step in ports.on_start:
            await step()
        yield

    show_docs = settings.environment == "local"
    app = FastAPI(
        title="MyPaisa API",
        version=settings.version,
        docs_url="/docs" if show_docs else None,
        redoc_url=None,
        openapi_url="/openapi.json" if show_docs else None,
        lifespan=lifespan,
        telemetry=NO_NATIVE_TELEMETRY,
    )
    app.state.settings = settings  # the one Settings every dependency reads (api/deps.py)
    app.state.container = ports  # the ports, and the readiness probes
    problems.install(app)
    origin.install(app, settings)
    middleware.install(app, tracer_provider or middleware.tracer_provider())
    app.include_router(health.router)
    app.include_router(wealth.router)
    app.include_router(assets.router)
    app.include_router(debts.router)
    app.include_router(records.router)
    app.include_router(documents.router)
    app.include_router(members.router)
    app.include_router(auth.router)
    return app
