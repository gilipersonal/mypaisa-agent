"""MA-148 (docs/backend/files-design.md §1, §3): a kept file's domain. Its type is read from its bytes (JPEG, PNG, WebP,
HEIC, PDF; HTML, SVG, zip, AVIF and text refused); its id comes from its sender and its SHA-256; its bytes' key is
`<household>/<member>/<yyyy>/<mm>/<document_id>`, every part from a safe set, and a document holds only the key its own
fields make (S1); its name and caption are cleaned, and a kept name ends with its type's extension (S3); a document
holds at most 20 MB and its kind follows its type; who may open it is `can_open`; what opening answers (`OpenLink`)
carries the viewer's fields within the document's own bounds. Every name here is made up."""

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
    kept_name,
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
    document_id = document_id_for("asha", sha)
    fields: dict[str, object] = {
        "document_id": document_id,
        "sent_by": "asha",
        "original_name": "slip.png",
        "mime": Mime.PNG,
        "size": len(PNG),
        "sha256": sha,
        "sent_at": SENT,
        "via": EventSource.MIGRATION,
        "kind": DocumentKind.PHOTO,
    }
    merged = {**fields, **changes}
    if "s3_key" not in merged:  # the key its own fields make, unless a test gives one
        sent_at, sent_by, made_id = merged["sent_at"], merged["sent_by"], merged["document_id"]
        assert isinstance(sent_at, datetime)
        assert isinstance(sent_by, str)
        assert isinstance(made_id, str)
        merged["s3_key"] = f"household/{sent_by}/{sent_at.astimezone(UTC):%Y/%m}/{made_id}"
    return Document.model_validate(merged)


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
    ("portfolio_id", "sent_by", "document_id"),
    [
        ("..", "asha", "abc"),
        ("household", "..", "abc"),
        ("household", "asha", ".."),
        ("a/b", "asha", "abc"),
        ("household", "a/b", "abc"),
        ("household", "asha", "a/b"),
        ("household", "a%2fb", "abc"),
        ("%2f", "asha", "abc"),
        ("household", "asha", "%2e%2e"),
        ("", "asha", "abc"),
        ("household", "", "abc"),
        ("household", "asha", ""),
        ("h" * 97, "asha", "abc"),
        ("household", "a" * 97, "abc"),
        ("household", "asha", "d" * 97),
        ("house hold", "asha", "abc"),
        ("household", "asha.k", "abc"),
        ("household", "asha\\k", "abc"),
        ("household", "äsha", "abc"),
    ],
)
def test_ma148_s1_a_key_part_outside_the_safe_set_is_refused(portfolio_id: str, sent_by: str, document_id: str) -> None:
    with pytest.raises(ValueError, match="1 to 96 letters, digits"):
        s3_key_for(portfolio_id, sent_by, SENT, document_id)


def test_ma148_s1_a_key_part_of_96_safe_characters_is_kept() -> None:
    part = "A-z_0" * 19 + "9"  # 96 characters
    assert len(part) == 96
    assert s3_key_for(part, part, SENT, part) == f"{part}/{part}/2026/12/{part}"


def test_ma148_s1_a_documents_key_is_the_one_its_own_fields_make() -> None:
    doc = document()
    for wrong in (
        f"household/asha/2026/11/{doc.document_id}",  # another month
        f"household/ravi/2026/12/{doc.document_id}",  # another sender
        f"household/asha/2026/12/{'0' * 32}",  # another document
        f"household/asha/2026/12/{doc.document_id}/x",  # one part more
        f"../asha/2026/12/{doc.document_id}",  # a household that climbs out
        f"a%2fb/asha/2026/12/{doc.document_id}",
        f"/asha/2026/12/{doc.document_id}",  # an empty household
        f"{'h' * 97}/asha/2026/12/{doc.document_id}",
        "x",
    ):
        with pytest.raises(ValidationError, match=r"from its own fields|1 to 96 letters"):
            document(s3_key=wrong)


def test_ma148_s1_a_document_written_before_still_reads_back_when_its_key_matches() -> None:
    """A document kept before the safe set came in (its key made by the old f-string) reads back unchanged, its name
    as it was kept, wrong extension and all: the name rule applies only to files kept from now on."""
    sha = hashlib.sha256(PNG).hexdigest()
    document_id = document_id_for("akash", sha)
    at = datetime(2026, 12, 21, 9, 0, tzinfo=UTC)
    old_key = f"household/akash/{at:%Y}/{at:%m}/{document_id}"
    kept = document(document_id=document_id, sent_by="akash", sent_at=at, s3_key=old_key, original_name="slip")
    assert (kept.s3_key, kept.original_name) == (old_key, "slip")
    assert Document.model_validate(kept.model_dump()) == kept


@pytest.mark.parametrize(
    ("given", "mime", "kept"),
    [
        # a wrong extension is replaced by the type's own
        ("x.html", Mime.JPEG, "x.jpg"),
        ("x.html", Mime.PNG, "x.png"),
        ("x.html", Mime.WEBP, "x.webp"),
        ("x.html", Mime.HEIC, "x.heic"),
        ("x.html", Mime.PDF, "x.pdf"),
        ("slip.pdf", Mime.JPEG, "slip.jpg"),
        ("photo.svg", Mime.PNG, "photo.png"),
        ("scan.v2", Mime.PDF, "scan.pdf"),
        ("../../evil.HTM", Mime.JPEG, "evil.jpg"),
        # none: the type's own is put on
        ("x", Mime.JPEG, "x.jpg"),
        ("slip", Mime.PNG, "slip.png"),
        ("slip", Mime.WEBP, "slip.webp"),
        ("slip", Mime.HEIC, "slip.heic"),
        ("statement", Mime.PDF, "statement.pdf"),
        ("slip 12.2026", Mime.PDF, "slip 12.2026.pdf"),  # digits after a dot are no extension
        ("slip.", Mime.JPEG, "slip.jpg"),
        (".html", Mime.JPEG, "file.jpg"),
        ("", Mime.PDF, "file.pdf"),
        ("x.html.", Mime.JPEG, "x.html.jpg"),
        # a right one stays as it came, in any case
        ("x.jpg", Mime.JPEG, "x.jpg"),
        ("x.JPEG", Mime.JPEG, "x.JPEG"),
        ("x.png", Mime.PNG, "x.png"),
        ("x.webp", Mime.WEBP, "x.webp"),
        ("x.HEIC", Mime.HEIC, "x.HEIC"),
        ("x.heif", Mime.HEIC, "x.heif"),
        ("slip one.pdf", Mime.PDF, "slip one.pdf"),
    ],
)
def test_ma148_s3_a_kept_name_ends_with_the_extension_its_bytes_say(given: str, mime: Mime, kept: str) -> None:
    assert kept_name(given, mime) == kept


def test_ma148_s3_a_long_kept_name_stays_within_its_bound_with_its_extension() -> None:
    for given in ("a" * 500 + ".html", "a" * 500, "a" * (MAX_NAME - 4) + ".gif"):
        name = kept_name(given, Mime.JPEG)
        assert len(name) <= MAX_NAME
        assert name.endswith(".jpg")
    assert kept_name("a" * (MAX_NAME - 4) + ".pdf", Mime.PDF) == "a" * (MAX_NAME - 4) + ".pdf"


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
