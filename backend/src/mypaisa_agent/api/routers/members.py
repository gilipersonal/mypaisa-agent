"""Who is signed in, and the household's members (MA-412). The route takes who is asking (`CurrentMember`) and calls
one service; it writes nothing."""

from typing import Any

from fastapi import APIRouter, status

from mypaisa_agent.api.deps import CurrentMember, MembersServiceDep
from mypaisa_agent.api.schemas.members import Members, members_out

router = APIRouter(prefix="/v1", tags=["members"])

ANSWERS: dict[int | str, dict[str, Any]] = {
    status.HTTP_401_UNAUTHORIZED: {"description": "No member is signed in (unauthenticated)"},
    status.HTTP_403_FORBIDDEN: {"description": "The member is not one of the household's (not_a_member)"},
}


@router.get("/members", summary="Who is signed in, and the household's members with their names", responses=ANSWERS)
async def members(member: CurrentMember, service: MembersServiceDep) -> Members:
    return members_out(await service.household(member))
