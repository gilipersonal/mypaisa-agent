"""Who is in a household and what each may do (ARCHITECTURE §4.5; MA-33, MA-307, MA-308).

Only the household's owner or an admin writes. Every read is decided by `can_see` (`domain/access.py`): the
household's owner and an admin see every record; a member sees their own and those of members who share their detail;
a viewer sees only those of members who share their detail.

No member or principal id starts with `system:` (`SYSTEM_PREFIX`, in any case): that prefix names the system writing on
its own account (`domain/system.py`, MA-110), so no member, and no authorizer, can pass for it.

Since MA-75 and MA-416 (docs/backend/auth-design.md §5.2) a member also carries their sign-in: a `status` (active,
paused or left), the `session_epoch` before which every session of theirs has ended, and their links (a Google or Apple
sub, the Cognito username made from it, when they were linked, and the handle their passkeys are made under). Each is
optional, so a member written before reads back active, with no epoch and no links."""

from datetime import datetime
from enum import StrEnum
from typing import Annotated

from pydantic import AfterValidator, Field, field_validator, model_validator

from mypaisa_agent.domain.base import DomainModel

ID_PATTERN = r'^[!"$-~]{1,128}$'  # printable ASCII, no space and no '#', as a key's id is (registry/keys.py)
SYSTEM_PREFIX = "system:"  # names the system (§4.1's AuditEvent actor), never a member
MAX_DISPLAY_NAME = 100

# A provider's subject (Google's or Apple's `sub`): printable ASCII with no space, no '#' (a key's separator, since it
# is part of `IDENTITY#<issuer>#<sub>`) and no '|' (the broker's separator, identity/broker.py), 1 to 255 characters.
SUBJECT_PATTERN = r"^[\x21\x22\x24-\x7b\x7d\x7e]{1,255}$"
# A Cognito username (auth-design §3.2 step 7): `g_` and 32 hex characters for a Google-first person; `a_` for an
# Apple-first one, once MA-419 brings Apple (§9). Opaque: it names no one.
COGNITO_USERNAME_PATTERN = r"^[ga]_[0-9a-f]{32}$"
# A member's WebAuthn user handle (§3.3): 32 random bytes, as the 43 characters of their unpadded base64url, as the
# browser's `user.id` and `userHandle` carry it. Never their id or address.
WEBAUTHN_HANDLE_PATTERN = r"^[A-Za-z0-9_-]{43}$"


def aware(moment: datetime) -> datetime:
    """`moment` unchanged, or a `ValueError` if it carries no time zone."""
    if moment.tzinfo is None or moment.utcoffset() is None:
        msg = "a time carries its time zone"
        raise ValueError(msg)
    return moment


type Instant = Annotated[datetime, AfterValidator(aware)]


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


class MemberStatus(StrEnum):
    """Whether a member may sign in (auth-design §3.1 step 7, §3.5 step 3): `active` may; `paused` is refused with
    `paused` (the owner pauses, MA-102); `left` is refused as if never linked (leaving is MA-172's later part)."""

    ACTIVE = "active"
    PAUSED = "paused"
    LEFT = "left"


class Member(DomainModel):
    """A person in one household. `share_detail` lets the other members see their records. `display_name` is the name
    the household knows them by (§4.1), written by the seed (MA-110); a member with none is stored without it, so the
    members MA-27 wrote still read back. `joined_at` is when the write service added them, with its time zone
    (§4.1, MA-388): the household's members are ordered by it, then by id; a member written before MA-388 has none.

    Sign-in (auth-design §5.2): `status` defaults to active. A session made before `session_epoch` has ended (signing
    out everywhere moves it, §3.7). A member's link is whole or absent: a Google or Apple sub comes with the Cognito
    username made from it and `linked_at`, all set together by a claim (MA-416). `webauthn_handle` is made with their
    first passkey (§3.3)."""

    member_id: MemberId
    role: Role
    share_detail: bool = False
    display_name: str | None = Field(default=None, min_length=1, max_length=MAX_DISPLAY_NAME)
    joined_at: datetime | None = None
    status: MemberStatus = MemberStatus.ACTIVE
    session_epoch: Instant | None = None
    google_sub: str | None = Field(default=None, pattern=SUBJECT_PATTERN)
    apple_sub: str | None = Field(default=None, pattern=SUBJECT_PATTERN)
    cognito_username: str | None = Field(default=None, pattern=COGNITO_USERNAME_PATTERN)
    webauthn_handle: str | None = Field(default=None, pattern=WEBAUTHN_HANDLE_PATTERN)
    linked_at: Instant | None = None

    @field_validator("joined_at")
    @classmethod
    def _with_its_time_zone(cls, joined_at: datetime | None) -> datetime | None:
        if joined_at is not None and (joined_at.tzinfo is None or joined_at.utcoffset() is None):
            msg = "joined_at carries its time zone"
            raise ValueError(msg)
        return joined_at

    @model_validator(mode="after")
    def _link_is_whole(self) -> Member:
        parts = (self.linked, self.cognito_username is not None, self.linked_at is not None)
        if any(parts) and not all(parts):
            msg = "a member's link is whole: a Google or Apple sub, its Cognito username and linked_at come together"
            raise ValueError(msg)
        return self

    @property
    def writes(self) -> bool:
        return self.role in WRITERS

    @property
    def sees_everything(self) -> bool:
        return self.role in WRITERS

    @property
    def linked(self) -> bool:
        """Whether a Google or Apple account is linked to them: an unlinked member cannot sign in (§3.1 step 7)."""
        return self.google_sub is not None or self.apple_sub is not None


class Principal(DomainModel):
    """Who is asking, as the authorizer vouches for them: a member id in one household. Their role is never taken from
    the caller; the services read it from the household's members. No authorizer can vouch for a member named as the
    system: its id never starts with `system:`."""

    portfolio_id: str = Field(pattern=ID_PATTERN)
    member_id: MemberId
