"""Home's api over household-v5, seeded as the laptop seeds it (MA-388 AC6): the seed's own plan (`build_plan`) run
through `seed.run.seed` into the in-memory fakes, with a clock that starts on the stub's day (2 Dec 2026, 09:00 UTC) and
moves on 1 ms a write, so members and records keep the file's order (S3). The services read the same clock, so the
household's today is the stub's. Who asks is set as the local app sets it: by overriding `CurrentMember`, for any
member (`asking`'s `member_id`: Akash for Home, Akash or Mashu for Assets, MA-217); `with_viewer` adds the viewer the
seed never writes."""

import asyncio
import copy
from collections.abc import Generator
from contextlib import contextmanager
from datetime import timedelta

from fastapi import FastAPI
from fastapi.testclient import TestClient

from mypaisa_agent.api.app import create_app
from mypaisa_agent.api.container import Container
from mypaisa_agent.api.deps import get_current_member
from mypaisa_agent.core.config import Settings
from mypaisa_agent.domain.members import Member, Principal, Role
from mypaisa_agent.seed.run import PlannedIds, SeedPorts, seed
from mypaisa_agent.services.records import RecordWriteService
from tests.fakes import (
    FakeKinds,
    FakeMembers,
    FakeRates,
    FakeRecords,
    FakeSettings,
    FakeStore,
    FakeUnitOfWork,
    TickingClock,
    sign_in_fakes,
)
from tests.household import T0
from tests.seedkit import PORTFOLIO, plan_of, v5


def seeded(*, empty: bool = False) -> tuple[FakeStore, TickingClock]:
    """The store holding household-v5 as the seed writes it (with no assets and no debts when `empty`), and the clock
    that wrote it, now past the last write."""
    figures = copy.deepcopy(v5())
    if empty:
        figures["assets"] = []
        figures["debts"] = []
    plan = plan_of(figures)
    store = FakeStore()
    clock = TickingClock(T0)
    ids = PlannedIds()
    ports = SeedPorts(
        service=RecordWriteService(
            kinds=FakeKinds(store),
            records=FakeRecords(store),
            members=FakeMembers(store),
            uow=FakeUnitOfWork(store),
            clock=clock,
            ids=ids,
        ),
        kinds=FakeKinds(store),
        members=FakeMembers(store),
        records=FakeRecords(store),
        household=FakeSettings(store),
        rates=FakeRates(store),
        ids=ids,
    )
    asyncio.run(seed(plan, ports))
    return store, clock


def with_viewer(store: FakeStore, member_id: str = "guest", portfolio_id: str = PORTFOLIO) -> str:
    """Joins a viewer to the household, a second after the last member the seed wrote (so the members' order holds),
    and answers their id."""
    members = store.of(portfolio_id).members.values()
    joined = max(m.joined_at for m in members if m.joined_at) + timedelta(seconds=1)
    store.add_member(
        portfolio_id, Member(member_id=member_id, role=Role.VIEWER, display_name="Guest", joined_at=joined)
    )
    return member_id


def container(store: FakeStore, clock: TickingClock) -> Container:
    return Container(
        records=FakeRecords(store),
        kinds=FakeKinds(store),
        members=FakeMembers(store),
        household=FakeSettings(store),
        rates=FakeRates(store),
        clock=clock,
        **sign_in_fakes(store),
    )


def app_for(store: FakeStore, clock: TickingClock) -> FastAPI:
    """The shipped app over the fakes, with no member signed in: `CurrentMember` still refuses everyone."""
    return create_app(Settings(environment="local", version="0.0.0-test"), container(store, clock))


@contextmanager
def asking(app: FastAPI, member_id: str, portfolio_id: str = PORTFOLIO) -> Generator[TestClient]:
    """A client for `app` with `member_id` of `portfolio_id` signed in, as `scripts/local/app.py` signs one in."""

    def member() -> Principal:
        return Principal(portfolio_id=portfolio_id, member_id=member_id)

    app.dependency_overrides[get_current_member] = member
    try:
        with TestClient(app, base_url="http://test") as client:
            yield client
    finally:
        app.dependency_overrides.pop(get_current_member, None)
