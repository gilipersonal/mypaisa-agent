"""Dependency wiring: how each controller gets its service. Everything comes from the app the request reached (its
settings and its `Container`, `api/container.py`), so a test builds an app with its own, or swaps a provider through
`app.dependency_overrides`.

Who is asking is one dependency, `CurrentMember` (MA-388 AC5), answered by the api's own session (MA-75;
docs/backend/auth-design.md §3.5): the session cookie, read through `api/cookies.py`, and `services/sessions.py`'s
`SessionGate`. It reads the session cookie and nothing else: no header, no query, no token. No cookie is 401
`unauthenticated`; an ended session is 401 `session_ended`, answered with the cookie cleared (`api/origin.py`
registers that answer); a paused member is 403 `paused`. No stub path lives in this package (lesson 62): the laptop's
stub mode makes a real session, after which this same check runs."""

from typing import Annotated

from fastapi import Depends, Request

from mypaisa_agent.api import cookies
from mypaisa_agent.api.container import Container
from mypaisa_agent.core.config import Settings
from mypaisa_agent.core.errors import FileStoreUnavailableError, UnauthenticatedError
from mypaisa_agent.domain.members import Principal
from mypaisa_agent.repositories.probes import ReadinessProbe
from mypaisa_agent.repositories.system import RandomIds
from mypaisa_agent.services.assets import AssetsReader, AssetsService
from mypaisa_agent.services.corrections import CorrectionService
from mypaisa_agent.services.debts import DebtsReader, DebtsService
from mypaisa_agent.services.documents import DocumentService
from mypaisa_agent.services.health import HealthService
from mypaisa_agent.services.home import HomeReader, OverviewService, OwnOweService, RatesService
from mypaisa_agent.services.home_page import HomePageService
from mypaisa_agent.services.members import MembersService
from mypaisa_agent.services.records import RecordWriteService
from mypaisa_agent.services.sessions import SessionGate

SIGN_IN_FIRST = "Sign in first."
NO_FILES = "No file store is set up here: nothing is kept or opened."


def get_settings(request: Request) -> Settings:
    settings: Settings = request.app.state.settings
    return settings


SettingsDep = Annotated[Settings, Depends(get_settings)]


def get_container(request: Request) -> Container:
    container: Container = request.app.state.container
    return container


ContainerDep = Annotated[Container, Depends(get_container)]


def get_probes(container: ContainerDep) -> tuple[ReadinessProbe, ...]:
    return container.probes


def get_health_service(
    settings: SettingsDep,
    probes: Annotated[tuple[ReadinessProbe, ...], Depends(get_probes)],
) -> HealthService:
    return HealthService(settings, probes)


HealthServiceDep = Annotated[HealthService, Depends(get_health_service)]


async def get_current_member(request: Request) -> Principal:
    """Who is asking (MA-75, §3.5): the member of the live session the session cookie names. No cookie is
    `UnauthenticatedError`, before any store is read; `SessionGate` raises `SessionEndedError` or `PausedError`. It
    declares no parameter and no sub-dependency, so nothing but the session cookie can say who asks."""
    settings = get_settings(request)
    token = cookies.read_session(request, settings)
    if token is None:
        raise UnauthenticatedError(SIGN_IN_FIRST)
    c = get_container(request)
    gate = SessionGate(sessions=c.sessions, members=c.members, clock=c.clock, settings=settings)
    return await gate.principal(token)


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


def get_home_page_service(reader: AssetsReaderDep) -> HomePageService:
    return HomePageService(reader)


def get_assets_service(reader: AssetsReaderDep, c: ContainerDep) -> AssetsService:
    return AssetsService(reader, c.documents)


AssetsServiceDep = Annotated[AssetsService, Depends(get_assets_service)]
HomePageServiceDep = Annotated[HomePageService, Depends(get_home_page_service)]


def get_debts_reader(c: ContainerDep) -> DebtsReader:
    return DebtsReader(
        records=c.records, kinds=c.kinds, members=c.members, household=c.household, rates=c.rates, clock=c.clock
    )


DebtsReaderDep = Annotated[DebtsReader, Depends(get_debts_reader)]


def get_debts_service(reader: DebtsReaderDep) -> DebtsService:
    return DebtsService(reader)


DebtsServiceDep = Annotated[DebtsService, Depends(get_debts_service)]


def get_members_service(c: ContainerDep) -> MembersService:
    return MembersService(members=c.members)


MembersServiceDep = Annotated[MembersService, Depends(get_members_service)]


def get_record_writes(c: ContainerDep) -> RecordWriteService:
    """The one write service: every change to the records, and a kept file's rows, go through it."""
    return RecordWriteService(
        kinds=c.kinds, records=c.records, members=c.members, uow=c.uow, clock=c.clock, ids=RandomIds()
    )


RecordWritesDep = Annotated[RecordWriteService, Depends(get_record_writes)]


def get_correction_service(c: ContainerDep, writes: RecordWritesDep) -> CorrectionService:
    """Correcting one figure in place (MA-459)."""
    return CorrectionService(
        records=c.records, kinds=c.kinds, members=c.members, uow=c.uow, writes=writes, clock=c.clock
    )


CorrectionServiceDep = Annotated[CorrectionService, Depends(get_correction_service)]


def get_document_service(c: ContainerDep, writes: RecordWritesDep) -> DocumentService:
    """Keeping and opening the kept files (MA-148): the opening's audit row goes through the one write service. A
    container with no document store answers 503 `files_unavailable`, as one with no file store does."""
    if c.documents is None:
        raise FileStoreUnavailableError(NO_FILES)
    return DocumentService(
        documents=c.documents, files=c.files, members=c.members, records=c.records, writes=writes, clock=c.clock
    )


DocumentServiceDep = Annotated[DocumentService, Depends(get_document_service)]
