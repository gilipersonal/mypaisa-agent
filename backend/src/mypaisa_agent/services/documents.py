"""Keeping a file and opening it (ARCHITECTURE §4.6; MA-148, docs/backend/files-design.md §1, §3, §4).

**Keep** (`DocumentService.keep`): the file is checked first, by its own bytes (`domain/documents.py`'s `sniff`: a
JPEG, PNG, WebP, HEIC or PDF) and its size (1 byte to 20 MB); then the sender and the record are checked; then its
bytes are put into the file store, once, under `<household>/<member>/<yyyy>/<mm>/<document_id>`; and only then are its
rows written through the one write service (`services/records.py`), its `DOC#` item, its `DOCOF#` link and their audit
row, in one transaction. Its name is kept with the extension of the type its bytes say (`kept_name`: a JPEG sent as
`x.html` is kept, shown and downloaded as `x.jpg`). A failed put writes no row. The document's id comes from its sender
and its SHA-256, so the same file kept again with the same record changes nothing, and with another record adds only
that link; a retry after the rows failed puts the same bytes under the same key (in the same month), which the store
takes as no fault.

**Open** (`DocumentService.open`): who asks must be a member (else `NotAMemberError`); a viewer opens nothing (403
`not_for_viewers`); a file that is not kept, or that `domain/access.py`'s `can_open` keeps from the reader, is 404
`file_not_found`, so its existence is never confirmed; with no file store set up here, 503 `files_unavailable`. Then
the opening's audit row is written, and only after it the link is signed, for five minutes (`OPEN_FOR`). It answers
what the app's viewer shows beside the file: its name, type, size, caption, when it was sent, and who sent it by their
display name, else their member id. Opened `via` the sheet, an image or a PDF is shown inline; downloaded
(`OpenVia.DOWNLOAD`), the same checks and its own audit row, its link always saves the file under its name.

**What it gave** (`DocumentService.link_source`, MA-463): a file already kept with a record is tied to payments,
balances and details already on it, each checked to be there, in one write with its audit row (`domain/sources.py`).
Nothing on the record changes, and the same link again changes nothing.

**The sheet** (`DocumentService.visible`): the record's files the reader may open, for the Assets sheet's Files
section (`services/assets.py`); one the reader may not open is not listed."""

import hashlib
from collections.abc import Sequence
from datetime import datetime

from mypaisa_agent.core.errors import (
    FileNotFoundForReaderError,
    FileRefusedError,
    FilesNotForViewersError,
    FileStoreUnavailableError,
    FileTooLargeError,
    InvalidInputError,
    NotAMemberError,
    NotFoundError,
)
from mypaisa_agent.domain.access import can_open
from mypaisa_agent.domain.audit import OpenVia
from mypaisa_agent.domain.documents import (
    MAX_BYTES,
    OPEN_FOR,
    Document,
    DocumentLink,
    OpenLink,
    clean_caption,
    document_id_for,
    kept_name,
    kind_of,
    s3_key_for,
    sniff,
)
from mypaisa_agent.domain.members import Member, Principal, Role
from mypaisa_agent.domain.records import EventSource
from mypaisa_agent.domain.sources import Gave, SourceLink, event_name
from mypaisa_agent.domain.system import Writer
from mypaisa_agent.repositories.documents import DocumentStore, FileStore
from mypaisa_agent.repositories.records import Clock, MemberRepository, RecordRepository
from mypaisa_agent.services.records import RecordWriteService
from mypaisa_agent.wealth.ledger import entries

NO_STORE = "No file store is set up here: nothing is kept or opened."
NOT_KEPT = "There is no such file."
KEY_HASH_HEX = 16  # a link's idempotency key names its record by the first 16 hex of the record id's SHA-256


class DocumentService:
    def __init__(  # noqa: PLR0913 - its ports, by constructor
        self,
        *,
        documents: DocumentStore,
        files: FileStore | None,
        members: MemberRepository,
        records: RecordRepository,
        writes: RecordWriteService,
        clock: Clock,
    ) -> None:
        self._documents = documents
        self._files = files
        self._members = members
        self._records = records
        self._writes = writes
        self._clock = clock

    def _store(self) -> FileStore:
        if self._files is None:
            raise FileStoreUnavailableError(NO_STORE)
        return self._files

    async def keep(  # noqa: PLR0913 - the file and what it came with, keyword-only
        self,
        who: Writer,
        *,
        record_id: str,
        content: bytes,
        name: str,
        sent_by: str,
        via: EventSource,
        caption: str | None = None,
    ) -> DocumentLink:
        """Keep `content`, sent by `sent_by` as `name`, with the record `record_id`: checked, put, then written, as the
        module says. Returns the record's link to it, new or as it was."""
        files = self._store()
        if not content:
            msg = "The file is empty."
            raise FileRefusedError(msg)
        if len(content) > MAX_BYTES:
            msg = "A file is at most 20 MB."
            raise FileTooLargeError(msg)
        mime = sniff(content)
        if mime is None:
            msg = "Only a photo (JPEG, PNG, WebP or HEIC) or a PDF is kept."
            raise FileRefusedError(msg)
        pid = who.portfolio_id
        if await self._members.get(pid, sent_by) is None:
            msg = "The file's sender is not a member of this household."
            raise InvalidInputError(msg)
        if await self._records.get(pid, record_id) is None:
            msg = "There is no such record."
            raise NotFoundError(msg)
        sha256 = hashlib.sha256(content).hexdigest()
        document_id = document_id_for(sent_by, sha256)
        kept = await self._documents.get(pid, document_id)
        if kept is not None:
            return await self._link(who, kept, record_id)
        now = self._clock.now()
        document = Document(
            document_id=document_id,
            sent_by=sent_by,
            original_name=kept_name(name, mime),
            mime=mime,
            size=len(content),
            sha256=sha256,
            s3_key=s3_key_for(pid, sent_by, now, document_id),
            sent_at=now,
            via=via,
            kind=kind_of(mime),
            caption=clean_caption(caption),
        )
        await files.put(document.s3_key, content, sha256=sha256, mime=mime)
        return await self._writes.keep_document(who, document, record_id, f"keep:{document_id}")

    async def _link(self, who: Writer, kept: Document, record_id: str) -> DocumentLink:
        """A file already kept: its link to `record_id` as it is, or a new one."""
        for link in await self._documents.of_record(who.portfolio_id, record_id):
            if link.document_id == kept.document_id:
                return link
        record_key = hashlib.sha256(record_id.encode()).hexdigest()[:KEY_HASH_HEX]
        return await self._writes.link_document(who, kept, record_id, f"link:{kept.document_id}:{record_key}")

    async def link_source(
        self, who: Writer, *, record_id: str, document_id: str, gave: Sequence[Gave]
    ) -> tuple[SourceLink, bool]:
        """Say which of the record's figures its kept file `document_id` gave: a payment or a balance that stands, by
        its event, or a detail it holds. Returns the link, and whether it is new (MA-463)."""
        pid = who.portfolio_id
        kept = await self._documents.get(pid, document_id)
        with_it = {link.document_id for link in await self._documents.of_record(pid, record_id)}
        if kept is None or document_id not in with_it:
            msg = "The file is not kept with this record."
            raise NotFoundError(msg)
        state = await self._records.state(pid, record_id)
        if state is None:
            msg = "There is no such record."
            raise NotFoundError(msg)
        standing = {event_name(e.seq) for e in entries(await self._records.events(pid, record_id))}
        if missing := [g.what for g in gave if g.what not in standing and g.what not in state.attrs]:
            msg = f"The record has no {', '.join(missing)}."
            raise InvalidInputError(msg)
        source = SourceLink.of(record_id, document_id, self._clock.now(), tuple(gave))
        for link in await self._documents.sources_of(pid, record_id):
            if link.source_id == source.source_id:
                return link, False
        await self._writes.link_source(who, kept, source)
        return source, True

    async def _reader(self, who: Principal) -> Member:
        member = await self._members.get(who.portfolio_id, who.member_id)
        if member is None:
            msg = "You are not a member of this household."
            raise NotAMemberError(msg)
        return member

    async def visible(self, reader: Member, portfolio_id: str, record_id: str) -> tuple[DocumentLink, ...]:
        """The record's files `reader` may open, oldest sent first; a viewer's, none."""
        links = await self._documents.of_record(portfolio_id, record_id)
        return tuple(link for link in links if can_open(reader, link.sent_by))

    async def open(self, who: Principal, document_id: str, via: OpenVia) -> OpenLink:
        """Open a kept file: the checks in the module's order, the opening's audit row, then a five-minute link, saved
        as an attachment when `via` is a download."""
        member = await self._reader(who)
        if member.role is Role.VIEWER:
            msg = "A viewer opens no file."
            raise FilesNotForViewersError(msg)
        document = await self._documents.get(who.portfolio_id, document_id)
        if document is None or not can_open(member, document.sent_by):
            raise FileNotFoundForReaderError(NOT_KEPT)
        files = self._store()
        sender = await self._sender_name(who.portfolio_id, member, document.sent_by)
        expires_at: datetime = self._clock.now() + OPEN_FOR
        await self._writes.record_opening(who, document, via=via, expires_at=expires_at)
        url = await files.link(
            document.s3_key,
            name=document.original_name,
            mime=document.mime,
            expires_in=OPEN_FOR,
            attachment=via is OpenVia.DOWNLOAD,
        )
        return OpenLink(
            url=url,
            expires_at=expires_at,
            name=document.original_name,
            mime=document.mime,
            size=document.size,
            sent_by_name=sender,
            sent_at=document.sent_at,
            caption=document.caption,
        )

    async def _sender_name(self, portfolio_id: str, reader: Member, sent_by: str) -> str:
        """The name the household knows a file's sender by: their display name, else their member id (also when they
        are no longer among the household's members)."""
        sender = reader if reader.member_id == sent_by else await self._members.get(portfolio_id, sent_by)
        return sender.display_name if sender is not None and sender.display_name else sent_by
