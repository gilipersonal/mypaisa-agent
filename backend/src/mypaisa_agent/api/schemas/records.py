"""One figure corrected in place, on the wire (MA-459, docs/backend/investments-design.md §9.2): `PATCH
/v1/records/{record_id}` takes `{field, value, seen, requestId}` and answers `{recordId, version, changed, by, day,
time}`, the web's camelCase. The answer holds no figure: the page reads its figures again, masked for who reads them.

The body is four fields, every one required and any other refused, so nothing else about a record can be sent. The
lengths here only bound what is read: what a figure may be is `wealth/corrections.py`'s."""

from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from mypaisa_agent.api.schemas.wealth import Wire
from mypaisa_agent.services.corrections import Correction, Kept

MAX_FIELD = 100
MAX_VALUE = 1000  # past any value taken, and past the longest text a record holds (500), which `seen` may be


class CorrectionIn(BaseModel):
    """`field` is a pencil's `field`, `value` the figure as corrected, in the form its `current` has, `seen` that
    `current` as the page last read it, and `requestId` the id the page gave this Save, the same each time it is
    sent."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    field: Annotated[str, Field(max_length=MAX_FIELD)]
    value: Annotated[str, Field(max_length=MAX_VALUE)]
    seen: Annotated[str, Field(max_length=MAX_VALUE)]
    request_id: Annotated[UUID, Field(alias="requestId")]

    def asked(self) -> Correction:
        return Correction(field=self.field, value=self.value, seen=self.seen, request_id=str(self.request_id))


class CorrectionOut(Wire):
    """The record at `version`. `changed` is false when this call wrote nothing: the figure was already that value, or
    this Save was already made. `by`, `day` and `time` say who saved it and when, on the household's clock."""

    record_id: str
    version: int
    changed: bool
    by: str
    day: str
    time: str


def correction_out(kept: Kept) -> CorrectionOut:
    return CorrectionOut(
        record_id=kept.record_id,
        version=kept.version,
        changed=kept.changed,
        by=kept.by,
        day=kept.day,
        time=kept.time,
    )
