"""Assets' reads (MA-217, home-slice-design §12): the Assets page and one asset's sheet.

`AssetsReader` reads what Assets is composed from in one go, all in the household's partition: its members first (the
asker must be one, or a `NotAMemberError`; a viewer is refused next, before anything else is read, until MA-396 masks
Assets), then the day's rates, the household's settings, every kind, every record, every record's view and every
record's events at once. Records are joined to their views and specs as Home joins them (`services/home.py`): the open
ones are the page's, the matured, closed and sold ones are reachable by the sheet only, and a deleted one is in
neither. An event whose record is not on file is a `RecordUnreadableError`, never a flow left out unsaid. The
household's day is the clock's now on Europe/London.

Any member reads every open record, on the page and on its sheet, as on Home (Arun, 11 Dec 2026, MA-217 Q2). The
wealth maths composes the documents (`wealth/assets.py`, `wealth/asset_sheet.py`); every figure comes from it, in
Decimal, and an id with no record, or a deleted one, is its `missing` sheet.

A sheet's Files section (MA-148, docs/backend/files-design.md §3): the record's kept files the reader may open
(`domain/access.py`'s `can_open`), read in one Query from the document store and passed to the composer, so the wealth
maths still imports only the domain. A service built with no document store (a test's container) lists none."""

import asyncio
from collections import defaultdict

from mypaisa_agent.core.errors import NoRatesError, NoSettingsError, RecordUnreadableError, ViewerNotYetError
from mypaisa_agent.domain.access import can_open, tabs
from mypaisa_agent.domain.asset_sheet import AssetSheet
from mypaisa_agent.domain.assets import AssetFigures, AssetFilters, AssetsPage
from mypaisa_agent.domain.home import HouseholdFigures, Reader
from mypaisa_agent.domain.members import Principal, Role
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.records import Event, Record, RecordState, RecordStatus
from mypaisa_agent.repositories.documents import DocumentStore
from mypaisa_agent.repositories.records import (
    Clock,
    HouseholdRepository,
    KindRepository,
    MemberRepository,
    RatesRepository,
    RecordRepository,
)
from mypaisa_agent.services.home import HOUSEHOLD_TZ, NO_RATES, UNREADABLE, asker_of, holdings_of, ordered_members
from mypaisa_agent.wealth.asset_sheet import compose_asset
from mypaisa_agent.wealth.assets import compose_assets

NOT_FOR_VIEWERS = "Assets are not shown to a viewer yet."
NO_SETTINGS = "The household has no settings to work out its growth from yet."
ENDED = frozenset({RecordStatus.MATURED, RecordStatus.CLOSED, RecordStatus.SOLD})


def history_of(records: list[Record], states: list[RecordState], events: list[Event]) -> dict[str, tuple[Event, ...]]:
    """Each record's events in `seq` order, by record id, for every record whose view is not deleted (one with no
    event has an empty history). Deleted is the view's status, as `holdings_of` reads it. An event whose record is not
    on file is a `RecordUnreadableError`."""
    deleted = {s.record_id for s in states if s.status is RecordStatus.DELETED}
    grouped: dict[str, list[Event]] = defaultdict(list)
    for record in records:
        if record.record_id not in deleted:
            grouped[record.record_id] = []
    for event in events:
        if event.record_id in deleted:
            continue
        if event.record_id not in grouped:
            raise RecordUnreadableError(UNREADABLE)
        grouped[event.record_id].append(event)
    return {record_id: tuple(sorted(found, key=lambda e: e.seq)) for record_id, found in grouped.items()}


class AssetsReader:
    def __init__(  # noqa: PLR0913 - one port each, keyword-only
        self,
        *,
        records: RecordRepository,
        kinds: KindRepository,
        members: MemberRepository,
        household: HouseholdRepository,
        rates: RatesRepository,
        clock: Clock,
    ) -> None:
        self._records = records
        self._kinds = kinds
        self._members = members
        self._household = household
        self._rates = rates
        self._clock = clock

    async def read(self, principal: Principal) -> tuple[Reader, AssetFigures]:
        pid = principal.portfolio_id
        members = ordered_members(await self._members.all(pid))
        me = asker_of(principal, list(members))
        if me.role is Role.VIEWER:
            raise ViewerNotYetError(NOT_FOR_VIEWERS)
        rates, settings, specs, records, states, events = await asyncio.gather(
            self._rates.latest(pid),
            self._household.get(pid),
            self._kinds.all(pid),
            self._records.all(pid),
            self._records.states(pid),
            self._records.all_events(pid),
        )
        if rates is None:
            raise NoRatesError(NO_RATES)
        if settings is None:
            raise NoSettingsError(NO_SETTINGS)
        figures = AssetFigures(
            figures=HouseholdFigures(
                members=members,
                holdings=holdings_of(records, states, specs),
                rates=rates,
                today=self._clock.now().astimezone(HOUSEHOLD_TZ).date(),
            ),
            settings=settings,
            history=history_of(records, states, events),
            others=holdings_of(records, states, specs, keep=ENDED),
        )
        return Reader(member=me, tabs=tabs(me, members)), figures


class AssetsService:
    def __init__(self, reader: AssetsReader, documents: DocumentStore | None = None) -> None:
        self._reader = reader
        self._documents = documents

    async def assets(self, principal: Principal, view: str, currency: Currency, filters: AssetFilters) -> AssetsPage:
        """The Assets page for `view` in `currency`, filtered; a view the reader has no tab for is the household's
        (S1)."""
        reader, figures = await self._reader.read(principal)
        return compose_assets(figures, reader, view, currency, filters)

    async def asset(self, principal: Principal, record_id: str, currency: Currency) -> AssetSheet:
        """One asset's sheet in `currency`: any open record's, or a matured, closed or sold one's; the `missing` sheet
        for an id with no record, or a deleted one (AC2). Its Files section lists the kept files the reader may open."""
        reader, figures = await self._reader.read(principal)
        if self._documents is None:
            return compose_asset(figures, reader, record_id, currency)
        files, links = await asyncio.gather(
            self._documents.of_record(principal.portfolio_id, record_id),
            self._documents.sources_of(principal.portfolio_id, record_id),
        )
        mine = tuple(f for f in files if can_open(reader.member, f.sent_by))
        return compose_asset(figures, reader, record_id, currency, mine, links)
