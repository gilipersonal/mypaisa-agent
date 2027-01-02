"""An asset's page (MA-489, MA-491, MA-503): its sheet (`asset_sheet.py`) with its two tags, its picture and what it is
(`what.py`). The one composer `GET /v1/assets/{id}` reads. Pure: imports only the domain and the rest of the wealth
maths."""

from collections.abc import Sequence

from mypaisa_agent.domain.asset_sheet import AssetSheet
from mypaisa_agent.domain.assets import AssetFigures, SheetTrail
from mypaisa_agent.domain.documents import DocumentLink
from mypaisa_agent.domain.home import Reader
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.sources import SourceLink
from mypaisa_agent.wealth.asset_sheet import missing_sheet, read_sheet, sheet_of
from mypaisa_agent.wealth.pictures import View, picture_of
from mypaisa_agent.wealth.tags import tags_of
from mypaisa_agent.wealth.trail_sheet import TRY_TITLE, Read
from mypaisa_agent.wealth.what import form_of, what_of


def compose_asset_page(  # noqa: PLR0913, PLR0917 - as compose_asset's
    a: AssetFigures,
    reader: Reader,
    record_id: str,
    currency: Currency,
    files: Sequence[DocumentLink] = (),
    links: Sequence[SourceLink] = (),
) -> AssetSheet:
    """`compose_asset`'s sheet with `tags`, `picture`, the What if as the picture draws it, and what it is and where;
    the missing sheet as it is."""
    s = read_sheet(a, reader, record_id, currency, files, links)
    if s is None:
        return missing_sheet(record_id, currency, reader.member.writes)
    sheet, events = sheet_of(s), a.history.get(record_id, ())
    made = picture_of(View(s, Read(s.h, s.holding, events, s.growth, s.sources, s.admin), sheet))
    trail = sheet.trail
    if made is not None and made.what_if is not None:  # a flat has one and no gain on record, so no trail of its own
        trail = (trail or SheetTrail(title=TRY_TITLE)).model_copy(update={"what_if": made.what_if})
    picture = None if made is None else made.picture
    return sheet.model_copy(
        update={
            "tags": tags_of(s.holding, s.today),
            "picture": picture,
            "trail": trail,
            "what": what_of(s.holding),
            "where": s.holding.record.country,
            "form": form_of(s.holding),
        }
    )
