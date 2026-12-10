"""MA-270: the table's one door. A Scan is refused, every call is a span that names the operation and never a value,
and a throttled table is a 503."""

import threading
from collections.abc import Iterator
from decimal import Decimal
from typing import TYPE_CHECKING, Any, cast, override

import pytest
from botocore.exceptions import EndpointConnectionError
from opentelemetry.sdk.trace import ReadableSpan, TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter
from opentelemetry.trace import SpanKind, StatusCode

from mypaisa_agent.core.errors import ConflictError, UnavailableError
from mypaisa_agent.registry.client import DynamoTable, Item, Page
from mypaisa_agent.registry.errors import ForbiddenScanError
from mypaisa_agent.registry.keys import key
from mypaisa_agent.registry.serde import to_attribute
from tests.fakes import FakeDynamoClient, client_error

if TYPE_CHECKING:
    from mypy_boto3_dynamodb import DynamoDBClient
    from mypy_boto3_dynamodb.type_defs import TransactWriteItemTypeDef

pytestmark = pytest.mark.anyio

TABLE = "mypaisa-test-core"
PK = "PORTFOLIO#p-secret-id"
SK = "RECORD#r-secret-id"
AMOUNT = "987654.32"


@pytest.fixture
def spans() -> Iterator[InMemorySpanExporter]:
    exporter = InMemorySpanExporter()
    yield exporter
    exporter.clear()


def table_with(fake: FakeDynamoClient, exporter: InMemorySpanExporter) -> DynamoTable:
    provider = TracerProvider()
    provider.add_span_processor(SimpleSpanProcessor(exporter))
    return DynamoTable(cast("DynamoDBClient", fake), TABLE, tracer=provider.get_tracer("test"))


def only_span(exporter: InMemorySpanExporter) -> ReadableSpan:
    (span,) = exporter.get_finished_spans()
    return span


def holds_no_value(span: ReadableSpan) -> None:
    """No key, attribute value or amount anywhere in the span: its name, attributes, status or events."""
    text = repr(
        (
            span.name,
            dict(span.attributes or {}),
            span.status.description,
            [(e.name, dict(e.attributes or {})) for e in span.events],
        )
    )
    for secret in ("p-secret-id", "r-secret-id", AMOUNT, "salary"):
        assert secret not in text


ITEM: Item = {"pk": {"S": PK}, "sk": {"S": SK}, "amount": {"N": AMOUNT}, "note": {"S": "salary"}}


async def test_a_scan_is_refused_and_never_reaches_the_client(spans: InMemorySpanExporter) -> None:
    fake = FakeDynamoClient()
    table = table_with(fake, spans)
    with pytest.raises(ForbiddenScanError):
        table.scan(TableName=TABLE)
    with pytest.raises(ForbiddenScanError):
        table.get_paginator("scan")
    assert fake.calls == []


async def test_no_other_paginator_and_no_client_attribute_is_forwarded(spans: InMemorySpanExporter) -> None:
    fake = FakeDynamoClient()
    table = table_with(fake, spans)
    with pytest.raises(AttributeError):
        table.get_paginator("query")
    with pytest.raises(AttributeError):
        getattr(table, "parallel_scan")  # noqa: B009 - the attribute is looked up by name on purpose
    with pytest.raises(AttributeError):
        getattr(table, "delete_table")  # noqa: B009
    assert fake.calls == []


async def test_get_is_a_span_with_the_documented_attributes_and_no_values(spans: InMemorySpanExporter) -> None:
    fake = FakeDynamoClient(
        answers={"get_item": {"Item": ITEM, "ConsumedCapacity": {"TableName": TABLE, "CapacityUnits": 0.5}}}
    )
    got = await table_with(fake, spans).get(key(PK, SK), consistent_read=True)
    assert got == ITEM
    op, sent = fake.calls[0]
    assert op == "get_item"
    assert sent["ReturnConsumedCapacity"] == "TOTAL"
    assert sent["ConsistentRead"] is True
    span = only_span(spans)
    assert span.name == "dynamodb.GetItem"
    assert span.kind is SpanKind.CLIENT
    attrs = dict(span.attributes or {})
    assert attrs["db.system.name"] == "aws.dynamodb"
    assert attrs["db.operation.name"] == "GetItem"
    assert tuple(cast("tuple[str, ...]", attrs["aws.dynamodb.table_names"])) == (TABLE,)
    assert attrs["mypaisa.dynamodb.item_count"] == 1
    assert attrs["mypaisa.dynamodb.consumed_read_capacity"] == 0.5
    assert attrs["mypaisa.dynamodb.consumed_write_capacity"] == 0.0
    holds_no_value(span)


async def test_a_missing_item_is_none_with_a_count_of_nothing(spans: InMemorySpanExporter) -> None:
    fake = FakeDynamoClient(answers={"get_item": {}})
    assert await table_with(fake, spans).get(key(PK, SK)) is None
    assert dict(only_span(spans).attributes or {})["mypaisa.dynamodb.item_count"] == 0


async def test_put_sends_its_condition_and_counts_write_capacity(spans: InMemorySpanExporter) -> None:
    fake = FakeDynamoClient(answers={"put_item": {"ConsumedCapacity": {"WriteCapacityUnits": 1.0}}})
    await table_with(fake, spans).put(
        ITEM, condition="attribute_not_exists(#pk)", names={"#pk": "pk"}, values={":x": {"S": "y"}}
    )
    _, sent = fake.calls[0]
    assert sent["ConditionExpression"] == "attribute_not_exists(#pk)"
    assert sent["ExpressionAttributeNames"] == {"#pk": "pk"}
    assert sent["ExpressionAttributeValues"] == {":x": {"S": "y"}}
    assert sent["ReturnConsumedCapacity"] == "TOTAL"
    span = only_span(spans)
    assert span.name == "dynamodb.PutItem"
    assert dict(span.attributes or {})["mypaisa.dynamodb.consumed_write_capacity"] == 1.0
    holds_no_value(span)


async def test_a_plain_put_sends_no_condition(spans: InMemorySpanExporter) -> None:
    fake = FakeDynamoClient()
    await table_with(fake, spans).put(ITEM)
    _, sent = fake.calls[0]
    assert "ConditionExpression" not in sent
    assert "ExpressionAttributeNames" not in sent


async def test_a_put_whose_condition_fails_is_a_conflict(spans: InMemorySpanExporter) -> None:
    fake = FakeDynamoClient(fails=client_error("ConditionalCheckFailedException", "PutItem"))
    with pytest.raises(ConflictError):
        await table_with(fake, spans).put(ITEM, condition="attribute_not_exists(#pk)", names={"#pk": "pk"})
    span = only_span(spans)
    assert span.status.status_code is StatusCode.ERROR
    assert dict(span.attributes or {})["error.type"] == "ConditionalCheckFailedException"
    holds_no_value(span)


async def test_query_builds_its_key_condition_and_returns_a_page(spans: InMemorySpanExporter) -> None:
    last: Item = {"pk": {"S": PK}, "sk": {"S": SK}}
    fake = FakeDynamoClient(
        answers={
            "query": {"Items": [ITEM], "Count": 1, "LastEvaluatedKey": last, "ConsumedCapacity": {"CapacityUnits": 1}}
        }
    )
    page = await table_with(fake, spans).query(
        PK, sk_prefix="RECORD#", limit=5, exclusive_start_key=last, consistent_read=True, forward=False
    )
    assert page == Page(items=[ITEM], last_evaluated_key=last)
    _, sent = fake.calls[0]
    assert sent["KeyConditionExpression"] == "#pk = :pk AND begins_with(#sk, :prefix)"
    assert sent["ExpressionAttributeValues"] == {":pk": {"S": PK}, ":prefix": {"S": "RECORD#"}}
    assert sent["Limit"] == 5
    assert sent["ExclusiveStartKey"] == last
    assert sent["ScanIndexForward"] is False
    assert sent["ConsistentRead"] is True
    assert sent["ReturnConsumedCapacity"] == "TOTAL"
    span = only_span(spans)
    attrs = dict(span.attributes or {})
    assert span.name == "dynamodb.Query"
    assert attrs["mypaisa.dynamodb.item_count"] == 1
    assert attrs["mypaisa.dynamodb.consumed_read_capacity"] == 1.0
    assert attrs["aws.dynamodb.limit"] == 5
    assert attrs["aws.dynamodb.scan_forward"] is False
    holds_no_value(span)


async def test_query_by_range_and_by_partition_alone(spans: InMemorySpanExporter) -> None:
    fake = FakeDynamoClient(answers={"query": {"Items": [], "Count": 0}})
    table = table_with(fake, spans)
    page = await table.query(PK, sk_between=("EVENT#r1#0000000001", "EVENT#r1#0000000009"))
    assert page.last_evaluated_key is None
    await table.query(PK)
    (_, ranged), (_, whole) = fake.calls
    assert ranged["KeyConditionExpression"] == "#pk = :pk AND #sk BETWEEN :lo AND :hi"
    assert whole["KeyConditionExpression"] == "#pk = :pk"
    assert "Limit" not in whole
    assert "ExclusiveStartKey" not in whole


async def test_query_refuses_a_prefix_with_a_range_or_a_limit_below_one(spans: InMemorySpanExporter) -> None:
    table = table_with(FakeDynamoClient(), spans)
    with pytest.raises(ValueError, match="not both"):
        await table.query(PK, sk_prefix="A", sk_between=("A", "B"))
    with pytest.raises(ValueError, match="at least 1"):
        await table.query(PK, limit=0)


async def test_transact_write_sends_one_call_and_sums_capacity(spans: InMemorySpanExporter) -> None:
    fake = FakeDynamoClient(
        answers={"transact_write_items": {"ConsumedCapacity": [{"CapacityUnits": 2.0}, {"WriteCapacityUnits": 4.0}]}}
    )
    put: TransactWriteItemTypeDef = {"Put": {"TableName": TABLE, "Item": ITEM}}
    items = [put, put]
    await table_with(fake, spans).transact_write(items)
    ((op, sent),) = fake.calls
    assert op == "transact_write_items"
    assert sent["TransactItems"] == items
    assert sent["ReturnConsumedCapacity"] == "TOTAL"
    span = only_span(spans)
    attrs = dict(span.attributes or {})
    assert span.name == "dynamodb.TransactWriteItems"
    assert attrs["mypaisa.dynamodb.item_count"] == 2
    assert attrs["mypaisa.dynamodb.consumed_write_capacity"] == 6.0
    holds_no_value(span)


@pytest.mark.parametrize("count", [0, 101])
async def test_transact_write_refuses_none_or_more_than_100_items(count: int, spans: InMemorySpanExporter) -> None:
    fake = FakeDynamoClient()
    put: TransactWriteItemTypeDef = {"Put": {"TableName": TABLE, "Item": ITEM}}
    with pytest.raises(ValueError, match="from 1 to 100"):
        await table_with(fake, spans).transact_write([put] * count)
    assert fake.calls == []


@pytest.mark.parametrize(
    "code",
    ["ThrottlingException", "ProvisionedThroughputExceededException", "RequestLimitExceeded", "ServiceUnavailable"],
)
async def test_a_throttled_or_unavailable_table_is_unavailable(code: str, spans: InMemorySpanExporter) -> None:
    fake = FakeDynamoClient(fails=client_error(code, "GetItem"))
    with pytest.raises(UnavailableError):
        await table_with(fake, spans).get(key(PK, SK))
    span = only_span(spans)
    assert span.status.status_code is StatusCode.ERROR
    assert dict(span.attributes or {})["error.type"] == code
    holds_no_value(span)


async def test_an_unreachable_table_is_unavailable(spans: InMemorySpanExporter) -> None:
    fake = FakeDynamoClient(fails=EndpointConnectionError(endpoint_url="http://127.0.0.1:1"))
    with pytest.raises(UnavailableError):
        await table_with(fake, spans).query(PK)
    assert dict(only_span(spans).attributes or {})["error.type"] == "EndpointConnectionError"


async def test_another_client_error_is_raised_as_it_is_and_its_message_kept_out_of_the_span(
    spans: InMemorySpanExporter,
) -> None:
    error = client_error("ValidationException", "PutItem", f"bad value {AMOUNT} for p-secret-id")
    fake = FakeDynamoClient(fails=error)
    with pytest.raises(type(error)) as raised:
        await table_with(fake, spans).put(ITEM)
    assert raised.value is error
    span = only_span(spans)
    assert dict(span.attributes or {})["error.type"] == "ValidationException"
    holds_no_value(span)


async def test_the_call_runs_off_the_event_loop(spans: InMemorySpanExporter) -> None:
    threads: list[threading.Thread] = []

    class Recording(FakeDynamoClient):
        @override
        def get_item(self, **kwargs: Any) -> dict[str, Any]:
            threads.append(threading.current_thread())
            return super().get_item(**kwargs)

    await table_with(Recording(), spans).get(key(PK, SK))
    assert threads
    assert threads[0] is not threading.main_thread()


async def test_a_table_with_no_tracer_uses_the_global_one() -> None:
    table = DynamoTable(cast("DynamoDBClient", FakeDynamoClient()), TABLE)
    assert table.table_name == TABLE
    assert await table.get(key(PK, SK)) is None


def test_the_value_helper_writes_a_number_attribute() -> None:
    assert to_attribute(Decimal(AMOUNT)) == {"N": AMOUNT}
