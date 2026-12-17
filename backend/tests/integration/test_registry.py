"""MA-270 against AWS's own DynamoDB Local (MA-387): the registry's round trips, its queries and signed pages, and the
transaction's refusals as DynamoDB itself makes them. Each test makes a table of its own and drops it."""

import os
import uuid
from collections.abc import AsyncIterator
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import TYPE_CHECKING, cast

import boto3
import pytest
from botocore.exceptions import EndpointConnectionError
from pydantic import BaseModel, ConfigDict

from local import aws, config
from mypaisa_agent.core.errors import ConflictError
from mypaisa_agent.domain.money import Money
from mypaisa_agent.registry import keys
from mypaisa_agent.registry.client import DynamoTable, Item
from mypaisa_agent.registry.errors import (
    AuditChainMismatchError,
    DuplicateIdempotencyKeyError,
    ForbiddenScanError,
    OptimisticLockError,
)
from mypaisa_agent.registry.pagination import CursorCodec
from mypaisa_agent.registry.serde import from_attributes, from_item, to_item
from mypaisa_agent.registry.uow import GENESIS, TransactWriteUnit, chain_hash, read_audit_head
from tests.integration.scratch import scratch_table

if TYPE_CHECKING:
    from mypy_boto3_dynamodb import DynamoDBClient

pytestmark = pytest.mark.anyio

ENDPOINT = os.environ.get("MYPAISA_TEST_DYNAMODB_ENDPOINT", f"http://{config.HOST}:8000")
PID = "p1"
PK = keys.portfolio_pk(PID)
T0 = datetime(2026, 12, 2, 9, 0, tzinfo=UTC)


class Rec(BaseModel):
    model_config = ConfigDict(frozen=True)

    name: str
    value: Money
    version: int = 1


class Row(BaseModel):
    actor: str
    action: str
    entity_id: str


@pytest.fixture
async def table() -> AsyncIterator[DynamoTable]:
    client: DynamoDBClient = boto3.client(  # pyright: ignore[reportUnknownMemberType]
        "dynamodb",
        endpoint_url=config.require_loopback(ENDPOINT),
        region_name=config.REGION,
        aws_access_key_id=aws.KEY,
        aws_secret_access_key=aws.KEY,
    )
    try:
        client.list_tables(Limit=1)
    except EndpointConnectionError:
        pytest.fail(f"DynamoDB Local is not answering at {ENDPOINT}: start it with scripts/local/stack.sh up")
    name = f"mypaisa-test-{uuid.uuid4().hex[:12]}"
    scratch_table(client, name)
    yield DynamoTable(client, name)
    client.delete_table(TableName=name)


def sk_of(item: Item) -> str:
    return item["sk"].get("S", "")


def rec(name: str, amount: str = "2050.00", version: int = 1) -> Rec:
    return Rec(name=name, value=Money(amount=Decimal(amount), currency="GBP"), version=version)


async def create(table: DynamoTable, record_id: str, *, at: datetime = T0) -> None:
    """A new record and its audit row, chained to the head as it stands."""
    unit = TransactWriteUnit(table, PID)
    unit.put_new(to_item(rec(record_id), keys.key(PK, keys.record_sk(record_id))))
    unit.audit(Row(actor="m1", action="create", entity_id=record_id), ts=at, head=await read_audit_head(table, PID))
    await unit.commit()


async def audit_rows(table: DynamoTable) -> list[dict[str, object]]:
    page = await table.query(PK, sk_prefix=keys.AUDIT, consistent_read=True)
    return [from_attributes(i) for i in page.items]


async def test_a_put_reads_back_with_its_money_at_two_places(table: DynamoTable) -> None:
    k = keys.key(PK, keys.record_sk("r1"))
    await table.put(to_item(rec("r1"), k))
    item = await table.get(k, consistent_read=True)
    assert item is not None
    # The stored spelling is not relied on: a top-level number comes back as 2050 (MA-387), and DynamoDB Local kept
    # this one, inside a map, as 2050.00. Only the value is the store's; Money puts the pence back on read.
    assert cast("dict[str, object]", from_attributes(item)["value"])["amount"] == Decimal(2050)
    back = from_item(item, Rec)
    assert str(back.value.amount) == "2050.00"
    assert back == rec("r1")
    assert await table.get(keys.key(PK, keys.record_sk("nobody")), consistent_read=True) is None


async def test_money_read_from_a_top_level_number_that_lost_its_zeros_gets_them_back(table: DynamoTable) -> None:
    k = keys.key(PK, keys.record_sk("flat"))
    await table.put({"pk": {"S": k["pk"]}, "sk": {"S": k["sk"]}, "amount": {"N": "2050.00"}, "currency": {"S": "INR"}})
    item = await table.get(k, consistent_read=True)
    assert item is not None
    assert item["amount"] == {"N": "2050"}
    assert str(from_item(item, Money).amount) == "2050.00"


async def test_a_conditional_put_that_fails_is_a_conflict(table: DynamoTable) -> None:
    item = to_item(rec("r1"), keys.key(PK, keys.record_sk("r1")))
    await table.put(item, condition="attribute_not_exists(#pk)", names={"#pk": "pk"})
    with pytest.raises(ConflictError):
        await table.put(item, condition="attribute_not_exists(#pk)", names={"#pk": "pk"})


async def test_a_query_returns_one_kind_of_item_in_key_order_either_way(table: DynamoTable) -> None:
    for seq in (10, 2, 1):
        await table.put(to_item(rec(f"e{seq}"), keys.key(PK, keys.event_sk("r1", seq))))
    await table.put(to_item(rec("other"), keys.key(PK, keys.event_sk("r10", 1))))  # r10's events are not r1's
    for rid in ("rb", "ra"):
        await table.put(to_item(rec(rid), keys.key(PK, keys.record_sk(rid))))
    await table.put(to_item(rec("elsewhere"), keys.key(keys.portfolio_pk("p2"), keys.record_sk("rz"))))

    events = await table.query(PK, sk_prefix=keys.event_prefix("r1"), consistent_read=True)
    assert [keys.parse_event_sk(sk_of(i)).seq for i in events.items] == [1, 2, 10]
    newest_first = await table.query(PK, sk_prefix=keys.event_prefix("r1"), forward=False, consistent_read=True)
    assert [keys.parse_event_sk(sk_of(i)).seq for i in newest_first.items] == [10, 2, 1]
    records = await table.query(PK, sk_prefix=keys.RECORD, consistent_read=True)
    assert [keys.parse_record_sk(sk_of(i)) for i in records.items] == ["ra", "rb"]
    ranged = await table.query(PK, sk_between=(keys.event_sk("r1", 2), keys.event_sk("r1", 10)), consistent_read=True)
    assert len(ranged.items) == 2


async def test_pages_follow_real_last_evaluated_keys_through_the_signed_cursor(table: DynamoTable) -> None:
    ids = [f"r{i:02d}" for i in range(7)]
    for rid in ids:
        await table.put(to_item(rec(rid), keys.key(PK, keys.record_sk(rid))))
    codec = CursorCodec(b"s" * 32)
    scope = f"{PK}|records"
    seen: list[str] = []
    tokens: list[str] = []
    start = None
    while True:
        page = await table.query(PK, sk_prefix=keys.RECORD, limit=3, exclusive_start_key=start, consistent_read=True)
        seen += [keys.parse_record_sk(sk_of(i)) for i in page.items]
        if page.last_evaluated_key is None:
            break
        token = codec.encode(page.last_evaluated_key, scope)
        tokens.append(token)
        start = codec.decode(token, scope)
    assert seen == ids
    assert len(tokens) == 2  # pages of 3, 3 and 1


async def test_the_audit_chain_links_each_row_to_the_last_and_verifies_as_read(table: DynamoTable) -> None:
    for i, rid in enumerate(("r1", "r2", "r3")):
        await create(table, rid, at=T0 + timedelta(seconds=i))
    rows = await audit_rows(table)
    assert [r["seq"] for r in rows] == [1, 2, 3]
    prev = GENESIS
    for r in rows:
        assert r["prev_hash"] == prev
        content = {k: v for k, v in r.items() if k not in {"prev_hash", "hash"}}
        assert chain_hash(prev, content) == r["hash"]
        prev = str(r["hash"])
    head = await read_audit_head(table, PID)
    assert head is not None
    assert (head.hash, head.seq) == (prev, 3)


async def test_an_edited_audit_row_no_longer_verifies(table: DynamoTable) -> None:
    await create(table, "r1")
    (row,) = await audit_rows(table)
    tampered = {**row, "actor": "someone-else"}
    content = {k: v for k, v in tampered.items() if k not in {"prev_hash", "hash"}}
    assert chain_hash(GENESIS, content) != row["hash"]


async def test_a_versioned_write_that_loses_the_race_is_an_optimistic_lock_error(table: DynamoTable) -> None:
    await create(table, "r1")
    k = keys.key(PK, keys.record_sk("r1"))
    read_by_both = await read_audit_head(table, PID)

    first = TransactWriteUnit(table, PID)
    first.put_versioned(to_item(rec("r1", "100.00"), k), expected_version=1)
    first.audit(Row(actor="m1", action="update", entity_id="r1"), ts=T0, head=read_by_both)
    await first.commit()

    second = TransactWriteUnit(table, PID)
    second.put_versioned(to_item(rec("r1", "999.00"), k), expected_version=1)
    second.audit(Row(actor="m2", action="update", entity_id="r1"), ts=T0, head=read_by_both)
    with pytest.raises(OptimisticLockError):
        await second.commit()

    item = await table.get(k, consistent_read=True)
    assert item is not None
    stored = from_item(item, Rec)
    assert (stored.version, str(stored.value.amount)) == (2, "100.00")


async def test_a_versioned_delete_holds_its_condition_too(table: DynamoTable) -> None:
    await create(table, "r1")
    k = keys.key(PK, keys.record_sk("r1"))
    stale = TransactWriteUnit(table, PID)
    stale.delete_versioned(k, expected_version=7)
    stale.audit(Row(actor="m1", action="delete", entity_id="r1"), ts=T0, head=await read_audit_head(table, PID))
    with pytest.raises(OptimisticLockError):
        await stale.commit()
    current = TransactWriteUnit(table, PID)
    current.delete_versioned(k, expected_version=1)
    current.audit(Row(actor="m1", action="delete", entity_id="r1"), ts=T0, head=await read_audit_head(table, PID))
    await current.commit()
    assert await table.get(k, consistent_read=True) is None


async def test_a_repeated_idempotency_key_is_a_duplicate(table: DynamoTable) -> None:
    for attempt in range(2):
        unit = TransactWriteUnit(table, PID)
        unit.idempotency("req-1", request_hash="h1", expires_at=T0 + timedelta(days=30))
        unit.audit(Row(actor="m1", action="confirm", entity_id="r1"), ts=T0, head=await read_audit_head(table, PID))
        if attempt == 0:
            await unit.commit()
        else:
            with pytest.raises(DuplicateIdempotencyKeyError):
                await unit.commit()
    assert len(await audit_rows(table)) == 1


async def test_a_wrong_audit_head_is_a_chain_mismatch(table: DynamoTable) -> None:
    await create(table, "r1")
    head = await read_audit_head(table, PID)
    assert head is not None
    for stale in (head.model_copy(update={"hash": "f" * 64}), None):
        unit = TransactWriteUnit(table, PID)
        unit.put_new(to_item(rec("r2"), keys.key(PK, keys.record_sk("r2"))))
        unit.audit(Row(actor="m1", action="create", entity_id="r2"), ts=T0 + timedelta(seconds=1), head=stale)
        with pytest.raises(AuditChainMismatchError):
            await unit.commit()
    assert await table.get(keys.key(PK, keys.record_sk("r2")), consistent_read=True) is None


async def test_one_failing_condition_writes_nothing_at_all(table: DynamoTable) -> None:
    await create(table, "taken")
    head_before = await read_audit_head(table, PID)
    unit = TransactWriteUnit(table, PID)
    unit.put_new(to_item(rec("fresh"), keys.key(PK, keys.record_sk("fresh"))))
    unit.put_new(to_item(rec("taken"), keys.key(PK, keys.record_sk("taken"))))  # already there: fails
    unit.idempotency("req-9", request_hash="h1", expires_at=T0 + timedelta(days=30))
    unit.audit(Row(actor="m1", action="create", entity_id="fresh"), ts=T0 + timedelta(seconds=5), head=head_before)
    with pytest.raises(ConflictError) as raised:
        await unit.commit()
    assert type(raised.value) is ConflictError
    assert await table.get(keys.key(PK, keys.record_sk("fresh")), consistent_read=True) is None
    assert await table.get(keys.key(PK, keys.idempotency_sk("req-9")), consistent_read=True) is None
    assert len(await audit_rows(table)) == 1
    assert await read_audit_head(table, PID) == head_before


async def test_a_scan_is_refused_against_the_real_table(table: DynamoTable) -> None:
    await table.put(to_item(rec("r1"), keys.key(PK, keys.record_sk("r1"))))
    with pytest.raises(ForbiddenScanError):
        table.scan()
    with pytest.raises(ForbiddenScanError):
        table.get_paginator("scan")
