"""Opening a kept file, on the wire (MA-148, docs/backend/files-design.md §4): `POST /v1/documents/{document_id}/open`
takes `{"from": "sheet"}` to show it in the app's viewer, or `{"from": "download"}` to save it (a second opening, logged
on its own), and answers `{url, expiresAt, name, mime, size, sentBy, sentAt, caption}`, the web's camelCase: the link
and what the viewer shows beside the file (decision.md, the pick: A). The body is a POST's, so it passes the Origin and
JSON checks every write does, and the link never sits in a browser's history (decision 9)."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from mypaisa_agent.api.schemas.wealth import Wire
from mypaisa_agent.domain.audit import OpenVia
from mypaisa_agent.domain.documents import OpenLink

type MimeOut = Literal["image/jpeg", "image/png", "image/webp", "image/heic", "application/pdf"]


class OpenIn(BaseModel):
    """How the file is opened: `sheet`, shown in the viewer over a record's sheet (inline for a photo or a PDF), or
    `download`, saved from there under its name (the Audit screen's Files view is MA-149's). A field it does not know
    is refused."""

    model_config = ConfigDict(frozen=True, extra="forbid", populate_by_name=True)

    from_: Literal["sheet", "download"] = Field(alias="from")

    @property
    def via(self) -> OpenVia:
        return OpenVia(self.from_)


class OpenOut(Wire):
    """The file's link, which works until `expiresAt` (five minutes), and what the viewer shows beside it: its name,
    type and size in bytes, `sentBy` (the sender's display name, else their member id), `sentAt` and its caption
    (null when it has none)."""

    url: str
    expires_at: datetime
    name: str
    mime: MimeOut
    size: int
    sent_by: str
    sent_at: datetime
    caption: str | None


def open_out(link: OpenLink) -> OpenOut:
    return OpenOut(
        url=link.url,
        expires_at=link.expires_at,
        name=link.name,
        mime=link.mime.value,
        size=link.size,
        sent_by=link.sent_by_name,
        sent_at=link.sent_at,
        caption=link.caption,
    )
