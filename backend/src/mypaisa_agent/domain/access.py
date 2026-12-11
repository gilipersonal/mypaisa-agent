"""Who may see which record (ARCHITECTURE §4.5, Views and Isolation; MA-33). Pure: the services ask it with the
household's members in hand, and the household itself is the key every read is made under.

- The household's owner or an admin sees every record.
- A member sees the records they own, and those owned by a member who shares their detail.
- A viewer sees the records owned by a member who shares their detail, and nothing else: not even a record the viewer
  owns, unless the viewer shares too (§4.5: "Read the household overview and whatever members share; nothing else").

Masking a viewer's figures is §11's, done at the API and on the screens (MA-388 on), not here: this rule decides only
which records a reader may see at all. The household's totals come with MA-388."""

from collections.abc import Iterable

from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.records import Record


def sharers(members: Iterable[Member]) -> frozenset[str]:
    """The members whose detail the others may see."""
    return frozenset(m.member_id for m in members if m.share_detail)


def can_see(member: Member, record: Record, shared: frozenset[str]) -> bool:
    if member.sees_everything:
        return True
    if any(o.member in shared for o in record.owners):
        return True
    return member.role is not Role.VIEWER and record.owned_by(member.member_id)
