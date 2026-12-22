"""Which figures a kept file gave (MA-463, docs/backend/files-design.md §12): the link from a file back to the payments,
balances and details of a record that were read from it. Pure: no I/O.

A `SourceLink` is written once, when a kept file is tied to figures already on record, and never changed: the
record, the file, when, and what it gave (`Gave`), each named as a correction names it: `event.<seq>` for a payment or
a balance, a field's name (`principal`, `rate`) for a detail. The events themselves stay as they were written. A file
may give many figures, a figure may come from several files, and a second link of the same file adds to the first.

`top` and `height` are where on a photo the figure is read, as parts of its height, so the picture can be opened with
that line lit; a figure with no place on it (a PDF, or nobody said) has neither. A link holds no amount and no words
read from the file. Its id is worked out from what it says (`source_id_for`), so writing the same link again finds
it."""

import hashlib
from decimal import Decimal
from typing import Final, Self

from pydantic import Field, field_validator, model_validator

from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.kinds import FIGURE
from mypaisa_agent.domain.members import ID_PATTERN, Instant

MOST_GIVEN: Final = 200  # figures one link names
SOURCE_ID_HEX: Final = 16
EVENT: Final = "event."
WHAT_PATTERN: Final = r"^(event\.[1-9][0-9]{0,8}|[a-z][a-z0-9_]{0,63})$"
PLACES: Final = Decimal("0.0001")


def event_name(seq: int) -> str:
    """How a payment or a balance is named: by the event that added it."""
    return f"{EVENT}{seq}"


def event_seq(what: str) -> int | None:
    """The `seq` an entry's name says, or `None` for a field's name."""
    return int(what.removeprefix(EVENT)) if what.startswith(EVENT) else None


class Gave(DomainModel):
    """One figure a file gave, and where on the photo it is read."""

    what: str = Field(pattern=WHAT_PATTERN)
    top: Decimal | None = Field(default=None, ge=0, lt=1)
    height: Decimal | None = Field(default=None, gt=0, le=1)

    @field_validator("top", "height")
    @classmethod
    def _to_four_places(cls, value: Decimal | None) -> Decimal | None:
        return None if value is None else value.quantize(PLACES)

    @model_validator(mode="after")
    def _a_place_or_none(self) -> Self:
        if (self.top is None) != (self.height is None):
            msg = "a figure's place on a photo is its top and its height, or neither"
            raise ValueError(msg)
        if self.top is not None and self.height is not None and self.top + self.height > 1:
            msg = "a figure's place is on the photo"
            raise ValueError(msg)
        if self.what == FIGURE:
            msg = "a balance is named by its event, never as the record's figure"
            raise ValueError(msg)
        return self


def source_id_for(record_id: str, document_id: str, gave: tuple[Gave, ...]) -> str:
    """The link's id, from what it says, whatever order its figures came in."""
    said = "\x1f".join(sorted(f"{g.what}@{g.top}+{g.height}" for g in gave))
    return hashlib.sha256(f"{record_id}\x1f{document_id}\x1f{said}".encode()).hexdigest()[:SOURCE_ID_HEX]


class SourceLink(DomainModel):
    """What one kept file gave one record. Written once, with its audit row."""

    source_id: str = Field(pattern=ID_PATTERN)
    record_id: str = Field(pattern=ID_PATTERN)
    document_id: str = Field(pattern=ID_PATTERN)
    linked_at: Instant
    gave: tuple[Gave, ...] = Field(min_length=1, max_length=MOST_GIVEN)

    @classmethod
    def of(cls, record_id: str, document_id: str, linked_at: Instant, gave: tuple[Gave, ...]) -> SourceLink:
        return cls(
            source_id=source_id_for(record_id, document_id, gave),
            record_id=record_id,
            document_id=document_id,
            linked_at=linked_at,
            gave=gave,
        )

    @model_validator(mode="after")
    def _once_each(self) -> Self:
        if len({g.what for g in self.gave}) != len(self.gave):
            msg = "a link names each figure once"
            raise ValueError(msg)
        if self.source_id != source_id_for(self.record_id, self.document_id, self.gave):
            msg = "a link's id is worked out from what it says"
            raise ValueError(msg)
        return self
