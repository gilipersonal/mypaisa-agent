"""MA-148 (docs/backend/files-design.md §3): the kept files over the single table, on moto's DynamoDB in process (the
same writes on DynamoDB Local are `tests/integration/test_documents.py`'s).

Keeping a file writes its `DOC#` item, its first `DOCOF#` link and one chained audit row in one transaction; each item
is written once, so keeping it again is a `ConflictError` that writes nothing; a link to another record adds only that
link; an opening writes its audit row alone. A record's files read back in one Query, oldest sent first, and
`begins_with DOC#` never reads a `DOCOF#` item. Every name here is made up."""

import hashlib
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from decimal import Decimal

import boto3
import pytest
from moto import mock_aws
from mypy_boto3_dynamodb import DynamoDBClient

from mypaisa_agent.core.errors import ConflictError
from mypaisa_agent.domain.audit import AuditAction, AuditEntity, AuditEvent, OpenVia
from mypaisa_agent.domain.documents import Document, DocumentKind, DocumentLink, Mime, document_id_for
from mypaisa_agent.domain.records import EventSource
from mypaisa_agent.domain.sources import Gave, SourceLink
from mypaisa_agent.registry import keys
from mypaisa_agent.registry.client import DynamoTable
from mypaisa_agent.registry.documents import DynamoDocuments
from mypaisa_agent.registry.errors import InvalidKeyError
from mypaisa_agent.registry.records import DynamoUnitOfWork
from mypaisa_agent.registry.uow import read_audit_head
from mypaisa_agent.repositories.records import Change

pytestmark = pytest.mark.anyio

PID = "household"
TABLE = "mypaisa-test-documents"
T0 = datetime(2026, 12, 20, 10, 0, tzinfo=UTC)


@pytest.fixture(autouse=True)
def no_profile(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "testing")
    monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "testing")
    monkeypatch.setenv("AWS_CONFIG_FILE", "/dev/null")
    monkeypatch.setenv("AWS_SHARED_CREDENTIALS_FILE", "/dev/null")
    for name in ("AWS_PROFILE", "AWS_DEFAULT_PROFILE", "AWS_ENDPOINT_URL", "AWS_ENDPOINT_URL_DYNAMODB"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setattr(boto3, "DEFAULT_SESSION", None)


@pytest.fixture
def table() -> Iterator[DynamoTable]:
    with mock_aws():
        make = boto3.client  # pyright: ignore[reportUnknownMemberType, reportUnknownVariableType]
        client: DynamoDBClient = make("dynamodb", region_name="us-east-1")
        client.create_table(
            TableName=TABLE,
            KeySchema=[{"AttributeName": "pk", "KeyType": "HASH"}, {"AttributeName": "sk", "KeyType": "RANGE"}],
            AttributeDefinitions=[
                {"AttributeName": "pk", "AttributeType": "S"},
                {"AttributeName": "sk", "AttributeType": "S"},
            ],
            BillingMode="PAY_PER_REQUEST",
        )
        yield DynamoTable(client, TABLE)


def document(content: bytes, at: datetime = T0, sent_by: str = "asha") -> Document:
    sha = hashlib.sha256(content).hexdigest()
    document_id = document_id_for(sent_by, sha)
    return Document(
        document_id=document_id,
        sent_by=sent_by,
        original_name="slip.png",
        mime=Mime.PNG,
        size=len(content),
        sha256=sha,
        s3_key=f"{PID}/{sent_by}/{at:%Y}/{at:%m}/{document_id}",
        sent_at=at,
        via=EventSource.MIGRATION,
        kind=DocumentKind.PHOTO,
        caption="the deposit slip",
    )


def audit(doc: Document, action: AuditAction = AuditAction.CREATE) -> AuditEvent:
    return AuditEvent(
        actor="system:migration",
        via=EventSource.MIGRATION,
        action=action,
        entity=AuditEntity.DOCUMENT,
        entity_id=doc.document_id,
        after={"record_id": "fd_1"},
        document_id=doc.document_id,
    )


def change(key: str, at: datetime = T0) -> Change:
    return Change(idempotency_key=key, request_hash="h" * 64, at=at)


async def items(table: DynamoTable, prefix: str) -> list[str]:
    page = await table.query(keys.portfolio_pk(PID), sk_prefix=prefix, consistent_read=True)
    return [str(i["sk"]["S"]) for i in page.items]  # pyright: ignore[reportTypedDictNotRequiredAccess]


async def test_ma148_keeping_writes_the_document_its_link_and_one_chained_row(table: DynamoTable) -> None:
    uow, docs = DynamoUnitOfWork(table), DynamoDocuments(table)
    doc = document(b"one")
    link = DocumentLink.of(doc, "fd_1")
    await uow.keep_document(PID, document=doc, link=link, audit=audit(doc), change=change("keep:1"))
    assert await docs.get(PID, doc.document_id) == doc
    assert await docs.of_record(PID, "fd_1") == [link]
    assert await docs.of_record(PID, "fd_2") == []
    assert await docs.get(PID, "0" * 32) is None
    assert len(await items(table, keys.AUDIT)) == 1
    head = await read_audit_head(table, PID)
    assert head is not None
    assert head.seq == 1


async def test_ma148_keeping_it_again_is_a_conflict_that_writes_nothing(table: DynamoTable) -> None:
    uow = DynamoUnitOfWork(table)
    doc = document(b"one")
    link = DocumentLink.of(doc, "fd_1")
    await uow.keep_document(PID, document=doc, link=link, audit=audit(doc), change=change("keep:1"))
    with pytest.raises(ConflictError):
        await uow.keep_document(PID, document=doc, link=link, audit=audit(doc), change=change("keep:2"))
    assert len(await items(table, keys.AUDIT)) == 1


async def test_ma148_a_link_to_another_record_adds_only_that_link(table: DynamoTable) -> None:
    uow, docs = DynamoUnitOfWork(table), DynamoDocuments(table)
    doc = document(b"one")
    await uow.keep_document(
        PID, document=doc, link=DocumentLink.of(doc, "fd_1"), audit=audit(doc), change=change("keep:1")
    )
    second = DocumentLink.of(doc, "fd_2")
    await uow.link_document(PID, link=second, audit=audit(doc, AuditAction.LINK), change=change("link:1"))
    assert await docs.of_record(PID, "fd_2") == [second]
    assert await items(table, keys.DOC) == [keys.doc_sk(doc.document_id)]  # begins_with DOC# reads no DOCOF#
    with pytest.raises(ConflictError):
        await uow.link_document(PID, link=second, audit=audit(doc, AuditAction.LINK), change=change("link:2"))
    assert len(await items(table, keys.AUDIT)) == 2


async def test_ma148_a_records_files_read_back_oldest_sent_first(table: DynamoTable) -> None:
    uow, docs = DynamoUnitOfWork(table), DynamoDocuments(table)
    later, earlier = document(b"later", T0 + timedelta(days=1)), document(b"earlier", T0)
    for n, doc in enumerate((later, earlier)):
        await uow.keep_document(
            PID, document=doc, link=DocumentLink.of(doc, "fd_1"), audit=audit(doc), change=change(f"keep:{n}", T0)
        )
    assert [link.document_id for link in await docs.of_record(PID, "fd_1")] == [earlier.document_id, later.document_id]


async def test_ma148_an_opening_writes_its_audit_row_alone(table: DynamoTable) -> None:
    uow = DynamoUnitOfWork(table)
    doc = document(b"one")
    await uow.keep_document(
        PID, document=doc, link=DocumentLink.of(doc, "fd_1"), audit=audit(doc), change=change("keep:1")
    )
    opening = AuditEvent(
        actor="asha",
        via=OpenVia.SHEET,
        action=AuditAction.OPEN,
        entity=AuditEntity.DOCUMENT,
        entity_id=doc.document_id,
        after={"expires_at": (T0 + timedelta(minutes=5)).isoformat()},
        document_id=doc.document_id,
    )
    await uow.record_opening(PID, audit=opening, change=change("open:1", T0 + timedelta(seconds=1)))
    assert len(await items(table, keys.AUDIT)) == 2
    assert len(await items(table, keys.DOC)) == 1
    head = await read_audit_head(table, PID)
    assert head is not None
    assert head.seq == 2


async def test_ma148_a_link_that_does_not_copy_its_document_is_refused(table: DynamoTable) -> None:
    uow = DynamoUnitOfWork(table)
    doc, other = document(b"one"), document(b"two")
    with pytest.raises(ValueError, match="copies the document"):
        await uow.keep_document(
            PID, document=doc, link=DocumentLink.of(other, "fd_1"), audit=audit(doc), change=change("keep:1")
        )
    assert await items(table, keys.DOC) == []


def test_ma148_the_keys_of_a_kept_file() -> None:
    assert keys.doc_sk("abc") == "DOC#abc"
    assert keys.doc_of_sk("fd_1", T0, "abc") == "DOCOF#fd_1#2026-12-20T10:00:00.000000Z#abc"
    assert keys.doc_of_prefix("fd_1") == "DOCOF#fd_1#"
    with pytest.raises(InvalidKeyError):
        keys.doc_sk("a#b")


async def test_ma463_what_a_file_gave_is_written_once_with_one_row_and_read_back_oldest_first(
    table: DynamoTable,
) -> None:
    uow, docs = DynamoUnitOfWork(table), DynamoDocuments(table)
    doc = document(b"one")
    gave = (Gave(what="event.2", top=Decimal("0.12345"), height=Decimal("0.05")), Gave(what="rate"))
    first = SourceLink.of("fd_1", doc.document_id, T0, gave)
    second = SourceLink.of("fd_1", doc.document_id, T0 + timedelta(hours=1), (Gave(what="event.3"),))
    other = SourceLink.of("fd_2", doc.document_id, T0, (Gave(what="rate"),))
    for n, link in enumerate((second, first, other)):
        await uow.link_source(PID, source=link, audit=audit(doc, AuditAction.LINK), change=change(f"gave:{n}"))
    assert await docs.sources_of(PID, "fd_1") == [first, second]
    assert await docs.sources_of(PID, "fd_2") == [other]
    assert len(await items(table, keys.AUDIT)) == 3
    with pytest.raises(ConflictError):
        await uow.link_source(PID, source=first, audit=audit(doc, AuditAction.LINK), change=change("gave:9"))
    assert len(await items(table, keys.AUDIT)) == 3
