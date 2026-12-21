"""One figure corrected in place, and saved (MA-459, docs/backend/investments-design.md §9.2): what `PATCH
/v1/records/{record_id}` calls. Which figures, their values and their days are `wealth/corrections.py`'s; the write is
the one write service's (`services/records.py`), with its audit row (`via: inline_edit`) in the same transaction.

`CorrectionService.correct`, in order:

1. Who asks may write, checked before any record is read: a member or a viewer learns nothing about what is on record.
2. If this exact request was already made, it is answered as kept, with `changed` false.
3. The record is read, the figure it names resolved and the value typed. A deleted record is not found.
4. If the figure is already that value, nothing is written.
5. If `seen` is not the figure as it stands, the correction is refused: another door changed it.
6. The correction is appended at the version read. On a lost race it starts again from 2, three tries in all: from 2
   and not 3, so the loser of two sends of one Save finds that it was made, whatever changed the figure since.

The figure compared in 4 and 5 is the one at the version written against, so nothing can change between the check and
the write. **Idempotency:** the key is a hash of who asks, the request's id, the record, the field, the value and
`seen`, so one Save sent twice writes once, and an id used again for another correction is another request. No refusal
here holds an amount or anything the caller sent, and the answer holds no figure."""

import json
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from typing import Final, NamedTuple

from mypaisa_agent.core.errors import (
    ConflictError,
    DoesNotFitKindError,
    FigureFollowsError,
    FigureMovedError,
    NotAMemberError,
    NotCorrectableError,
    NotFoundError,
    OptimisticLockError,
    RecordUnreadableError,
)
from mypaisa_agent.domain.kinds import KindSpec, KindViolation
from mypaisa_agent.domain.members import Principal
from mypaisa_agent.domain.records import Event, EventDraft, Record, RecordState, RecordStatus
from mypaisa_agent.repositories.records import Clock, KindRepository, MemberRepository, RecordRepository, UnitOfWork
from mypaisa_agent.services.records import HOUSEHOLD_ZONE, RecordWriteService, request_hash
from mypaisa_agent.wealth.corrections import (
    FigureFollows,
    NotCorrectable,
    current_text,
    draft_of,
    figure_of,
    reads_ledger,
    value_for,
)
from mypaisa_agent.wealth.words import day_label

TRIES: Final = 3
NOT_A_MEMBER = "You are not a member of this household."
NO_RECORD = "There is no such record."
UNREADABLE = "This record cannot be read just now, so nothing was saved."
MOVED = "The figure changed since it was read, so nothing was saved; read it again."
LOST = "The record changed since it was read; read it again."


@dataclass(frozen=True, slots=True)
class Correction:
    """What was asked: the figure by its field, its new value as typed, the figure as the page showed it, and the id
    the page gave this one Save."""

    field: str
    value: str
    seen: str
    request_id: str


@dataclass(frozen=True, slots=True)
class Kept:
    """What the page is told: the record and its version, whether this call changed it, and who saved it and when, on
    the household's clock ("Mon 21 Dec", "09:52"). Never a figure."""

    record_id: str
    version: int
    changed: bool
    by: str
    day: str
    time: str


@dataclass(frozen=True, slots=True)
class _Ask:
    """One request, as each try of it reads it."""

    who: Principal
    by: str
    record_id: str
    correction: Correction
    key: str


class _Read(NamedTuple):
    """The record at one version: its kind, its view and, where the figure needs them, its events."""

    record: Record
    spec: KindSpec
    state: RecordState
    events: tuple[Event, ...]


def request_key(who: Principal, record_id: str, asked: Correction) -> str:
    """The request's idempotency key. Its parts go in as JSON, so no two requests share one, whatever they hold."""
    parts = [who.member_id, asked.request_id, record_id, asked.field, asked.value, asked.seen]
    return f"inline:{request_hash(json.dumps(parts))}"


class CorrectionService:
    def __init__(  # noqa: PLR0913 - its ports, by constructor
        self,
        *,
        records: RecordRepository,
        kinds: KindRepository,
        members: MemberRepository,
        uow: UnitOfWork,
        writes: RecordWriteService,
        clock: Clock,
    ) -> None:
        self._records = records
        self._kinds = kinds
        self._members = members
        self._uow = uow
        self._writes = writes
        self._clock = clock

    async def correct(self, who: Principal, record_id: str, asked: Correction) -> Kept:
        member = await self._members.get(who.portfolio_id, who.member_id)
        if member is None:
            raise NotAMemberError(NOT_A_MEMBER)
        await self._writes.check_writer(who)
        ask = _Ask(who, member.display_name or member.member_id, record_id, asked, request_key(who, record_id, asked))
        lost: ConflictError = OptimisticLockError(LOST)
        for _ in range(TRIES):
            made = await self._already_made(ask)
            if made is not None:
                return made
            read = await self._read(ask)
            if read is None:
                continue
            draft, version = self._planned(asked, read), read.state.seq
            if draft is None:
                return _kept(ask, version, self._clock.now(), changed=False)
            try:
                done = await self._writes.append_event(who, record_id, draft, version, ask.key)
            except ConflictError as e:  # a stale version, a moved audit chain, or this same request landing first
                lost = e
                continue
            return _kept(ask, done.record.version, done.event.recorded_at, changed=True)
        made = await self._already_made(ask)
        if made is not None:
            return made
        raise lost

    async def _already_made(self, ask: _Ask) -> Kept | None:
        """The answer to a request already made: the version it made and when it was made, never made again."""
        pid = ask.who.portfolio_id
        result = await self._uow.made(pid, ask.key)
        if result is None:
            return None
        version = result.get("version")
        if not isinstance(version, Decimal):
            msg = "a correction's request is kept with the version it made"
            raise TypeError(msg)
        events = await self._records.events(pid, ask.record_id)
        at = next((e.recorded_at for e in events if e.seq == int(version)), None)
        if at is None:
            raise RecordUnreadableError(UNREADABLE)
        return _kept(ask, int(version), at, changed=False)

    async def _read(self, ask: _Ask) -> _Read | None:
        """The record as it stands at one version, or `None` when it moved between two of the reads. The record is read
        first, so its view and its events are never behind it."""
        pid = ask.who.portfolio_id
        record = await self._records.get(pid, ask.record_id)
        if record is None:
            raise NotFoundError(NO_RECORD)
        state = await self._records.state(pid, ask.record_id)
        spec = await self._kinds.get(pid, record.kind, record.kind_version)
        if state is None or spec is None or state.seq < record.version:
            raise RecordUnreadableError(UNREADABLE)
        if state.status is RecordStatus.DELETED:
            raise NotFoundError(NO_RECORD)
        if state.seq > record.version:
            return None
        if not reads_ledger(spec, ask.correction.field):
            return _Read(record, spec, state, ())
        events = await self._records.events(pid, ask.record_id)
        return _Read(record, spec, state, tuple(events)) if len(events) == state.seq else None

    def _planned(self, asked: Correction, read: _Read) -> EventDraft | None:
        """The event that makes the correction, or none when the figure is already that value."""
        try:
            figure = figure_of(read.spec, read.state, asked.field, read.events)
            value = value_for(figure, asked.value, read.state, self._clock.now().astimezone(HOUSEHOLD_ZONE).date())
        except NotCorrectable as e:
            raise NotCorrectableError(str(e)) from e
        except FigureFollows as e:
            raise FigureFollowsError(str(e)) from e
        except KindViolation as e:
            raise DoesNotFitKindError(str(e)) from e
        if figure.stands == value:
            return None
        if current_text(figure.type, figure.stands) != asked.seen:
            raise FigureMovedError(MOVED)
        return draft_of(figure, value, read.record.ccy)


def _kept(ask: _Ask, version: int, at: datetime, *, changed: bool) -> Kept:
    local = at.astimezone(HOUSEHOLD_ZONE)
    return Kept(
        record_id=ask.record_id,
        version=version,
        changed=changed,
        by=ask.by,
        day=day_label(local.date().isoformat()),
        time=f"{local:%H:%M}",
    )
