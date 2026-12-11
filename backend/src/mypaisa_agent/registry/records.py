"""The record ports over the single table (ARCHITECTURE §4.1, §4.8; MA-27): one class per port in
`repositories/records.py`.

Every item lives in its household's partition. A record is `RECORD#<id>`, its events `EVENT#<id>#<seq>`, its folded
state `VIEW#RECORD#<id>`; a kind is `KIND#<kind>#<version>`, a member `MEMBER#<id>`, and the household's settings
`HOUSEHOLD` (MA-110), and each day's rates `FX#<day>` (MA-388). Each event is written again as
small index items in the same transaction (`registry/keys.py`), so every question on the history is one Query with a
key condition, never a Scan and never a filter after reading. Every item carries `schema_version`, and one read back
at another is refused (`SchemaVersionError`)."""

from collections.abc import Mapping
from datetime import date, datetime, timedelta
from typing import TYPE_CHECKING, cast

from pydantic import BaseModel, ConfigDict

from mypaisa_agent.domain.audit import AuditEvent
from mypaisa_agent.domain.household import HouseholdSettings
from mypaisa_agent.domain.kinds import TRANSACTIONS, AttrValue, EventType, KindSpec
from mypaisa_agent.domain.members import Member
from mypaisa_agent.domain.rates import DayRates
from mypaisa_agent.domain.records import Event, Record, RecordState
from mypaisa_agent.registry import keys
from mypaisa_agent.registry.client import DynamoTable, Item
from mypaisa_agent.registry.errors import SchemaVersionError
from mypaisa_agent.registry.pagination import CursorCodec
from mypaisa_agent.registry.serde import from_attributes, from_item, number, to_item
from mypaisa_agent.registry.uow import (
    IDEMPOTENCY_RETENTION,
    SCHEMA,
    SCHEMA_VERSION,
    VERSION,
    TransactWriteUnit,
    read_audit_head,
)
from mypaisa_agent.repositories.records import DEFAULT_PAGE, Change, EventPage

if TYPE_CHECKING:
    from mypy_boto3_dynamodb.type_defs import AttributeValueTypeDef


class _KindItem(BaseModel):
    """A kind's spec, nested, so its own `version` is never taken for the item's."""

    model_config = ConfigDict(frozen=True)

    spec: KindSpec


def load[M: BaseModel](item: Mapping[str, AttributeValueTypeDef], model_type: type[M]) -> M:
    """The model an item holds, if it was written at this code's schema version."""
    if item.get(SCHEMA) != number(SCHEMA_VERSION):
        msg = f"an item at another schema_version than {SCHEMA_VERSION}; migrate it before reading it"
        raise SchemaVersionError(msg)
    return from_item(item, model_type)


async def _every(table: DynamoTable, pk: str, prefix: str) -> list[Item]:
    """Every item under `prefix`, page after page, read strongly."""
    items: list[Item] = []
    start: Item | None = None
    while True:
        page = await table.query(pk, sk_prefix=prefix, exclusive_start_key=start, consistent_read=True)
        items.extend(page.items)
        if page.last_evaluated_key is None:
            return items
        start = page.last_evaluated_key


class DynamoKinds:
    __slots__ = ("_table",)

    def __init__(self, table: DynamoTable) -> None:
        self._table = table

    async def get(self, portfolio_id: str, kind: str, version: int) -> KindSpec | None:
        k = keys.key(keys.portfolio_pk(portfolio_id), keys.kind_sk(kind, version))
        item = await self._table.get(k, consistent_read=True)
        return None if item is None else load(item, _KindItem).spec

    async def latest(self, portfolio_id: str, kind: str) -> KindSpec | None:
        page = await self._table.query(
            keys.portfolio_pk(portfolio_id),
            sk_prefix=keys.kind_prefix(kind),
            limit=1,
            forward=False,
            consistent_read=True,
        )
        return load(page.items[0], _KindItem).spec if page.items else None

    async def all(self, portfolio_id: str) -> list[KindSpec]:
        """Every version of every kind, in key order (by kind, then version): one Query, page after page (MA-388)."""
        items = await _every(self._table, keys.portfolio_pk(portfolio_id), keys.KIND)
        return [load(i, _KindItem).spec for i in items]


class DynamoMembers:
    __slots__ = ("_table",)

    def __init__(self, table: DynamoTable) -> None:
        self._table = table

    async def get(self, portfolio_id: str, member_id: str) -> Member | None:
        k = keys.key(keys.portfolio_pk(portfolio_id), keys.member_sk(member_id))
        item = await self._table.get(k, consistent_read=True)
        return None if item is None else load(item, Member)

    async def all(self, portfolio_id: str) -> list[Member]:
        return [load(i, Member) for i in await _every(self._table, keys.portfolio_pk(portfolio_id), keys.MEMBER)]


class DynamoHousehold:
    """The household's settings, its one `HOUSEHOLD` item (MA-110)."""

    __slots__ = ("_table",)

    def __init__(self, table: DynamoTable) -> None:
        self._table = table

    async def get(self, portfolio_id: str) -> HouseholdSettings | None:
        k = keys.key(keys.portfolio_pk(portfolio_id), keys.household_sk())
        item = await self._table.get(k, consistent_read=True)
        return None if item is None else load(item, HouseholdSettings)


class DynamoRates:
    """The household's day rates, one `FX#<day>` item a day (MA-388): the newest is the last in key order."""

    __slots__ = ("_table",)

    def __init__(self, table: DynamoTable) -> None:
        self._table = table

    async def latest(self, portfolio_id: str) -> DayRates | None:
        page = await self._table.query(
            keys.portfolio_pk(portfolio_id), sk_prefix=keys.FX, limit=1, forward=False, consistent_read=True
        )
        return load(page.items[0], DayRates) if page.items else None


class DynamoRecords:
    __slots__ = ("_table",)

    def __init__(self, table: DynamoTable) -> None:
        self._table = table

    async def get(self, portfolio_id: str, record_id: str) -> Record | None:
        k = keys.key(keys.portfolio_pk(portfolio_id), keys.record_sk(record_id))
        item = await self._table.get(k, consistent_read=True)
        return None if item is None else load(item, Record)

    async def all(self, portfolio_id: str) -> list[Record]:
        return [load(i, Record) for i in await _every(self._table, keys.portfolio_pk(portfolio_id), keys.RECORD)]

    async def state(self, portfolio_id: str, record_id: str) -> RecordState | None:
        k = keys.key(keys.portfolio_pk(portfolio_id), keys.view_sk(record_id))
        item = await self._table.get(k, consistent_read=True)
        return None if item is None else load(item, RecordState)

    async def states(self, portfolio_id: str) -> list[RecordState]:
        """Every record's view, in key order (by record id): one Query, page after page (MA-388)."""
        items = await _every(self._table, keys.portfolio_pk(portfolio_id), keys.VIEW_RECORD)
        return [load(i, RecordState) for i in items]

    async def events(self, portfolio_id: str, record_id: str) -> list[Event]:
        items = await _every(self._table, keys.portfolio_pk(portfolio_id), keys.event_prefix(record_id))
        return [load(i, Event) for i in items]

    async def all_events(self, portfolio_id: str) -> list[Event]:
        """Every event of every record, in key order (record id, then seq): one Query, begins_with EVENT#, page after
        page. The index items have their own prefixes, none beginning with EVENT#, so none is read here (MA-217)."""
        items = await _every(self._table, keys.portfolio_pk(portfolio_id), keys.EVENT)
        return [load(i, Event) for i in items]


class DynamoEventQueries:
    """The six questions on the history, each one Query. A page's cursor is signed for its question and its range,
    so a token from one question or one range is refused by another. Each event on a page also carries its mark: a
    token in the same scope positioned at the event's own item (its `pk` and `sk`), so a page can be resumed right
    after any event on it."""

    __slots__ = ("_codec", "_table")

    def __init__(self, table: DynamoTable, codec: CursorCodec) -> None:
        self._table = table
        self._codec = codec

    async def _page(  # noqa: PLR0913 - one Query's parts
        self,
        portfolio_id: str,
        question: str,
        *,
        prefix: str | None = None,
        between: tuple[str, str] | None = None,
        limit: int,
        cursor: str | None,
    ) -> EventPage:
        pk = keys.portfolio_pk(portfolio_id)
        scope = "|".join((pk, question, prefix or "", *(between or ())))
        start = None if cursor is None else self._codec.decode(cursor, scope)
        page = await self._table.query(
            pk,
            sk_prefix=prefix,
            sk_between=between,
            limit=limit,
            exclusive_start_key=start,
            consistent_read=True,
        )
        after = page.last_evaluated_key
        return EventPage(
            events=tuple(load(i, Event) for i in page.items),
            cursor=None if after is None else self._codec.encode(after, scope),
            marks=tuple(self._codec.encode({"pk": i["pk"], "sk": i["sk"]}, scope) for i in page.items),
        )

    async def household_transactions(
        self, portfolio_id: str, start: date, end: date, *, limit: int = DEFAULT_PAGE, cursor: str | None = None
    ) -> EventPage:
        between = keys.day_range(keys.TXN, start, end)
        return await self._page(portfolio_id, "household_transactions", between=between, limit=limit, cursor=cursor)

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
        between = keys.day_range(keys.owner_txn_prefix(member_id), start, end)
        return await self._page(portfolio_id, "member_transactions", between=between, limit=limit, cursor=cursor)

    async def record_transactions(
        self, portfolio_id: str, record_id: str, *, limit: int = DEFAULT_PAGE, cursor: str | None = None
    ) -> EventPage:
        prefix = keys.record_txn_prefix(record_id)
        return await self._page(portfolio_id, "record_transactions", prefix=prefix, limit=limit, cursor=cursor)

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
        between = keys.day_range(keys.type_txn_prefix(event_type.value), start, end)
        return await self._page(portfolio_id, "transactions_of_type", between=between, limit=limit, cursor=cursor)

    async def valuation_history(
        self, portfolio_id: str, record_id: str, *, limit: int = DEFAULT_PAGE, cursor: str | None = None
    ) -> EventPage:
        prefix = keys.record_value_prefix(record_id)
        return await self._page(portfolio_id, "valuation_history", prefix=prefix, limit=limit, cursor=cursor)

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
        between = keys.time_range(keys.actor_prefix(member_id), since, until)
        return await self._page(portfolio_id, "changes_by", between=between, limit=limit, cursor=cursor)


def index_sks(record: Record, event: Event) -> list[str]:
    """The index items an event is written as, beside its own `EVENT#` item: who recorded it, always; a transaction
    by date, by record, by type and by each owner of its record; a figure by record."""
    rid, seq, day = event.record_id, event.seq, event.effective_date
    sks = [keys.actor_sk(event.actor, event.recorded_at, rid, seq)]
    if event.type in TRANSACTIONS:
        sks.append(keys.txn_sk(day, rid, seq))
        sks.append(keys.record_txn_sk(rid, day, seq))
        sks.append(keys.type_txn_sk(event.type.value, day, rid, seq))
        sks.extend(keys.owner_txn_sk(o.member, day, rid, seq) for o in record.owners)
    if event.figure is not None:
        sks.append(keys.record_value_sk(rid, day, seq))
    return sks


class DynamoUnitOfWork:
    """Each change as one `TransactWriteUnit`: its items, its idempotency key, and its audit row chained to the head
    as read just before. A row's time is the change's, or the head's when another Lambda's clock ran a little ahead:
    the chain's time never runs backwards, and the seq orders rows at the same time."""

    __slots__ = ("_retention", "_table")

    def __init__(self, table: DynamoTable, retention: timedelta = IDEMPOTENCY_RETENTION) -> None:
        self._table = table
        self._retention = retention

    async def made(self, portfolio_id: str, idempotency_key: str) -> dict[str, AttrValue] | None:
        k = keys.key(keys.portfolio_pk(portfolio_id), keys.idempotency_sk(idempotency_key))
        item = await self._table.get(k, consistent_read=True)
        if item is None:
            return None
        return cast("dict[str, AttrValue]", from_attributes(item).get("result", {}))

    async def define_kind(self, portfolio_id: str, spec: KindSpec, audit: AuditEvent, change: Change) -> None:
        pk = keys.portfolio_pk(portfolio_id)
        unit = TransactWriteUnit(self._table, portfolio_id)
        unit.put_new(to_item(_KindItem(spec=spec), keys.key(pk, keys.kind_sk(spec.kind, spec.version))))
        await self._commit(portfolio_id, unit, audit, change)

    async def create_record(  # noqa: PLR0913 - one transaction's parts
        self,
        portfolio_id: str,
        *,
        record: Record,
        opening: Event,
        state: RecordState,
        audit: AuditEvent,
        change: Change,
    ) -> None:
        pk = keys.portfolio_pk(portfolio_id)
        unit = TransactWriteUnit(self._table, portfolio_id)
        unit.put_new(to_item(record, keys.key(pk, keys.record_sk(record.record_id))))
        unit.put_new(to_item(state, keys.key(pk, keys.view_sk(record.record_id))))
        _event(unit, pk, record, opening)
        await self._commit(portfolio_id, unit, audit, change)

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
        pk = keys.portfolio_pk(portfolio_id)
        before = record.version - 1
        unit = TransactWriteUnit(self._table, portfolio_id)
        unit.put_versioned(to_item(record, keys.key(pk, keys.record_sk(record.record_id))), before)
        view = to_item(state, keys.key(pk, keys.view_sk(record.record_id)))
        unit.put_versioned({**view, VERSION: number(record.version)}, before)
        _event(unit, pk, record, event)
        await self._commit(portfolio_id, unit, audit, change)

    async def add_member(self, portfolio_id: str, member: Member, audit: AuditEvent, change: Change) -> None:
        """A new `MEMBER#` item, only if none has its key: members are create-only here (MA-110)."""
        pk = keys.portfolio_pk(portfolio_id)
        unit = TransactWriteUnit(self._table, portfolio_id)
        unit.put_new(to_item(member, keys.key(pk, keys.member_sk(member.member_id))))
        await self._commit(portfolio_id, unit, audit, change)

    async def put_household(
        self, portfolio_id: str, settings: HouseholdSettings, audit: AuditEvent, change: Change
    ) -> None:
        """The household's `HOUSEHOLD` item, only if it has none: the item is create-only here (MA-110)."""
        pk = keys.portfolio_pk(portfolio_id)
        unit = TransactWriteUnit(self._table, portfolio_id)
        unit.put_new(to_item(settings, keys.key(pk, keys.household_sk())))
        await self._commit(portfolio_id, unit, audit, change)

    async def put_rates(self, portfolio_id: str, rates: DayRates, audit: AuditEvent, change: Change) -> None:
        """The day's `FX#<day>` item, only if that day has none: a day's rates are create-only here (MA-388)."""
        pk = keys.portfolio_pk(portfolio_id)
        unit = TransactWriteUnit(self._table, portfolio_id)
        unit.put_new(to_item(rates, keys.key(pk, keys.fx_sk(rates.day))))
        await self._commit(portfolio_id, unit, audit, change)

    async def _commit(self, portfolio_id: str, unit: TransactWriteUnit, audit: AuditEvent, change: Change) -> None:
        head = await read_audit_head(self._table, portfolio_id)
        unit.idempotency(
            change.idempotency_key,
            request_hash=change.request_hash,
            expires_at=change.at + self._retention,
            result=change.result,
        )
        ts = change.at if head is None else max(change.at, head.ts)
        unit.audit(audit, ts=ts, head=head)
        await unit.commit()


def _event(unit: TransactWriteUnit, pk: str, record: Record, event: Event) -> None:
    unit.put_new(to_item(event, keys.key(pk, keys.event_sk(event.record_id, event.seq))))
    for sk in index_sks(record, event):
        unit.put_new(to_item(event, keys.key(pk, sk)))
