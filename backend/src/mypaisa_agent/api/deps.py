"""Dependency wiring: how each controller gets its service. Everything comes from the app the request reached (its
settings and its `Container`, `api/container.py`), so a test builds an app with its own, or swaps a provider through
`app.dependency_overrides`.

Who is asking is one dependency, `CurrentMember` (MA-388 AC5). Deployed, MA-75's authorizer will answer it (H4); until
then it refuses every request. It reads no header, cookie or query parameter, so there is no other way in. On the
laptop, `scripts/local/app.py` overrides it from the local stand-in's session; that shortcut lives beside the local
app and never in this package (lesson 62)."""

from typing import Annotated

from fastapi import Depends, Request

from mypaisa_agent.api.container import Container
from mypaisa_agent.core.config import Settings
from mypaisa_agent.core.errors import UnauthenticatedError
from mypaisa_agent.domain.members import Principal
from mypaisa_agent.repositories.probes import ReadinessProbe
from mypaisa_agent.services.assets import AssetsReader, AssetsService
from mypaisa_agent.services.health import HealthService
from mypaisa_agent.services.home import HomeReader, OverviewService, OwnOweService, RatesService
from mypaisa_agent.services.members import MembersService

SIGN_IN_FIRST = "Sign in first."


def get_settings(request: Request) -> Settings:
    settings: Settings = request.app.state.settings
    return settings


def get_container(request: Request) -> Container:
    container: Container = request.app.state.container
    return container


ContainerDep = Annotated[Container, Depends(get_container)]


def get_probes(container: ContainerDep) -> tuple[ReadinessProbe, ...]:
    return container.probes


def get_health_service(
    settings: Annotated[Settings, Depends(get_settings)],
    probes: Annotated[tuple[ReadinessProbe, ...], Depends(get_probes)],
) -> HealthService:
    return HealthService(settings, probes)


HealthServiceDep = Annotated[HealthService, Depends(get_health_service)]


async def get_current_member() -> Principal:
    """Who is asking. Deployed, MA-75's authorizer answers it (H4); until then every request is refused. On the laptop
    scripts/local/app.py overrides this dependency. It reads no header, cookie or query: there is no other way in."""
    raise UnauthenticatedError(SIGN_IN_FIRST)


CurrentMember = Annotated[Principal, Depends(get_current_member)]


def get_home_reader(c: ContainerDep) -> HomeReader:
    return HomeReader(records=c.records, kinds=c.kinds, members=c.members, rates=c.rates, clock=c.clock)


HomeReaderDep = Annotated[HomeReader, Depends(get_home_reader)]


def get_overview_service(reader: HomeReaderDep) -> OverviewService:
    return OverviewService(reader)


def get_own_owe_service(reader: HomeReaderDep) -> OwnOweService:
    return OwnOweService(reader)


def get_rates_service(c: ContainerDep) -> RatesService:
    return RatesService(members=c.members, rates=c.rates)


OverviewServiceDep = Annotated[OverviewService, Depends(get_overview_service)]
OwnOweServiceDep = Annotated[OwnOweService, Depends(get_own_owe_service)]
RatesServiceDep = Annotated[RatesService, Depends(get_rates_service)]


def get_assets_reader(c: ContainerDep) -> AssetsReader:
    return AssetsReader(
        records=c.records, kinds=c.kinds, members=c.members, household=c.household, rates=c.rates, clock=c.clock
    )


AssetsReaderDep = Annotated[AssetsReader, Depends(get_assets_reader)]


def get_assets_service(reader: AssetsReaderDep) -> AssetsService:
    return AssetsService(reader)


AssetsServiceDep = Annotated[AssetsService, Depends(get_assets_service)]


def get_members_service(c: ContainerDep) -> MembersService:
    return MembersService(members=c.members)


MembersServiceDep = Annotated[MembersService, Depends(get_members_service)]
