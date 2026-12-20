"""Every file a member sends is kept, and opens from its record (ARCHITECTURE §4.6; MA-148,
docs/backend/files-design.md §3). Pure: no I/O.

A `Document` is written once and never changed: who sent it, the name it came with (cleaned, shown, never part of a
key), its real type read from its bytes (`sniff`: JPEG, PNG, WebP, HEIC or PDF; anything else, HTML, SVG and zip
among them, is refused), its size (at most `MAX_BYTES`, 20 MB), its SHA-256, where its bytes are kept, when it was
sent, how it came (`migration` now, the chat with MA-37), its kind and its caption. Its id is worked out from the
sender and the file's SHA-256 (`document_id_for`), so keeping the same file again finds the same document. Its bytes
are kept under `<household>/<member>/<yyyy>/<mm>/<document_id>` (`s3_key_for`), the month on UTC.

A `DocumentLink` ties one document to one record and copies the document's display fields, so a record's sheet lists
its files in one read. An `OpenLink` is what opening a file answers: a link that works for `OPEN_FOR`, five minutes,
with what the app's viewer shows beside it (the file's name, type and size, who sent it by the name the household knows
them by, when, and its caption); it is never stored."""

import hashlib
import unicodedata
from datetime import UTC, date, datetime, timedelta
from enum import StrEnum
from typing import Final, Self
from zoneinfo import ZoneInfo

from pydantic import Field, model_validator

from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.identity import HASH_PATTERN
from mypaisa_agent.domain.members import ID_PATTERN, Instant, MemberId
from mypaisa_agent.domain.records import EventSource

MAX_BYTES: Final = 20_000_000  # 20 MB, decimal, as the sheet writes a size
MAX_NAME: Final = 200  # a cleaned name's most characters
MAX_CAPTION: Final = 200
OPEN_FOR: Final = timedelta(minutes=5)  # how long an opened file's link works (§4.6)
NO_NAME: Final = "file"  # a name that cleans to nothing
HOUSEHOLD_ZONE: Final = ZoneInfo("Europe/London")  # the household's day, for the day a file was sent (lesson 58)
DOCUMENT_ID_HEX: Final = 32  # a document id is the first 32 hex characters of its derivation's SHA-256

# What a file's first bytes say it is. HEIC's brands are the ISO box's major brand at offset 8; AVIF's is not one.
_JPEG: Final = b"\xff\xd8\xff"
_PNG: Final = b"\x89PNG\r\n\x1a\n"
_PDF: Final = b"%PDF-"
_RIFF: Final = b"RIFF"
_WEBP: Final = b"WEBP"
_FTYP: Final = b"ftyp"
_HEIC_BRANDS: Final = frozenset({b"heic", b"heix", b"heim", b"heis", b"hevc", b"hevx", b"mif1", b"msf1"})
_WEBP_AT: Final = 8
_FTYP_AT: Final = 4
_BRAND_AT: Final = 8
_BRAND_LENGTH: Final = 4


class Mime(StrEnum):
    """The file types kept: photos and PDFs, by what their bytes say."""

    JPEG = "image/jpeg"
    PNG = "image/png"
    WEBP = "image/webp"
    HEIC = "image/heic"
    PDF = "application/pdf"


class DocumentKind(StrEnum):
    """What the sheet calls a file: a photo or a PDF."""

    PHOTO = "photo"
    PDF = "pdf"


def sniff(content: bytes) -> Mime | None:
    """The type a file's bytes say it is, or `None` for anything not kept (HTML, SVG, zip, AVIF, text, anything
    else). The name and the type a sender claims are never read."""
    if content.startswith(_JPEG):
        return Mime.JPEG
    if content.startswith(_PNG):
        return Mime.PNG
    if content.startswith(_PDF):
        return Mime.PDF
    if content.startswith(_RIFF) and content[_WEBP_AT : _WEBP_AT + len(_WEBP)] == _WEBP:
        return Mime.WEBP
    if (
        content[_FTYP_AT : _FTYP_AT + len(_FTYP)] == _FTYP
        and content[_BRAND_AT : _BRAND_AT + _BRAND_LENGTH] in _HEIC_BRANDS
    ):
        return Mime.HEIC
    return None


def kind_of(mime: Mime) -> DocumentKind:
    return DocumentKind.PDF if mime is Mime.PDF else DocumentKind.PHOTO


def document_id_for(sent_by: str, sha256_hex: str) -> str:
    """The document's id, from its sender and its file's SHA-256: the same file from the same member is the same
    document; from another member, another."""
    return hashlib.sha256(f"{sent_by}\x1f{sha256_hex}".encode()).hexdigest()[:DOCUMENT_ID_HEX]


def s3_key_for(portfolio_id: str, sent_by: str, sent_at: datetime, document_id: str) -> str:
    """Where the file's bytes are kept: `<household>/<member>/<yyyy>/<mm>/<document_id>`, the month on UTC."""
    if sent_at.tzinfo is None or sent_at.utcoffset() is None:
        msg = "a file's time carries its time zone"
        raise ValueError(msg)
    when = sent_at.astimezone(UTC)
    return f"{portfolio_id}/{sent_by}/{when.year:04d}/{when.month:02d}/{document_id}"


def _shown(text: str) -> str:
    """`text` with every control, format or unassigned character gone and its spaces run into one."""
    kept = "".join(c if not unicodedata.category(c).startswith("C") else " " for c in text)
    return " ".join(kept.split())


def clean_name(name: str) -> str:
    """The name a file came with, as it is shown: its last path part, no control characters, at most `MAX_NAME`
    characters (the end kept, so its extension stays); `file` when nothing is left."""
    last = name.replace("\\", "/").rsplit("/", 1)[-1]
    shown = _shown(last)
    if len(shown) > MAX_NAME:
        shown = shown[-MAX_NAME:].strip()
    return shown or NO_NAME


def clean_caption(caption: str | None) -> str | None:
    """A caption as it is shown, at most `MAX_CAPTION` characters; `None` when there is none, or nothing is left."""
    if caption is None:
        return None
    shown = _shown(caption)[:MAX_CAPTION].strip()
    return shown or None


class Document(DomainModel):
    """One file kept, written once. `kind` follows from `mime`; `caption` is the sender's few words, if any."""

    document_id: str = Field(pattern=ID_PATTERN)
    sent_by: MemberId
    original_name: str = Field(min_length=1, max_length=MAX_NAME)
    mime: Mime
    size: int = Field(ge=1, le=MAX_BYTES)
    sha256: str = Field(pattern=HASH_PATTERN)
    s3_key: str = Field(min_length=1, max_length=1024)
    sent_at: Instant
    via: EventSource
    kind: DocumentKind
    caption: str | None = Field(default=None, min_length=1, max_length=MAX_CAPTION)

    @model_validator(mode="after")
    def _kind_is_its_types(self) -> Self:
        if self.kind is not kind_of(self.mime):
            msg = "a document's kind follows from its type: a PDF is a pdf, every other kept type a photo"
            raise ValueError(msg)
        if self.document_id != document_id_for(self.sent_by, self.sha256):
            msg = "a document's id is worked out from its sender and its SHA-256"
            raise ValueError(msg)
        return self


class DocumentLink(DomainModel):
    """One document kept with one record, with the document's display fields, so the record's sheet reads its files
    in one query. Written once, like the document."""

    record_id: str = Field(pattern=ID_PATTERN)
    document_id: str = Field(pattern=ID_PATTERN)
    sent_by: MemberId
    sent_at: Instant
    original_name: str = Field(min_length=1, max_length=MAX_NAME)
    mime: Mime
    size: int = Field(ge=1, le=MAX_BYTES)
    kind: DocumentKind
    caption: str | None = Field(default=None, min_length=1, max_length=MAX_CAPTION)

    @classmethod
    def of(cls, document: Document, record_id: str) -> DocumentLink:
        return cls(
            record_id=record_id,
            document_id=document.document_id,
            sent_by=document.sent_by,
            sent_at=document.sent_at,
            original_name=document.original_name,
            mime=document.mime,
            size=document.size,
            kind=document.kind,
            caption=document.caption,
        )

    @property
    def sent_on(self) -> date:
        """The household's day it was sent: its time on Europe/London."""
        return self.sent_at.astimezone(HOUSEHOLD_ZONE).date()


class OpenLink(DomainModel):
    """What opening a file answers: its link, which works until `expires_at`, and what the viewer shows beside it: its
    name, type and size in bytes, `sent_by_name` (the sender's display name, else their member id), when it was sent
    and its caption. Never stored, never in an audit row."""

    url: str = Field(min_length=1)
    expires_at: Instant
    name: str
    mime: Mime
    size: int = Field(ge=1, le=MAX_BYTES)
    sent_by_name: str = Field(min_length=1)
    sent_at: Instant
    caption: str | None = Field(default=None, min_length=1, max_length=MAX_CAPTION)
