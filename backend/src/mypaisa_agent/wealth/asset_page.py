"""An asset's page (MA-489, MA-491): its sheet (`asset_sheet.py`) with its two tags and its picture. The one composer
`GET /v1/assets/{id}` reads. Pure: imports only the domain and the rest of the wealth maths."""

from collections.abc import Sequence

from mypaisa_agent.domain.asset_sheet import AssetSheet
from mypaisa_agent.domain.assets import AssetFigures, SheetTrail
from mypaisa_agent.domain.documents import DocumentLink
from mypaisa_agent.domain.home import Reader
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.sources import SourceLink
from mypaisa_agent.wealth.asset_sheet import Sheet, asset_of, compose_asset
from mypaisa_agent.wealth.pictures import View, picture_of
from mypaisa_agent.wealth.returns import growth_of
from mypaisa_agent.wealth.tags import tags_of
from mypaisa_agent.wealth.trail_sheet import TRY_TITLE, Read


def compose_asset_page(  # noqa: PLR0913, PLR0917 - as compose_asset's
    a: AssetFigures,
    reader: Reader,
    record_id: str,
    currency: Currency,
    files: Sequence[DocumentLink] = (),
    links: Sequence[SourceLink] = (),
) -> AssetSheet:
    """`compose_asset`'s sheet with `tags`, `picture` and the What if as the picture draws it; the missing sheet as it
    is."""
    sheet = compose_asset(a, reader, record_id, currency, files, links)
    holding = asset_of(a, record_id)
    if holding is None:
        return sheet
    events = a.history.get(record_id, ())
    s = Sheet(a, reader, holding, currency, growth_of(holding, events, a.settings), tuple(files), tuple(links))
    made = picture_of(View(s, Read(s.h, holding, events, s.growth, s.sources, s.admin), sheet))
    trail = sheet.trail
    if made is not None and made.what_if is not None:  # a flat has one and no gain on record, so no trail of its own
        trail = (trail or SheetTrail(title=TRY_TITLE)).model_copy(update={"what_if": made.what_if})
    picture = None if made is None else made.picture
    return sheet.model_copy(update={"tags": tags_of(holding), "picture": picture, "trail": trail})
