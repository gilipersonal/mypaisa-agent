"""The seed's run on the in-memory fakes (MA-110): the write service over `tests/fakes.py`, with a unit of work that
can stop part way, as a lost connection would, or answer a write as a racing seed's."""

from dataclasses import dataclass, field
from typing import override

from mypaisa_agent.core.errors import DuplicateIdempotencyKeyError, UnavailableError
from mypaisa_agent.domain.audit import AuditEvent
from mypaisa_agent.domain.household import HouseholdSettings
from mypaisa_agent.domain.kinds import KindSpec
from mypaisa_agent.domain.members import Member
from mypaisa_agent.domain.rates import DayRates
from mypaisa_agent.domain.records import Event, Record, RecordState
from mypaisa_agent.repositories.records import Change
from mypaisa_agent.seed.run import PlannedIds, SeedPorts
from mypaisa_agent.services.records import RecordWriteService
from tests.fakes import (
    FakeHousehold,
    FakeKinds,
    FakeMembers,
    FakeRates,
    FakeRecords,
    FakeSettings,
    FakeStore,
    FakeUnitOfWork,
    TickingClock,
)
from tests.household import T0
from tests.seedkit import PORTFOLIO


@dataclass
class Breaking(FakeUnitOfWork):
    """The fake unit of work, failing every write after the first `allowed`, as a lost connection would; or, for a key
    in `race`, writing it and then answering as a second seed that wrote it first would be answered."""

    allowed: int | None = None
    race: set[str] = field(default_factory=set[str])
    always_duplicate: set[str] = field(default_factory=set[str])
    writes: int = 0

    @override
    def _check(self, household: FakeHousehold, change: Change) -> None:
        if change.idempotency_key in self.always_duplicate:
            msg = "This request was already made."
            raise DuplicateIdempotencyKeyError(msg)
        super()._check(household, change)
        if self.allowed is not None and self.writes >= self.allowed:
            msg = "the table stopped answering"
            raise UnavailableError(msg)
        self.writes += 1

    async def _raced(self, change: Change) -> None:
        if change.idempotency_key in self.race:
            self.race.discard(change.idempotency_key)
            msg = "This request was already made."
            raise DuplicateIdempotencyKeyError(msg)

    @override
    async def define_kind(self, portfolio_id: str, spec: KindSpec, audit: AuditEvent, change: Change) -> None:
        await super().define_kind(portfolio_id, spec, audit, change)
        await self._raced(change)

    @override
    async def add_member(self, portfolio_id: str, member: Member, audit: AuditEvent, change: Change) -> None:
        await super().add_member(portfolio_id, member, audit, change)
        await self._raced(change)

    @override
    async def put_household(
        self, portfolio_id: str, settings: HouseholdSettings, audit: AuditEvent, change: Change
    ) -> None:
        await super().put_household(portfolio_id, settings, audit, change)
        await self._raced(change)

    @override
    async def put_rates(self, portfolio_id: str, rates: DayRates, audit: AuditEvent, change: Change) -> None:
        await super().put_rates(portfolio_id, rates, audit, change)
        await self._raced(change)

    @override
    async def create_record(
        self,
        portfolio_id: str,
        *,
        record: Record,
        opening: Event,
        state: RecordState,
        audit: AuditEvent,
        change: Change,
    ) -> None:
        await super().create_record(
            portfolio_id, record=record, opening=opening, state=state, audit=audit, change=change
        )
        await self._raced(change)

    @override
    async def append_event(
        self,
        portfolio_id: str,
        *,
        record: Record,
        event: Event,
        state: RecordState,
        audit: AuditEvent,
        change: Change,
    ) -> None:
        await super().append_event(portfolio_id, record=record, event=event, state=state, audit=audit, change=change)
        await self._raced(change)


@dataclass
class World:
    store: FakeStore
    uow: Breaking

    def ports(self) -> SeedPorts:
        ids = PlannedIds()
        service = RecordWriteService(
            kinds=FakeKinds(self.store),
            records=FakeRecords(self.store),
            members=FakeMembers(self.store),
            uow=self.uow,
            clock=TickingClock(T0),  # 2026-12-02 in London, household-v5's today; each write stamped 1 ms apart (S3)
            ids=ids,
        )
        return SeedPorts(
            service=service,
            kinds=FakeKinds(self.store),
            members=FakeMembers(self.store),
            records=FakeRecords(self.store),
            household=FakeSettings(self.store),
            rates=FakeRates(self.store),
            ids=ids,
        )

    @property
    def household(self) -> FakeHousehold:
        return self.store.of(PORTFOLIO)

    @classmethod
    def empty(cls) -> World:
        store = FakeStore()
        return cls(store, Breaking(store))
