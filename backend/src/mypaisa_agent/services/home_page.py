"""Home, pick a month (MA-477, docs/backend/home-month-design.md §1): one read of the household's figures through the
`HomeReader` the Overview reads by, composed by the wealth maths (`wealth/home_page.py`).

A viewer's document is masked here, from the role the household's members give them (§3.13): every amount 0 and every
amount label on the line's scale hidden, while the shares and places stay, so the line is still drawn."""

from mypaisa_agent.domain.home_page import Home
from mypaisa_agent.domain.members import Principal
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.services.home import HomeReader, masks
from mypaisa_agent.services.masking import mask_document
from mypaisa_agent.wealth.home_page import compose_home


class HomePageService:
    def __init__(self, reader: HomeReader) -> None:
        self._reader = reader

    async def home(self, principal: Principal, view: str, currency: Currency) -> Home:
        """Home for `view` in `currency`; a view the reader has no tab for is the household's (S1)."""
        reader, figures = await self._reader.read(principal)
        doc = compose_home(figures, reader, view, currency)
        return mask_document(doc).model_copy(update={"masked": True}) if masks(reader) else doc
