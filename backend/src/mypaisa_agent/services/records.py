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

**A record's kind version** (MA-452). A record is checked against the version of its kind it was written at. The
system alone moves it to a newer version (`upgrade_kind`), so it can hold the fields that version adds: a
`kind_upgrade` event in its ledger, which no kind lists and the fold keeps without moving anything, with one audit row
naming the version before and after. The newer version keeps every field with its type, every event, the kind's side
and valuation method, and fits the record's attributes, so every event already in the ledger folds the same way.

No event, the opening included, is dated after the household's today, worked out from the clock on Europe/London
(lesson 58), nor before its record's opening, but for a backdated kind's payments, balances and amendments (MA-459).

**One payment or balance corrected** (MA-459, docs/backend/investments-design.md §9.1). An `amendment` names the event
it corrects and carries that entry's amount and day as they are to be; only a backdated kind takes one. It is checked
against the entries as they stand (`wealth/ledger.py`), so it alone reads the record's events, and its audit row's
`before` holds the entry as it stood: its target, its day and its amount.

**Sign-in's writes** (MA-75, MA-185, MA-172, MA-416; docs/backend/auth-design.md §3, §5.6 and §5.7). A claim is made by
the system alone (the seed, `make_claim`); a link, a sign-in, a sign-out, the end of every session and a passkey are
written for the member they are about, a `Principal` the sign-in service vouches for, whatever the member's role. Each
goes through the unit of work's own method (`repositories/identity.py`'s `IdentityUnitOfWork`), with the household's
audit row in the same transaction: `entity: member`, the member's id, and `via` how they came (`AuthVia`). A row's
`before` and `after` hold the provider and the first 8 hex characters of the claim, session or credential hash, and
never a token, nonce, challenge, email, sub or public key. A stub session (the laptop's tests', §6.4) writes no audit
row, so no write here takes one.

Each audit row records what its change made: a record's kind and version, owners and shares, currency, country,
liquidity, parent, instrument, opening date, attributes and figure; an event's type, seq, effective date and payload.
So an edit made later in the table to a record or an event item (its owners, its date) no longer agrees with its audit
row. Nothing finds such a disagreement yet: the reconciliation that compares the items with their audit rows is
Planned (MA-397, the weekly audit-chain walk). The hash chain covers only the audit rows. The chain itself breaks
only when an audit row is edited. A removed row leaves the next one following nothing.

**The kept files** (MA-148, docs/backend/files-design.md §3). A file's rows are written here too, each through the unit
of work with its audit row (`entity: document`, the document's id): keeping it (`create`, its `DOC#` item and its first
`DOCOF#` link, the row holding the document's fields and the record), keeping it with another record (`link`), and
opening it (`open`, `via: sheet`, the row holding when its link expires); and tying it to
figures already on record (MA-463, `link`: its `GAVE#` item, the row naming the record and the figures, never an
amount). The bytes are put before any of these, by
`services/documents.py`; no row ever holds the bytes or a link. The system keeps a file as `migration` for a member
of its household (the seed's `keep`, MA-148); a member keeps only a file they sent, as the chat will (MA-37), and a
viewer none. Only a member opens a file, and only one `domain/access.py`'s `can_open` lets them."""

import hashlib
import json
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal
from typing import Final, cast
from zoneinfo import ZoneInfo

from mypaisa_agent.core.errors import (
    ConflictError,
    DoesNotFitKindError,
    DuplicateIdempotencyKeyError,
    FileNotFoundForReaderError,
    FilesNotForViewersError,
    ForbiddenError,
    InvalidInputError,
    MemberAlreadyLinkedError,
    NotAMemberError,
    NotAWriterError,
    NotFoundError,
    OptimisticLockError,
    SystemOnlyError,
)
from mypaisa_agent.domain.access import can_open
from mypaisa_agent.domain.audit import AuditAction, AuditEntity, AuditEvent, AuthVia, OpenVia
from mypaisa_agent.domain.documents import Document, DocumentLink
from mypaisa_agent.domain.household import HouseholdSettings
from mypaisa_agent.domain.identity import CLAIM_FOR, Claim, IdentityLink, Issuer, Passkey, Session, SessionWay
from mypaisa_agent.domain.kinds import FIGURE, AttrValue, EventType, KindSpec, KindViolation
from mypaisa_agent.domain.members import Member, Principal, Role
from mypaisa_agent.domain.money import Currency, Money
from mypaisa_agent.domain.numbers import decimal_text
from mypaisa_agent.domain.rates import CURRENCY_ORDER, DayRates
from mypaisa_agent.domain.records import Event, EventDraft, EventSource, Owner, Record, RecordDraft, RecordState
from mypaisa_agent.domain.sources import SourceLink
from mypaisa_agent.domain.system import SystemActor, Writer
from mypaisa_agent.repositories.identity import IdentityUnitOfWork
from mypaisa_agent.repositories.records import (
    Change,
    Clock,
    IdSource,
    KindRepository,
    MemberRepository,
    RecordRepository,
)
from mypaisa_agent.wealth.ledger import AMOUNT, TARGET, Entry, check_amendment, entries
from mypaisa_agent.wealth.valuation import (
    apply,
    check_date,
    check_event,
    check_facts,
    check_kind,
    check_upgrade,
    floor_of,
    opening_payload,
)

HOUSEHOLD_ZONE = ZoneInfo("Europe/London")  # the household's day, for "not in the future" (lesson 58)
ATTR = "attr."  # an attribute's key in a record's audit row; a kind's field name never holds a dot, so none clashes
SYSTEM_SOURCES = frozenset({EventSource.MIGRATION, EventSource.SYSTEM})  # the system's alone: never a member's (MA-110)
SHOWN_HEX: Final = 8  # how much of a claim, session or credential hash an audit row shows (auth-design §5.7)
# How a member came to a session, as its audit rows say it (§5.7). A stub session has none: it writes no row (§6.4).
SESSION_VIA: Final = {SessionWay.GOOGLE: AuthVia.GOOGLE, SessionWay.PASSKEY: AuthVia.PASSKEY}
STUB_WRITES_NOTHING = "A stub session is the laptop's tests' alone and writes no audit row (auth-design §6.4)."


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


def shown(hash_hex: str) -> str:
    """The first 8 hex characters of a claim, session or credential hash: all of one an audit row holds (§5.7)."""
    return hash_hex[:SHOWN_HEX]


def _via(way: SessionWay) -> AuthVia:
    """How a member came to a session, for its audit rows; a stub session is refused, as it writes none (§6.4)."""
    if way not in SESSION_VIA:
        raise InvalidInputError(STUB_WRITES_NOTHING)
    return SESSION_VIA[way]


def _theirs(who: Principal, portfolio_id: str, member_id: str, what: str) -> None:
    """An `InvalidInputError` unless the item is the member's own, in their household."""
    if (portfolio_id, member_id) != (who.portfolio_id, who.member_id):
        msg = f"A {what} is written only for the member it belongs to."
        raise InvalidInputError(msg)


class RecordWriteService:
    def __init__(  # noqa: PLR0913 - its ports, by constructor
        self,
        *,
        kinds: KindRepository,
        records: RecordRepository,
        members: MemberRepository,
        uow: IdentityUnitOfWork,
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

    async def check_writer(self, who: Writer) -> None:
        """Refuse anyone who may not change the records, before anything of theirs is read (MA-459): a stranger to the
        household is a `ForbiddenError`, a member or a viewer a `NotAWriterError`. The correction in place asks first,
        so its refusals tell a viewer nothing about what is on record; every write checks again as it is made."""
        await self._writer(who)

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
            check_facts(payload, today=self._today())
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
        (two doors never overwrite each other) or the request was already made. An amendment (MA-459) reads the
        record's events too, and is refused unless the entry it names stands."""
        _check_source(who, draft.source)
        author = await self._writer(who)
        pid = who.portfolio_id
        record, spec, state = await self._at(pid, record_id, expected_version, idempotency_key)
        history: tuple[Event, ...] = ()
        stood: Entry | None = None
        try:
            check_date(draft.effective_date, today=self._today(), opened_on=floor_of(spec, draft.type, state))
            payload = check_event(spec, state, draft.type, draft.payload, record.ccy, day=draft.effective_date)
            if draft.type is EventType.CORRECTION:
                check_facts(state.attrs | {str(payload["field"]): payload[FIGURE]}, today=self._today())
            if draft.type is EventType.AMENDMENT:
                history = await self._history(pid, record_id, expected_version)
                target = int(cast("Decimal", payload[TARGET]))  # a whole number, checked above
                stood = check_amendment(entries(history), target, draft.effective_date)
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
        after = apply(spec, state, event, history)
        moved = record.model_copy(update={"version": event.seq, "attrs": after.attrs, "status": after.status})
        audit = AuditEvent(
            actor=author.actor,
            via=event.source,
            action=AuditAction.UPDATE,
            entity=AuditEntity.RECORD,
            entity_id=record_id,
            before=_before(state, event) if stood is None else _stood(stood, record.ccy),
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

    async def upgrade_kind(
        self,
        who: SystemActor,
        record_id: str,
        to_version: int,
        expected_version: int,
        idempotency_key: str,
    ) -> RecordWritten:
        """Move a record to a newer version of its kind (MA-452), so it can hold the fields that version adds: the
        system's alone, as `migration` (a `Principal` is a `SystemOnlyError`). Written as a `kind_upgrade` event in
        the record's ledger, which the fold keeps and which moves nothing, so the record's version and its view's seq
        move together as any event's do, with the optimistic lock and the idempotency `append_event` has. The record
        keeps its id, its events, its figure, owners, status and kept files; only its `kind_version` changes, and one
        audit row (`update`) names the version before and after.

        Refused (`DoesNotFitKindError`) unless the version exists, is of the same kind, side and valuation method,
        keeps every field of the record's version with the same type, takes every event it took, and the record's
        attributes fit it; a version not newer than the record's is a `ConflictError`."""
        system = _system_only(who, "Only the system moves a record to a newer version of its kind.")
        pid = system.portfolio_id
        record, spec, state = await self._at(pid, record_id, expected_version, idempotency_key)
        if to_version <= record.kind_version:
            msg = f"The record is already at version {record.kind_version} of {record.kind}."
            raise ConflictError(msg)
        newer = await self._kind(pid, record.kind, to_version)
        try:
            check_upgrade(spec, newer)
            newer.coerce_attrs(state.attrs, record.ccy)
        except KindViolation as e:
            raise DoesNotFitKindError(str(e)) from e

        now = self._clock.now()
        event = Event(
            record_id=record_id,
            seq=expected_version + 1,
            type=EventType.KIND_UPGRADE,
            effective_date=self._today(),
            payload={"from_version": Decimal(record.kind_version), "to_version": Decimal(to_version)},
            source=system.via,
            actor=system.actor_id,
            recorded_at=now,
        )
        after = apply(newer, state, event)
        moved = record.model_copy(update={"version": event.seq, "kind_version": to_version})
        audit = AuditEvent(
            actor=system.actor_id,
            via=system.via,
            action=AuditAction.UPDATE,
            entity=AuditEntity.RECORD,
            entity_id=record_id,
            before={"kind": record.kind, "kind_version": Decimal(record.kind_version)},
            after={**_appended(event), "kind": record.kind, "kind_version": Decimal(to_version)},
        )
        change = Change(
            idempotency_key=idempotency_key,
            request_hash=request_hash("upgrade_kind", record_id, str(expected_version), str(to_version)),
            at=now,
            result={"record_id": record_id, "version": Decimal(event.seq)},
        )
        await self._uow.append_event(pid, record=moved, event=event, state=after, audit=audit, change=change)
        return RecordWritten(record=moved, event=event, state=after)

    async def _at(
        self, portfolio_id: str, record_id: str, expected_version: int, idempotency_key: str
    ) -> tuple[Record, KindSpec, RecordState]:
        """The record at `expected_version`, its kind at its own version and its view, before an event is appended: a
        `NotFoundError` with no record, a `DuplicateIdempotencyKeyError` for a request already made, an
        `OptimisticLockError` when the record or its view has moved past `expected_version`."""
        record = await self._records.get(portfolio_id, record_id)
        if record is None:
            msg = "There is no such record."
            raise NotFoundError(msg)
        if record.version != expected_version:
            if await self._records_made(portfolio_id, idempotency_key):
                msg = "This request was already made."
                raise DuplicateIdempotencyKeyError(msg)
            msg = "The record changed since it was read; read it again."
            raise OptimisticLockError(msg)
        spec = await self._kinds.get(portfolio_id, record.kind, record.kind_version)
        state = await self._records.state(portfolio_id, record_id)
        if spec is None or state is None:
            msg = f"record {record_id} has lost its kind or its view"
            raise RuntimeError(msg)
        if state.seq > expected_version:  # the view moved between the two reads: another write won the race
            msg = "The record changed since it was read; read it again."
            raise OptimisticLockError(msg)
        if state.seq < expected_version:  # one transaction writes both, so a view behind its record is corruption
            msg = f"record {record_id} is at version {expected_version} but its view has read only {state.seq} events"
            raise RuntimeError(msg)
        return record, spec, state

    async def _history(self, portfolio_id: str, record_id: str, expected_version: int) -> tuple[Event, ...]:
        """Every event of the record at `expected_version`, in `seq` order: an `OptimisticLockError` when the ledger
        read is not that version's, so an amendment is never worked out from part of it."""
        events = tuple(sorted(await self._records.events(portfolio_id, record_id), key=lambda e: e.seq))
        if [e.seq for e in events] != list(range(1, expected_version + 1)):
            msg = "The record changed since it was read; read it again."
            raise OptimisticLockError(msg)
        return events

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

    # ---------- sign-in (MA-75, MA-185, MA-172, MA-416; auth-design §3, §5.6, §5.7) ----------

    async def make_claim(self, who: SystemActor, claim: Claim, idempotency_key: str) -> Claim:
        """Make a claim link for one member (§3.2 step 2, MA-416): the system's alone (the seed), so anyone else is a
        `SystemOnlyError`. The claim is made unused, by the system, in the system's household, for at most 30 minutes,
        for a member the household holds (else `NotFoundError`) who has no linked account yet (else
        `MemberAlreadyLinkedError`). Its audit row is the member's `create`, holding the claim's first 8 hex and when
        it expires, never the address it was made for; the request's hash leaves the address out too."""
        system = _system_only(who, "Only the seed makes a claim link (MA-416).")
        pid = system.portfolio_id
        if claim.portfolio_id != pid or claim.created_by != system.actor_id:
            msg = "A claim is made by the system, in its own household."
            raise InvalidInputError(msg)
        if claim.used:
            msg = "A claim is made unused."
            raise InvalidInputError(msg)
        if claim.expires_at - claim.created_at > CLAIM_FOR:
            msg = "A claim link lasts 30 minutes at most."
            raise InvalidInputError(msg)
        member = await self._members.get(pid, claim.member_id)
        if member is None:
            msg = "There is no such member."
            raise NotFoundError(msg)
        if member.linked:
            msg = "That member is already linked to an account."
            raise MemberAlreadyLinkedError(msg)
        audit = AuditEvent(
            actor=system.actor_id,
            via=system.via,
            action=AuditAction.CREATE,
            entity=AuditEntity.MEMBER,
            entity_id=claim.member_id,
            after={"claim": shown(claim.token_hash), "expires_at": claim.expires_at.isoformat()},
        )
        change = Change(
            idempotency_key=idempotency_key,
            request_hash=request_hash("make_claim", claim.token_hash, claim.member_id, claim.expires_at.isoformat()),
            at=self._clock.now(),
            result={"member_id": claim.member_id},
        )
        await self._uow.make_claim(pid, claim=claim, audit=audit, change=change)
        return claim

    async def _signing(self, who: Principal) -> Member:
        """The member a sign-in write is for, read from their household: any member, whatever their role. One the
        household does not hold is a `NotAMemberError`; the system is never one (`make_claim` is its only write
        here)."""
        if not isinstance(who, Principal):  # pyright: ignore[reportUnnecessaryIsInstance]
            msg = "a sign-in write is made for a member"
            raise TypeError(msg)
        member = await self._members.get(who.portfolio_id, who.member_id)
        if member is None:
            msg = "You are not a member of this household."
            raise NotAMemberError(msg)
        return member

    def _change(self, what: str, *parts: str, member_id: str) -> Change:
        """A sign-in write's change. The server makes these writes and no client replays them, so each is keyed by a
        fresh id (`what:<id>`) and the table's own conditions refuse a race with the refusal they name: a claim used
        meanwhile is `claim_used`, a passkey registered twice `passkey_known`, never a duplicate request."""
        return Change(
            idempotency_key=f"{what}:{self._ids.new_id()}",
            request_hash=request_hash(what, *parts),
            at=self._clock.now(),
            result={"member_id": member_id},
        )

    async def link_identity(self, who: Principal, claim: Claim, link: IdentityLink) -> None:
        """Redeem `claim` and link its member to `link`'s account (§3.2 step 8): the claim as it is to be stored (used
        by the link's Cognito username, its email gone), the link under its provider's issuer (the unit of work writes
        its twin under `cognito`), and the member's sub, username and `linked_at`, in one transaction with the
        member's `link` row (`via: claim`). The unit of work refuses a used or expired claim (`ClaimUsedError`), an
        account already linked here (`AlreadyLinkedError`) and a member already linked (`MemberAlreadyLinkedError`)."""
        await self._signing(who)
        _theirs(who, claim.portfolio_id, claim.member_id, "claim")
        _theirs(who, link.portfolio_id, link.member_id, "link")
        if link.issuer is Issuer.COGNITO or not claim.used or claim.used_by != link.cognito_username:
            msg = "A claim is redeemed with its provider's link, used by that link's Cognito user."
            raise InvalidInputError(msg)
        audit = AuditEvent(
            actor=who.member_id,
            via=AuthVia.CLAIM,
            action=AuditAction.LINK,
            entity=AuditEntity.MEMBER,
            entity_id=who.member_id,
            after={"provider": link.provider.value, "claim": shown(claim.token_hash)},
        )
        change = self._change(
            "link",
            claim.token_hash,
            link.cognito_username,
            member_id=who.member_id,
        )
        await self._uow.link_identity(who.portfolio_id, claim=claim, link=link, audit=audit, change=change)

    async def record_sign_in(self, who: Principal, session: Session, passkey: Passkey | None = None) -> None:
        """A new session for the member (§3.1 step 10), with their `sign_in` row, `via` the way it was made. A passkey
        sign-in (§3.4 step 5) also stores `passkey` as it is to be: its new count and when it was last used. A Google
        session takes no passkey and a passkey session needs one; a stub session is refused (it writes no row)."""
        await self._signing(who)
        _theirs(who, session.portfolio_id, session.member_id, "session")
        via = _via(session.way)
        if (passkey is not None) != (session.way is SessionWay.PASSKEY):
            msg = "A passkey sign-in, and only one, names the passkey it was made with."
            raise InvalidInputError(msg)
        after: dict[str, AttrValue] = {"provider": session.way.value, "session": shown(session.session_hash)}
        if passkey is not None:
            _theirs(who, passkey.portfolio_id, passkey.member_id, "passkey")
            after["credential"] = shown(passkey.credential_hash)
        audit = AuditEvent(
            actor=who.member_id,
            via=via,
            action=AuditAction.SIGN_IN,
            entity=AuditEntity.MEMBER,
            entity_id=who.member_id,
            after=after,
        )
        change = self._change(
            "sign_in",
            session.session_hash,
            session.way.value,
            member_id=who.member_id,
        )
        await self._uow.record_sign_in(who.portfolio_id, session=session, passkey=passkey, audit=audit, change=change)

    async def record_sign_out(self, who: Principal, session: Session) -> None:
        """End this browser's session (§3.6): delete it, with the member's `sign_out` row."""
        await self._signing(who)
        _theirs(who, session.portfolio_id, session.member_id, "session")
        audit = AuditEvent(
            actor=who.member_id,
            via=_via(session.way),
            action=AuditAction.SIGN_OUT,
            entity=AuditEntity.MEMBER,
            entity_id=who.member_id,
            before={"provider": session.way.value, "session": shown(session.session_hash)},
        )
        change = self._change("sign_out", session.session_hash, member_id=who.member_id)
        await self._uow.record_sign_out(who.portfolio_id, session_hash=session.session_hash, audit=audit, change=change)

    async def end_sessions(self, who: Principal, epoch: datetime, session: Session) -> None:
        """End every session of the member (§3.7): their `session_epoch` moves to `epoch`, a whole second with its
        time zone, so every session made before it has ended; this browser's `session` is deleted; and their
        `end_sessions` row says the new epoch."""
        await self._signing(who)
        _theirs(who, session.portfolio_id, session.member_id, "session")
        if epoch.tzinfo is None or epoch.utcoffset() is None or epoch.microsecond:
            msg = "A session epoch is a whole second, with its time zone."
            raise InvalidInputError(msg)
        audit = AuditEvent(
            actor=who.member_id,
            via=_via(session.way),
            action=AuditAction.END_SESSIONS,
            entity=AuditEntity.MEMBER,
            entity_id=who.member_id,
            after={
                "session_epoch": epoch.isoformat(),
                "provider": session.way.value,
                "session": shown(session.session_hash),
            },
        )
        change = self._change(
            "end_sessions",
            session.session_hash,
            epoch.isoformat(),
            member_id=who.member_id,
        )
        await self._uow.end_sessions(
            who.portfolio_id,
            member_id=who.member_id,
            epoch=epoch,
            session_hash=session.session_hash,
            audit=audit,
            change=change,
        )

    async def add_passkey(
        self, who: Principal, passkey: Passkey, session: Session, webauthn_handle: str | None = None
    ) -> None:
        """Store a new passkey for the member (§3.3 step 5), with their `passkey_add` row, `via` how they came to the
        session they added it from. With `webauthn_handle` (their first passkey), the member's handle is set too; a
        member who has one is given none (`InvalidInputError`), and the unit of work refuses a race
        (`OptimisticLockError`) and a passkey already known (`PasskeyKnownError`)."""
        member = await self._signing(who)
        _theirs(who, passkey.portfolio_id, passkey.member_id, "passkey")
        _theirs(who, session.portfolio_id, session.member_id, "session")
        if webauthn_handle is not None and member.webauthn_handle is not None:
            msg = "The member's passkey handle is made once, with their first passkey."
            raise InvalidInputError(msg)
        audit = AuditEvent(
            actor=who.member_id,
            via=_via(session.way),
            action=AuditAction.PASSKEY_ADD,
            entity=AuditEntity.MEMBER,
            entity_id=who.member_id,
            after={"provider": "passkey", "credential": shown(passkey.credential_hash)},
        )
        change = self._change("passkey_add", passkey.credential_hash, member_id=who.member_id)
        await self._uow.add_passkey(
            who.portfolio_id, passkey=passkey, webauthn_handle=webauthn_handle, audit=audit, change=change
        )

    # ---------- the kept files (MA-148, docs/backend/files-design.md §3) ----------

    async def _keeper(self, who: Writer, sent_by: str) -> _Author:
        """Who keeps a file: the system, for a member of its household; or a member, who is not a viewer, for a file
        they sent themselves."""
        match who:
            case SystemActor():
                if await self._members.get(who.portfolio_id, sent_by) is None:
                    msg = "The file's sender is not a member of this household."
                    raise InvalidInputError(msg)
                return _Author(actor=who.actor_id, system=True)
            case Principal():
                member = await self._members.get(who.portfolio_id, who.member_id)
                if member is None:
                    msg = "You are not a member of this household."
                    raise ForbiddenError(msg)
                if member.role is Role.VIEWER:
                    msg = "A viewer sends no file."
                    raise FilesNotForViewersError(msg)
                if sent_by != member.member_id:
                    msg = "A member keeps only the files they sent."
                    raise InvalidInputError(msg)
                return _Author(actor=member.member_id, system=False)
            case _:  # a caller outside pyright's reach passed neither: refused, never treated as either
                msg = "a file is kept by a member or by the system"
                raise TypeError(msg)

    async def _kept_with(self, who: Writer, document: Document, record_id: str) -> _Author:
        """The checks every keeping and linking makes: the source rule, who keeps it, where its bytes are, and that
        the record is the household's."""
        _check_source(who, document.via)
        author = await self._keeper(who, document.sent_by)
        pid = who.portfolio_id
        if not document.s3_key.startswith(f"{pid}/{document.sent_by}/"):
            msg = "A file's bytes are kept under its household and its sender."
            raise InvalidInputError(msg)
        if await self._records.get(pid, record_id) is None:
            msg = "There is no such record."
            raise NotFoundError(msg)
        return author

    async def keep_document(
        self, who: Writer, document: Document, record_id: str, idempotency_key: str
    ) -> DocumentLink:
        """Keep a file whose bytes are already put: its `DOC#` item, its `DOCOF#` link to `record_id` and one audit
        row (`create`), in one transaction. A file already kept is a `ConflictError` from the unit of work."""
        author = await self._kept_with(who, document, record_id)
        link = DocumentLink.of(document, record_id)
        audit = AuditEvent(
            actor=author.actor,
            via=document.via,
            action=AuditAction.CREATE,
            entity=AuditEntity.DOCUMENT,
            entity_id=document.document_id,
            after=_kept(document, record_id),
            document_id=document.document_id,
        )
        change = Change(
            idempotency_key=idempotency_key,
            request_hash=request_hash("keep_document", document.model_dump_json(), record_id),
            at=self._clock.now(),
            result={"document_id": document.document_id, "record_id": record_id},
        )
        await self._uow.keep_document(who.portfolio_id, document=document, link=link, audit=audit, change=change)
        return link

    async def link_document(
        self, who: Writer, document: Document, record_id: str, idempotency_key: str
    ) -> DocumentLink:
        """Keep an already kept file with another record: its `DOCOF#` link and one audit row (`link`). A link that
        exists is a `ConflictError` from the unit of work."""
        author = await self._kept_with(who, document, record_id)
        link = DocumentLink.of(document, record_id)
        audit = AuditEvent(
            actor=author.actor,
            via=document.via,
            action=AuditAction.LINK,
            entity=AuditEntity.DOCUMENT,
            entity_id=document.document_id,
            after={"record_id": record_id, "name": document.original_name},
            document_id=document.document_id,
        )
        change = Change(
            idempotency_key=idempotency_key,
            request_hash=request_hash("link_document", document.document_id, record_id),
            at=self._clock.now(),
            result={"document_id": document.document_id, "record_id": record_id},
        )
        await self._uow.link_document(who.portfolio_id, link=link, audit=audit, change=change)
        return link

    async def link_source(self, who: Writer, document: Document, source: SourceLink) -> None:
        """Which of a record's figures a kept file gave (MA-463): one audit row (`link`), naming them. The same link
        again is a `ConflictError` from the unit of work; `services/documents.py` checks what it names first."""
        author = await self._kept_with(who, document, source.record_id)
        gave = ",".join(g.what for g in source.gave)
        audit = AuditEvent(
            actor=author.actor,
            via=document.via,
            action=AuditAction.LINK,
            entity=AuditEntity.DOCUMENT,
            entity_id=document.document_id,
            after={"record_id": source.record_id, "gave": gave},
            document_id=document.document_id,
        )
        change = Change(
            idempotency_key=f"gave:{source.source_id}",
            request_hash=request_hash("link_source", source.record_id, document.document_id, source.source_id),
            at=source.linked_at,
            result={"source_id": source.source_id},
        )
        await self._uow.link_source(who.portfolio_id, source=source, audit=audit, change=change)

    async def record_opening(self, who: Principal, document: Document, *, via: OpenVia, expires_at: datetime) -> None:
        """A member opening a file: its audit row (`open`), holding when the link expires, written before any link is
        made. Only a member `can_open` lets open it (a viewer is a `FilesNotForViewersError`, anyone else a
        `FileNotFoundForReaderError`); the system never opens one."""
        if not isinstance(who, Principal):  # pyright: ignore[reportUnnecessaryIsInstance]
            msg = "a file is opened by a member"
            raise TypeError(msg)
        member = await self._members.get(who.portfolio_id, who.member_id)
        if member is None:
            msg = "You are not a member of this household."
            raise NotAMemberError(msg)
        if member.role is Role.VIEWER:
            msg = "A viewer opens no file."
            raise FilesNotForViewersError(msg)
        if not can_open(member, document.sent_by):
            msg = "There is no such file."
            raise FileNotFoundForReaderError(msg)
        if expires_at.tzinfo is None or expires_at.utcoffset() is None:
            msg = "A link's end carries its time zone."
            raise InvalidInputError(msg)
        audit = AuditEvent(
            actor=member.member_id,
            via=via,
            action=AuditAction.OPEN,
            entity=AuditEntity.DOCUMENT,
            entity_id=document.document_id,
            after={"expires_at": expires_at.isoformat()},
            document_id=document.document_id,
        )
        change = self._change("open", document.document_id, expires_at.isoformat(), member_id=member.member_id)
        await self._uow.record_opening(who.portfolio_id, audit=audit, change=change)


def _kept(document: Document, record_id: str) -> dict[str, AttrValue]:
    """A kept file's audit row: the document's fields and the record it is kept with; never its bytes or a link."""
    after: dict[str, AttrValue] = {
        "record_id": record_id,
        "name": document.original_name,
        "mime": document.mime.value,
        "size": Decimal(document.size),
        "sha256": document.sha256,
        "s3_key": document.s3_key,
        "sent_by": document.sent_by,
        "sent_at": document.sent_at.isoformat(),
        "kind": document.kind.value,
    }
    if document.caption is not None:
        after["caption"] = document.caption
    return after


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
    event's own words (`value`, `field`, `amount`, `units`, `note`, `status`, `rate`, `target`), so none clashes with
    these."""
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


def _stood(entry: Entry, ccy: Currency) -> dict[str, AttrValue]:
    """The payment or balance an amendment corrects, as it stood (MA-459), under the names `_appended` gives the event:
    its target, its day and its amount."""
    return {
        TARGET: Decimal(entry.seq),
        "effective_date": entry.day.isoformat(),
        AMOUNT: Money(amount=entry.amount, currency=ccy),
    }
