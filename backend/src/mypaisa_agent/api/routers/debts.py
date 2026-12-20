"""Debts' reads (MA-447): the Debts page and one debt's sheet. Each route takes who is asking (`CurrentMember`) and
calls one service; a view the member has no tab for is answered for the household, never an error (home-slice-design
S1), and an id with no debt (an asset's, a deleted record's, or none) is answered with the `missing` sheet, never a 404.
Debts are shown to everyone, viewers included (Arun, 20 Dec 2026), so neither route refuses a viewer."""

from typing import Annotated, Any

from fastapi import APIRouter, Path, Query, status

from mypaisa_agent.api.deps import CurrentMember, DebtsServiceDep
from mypaisa_agent.api.schemas.debts import DebtSheet, DebtsPage, debt_sheet_out, debts_page_out
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW
from mypaisa_agent.domain.members import ID_PATTERN
from mypaisa_agent.domain.money import Currency

router = APIRouter(prefix="/v1", tags=["debts"])

View = Annotated[str, Query(pattern=ID_PATTERN, description="`household`, or a member's id for their tab")]
InCurrency = Annotated[Currency, Query(description="The currency every figure is shown in")]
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
    "/debts",
    summary="The Debts page: the loans and cards, what is coming up and how what is owed runs off, for a view and a "
    "currency",
    response_model_exclude_none=True,
    responses=ANSWERS,
)
async def debts(
    member: CurrentMember,
    service: DebtsServiceDep,
    *,
    view: View = HOUSEHOLD_VIEW,
    currency: InCurrency = "GBP",
) -> DebtsPage:
    return debts_page_out(await service.debts(member, view, currency))


@router.get(
    "/debts/{record_id}",
    summary="One debt's sheet: a loan against its plan, or a card's statement, in a currency",
    response_model_exclude_none=True,
    responses=ANSWERS,
)
async def debt(
    member: CurrentMember, service: DebtsServiceDep, record_id: RecordId, currency: InCurrency = "GBP"
) -> DebtSheet:
    return debt_sheet_out(await service.debt(member, record_id, currency))
