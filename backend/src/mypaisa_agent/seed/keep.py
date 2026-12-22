"""Keeping a file with a record before the chat takes files (MA-148, docs/backend/files-design.md §5): the deposit slip,
say, kept with its deposit by the owner.

`python -m mypaisa_agent.seed keep --target local|dev --record ID --file PATH [--member ID] [--caption TEXT]`, run
through `scripts/seed.sh keep local|dev <record-id> <file> [--member <id>] [--caption <text>]` (and, on the laptop,
`scripts/local/stack.sh keep`). It calls the same `services/documents.py`'s `DocumentService.keep` the chat will
(MA-37), as the system (`system:migration`, `via: migration`), for the member who sent the file (`--member`, else the
household's owner): the file is checked by its bytes and its size, put into the file store once, then its `DOC#` item,
its `DOCOF#` link and their audit row are written in one transaction. No upload route is added: adding happens in the
chat (§4.10).

**Whose hand.** The targets' guards are `guards.py`'s `resolve_keep_target` (never prod, loopback on the laptop, AWS's
own on dev). Dev, and any household on the laptop that is not household-v5 (the owner's own database), are the
owner's alone: refused inside Claude Code and its agents (`CLAUDECODE` or `CLAUDE_CODE_ENTRYPOINT` set) and from
anything but an interactive terminal, as `stack.sh`'s `--owner` is. On household-v5, agents and tests keep made-up
images.

Its output is ids, a type and a size, never the file's name or anything read from it."""

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Final

from mypaisa_agent.domain.household import SeededFrom
from mypaisa_agent.domain.members import Role
from mypaisa_agent.domain.records import EventSource
from mypaisa_agent.domain.system import SystemActor
from mypaisa_agent.repositories.documents import DocumentStore
from mypaisa_agent.repositories.records import HouseholdRepository, MemberRepository, RecordRepository
from mypaisa_agent.seed.errors import SeedRefusedError
from mypaisa_agent.seed.guards import CLAUDE_MARKS, Target
from mypaisa_agent.services.documents import DocumentService

KEY: Final = "seed:keep"


class KeepRefusedError(SeedRefusedError):
    """A file this command will not keep: whose hand, the target, the household or the member. Nothing is written."""


@dataclass(frozen=True, slots=True)
class KeepPorts:
    """The documents service and what `keep` and `link` (MA-463) check first: built by `wiring.connect_keep`, or a
    test's fakes."""

    service: DocumentService
    household: HouseholdRepository
    members: MemberRepository
    records: RecordRepository
    documents: DocumentStore


@dataclass(frozen=True, slots=True)
class KeptFile:
    """A file kept: its document's id, its record, its type and its size."""

    document_id: str
    record_id: str
    mime: str
    size: int


def owners_hand(env: Mapping[str, str], *, interactive: bool) -> bool:
    """Whether this run is the owner's own: not inside Claude Code or its agents, and from an interactive terminal."""
    return interactive and not any(env.get(mark) for mark in CLAUDE_MARKS)


def refuse_unless_the_owners_hand(target: Target, env: Mapping[str, str], *, interactive: bool) -> None:
    """A `KeepRefusedError` for dev from anything but the owner's own hand, before anything is read or written."""
    if target == "dev" and not owners_hand(env, interactive=interactive):
        msg = "a file on dev is the owner's alone to keep or link: refused inside Claude Code or with no terminal"
        raise KeepRefusedError(msg)


async def keep_file(  # noqa: PLR0913 - the ports, then the file's own parts, keyword-only
    ports: KeepPorts,
    *,
    portfolio_id: str,
    record_id: str,
    content: bytes,
    name: str,
    member_id: str | None,
    caption: str | None,
    hand: bool,
) -> KeptFile:
    """Keep `content` with `record_id`, sent by `member_id` (else the household's owner), as the system. A
    `KeepRefusedError` before anything is written: no household here; a household that is not household-v5 without the
    owner's hand (`hand`); no such member, or no owner to default to. The service's own refusals follow (a file that
    is not a photo or a PDF, over 20 MB, a record not on file)."""
    household = await ports.household.get(portfolio_id)
    if household is None:
        msg = f"household {portfolio_id} is not here: seed it first"
        raise KeepRefusedError(msg)
    if household.seeded_from is not SeededFrom.HOUSEHOLD_V5 and not hand:
        msg = "this household is the owner's: its files are kept only by his own hand (stack.sh keep --owner)"
        raise KeepRefusedError(msg)
    members = await ports.members.all(portfolio_id)
    if member_id is None:
        owner = next((m for m in members if m.role is Role.OWNER), None)
        if owner is None:
            msg = f"household {portfolio_id} has no owner to keep the file for: name --member"
            raise KeepRefusedError(msg)
        member_id = owner.member_id
    elif all(m.member_id != member_id for m in members):
        msg = f"household {portfolio_id} has no member {member_id}"
        raise KeepRefusedError(msg)
    link = await ports.service.keep(
        SystemActor(portfolio_id=portfolio_id),
        record_id=record_id,
        content=content,
        name=name,
        sent_by=member_id,
        via=EventSource.MIGRATION,
        caption=caption,
    )
    return KeptFile(document_id=link.document_id, record_id=link.record_id, mime=link.mime.value, size=link.size)
