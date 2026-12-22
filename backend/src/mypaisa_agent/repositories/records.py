"""The ports the record services read and write through (ARCHITECTURE §4.8, MA-27). The DynamoDB adapters are in
`registry/records.py`; the in-memory fakes in `tests/fakes.py`.

Every port takes the household's id first: the household is the key every item lives under, so nothing here can read
or write another household's items (§4.5, Isolation)."""

from dataclasses import dataclass, field
from datetime import date, datetime
from typing import Protocol

from mypaisa_agent.domain.audit import AuditEvent
from mypaisa_agent.domain.documents import Document, DocumentLink
from mypaisa_agent.domain.household import HouseholdSettings
from mypaisa_agent.domain.kinds import AttrValue, EventType, KindSpec
from mypaisa_agent.domain.members import Member
from mypaisa_agent.domain.rates import DayRates
from mypaisa_agent.domain.records import Event, Record, RecordState
from mypaisa_agent.domain.sources import SourceLink

DEFAULT_PAGE = 100


class Clock(Protocol):
    def now(self) -> datetime:
        """Now, in UTC, with its time zone."""
        ...


class IdSource(Protocol):
    def new_id(self) -> str:
        """A fresh id for a record: unique, and usable in a key."""
        ...


@dataclass(frozen=True, slots=True)
class EventPage:
    """One page of an answer, in key order: by date for the questions on dates. `cursor` is an opaque token for the
    next page, made for this question alone; `None` on the last page.

    `marks` holds, for each event, a token in the same scope as `cursor` positioned at that event's own item: passed
    back as `cursor`, it resumes right after that event. The query service reads by them, so the token it hands a
    member is always positioned at an event that member may see; it never hands the marks on (MA-27)."""

    events: tuple[Event, ...]
    cursor: str | None = None
    marks: tuple[str, ...] = ()


@dataclass(frozen=True, slots=True)
class Change:
    """What every write carries: the caller's idempotency key, the hash of what was asked, when it was made, and what
    the write makes (kept with the key, so a replay can be told what it already made)."""

    idempotency_key: str
    request_hash: str
    at: datetime
    result: dict[str, AttrValue] = field(default_factory=dict[str, AttrValue])


class KindRepository(Protocol):
    async def get(self, portfolio_id: str, kind: str, version: int) -> KindSpec | None: ...

    async def latest(self, portfolio_id: str, kind: str) -> KindSpec | None:
        """The kind's newest version."""
        ...

    async def all(self, portfolio_id: str) -> list[KindSpec]:
        """Every version of every kind: one Query, begins_with KIND# (MA-388)."""
        ...


class MemberRepository(Protocol):
    async def get(self, portfolio_id: str, member_id: str) -> Member | None: ...

    async def all(self, portfolio_id: str) -> list[Member]: ...


class HouseholdRepository(Protocol):
    async def get(self, portfolio_id: str) -> HouseholdSettings | None:
        """The household's settings, its HOUSEHOLD item (MA-110); `None` if none has been written."""
        ...


class RatesRepository(Protocol):
    async def latest(self, portfolio_id: str) -> DayRates | None:
        """The household's newest FX#<day> item; None if none is stored (MA-388)."""
        ...


class RecordRepository(Protocol):
    async def get(self, portfolio_id: str, record_id: str) -> Record | None: ...

    async def all(self, portfolio_id: str) -> list[Record]: ...

    async def state(self, portfolio_id: str, record_id: str) -> RecordState | None:
        """The record's view: its state as folded when its last event was written."""
        ...

    async def states(self, portfolio_id: str) -> list[RecordState]:
        """Every record's view: one Query, begins_with VIEW#RECORD# (MA-388)."""
        ...

    async def events(self, portfolio_id: str, record_id: str) -> list[Event]:
        """Every event of the record, in the order recorded."""
        ...

    async def all_events(self, portfolio_id: str) -> list[Event]:
        """Every event of every record in the household: one paged Query, begins_with EVENT#, in key order
        (record id, then seq). No other sort key begins with EVENT# (MA-217)."""
        ...


class EventQueries(Protocol):
    """The questions asked of the history (MA-27). Each is one Query on the household's partition with a key
    condition on the sort key; none is a Scan, and none filters after reading. Dates are ISO, so key order is date
    order; `start` and `end` are both included."""

    async def household_transactions(
        self, portfolio_id: str, start: date, end: date, *, limit: int = DEFAULT_PAGE, cursor: str | None = None
    ) -> EventPage:
        """Every transaction in the household dated from `start` to `end` (last month's, say)."""
        ...

    async def member_transactions(  # noqa: PLR0913 - the question's own parameters, keyword-only past the dates
        self,
        portfolio_id: str,
        member_id: str,
        start: date,
        end: date,
        *,
        limit: int = DEFAULT_PAGE,
        cursor: str | None = None,
    ) -> EventPage:
        """The transactions on the records `member_id` owned when each was written (my transactions this year)."""
        ...

    async def record_transactions(
        self, portfolio_id: str, record_id: str, *, limit: int = DEFAULT_PAGE, cursor: str | None = None
    ) -> EventPage:
        """Every transaction on one holding or loan, by date."""
        ...

    async def transactions_of_type(  # noqa: PLR0913 - the question's own parameters, keyword-only past the dates
        self,
        portfolio_id: str,
        event_type: EventType,
        start: date,
        end: date,
        *,
        limit: int = DEFAULT_PAGE,
        cursor: str | None = None,
    ) -> EventPage:
        """The dividends, or the fees, or any one type of transaction, dated from `start` to `end`."""
        ...

    async def valuation_history(
        self, portfolio_id: str, record_id: str, *, limit: int = DEFAULT_PAGE, cursor: str | None = None
    ) -> EventPage:
        """Every event that recorded the record's figure, by its effective date."""
        ...

    async def changes_by(  # noqa: PLR0913 - the question's own parameters, keyword-only past the member
        self,
        portfolio_id: str,
        member_id: str,
        *,
        since: datetime | None = None,
        until: datetime | None = None,
        limit: int = DEFAULT_PAGE,
        cursor: str | None = None,
    ) -> EventPage:
        """Every event one member recorded, by when they recorded it."""
        ...


class UnitOfWork(Protocol):
    """The write port: each method is one transaction, all of it written or none, with its audit row and its
    idempotency key. A stale version is an `OptimisticLockError`, a replayed key a `DuplicateIdempotencyKeyError`, a
    moved audit chain an `AuditChainMismatchError` (core.errors)."""

    async def made(self, portfolio_id: str, idempotency_key: str) -> dict[str, AttrValue] | None:
        """What the request with this key made, while its key is kept; `None` if no such request was recorded."""
        ...

    async def define_kind(self, portfolio_id: str, spec: KindSpec, audit: AuditEvent, change: Change) -> None: ...

    async def create_record(  # noqa: PLR0913 - one transaction's parts
        self,
        portfolio_id: str,
        *,
        record: Record,
        opening: Event,
        state: RecordState,
        audit: AuditEvent,
        change: Change,
    ) -> None: ...

    async def append_event(  # noqa: PLR0913 - one transaction's parts
        self,
        portfolio_id: str,
        *,
        record: Record,
        event: Event,
        state: RecordState,
        audit: AuditEvent,
        change: Change,
    ) -> None:
        """Append `event` and write `record` and `state` at `record.version`, only if the stored record is still at
        the version before it."""
        ...

    async def add_member(self, portfolio_id: str, member: Member, audit: AuditEvent, change: Change) -> None:
        """A new MEMBER# item with its audit row; a `ConflictError` if the member exists. Members are create-only here
        (MA-110); the stories that change members bring their updates."""
        ...

    async def put_household(
        self, portfolio_id: str, settings: HouseholdSettings, audit: AuditEvent, change: Change
    ) -> None:
        """The household's new HOUSEHOLD item with its audit row; a `ConflictError` if it exists. The item is
        create-only here (MA-110)."""
        ...

    async def put_rates(self, portfolio_id: str, rates: DayRates, audit: AuditEvent, change: Change) -> None:
        """A new FX#<day> item with its audit row; ConflictError if that day's item exists (create-only, MA-388)."""
        ...

    # ---------- the kept files (MA-148, docs/backend/files-design.md §3) ----------

    async def keep_document(
        self, portfolio_id: str, *, document: Document, link: DocumentLink, audit: AuditEvent, change: Change
    ) -> None:
        """A new `DOC#` item and its first `DOCOF#` link with their audit row; a `ConflictError` if either exists.
        Both are written once, never changed."""
        ...

    async def link_document(self, portfolio_id: str, *, link: DocumentLink, audit: AuditEvent, change: Change) -> None:
        """A kept document's `DOCOF#` link to another record, with its audit row; a `ConflictError` if it exists."""
        ...

    async def link_source(self, portfolio_id: str, *, source: SourceLink, audit: AuditEvent, change: Change) -> None:
        """What a kept file gave a record (MA-463), a new `GAVE#` item with its audit row; a `ConflictError` if it
        exists. Written once, never changed."""
        ...

    async def record_opening(self, portfolio_id: str, *, audit: AuditEvent, change: Change) -> None:
        """An opening's audit row alone, with its idempotency key (§4.6: each opening is itself an audit row)."""
        ...
