"""The one write service (ARCHITECTURE §4.10; MA-27, MA-33): every change to the household's records goes through it.

It checks who is writing (only the household's owner or an admin, MA-307 and MA-308), checks the change against its
kind's spec (the fields, their types, what may be corrected in place, the events the kind takes, the owners and their
shares), folds the change into the record's view with the wealth library, and hands the record, its event, its view
and its audit row to the unit of work, which writes them in one transaction or not at all. Nothing is overwritten: a
correction in place is an event like any other.

No event, the opening included, is dated after the household's today, worked out from the clock on Europe/London
(lesson 58), nor before its record's opening.

Each audit row records what its change made: a record's kind and version, owners and shares, currency, country,
liquidity, parent, instrument, opening date, attributes and figure; an event's type, seq, effective date and payload.
So an edit made later in the table to a record or an event item (its owners, its date) no longer agrees with its audit
row. Nothing finds such a disagreement yet: the reconciliation that compares the items with their audit rows is
Planned (MA-397, the weekly audit-chain walk). The hash chain covers only the audit rows. The chain itself breaks
only when an audit row is edited. A removed row leaves the next one following nothing."""

import hashlib
import json
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from zoneinfo import ZoneInfo

from mypaisa_agent.core.errors import (
    ConflictError,
    DoesNotFitKindError,
    DuplicateIdempotencyKeyError,
    ForbiddenError,
    InvalidInputError,
    NotAWriterError,
    NotFoundError,
    OptimisticLockError,
)
from mypaisa_agent.domain.audit import AuditAction, AuditEntity, AuditEvent
from mypaisa_agent.domain.kinds import FIGURE, AttrValue, EventType, KindSpec, KindViolation
from mypaisa_agent.domain.members import Member, Principal
from mypaisa_agent.domain.numbers import decimal_text
from mypaisa_agent.domain.records import Event, EventDraft, EventSource, Owner, Record, RecordDraft, RecordState
from mypaisa_agent.repositories.records import (
    Change,
    Clock,
    IdSource,
    KindRepository,
    MemberRepository,
    RecordRepository,
    UnitOfWork,
)
from mypaisa_agent.wealth.valuation import apply, check_date, check_event, check_kind, opening_payload

HOUSEHOLD_ZONE = ZoneInfo("Europe/London")  # the household's day, for "not in the future" (lesson 58)
ATTR = "attr."  # an attribute's key in a record's audit row; a kind's field name never holds a dot, so none clashes


@dataclass(frozen=True, slots=True)
class RecordWritten:
    """What a write made: the record at its new version, the event appended and the view as folded."""

    record: Record
    event: Event
    state: RecordState


def request_hash(*parts: str) -> str:
    """The hash an idempotency key is kept with: what was asked, in full."""
    return hashlib.sha256("\x1f".join(parts).encode()).hexdigest()


class RecordWriteService:
    def __init__(  # noqa: PLR0913 - its ports, by constructor
        self,
        *,
        kinds: KindRepository,
        records: RecordRepository,
        members: MemberRepository,
        uow: UnitOfWork,
        clock: Clock,
        ids: IdSource,
    ) -> None:
        self._kinds = kinds
        self._records = records
        self._members = members
        self._uow = uow
        self._clock = clock
        self._ids = ids

    def _today(self) -> date:
        """The household's today: the clock's now, on Europe/London."""
        return self._clock.now().astimezone(HOUSEHOLD_ZONE).date()

    async def _writer(self, principal: Principal) -> Member:
        member = await self._members.get(principal.portfolio_id, principal.member_id)
        if member is None:
            msg = "You are not a member of this household."
            raise ForbiddenError(msg)
        if not member.writes:
            msg = "Only the household's owner or an admin changes the records."
            raise NotAWriterError(msg)
        return member

    # ---------- kinds ----------

    async def define_kind(self, principal: Principal, spec: KindSpec, idempotency_key: str) -> KindSpec:
        """Add a kind, or the next version of one: data only, no table and no code (§4.8). Its approval behind the
        second check is `propose_kind`'s (MA-197)."""
        member = await self._writer(principal)
        try:
            check_kind(spec)
        except KindViolation as e:
            raise DoesNotFitKindError(str(e)) from e
        latest = await self._kinds.latest(principal.portfolio_id, spec.kind)
        if latest is not None and spec.version <= latest.version:
            msg = f"{spec.kind} is already at version {latest.version}."
            raise ConflictError(msg)
        expected = 1 if latest is None else latest.version + 1
        if spec.version != expected:
            msg = f"The next version of {spec.kind} is {expected}."
            raise DoesNotFitKindError(msg)
        now = self._clock.now()
        entity_id = f"{spec.kind}:{spec.version}"
        audit = AuditEvent(
            actor=member.member_id,
            via=EventSource.CHAT,
            action=AuditAction.CREATE,
            entity=AuditEntity.KIND,
            entity_id=entity_id,
            after={"kind": spec.kind, "version": Decimal(spec.version), "valuation": spec.valuation.value},
        )
        change = Change(
            idempotency_key=idempotency_key,
            request_hash=request_hash("define_kind", spec.model_dump_json()),
            at=now,
            result={"kind": spec.kind, "version": Decimal(spec.version)},
        )
        await self._uow.define_kind(principal.portfolio_id, spec, audit, change)
        return spec

    async def _kind(self, portfolio_id: str, kind: str, version: int | None) -> KindSpec:
        spec = (
            await self._kinds.latest(portfolio_id, kind)
            if version is None
            else await self._kinds.get(portfolio_id, kind, version)
        )
        if spec is None:
            msg = f"There is no kind {kind}" + ("." if version is None else f" at version {version}.")
            raise DoesNotFitKindError(msg)
        return spec

    # ---------- records ----------

    async def register(self, principal: Principal, draft: RecordDraft, idempotency_key: str) -> RecordWritten:
        """Register a record for a member: the record, its opening event, its view, its index items and one audit
        row, in one transaction. With no joint owners, the member it is registered for owns all of it (MA-33)."""
        member = await self._writer(principal)
        pid = principal.portfolio_id
        spec = await self._kind(pid, draft.kind, draft.kind_version)
        owners = draft.resolved_owners()
        household = {m.member_id for m in await self._members.all(pid)}
        if any(o.member not in household for o in owners):
            msg = "Every owner is a member of this household."
            raise InvalidInputError(msg)
        if draft.country and spec.grouping.country and draft.country != spec.grouping.country:
            msg = f"Every {spec.kind} is in {spec.grouping.country}."
            raise DoesNotFitKindError(msg)
        country = draft.country or spec.grouping.country
        if country is None:
            msg = f"A {spec.kind} names its country."
            raise DoesNotFitKindError(msg)
        if draft.parent_id is not None and await self._records.get(pid, draft.parent_id) is None:
            msg = "There is no such parent record."
            raise InvalidInputError(msg)
        try:
            check_date(draft.opening.effective_date, today=self._today())
            payload = opening_payload(spec, draft.attrs, draft.opening.value, draft.ccy)
        except KindViolation as e:
            raise DoesNotFitKindError(str(e)) from e

        now = self._clock.now()
        record_id = self._ids.new_id()
        opening = Event(
            record_id=record_id,
            seq=1,
            type=EventType.OPENING,
            effective_date=draft.opening.effective_date,
            payload=payload,
            source=draft.opening.source,
            actor=member.member_id,
            document_id=draft.opening.document_id,
            recorded_at=now,
        )
        state = apply(spec, None, opening)
        record = Record(
            record_id=record_id,
            kind=spec.kind,
            kind_version=spec.version,
            owners=owners,
            country=country,
            ccy=draft.ccy,
            liquidity=draft.liquidity or spec.grouping.liquidity,
            parent_id=draft.parent_id,
            instrument_id=draft.instrument_id,
            attrs=state.attrs,
            version=1,
            created_at=now,
            created_by=member.member_id,
        )
        audit = AuditEvent(
            actor=member.member_id,
            via=opening.source,
            action=AuditAction.CREATE,
            entity=AuditEntity.RECORD,
            entity_id=record_id,
            after=_registered(record, opening, state),
            document_id=opening.document_id,
        )
        change = Change(
            idempotency_key=idempotency_key,
            request_hash=request_hash("register", draft.model_dump_json()),
            at=now,
            result={"record_id": record_id, "version": Decimal(1)},
        )
        await self._uow.create_record(pid, record=record, opening=opening, state=state, audit=audit, change=change)
        return RecordWritten(record=record, event=opening, state=state)

    async def append_event(
        self,
        principal: Principal,
        record_id: str,
        draft: EventDraft,
        expected_version: int,
        idempotency_key: str,
    ) -> RecordWritten:
        """Append an event to a record, a correction in place included: the event, the record at its next version,
        its view and its index items, and one audit row. Refused if the record has moved past `expected_version`
        (two doors never overwrite each other) or the request was already made."""
        member = await self._writer(principal)
        pid = principal.portfolio_id
        record = await self._records.get(pid, record_id)
        if record is None:
            msg = "There is no such record."
            raise NotFoundError(msg)
        if record.version != expected_version:
            if await self._records_made(pid, idempotency_key):
                msg = "This request was already made."
                raise DuplicateIdempotencyKeyError(msg)
            msg = "The record changed since it was read; read it again."
            raise OptimisticLockError(msg)
        spec = await self._kinds.get(pid, record.kind, record.kind_version)
        state = await self._records.state(pid, record_id)
        if spec is None or state is None:
            msg = f"record {record_id} has lost its kind or its view"
            raise RuntimeError(msg)
        if state.seq > expected_version:  # the view moved between the two reads: another write won the race
            msg = "The record changed since it was read; read it again."
            raise OptimisticLockError(msg)
        if state.seq < expected_version:  # one transaction writes both, so a view behind its record is corruption
            msg = f"record {record_id} is at version {expected_version} but its view has read only {state.seq} events"
            raise RuntimeError(msg)
        try:
            check_date(draft.effective_date, today=self._today(), opened_on=state.opened_on)
            payload = check_event(spec, state, draft.type, draft.payload, record.ccy)
        except KindViolation as e:
            raise DoesNotFitKindError(str(e)) from e

        now = self._clock.now()
        event = Event(
            record_id=record_id,
            seq=expected_version + 1,
            type=draft.type,
            effective_date=draft.effective_date,
            payload=payload,
            source=draft.source,
            actor=member.member_id,
            document_id=draft.document_id,
            recorded_at=now,
        )
        after = apply(spec, state, event)
        moved = record.model_copy(update={"version": event.seq, "attrs": after.attrs, "status": after.status})
        audit = AuditEvent(
            actor=member.member_id,
            via=event.source,
            action=AuditAction.UPDATE,
            entity=AuditEntity.RECORD,
            entity_id=record_id,
            before=_before(state, event),
            after=_appended(event),
            document_id=event.document_id,
        )
        change = Change(
            idempotency_key=idempotency_key,
            request_hash=request_hash("append_event", record_id, str(expected_version), draft.model_dump_json()),
            at=now,
            result={"record_id": record_id, "version": Decimal(event.seq)},
        )
        await self._uow.append_event(pid, record=moved, event=event, state=after, audit=audit, change=change)
        return RecordWritten(record=moved, event=event, state=after)

    async def _records_made(self, portfolio_id: str, idempotency_key: str) -> bool:
        return await self._uow.made(portfolio_id, idempotency_key) is not None


def owners_text(owners: Sequence[Owner]) -> str:
    """The owners and their shares as one canonical string, for an audit row. A row's values are flat (`AttrValue`
    holds no list), so the owners go in as the JSON of `[[member, share], ...]` in member order, each share as its
    plain decimal text, exact at any number of digits (60 and 60.0 are the same share; 50.000...001 is not 50): JSON,
    not `member:share` joined by commas, because a member id may itself hold a colon or a comma, and the row must read
    one way only."""
    pairs = sorted((o.member, decimal_text(o.share_pct)) for o in owners)
    return json.dumps(pairs, separators=(",", ":"), ensure_ascii=False)


def _registered(record: Record, opening: Event, state: RecordState) -> dict[str, AttrValue]:
    """A new record's audit row: everything that makes it, so an edit in the table to any of it leaves the record
    item disagreeing with this row (found by the reconciliation Planned in MA-397; the chain covers the audit rows
    alone)."""
    after: dict[str, AttrValue] = {
        "kind": record.kind,
        "kind_version": Decimal(record.kind_version),
        "owners": owners_text(record.owners),
        "ccy": record.ccy,
        "country": record.country,
        "liquidity": record.liquidity.value,
        "opening_date": opening.effective_date.isoformat(),
        **{f"{ATTR}{name}": value for name, value in state.attrs.items()},
        FIGURE: state.value,
    }
    if record.parent_id is not None:
        after["parent_id"] = record.parent_id
    if record.instrument_id is not None:
        after["instrument_id"] = record.instrument_id
    return after


def _appended(event: Event) -> dict[str, AttrValue]:
    """An appended event's audit row: its type, seq and effective date beside its payload. A payload's keys are the
    event's own words (`value`, `field`, `amount`, `units`, `note`, `status`, `rate`), so none clashes with these."""
    return {
        "event": event.type.value,
        "seq": Decimal(event.seq),
        "effective_date": event.effective_date.isoformat(),
        **event.payload,
    }


def _before(state: RecordState, event: Event) -> dict[str, AttrValue] | None:
    """What a correction changes, as it stood: the figure, or the field it names."""
    if event.type is not EventType.CORRECTION:
        return None
    name = str(event.payload["field"])
    old = state.value if name == FIGURE else state.attrs.get(name)
    return {"field": name} if old is None else {"field": name, FIGURE: old}
