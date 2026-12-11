"""What an audit row says about a change to the records (ARCHITECTURE §4.6). The chain's own fields (ts, seq,
prev_hash, hash, schema_version) are written by the unit of work around it.

Minimal on purpose: it holds what MA-27 and MA-110 write. MA-27 creates and updates records and kinds. Built (MA-110):
the seed writes through the write service (`services/records.py`) as the system actor (`system:migration`,
`domain/system.py`): its member writes carry `entity: member`, its household's settings `entity: household`, and every
row it writes `via: migration`. MA-388 adds `entity: rates`, for the day's rates the seed writes through the write
service's `set_rates`, as part of what the seed adds. Planned (MA-28): MA-28 completes the audit model: every `via`
of §4.1, the actions and entities beyond what the seed adds (MA-110), and the reading of rows back for the Audit screen
and `get_audit`."""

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
    MEMBER = "member"
    HOUSEHOLD = "household"
    RATES = "rates"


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
