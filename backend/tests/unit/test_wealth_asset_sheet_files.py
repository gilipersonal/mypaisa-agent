"""MA-148 (docs/backend/files-design.md §3, decisions 1 and 2): a sheet's Files section. A fixed deposit's sheet ends
with one, "none yet" with no file, exactly as every other sheet's empty section reads; with files, "1 file" or
"<n> files", newest first, each row its document's id, its name, and "Photo · <caption>" or
"Photo · Sun 20 Dec 2026 · 1.2 MB" (the day on Europe/London, the size in decimal MB to one place, whole KB under
1 MB), "PDF" for a PDF. Read from household-v5 as the seed writes it; the files are made up."""

import hashlib
from datetime import UTC, datetime

import pytest

from mypaisa_agent.domain.asset_sheet import FileRow, FilesSection
from mypaisa_agent.domain.documents import Document, DocumentKind, DocumentLink, Mime, document_id_for
from mypaisa_agent.domain.records import EventSource
from mypaisa_agent.wealth.asset_sheet import compose_asset, file_note, files_section, no_files, size_words
from tests.unit.test_wealth_asset_sheet import read

DEPOSIT = "sbi_fd"
EMPTY_DEPOSIT = FilesSection(
    kind="files",
    aside="none yet",
    rows=(),
    empty="No files yet. A deposit receipt sent in the chat is kept with this record, and opens from here.",
)


def link(  # noqa: PLR0913 - a made-up file's parts, keyword-only
    content: bytes,
    at: datetime,
    *,
    caption: str | None = None,
    mime: Mime = Mime.PNG,
    size: int = 1_200_000,
    record_id: str = DEPOSIT,
) -> DocumentLink:
    sha = hashlib.sha256(content).hexdigest()
    document_id = document_id_for("akash", sha)
    doc = Document(
        document_id=document_id,
        sent_by="akash",
        original_name="slip.pdf" if mime is Mime.PDF else "slip.png",
        mime=mime,
        size=size,
        sha256=sha,
        s3_key=f"household/akash/{at.astimezone(UTC):%Y/%m}/{document_id}",
        sent_at=at,
        via=EventSource.MIGRATION,
        kind=DocumentKind.PDF if mime is Mime.PDF else DocumentKind.PHOTO,
        caption=caption,
    )
    return DocumentLink.of(doc, record_id)


def files_of(files: tuple[DocumentLink, ...] = (), record_id: str = DEPOSIT) -> FilesSection:
    reader, a = read()
    sections = compose_asset(a, reader, record_id, "GBP", files).sections
    found = [s for s in sections if isinstance(s, FilesSection)]
    assert len(found) == 1
    return found[0]


def test_ma148_d1_a_deposits_sheet_ends_with_its_empty_files_section() -> None:
    reader, a = read()
    sections = compose_asset(a, reader, DEPOSIT, "GBP").sections
    assert sections[-1] == EMPTY_DEPOSIT
    assert no_files("A deposit receipt") == EMPTY_DEPOSIT


def test_ma148_with_no_files_every_section_is_as_it_was() -> None:
    assert files_section("A statement", ()) == no_files("A statement")


def test_ma148_d2_a_deposits_files_newest_first_with_their_notes() -> None:
    older = link(b"older", datetime(2026, 12, 20, 10, 0, tzinfo=UTC))
    newer = link(b"newer", datetime(2026, 12, 21, 9, 0, tzinfo=UTC), caption="the deposit slip")
    section = files_of((older, newer))
    assert section.aside == "2 files"
    assert section.empty is None
    assert section.rows == (
        FileRow(id=newer.document_id, name="slip.png", note="Photo · the deposit slip"),
        FileRow(id=older.document_id, name="slip.png", note="Photo · Sun 20 Dec 2026 · 1.2 MB"),
    )


def test_ma148_one_file_and_a_pdf() -> None:
    pdf = link(b"pdf", datetime(2026, 12, 20, 10, 0, tzinfo=UTC), mime=Mime.PDF, size=340_000)
    section = files_of((pdf,))
    assert section.aside == "1 file"
    assert section.rows[0].note == "PDF · Sun 20 Dec 2026 · 340 KB"


def test_ma148_files_show_on_every_sheet_with_a_files_section_not_only_the_deposits() -> None:
    kept = link(b"statement", datetime(2026, 12, 20, 10, 0, tzinfo=UTC), record_id="cash_1")
    section = files_of((kept,), "cash_1")
    assert [r.id for r in section.rows] == [kept.document_id]


def test_ma148_the_day_is_londons() -> None:
    """23:30 UTC on 1 Jul is 00:30 on 2 Jul in London (summer time)."""
    summer = link(b"summer", datetime(2026, 7, 1, 23, 30, tzinfo=UTC))
    assert file_note(summer) == "Photo · Thu 2 Jul 2026 · 1.2 MB"


@pytest.mark.parametrize(
    ("size", "shown"),
    [
        (1, "1 KB"),
        (499, "1 KB"),
        (340_000, "340 KB"),
        (999_499, "999 KB"),
        (999_500, "1.0 MB"),
        (20_000_000, "20.0 MB"),
    ],
)
def test_ma148_a_size_in_decimal_kb_or_mb(size: int, shown: str) -> None:
    assert size_words(size) == shown


def test_ma148_a_sheet_lists_only_its_own_records_files() -> None:
    reader, a = read()
    stray = link(b"stray", datetime(2026, 12, 20, 10, 0, tzinfo=UTC), record_id="another")
    with pytest.raises(ValueError, match="its own record's files"):
        compose_asset(a, reader, DEPOSIT, "GBP", (stray,))
