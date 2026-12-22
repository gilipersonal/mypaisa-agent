"""MA-148 (docs/backend/files-design.md §1, §3, §4): keeping a file and opening it, over the in-memory fakes.

Keep checks the file (its bytes' type, 1 byte to 20 MB), the sender and the record, puts the bytes, and only then writes
the rows through the one write service: a failed put writes no row; the same file again changes nothing; with another
record it adds only that link; a retry after the rows failed puts the same bytes under the same key. Each write's audit
row holds the document's fields, never its bytes or a link. Open refuses a viewer (403), hides a file the reader may
not open (404, as a missing one), answers 503 with no file store, writes its audit row before the link, and the link
works for five minutes. It answers what the viewer shows beside the file (its size, when it was sent, its caption, and
its sender by display name, else member id). A download is a second opening with the same refusals, its own audit row
(`via: download`) and a link that saves the file. The Assets sheet lists only the files the reader may open. Every
name here is made up."""

import hashlib
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from decimal import Decimal

import pytest

from mypaisa_agent.core.errors import (
    ConflictError,
    FileNotFoundForReaderError,
    FileRefusedError,
    FilesNotForViewersError,
    FileStoreUnavailableError,
    FileTooLargeError,
    ForbiddenError,
    InvalidInputError,
    NotAMemberError,
    NotFoundError,
    SystemOnlyError,
)
from mypaisa_agent.domain.audit import AuditAction, AuditEntity, OpenVia
from mypaisa_agent.domain.documents import MAX_BYTES, DocumentLink, Mime, document_id_for
from mypaisa_agent.domain.kinds import EventType, Liquidity
from mypaisa_agent.domain.members import Member, Principal, Role
from mypaisa_agent.domain.money import Money
from mypaisa_agent.domain.records import Event, EventSource, Record, RecordState, RecordStatus
from mypaisa_agent.domain.sources import Gave, SourceLink
from mypaisa_agent.domain.system import SystemActor
from mypaisa_agent.services.documents import DocumentService
from mypaisa_agent.services.records import RecordWriteService
from tests.fakes import (
    CountingIds,
    FakeDocuments,
    FakeFiles,
    FakeKinds,
    FakeMembers,
    FakeRecords,
    FakeStore,
    FakeUnitOfWork,
    FixedClock,
)

pytestmark = pytest.mark.anyio

PID = "household"
NOW = datetime(2026, 12, 20, 10, 30, tzinfo=UTC)
PNG = b"\x89PNG\r\n\x1a\n" + b"made-up pixels"
PDF = b"%PDF-1.7\nmade-up pages"
SYSTEM = SystemActor(portfolio_id=PID)


@dataclass
class World:
    store: FakeStore
    files: FakeFiles
    clock: FixedClock
    service: DocumentService

    def audit(self) -> list[object]:
        return list(self.store.of(PID).audit)


def record(record_id: str, owner: str = "asha") -> Record:
    return Record.model_validate(
        {
            "record_id": record_id,
            "kind": "fixed_deposit",
            "kind_version": 1,
            "owners": [{"member": owner, "share_pct": "100"}],
            "country": "IN",
            "ccy": "INR",
            "liquidity": Liquidity.FIXED_TERM,
            "version": 1,
            "created_at": NOW,
            "created_by": "system:migration",
        }
    )


def world(*, files: FakeFiles | None = None, no_store: bool = False) -> World:
    store = FakeStore()
    for member_id, role in (("asha", Role.OWNER), ("ravi", Role.ADMIN), ("mira", Role.MEMBER), ("guest", Role.VIEWER)):
        store.add_member(PID, Member(member_id=member_id, role=role))
    for rid in ("fd_1", "fd_2"):
        store.of(PID).records[rid] = record(rid)
    clock = FixedClock(NOW)
    writes = RecordWriteService(
        kinds=FakeKinds(store),
        records=FakeRecords(store),
        members=FakeMembers(store),
        uow=FakeUnitOfWork(store),
        clock=clock,
        ids=CountingIds("id"),
    )
    kept = files or FakeFiles()
    service = DocumentService(
        documents=FakeDocuments(store),
        files=None if no_store else kept,
        members=FakeMembers(store),
        records=FakeRecords(store),
        writes=writes,
        clock=clock,
    )
    return World(store, kept, clock, service)


async def keep(  # noqa: PLR0913 - the file and what it came with, keyword-only
    w: World,
    content: bytes = PNG,
    *,
    record_id: str = "fd_1",
    sent_by: str = "asha",
    caption: str | None = None,
    who: SystemActor | Principal = SYSTEM,
    via: EventSource = EventSource.MIGRATION,
) -> DocumentLink:
    return await w.service.keep(
        who, record_id=record_id, content=content, name="slip.png", sent_by=sent_by, via=via, caption=caption
    )


def asking(member_id: str) -> Principal:
    return Principal(portfolio_id=PID, member_id=member_id)


# ---------- keep ----------


async def test_ma148_keep_puts_the_bytes_then_writes_the_rows_with_one_audit_row() -> None:
    w = world()
    link = await keep(w, caption="the deposit slip")
    sha = hashlib.sha256(PNG).hexdigest()
    document_id = document_id_for("asha", sha)
    key = f"{PID}/asha/2026/12/{document_id}"
    assert w.files.log == [("put", key)]
    assert w.files.objects[key] == (PNG, Mime.PNG)
    household = w.store.of(PID)
    assert household.documents[document_id].s3_key == key
    assert household.links["fd_1", document_id] == link
    (row,) = household.audit
    assert (row.actor, row.via, row.action, row.entity, row.entity_id, row.document_id) == (
        "system:migration",
        EventSource.MIGRATION,
        AuditAction.CREATE,
        AuditEntity.DOCUMENT,
        document_id,
        document_id,
    )
    assert row.after is not None
    assert row.after["record_id"] == "fd_1"
    assert row.after["sha256"] == sha
    assert row.after["s3_key"] == key
    assert row.after["caption"] == "the deposit slip"
    assert "url" not in row.after
    assert all(PNG.decode("latin-1") not in str(v) for v in row.after.values())


async def test_ma148_a_failed_put_writes_no_row() -> None:
    w = world(files=FakeFiles(fails=FileStoreUnavailableError("down")))
    with pytest.raises(FileStoreUnavailableError):
        await keep(w)
    household = w.store.of(PID)
    assert (household.documents, household.links, household.audit) == ({}, {}, [])


@pytest.mark.parametrize(
    ("content", "error"),
    [
        (b"", FileRefusedError),
        (b"<html>a page</html>", FileRefusedError),
        (b"<svg/>", FileRefusedError),
        (b"PK\x03\x04", FileRefusedError),
        (PDF + b"x" * (MAX_BYTES - len(PDF) + 1), FileTooLargeError),
    ],
)
async def test_ma148_a_file_not_kept_is_refused_before_anything_is_put(content: bytes, error: type[Exception]) -> None:
    w = world()
    with pytest.raises(error):
        await keep(w, content)
    assert w.files.log == []
    assert w.store.of(PID).audit == []


async def test_ma148_a_file_of_exactly_20_mb_is_kept() -> None:
    w = world()
    link = await keep(w, PDF + b"x" * (MAX_BYTES - len(PDF)))
    assert link.size == MAX_BYTES


async def test_ma148_an_unknown_record_or_sender_is_refused_before_the_put() -> None:
    w = world()
    with pytest.raises(NotFoundError):
        await keep(w, record_id="nope")
    with pytest.raises(InvalidInputError):
        await keep(w, sent_by="stranger")
    assert w.files.log == []


async def test_ma148_no_file_store_keeps_nothing() -> None:
    w = world(no_store=True)
    with pytest.raises(FileStoreUnavailableError):
        await keep(w)
    assert w.store.of(PID).audit == []


async def test_ma148_keeping_the_same_file_again_changes_nothing() -> None:
    w = world()
    first = await keep(w)
    again = await keep(w)
    assert again == first
    assert len(w.store.of(PID).audit) == 1
    assert w.files.log == [("put", w.store.of(PID).documents[first.document_id].s3_key)]


async def test_ma148_the_same_file_with_another_record_adds_only_its_link() -> None:
    w = world()
    first = await keep(w)
    second = await keep(w, record_id="fd_2")
    assert (second.document_id, second.record_id) == (first.document_id, "fd_2")
    household = w.store.of(PID)
    assert len(household.documents) == 1
    assert len(w.files.log) == 1
    rows = household.audit
    assert [r.action for r in rows] == [AuditAction.CREATE, AuditAction.LINK]
    assert rows[1].after == {"record_id": "fd_2", "name": "slip.png"}


async def test_ma148_a_retry_after_the_rows_failed_reuses_the_same_key() -> None:
    w = world()
    uow = FakeUnitOfWork(w.store, fails=ConflictError("the rows failed"))
    w.service._writes._uow = uow  # noqa: SLF001 - the rows fail once, as a lost transaction would  # pyright: ignore[reportPrivateUsage]
    with pytest.raises(ConflictError):
        await keep(w)
    uow.fails = None
    link = await keep(w)
    key = w.store.of(PID).documents[link.document_id].s3_key
    assert w.files.log == [("put", key), ("put", key)]
    assert len(w.store.of(PID).audit) == 1


async def test_ma148_other_bytes_under_a_kept_key_are_a_conflict() -> None:
    files = FakeFiles()
    w = world(files=files)
    sha = hashlib.sha256(PNG).hexdigest()
    files.objects[f"{PID}/asha/2026/12/{document_id_for('asha', sha)}"] = (b"something else", Mime.PNG)
    with pytest.raises(ConflictError):
        await keep(w)
    assert w.store.of(PID).audit == []


async def test_ma148_a_member_keeps_only_their_own_file_and_a_viewer_none() -> None:
    w = world()
    link = await keep(w, sent_by="mira", who=asking("mira"), via=EventSource.CHAT)
    assert link.sent_by == "mira"
    assert w.store.of(PID).audit[-1].actor == "mira"
    with pytest.raises(InvalidInputError):
        await keep(w, PDF, sent_by="asha", who=asking("mira"), via=EventSource.CHAT)
    with pytest.raises(FilesNotForViewersError):
        await keep(w, PDF, sent_by="guest", who=asking("guest"), via=EventSource.CHAT)
    with pytest.raises(SystemOnlyError):
        await keep(w, PDF, sent_by="mira", who=asking("mira"), via=EventSource.MIGRATION)
    with pytest.raises(ForbiddenError):
        await keep(w, PDF, sent_by="mira", who=asking("stranger"), via=EventSource.CHAT)


async def test_ma148_the_system_keeps_only_as_migration() -> None:
    w = world()
    with pytest.raises(InvalidInputError):
        await keep(w, via=EventSource.CHAT)


# ---------- open ----------


async def test_ma148_open_writes_its_audit_row_then_a_five_minute_link() -> None:
    w = world()
    link = await keep(w)
    seen: list[int] = []
    w.files.before_link = lambda: seen.append(len(w.store.of(PID).audit))
    opened = await w.service.open(asking("asha"), link.document_id, OpenVia.SHEET)
    assert seen == [2]  # the opening's row was written before the link was signed
    assert opened.expires_at == NOW + timedelta(minutes=5)
    assert (opened.name, opened.mime) == ("slip.png", Mime.PNG)
    assert "for=300" in opened.url
    row = w.store.of(PID).audit[-1]
    assert (row.actor, row.via, row.action, row.entity, row.entity_id, row.document_id) == (
        "asha",
        OpenVia.SHEET,
        AuditAction.OPEN,
        AuditEntity.DOCUMENT,
        link.document_id,
        link.document_id,
    )
    assert row.after == {"expires_at": (NOW + timedelta(minutes=5)).isoformat()}


async def test_ma148_each_opening_is_its_own_row() -> None:
    w = world()
    link = await keep(w)
    for _ in range(2):
        await w.service.open(asking("ravi"), link.document_id, OpenVia.SHEET)
    assert [r.action for r in w.store.of(PID).audit] == [AuditAction.CREATE, AuditAction.OPEN, AuditAction.OPEN]


async def test_ma148_a_viewer_is_refused_and_writes_no_row() -> None:
    w = world()
    link = await keep(w)
    with pytest.raises(FilesNotForViewersError):
        await w.service.open(asking("guest"), link.document_id, OpenVia.SHEET)
    assert len(w.store.of(PID).audit) == 1


async def test_ma148_a_file_the_member_did_not_send_is_answered_as_missing() -> None:
    w = world()
    link = await keep(w)
    with pytest.raises(FileNotFoundForReaderError) as other:
        await w.service.open(asking("mira"), link.document_id, OpenVia.SHEET)
    with pytest.raises(FileNotFoundForReaderError) as missing:
        await w.service.open(asking("mira"), "0" * 32, OpenVia.SHEET)
    assert (other.value.code, other.value.detail) == (missing.value.code, missing.value.detail)
    assert len(w.store.of(PID).audit) == 1
    assert ("link", w.store.of(PID).documents[link.document_id].s3_key) not in w.files.log


async def test_ma148_a_member_opens_their_own_file() -> None:
    w = world()
    link = await keep(w, sent_by="mira")
    opened = await w.service.open(asking("mira"), link.document_id, OpenVia.SHEET)
    assert opened.url.startswith("https://files.example/")


async def test_ma148_open_answers_what_the_viewer_shows_beside_the_file() -> None:
    w = world()
    link = await keep(w, caption="the deposit slip")
    opened = await w.service.open(asking("ravi"), link.document_id, OpenVia.SHEET)
    assert (opened.size, opened.sent_at, opened.caption) == (len(PNG), NOW, "the deposit slip")
    assert opened.sent_by_name == "asha"  # no display name: the member id
    assert opened.url.endswith("&as=inline")


async def test_ma148_a_file_with_no_caption_answers_none() -> None:
    w = world()
    link = await keep(w)
    opened = await w.service.open(asking("asha"), link.document_id, OpenVia.SHEET)
    assert opened.caption is None


async def test_ma148_the_sender_is_named_by_their_display_name() -> None:
    w = world()
    household = w.store.of(PID)
    household.members["asha"] = household.members["asha"].model_copy(update={"display_name": "Asha Rao"})
    link = await keep(w)
    by_admin = await w.service.open(asking("ravi"), link.document_id, OpenVia.SHEET)
    by_sender = await w.service.open(asking("asha"), link.document_id, OpenVia.SHEET)
    assert by_admin.sent_by_name == by_sender.sent_by_name == "Asha Rao"


async def test_ma148_a_sender_no_longer_among_the_members_is_named_by_their_id() -> None:
    w = world()
    link = await keep(w, sent_by="mira")
    del w.store.of(PID).members["mira"]
    opened = await w.service.open(asking("asha"), link.document_id, OpenVia.SHEET)
    assert opened.sent_by_name == "mira"


async def test_ma148_a_download_is_its_own_opening_and_saves_the_file() -> None:
    w = world()
    link = await keep(w)
    seen: list[int] = []
    w.files.before_link = lambda: seen.append(len(w.store.of(PID).audit))
    shown = await w.service.open(asking("asha"), link.document_id, OpenVia.SHEET)
    saved = await w.service.open(asking("asha"), link.document_id, OpenVia.DOWNLOAD)
    assert seen == [2, 3]  # each opening's row before its link
    assert shown.url.endswith("&as=inline")
    assert saved.url.endswith("&as=attachment")
    assert "for=300" in saved.url
    assert (saved.name, saved.mime, saved.size, saved.sent_by_name) == ("slip.png", Mime.PNG, len(PNG), "asha")
    rows = w.store.of(PID).audit
    assert [(r.action, r.via) for r in rows[1:]] == [
        (AuditAction.OPEN, OpenVia.SHEET),
        (AuditAction.OPEN, OpenVia.DOWNLOAD),
    ]
    assert rows[-1].after == {"expires_at": (NOW + timedelta(minutes=5)).isoformat()}
    assert all(saved.url not in str(r.after) for r in rows)


JPEG = b"\xff\xd8\xff\xe0made-up pixels"


@pytest.mark.parametrize(
    ("content", "sent_as", "kept_as", "mime"),
    [
        (JPEG, "x.html", "x.jpg", Mime.JPEG),
        (PNG, "x.html", "x.png", Mime.PNG),
        (PDF, "statement", "statement.pdf", Mime.PDF),
        (PDF, "statement.PDF", "statement.PDF", Mime.PDF),
    ],
)
async def test_ma148_s3_a_file_is_kept_shown_and_downloaded_under_its_types_extension(
    content: bytes, sent_as: str, kept_as: str, mime: Mime
) -> None:
    """S3: the name a file is kept under ends with the extension its bytes say, so a JPEG sent as `x.html` is shown and
    saved as `x.jpg`, and its audit row records that name."""
    w = world()
    link = await w.service.keep(
        SYSTEM, record_id="fd_1", content=content, name=sent_as, sent_by="asha", via=EventSource.MIGRATION
    )
    assert link.original_name == kept_as
    assert w.store.of(PID).documents[link.document_id].original_name == kept_as
    after = w.store.of(PID).audit[0].after
    assert after is not None
    assert after["name"] == kept_as
    shown = await w.service.open(asking("asha"), link.document_id, OpenVia.SHEET)
    saved = await w.service.open(asking("asha"), link.document_id, OpenVia.DOWNLOAD)
    assert (shown.name, shown.mime) == (kept_as, mime)
    assert f"&name={kept_as}&as=attachment" in saved.url


async def test_ma148_s1_a_sender_whose_id_cannot_be_a_key_part_is_refused_before_anything_is_put() -> None:
    w = world()
    w.store.add_member(PID, Member(member_id="mira.k", role=Role.MEMBER))  # a member id the key's safe set refuses
    with pytest.raises(ValueError, match="1 to 96 letters, digits"):
        await keep(w, sent_by="mira.k")
    assert w.files.log == []
    assert w.store.of(PID).documents == {}
    assert w.store.of(PID).audit == []


@pytest.mark.parametrize("via", list(OpenVia))
async def test_ma148_every_way_of_opening_keeps_the_same_refusals(via: OpenVia) -> None:
    w = world()
    link = await keep(w)
    with pytest.raises(FilesNotForViewersError):
        await w.service.open(asking("guest"), link.document_id, via)
    with pytest.raises(FileNotFoundForReaderError):
        await w.service.open(asking("mira"), link.document_id, via)
    with pytest.raises(FileNotFoundForReaderError):
        await w.service.open(asking("mira"), "0" * 32, via)
    with pytest.raises(NotAMemberError):
        await w.service.open(asking("stranger"), link.document_id, via)
    w.service._files = None  # noqa: SLF001 - the store goes, the rows stay  # pyright: ignore[reportPrivateUsage]
    with pytest.raises(FileStoreUnavailableError):
        await w.service.open(asking("asha"), link.document_id, via)
    assert len(w.store.of(PID).audit) == 1
    assert not [entry for entry in w.files.log if entry[0] == "link"]


async def test_ma148_no_file_store_is_a_503_and_writes_no_row() -> None:
    w = world()
    link = await keep(w)
    w.service._files = None  # noqa: SLF001 - the store goes, the rows stay  # pyright: ignore[reportPrivateUsage]
    with pytest.raises(FileStoreUnavailableError):
        await w.service.open(asking("asha"), link.document_id, OpenVia.SHEET)
    assert len(w.store.of(PID).audit) == 1


async def test_ma148_someone_not_in_the_household_opens_nothing() -> None:
    w = world()
    link = await keep(w)
    with pytest.raises(NotAMemberError):
        await w.service.open(asking("stranger"), link.document_id, OpenVia.SHEET)


async def test_ma148_the_write_service_checks_the_opener_again() -> None:
    """The write service refuses an opening `can_open` does not allow, whoever calls it."""
    w = world()
    link = await keep(w)
    document = w.store.of(PID).documents[link.document_id]
    writes = w.service._writes  # noqa: SLF001 - its own refusals  # pyright: ignore[reportPrivateUsage]
    later = NOW + timedelta(minutes=5)
    with pytest.raises(FileNotFoundForReaderError):
        await writes.record_opening(asking("mira"), document, via=OpenVia.SHEET, expires_at=later)
    with pytest.raises(FilesNotForViewersError):
        await writes.record_opening(asking("guest"), document, via=OpenVia.SHEET, expires_at=later)
    with pytest.raises(NotAMemberError):
        await writes.record_opening(asking("stranger"), document, via=OpenVia.SHEET, expires_at=later)
    with pytest.raises(InvalidInputError):
        await writes.record_opening(
            asking("asha"),
            document,
            via=OpenVia.SHEET,
            expires_at=datetime(2026, 12, 20, 10, 35),  # noqa: DTZ001 - the naive time refused
        )
    with pytest.raises(TypeError):
        await writes.record_opening(SYSTEM, document, via=OpenVia.SHEET, expires_at=later)  # pyright: ignore[reportArgumentType]
    assert len(w.store.of(PID).audit) == 1


async def test_ma148_a_document_kept_under_another_households_key_is_refused() -> None:
    w = world()
    link = await keep(w)
    document = w.store.of(PID).documents[link.document_id]
    moved = document.model_copy(update={"s3_key": "elsewhere/asha/2026/12/x"})
    writes = w.service._writes  # noqa: SLF001 - its own refusals  # pyright: ignore[reportPrivateUsage]
    with pytest.raises(InvalidInputError):
        await writes.link_document(SYSTEM, moved, "fd_2", "link:x")


# ---------- the sheet ----------


async def test_ma148_the_sheet_lists_only_the_files_the_reader_may_open() -> None:
    w = world()
    await keep(w, sent_by="asha")
    await keep(w, PDF, sent_by="mira")
    owner = await w.service.visible(Member(member_id="asha", role=Role.OWNER), PID, "fd_1")
    mira = await w.service.visible(Member(member_id="mira", role=Role.MEMBER), PID, "fd_1")
    guest = await w.service.visible(Member(member_id="guest", role=Role.VIEWER), PID, "fd_1")
    assert sorted(f.sent_by for f in owner) == ["asha", "mira"]
    assert [f.sent_by for f in mira] == ["mira"]
    assert guest == ()


# ---------- what a file gave (MA-463) ----------


async def tied(w: World) -> str:
    """A deposit with a rate and one payment, and a file kept with it: the file's id."""
    link = await keep(w)
    paid = Money(amount=Decimal(500), currency="INR")
    household = w.store.of(PID)
    household.states["fd_1"] = RecordState(
        record_id="fd_1",
        value=Money(amount=Decimal(1000), currency="INR"),
        as_of=NOW.date(),
        opened_on=NOW.date(),
        status=RecordStatus.OPEN,
        attrs={"rate": Decimal("7.1")},
        attrs_as_of={"rate": NOW.date()},
        seq=1,
    )
    household.events["fd_1"] = [
        Event(
            record_id="fd_1",
            seq=1,
            type=EventType.CONTRIBUTION,
            effective_date=NOW.date(),
            payload={"amount": paid},
            source=EventSource.MIGRATION,
            actor="system:migration",
            recorded_at=NOW,
        )
    ]
    return link.document_id


async def test_ma463_a_file_is_tied_to_figures_already_on_record_with_one_row_that_holds_no_amount() -> None:
    w = world()
    document_id = await tied(w)
    gave = (Gave(what="event.1", top=Decimal("0.5"), height=Decimal("0.1")), Gave(what="rate"))
    source, new = await w.service.link_source(SYSTEM, record_id="fd_1", document_id=document_id, gave=gave)
    household = w.store.of(PID)
    assert (new, source.gave, list(household.sources.values())) == (True, gave, [source])
    row = household.audit[-1]
    assert (row.action, row.entity, row.entity_id) == (AuditAction.LINK, AuditEntity.DOCUMENT, document_id)
    assert row.after == {"record_id": "fd_1", "gave": "event.1,rate"}
    rows = len(household.audit)
    again: tuple[SourceLink, bool] = await w.service.link_source(
        SYSTEM, record_id="fd_1", document_id=document_id, gave=gave[::-1]
    )
    assert (again, len(household.audit)) == ((source, False), rows)


async def test_ma463_a_figure_the_record_does_not_hold_ties_nothing() -> None:
    w = world()
    document_id = await tied(w)
    rows = len(w.store.of(PID).audit)
    for what in ("event.2", "principal"):
        with pytest.raises(InvalidInputError, match=what):
            await w.service.link_source(
                SYSTEM, record_id="fd_1", document_id=document_id, gave=(Gave(what="rate"), Gave(what=what))
            )
    assert (w.store.of(PID).sources, len(w.store.of(PID).audit)) == ({}, rows)


async def test_ma463_only_a_file_kept_with_the_record_is_tied_to_it() -> None:
    w = world()
    document_id = await tied(w)
    for record_id, doc in (("fd_2", document_id), ("fd_1", "0" * 32)):
        with pytest.raises(NotFoundError):
            await w.service.link_source(SYSTEM, record_id=record_id, document_id=doc, gave=(Gave(what="rate"),))


async def test_ma463_a_viewer_ties_nothing() -> None:
    w = world()
    document_id = await tied(w)
    with pytest.raises(ForbiddenError):
        await w.service.link_source(
            asking("guest"), record_id="fd_1", document_id=document_id, gave=(Gave(what="rate"),)
        )
    assert w.store.of(PID).sources == {}
