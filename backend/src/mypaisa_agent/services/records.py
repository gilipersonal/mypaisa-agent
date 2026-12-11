"""The one write service (ARCHITECTURE §4.10; MA-27, MA-33, MA-110): every change to the household's records goes
through it.

It checks who is writing (only the household's owner or an admin, MA-307 and MA-308, or the system), checks the change
against its kind's spec (the fields, their types, what may be corrected in place, the events the kind takes, the owners
and their shares), folds the change into the record's view with the wealth library, and hands the record, its event,
its view and its audit row to the unit of work, which writes them in one transaction or not at all. Nothing is
overwritten: a correction in place is an event like any other.

**Who writes** (MA-110). A writer (`domain/system.py`'s `Writer`) is a member, as the authorizer vouches for them (a
`Principal`), or the system (a `SystemActor`). A member writes only as the household's owner or an admin, and their
audit rows, records and events carry their member id. The system writes as `system:migration` with no member lookup:
today only the seed does (MA-110). Four things together keep a member from passing for the system: no member or
principal id starts with `system:` (`domain/members.py`); the system is a type of its own; the api never imports it
(import-linter, `backend/pyproject.toml`); and the source rule.

**The source rule** (MA-110). The system's drafts say `migration` and nothing else (an `InvalidInputError`); a member's
drafts never say `migration` or `system` (a `SystemOnlyError`). Both are refused before anything is read or written.
Adding a member directly, setting the household's settings and writing a day's rates are the system's alone too (a
`SystemOnlyError` for a member): a member joins by invite (MA-32), and the rates come from the seed until ECB's own
daily series does (MA-22). Members, the household's settings and each day's rates are only ever created here. A member
added here is stamped with when they joined (`joined_at`, the clock's now, MA-388), unless the member given carries
one; the household's members are ordered by it.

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
    SystemOnlyError,
)
from mypaisa_agent.domain.audit import AuditAction, AuditEntity, AuditEvent
from mypaisa_agent.domain.household import HouseholdSettings
from mypaisa_agent.domain.kinds import FIGURE, AttrValue, EventType, KindSpec, KindViolation
from mypaisa_agent.domain.members import Member, Principal, Role
from mypaisa_agent.domain.numbers import decimal_text
from mypaisa_agent.domain.rates import CURRENCY_ORDER, DayRates
from mypaisa_agent.domain.records import Event, EventDraft, EventSource, Owner, Record, RecordDraft, RecordState
from mypaisa_agent.domain.system import SystemActor, Writer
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
SYSTEM_SOURCES = frozenset({EventSource.MIGRATION, EventSource.SYSTEM})  # the system's alone: never a member's (MA-110)


@dataclass(frozen=True, slots=True)
class RecordWritten:
    """What a write made: the record at its new version, the event appended and the view as folded."""

    record: Record
    event: Event
    state: RecordState


def request_hash(*parts: str) -> str:
    """The hash an idempotency key is kept with: what was asked, in full."""
    return hashlib.sha256("\x1f".join(parts).encode()).hexdigest()


@dataclass(frozen=True, slots=True)
class _Author:
    """Who a write is recorded as: the member's id, or the system's `system:migration` (MA-110)."""

    actor: str
    system: bool


def _check_source(who: Writer, source: EventSource) -> None:
    """The source rule (MA-110), checked before anything is read or written: the system writes as `migration` and
    nothing else; a member never writes as `migration` or `system`."""
    if isinstance(who, SystemActor):
        if source is not who.via:
            msg = "The system writes as migration."
            raise InvalidInputError(msg)
    elif source in SYSTEM_SOURCES:
        msg = "Only the system writes as migration or system."
        raise SystemOnlyError(msg)


def _system_only(who: object, msg: str) -> SystemActor:
    """`who`, if it is the system; a `SystemOnlyError` saying `msg` for anyone else, a member's `Principal` included.
    Typed `object` because the check is for callers outside pyright's reach."""
    if not isinstance(who, SystemActor):
        raise SystemOnlyError(msg)
    return who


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

    async def _writer(self, who: Writer) -> _Author:
        """Who is writing. The system needs no lookup (MA-110). A member must be in the household and be its owner or
        an admin, read from the household's members, never from the caller (MA-307, MA-308)."""
        match who:
            case SystemActor():
                return _Author(actor=who.actor_id, system=True)
            case Principal():
                member = await self._members.get(who.portfolio_id, who.member_id)
                if member is None:
                    msg = "You are not a member of this household."
                    raise ForbiddenError(msg)
                if not member.writes:
                    msg = "Only the household's owner or an admin changes the records."
                    raise NotAWriterError(msg)
                return _Author(actor=member.member_id, system=False)
            case _:  # a caller outside pyright's reach passed neither: refused, never treated as either
                msg = "a write is made by a member or by the system"
                raise TypeError(msg)

    # ---------- kinds ----------

    async def define_kind(self, who: Writer, spec: KindSpec, idempotency_key: str) -> KindSpec:
        """Add a kind, or the next version of one: data only, no table and no code (§4.8). Its approval behind the
        second check is `propose_kind`'s (MA-197). The audit row says `via: chat` for a member's kind and `via:
        migration` for the system's (MA-110)."""
        author = await self._writer(who)
        pid = who.portfolio_id
        try:
            check_kind(spec)
        except KindViolation as e:
            raise DoesNotFitKindError(str(e)) from e
        latest = await self._kinds.latest(pid, spec.kind)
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
            actor=author.actor,
            via=EventSource.MIGRATION if author.system else EventSource.CHAT,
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
        await self._uow.define_kind(pid, spec, audit, change)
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

    async def register(self, who: Writer, draft: RecordDraft, idempotency_key: str) -> RecordWritten:
        """Register a record for a member: the record, its opening event, its view, its index items and one audit
        row, in one transaction. With no joint owners, the member it is registered for owns all of it (MA-33)."""
        _check_source(who, draft.opening.source)
        author = await self._writer(who)
        pid = who.portfolio_id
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
            actor=author.actor,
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
            created_by=author.actor,
        )
        audit = AuditEvent(
            actor=author.actor,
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
        who: Writer,
        record_id: str,
        draft: EventDraft,
        expected_version: int,
        idempotency_key: str,
    ) -> RecordWritten:
        """Append an event to a record, a correction in place included: the event, the record at its next version,
        its view and its index items, and one audit row. Refused if the record has moved past `expected_version`
        (two doors never overwrite each other) or the request was already made."""
        _check_source(who, draft.source)
        author = await self._writer(who)
        pid = who.portfolio_id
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
            actor=author.actor,
            document_id=draft.document_id,
            recorded_at=now,
        )
        after = apply(spec, state, event)
        moved = record.model_copy(update={"version": event.seq, "attrs": after.attrs, "status": after.status})
        audit = AuditEvent(
            actor=author.actor,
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

    # ---------- the household: the system's alone (MA-110) ----------

    async def add_member(self, who: SystemActor, member: Member, idempotency_key: str) -> Member:
        """Add a member directly, with an audit row saying `entity: member`: the system's alone (the seed, MA-110).
        A member joins by invite (MA-32), so a `Principal` passed here is a `SystemOnlyError`. A member already in
        the household, or a second owner, is a `ConflictError`; members are only ever created here. The member is
        written with `joined_at`, the clock's now unless the member given carries one (MA-388), and its audit row
        says when, as ISO text; the member as written is returned. The request's hash is of the member as given, so a
        retry of the same request with the same key is the same request whatever the clock says."""
        system = _system_only(who, "Members join by invite (MA-32); only the seed adds one directly.")
        pid = system.portfolio_id
        household = await self._members.all(pid)
        if any(m.member_id == member.member_id for m in household):
            msg = "That member is already in the household."
            raise ConflictError(msg)
        if member.role is Role.OWNER and any(m.role is Role.OWNER for m in household):
            msg = "The household already has its owner."
            raise ConflictError(msg)
        now = self._clock.now()
        joined_at = member.joined_at or now
        joined = member.model_copy(update={"joined_at": joined_at})
        after: dict[str, AttrValue] = {"role": member.role.value, "share_detail": member.share_detail}
        if member.display_name is not None:
            after["display_name"] = member.display_name
        after["joined_at"] = joined_at.isoformat()
        audit = AuditEvent(
            actor=system.actor_id,
            via=system.via,
            action=AuditAction.CREATE,
            entity=AuditEntity.MEMBER,
            entity_id=member.member_id,
            after=after,
        )
        change = Change(
            idempotency_key=idempotency_key,
            request_hash=request_hash("add_member", member.model_dump_json()),
            at=now,
            result={"member_id": member.member_id},
        )
        await self._uow.add_member(pid, joined, audit, change)
        return joined

    async def set_household(
        self, who: SystemActor, settings: HouseholdSettings, idempotency_key: str
    ) -> HouseholdSettings:
        """Write the household's settings, its HOUSEHOLD item, with an audit row saying `entity: household`: the
        system's alone (the seed, MA-110), so anyone else is a `SystemOnlyError`. The item is only ever created here:
        one already written is a `ConflictError`, from the unit of work."""
        system = _system_only(who, "Only the seed sets the household's settings.")
        pid = system.portfolio_id
        now = self._clock.now()
        audit = AuditEvent(
            actor=system.actor_id,
            via=system.via,
            action=AuditAction.CREATE,
            entity=AuditEntity.HOUSEHOLD,
            entity_id=pid,
            after={
                "default_growth_pct": settings.default_growth_pct,
                "property_cagr_pct": settings.property_cagr_pct,
            },
        )
        change = Change(
            idempotency_key=idempotency_key,
            request_hash=request_hash("set_household", settings.model_dump_json()),
            at=now,
            result={"household": pid},
        )
        await self._uow.put_household(pid, settings, audit, change)
        return settings

    async def set_rates(self, who: SystemActor, rates: DayRates, idempotency_key: str) -> DayRates:
        """Write one day's rates, its `FX#<day>` item, with an audit row saying `entity: rates` and the day as its id:
        the system's alone (the seed, MA-388; ECB's daily series is MA-22's), so anyone else is a `SystemOnlyError`.
        A day's item is only ever created here: one already written for that day is a `ConflictError`, from the unit
        of work. The row's `after` holds the day, each currency's rate to the pound as its exact decimal text, the
        source and the close the figures are at."""
        system = _system_only(who, "Only the seed sets the household's rates.")
        pid = system.portfolio_id
        now = self._clock.now()
        after: dict[str, AttrValue] = {
            "day": rates.day.isoformat(),
            **{ccy: decimal_text(rates.per_pound[ccy]) for ccy in CURRENCY_ORDER},
            "source": rates.source,
        }
        if rates.prices_close is not None:
            after["prices_close"] = rates.prices_close.isoformat()
        audit = AuditEvent(
            actor=system.actor_id,
            via=system.via,
            action=AuditAction.CREATE,
            entity=AuditEntity.RATES,
            entity_id=rates.day.isoformat(),
            after=after,
        )
        change = Change(
            idempotency_key=idempotency_key,
            request_hash=request_hash("set_rates", rates.model_dump_json()),
            at=now,
            result={"rates": rates.day.isoformat()},
        )
        await self._uow.put_rates(pid, rates, audit, change)
        return rates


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
