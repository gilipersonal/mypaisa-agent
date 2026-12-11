"""Who is signed in, and the household's members (MA-412, home-slice-design section 13).

`MembersService` answers the asker and the household's members, in Home's order (`ordered_members`) and with Home's
refusal (`asker_of`: a stranger is a `NotAMemberError`, 403). A viewer is answered with themselves alone, as a viewer's
Home has no member tabs. It reads the members port and writes nothing."""

from dataclasses import dataclass

from mypaisa_agent.domain.members import Member, Principal, Role
from mypaisa_agent.repositories.records import MemberRepository
from mypaisa_agent.services.home import asker_of, ordered_members


@dataclass(frozen=True, slots=True)
class Household:
    """The asker, and the members they may see named, in Home's order."""

    me: Member
    members: tuple[Member, ...]


class MembersService:
    def __init__(self, *, members: MemberRepository) -> None:
        self._members = members

    async def household(self, principal: Principal) -> Household:
        everyone = await self._members.all(principal.portfolio_id)
        me = asker_of(principal, everyone)
        if me.role is Role.VIEWER:
            return Household(me=me, members=(me,))
        return Household(me=me, members=ordered_members(everyone))
