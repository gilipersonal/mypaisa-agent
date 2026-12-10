"""Reading the household's records and their history, under §4.5's rule (MA-27, MA-33).

Every read is made under the asker's own household, so another household is never read; within it, `can_see`
decides: an owner and an admin see every record, a member sees their own and those of members who share their
detail, a viewer sees none in detail. A record the asker may not see is not found, so its existence is not told."""

from dataclasses import dataclass
from datetime import date, datetime

from mypaisa_agent.core.errors import ForbiddenError, InvalidInputError, NotFoundError
from mypaisa_agent.domain.access import can_see, sharers
from mypaisa_agent.domain.kinds import TRANSACTIONS, EventType
from mypaisa_agent.domain.members import Member, Principal, Role
from mypaisa_agent.domain.records import Record, RecordState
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
        if asker.member.role is Role.VIEWER:
            return []
        return [r for r in await self._records.all(principal.portfolio_id) if asker.sees(r)]

    async def record(self, principal: Principal, record_id: str) -> Record:
        return await self._visible(await self._asker(principal), principal.portfolio_id, record_id)

    async def _visible(self, asker: _Asker, portfolio_id: str, record_id: str) -> Record:
        record = None if asker.member.role is Role.VIEWER else await self._records.get(portfolio_id, record_id)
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
        if asker.member.role is Role.VIEWER:
            return EventPage(())
        page = await self._events.household_transactions(principal.portfolio_id, start, end, limit=limit, cursor=cursor)
        return await self._seen(asker, principal.portfolio_id, page)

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
        if asker.member.role is Role.VIEWER:
            return EventPage(())
        page = await self._events.member_transactions(
            principal.portfolio_id, member_id, start, end, limit=limit, cursor=cursor
        )
        return await self._seen(asker, principal.portfolio_id, page)

    async def record_transactions(
        self, principal: Principal, record_id: str, *, limit: int = DEFAULT_PAGE, cursor: str | None = None
    ) -> EventPage:
        """Every transaction on one holding or loan the asker may see."""
        _check_limit(limit)
        await self.record(principal, record_id)
        return await self._events.record_transactions(principal.portfolio_id, record_id, limit=limit, cursor=cursor)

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
        if asker.member.role is Role.VIEWER:
            return EventPage(())
        page = await self._events.transactions_of_type(
            principal.portfolio_id, event_type, start, end, limit=limit, cursor=cursor
        )
        return await self._seen(asker, principal.portfolio_id, page)

    async def valuation_history(
        self, principal: Principal, record_id: str, *, limit: int = DEFAULT_PAGE, cursor: str | None = None
    ) -> EventPage:
        """Every figure recorded for one record the asker may see, by date."""
        _check_limit(limit)
        await self.record(principal, record_id)
        return await self._events.valuation_history(principal.portfolio_id, record_id, limit=limit, cursor=cursor)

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
        if asker.member.role is Role.VIEWER:
            return EventPage(())
        page = await self._events.changes_by(
            principal.portfolio_id, member_id, since=since, until=until, limit=limit, cursor=cursor
        )
        return await self._seen(asker, principal.portfolio_id, page)

    async def _seen(self, asker: _Asker, portfolio_id: str, page: EventPage) -> EventPage:
        """`page` with only the events on records the asker may see; its cursor goes on as it was."""
        if asker.member.sees_everything:
            return page
        visible = {r.record_id for r in await self._records.all(portfolio_id) if asker.sees(r)}
        return EventPage(tuple(e for e in page.events if e.record_id in visible), page.cursor)


def _check_limit(limit: int) -> None:
    if not 1 <= limit <= MAX_PAGE:
        msg = f"A page holds from 1 to {MAX_PAGE} items."
        raise InvalidInputError(msg)


def _check_range(start: date, end: date, limit: int) -> None:
    _check_limit(limit)
    if start > end:
        msg = "The start comes before the end."
        raise InvalidInputError(msg)
