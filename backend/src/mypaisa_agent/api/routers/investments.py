"""Every investment together (MA-459): the curve, the combined return and each account, for a view and a currency. As
Assets' own routes: the member who asks, one service, a view the member has no tab for answered for the household, and a
viewer refused until MA-396 masks Assets."""

from typing import Annotated

from fastapi import APIRouter, Depends

from mypaisa_agent.api.deps import AssetsReaderDep, CurrentMember
from mypaisa_agent.api.routers.assets import ANSWERS, InCurrency, View
from mypaisa_agent.api.schemas.investments import InvestmentsPage, investments_page_out
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW
from mypaisa_agent.services.investments import InvestmentsService

router = APIRouter(prefix="/v1", tags=["investments"])


def get_investments_service(reader: AssetsReaderDep) -> InvestmentsService:
    return InvestmentsService(reader)


InvestmentsServiceDep = Annotated[InvestmentsService, Depends(get_investments_service)]


@router.get(
    "/investments",
    summary="Every investment together: the curve of the balances on record, the combined return and each account",
    response_model_exclude_none=True,
    responses=ANSWERS,
)
async def investments(
    member: CurrentMember,
    service: InvestmentsServiceDep,
    *,
    view: View = HOUSEHOLD_VIEW,
    currency: InCurrency = "GBP",
) -> InvestmentsPage:
    return investments_page_out(await service.investments(member, view, currency))
