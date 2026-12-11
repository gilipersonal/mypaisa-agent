"""The system writing on its own account (ARCHITECTURE §4.1's AuditEvent actor, MA-110).

Today only the seed does, as `system:migration` with `via: migration`. The system is never a member: no member or
principal id starts with `system:` (`domain/members.py`); the api never imports this module (import-linter), nor names
`SystemActor` or `Writer` at all (an AST walk in `tests/unit/test_layer_contracts.py`); and a member's write never
claims `migration` or `system` as its source (`services/records.py`)."""

from typing import Literal

from pydantic import Field

from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.members import ID_PATTERN, SYSTEM_PREFIX, Principal
from mypaisa_agent.domain.records import EventSource


class SystemActor(DomainModel):
    """The system, writing into one household for one job. The only job today is the seed's migration."""

    portfolio_id: str = Field(pattern=ID_PATTERN)
    job: Literal["migration"] = "migration"

    @property
    def actor_id(self) -> str:
        """The audit row's actor, and a written record's `created_by` and event's `actor`: `system:migration`."""
        return SYSTEM_PREFIX + self.job

    @property
    def via(self) -> EventSource:
        """The source every draft the system writes must say."""
        return EventSource.MIGRATION


type Writer = Principal | SystemActor
