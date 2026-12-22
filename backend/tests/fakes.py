"""In-memory stand-ins for the repository ports, so a service is tested with no AWS; and, for sign-in (MA-185), the
proofs a browser brings, made in the test: Google's ID tokens signed by an RSA key made here (`FakeGoogle`), and a
passkey authenticator in software (`SoftAuthenticator`). Nothing here reaches AWS, Google or the network."""

import asyncio
import hashlib
import json
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from typing import Any, TypedDict, cast

import jwt
from botocore.exceptions import ClientError
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec, rsa
from pydantic import SecretStr
from webauthn.helpers import encode_cbor

from mypaisa_agent.core.errors import (
    AlreadyLinkedError,
    ClaimUsedError,
    ConflictError,
    DuplicateIdempotencyKeyError,
    MemberAlreadyLinkedError,
    OptimisticLockError,
    PasskeyKnownError,
    ProofRefusedError,
)
from mypaisa_agent.domain.audit import AuditEvent
from mypaisa_agent.domain.documents import Document, DocumentLink, Mime
from mypaisa_agent.domain.household import HouseholdSettings
from mypaisa_agent.domain.identity import (
    Anchor,
    BrokerAnswer,
    BrokerChallenge,
    Claim,
    CognitoTokens,
    IdentityLink,
    Issuer,
    Passkey,
    Provider,
    Purpose,
    Session,
)
from mypaisa_agent.domain.kinds import TRANSACTIONS, AttrValue, EventType, KindSpec
from mypaisa_agent.domain.members import Member
from mypaisa_agent.domain.rates import DayRates
from mypaisa_agent.domain.records import Event, Record, RecordState
from mypaisa_agent.domain.sources import SourceLink
from mypaisa_agent.identity import broker
from mypaisa_agent.identity.secrets import b64url_bytes, b64url_text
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
    documents: dict[str, Document] = field(default_factory=dict[str, Document])  # each DOC# item (MA-148)
    sources: dict[str, SourceLink] = field(default_factory=dict[str, SourceLink])  # each GAVE# item (MA-463)
    # each DOCOF# item, by record and document (MA-148)
    links: dict[tuple[str, str], DocumentLink] = field(default_factory=dict[tuple[str, str], DocumentLink])


@dataclass(frozen=True, slots=True)
class FakePreAuth:
    """A `PREAUTH#<hash>` / purpose item: the hash it holds, and until when (auth-design §5.2)."""

    value_hash: str
    until: datetime


@dataclass
class FakeStore:
    """Every household's items, kept apart by household as the table keeps them apart by partition; and sign-in's
    items, which live outside any household's partition (auth-design §5.2), each by its own key."""

    households: dict[str, FakeHousehold] = field(default_factory=dict[str, FakeHousehold])
    links: dict[tuple[str, str], IdentityLink] = field(default_factory=dict[tuple[str, str], IdentityLink])
    preauth: dict[tuple[str, Purpose], FakePreAuth] = field(default_factory=dict[tuple[str, Purpose], FakePreAuth])
    sessions: dict[str, Session] = field(default_factory=dict[str, Session])
    passkeys: dict[str, Passkey] = field(default_factory=dict[str, Passkey])
    claims: dict[str, Claim] = field(default_factory=dict[str, Claim])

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

    # ---------- sign-in's writes (repositories/identity.py's IdentityUnitOfWork, MA-185) ----------

    def _done(self, household: FakeHousehold, audit: AuditEvent, change: Change) -> None:
        household.requests[change.idempotency_key] = change
        household.audit.append(audit)

    async def make_claim(self, portfolio_id: str, *, claim: Claim, audit: AuditEvent, change: Change) -> None:
        household = self.store.of(portfolio_id)
        self._check(household, change)
        if claim.token_hash in self.store.claims:
            msg = "The item already exists."
            raise ConflictError(msg)
        self.store.claims[claim.token_hash] = claim
        self._done(household, audit, change)

    async def link_identity(
        self, portfolio_id: str, *, claim: Claim, link: IdentityLink, audit: AuditEvent, change: Change
    ) -> None:
        """Refuses as the table's conditions do, in the order the transaction lists its items: the claim, the two
        links, the member."""
        household = self.store.of(portfolio_id)
        self._check(household, change)
        stored = self.store.claims.get(claim.token_hash)
        if stored is None or stored.used or stored.expires_at <= change.at:
            msg = "That claim link was used already."
            raise ClaimUsedError(msg)
        twin = link.twin
        if any((k.issuer, k.subject) in self.store.links for k in (link, twin)):
            msg = "That account already holds another member here."
            raise AlreadyLinkedError(msg)
        sub = "google_sub" if link.provider is Provider.GOOGLE else "apple_sub"
        member = household.members.get(link.member_id)
        if member is None or getattr(member, sub) is not None:
            msg = "That member is already linked."
            raise MemberAlreadyLinkedError(msg)
        self.store.claims[claim.token_hash] = claim
        for k in (link, twin):
            self.store.links[k.issuer, k.subject] = k
        update = {sub: link.subject, "cognito_username": link.cognito_username, "linked_at": link.linked_at}
        household.members[member.member_id] = Member.model_validate({**member.model_dump(), **update})
        self._done(household, audit, change)

    async def record_sign_in(
        self, portfolio_id: str, *, session: Session, passkey: Passkey | None, audit: AuditEvent, change: Change
    ) -> None:
        household = self.store.of(portfolio_id)
        self._check(household, change)
        if session.session_hash in self.store.sessions:
            msg = "The item already exists."
            raise ConflictError(msg)
        if passkey is not None and passkey.credential_hash not in self.store.passkeys:
            msg = "The passkey changed since it was read."
            raise OptimisticLockError(msg)
        self.store.sessions[session.session_hash] = session
        if passkey is not None:
            self.store.passkeys[passkey.credential_hash] = passkey
        self._done(household, audit, change)

    async def record_sign_out(self, portfolio_id: str, *, session_hash: str, audit: AuditEvent, change: Change) -> None:
        household = self.store.of(portfolio_id)
        self._check(household, change)
        self.store.sessions.pop(session_hash, None)
        self._done(household, audit, change)

    async def end_sessions(  # noqa: PLR0913 - the port's own parameters
        self,
        portfolio_id: str,
        *,
        member_id: str,
        epoch: datetime,
        session_hash: str | None,
        audit: AuditEvent,
        change: Change,
    ) -> None:
        household = self.store.of(portfolio_id)
        self._check(household, change)
        member = household.members.get(member_id)
        if member is None:
            msg = "The member changed since it was read."
            raise OptimisticLockError(msg)
        household.members[member_id] = Member.model_validate({**member.model_dump(), "session_epoch": epoch})
        if session_hash is not None:
            self.store.sessions.pop(session_hash, None)
        self._done(household, audit, change)

    async def add_passkey(
        self,
        portfolio_id: str,
        *,
        passkey: Passkey,
        webauthn_handle: str | None,
        audit: AuditEvent,
        change: Change,
    ) -> None:
        household = self.store.of(portfolio_id)
        self._check(household, change)
        if passkey.credential_hash in self.store.passkeys:
            msg = "That passkey is already registered."
            raise PasskeyKnownError(msg)
        member = household.members.get(passkey.member_id)
        if webauthn_handle is not None and (member is None or member.webauthn_handle is not None):
            msg = "The member changed since it was read."
            raise OptimisticLockError(msg)
        self.store.passkeys[passkey.credential_hash] = passkey
        if webauthn_handle is not None and member is not None:
            update = {"webauthn_handle": webauthn_handle}
            household.members[member.member_id] = Member.model_validate({**member.model_dump(), **update})
        self._done(household, audit, change)

    # ---------- the kept files (MA-148, repositories/records.py's UnitOfWork) ----------

    async def keep_document(
        self, portfolio_id: str, *, document: Document, link: DocumentLink, audit: AuditEvent, change: Change
    ) -> None:
        household = self.store.of(portfolio_id)
        self._check(household, change)
        if document.document_id in household.documents or (link.record_id, link.document_id) in household.links:
            msg = "The item already exists."
            raise ConflictError(msg)
        household.documents[document.document_id] = document
        household.links[link.record_id, link.document_id] = link
        self._done(household, audit, change)

    async def link_document(self, portfolio_id: str, *, link: DocumentLink, audit: AuditEvent, change: Change) -> None:
        household = self.store.of(portfolio_id)
        self._check(household, change)
        if (link.record_id, link.document_id) in household.links:
            msg = "The item already exists."
            raise ConflictError(msg)
        household.links[link.record_id, link.document_id] = link
        self._done(household, audit, change)

    async def link_source(self, portfolio_id: str, *, source: SourceLink, audit: AuditEvent, change: Change) -> None:
        household = self.store.of(portfolio_id)
        self._check(household, change)
        if source.source_id in household.sources:
            msg = "The item already exists."
            raise ConflictError(msg)
        household.sources[source.source_id] = source
        self._done(household, audit, change)

    async def record_opening(self, portfolio_id: str, *, audit: AuditEvent, change: Change) -> None:
        household = self.store.of(portfolio_id)
        self._check(household, change)
        self._done(household, audit, change)


@dataclass
class FakeDocuments:
    """The kept files, as `registry/documents.py`'s `DynamoDocuments` reads its `DOC#` and `DOCOF#` items (MA-148)."""

    store: FakeStore

    async def get(self, portfolio_id: str, document_id: str) -> Document | None:
        return self.store.of(portfolio_id).documents.get(document_id)

    async def of_record(self, portfolio_id: str, record_id: str) -> list[DocumentLink]:
        """The record's files in the table's key order (`DOCOF#<record>#<sent at>#<document>`), oldest sent first."""
        links = [link for (rid, _), link in self.store.of(portfolio_id).links.items() if rid == record_id]
        return sorted(links, key=lambda link: keys.doc_of_sk(link.record_id, link.sent_at, link.document_id))

    async def sources_of(self, portfolio_id: str, record_id: str) -> list[SourceLink]:
        """What the record's files gave it (MA-463), oldest link first."""
        found = [s for s in self.store.of(portfolio_id).sources.values() if s.record_id == record_id]
        return sorted(found, key=lambda s: (s.linked_at, s.source_id))


@dataclass
class FakeFiles:
    """The file store in memory (MA-148): a key is written once; the same bytes again is no fault, others a
    `ConflictError`, as `gateways/s3.py` answers. `log` records each call in order, `fails` stands in for a store out of
    reach, and `before_link` runs as a link is signed (a test's check that the audit row came first). A link says how
    it opens, `as=inline` or `as=attachment`, as the gateway's disposition would (`attachment` for a download)."""

    objects: dict[str, tuple[bytes, Mime]] = field(default_factory=dict[str, tuple[bytes, Mime]])
    log: list[tuple[str, str]] = field(default_factory=list[tuple[str, str]])
    fails: Exception | None = None
    before_link: Callable[[], None] | None = None

    async def put(self, key: str, content: bytes, *, sha256: str, mime: Mime) -> None:
        self.log.append(("put", key))
        if self.fails is not None:
            raise self.fails
        if hashlib.sha256(content).hexdigest() != sha256:
            msg = "the bytes do not match their SHA-256"
            raise ValueError(msg)
        kept = self.objects.get(key)
        if kept is not None:
            if kept[0] != content:
                msg = "Another file is already kept under that key."
                raise ConflictError(msg)
            return
        self.objects[key] = (content, mime)

    async def link(self, key: str, *, name: str, mime: Mime, expires_in: timedelta, attachment: bool = False) -> str:
        self.log.append(("link", key))
        if self.before_link is not None:
            self.before_link()
        how = "attachment" if attachment else "inline"
        seconds = int(expires_in.total_seconds())
        return f"https://files.example/{key}?type={mime.value}&for={seconds}&name={name}&as={how}"


# ---------- the sign-in ports (MA-185, repositories/identity.py): the table's items over the same store ----------


@dataclass
class FakeIdentityIndex:
    store: FakeStore

    async def by_subject(self, issuer: str, subject: str) -> IdentityLink | None:
        return self.store.links.get((issuer, subject))

    async def by_cognito(self, username: str) -> IdentityLink | None:
        return self.store.links.get((Issuer.COGNITO, username))


@dataclass
class FakePreAuthStore:
    """Issues each value once and consumes it once, as the table's conditional delete does: only the value it holds,
    only before its `until`."""

    store: FakeStore

    async def issue(self, pre_id_hash: str, purpose: Purpose, value_hash: str, until: datetime) -> None:
        if (pre_id_hash, purpose) in self.store.preauth:
            msg = "The item already exists."
            raise ConflictError(msg)
        self.store.preauth[pre_id_hash, purpose] = FakePreAuth(value_hash, until)

    async def consume(self, pre_id_hash: str, purpose: Purpose, value_hash: str, now: datetime) -> bool:
        held = self.store.preauth.get((pre_id_hash, purpose))
        if held is None or held.value_hash != value_hash or now >= held.until:
            return False
        del self.store.preauth[pre_id_hash, purpose]
        return True


@dataclass
class FakeSessionStore:
    store: FakeStore
    touched: list[str] = field(default_factory=list[str])

    async def get(self, session_hash: str) -> Session | None:
        return self.store.sessions.get(session_hash)

    async def touch(self, session_hash: str, seen: datetime, idle_until: datetime) -> None:
        """Only a session that still exists: one signed out meanwhile stays gone."""
        session = self.store.sessions.get(session_hash)
        if session is None:
            return
        self.touched.append(session_hash)
        update = {"last_seen_at": seen, "idle_until": idle_until}
        self.store.sessions[session_hash] = Session.model_validate({**session.model_dump(), **update})


@dataclass
class FakePasskeyStore:
    store: FakeStore

    async def get(self, credential_hash: str) -> Passkey | None:
        return self.store.passkeys.get(credential_hash)

    async def of_member(self, portfolio_id: str, member_id: str) -> tuple[Passkey, ...]:
        found = [p for p in self.store.passkeys.values() if (p.portfolio_id, p.member_id) == (portfolio_id, member_id)]
        return tuple(sorted(found, key=lambda p: p.credential_hash))


@dataclass
class FakeClaimStore:
    store: FakeStore

    async def get(self, token_hash: str) -> Claim | None:
        return self.store.claims.get(token_hash)


# ---------- the gateways' ports: Cognito's pool, its broker key, Google's keys ----------

FAKE_POOL_ID = "us-east-1_FakePool1"
FAKE_CLIENT_ID = "fakewebclient1"
FAKE_BROKER_KEY = b"k" * 32


@dataclass
class FakePool:
    """One Cognito user pool's users, by username, each with its immutable anchor: shared by the broker and the admin
    fakes, as one pool is behind both."""

    users: dict[str, Anchor] = field(default_factory=dict[str, Anchor])


@dataclass
class FakeBrokerKey:
    key: bytes = FAKE_BROKER_KEY

    def mac(self, message: bytes) -> bytes:
        return broker.digest(self.key, message)


@dataclass
class FakeCognitoBroker:
    """Cognito's custom auth, as the broker's triggers answer it (auth-design §4.3): `start` issues a fresh C for a
    session; `answer` issues tokens only once per session, only for a user in the pool whose anchor is the answer's
    subject, and only for the MAC the pool's key makes over this pool, client, username and C. Anything else is a
    `ProofRefusedError`. `fails` stands in for Cognito out of reach."""

    pool: FakePool
    key: bytes = FAKE_BROKER_KEY
    pool_id: str = FAKE_POOL_ID
    client_id: str = FAKE_CLIENT_ID
    fails: Exception | None = None
    started: list[str] = field(default_factory=list[str])
    answered: list[BrokerAnswer] = field(default_factory=list[BrokerAnswer])
    revoked: list[str] = field(default_factory=list[str])
    _spent: set[str] = field(default_factory=set[str])

    async def start(self, username: str) -> BrokerChallenge:
        if self.fails is not None:
            raise self.fails
        self.started.append(username)
        n = len(self.started)
        return BrokerChallenge(
            pool_id=self.pool_id,
            client_id=self.client_id,
            username=username,
            session=SecretStr(f"cognito-session-{n}"),
            challenge=broker.new_challenge(),
        )

    async def answer(self, challenge: BrokerChallenge, answer: BrokerAnswer) -> CognitoTokens:
        if self.fails is not None:
            raise self.fails
        self.answered.append(answer)
        session = challenge.session.get_secret_value()
        anchor = self.pool.users.get(challenge.username)
        text = broker.message(
            pool_id=self.pool_id,
            client_id=self.client_id,
            username=challenge.username,
            challenge=challenge.challenge,
            provider=answer.provider.value,
            subject=answer.subject,
        )
        right = broker.digest(self.key, text) == answer.mac
        if session in self._spent or anchor is None or anchor.subject != answer.subject or not right:
            self._spent.add(session)
            msg = "Cognito refused the answer."
            raise ProofRefusedError(msg)
        self._spent.add(session)
        n = len(self.answered)
        return CognitoTokens(
            id_token=SecretStr(f"id-{n}"),
            access_token=SecretStr(f"access-{n}"),
            refresh_token=SecretStr(f"refresh-{n}"),
        )

    async def revoke(self, refresh_token: SecretStr) -> None:
        if self.fails is not None:
            raise self.fails
        self.revoked.append(refresh_token.get_secret_value())


@dataclass
class FakeIdentityAdmin:
    """Cognito's admin calls over the same pool: makes a user with its anchor, or checks the anchor of one that exists;
    another anchor is a `ProofRefusedError`."""

    pool: FakePool
    fails: Exception | None = None
    ensured: list[str] = field(default_factory=list[str])

    async def ensure_user(self, username: str, anchor: Anchor) -> None:
        if self.fails is not None:
            raise self.fails
        self.ensured.append(username)
        held = self.pool.users.setdefault(username, anchor)
        if held != anchor:
            msg = "That Cognito user has another anchor."
            raise ProofRefusedError(msg)


@dataclass
class FakeProviderKeys:
    """A provider's signing keys, as PEM, by issuer and `kid`: an unknown one is a `ProofRefusedError`, and `fails`
    stands in for the JWKS out of reach."""

    keys: dict[tuple[str, str], bytes] = field(default_factory=dict[tuple[str, str], bytes])
    fails: Exception | None = None
    asked: list[tuple[str, str]] = field(default_factory=list[tuple[str, str]])

    async def signing_key(self, issuer: str, kid: str) -> bytes:
        if self.fails is not None:
            raise self.fails
        self.asked.append((issuer, kid))
        key = self.keys.get((issuer, kid))
        if key is None:
            msg = "No such signing key."
            raise ProofRefusedError(msg)
        return key


class SignInFakes(TypedDict):
    """Every sign-in port a `Container` takes that is not Cognito's, over one store (MA-185, `api/container.py`):
    `Container(..., **sign_in_fakes(store))`."""

    uow: FakeUnitOfWork
    identities: FakeIdentityIndex
    preauth: FakePreAuthStore
    sessions: FakeSessionStore
    passkeys: FakePasskeyStore
    claims: FakeClaimStore
    google_keys: FakeProviderKeys


def sign_in_fakes(store: FakeStore, google_keys: FakeProviderKeys | None = None) -> SignInFakes:
    return SignInFakes(
        uow=FakeUnitOfWork(store),
        identities=FakeIdentityIndex(store),
        preauth=FakePreAuthStore(store),
        sessions=FakeSessionStore(store),
        passkeys=FakePasskeyStore(store),
        claims=FakeClaimStore(store),
        google_keys=google_keys or FakeProviderKeys(),
    )


# ---------- the proofs a browser brings (MA-185): made here, never Google's or a device's ----------

FAKE_GOOGLE_CLIENT_ID = "1234567890-fakewebclient.apps.googleusercontent.com"
FAKE_GOOGLE_KID = "fake-kid-1"
_RSA_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)  # once per run: making one is slow


@dataclass
class FakeGoogle:
    """Google's signing side, in the test: an RSA key made here, published to a `FakeProviderKeys` under `kid`, and
    ID tokens signed with it, each claim of which a test may set or leave out (`None` leaves it out)."""

    kid: str = FAKE_GOOGLE_KID
    audience: str = FAKE_GOOGLE_CLIENT_ID
    key: rsa.RSAPrivateKey = field(default_factory=lambda: _RSA_KEY)

    @property
    def public_pem(self) -> bytes:
        return self.key.public_key().public_bytes(
            serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo
        )

    def publish(self, keys: FakeProviderKeys) -> FakeProviderKeys:
        keys.keys[Issuer.GOOGLE, self.kid] = self.public_pem
        return keys

    def token(  # noqa: PLR0913 - each claim a test may change
        self,
        *,
        sub: str,
        nonce: str | None,
        now: datetime,
        email: str | None = None,
        email_verified: bool = True,
        audience: str | None = None,
        issuer: str = "https://accounts.google.com",
        kid: str | None = None,
    ) -> str:
        claims: dict[str, object] = {
            "iss": issuer,
            "aud": audience or self.audience,
            "sub": sub,
            "iat": int(now.timestamp()),
            "exp": int(now.timestamp()) + 3600,
            "email_verified": email_verified,
        }
        if email is not None:
            claims["email"] = email
        if nonce is not None:
            claims["nonce"] = nonce
        return jwt.encode(claims, self.key, algorithm="RS256", headers={"kid": kid or self.kid})


_EC_KEY = ec.generate_private_key(ec.SECP256R1())
_UP, _UV, _AT = 0x01, 0x04, 0x40
_FAKE_AAGUID = bytes.fromhex("0123456789abcdef0123456789abcdef")


def _client_data(kind: str, challenge: str, origin: str) -> str:
    text = json.dumps({"type": kind, "challenge": challenge, "origin": origin, "crossOrigin": False})
    return b64url_text(text.encode())


@dataclass
class SoftAuthenticator:
    """A passkey authenticator in software, driven by the options the api gives, as `@simplewebauthn/browser` drives a
    device: `register` makes the `RegistrationResponseJSON` for creation options (and keeps the member's handle it was
    given), `assertion` the `AuthenticationResponseJSON` for request options, signed with its ES256 key. `count` is
    the sign count it reports (0, as synced passkeys do, unless a test sets it); `origin` is the page it runs on."""

    origin: str
    credential_id: bytes = bytes(range(16))
    count: int = 0
    user_handle: str | None = None
    key: ec.EllipticCurvePrivateKey = field(default_factory=lambda: _EC_KEY)

    @property
    def raw_id(self) -> str:
        return b64url_text(self.credential_id)

    def _cose(self) -> dict[int, object]:
        numbers = self.key.public_key().public_numbers()
        return {1: 2, 3: -7, -1: 1, -2: numbers.x.to_bytes(32), -3: numbers.y.to_bytes(32)}

    def register(self, options: Mapping[str, Any], *, origin: str | None = None) -> dict[str, object]:
        rp_id = cast("str", options["rp"]["id"])
        self.user_handle = cast("str", options["user"]["id"])
        auth_data = (
            hashlib.sha256(rp_id.encode()).digest()
            + bytes([_UP | _UV | _AT])
            + self.count.to_bytes(4)
            + _FAKE_AAGUID
            + len(self.credential_id).to_bytes(2)
            + self.credential_id
            + encode_cbor(self._cose())
        )
        attestation = encode_cbor({"fmt": "none", "attStmt": {}, "authData": auth_data})
        data = _client_data("webauthn.create", cast("str", options["challenge"]), origin or self.origin)
        response: dict[str, object] = {
            "clientDataJSON": data,
            "attestationObject": b64url_text(attestation),
            "transports": ["internal"],
        }
        return {"id": self.raw_id, "rawId": self.raw_id, "type": "public-key", "response": response}

    def assertion(self, options: Mapping[str, Any], *, origin: str | None = None) -> dict[str, object]:
        rp_id = cast("str", options["rpId"])
        auth_data = hashlib.sha256(rp_id.encode()).digest() + bytes([_UP | _UV]) + self.count.to_bytes(4)
        data = _client_data("webauthn.get", cast("str", options["challenge"]), origin or self.origin)
        signed = auth_data + hashlib.sha256(b64url_bytes(data, limit=len(data))).digest()
        response: dict[str, object] = {
            "clientDataJSON": data,
            "authenticatorData": b64url_text(auth_data),
            "signature": b64url_text(self.key.sign(signed, ec.ECDSA(hashes.SHA256()))),
        }
        if self.user_handle is not None:
            response["userHandle"] = self.user_handle
        return {"id": self.raw_id, "rawId": self.raw_id, "type": "public-key", "response": response}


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


FAKE_ORIGIN = "https://local.dashboard-dev.mypaisapp.com"
FAKE_RP_ID = "local.dashboard-dev.mypaisapp.com"


@dataclass
class SignInWorld:
    """One household's sign-in, all on fakes (MA-185): its store and clock, Google's side (`google`, publishing to
    `keys`), and one Cognito pool behind the broker and the admin calls. `linked` adds a member already linked to a
    Google account, as a redeemed claim leaves them."""

    store: FakeStore
    clock: FixedClock
    google: FakeGoogle = field(default_factory=FakeGoogle)
    keys: FakeProviderKeys = field(default_factory=FakeProviderKeys)
    pool: FakePool = field(default_factory=FakePool)
    broker: FakeCognitoBroker = field(init=False)
    broker_key: FakeBrokerKey = field(init=False)
    admin: FakeIdentityAdmin = field(init=False)

    def __post_init__(self) -> None:
        self.google.publish(self.keys)
        self.broker = FakeCognitoBroker(self.pool)
        self.broker_key = FakeBrokerKey()
        self.admin = FakeIdentityAdmin(self.pool)

    def linked(self, portfolio_id: str, member: Member, sub: str) -> Member:
        """`member`, linked to the Google account `sub`: on the member, under both identity keys, and in the pool."""
        username = "g_" + hashlib.sha256(f"mp-user-v1|google|{sub}".encode()).hexdigest()[:32]
        update = {"google_sub": sub, "cognito_username": username, "linked_at": self.clock.at}
        linked = Member.model_validate({**member.model_dump(), **update})
        self.store.add_member(portfolio_id, linked)
        link = IdentityLink(
            issuer=Issuer.GOOGLE,
            subject=sub,
            portfolio_id=portfolio_id,
            member_id=member.member_id,
            cognito_username=username,
            provider=Provider.GOOGLE,
            linked_at=self.clock.at,
        )
        for k in (link, link.twin):
            self.store.links[k.issuer, k.subject] = k
        self.pool.users[username] = Anchor(provider=Provider.GOOGLE, subject=sub)
        return linked
