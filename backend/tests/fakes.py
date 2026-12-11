"""In-memory stand-ins for the repository ports, so a service is tested with no AWS."""

import asyncio
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from typing import Any

from botocore.exceptions import ClientError

from mypaisa_agent.core.errors import ConflictError, DuplicateIdempotencyKeyError, OptimisticLockError
from mypaisa_agent.domain.audit import AuditEvent
from mypaisa_agent.domain.household import HouseholdSettings
from mypaisa_agent.domain.kinds import TRANSACTIONS, AttrValue, EventType, KindSpec
from mypaisa_agent.domain.members import Member
from mypaisa_agent.domain.rates import DayRates
from mypaisa_agent.domain.records import Event, Record, RecordState
from mypaisa_agent.registry import keys
from mypaisa_agent.registry.pagination import CursorCodec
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
    settings: HouseholdSettings | None = None  # the HOUSEHOLD item (MA-110)
    rates: dict[date, DayRates] = field(default_factory=dict[date, DayRates])  # each FX#<day> item (MA-388)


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

    async def all(self, portfolio_id: str) -> list[KindSpec]:
        """Every version of every kind, in the table's key order (`KIND#<kind>#<version>`), as one Query reads them."""
        specs = self.store.of(portfolio_id).kinds.values()
        return sorted(specs, key=lambda s: keys.kind_sk(s.kind, s.version))


@dataclass
class FakeMembers:
    store: FakeStore

    async def get(self, portfolio_id: str, member_id: str) -> Member | None:
        return self.store.of(portfolio_id).members.get(member_id)

    async def all(self, portfolio_id: str) -> list[Member]:
        return sorted(self.store.of(portfolio_id).members.values(), key=lambda m: m.member_id)


@dataclass
class FakeSettings:
    """The household's settings, as `registry/records.py`'s `DynamoHousehold` reads its HOUSEHOLD item."""

    store: FakeStore

    async def get(self, portfolio_id: str) -> HouseholdSettings | None:
        return self.store.of(portfolio_id).settings


@dataclass
class FakeRates:
    """The household's day rates, as `registry/records.py`'s `DynamoRates` reads its newest `FX#<day>` item."""

    store: FakeStore

    async def latest(self, portfolio_id: str) -> DayRates | None:
        rates = self.store.of(portfolio_id).rates
        return rates[max(rates)] if rates else None


@dataclass
class FakeRecords:
    store: FakeStore

    async def get(self, portfolio_id: str, record_id: str) -> Record | None:
        return self.store.of(portfolio_id).records.get(record_id)

    async def all(self, portfolio_id: str) -> list[Record]:
        return sorted(self.store.of(portfolio_id).records.values(), key=lambda r: r.record_id)

    async def state(self, portfolio_id: str, record_id: str) -> RecordState | None:
        return self.store.of(portfolio_id).states.get(record_id)

    async def states(self, portfolio_id: str) -> list[RecordState]:
        """Every record's view, in the table's key order (`VIEW#RECORD#<id>`), as one Query reads them."""
        return sorted(self.store.of(portfolio_id).states.values(), key=lambda s: keys.view_sk(s.record_id))

    async def events(self, portfolio_id: str, record_id: str) -> list[Event]:
        return list(self.store.of(portfolio_id).events.get(record_id, []))

    async def all_events(self, portfolio_id: str) -> list[Event]:
        """Every event of every record, in the table's key order (`EVENT#<record>#<seq>`), as one Query reads them
        (MA-217)."""
        events = [e for record_events in self.store.of(portfolio_id).events.values() for e in record_events]
        return sorted(events, key=lambda e: keys.event_sk(e.record_id, e.seq))


FAKE_CURSOR_KEY = b"f" * 32


@dataclass
class FakeEventQueries:
    """Answers the six questions by reading every event, keyed and paged as the registry pages them: each event sits at
    the sort key its index item has in the table (`registry/keys.py`), a token is the registry's own signed token of
    the last key read, scoped to the question and its range, and a page carries a mark for each event. As DynamoDB
    does, a page that fills its `limit` carries a cursor even when nothing follows."""

    store: FakeStore
    asked: list[str] = field(default_factory=list[str])
    codec: CursorCodec = field(default_factory=lambda: CursorCodec(FAKE_CURSOR_KEY))

    def _all(self, portfolio_id: str) -> list[tuple[Record, Event]]:
        household = self.store.of(portfolio_id)
        return [(household.records[rid], e) for rid, events in household.events.items() for e in events]

    def _page(
        self,
        portfolio_id: str,
        question: str,
        found: list[tuple[str, Event]],
        limit: int,
        cursor: str | None,
        *scope_parts: object,
    ) -> EventPage:
        self.asked.append(question)
        pk = keys.portfolio_pk(portfolio_id)
        scope = "|".join((pk, question, *(str(p) for p in scope_parts)))
        ordered = sorted(found, key=lambda f: f[0])
        if cursor is not None:
            after = self.codec.decode(cursor, scope)["sk"].get("S", "")
            ordered = [f for f in ordered if f[0] > after]
        taken = ordered[:limit]
        marks = tuple(self.codec.encode({"pk": {"S": pk}, "sk": {"S": sk}}, scope) for sk, _ in taken)
        return EventPage(tuple(e for _, e in taken), marks[-1] if taken and len(taken) == limit else None, marks)

    async def household_transactions(
        self, portfolio_id: str, start: date, end: date, *, limit: int = DEFAULT_PAGE, cursor: str | None = None
    ) -> EventPage:
        found = [
            (keys.txn_sk(e.effective_date, e.record_id, e.seq), e)
            for _, e in self._all(portfolio_id)
            if e.type in TRANSACTIONS and start <= e.effective_date <= end
        ]
        return self._page(portfolio_id, "household_transactions", found, limit, cursor, start, end)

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
        found = [
            (keys.owner_txn_sk(member_id, e.effective_date, e.record_id, e.seq), e)
            for r, e in self._all(portfolio_id)
            if e.type in TRANSACTIONS and r.owned_by(member_id) and start <= e.effective_date <= end
        ]
        return self._page(portfolio_id, "member_transactions", found, limit, cursor, member_id, start, end)

    async def record_transactions(
        self, portfolio_id: str, record_id: str, *, limit: int = DEFAULT_PAGE, cursor: str | None = None
    ) -> EventPage:
        found = [
            (keys.record_txn_sk(e.record_id, e.effective_date, e.seq), e)
            for _, e in self._all(portfolio_id)
            if e.record_id == record_id and e.type in TRANSACTIONS
        ]
        return self._page(portfolio_id, "record_transactions", found, limit, cursor, record_id)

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
        found = [
            (keys.type_txn_sk(e.type.value, e.effective_date, e.record_id, e.seq), e)
            for _, e in self._all(portfolio_id)
            if e.type is event_type and start <= e.effective_date <= end
        ]
        return self._page(portfolio_id, "transactions_of_type", found, limit, cursor, event_type.value, start, end)

    async def valuation_history(
        self, portfolio_id: str, record_id: str, *, limit: int = DEFAULT_PAGE, cursor: str | None = None
    ) -> EventPage:
        found = [
            (keys.record_value_sk(e.record_id, e.effective_date, e.seq), e)
            for _, e in self._all(portfolio_id)
            if e.record_id == record_id and e.figure is not None
        ]
        return self._page(portfolio_id, "valuation_history", found, limit, cursor, record_id)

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
        found = [
            (keys.actor_sk(e.actor, e.recorded_at, e.record_id, e.seq), e)
            for _, e in self._all(portfolio_id)
            if e.actor == member_id
            and (since is None or e.recorded_at >= since)
            and (until is None or e.recorded_at <= until)
        ]
        return self._page(portfolio_id, "changes_by", found, limit, cursor, member_id, since, until)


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

    async def add_member(self, portfolio_id: str, member: Member, audit: AuditEvent, change: Change) -> None:
        household = self.store.of(portfolio_id)
        self._check(household, change)
        if member.member_id in household.members:
            msg = "The item already exists."
            raise ConflictError(msg)
        household.members[member.member_id] = member
        household.requests[change.idempotency_key] = change
        household.audit.append(audit)

    async def put_household(
        self, portfolio_id: str, settings: HouseholdSettings, audit: AuditEvent, change: Change
    ) -> None:
        household = self.store.of(portfolio_id)
        self._check(household, change)
        if household.settings is not None:
            msg = "The item already exists."
            raise ConflictError(msg)
        household.settings = settings
        household.requests[change.idempotency_key] = change
        household.audit.append(audit)

    async def put_rates(self, portfolio_id: str, rates: DayRates, audit: AuditEvent, change: Change) -> None:
        household = self.store.of(portfolio_id)
        self._check(household, change)
        if rates.day in household.rates:
            msg = "The item already exists."
            raise ConflictError(msg)
        household.rates[rates.day] = rates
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
class TickingClock:
    """A clock that moves on 1 ms after every `now()`, so each write a run makes is stamped apart and the orders built
    on those stamps (members by `joined_at`, records by `created_at`: MA-388's S3) never fall back to ids."""

    at: datetime
    step: timedelta = timedelta(milliseconds=1)

    def now(self) -> datetime:
        at = self.at
        self.at += self.step
        return at


@dataclass
class CountingIds:
    prefix: str = "rec"
    issued: int = 0

    def new_id(self) -> str:
        self.issued += 1
        return f"{self.prefix}{self.issued}"
