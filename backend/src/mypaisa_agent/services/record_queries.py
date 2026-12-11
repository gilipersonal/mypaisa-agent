"""Reading the household's records and their history, under §4.5's rule (MA-27, MA-33).

Every read is made under the asker's own household, so another household is never read; within it, `can_see`
decides: the household's owner and an admin see every record, a member sees their own and those of members who share
their detail, a viewer sees only those of members who share their detail. A record the asker may not see is not
found, so its existence is not told. Masking a viewer's figures is §11's, at the API and on the screens (MA-388 on),
not here.

A question on the household's history is one Query for an asker who sees everything. For anyone else, the service
reads on until it holds a page of events the asker may see, and the page token it hands back is always positioned at
an event the asker may see (its mark), so a token tells nothing of the events the asker may not see: not their keys,
not how many there are, not when they happened."""

from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from datetime import date, datetime

from mypaisa_agent.core.errors import ForbiddenError, InvalidInputError, NotFoundError
from mypaisa_agent.domain.access import can_see, sharers
from mypaisa_agent.domain.kinds import TRANSACTIONS, EventType
from mypaisa_agent.domain.members import Member, Principal
from mypaisa_agent.domain.records import Event, Record, RecordState
from mypaisa_agent.repositories.records import (
    DEFAULT_PAGE,
    EventPage,
    EventQueries,
    KindRepository,
    MemberRepository,
    RecordRepository,
)
from mypaisa_agent.wealth.valuation import fold

MAX_PAGE = 1000

# One question on the history, asked for a page of `limit` from `cursor`.
type Ask = Callable[[int, str | None], Awaitable[EventPage]]


@dataclass(frozen=True, slots=True)
class _Asker:
    member: Member
    shared: frozenset[str]

    def sees(self, record: Record) -> bool:
        return can_see(self.member, record, self.shared)


class RecordQueryService:
    def __init__(
        self,
        *,
        kinds: KindRepository,
        records: RecordRepository,
        members: MemberRepository,
        events: EventQueries,
    ) -> None:
        self._kinds = kinds
        self._records = records
        self._members = members
        self._events = events

    async def _asker(self, principal: Principal) -> _Asker:
        members = await self._members.all(principal.portfolio_id)
        me = next((m for m in members if m.member_id == principal.member_id), None)
        if me is None:
            msg = "You are not a member of this household."
            raise ForbiddenError(msg)
        return _Asker(me, sharers(members))

    # ---------- records ----------

    async def records(self, principal: Principal) -> list[Record]:
        asker = await self._asker(principal)
        return [r for r in await self._records.all(principal.portfolio_id) if asker.sees(r)]

    async def record(self, principal: Principal, record_id: str) -> Record:
        return await self._visible(await self._asker(principal), principal.portfolio_id, record_id)

    async def _visible(self, asker: _Asker, portfolio_id: str, record_id: str) -> Record:
        record = await self._records.get(portfolio_id, record_id)
        if record is None or not asker.sees(record):
            msg = "There is no such record."
            raise NotFoundError(msg)
        return record

    async def state(self, principal: Principal, record_id: str) -> RecordState:
        """The record's figure as its view holds it."""
        await self.record(principal, record_id)
        state = await self._records.state(principal.portfolio_id, record_id)
        if state is None:
            msg = f"record {record_id} has no view"
            raise RuntimeError(msg)
        return state

    async def rebuilt_state(self, principal: Principal, record_id: str) -> RecordState:
        """The record's figure rebuilt from all its events, from nothing: what its view must hold (§4.8)."""
        record = await self.record(principal, record_id)
        spec = await self._kinds.get(principal.portfolio_id, record.kind, record.kind_version)
        if spec is None:
            msg = f"record {record_id} has lost its kind"
            raise RuntimeError(msg)
        return fold(spec, await self._records.events(principal.portfolio_id, record_id))

    # ---------- the questions on the history ----------

    async def household_transactions(
        self, principal: Principal, start: date, end: date, *, limit: int = DEFAULT_PAGE, cursor: str | None = None
    ) -> EventPage:
        """The household's transactions from `start` to `end`, those the asker may see."""
        _check_range(start, end, limit)
        asker = await self._asker(principal)
        pid = principal.portfolio_id

        async def ask(n: int, at: str | None) -> EventPage:
            return await self._events.household_transactions(pid, start, end, limit=n, cursor=at)

        return await self._seen(asker, pid, ask, limit, cursor)

    async def my_transactions(
        self, principal: Principal, start: date, end: date, *, limit: int = DEFAULT_PAGE, cursor: str | None = None
    ) -> EventPage:
        """The transactions on the records the asker owns."""
        return await self.member_transactions(principal, principal.member_id, start, end, limit=limit, cursor=cursor)

    async def member_transactions(  # noqa: PLR0913 - the question's own parameters, keyword-only past the dates
        self,
        principal: Principal,
        member_id: str,
        start: date,
        end: date,
        *,
        limit: int = DEFAULT_PAGE,
        cursor: str | None = None,
    ) -> EventPage:
        """The transactions on one member's records, those the asker may see."""
        _check_range(start, end, limit)
        asker = await self._asker(principal)
        pid = principal.portfolio_id

        async def ask(n: int, at: str | None) -> EventPage:
            return await self._events.member_transactions(pid, member_id, start, end, limit=n, cursor=at)

        return await self._seen(asker, pid, ask, limit, cursor)

    async def record_transactions(
        self, principal: Principal, record_id: str, *, limit: int = DEFAULT_PAGE, cursor: str | None = None
    ) -> EventPage:
        """Every transaction on one holding or loan the asker may see."""
        _check_limit(limit)
        await self.record(principal, record_id)
        return _bare(
            await self._events.record_transactions(principal.portfolio_id, record_id, limit=limit, cursor=cursor)
        )

    async def transactions_of_type(  # noqa: PLR0913 - the question's own parameters, keyword-only past the dates
        self,
        principal: Principal,
        event_type: EventType,
        start: date,
        end: date,
        *,
        limit: int = DEFAULT_PAGE,
        cursor: str | None = None,
    ) -> EventPage:
        """One type of transaction (the dividends, the fees) from `start` to `end`, those the asker may see."""
        if event_type not in TRANSACTIONS:
            msg = f"{event_type} is not a transaction."
            raise InvalidInputError(msg)
        _check_range(start, end, limit)
        asker = await self._asker(principal)
        pid = principal.portfolio_id

        async def ask(n: int, at: str | None) -> EventPage:
            return await self._events.transactions_of_type(pid, event_type, start, end, limit=n, cursor=at)

        return await self._seen(asker, pid, ask, limit, cursor)

    async def valuation_history(
        self, principal: Principal, record_id: str, *, limit: int = DEFAULT_PAGE, cursor: str | None = None
    ) -> EventPage:
        """Every figure recorded for one record the asker may see, by date."""
        _check_limit(limit)
        await self.record(principal, record_id)
        return _bare(
            await self._events.valuation_history(principal.portfolio_id, record_id, limit=limit, cursor=cursor)
        )

    async def changes_by(  # noqa: PLR0913 - the question's own parameters, keyword-only past the member
        self,
        principal: Principal,
        member_id: str,
        *,
        since: datetime | None = None,
        until: datetime | None = None,
        limit: int = DEFAULT_PAGE,
        cursor: str | None = None,
    ) -> EventPage:
        """The changes one member made, to records the asker may see."""
        _check_limit(limit)
        if since is not None and until is not None and since > until:
            msg = "The start comes before the end."
            raise InvalidInputError(msg)
        asker = await self._asker(principal)
        pid = principal.portfolio_id

        async def ask(n: int, at: str | None) -> EventPage:
            return await self._events.changes_by(pid, member_id, since=since, until=until, limit=n, cursor=at)

        return await self._seen(asker, pid, ask, limit, cursor)

    async def _seen(self, asker: _Asker, portfolio_id: str, ask: Ask, limit: int, cursor: str | None) -> EventPage:
        """A page of up to `limit` events the asker may see, in key order. The household's owner or an admin sees every
        event: one Query, its page as it comes. Anyone else: pages of up to `MAX_PAGE` are read until `limit` visible
        events are held or the index ends. The token handed back is the mark of the last event returned when the read
        stopped inside a page, else that page's own cursor, which is then positioned at that same event; `None` at the
        end. So no token is ever positioned at an event the asker may not see, and no page is empty while carrying one.

        What it does not hide: a member's read costs, in latency and in read capacity, every event it passes over,
        those the member may not see included. So how long a read takes tells roughly how many hidden events it
        passed. Planned: MA-398 bounds the read and hides its cost."""
        if asker.member.sees_everything:
            return _bare(await ask(limit, cursor))
        visible = {r.record_id for r in await self._records.all(portfolio_id) if asker.sees(r)}
        held: list[Event] = []
        while True:
            page = await ask(MAX_PAGE, cursor)
            if len(page.marks) != len(page.events):
                msg = "a page of the history carries one mark for each of its events"
                raise RuntimeError(msg)
            for i, event in enumerate(page.events):
                if event.record_id not in visible:
                    continue
                held.append(event)
                if len(held) == limit:
                    last = i == len(page.events) - 1
                    return EventPage(tuple(held), page.cursor if last else page.marks[i])
            if page.cursor is None:
                return EventPage(tuple(held))
            cursor = page.cursor


def _bare(page: EventPage) -> EventPage:
    """`page` as a caller gets it: its events and its cursor, never the marks the service reads by."""
    return EventPage(page.events, page.cursor)


def _check_limit(limit: int) -> None:
    if not 1 <= limit <= MAX_PAGE:
        msg = f"A page holds from 1 to {MAX_PAGE} items."
        raise InvalidInputError(msg)


def _check_range(start: date, end: date, limit: int) -> None:
    _check_limit(limit)
    if start > end:
        msg = "The start comes before the end."
        raise InvalidInputError(msg)
