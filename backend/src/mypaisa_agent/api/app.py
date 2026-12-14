"""The FastAPI application, built by a factory so each test, handler and the local stack gets its own.

    uv run uvicorn mypaisa_agent.api.app:create_app --factory --reload

`create_app(settings, container)`: the settings, and the ports every service reads through (`api/container.py`).
With no container it builds the registry's over DynamoDB (making a client, calling nothing); a test, the local app
and the parity gate pass their own.

Since MA-75 and MA-185 (docs/backend/auth-design.md §5.1, §5.4): every request passes `api/origin.py`'s guard (the
exact Origin and JSON on every write, `no-store` under `/v1`); the sign-in routes are `/v1/auth/...`; and `/docs` and
`/openapi.json` are served only where `environment` is local [S4]. The container's start steps (reading the broker key
from SSM, checking the admin calls' caller) run once as the app starts, in order, and one that fails stops the start.
No route `/v1/auth/local` is ever built here, in any environment: the laptop's stub sign-in is mounted beside the local
app alone (§6.4, planted test 5).

The Lambda handlers (`api` on Mangum, `stream` on Uvicorn behind the Lambda Web Adapter), the correlation
middleware and OpenTelemetry arrive with MA-266; they wrap this app, they do not change it.
"""

from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from mypaisa_agent.api import origin, problems
from mypaisa_agent.api.container import Container, build_container
from mypaisa_agent.api.routers import assets, auth, health, members, wealth
from mypaisa_agent.core.config import Settings, get_settings


def create_app(settings: Settings | None = None, container: Container | None = None) -> FastAPI:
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
    )
    app.state.settings = settings  # the one Settings every dependency reads (api/deps.py)
    app.state.container = ports  # the ports, and the readiness probes
    problems.install(app)
    origin.install(app, settings)
    app.include_router(health.router)
    app.include_router(wealth.router)
    app.include_router(assets.router)
    app.include_router(members.router)
    app.include_router(auth.router)
    return app
