"""What an audit row says about a change to the records (ARCHITECTURE §4.6). The chain's own fields (ts, seq,
prev_hash, hash, schema_version) are written by the unit of work around it.

Minimal on purpose: it holds what MA-27 and MA-110 write. MA-27 creates and updates records and kinds. Built (MA-110):
the seed writes through the write service (`services/records.py`) as the system actor (`system:migration`,
`domain/system.py`): its member writes carry `entity: member`, its household's settings `entity: household`, and every
row it writes `via: migration`. MA-388 adds `entity: rates`, for the day's rates the seed writes through the write
service's `set_rates`, as part of what the seed adds. Planned (MA-28): MA-28 completes the audit model: every `via`
of §4.1, the actions and entities beyond what the seed adds (MA-110), and the reading of rows back for the Audit screen
and `get_audit`.

Sign-in's rows (MA-75, MA-185, MA-172, MA-416; docs/backend/auth-design.md §5.7): a member's `link`, `sign_in`,
`sign_out`, `end_sessions` and `passkey_add`, each with `entity: member` and the member's id, on the household's
chain. Their `via` is how the member came: `claim`, `google` or `passkey` (`AuthVia`). These are not sources of a
record's event, so they are their own enum beside `EventSource`, never added to it: a member's record write can never
claim to come from Google. MA-28 makes them part of the audit model it completes. A row's `before` and `after` hold the
provider and the first 8 hex characters of a session or credential hash, never a token, nonce, challenge, email, sub or
public key.

A kept file's rows (MA-148, docs/backend/files-design.md §3): `entity: document` with the document's id. Keeping it is
`create`, holding the document's fields and the record it is kept with; keeping it with another record is `link`;
opening it is `open`, holding when its link expires, `via: sheet` (`OpenVia`) when it is shown in the app's viewer
and `via: download` when it is saved from there, a second opening of its own (MA-148, decision.md, the pick). A row
never holds the file's bytes or its link. `OpenVia` is its own enum, as `AuthVia` is: opening a file is no source of a
record's event."""

from enum import StrEnum

from pydantic import Field

from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.kinds import AttrValue
from mypaisa_agent.domain.members import ID_PATTERN
from mypaisa_agent.domain.records import EventSource


class AuditAction(StrEnum):
    CREATE = "create"
    UPDATE = "update"
    LINK = "link"
    SIGN_IN = "sign_in"
    SIGN_OUT = "sign_out"
    END_SESSIONS = "end_sessions"
    PASSKEY_ADD = "passkey_add"
    OPEN = "open"


class AuthVia(StrEnum):
    """How a member came to a sign-in row (§5.7): by a claim link, by Google, or by a passkey."""

    CLAIM = "claim"
    GOOGLE = "google"
    PASSKEY = "passkey"


class OpenVia(StrEnum):
    """How a member opened a kept file (MA-148): shown in the viewer over a record's sheet, or downloaded from there,
    each its own opening and its own row. The Audit screen's Files view is MA-149's."""

    SHEET = "sheet"
    DOWNLOAD = "download"


# a record's source for a change to the records; how they came for sign-in; where a file was opened from
type AuditVia = EventSource | AuthVia | OpenVia


class AuditEntity(StrEnum):
    RECORD = "record"
    KIND = "kind"
    MEMBER = "member"
    HOUSEHOLD = "household"
    RATES = "rates"
    DOCUMENT = "document"


class AuditEvent(DomainModel):
    actor: str = Field(pattern=ID_PATTERN)
    via: AuditVia
    action: AuditAction
    entity: AuditEntity
    entity_id: str = Field(pattern=ID_PATTERN)
    before: dict[str, AttrValue] | None = None
    after: dict[str, AttrValue] | None = None
    run_id: str | None = None
    document_id: str | None = Field(default=None, pattern=ID_PATTERN)
