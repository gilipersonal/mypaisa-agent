"""The Debts page and a debt's own page, with what their drawings are drawn from (MA-496): today's composers
(`debts.py`, `debt_sheet.py`), called unchanged, and `drawn` beside what they made, read from it. The two composers
`GET /v1/debts` and `GET /v1/debts/{id}` read. Pure: imports only the domain and the rest of the wealth maths."""

from mypaisa_agent.domain.assets import AssetFigures
from mypaisa_agent.domain.debt_sheet import DebtSheet
from mypaisa_agent.domain.debts import DebtsPage
from mypaisa_agent.domain.home import Reader
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.wealth.debt_drawn import debts_drawn
from mypaisa_agent.wealth.debt_sheet import compose_debt
from mypaisa_agent.wealth.debt_sheet_drawn import debt_drawn
from mypaisa_agent.wealth.debts import compose_debts


def compose_debts_page(a: AssetFigures, reader: Reader, view: str, currency: Currency) -> DebtsPage:
    """`compose_debts`' page with `drawn`; without it while the view has no debt."""
    doc = compose_debts(a, reader, view, currency)
    return doc.model_copy(update={"drawn": debts_drawn(a, reader, view, currency, doc)})


def compose_debt_page(a: AssetFigures, reader: Reader, record_id: str, currency: Currency) -> DebtSheet:
    """`compose_debt`'s sheet with `drawn`; the missing sheet as it is."""
    sheet = compose_debt(a, reader, record_id, currency)
    return sheet.model_copy(update={"drawn": debt_drawn(a, record_id, sheet)})
