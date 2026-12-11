"""Who is in a household and what each may do (ARCHITECTURE §4.5; MA-33, MA-307, MA-308).

Only the household's owner or an admin writes. Every read is decided by `can_see` (`domain/access.py`): the
household's owner and an admin see every record; a member sees their own and those of members who share their detail;
a viewer sees only those of members who share their detail.

No member or principal id starts with `system:` (`SYSTEM_PREFIX`, in any case): that prefix names the system writing on
its own account (`domain/system.py`, MA-110), so no member, and no authorizer, can pass for it."""

from datetime import datetime
from enum import StrEnum
from typing import Annotated

from pydantic import AfterValidator, Field, field_validator

from mypaisa_agent.domain.base import DomainModel

ID_PATTERN = r'^[!"$-~]{1,128}$'  # printable ASCII, no space and no '#', as a key's id is (registry/keys.py)
SYSTEM_PREFIX = "system:"  # names the system (§4.1's AuditEvent actor), never a member
MAX_DISPLAY_NAME = 100


def not_the_system(member_id: str) -> str:
    """`member_id` unchanged, or a `ValueError` if it names the system: a member id never starts with `system:`."""
    if member_id.casefold().startswith(SYSTEM_PREFIX):
        msg = f"a member id never starts with {SYSTEM_PREFIX!r}"
        raise ValueError(msg)
    return member_id


type MemberId = Annotated[str, Field(pattern=ID_PATTERN), AfterValidator(not_the_system)]


class Role(StrEnum):
    OWNER = "owner"
    ADMIN = "admin"
    MEMBER = "member"
    VIEWER = "viewer"


WRITERS = frozenset({Role.OWNER, Role.ADMIN})


class Member(DomainModel):
    """A person in one household. `share_detail` lets the other members see their records. `display_name` is the name
    the household knows them by (§4.1), written by the seed (MA-110); a member with none is stored without it, so the
    members MA-27 wrote still read back. `joined_at` is when the write service added them, with its time zone
    (§4.1, MA-388): the household's members are ordered by it, then by id; a member written before MA-388 has none."""

    member_id: MemberId
    role: Role
    share_detail: bool = False
    display_name: str | None = Field(default=None, min_length=1, max_length=MAX_DISPLAY_NAME)
    joined_at: datetime | None = None

    @field_validator("joined_at")
    @classmethod
    def _with_its_time_zone(cls, joined_at: datetime | None) -> datetime | None:
        if joined_at is not None and (joined_at.tzinfo is None or joined_at.utcoffset() is None):
            msg = "joined_at carries its time zone"
            raise ValueError(msg)
        return joined_at

    @property
    def writes(self) -> bool:
        return self.role in WRITERS

    @property
    def sees_everything(self) -> bool:
        return self.role in WRITERS


class Principal(DomainModel):
    """Who is asking, as the authorizer vouches for them: a member id in one household. Their role is never taken from
    the caller; the services read it from the household's members. No authorizer can vouch for a member named as the
    system: its id never starts with `system:`."""

    portfolio_id: str = Field(pattern=ID_PATTERN)
    member_id: MemberId
