"""Home's reads: the Overview, What we own and owe, and the day's rates (MA-388), and Home, pick a month (MA-477).
Each route takes who is asking (`CurrentMember`) and calls one service; a view the member has no tab for is answered
for the household, never an error (home-slice-design S1)."""

from typing import Annotated, Any

from fastapi import APIRouter, Query, status

from mypaisa_agent.api.deps import (
    CurrentMember,
    HomePageServiceDep,
    OverviewServiceDep,
    OwnOweServiceDep,
    RatesServiceDep,
)
from mypaisa_agent.api.schemas.home_page import Home, home_out
from mypaisa_agent.api.schemas.wealth import Overview, OwnOwe, Rates, overview_out, own_owe_out, rates_out
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW
from mypaisa_agent.domain.members import ID_PATTERN
from mypaisa_agent.domain.money import Currency

router = APIRouter(prefix="/v1", tags=["wealth"])

View = Annotated[str, Query(pattern=ID_PATTERN, description="`household`, or a member's id for their tab")]
InCurrency = Annotated[Currency, Query(description="The currency every figure is shown in")]

type Answers = dict[int | str, dict[str, Any]]

REFUSED: Answers = {
    status.HTTP_401_UNAUTHORIZED: {"description": "No member is signed in (unauthenticated)"},
    status.HTTP_403_FORBIDDEN: {"description": "The member is not one of the household's (not_a_member)"},
}
ANSWERS: Answers = {
    **REFUSED,
    status.HTTP_503_SERVICE_UNAVAILABLE: {
        "description": "No rates are stored (no_rates), or a record cannot be read (record_unreadable)"
    },
}
RATES_ANSWERS: Answers = {
    **REFUSED,
    status.HTTP_503_SERVICE_UNAVAILABLE: {"description": "No rates are stored (no_rates)"},
}


@router.get(
    "/overview",
    summary="Home's Overview: the hero and its cards, for a view and a currency",
    response_model_exclude_none=True,
    responses=ANSWERS,
)
async def overview(
    member: CurrentMember,
    service: OverviewServiceDep,
    view: View = HOUSEHOLD_VIEW,
    currency: InCurrency = "GBP",
) -> Overview:
    return overview_out(await service.overview(member, view, currency))


@router.get(
    "/home",
    summary="Home, pick a month: total wealth, what is owed each month and what is owned, for a view and a currency",
    response_model_exclude_none=True,
    responses=ANSWERS,
)
async def home(
    member: CurrentMember,
    service: HomePageServiceDep,
    view: View = HOUSEHOLD_VIEW,
    currency: InCurrency = "GBP",
) -> Home:
    return home_out(await service.home(member, view, currency))


@router.get(
    "/own-owe",
    summary="What we own and owe, for a view and a currency",
    response_model_exclude_none=True,
    responses=ANSWERS,
)
async def own_owe(
    member: CurrentMember,
    service: OwnOweServiceDep,
    view: View = HOUSEHOLD_VIEW,
    currency: InCurrency = "GBP",
) -> OwnOwe:
    return own_owe_out(await service.own_owe(member, view, currency))


@router.get(
    "/rates",
    summary="The day's reference rates the household's figures are at",
    response_model_exclude_none=True,
    responses=RATES_ANSWERS,
)
async def rates(member: CurrentMember, service: RatesServiceDep) -> Rates:
    return rates_out(await service.rates(member))
