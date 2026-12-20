"""MA-148 against AWS's own DynamoDB Local (docs/backend/files-design.md §3, §7): keeping a file is one transaction of
its `DOC#` item, its `DOCOF#` link and one audit row on the household's chain; keeping it again with the same record
writes nothing; with another record, only that link and its row; an opening is its own audit row, chained after the
rest; a record's files read back in one Query in the order they were sent. The file store is the in-memory fake (S3's
adapter is proved on moto in `tests/unit/test_gateways_s3.py`). Each test makes a table of its own and drops it."""

from datetime import timedelta

import pytest

from mypaisa_agent.domain.audit import OpenVia
from mypaisa_agent.domain.records import EventSource
from mypaisa_agent.domain.system import SystemActor
from mypaisa_agent.registry import keys
from mypaisa_agent.registry.documents import DynamoDocuments
from mypaisa_agent.registry.records import DynamoMembers, DynamoRecords
from mypaisa_agent.services.documents import DocumentService
from tests.fakes import FakeFiles
from tests.household import ARUN, MEERA, PID, as_principal, savings_draft
from tests.integration.test_records import Stack, audit_rows, partition, sk, stack

pytestmark = pytest.mark.anyio

__all__ = ["stack"]  # the records tests' own table fixture, made and dropped per test

SYSTEM = SystemActor(portfolio_id=PID)
PNG = b"\x89PNG\r\n\x1a\n" + b"made-up pixels"
PDF = b"%PDF-1.7\nmade-up pages"


def service(s: Stack, files: FakeFiles) -> DocumentService:
    return DocumentService(
        documents=DynamoDocuments(s.table),
        files=files,
        members=DynamoMembers(s.table),
        records=DynamoRecords(s.table),
        writes=s.writes,
        clock=s.clock,
    )


async def records_of(s: Stack, *names: str) -> list[str]:
    ids: list[str] = []
    for name in names:
        s.clock.tick()
        written = await s.writes.register(as_principal(ARUN), savings_draft(ARUN), f"reg-{name}")
        ids.append(written.record.record_id)
    return ids


async def test_ma148_keeping_a_file_is_one_transaction_with_its_audit_row(stack: Stack) -> None:
    (rid,) = await records_of(stack, "pot")
    files = FakeFiles()
    before = len(audit_rows(await partition(stack)))
    stack.clock.tick()
    link = await service(stack, files).keep(
        SYSTEM, record_id=rid, content=PNG, name="slip.png", sent_by="arun", via=EventSource.MIGRATION
    )
    items = await partition(stack)
    rows = audit_rows(items)
    assert len(rows) == before + 1
    row = rows[-1]
    assert (row["entity"], row["action"], row["entity_id"], row["document_id"]) == (
        "document",
        "create",
        link.document_id,
        link.document_id,
    )
    assert keys.doc_sk(link.document_id) in {sk(i) for i in items}
    assert await DynamoDocuments(stack.table).of_record(PID, rid) == [link]

    stack.clock.tick()
    again = await service(stack, files).keep(
        SYSTEM, record_id=rid, content=PNG, name="slip.png", sent_by="arun", via=EventSource.MIGRATION
    )
    assert again == link
    assert len(audit_rows(await partition(stack))) == before + 1


async def test_ma148_another_record_gets_only_its_link_and_an_opening_its_own_row(stack: Stack) -> None:
    first, second = await records_of(stack, "one", "two")
    files = FakeFiles()
    docs = service(stack, files)
    stack.clock.tick()
    kept = await docs.keep(
        SYSTEM, record_id=first, content=PDF, name="a.pdf", sent_by="meera", via=EventSource.MIGRATION
    )
    stack.clock.tick()
    await docs.keep(SYSTEM, record_id=second, content=PDF, name="a.pdf", sent_by="meera", via=EventSource.MIGRATION)
    assert [link.record_id for link in await DynamoDocuments(stack.table).of_record(PID, second)] == [second]
    stack.clock.tick()
    opened = await docs.open(as_principal(MEERA), kept.document_id, OpenVia.SHEET)
    assert opened.expires_at == stack.clock.now() + timedelta(minutes=5)
    rows = audit_rows(await partition(stack))
    assert [r["action"] for r in rows[-3:]] == ["create", "link", "open"]
    seqs = [int(str(r["seq"])) for r in rows]
    assert seqs == sorted(seqs)
    assert len([i for i in await partition(stack) if sk(i).startswith(keys.DOC)]) == 1


async def test_ma148_a_records_files_read_back_in_the_order_sent(stack: Stack) -> None:
    (rid,) = await records_of(stack, "pot")
    docs = service(stack, FakeFiles())
    sent: list[str] = []
    for content in (PNG, PDF):
        stack.clock.tick()
        link = await docs.keep(
            SYSTEM, record_id=rid, content=content, name="f", sent_by="arun", via=EventSource.MIGRATION
        )
        sent.append(link.document_id)
    assert [link.document_id for link in await DynamoDocuments(stack.table).of_record(PID, rid)] == sent
