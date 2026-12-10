"""The one door to the table (ARCHITECTURE §4.8): Get, Put, Query and TransactWriteItems, each off the event loop and
each an OpenTelemetry span. A Scan is refused in code: every read is a Query on one portfolio's partition.

A span names the table, the operation, how many items and how much capacity; never a key, an attribute's value or an
amount. A throttled or unavailable table is an `UnavailableError`, which the api answers with a 503."""

import asyncio
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from typing import TYPE_CHECKING, Literal, NoReturn

from botocore.exceptions import ClientError, ReadTimeoutError
from botocore.exceptions import ConnectionError as BotoConnectionError
from opentelemetry import trace
from opentelemetry.trace import SpanKind, Status, StatusCode, Tracer

from mypaisa_agent.core.errors import ConflictError, UnavailableError
from mypaisa_agent.registry.errors import ForbiddenScanError
from mypaisa_agent.registry.keys import Key

if TYPE_CHECKING:
    from mypy_boto3_dynamodb import DynamoDBClient
    from mypy_boto3_dynamodb.type_defs import (
        AttributeValueTypeDef,
        ConsumedCapacityTypeDef,
        PutItemInputTypeDef,
        QueryInputTypeDef,
        TransactWriteItemTypeDef,
    )

type Item = dict[str, AttributeValueTypeDef]

TRACER_NAME = "mypaisa_agent.registry"
MAX_TRANSACT_ITEMS = 100

# DynamoDB's own words for "too busy" and "not there just now"; each is a 503, never a 500.
UNAVAILABLE_CODES = frozenset(
    {
        "ThrottlingException",
        "ProvisionedThroughputExceededException",
        "RequestLimitExceeded",
        "ServiceUnavailable",
        "ServiceUnavailableException",
        "InternalServerError",
    }
)

_READS = frozenset({"GetItem", "Query"})

type Operation = Literal["GetItem", "PutItem", "Query", "TransactWriteItems"]


def error_code(e: ClientError) -> str:
    return str(e.response.get("Error", {}).get("Code", ""))


@dataclass(frozen=True, slots=True)
class Page:
    """One page of a Query: its items in key order, and where the next page starts (`None` on the last)."""

    items: list[Item]
    last_evaluated_key: Item | None


@dataclass(slots=True)
class _Measured:
    item_count: int = 0
    read_units: float = 0.0
    write_units: float = 0.0


class DynamoTable:
    """The single table, async. It holds the client and never hands out anything the client has but these four."""

    __slots__ = ("_client", "_table_name", "_tracer")

    def __init__(self, client: DynamoDBClient, table_name: str, tracer: Tracer | None = None) -> None:
        self._client = client
        self._table_name = table_name
        self._tracer = tracer or trace.get_tracer(TRACER_NAME)

    @property
    def table_name(self) -> str:
        return self._table_name

    # ---------- the four operations ----------

    async def get(self, key: Key, *, consistent_read: bool = False) -> Item | None:
        def call(m: _Measured) -> Item | None:
            out = self._client.get_item(
                TableName=self._table_name,
                Key=_key(key),
                ConsistentRead=consistent_read,
                ReturnConsumedCapacity="TOTAL",
            )
            item = out.get("Item")
            m.item_count = 0 if item is None else 1
            _measure(m, "GetItem", [out.get("ConsumedCapacity")])
            return item

        return await self._run("GetItem", call)

    async def put(
        self,
        item: Mapping[str, AttributeValueTypeDef],
        *,
        condition: str | None = None,
        names: Mapping[str, str] | None = None,
        values: Mapping[str, AttributeValueTypeDef] | None = None,
    ) -> None:
        """Write `item` whole. With a `condition` that fails, a `ConflictError`."""

        request: PutItemInputTypeDef = {
            "TableName": self._table_name,
            "Item": item,
            "ReturnConsumedCapacity": "TOTAL",
        }
        if condition is not None:
            request["ConditionExpression"] = condition
        if names:
            request["ExpressionAttributeNames"] = names
        if values:
            request["ExpressionAttributeValues"] = values

        def call(m: _Measured) -> None:
            try:
                out = self._client.put_item(**request)
            except ClientError as e:
                if error_code(e) == "ConditionalCheckFailedException":
                    msg = "The item changed or already exists."
                    raise ConflictError(msg) from e
                raise
            m.item_count = 1
            _measure(m, "PutItem", [out.get("ConsumedCapacity")])

        await self._run("PutItem", call)

    async def query(  # noqa: PLR0913 - a Query's own parameters, each keyword-only
        self,
        pk: str,
        *,
        sk_prefix: str | None = None,
        sk_between: tuple[str, str] | None = None,
        limit: int | None = None,
        exclusive_start_key: Mapping[str, AttributeValueTypeDef] | None = None,
        consistent_read: bool = False,
        forward: bool = True,
    ) -> Page:
        """One page of the items in partition `pk`, in sort-key order (`forward=False` for newest first), narrowed to
        an sk prefix or an inclusive sk range."""
        if sk_prefix is not None and sk_between is not None:
            msg = "a query takes an sk prefix or an sk range, not both"
            raise ValueError(msg)
        if limit is not None and limit < 1:
            msg = "a query's limit is at least 1"
            raise ValueError(msg)
        condition = "#pk = :pk"
        names = {"#pk": "pk"}
        values: dict[str, AttributeValueTypeDef] = {":pk": {"S": pk}}
        if sk_prefix is not None:
            condition += " AND begins_with(#sk, :prefix)"
            names["#sk"] = "sk"
            values[":prefix"] = {"S": sk_prefix}
        elif sk_between is not None:
            condition += " AND #sk BETWEEN :lo AND :hi"
            names["#sk"] = "sk"
            values[":lo"] = {"S": sk_between[0]}
            values[":hi"] = {"S": sk_between[1]}
        request: QueryInputTypeDef = {
            "TableName": self._table_name,
            "KeyConditionExpression": condition,
            "ExpressionAttributeNames": names,
            "ExpressionAttributeValues": values,
            "ConsistentRead": consistent_read,
            "ScanIndexForward": forward,
            "ReturnConsumedCapacity": "TOTAL",
        }
        if limit is not None:
            request["Limit"] = limit
        if exclusive_start_key is not None:
            request["ExclusiveStartKey"] = exclusive_start_key

        def call(m: _Measured) -> Page:
            out = self._client.query(**request)
            m.item_count = out.get("Count", len(out["Items"]))
            _measure(m, "Query", [out.get("ConsumedCapacity")])
            return Page(items=out["Items"], last_evaluated_key=out.get("LastEvaluatedKey"))

        return await self._run(
            "Query",
            call,
            {
                "aws.dynamodb.consistent_read": consistent_read,
                "aws.dynamodb.scan_forward": forward,
                **({"aws.dynamodb.limit": limit} if limit is not None else {}),
            },
        )

    async def transact_write(self, items: Sequence[TransactWriteItemTypeDef]) -> None:
        """One TransactWriteItems: all of `items` are written, or none. A cancelled transaction is raised as boto3's
        `TransactionCanceledException`, its `CancellationReasons` in order, for the unit of work to read."""
        if not 0 < len(items) <= MAX_TRANSACT_ITEMS:
            msg = f"a transaction writes from 1 to {MAX_TRANSACT_ITEMS} items"
            raise ValueError(msg)

        def call(m: _Measured) -> None:
            out = self._client.transact_write_items(TransactItems=items, ReturnConsumedCapacity="TOTAL")
            m.item_count = len(items)
            _measure(m, "TransactWriteItems", list(out.get("ConsumedCapacity", [])))

        await self._run("TransactWriteItems", call)

    # ---------- what it refuses ----------

    def scan(self, *_: object, **__: object) -> NoReturn:
        msg = "a Scan is refused: read with a Query on one portfolio's partition"
        raise ForbiddenScanError(msg)

    def get_paginator(self, operation_name: str) -> NoReturn:
        if "scan" in operation_name.lower():
            msg = "a Scan paginator is refused: page a Query with its cursor"
            raise ForbiddenScanError(msg)
        msg = f"no paginator: page with query() and its cursor, not {operation_name!r}"
        raise AttributeError(msg)

    # ---------- the span around each call ----------

    async def _run[T](
        self,
        operation: Operation,
        call: Callable[[_Measured], T],
        attributes: Mapping[str, bool | int] | None = None,
    ) -> T:
        with self._tracer.start_as_current_span(
            f"dynamodb.{operation}",
            kind=SpanKind.CLIENT,
            record_exception=False,  # an exception's message can quote a key; the span keeps only its class
            set_status_on_exception=False,
        ) as span:
            span.set_attributes(
                {
                    "db.system.name": "aws.dynamodb",
                    "db.operation.name": operation,
                    "aws.dynamodb.table_names": [self._table_name],
                    **(attributes or {}),
                }
            )
            measured = _Measured()
            try:
                result = await asyncio.to_thread(call, measured)
            except ClientError as e:
                code = error_code(e)
                span.set_attribute("error.type", code or type(e).__name__)
                span.set_status(Status(StatusCode.ERROR, code or type(e).__name__))
                if code in UNAVAILABLE_CODES:
                    msg = "The records are busy just now; try again shortly."
                    raise UnavailableError(msg) from e
                raise
            except (BotoConnectionError, ReadTimeoutError) as e:
                span.set_attribute("error.type", type(e).__name__)
                span.set_status(Status(StatusCode.ERROR, type(e).__name__))
                msg = "The records cannot be reached just now; try again shortly."
                raise UnavailableError(msg) from e
            except ConflictError as e:
                cause = e.__cause__
                code = error_code(cause) if isinstance(cause, ClientError) else type(e).__name__
                span.set_attribute("error.type", code)
                span.set_status(Status(StatusCode.ERROR, code))
                raise
            span.set_attributes(
                {
                    "mypaisa.dynamodb.item_count": measured.item_count,
                    "mypaisa.dynamodb.consumed_read_capacity": measured.read_units,
                    "mypaisa.dynamodb.consumed_write_capacity": measured.write_units,
                }
            )
            return result


def _key(key: Key) -> dict[str, AttributeValueTypeDef]:
    return {"pk": {"S": key["pk"]}, "sk": {"S": key["sk"]}}


def _measure(m: _Measured, operation: Operation, used: Sequence[ConsumedCapacityTypeDef | None]) -> None:
    """Add up the capacity DynamoDB says it used. With TOTAL it may give only `CapacityUnits`, which is a read for a
    read and a write for a write."""
    for c in used:
        if c is None:
            continue
        total = float(c.get("CapacityUnits", 0.0))
        if operation in _READS:
            m.read_units += float(c.get("ReadCapacityUnits", total))
            m.write_units += float(c.get("WriteCapacityUnits", 0.0))
        else:
            m.read_units += float(c.get("ReadCapacityUnits", 0.0))
            m.write_units += float(c.get("WriteCapacityUnits", total))
