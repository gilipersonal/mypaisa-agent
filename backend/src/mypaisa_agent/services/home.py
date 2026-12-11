"""Home's reads (MA-388, home-slice-design §4 to §7): the Overview, What we own and owe, and the day's rates.

`HomeReader` reads the household's figures in one go, all in its own partition: its members first (the asker must be
one, or a `ForbiddenError`), then the day's rates, every kind, every record and every record's view at once. It joins
each record to its view and its kind's spec and keeps the open ones; a record with no view or no spec, or a view with
no record, is a `RecordUnreadableError`, never a figure left out unsaid. The household's day is the clock's now on
Europe/London.

The wealth maths composes the documents (`wealth/home.py`, `wealth/own_owe.py`); every figure comes from it, in
Decimal. A viewer's documents are masked here, from the role the household's members give them, never from anything
the caller sends (§11; `services/masking.py`)."""

import asyncio
from datetime import UTC, datetime
from zoneinfo import ZoneInfo

from mypaisa_agent.core.errors import NoRatesError, NotAMemberError, RecordUnreadableError
from mypaisa_agent.domain.access import tabs
from mypaisa_agent.domain.home import Holding, HouseholdFigures, Reader
from mypaisa_agent.domain.kinds import KindSpec
from mypaisa_agent.domain.members import Member, Principal, Role
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Overview, OwnOwe
from mypaisa_agent.domain.rates import DayRates
from mypaisa_agent.domain.records import Record, RecordState, RecordStatus
from mypaisa_agent.repositories.records import (
    Clock,
    KindRepository,
    MemberRepository,
    RatesRepository,
    RecordRepository,
)
from mypaisa_agent.services.masking import mask_overview, mask_own_owe
from mypaisa_agent.wealth.home import compose_overview
from mypaisa_agent.wealth.own_owe import compose_own_owe

HOUSEHOLD_TZ = ZoneInfo("Europe/London")
NOT_A_MEMBER = "You are not a member of this household."
NO_RATES = "The household has no rates to put its figures in another currency yet."
UNREADABLE = "A record of this household cannot be read just now, so its figures are not shown."
EARLIEST = datetime.min.replace(tzinfo=UTC)


def ordered_members(members: list[Member]) -> tuple[Member, ...]:
    """By `joined_at`, then `member_id` (home-slice-design S3). A member written before MA-388 has no `joined_at`, so
    it comes first: it joined before any member stamped since."""
    return tuple(sorted(members, key=lambda m: (m.joined_at or EARLIEST, m.member_id)))


def asker_of(principal: Principal, members: list[Member]) -> Member:
    """The household's member the principal names, or a `NotAMemberError` (403, `not_a_member`)."""
    me = next((m for m in members if m.member_id == principal.member_id), None)
    if me is None:
        raise NotAMemberError(NOT_A_MEMBER)
    return me


OPEN_ONLY = frozenset({RecordStatus.OPEN})


def holdings_of(
    records: list[Record], states: list[RecordState], specs: list[KindSpec], keep: frozenset[RecordStatus] = OPEN_ONLY
) -> tuple[Holding, ...]:
    """Every record whose view's status is in `keep` (the open ones, unless told), with its view and its spec, by
    `created_at`, then `record_id` (S3). Every record is joined whatever its status, so one that cannot be read is a
    `RecordUnreadableError` on every read (MA-217 reads the matured, closed and sold ones too)."""
    by_id = {s.record_id: s for s in states}
    spec_at = {(s.kind, s.version): s for s in specs}
    known = {r.record_id for r in records}
    if any(record_id not in known for record_id in by_id):
        raise RecordUnreadableError(UNREADABLE)
    held: list[Holding] = []
    for record in sorted(records, key=lambda r: (r.created_at, r.record_id)):
        state = by_id.get(record.record_id)
        spec = spec_at.get((record.kind, record.kind_version))
        if state is None or spec is None:
            raise RecordUnreadableError(UNREADABLE)
        if state.status in keep:
            held.append(Holding(record=record, state=state, spec=spec))
    return tuple(held)


class HomeReader:
    def __init__(
        self,
        *,
        records: RecordRepository,
        kinds: KindRepository,
        members: MemberRepository,
        rates: RatesRepository,
        clock: Clock,
    ) -> None:
        self._records = records
        self._kinds = kinds
        self._members = members
        self._rates = rates
        self._clock = clock

    async def read(self, principal: Principal) -> tuple[Reader, HouseholdFigures]:
        pid = principal.portfolio_id
        members = ordered_members(await self._members.all(pid))
        me = asker_of(principal, list(members))
        rates, specs, records, states = await asyncio.gather(
            self._rates.latest(pid), self._kinds.all(pid), self._records.all(pid), self._records.states(pid)
        )
        if rates is None:
            raise NoRatesError(NO_RATES)
        figures = HouseholdFigures(
            members=members,
            holdings=holdings_of(records, states, specs),
            rates=rates,
            today=self._clock.now().astimezone(HOUSEHOLD_TZ).date(),
        )
        return Reader(member=me, tabs=tabs(me, members)), figures


def masks(reader: Reader) -> bool:
    """Whether the reader's documents are masked: a viewer's are (§11, AC4)."""
    return reader.member.role is Role.VIEWER


class OverviewService:
    def __init__(self, reader: HomeReader) -> None:
        self._reader = reader

    async def overview(self, principal: Principal, view: str, currency: Currency) -> Overview:
        """Home's Overview for `view` in `currency`; a view the reader has no tab for is the household's (S1)."""
        reader, figures = await self._reader.read(principal)
        doc = compose_overview(figures, reader, view, currency)
        return mask_overview(doc) if masks(reader) else doc


class OwnOweService:
    def __init__(self, reader: HomeReader) -> None:
        self._reader = reader

    async def own_owe(self, principal: Principal, view: str, currency: Currency) -> OwnOwe:
        """What we own and owe for `view` in `currency`; a view the reader has no tab for is the household's (S1)."""
        reader, figures = await self._reader.read(principal)
        doc = compose_own_owe(figures, reader, view, currency)
        return mask_own_owe(doc) if masks(reader) else doc


class RatesService:
    def __init__(self, *, members: MemberRepository, rates: RatesRepository) -> None:
        self._members = members
        self._rates = rates

    async def rates(self, principal: Principal) -> DayRates:
        """The household's newest day's rates, for a member of it. Rates are no household amount, so a viewer reads
        them as they are."""
        asker_of(principal, await self._members.all(principal.portfolio_id))
        rates = await self._rates.latest(principal.portfolio_id)
        if rates is None:
            raise NoRatesError(NO_RATES)
        return rates
