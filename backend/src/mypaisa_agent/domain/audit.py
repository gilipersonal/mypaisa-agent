"""What an audit row says about a change to the records (ARCHITECTURE §4.6). The chain's own fields (ts, seq,
prev_hash, hash, schema_version) are written by the unit of work around it.

Minimal on purpose: it holds what MA-27 writes, creating and updating records and kinds. Planned (MA-110): MA-110 adds
what the seed needs to the write service: the system actor (`system:migration`), a member write whose audit rows carry
`entity: member`, and `via: migration` on the kinds and records it writes. Planned (MA-28): MA-28 completes the audit
model: every `via` of §4.1, the actions and entities beyond what the seed adds (MA-110), and the reading of rows back
for the Audit screen and `get_audit`."""

from enum import StrEnum

from pydantic import Field

from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.kinds import AttrValue
from mypaisa_agent.domain.members import ID_PATTERN
from mypaisa_agent.domain.records import EventSource


class AuditAction(StrEnum):
    CREATE = "create"
    UPDATE = "update"


class AuditEntity(StrEnum):
    RECORD = "record"
    KIND = "kind"


class AuditEvent(DomainModel):
    actor: str = Field(pattern=ID_PATTERN)
    via: EventSource
    action: AuditAction
    entity: AuditEntity
    entity_id: str = Field(pattern=ID_PATTERN)
    before: dict[str, AttrValue] | None = None
    after: dict[str, AttrValue] | None = None
    run_id: str | None = None
    document_id: str | None = Field(default=None, pattern=ID_PATTERN)
