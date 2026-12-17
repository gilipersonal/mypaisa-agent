from collections.abc import AsyncIterator, Sequence
from datetime import UTC, datetime

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from mypaisa_agent.api.app import create_app
from mypaisa_agent.api.container import Container
from mypaisa_agent.core.config import Settings
from mypaisa_agent.repositories.probes import ReadinessProbe
from tests.fakes import (
    FakeKinds,
    FakeMembers,
    FakeRates,
    FakeRecords,
    FakeSettings,
    FakeStore,
    FixedClock,
    sign_in_fakes,
)

# The stub's day (home-slice-design S6): 2 Dec 2026, mid-morning in London.
TEST_NOW = datetime(2026, 12, 2, 9, 0, tzinfo=UTC)


def fake_container(store: FakeStore | None = None, probes: Sequence[ReadinessProbe] = ()) -> Container:
    """The api's ports over one in-memory store (an empty one by default), and a clock fixed on the stub's day."""
    store = store or FakeStore()
    return Container(
        records=FakeRecords(store),
        kinds=FakeKinds(store),
        members=FakeMembers(store),
        household=FakeSettings(store),
        rates=FakeRates(store),
        clock=FixedClock(TEST_NOW),
        probes=tuple(probes),
        **sign_in_fakes(store),
    )


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


@pytest.fixture
def settings() -> Settings:
    return Settings(environment="local", version="0.0.0-test")


@pytest.fixture
def app(settings: Settings) -> FastAPI:
    return create_app(settings, fake_container())


@pytest.fixture
async def client(app: FastAPI) -> AsyncIterator[AsyncClient]:
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c
