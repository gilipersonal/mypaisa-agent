"""Assets' reads (MA-217, home-slice-design §12): the Assets page and one asset's sheet.

`AssetsReader` reads what Assets is composed from in one go, all in the household's partition: its members first (the
asker must be one, or a `NotAMemberError`), then the day's rates, the household's settings, every kind, every record,
every record's view and every record's events at once. Records are joined to their views and specs as Home joins them
(`services/home.py`): the open ones are the page's, the matured, closed and sold ones are reachable by the sheet only,
and a deleted one is in neither. An event whose record is not on file is a `RecordUnreadableError`, never a flow left
out unsaid. The household's day is the clock's now on Europe/London.

Any member reads every open record, on the page and on its sheet, as on Home (Arun, 11 Dec 2026, MA-217 Q2). The
wealth maths composes the documents (`wealth/assets.py`, `wealth/asset_sheet.py`); every figure comes from it, in
Decimal, and an id with no record, or a deleted one, is its `missing` sheet.

A viewer reads both masked (MA-396, `services/masking.py`), and only of the records a member shares with them
(`shown_to`, ARCHITECTURE §4.5): the page lists no other, its totals and shares are of those alone, and the sheet of any
other is the `missing` one an id with no record gets, so a viewer is never told that it exists. The mask is chosen from
the role the household's members give the asker, never from anything sent.

Home's page is read here too (`read_home`, MA-497), for its islands say what each record rose by: the household as Home
has always read it, and beside it what Assets would be composed from for the same reader. Home never waited for the
household's settings, so with none there it is without its islands rather than refused.

A sheet's Files section (MA-148, docs/backend/files-design.md §3): the record's kept files the reader may open
(`domain/access.py`'s `can_open`), read in one Query from the document store and passed to the composer, so the wealth
maths still imports only the domain. A service built with no document store (a test's container) lists none."""

import asyncio
from collections import defaultdict

from mypaisa_agent.core.errors import NoRatesError, NoSettingsError, RecordUnreadableError
from mypaisa_agent.domain.access import can_open, reads_asset, sharers, tabs
from mypaisa_agent.domain.asset_sheet import AssetSheet
from mypaisa_agent.domain.assets import AssetFigures, AssetFilters, AssetsPage
from mypaisa_agent.domain.home import Holding, HouseholdFigures, Reader
from mypaisa_agent.domain.kinds import Side
from mypaisa_agent.domain.members import Member, Principal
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
from mypaisa_agent.services.home import (
    HOUSEHOLD_TZ,
    NO_RATES,
    UNREADABLE,
    asker_of,
    holdings_of,
    masks,
    ordered_members,
)
from mypaisa_agent.services.masking import mask_asset, mask_assets
from mypaisa_agent.wealth.asset_page import compose_asset_page
from mypaisa_agent.wealth.isles import compose_assets_page

NO_SETTINGS = "The household has no settings to work out its growth from yet."
ENDED = frozenset({RecordStatus.MATURED, RecordStatus.CLOSED, RecordStatus.SOLD})
# What someone typed about how a figure was reached. No rule can promise that such words hold no amount ("about four
# lakh, the broker said"), and with the figure hidden they tell a viewer nothing.
TYPED = frozenset({"estimate_basis", "undated_note", "value_note"})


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


def shown_to(viewer: Member, a: AssetFigures) -> AssetFigures:
    """What a viewer's Assets are composed from (MA-396): the assets `domain/access.py` lets them see, each without the
    words someone typed about its figure. Debts stay, for Debts shows a viewer every one (the owner, 20 Dec 2026) and a
    home names the loan on it."""
    shared = sharers(a.figures.members)

    def kept(holdings: tuple[Holding, ...]) -> tuple[Holding, ...]:
        return tuple(
            h if h.spec.side is Side.DEBT else _without_typed(h)
            for h in holdings
            if h.spec.side is Side.DEBT or reads_asset(viewer, h.record, shared)
        )

    holdings, others = kept(a.figures.holdings), kept(a.others)
    ids = {h.record.record_id for h in (*holdings, *others)}
    return a.model_copy(
        update={
            "figures": a.figures.model_copy(update={"holdings": holdings}),
            "others": others,
            "history": {record_id: events for record_id, events in a.history.items() if record_id in ids},
        }
    )


def _without_typed(holding: Holding) -> Holding:
    attrs = {k: v for k, v in holding.state.attrs.items() if k not in TYPED}
    return holding.model_copy(update={"state": holding.state.model_copy(update={"attrs": attrs})})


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
        """Who asks, and what Assets is composed from: for a viewer, the records shared with them alone."""
        reader, _, seen = await self.read_home(principal)
        if seen is None:
            raise NoSettingsError(NO_SETTINGS)
        return reader, seen

    async def read_home(self, principal: Principal) -> tuple[Reader, HouseholdFigures, AssetFigures | None]:
        """Who asks, the household's figures as Home reads them, every record's for any reader, and what Assets is
        composed from for the same one; None for that while the household has no settings."""
        pid = principal.portfolio_id
        members = ordered_members(await self._members.all(pid))
        me = asker_of(principal, list(members))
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
        reader = Reader(member=me, tabs=tabs(me, members))
        household = HouseholdFigures(
            members=members,
            holdings=holdings_of(records, states, specs),
            rates=rates,
            today=self._clock.now().astimezone(HOUSEHOLD_TZ).date(),
        )
        if settings is None:
            return reader, household, None
        figures = AssetFigures(
            figures=household,
            settings=settings,
            history=history_of(records, states, events),
            others=holdings_of(records, states, specs, keep=ENDED),
        )
        return reader, household, shown_to(me, figures) if masks(reader) else figures


class AssetsService:
    def __init__(self, reader: AssetsReader, documents: DocumentStore | None = None) -> None:
        self._reader = reader
        self._documents = documents

    async def assets(self, principal: Principal, view: str, currency: Currency, filters: AssetFilters) -> AssetsPage:
        """The Assets page for `view` in `currency`, filtered, with its islands when no filter is set; a view the reader
        has no tab for is the household's (S1). Masked for a viewer."""
        reader, figures = await self._reader.read(principal)
        doc = compose_assets_page(figures, reader, view, currency, filters)
        return mask_assets(doc) if masks(reader) else doc

    async def asset(self, principal: Principal, record_id: str, currency: Currency) -> AssetSheet:
        """One asset's sheet in `currency`: any open record's, or a matured, closed or sold one's; the `missing` sheet
        for an id with no record, a deleted one (AC2), or one not shared with a viewer. Its Files section lists the kept
        files the reader may open. Masked for a viewer."""
        reader, figures = await self._reader.read(principal)
        if self._documents is None:
            doc = compose_asset_page(figures, reader, record_id, currency)
        else:
            files, links = await asyncio.gather(
                self._documents.of_record(principal.portfolio_id, record_id),
                self._documents.sources_of(principal.portfolio_id, record_id),
            )
            mine = tuple(f for f in files if can_open(reader.member, f.sent_by))
            doc = compose_asset_page(figures, reader, record_id, currency, mine, links)
        return mask_asset(doc) if masks(reader) else doc
