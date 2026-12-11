"""Who is signed in, and the household's members, on the wire (MA-412, GET /v1/members). A member's name is the one
the household knows them by (`display_name`), or their id where they have none."""

from typing import Literal

from pydantic import BaseModel, ConfigDict

from mypaisa_agent.domain.members import Member
from mypaisa_agent.services.members import Household


class MemberOut(BaseModel):
    model_config = ConfigDict(frozen=True)

    id: str
    name: str
    role: Literal["owner", "admin", "member", "viewer"]


class Members(BaseModel):
    """The signed-in member's id, and the household's members in Home's order (a viewer: themselves alone)."""

    model_config = ConfigDict(frozen=True)

    me: str
    members: list[MemberOut]


def member_out(member: Member) -> MemberOut:
    return MemberOut(id=member.member_id, name=member.display_name or member.member_id, role=member.role.value)


def members_out(household: Household) -> Members:
    return Members(me=household.me.member_id, members=[member_out(m) for m in household.members])
