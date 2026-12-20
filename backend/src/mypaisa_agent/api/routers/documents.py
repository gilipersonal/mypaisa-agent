"""Opening a kept file (MA-148, docs/backend/files-design.md §4). The route takes who is asking (`CurrentMember`),
parses its body and calls one service, `services/documents.py`'s `DocumentService.open`, which writes the opening's
audit row before it signs the link: shown in the viewer (`from: sheet`) or saved (`from: download`), each its own
opening. Every POST passes `api/origin.py`'s exact-Origin and JSON checks first."""

from typing import Annotated, Any

from fastapi import APIRouter, Path, status

from mypaisa_agent.api.deps import CurrentMember, DocumentServiceDep
from mypaisa_agent.api.schemas.documents import OpenIn, OpenOut, open_out
from mypaisa_agent.domain.members import ID_PATTERN

router = APIRouter(prefix="/v1", tags=["documents"])

DocumentId = Annotated[
    str, Path(pattern=ID_PATTERN, description="The kept file's id, as its sheet's file row names it")
]

ANSWERS: dict[int | str, dict[str, Any]] = {
    status.HTTP_401_UNAUTHORIZED: {"description": "No member is signed in (unauthenticated), or the session ended"},
    status.HTTP_403_FORBIDDEN: {
        "description": "Not from MyPaisa's own page (origin_refused), not one of the household's members "
        "(not_a_member), or a viewer, who opens no file (not_for_viewers)"
    },
    status.HTTP_404_NOT_FOUND: {
        "description": "No such file, or one the member may not open: the same answer for each (file_not_found)"
    },
    status.HTTP_415_UNSUPPORTED_MEDIA_TYPE: {"description": "Not sent as application/json (unsupported_media)"},
    status.HTTP_503_SERVICE_UNAVAILABLE: {"description": "No file store is set up here (files_unavailable)"},
}


@router.post(
    "/documents/{document_id}/open",
    summary="Open a kept file, to show or to download: its audit row is written, then a link that works for five "
    "minutes, with what the viewer shows beside it",
    responses=ANSWERS,
)
async def open_document(
    member: CurrentMember, service: DocumentServiceDep, document_id: DocumentId, body: OpenIn
) -> OpenOut:
    return open_out(await service.open(member, document_id, body.via))
