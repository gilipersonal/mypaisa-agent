"""MA-148 (docs/backend/files-design.md §1, §3): a kept file's domain. Its type is read from its bytes (JPEG, PNG, WebP,
HEIC, PDF; HTML, SVG, zip, AVIF and text refused); its id comes from its sender and its SHA-256; its bytes' key is
`<household>/<member>/<yyyy>/<mm>/<document_id>`; its name and caption are cleaned; a document holds at most 20 MB and
its kind follows its type; who may open it is `can_open`; what opening answers (`OpenLink`) carries the viewer's
fields within the document's own bounds. Every name here is made up."""

import hashlib
from datetime import UTC, datetime, timedelta, timezone

import pytest
from pydantic import ValidationError

from mypaisa_agent.domain.access import can_open
from mypaisa_agent.domain.documents import (
    MAX_BYTES,
    MAX_CAPTION,
    MAX_NAME,
    OPEN_FOR,
    Document,
    DocumentKind,
    DocumentLink,
    Mime,
    OpenLink,
    clean_caption,
    clean_name,
    document_id_for,
    kind_of,
    s3_key_for,
    sniff,
)
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.records import EventSource

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 16
SENT = datetime(2026, 12, 20, 10, 30, tzinfo=UTC)


def document(**changes: object) -> Document:
    sha = hashlib.sha256(PNG).hexdigest()
    fields: dict[str, object] = {
        "document_id": document_id_for("asha", sha),
        "sent_by": "asha",
        "original_name": "slip.png",
        "mime": Mime.PNG,
        "size": len(PNG),
        "sha256": sha,
        "s3_key": "household/asha/2026/12/x",
        "sent_at": SENT,
        "via": EventSource.MIGRATION,
        "kind": DocumentKind.PHOTO,
    }
    return Document.model_validate({**fields, **changes})


@pytest.mark.parametrize(
    ("content", "mime"),
    [
        (b"\xff\xd8\xff\xe0rest", Mime.JPEG),
        (PNG, Mime.PNG),
        (b"RIFF\x10\x00\x00\x00WEBPVP8 ", Mime.WEBP),
        (b"\x00\x00\x00\x18ftypheic\x00\x00\x00\x00", Mime.HEIC),
        (b"\x00\x00\x00\x18ftypmif1\x00\x00\x00\x00", Mime.HEIC),
        (b"%PDF-1.7\n", Mime.PDF),
    ],
)
def test_ma148_a_kept_type_is_read_from_its_bytes(content: bytes, mime: Mime) -> None:
    assert sniff(content) is mime


@pytest.mark.parametrize(
    "content",
    [
        b"<!doctype html><html></html>",
        b"<svg xmlns='http://www.w3.org/2000/svg'></svg>",
        b"PK\x03\x04zipped",
        b"\x00\x00\x00\x1cftypavif\x00\x00\x00\x00",
        b"RIFF\x10\x00\x00\x00WAVEfmt ",
        b"plain text",
        b"",
        b"\xff\xd8",  # a JPEG's start cut short
    ],
)
def test_ma148_html_svg_zip_and_anything_else_are_refused(content: bytes) -> None:
    assert sniff(content) is None


def test_ma148_a_pdf_is_a_pdf_and_every_other_kept_type_a_photo() -> None:
    assert kind_of(Mime.PDF) is DocumentKind.PDF
    assert {kind_of(m) for m in Mime if m is not Mime.PDF} == {DocumentKind.PHOTO}


def test_ma148_the_id_comes_from_the_sender_and_the_files_sha256() -> None:
    sha = hashlib.sha256(PNG).hexdigest()
    assert document_id_for("asha", sha) == document_id_for("asha", sha)
    assert document_id_for("asha", sha) != document_id_for("ravi", sha)
    assert document_id_for("asha", sha) != document_id_for("asha", hashlib.sha256(b"other").hexdigest())
    assert len(document_id_for("asha", sha)) == 32


def test_ma148_the_bytes_are_kept_under_household_member_year_and_month_on_utc() -> None:
    late = datetime(2027, 1, 1, 0, 30, tzinfo=timezone(timedelta(hours=1)))  # still 31 Dec 2026 on UTC
    assert s3_key_for("household", "asha", late, "abc") == "household/asha/2026/12/abc"
    with pytest.raises(ValueError, match="time zone"):
        s3_key_for("household", "asha", datetime(2026, 12, 20), "abc")  # noqa: DTZ001 - the naive time refused


@pytest.mark.parametrize(
    ("given", "shown"),
    [
        ("slip.png", "slip.png"),
        ("../../etc/passwd", "passwd"),
        ("C:\\Users\\a\\slip one.pdf", "slip one.pdf"),
        ("bad\x00name\u202e.png", "bad name .png"),
        ("   ", "file"),
        ("", "file"),
    ],
)
def test_ma148_a_name_is_cleaned_before_it_is_shown(given: str, shown: str) -> None:
    assert clean_name(given) == shown


def test_ma148_a_long_name_keeps_its_end_and_extension() -> None:
    shown = clean_name("a" * 500 + ".pdf")
    assert len(shown) == MAX_NAME
    assert shown.endswith(".pdf")


def test_ma148_a_caption_is_cleaned_and_none_when_empty() -> None:
    assert clean_caption(None) is None
    assert clean_caption(" \n\t ") is None
    assert clean_caption("the  deposit\nslip") == "the deposit slip"
    assert len(clean_caption("x" * 900) or "") == MAX_CAPTION


def test_ma148_a_document_holds_one_byte_to_20_mb() -> None:
    assert document(size=MAX_BYTES).size == MAX_BYTES
    with pytest.raises(ValidationError):
        document(size=MAX_BYTES + 1)
    with pytest.raises(ValidationError):
        document(size=0)


def test_ma148_a_documents_kind_follows_its_type_and_its_id_its_sender_and_hash() -> None:
    with pytest.raises(ValidationError, match="kind follows"):
        document(kind=DocumentKind.PDF)
    with pytest.raises(ValidationError, match="worked out"):
        document(document_id="0" * 32)
    with pytest.raises(ValidationError):
        document(sent_by="system:migration", document_id=document_id_for("system:migration", document().sha256))


def test_ma148_a_link_copies_the_documents_display_fields_and_its_day_is_londons() -> None:
    summer = document(sent_at=datetime(2026, 7, 1, 23, 30, tzinfo=UTC))  # 00:30 on 2 Jul in London
    link = DocumentLink.of(summer, "fd_1")
    assert (link.record_id, link.document_id, link.original_name, link.size) == (
        "fd_1",
        summer.document_id,
        "slip.png",
        summer.size,
    )
    assert link.sent_on.isoformat() == "2026-07-02"


def test_ma148_a_link_works_for_five_minutes() -> None:
    assert timedelta(minutes=5) == OPEN_FOR


@pytest.mark.parametrize(
    ("role", "own", "other"),
    [(Role.OWNER, True, True), (Role.ADMIN, True, True), (Role.MEMBER, True, False), (Role.VIEWER, False, False)],
)
def test_ma148_who_opens_what(role: Role, own: bool, other: bool) -> None:  # noqa: FBT001 - a table's columns
    """§4.5, §4.6: an owner or admin any file, a member only the files they sent, a viewer none."""
    reader = Member(member_id="asha", role=role)
    assert can_open(reader, "asha") is own
    assert can_open(reader, "ravi") is other


def test_ma148_an_opened_link_carries_the_viewers_fields_within_the_documents_bounds() -> None:
    when = datetime(2026, 12, 20, 10, 30, tzinfo=UTC)
    fields: dict[str, object] = {
        "url": "https://files.example/x",
        "expires_at": when + OPEN_FOR,
        "name": "slip.png",
        "mime": Mime.PNG,
        "size": 1,
        "sent_by_name": "asha",
        "sent_at": when,
    }
    assert OpenLink.model_validate(fields).caption is None
    assert OpenLink.model_validate(fields | {"size": MAX_BYTES, "caption": "c" * MAX_CAPTION}).size == MAX_BYTES
    for bad in (
        {"size": 0},
        {"size": MAX_BYTES + 1},
        {"sent_by_name": ""},
        {"caption": ""},
        {"sent_at": when.replace(tzinfo=None)},
    ):
        with pytest.raises(ValidationError):
            OpenLink.model_validate(fields | bad)
