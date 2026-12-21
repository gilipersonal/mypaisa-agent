"""Every investment together (MA-459, docs/backend/investments-design.md §1.5): one read, the one Assets makes.

`AssetsReader` reads the household, refuses who may not (a stranger, and a viewer until MA-396 masks Assets), and the
wealth maths composes the page (`wealth/investments.py`). It is a read of its own, not a part of the Assets page, so the
curve of every account does not weigh on each load of the list."""

from mypaisa_agent.domain.investments import InvestmentsPage
from mypaisa_agent.domain.members import Principal
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.services.assets import AssetsReader
from mypaisa_agent.wealth.investments import compose_investments


class InvestmentsService:
    def __init__(self, reader: AssetsReader) -> None:
        self._reader = reader

    async def investments(self, principal: Principal, view: str, currency: Currency) -> InvestmentsPage:
        """Every investment in `view`, in `currency`; a view the reader has no tab for is the household's (S1)."""
        reader, figures = await self._reader.read(principal)
        return compose_investments(figures, reader, view, currency)
