"""Records are documents, history is events, figures are views (ARCHITECTURE §4.8; MA-27, MA-33).

A `Record` is one thing the household owns or owes: its kind and the kind's version, its owners with their shares,
where and in what currency it is held, how liquid it is, its status, its parent and instrument, and its attributes.
An `Event` is one dated thing that happened to it, appended and never edited; a correction is an event too. A
`RecordState` is the fold of a record's events through its kind's valuation method (`wealth/`): the figure every
screen reads, which can always be rebuilt from the events."""

from collections.abc import Sequence
from datetime import date, datetime
from decimal import Context, Decimal, Inexact, Rounded
from enum import StrEnum

from pydantic import Field, field_validator, model_validator

from mypaisa_agent.domain.base import DomainModel, DraftModel
from mypaisa_agent.domain.kinds import (
    COUNTRY_PATTERN,
    FIGURE,
    AttrValue,
    DraftValue,
    EventType,
    Liquidity,
    storable,
)
from mypaisa_agent.domain.members import ID_PATTERN
from mypaisa_agent.domain.money import Currency, Money

FULL_SHARE = Decimal(100)
# Shares are added in this context, which traps any rounding. Every share is storable and in (0, 100], so its digits
# run from the hundreds down to 1E-165, the serializer's floor (`storable`): a sum of fewer than 10**32 of them stays
# below 10**34, so its digits run from 1E+33 down to 1E-165, at most 199 of them, and it is exact.
_EXACT = Context(prec=200, traps=[Inexact, Rounded])


class RecordStatus(StrEnum):
    """`deleted` hides a record added by mistake and keeps its history (MA-309); closing one that ended is a status
    of its own. The values are §4.1's, which the web app reads."""

    OPEN = "open"
    CLOSED = "closed"
    MATURED = "matured"
    SOLD = "sold"
    DELETED = "deleted"


class EventSource(StrEnum):
    CHAT = "chat"
    INLINE_EDIT = "inline_edit"
    MIGRATION = "migration"
    IMPORT = "import"
    SYSTEM = "system"


class Owner(DomainModel):
    """A member who owns part of a record, as an exact percentage."""

    member: str = Field(pattern=ID_PATTERN)
    share_pct: Decimal = Field(gt=0, le=FULL_SHARE)

    @field_validator("share_pct")
    @classmethod
    def _storable(cls, share: Decimal) -> Decimal:
        if not storable(share):
            msg = "a share has at most 38 significant digits, in the range the table stores"
            raise ValueError(msg)
        return share


def check_owners(owners: Sequence[Owner]) -> None:
    """At least one owner, each named once, the shares exact decimals summing to exactly 100 (MA-33)."""
    if not owners:
        msg = "a record has at least one owner"
        raise ValueError(msg)
    members = [o.member for o in owners]
    if len(set(members)) != len(members):
        msg = "an owner is named once"
        raise ValueError(msg)
    total = Decimal(0)
    for owner in owners:  # added exactly: under the default 28 digits, (100, 1E-30) would round to 100
        total = _EXACT.add(total, owner.share_pct)
    if total != FULL_SHARE:
        msg = "the owners' shares add up to 100"
        raise ValueError(msg)


class Record(DomainModel):
    record_id: str = Field(pattern=ID_PATTERN)
    kind: str
    kind_version: int = Field(ge=1)
    owners: tuple[Owner, ...]
    country: str = Field(pattern=COUNTRY_PATTERN)
    ccy: Currency
    liquidity: Liquidity
    status: RecordStatus = RecordStatus.OPEN
    parent_id: str | None = Field(default=None, pattern=ID_PATTERN)
    instrument_id: str | None = Field(default=None, pattern=ID_PATTERN)
    attrs: dict[str, AttrValue] = Field(default_factory=dict[str, AttrValue])
    version: int = Field(ge=1)
    created_at: datetime
    created_by: str = Field(pattern=ID_PATTERN)

    @model_validator(mode="after")
    def _owners(self) -> Record:
        check_owners(self.owners)
        return self

    def owned_by(self, member_id: str) -> bool:
        return any(o.member == member_id for o in self.owners)


class Event(DomainModel):
    """One thing that happened to a record, numbered from 1 in the order it was recorded."""

    record_id: str = Field(pattern=ID_PATTERN)
    seq: int = Field(ge=1)
    type: EventType
    effective_date: date
    payload: dict[str, AttrValue] = Field(default_factory=dict[str, AttrValue])
    source: EventSource
    actor: str = Field(pattern=ID_PATTERN)
    document_id: str | None = Field(default=None, pattern=ID_PATTERN)
    recorded_at: datetime

    @property
    def figure(self) -> Money | None:
        """The figure this event sets, if it carries one: an opening, a checkpoint or a valuation with its `value`, or
        a correction of the figure itself."""
        value = self.payload.get(FIGURE)
        if self.type is EventType.CORRECTION and self.payload.get("field") != FIGURE:
            return None
        return value if isinstance(value, Money) else None


class RecordState(DomainModel):
    """The fold of a record's events: its figure, the day it is for, its status and attributes, and how far the fold
    has read. `figure_seq` is the event whose figure it is, or `None` while the figure is worked out from the
    attributes (a deposit's principal, before anyone values it). `opened_on` is the opening's effective date, before
    which no event is dated; `attrs_as_of` dates each attribute (every one at the opening, then the date of the event
    that last set it), so a back-dated change moves nothing (`wealth/valuation.py`)."""

    record_id: str = Field(pattern=ID_PATTERN)
    value: Money
    as_of: date
    status: RecordStatus
    attrs: dict[str, AttrValue] = Field(default_factory=dict[str, AttrValue])
    seq: int = Field(ge=1)
    figure_seq: int | None = None
    opened_on: date
    attrs_as_of: dict[str, date] = Field(default_factory=dict[str, date])


# ---------- what a caller sends ----------


class OpeningDraft(DraftModel):
    """The record's first event: the day it starts from and, where its kind needs one, its figure."""

    effective_date: date
    value: Money | None = None
    source: EventSource = EventSource.CHAT
    document_id: str | None = Field(default=None, pattern=ID_PATTERN)


class RecordDraft(DraftModel):
    """A record to register for `for_member`. With no `owners`, that member owns all of it; joint owners name their
    shares, and `for_member` is one of them. `kind_version` defaults to the kind's newest; `country` and `liquidity`
    to the kind's grouping."""

    kind: str
    kind_version: int | None = Field(default=None, ge=1)
    for_member: str = Field(pattern=ID_PATTERN)
    owners: tuple[Owner, ...] | None = None
    country: str | None = Field(default=None, pattern=COUNTRY_PATTERN)
    ccy: Currency
    liquidity: Liquidity | None = None
    parent_id: str | None = Field(default=None, pattern=ID_PATTERN)
    instrument_id: str | None = Field(default=None, pattern=ID_PATTERN)
    attrs: dict[str, DraftValue] = Field(default_factory=dict[str, DraftValue])
    opening: OpeningDraft

    @model_validator(mode="after")
    def _owners(self) -> RecordDraft:
        if self.owners is not None:
            check_owners(self.owners)
            if not any(o.member == self.for_member for o in self.owners):
                msg = "the member a record is registered for is one of its owners"
                raise ValueError(msg)
        return self

    def resolved_owners(self) -> tuple[Owner, ...]:
        return self.owners or (Owner(member=self.for_member, share_pct=FULL_SHARE),)


class EventDraft(DraftModel):
    """Something that happened to a record, or a correction of one of its figures (`type` correction, with `field`
    and `value` in the payload)."""

    type: EventType
    effective_date: date
    payload: dict[str, DraftValue] = Field(default_factory=dict[str, DraftValue])
    source: EventSource = EventSource.CHAT
    document_id: str | None = Field(default=None, pattern=ID_PATTERN)
