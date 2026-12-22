"""The ports the kept files are read and kept through (MA-148, docs/backend/files-design.md §3). The table's adapter is
`registry/documents.py`'s; S3's is `gateways/s3.py`'s; the in-memory fakes are in `tests/fakes.py`. The rows a file
adds (its `DOC#` item, its `DOCOF#` link and their audit row) are written by the unit of work
(`repositories/records.py`'s `UnitOfWork`), through the one write service.

Every read takes the household's id first: the household is the key every item lives under (§4.5, Isolation)."""

from datetime import timedelta
from typing import Protocol

from mypaisa_agent.domain.documents import Document, DocumentLink, Mime
from mypaisa_agent.domain.sources import SourceLink


class DocumentStore(Protocol):
    async def get(self, portfolio_id: str, document_id: str) -> Document | None:
        """The household's `DOC#<document_id>` item, read strongly; `None` if no such file is kept."""
        ...

    async def of_record(self, portfolio_id: str, record_id: str) -> list[DocumentLink]:
        """The record's files: one Query, begins_with `DOCOF#<record_id>#`, oldest sent first."""
        ...

    async def sources_of(self, portfolio_id: str, record_id: str) -> list[SourceLink]:
        """Which of the record's figures its files gave (MA-463): one Query, begins_with `GAVE#<record_id>#`, oldest
        link first."""
        ...


class FileStore(Protocol):
    """Where the files' bytes are kept. It has no delete: nothing kept is ever removed (§4.6)."""

    async def put(self, key: str, content: bytes, *, sha256: str, mime: Mime) -> None:
        """Keep `content` under `key`, once: the store checks it against `sha256` (64 lowercase hex) as it takes it,
        and writes only if nothing is there. The same bytes already there is no fault (a retry); other bytes there is
        a `ConflictError`. A store that cannot be reached, or refuses, is a `FileStoreUnavailableError`."""
        ...

    async def link(self, key: str, *, name: str, mime: Mime, expires_in: timedelta, attachment: bool = False) -> str:
        """A link that opens the file under `key` for `expires_in`, as `mime`, named `name`, never cached; signed
        here, with no call to the store. `attachment` saves the file under `name` whatever its type (a download)."""
        ...
