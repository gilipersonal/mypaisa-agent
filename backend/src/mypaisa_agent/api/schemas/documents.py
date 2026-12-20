"""Opening a kept file, on the wire (MA-148, docs/backend/files-design.md §4): `POST /v1/documents/{document_id}/open`
takes `{"from": "sheet"}` and answers `{url, expiresAt, name, mime}`, the web's camelCase. The body is a POST's, so it
passes the Origin and JSON checks every write does, and the link never sits in a browser's history (decision 9)."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from mypaisa_agent.api.schemas.wealth import Wire
from mypaisa_agent.domain.audit import OpenVia
from mypaisa_agent.domain.documents import OpenLink

type MimeOut = Literal["image/jpeg", "image/png", "image/webp", "image/heic", "application/pdf"]


class OpenIn(BaseModel):
    """Where the file is opened from: a record's sheet (the Audit screen's Files view is MA-149's). A field it does
    not know is refused."""

    model_config = ConfigDict(frozen=True, extra="forbid", populate_by_name=True)

    from_: Literal["sheet"] = Field(alias="from")

    @property
    def via(self) -> OpenVia:
        return OpenVia(self.from_)


class OpenOut(Wire):
    """The file's link, which works until `expiresAt` (five minutes), and its name and type."""

    url: str
    expires_at: datetime
    name: str
    mime: MimeOut


def open_out(link: OpenLink) -> OpenOut:
    return OpenOut(url=link.url, expires_at=link.expires_at, name=link.name, mime=link.mime.value)
