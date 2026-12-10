"""In-memory stand-ins for the repository ports, so a service is tested with no AWS."""

import asyncio
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from typing import Any

from botocore.exceptions import ClientError

from mypaisa_agent.core.errors import ConflictError, DuplicateIdempotencyKeyError, OptimisticLockError
from mypaisa_agent.domain.audit import AuditEvent
from mypaisa_agent.domain.kinds import TRANSACTIONS, AttrValue, EventType, KindSpec
from mypaisa_agent.domain.members import Member
from mypaisa_agent.domain.records import Event, Record, RecordState
from mypaisa_agent.repositories.records import DEFAULT_PAGE, Change, EventPage


@dataclass(frozen=True)
class FakeProbe:
    name: str
    fails: bool = False
    delay_s: float = 0.0

    async def check(self) -> None:
        if self.delay_s:
            await asyncio.sleep(self.delay_s)
        if self.fails:
            msg = f"{self.name} unreachable"
            raise ConnectionError(msg)


def client_error(code: str, operation: str, message: str | None = None, **extra: object) -> ClientError:
    """A botocore ClientError as DynamoDB raises it, with `extra` beside its Error (CancellationReasons, say)."""
    response: dict[str, Any] = {"Error": {"Code": code, "Message": message or f"{code} happened"}, **extra}
    return ClientError(response, operation)  # pyright: ignore[reportArgumentType]


@dataclass
class FakeDynamoClient:
    """Stands in for boto3's DynamoDB client in the registry's unit tests: it records every call and answers from
    `answers`, or raises `fails` when set. It has a `scan`, so a test can prove the registry never reaches it."""

    answers: dict[str, dict[str, Any]] = field(default_factory=dict[str, dict[str, Any]])
    fails: Exception | None = None
    calls: list[tuple[str, dict[str, Any]]] = field(default_factory=list[tuple[str, dict[str, Any]]])

    def _answer(self, operation: str, kwargs: dict[str, Any]) -> dict[str, Any]:
        self.calls.append((operation, kwargs))
        if self.fails is not None:
            raise self.fails
        return self.answers.get(operation, {})

    def get_item(self, **kwargs: Any) -> dict[str, Any]:
        return self._answer("get_item", kwargs)

    def put_item(self, **kwargs: Any) -> dict[str, Any]:
        return self._answer("put_item", kwargs)

    def query(self, **kwargs: Any) -> dict[str, Any]:
        return self._answer("query", kwargs)

    def transact_write_items(self, **kwargs: Any) -> dict[str, Any]:
        return self._answer("transact_write_items", kwargs)

    def scan(self, **kwargs: Any) -> dict[str, Any]:
        return self._answer("scan", kwargs)

    def get_paginator(self, name: str) -> object:
        self.calls.append(("get_paginator", {"name": name}))
        return object()


# ---------- the record ports (MA-27): one in-memory household store behind every fake ----------


@dataclass
class FakeHousehold:
    kinds: dict[tuple[str, int], KindSpec] = field(default_factory=dict[tuple[str, int], KindSpec])
    members: dict[str, Member] = field(default_factory=dict[str, Member])
    records: dict[str, Record] = field(default_factory=dict[str, Record])
    states: dict[str, RecordState] = field(default_factory=dict[str, RecordState])
    events: dict[str, list[Event]] = field(default_factory=dict[str, list[Event]])
    requests: dict[str, Change] = field(default_factory=dict[str, Change])
    audit: list[AuditEvent] = field(default_factory=list[AuditEvent])


@dataclass
class FakeStore:
    """Every household's items, kept apart by household as the table keeps them apart by partition."""

    households: dict[str, FakeHousehold] = field(default_factory=dict[str, FakeHousehold])

    def of(self, portfolio_id: str) -> FakeHousehold:
        return self.households.setdefault(portfolio_id, FakeHousehold())

    def add_member(self, portfolio_id: str, member: Member) -> None:
        self.of(portfolio_id).members[member.member_id] = member


@dataclass
class FakeKinds:
    store: FakeStore

    async def get(self, portfolio_id: str, kind: str, version: int) -> KindSpec | None:
        return self.store.of(portfolio_id).kinds.get((kind, version))

    async def latest(self, portfolio_id: str, kind: str) -> KindSpec | None:
        versions = [s for (k, _), s in self.store.of(portfolio_id).kinds.items() if k == kind]
        return max(versions, key=lambda s: s.version, default=None)


@dataclass
class FakeMembers:
    store: FakeStore

    async def get(self, portfolio_id: str, member_id: str) -> Member | None:
        return self.store.of(portfolio_id).members.get(member_id)

    async def all(self, portfolio_id: str) -> list[Member]:
        return sorted(self.store.of(portfolio_id).members.values(), key=lambda m: m.member_id)


@dataclass
class FakeRecords:
    store: FakeStore

    async def get(self, portfolio_id: str, record_id: str) -> Record | None:
        return self.store.of(portfolio_id).records.get(record_id)

    async def all(self, portfolio_id: str) -> list[Record]:
        return sorted(self.store.of(portfolio_id).records.values(), key=lambda r: r.record_id)

    async def state(self, portfolio_id: str, record_id: str) -> RecordState | None:
        return self.store.of(portfolio_id).states.get(record_id)

    async def events(self, portfolio_id: str, record_id: str) -> list[Event]:
        return list(self.store.of(portfolio_id).events.get(record_id, []))


@dataclass
class FakeEventQueries:
    """Answers the six questions by reading every event; the cursor is the offset of the next page."""

    store: FakeStore
    asked: list[str] = field(default_factory=list[str])

    def _all(self, portfolio_id: str) -> list[tuple[Record, Event]]:
        household = self.store.of(portfolio_id)
        return [(household.records[rid], e) for rid, events in household.events.items() for e in events]

    def _page(self, found: list[Event], limit: int, cursor: str | None) -> EventPage:
        start = int(cursor or 0)
        end = start + limit
        return EventPage(tuple(found[start:end]), str(end) if end < len(found) else None)

    async def household_transactions(
        self, portfolio_id: str, start: date, end: date, *, limit: int = DEFAULT_PAGE, cursor: str | None = None
    ) -> EventPage:
        self.asked.append("household_transactions")
        found = [e for _, e in self._all(portfolio_id) if e.type in TRANSACTIONS and start <= e.effective_date <= end]
        return self._page(sorted(found, key=lambda e: (e.effective_date, e.record_id, e.seq)), limit, cursor)

    async def member_transactions(  # noqa: PLR0913 - the port's own parameters
        self,
        portfolio_id: str,
        member_id: str,
        start: date,
        end: date,
        *,
        limit: int = DEFAULT_PAGE,
        cursor: str | None = None,
    ) -> EventPage:
        self.asked.append("member_transactions")
        found = [
            e
            for r, e in self._all(portfolio_id)
            if e.type in TRANSACTIONS and r.owned_by(member_id) and start <= e.effective_date <= end
        ]
        return self._page(sorted(found, key=lambda e: (e.effective_date, e.record_id, e.seq)), limit, cursor)

    async def record_transactions(
        self, portfolio_id: str, record_id: str, *, limit: int = DEFAULT_PAGE, cursor: str | None = None
    ) -> EventPage:
        self.asked.append("record_transactions")
        found = [e for _, e in self._all(portfolio_id) if e.record_id == record_id and e.type in TRANSACTIONS]
        return self._page(sorted(found, key=lambda e: (e.effective_date, e.seq)), limit, cursor)

    async def transactions_of_type(  # noqa: PLR0913 - the port's own parameters
        self,
        portfolio_id: str,
        event_type: EventType,
        start: date,
        end: date,
        *,
        limit: int = DEFAULT_PAGE,
        cursor: str | None = None,
    ) -> EventPage:
        self.asked.append("transactions_of_type")
        found = [e for _, e in self._all(portfolio_id) if e.type is event_type and start <= e.effective_date <= end]
        return self._page(sorted(found, key=lambda e: (e.effective_date, e.record_id, e.seq)), limit, cursor)

    async def valuation_history(
        self, portfolio_id: str, record_id: str, *, limit: int = DEFAULT_PAGE, cursor: str | None = None
    ) -> EventPage:
        self.asked.append("valuation_history")
        found = [e for _, e in self._all(portfolio_id) if e.record_id == record_id and e.figure is not None]
        return self._page(sorted(found, key=lambda e: (e.effective_date, e.seq)), limit, cursor)

    async def changes_by(  # noqa: PLR0913 - the port's own parameters
        self,
        portfolio_id: str,
        member_id: str,
        *,
        since: datetime | None = None,
        until: datetime | None = None,
        limit: int = DEFAULT_PAGE,
        cursor: str | None = None,
    ) -> EventPage:
        self.asked.append("changes_by")
        found = [
            e
            for _, e in self._all(portfolio_id)
            if e.actor == member_id
            and (since is None or e.recorded_at >= since)
            and (until is None or e.recorded_at <= until)
        ]
        return self._page(sorted(found, key=lambda e: (e.recorded_at, e.record_id, e.seq)), limit, cursor)


@dataclass
class FakeUnitOfWork:
    """Writes all of a change or none of it, refusing as the table's conditions do: a replayed key first, then a
    stale version, then an item that already exists. `fails` stands in for a refusal it cannot make itself."""

    store: FakeStore
    fails: Exception | None = None

    async def made(self, portfolio_id: str, idempotency_key: str) -> dict[str, AttrValue] | None:
        change = self.store.of(portfolio_id).requests.get(idempotency_key)
        return None if change is None else change.result

    def _check(self, household: FakeHousehold, change: Change) -> None:
        if self.fails is not None:
            raise self.fails
        if change.idempotency_key in household.requests:
            msg = "This request was already made."
            raise DuplicateIdempotencyKeyError(msg)

    async def define_kind(self, portfolio_id: str, spec: KindSpec, audit: AuditEvent, change: Change) -> None:
        household = self.store.of(portfolio_id)
        self._check(household, change)
        if (spec.kind, spec.version) in household.kinds:
            msg = "The item already exists."
            raise ConflictError(msg)
        household.kinds[spec.kind, spec.version] = spec
        household.requests[change.idempotency_key] = change
        household.audit.append(audit)

    async def create_record(  # noqa: PLR0913 - the port's own parameters
        self,
        portfolio_id: str,
        *,
        record: Record,
        opening: Event,
        state: RecordState,
        audit: AuditEvent,
        change: Change,
    ) -> None:
        household = self.store.of(portfolio_id)
        self._check(household, change)
        if record.record_id in household.records:
            msg = "The item already exists."
            raise ConflictError(msg)
        household.records[record.record_id] = record
        household.states[record.record_id] = state
        household.events[record.record_id] = [opening]
        household.requests[change.idempotency_key] = change
        household.audit.append(audit)

    async def append_event(  # noqa: PLR0913 - the port's own parameters
        self,
        portfolio_id: str,
        *,
        record: Record,
        event: Event,
        state: RecordState,
        audit: AuditEvent,
        change: Change,
    ) -> None:
        household = self.store.of(portfolio_id)
        self._check(household, change)
        stored = household.records.get(record.record_id)
        if stored is None or stored.version != record.version - 1:
            msg = "The record changed since it was read; read it again."
            raise OptimisticLockError(msg)
        household.records[record.record_id] = record
        household.states[record.record_id] = state
        household.events[record.record_id].append(event)
        household.requests[change.idempotency_key] = change
        household.audit.append(audit)


@dataclass
class FixedClock:
    at: datetime

    def now(self) -> datetime:
        return self.at

    def tick(self, by: timedelta = timedelta(seconds=1)) -> None:
        self.at += by


@dataclass
class CountingIds:
    prefix: str = "rec"
    issued: int = 0

    def new_id(self) -> str:
        self.issued += 1
        return f"{self.prefix}{self.issued}"
