"""Who is in a household and what each may do (ARCHITECTURE §4.5; MA-33, MA-307, MA-308).

Only the household's owner or an admin writes. Every read is decided by `can_see` (`domain/access.py`): the
household's owner and an admin see every record; a member sees their own and those of members who share their detail;
a viewer sees only those of members who share their detail."""

from enum import StrEnum

from pydantic import Field

from mypaisa_agent.domain.base import DomainModel

ID_PATTERN = r'^[!"$-~]{1,128}$'  # printable ASCII, no space and no '#', as a key's id is (registry/keys.py)


class Role(StrEnum):
    OWNER = "owner"
    ADMIN = "admin"
    MEMBER = "member"
    VIEWER = "viewer"


WRITERS = frozenset({Role.OWNER, Role.ADMIN})


class Member(DomainModel):
    """A person in one household. `share_detail` lets the other members see their records."""

    member_id: str = Field(pattern=ID_PATTERN)
    role: Role
    share_detail: bool = False

    @property
    def writes(self) -> bool:
        return self.role in WRITERS

    @property
    def sees_everything(self) -> bool:
        return self.role in WRITERS


class Principal(DomainModel):
    """Who is asking, as the authorizer vouches for them: a member id in one household. Their role is never taken from
    the caller; the services read it from the household's members."""

    portfolio_id: str = Field(pattern=ID_PATTERN)
    member_id: str = Field(pattern=ID_PATTERN)
