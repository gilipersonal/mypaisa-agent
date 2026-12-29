"""Debts' reads (MA-447): the Debts page and one debt's sheet, from the household's records as Assets reads them
(MA-217).

`DebtsReader` reads what Debts is composed from exactly as `AssetsReader` does, in one go, all in the household's
partition: its members first (the asker must be one, or a `NotAMemberError`), then the day's rates, the household's
settings, every kind, every record, every record's view and every record's events at once, joined as Assets joins them
(`holdings_of`, `history_of`): the open debts are the page's, a closed one is reachable by its sheet only, and a deleted
one is in neither. No rates is a `NoRatesError`, no settings a `NoSettingsError`, an event whose record is not on file a
`RecordUnreadableError`, as on Assets.

The one difference is the owner's decision of 20 Dec 2026: Debts are shown to everyone, viewers included. So a viewer
reads what is owed in figures, where Assets are masked, and is sent no what-if that puts a member's savings into a loan
(MA-396), nor a debt's whole account number anywhere in either document (MA-499, `services/masking.py`). The wealth
maths composes the documents (`wealth/debts_page.py`: `wealth/debts.py` and `wealth/debt_sheet.py`, each with what its
drawing is drawn from, MA-496); every figure comes from it, in Decimal, and an id with no debt (an asset's, a deleted
record's, or none) is its `missing` sheet."""

import asyncio

from mypaisa_agent.core.errors import NoRatesError, NoSettingsError
from mypaisa_agent.domain.access import tabs
from mypaisa_agent.domain.assets import AssetFigures
from mypaisa_agent.domain.debt_sheet import DebtSheet
from mypaisa_agent.domain.debts import DebtsPage
from mypaisa_agent.domain.home import HouseholdFigures, Reader
from mypaisa_agent.domain.members import Principal
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.repositories.records import (
    Clock,
    HouseholdRepository,
    KindRepository,
    MemberRepository,
    RatesRepository,
    RecordRepository,
)
from mypaisa_agent.services.assets import ENDED, NO_SETTINGS, history_of
from mypaisa_agent.services.home import HOUSEHOLD_TZ, NO_RATES, asker_of, holdings_of, masks, ordered_members
from mypaisa_agent.services.masking import mask_debt
from mypaisa_agent.wealth.debts_page import compose_debt_page, compose_debts_page
from mypaisa_agent.wealth.rows import text_attr


def numbers_of(a: AssetFigures) -> frozenset[str]:
    """Every account number on record, of every record, open or closed: a debt's words may name another's."""
    held = (text_attr(h, "account_number") for h in (*a.figures.holdings, *a.others))
    return frozenset(n for n in held if n is not None)


class DebtsReader:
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
        """Who asks and what Debts is composed from. Any member of the household, a viewer too."""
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


class DebtsService:
    def __init__(self, reader: DebtsReader) -> None:
        self._reader = reader

    async def debts(self, principal: Principal, view: str, currency: Currency) -> DebtsPage:
        """The Debts page for `view` in `currency`; a view the reader has no tab for is the household's (S1)."""
        reader, figures = await self._reader.read(principal)
        doc = compose_debts_page(figures, reader, view, currency)
        return mask_debt(doc, numbers_of(figures)) if masks(reader) else doc

    async def debt(self, principal: Principal, record_id: str, currency: Currency) -> DebtSheet:
        """One debt's sheet in `currency`: any open debt's, or a closed one's; the `missing` sheet for an id with no
        debt, an asset's id, or a deleted record's."""
        reader, figures = await self._reader.read(principal)
        doc = compose_debt_page(figures, reader, record_id, currency)
        return mask_debt(doc, numbers_of(figures)) if masks(reader) else doc
