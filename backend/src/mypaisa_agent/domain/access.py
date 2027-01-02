"""Who may see which record (ARCHITECTURE §4.5, Views and Isolation; MA-33). Pure: the services ask it with the
household's members in hand, and the household itself is the key every read is made under.

- The household's owner or an admin sees every record.
- A member sees the records they own, and those owned by a member who shares their detail.
- A viewer sees the records owned by a member who shares their detail, and nothing else: not even a record the viewer
  owns, unless the viewer shares too (§4.5: "Read the household overview and whatever members share; nothing else").

Masking a viewer's figures is §11's, done at the API and on the screens (MA-388 on), not here: this rule decides only
which records a reader may see at all. The household's totals come with MA-388.

What Assets opens is wider for a member (`reads_asset`): every open record of the household's, shared or not (Arun, 11
Dec 2026, MA-217 Q2), and for a viewer only what `can_see` allows (MA-396). Whatever names a record on another page, and
so leads to its sheet, asks the same: a payout still to come on Home, and the home a loan is on.

The tabs a reader has on Home (§4.5, Views; MA-388): the household's owner or an admin has a tab for every member who is
not a viewer; a member has their own, then one for each other non-viewer who shares detail; a viewer one for each
non-viewer who shares detail. Viewers never have a tab. The household view is everyone's, and is no tab.

Who opens a kept file (§4.5, §4.6; MA-148, docs/backend/files-design.md §1 item 4): the household's owner or an admin
any file, a member only the files they sent, a viewer none (`can_open`). A file the reader may not open is not listed
on a sheet, and opening it is answered as if it did not exist."""

from collections.abc import Iterable, Sequence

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


def reads_asset(reader: Member, record: Record, shared: frozenset[str]) -> bool:
    """Whether `GET /v1/assets` opens the record for `reader`: any for a member, a viewer's by `can_see`."""
    return reader.role is not Role.VIEWER or can_see(reader, record, shared)


def tabs(reader: Member, members: Sequence[Member]) -> tuple[str, ...]:
    """The member ids `reader` has a tab for, in `members` order: the owner or an admin, every member who is not a
    viewer; a member, themself and each other non-viewer who shares detail; a viewer, each non-viewer who shares
    detail."""

    def has_tab(member: Member) -> bool:
        if member.role is Role.VIEWER:
            return False
        if reader.sees_everything or member.share_detail:
            return True
        return reader.role is not Role.VIEWER and member.member_id == reader.member_id

    return tuple(m.member_id for m in members if has_tab(m))


def can_open(reader: Member, sent_by: str) -> bool:
    """Whether `reader` may open a file `sent_by` sent: the owner or an admin any, a member their own, a viewer none."""
    if reader.sees_everything:
        return True
    return reader.role is Role.MEMBER and reader.member_id == sent_by
