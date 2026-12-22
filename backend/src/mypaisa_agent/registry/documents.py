"""The kept files over the single table (MA-148, docs/backend/files-design.md §3): `repositories/documents.py`'s
`DocumentStore`.

A file is `DOC#<document_id>` in its household's partition, and each record it is kept with lists it as
`DOCOF#<record_id>#<sent at>#<document_id>` (`registry/keys.py`), copying the document's display fields, so a record's
files are one Query and no index is added (§4.1). Both are written once by the unit of work
(`registry/uow.py`'s `ChangeWriter.keep_document` and `link_document`), with their audit row; nothing here writes.
What each file gave a record (MA-463) is `GAVE#<record_id>#<source_id>`, written once the same way (`link_source`).
Every item carries `schema_version`, and one read back at another is refused (`SchemaVersionError`)."""

from mypaisa_agent.domain.documents import Document, DocumentLink
from mypaisa_agent.domain.sources import SourceLink
from mypaisa_agent.registry import keys
from mypaisa_agent.registry.client import DynamoTable, Item
from mypaisa_agent.registry.records import load


class DynamoDocuments:
    __slots__ = ("_table",)

    def __init__(self, table: DynamoTable) -> None:
        self._table = table

    async def get(self, portfolio_id: str, document_id: str) -> Document | None:
        k = keys.key(keys.portfolio_pk(portfolio_id), keys.doc_sk(document_id))
        item = await self._table.get(k, consistent_read=True)
        return None if item is None else load(item, Document)

    async def of_record(self, portfolio_id: str, record_id: str) -> list[DocumentLink]:
        """The record's files, oldest sent first: one Query on `DOCOF#<record_id>#`, page after page, read strongly."""
        return [load(i, DocumentLink) for i in await self._every(portfolio_id, keys.doc_of_prefix(record_id))]

    async def sources_of(self, portfolio_id: str, record_id: str) -> list[SourceLink]:
        """What the record's files gave it (MA-463), oldest link first: one Query on `GAVE#<record_id>#`."""
        found = [load(i, SourceLink) for i in await self._every(portfolio_id, keys.gave_prefix(record_id))]
        return sorted(found, key=lambda x: (x.linked_at, x.source_id))

    async def _every(self, portfolio_id: str, prefix: str) -> list[Item]:
        pk, items, start = keys.portfolio_pk(portfolio_id), list[Item](), None
        while True:
            page = await self._table.query(pk, sk_prefix=prefix, exclusive_start_key=start, consistent_read=True)
            items.extend(page.items)
            if page.last_evaluated_key is None:
                return items
            start = page.last_evaluated_key
