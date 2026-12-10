"""Who may see which record (ARCHITECTURE §4.5, Views and Isolation; MA-33). Pure: the services ask it with the
household's members in hand, and the household itself is the key every read is made under.

- An owner or an admin sees every record.
- A member sees the records they own, and those owned by a member who shares their detail.
- A viewer sees no record in detail (the household's totals come with MA-388)."""

from collections.abc import Iterable

from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.records import Record


def sharers(members: Iterable[Member]) -> frozenset[str]:
    """The members whose detail the others may see."""
    return frozenset(m.member_id for m in members if m.share_detail)


def can_see(member: Member, record: Record, shared: frozenset[str]) -> bool:
    if member.sees_everything:
        return True
    if member.role is Role.VIEWER:
        return False
    return any(o.member == member.member_id or o.member in shared for o in record.owners)
