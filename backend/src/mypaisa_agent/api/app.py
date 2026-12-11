"""The FastAPI application, built by a factory so each test, handler and the local stack gets its own.

    uv run uvicorn mypaisa_agent.api.app:create_app --factory --reload

`create_app(settings, container)`: the settings, and the ports every service reads through (`api/container.py`).
With no container it builds the registry's over DynamoDB (making a client, calling nothing); a test, the local app
and the parity gate pass their own.

The Lambda handlers (`api` on Mangum, `stream` on Uvicorn behind the Lambda Web Adapter), the correlation
middleware and OpenTelemetry arrive with MA-266; they wrap this app, they do not change it.
"""

from fastapi import FastAPI

from mypaisa_agent.api import problems
from mypaisa_agent.api.container import Container, build_container
from mypaisa_agent.api.routers import assets, health, members, wealth
from mypaisa_agent.core.config import Settings, get_settings


def create_app(settings: Settings | None = None, container: Container | None = None) -> FastAPI:
    settings = settings or get_settings()
    hide_docs = settings.environment == "prod"
    app = FastAPI(
        title="MyPaisa API",
        version=settings.version,
        docs_url=None if hide_docs else "/docs",
        redoc_url=None,
        openapi_url=None if hide_docs else "/openapi.json",
    )
    app.state.settings = settings  # the one Settings every dependency reads (api/deps.py)
    app.state.container = container or build_container(settings)  # the ports, and the readiness probes
    problems.install(app)
    app.include_router(health.router)
    app.include_router(wealth.router)
    app.include_router(assets.router)
    app.include_router(members.router)
    return app
