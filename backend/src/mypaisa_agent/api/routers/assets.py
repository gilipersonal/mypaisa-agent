"""Assets' reads (MA-217): the Assets page and one asset's sheet. Each route takes who is asking (`CurrentMember`) and
calls one service; a view the member has no tab for is answered for the household, never an error (home-slice-design
S1), and an id with no record, or a deleted one, is answered with the `missing` sheet, never a 404 (AC2). A viewer reads
both masked, and only of the records a member shares with them: any other id is that same `missing` sheet (MA-396)."""

from typing import Annotated, Any, Literal

from fastapi import APIRouter, Path, Query, status

from mypaisa_agent.api.deps import AssetsServiceDep, CurrentMember
from mypaisa_agent.api.schemas.assets import AssetsPage, RecordSheet, assets_page_out, record_sheet_out
from mypaisa_agent.domain.assets import AssetFilters
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW
from mypaisa_agent.domain.members import ID_PATTERN
from mypaisa_agent.domain.money import Currency

router = APIRouter(prefix="/v1", tags=["assets"])

View = Annotated[str, Query(pattern=ID_PATTERN, description="`household`, or a member's id for their tab")]
InCurrency = Annotated[Currency, Query(description="The currency every figure is shown in")]
Kind = Annotated[
    Literal["all", "property", "pensions", "investments", "deposits", "cash"],
    Query(description="One kind's page of its own, or `all`"),
]
Country = Annotated[Literal["all", "UK", "IN"], Query(description="The records held in one country, or `all`")]
Matures = Annotated[
    Literal["any", "year", "five", "later", "none"],
    Query(description="When a record matures or unlocks: within a year, in one to five, after five, or never"),
]
RecordId = Annotated[str, Path(pattern=ID_PATTERN, description="The record's id")]

type Answers = dict[int | str, dict[str, Any]]

ANSWERS: Answers = {
    status.HTTP_401_UNAUTHORIZED: {"description": "No member is signed in (unauthenticated)"},
    status.HTTP_403_FORBIDDEN: {"description": "The member is not one of the household's (not_a_member)"},
    status.HTTP_503_SERVICE_UNAVAILABLE: {
        "description": "No rates are stored (no_rates), no settings are (no_settings), or a record cannot be read "
        "(record_unreadable)"
    },
}


@router.get(
    "/assets",
    summary="The Assets page: the records by kind, the filters and the summary, for a view and a currency",
    response_model_exclude_none=True,
    responses=ANSWERS,
)
async def assets(  # noqa: PLR0913 - the page's own query
    member: CurrentMember,
    service: AssetsServiceDep,
    *,
    view: View = HOUSEHOLD_VIEW,
    currency: InCurrency = "GBP",
    kind: Kind = "all",
    country: Country = "all",
    matures: Matures = "any",
) -> AssetsPage:
    filters = AssetFilters(kind=kind, country=country, matures=matures)
    return assets_page_out(await service.assets(member, view, currency, filters))


@router.get(
    "/assets/{record_id}",
    summary="One asset's sheet, with its XIRR and how it was worked out, in a currency",
    response_model_exclude_none=True,
    responses=ANSWERS,
)
async def asset(
    member: CurrentMember, service: AssetsServiceDep, record_id: RecordId, currency: InCurrency = "GBP"
) -> RecordSheet:
    return record_sheet_out(await service.asset(member, record_id, currency))
