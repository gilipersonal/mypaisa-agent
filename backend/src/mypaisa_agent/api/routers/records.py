"""Correcting one figure of a record in place (MA-459, docs/backend/investments-design.md §9.2): the first route that
writes to the records. It takes who is asking (`CurrentMember`), parses its body and calls one service,
`services/corrections.py`'s `CorrectionService.correct`. Every PATCH passes `api/origin.py`'s exact-Origin and JSON
checks first; the household comes from the session alone."""

from typing import Annotated, Any

from fastapi import APIRouter, Path, status

from mypaisa_agent.api.deps import CorrectionServiceDep, CurrentMember
from mypaisa_agent.api.schemas.records import CorrectionIn, CorrectionOut, correction_out
from mypaisa_agent.domain.members import ID_PATTERN

router = APIRouter(prefix="/v1", tags=["records"])

RecordId = Annotated[str, Path(pattern=ID_PATTERN, description="The record's id, as its pencil names it")]

ANSWERS: dict[int | str, dict[str, Any]] = {
    status.HTTP_400_BAD_REQUEST: {
        "description": "Not a figure this record corrects in place (not_correctable), one whose value has to follow it "
        "(figure_follows), or a value outside the rules (does_not_fit_kind)"
    },
    status.HTTP_401_UNAUTHORIZED: {"description": "No member is signed in (unauthenticated), or the session ended"},
    status.HTTP_403_FORBIDDEN: {
        "description": "Not from MyPaisa's own page (origin_refused), not one of the household's members "
        "(not_a_member), or not its owner or an admin (not_a_writer)"
    },
    status.HTTP_404_NOT_FOUND: {"description": "No such record in this household, or a deleted one (not_found)"},
    status.HTTP_409_CONFLICT: {
        "description": "The figure changed at another door (figure_moved), or other changes kept landing first "
        "(stale_version, audit_chain_moved)"
    },
    status.HTTP_415_UNSUPPORTED_MEDIA_TYPE: {"description": "Not sent as application/json (unsupported_media)"},
    status.HTTP_503_SERVICE_UNAVAILABLE: {"description": "The record cannot be read just now (record_unreadable)"},
}


@router.patch(
    "/records/{record_id}",
    summary="Correct one figure of a record in place: a correction in its ledger with its audit row, or nothing",
    responses=ANSWERS,
)
async def correct_record(
    member: CurrentMember, service: CorrectionServiceDep, record_id: RecordId, body: CorrectionIn
) -> CorrectionOut:
    return correction_out(await service.correct(member, record_id, body.asked()))
