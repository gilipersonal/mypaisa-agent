"""One change, one transaction, one audit row (ARCHITECTURE §4.6, §4.10).

`TransactWriteUnit` gathers a change's writes and commits them as one TransactWriteItems: all of them, or none. It
refuses to commit a write that has no audit row beside it. The audit row is chained: its `hash` is
`sha256(prev_hash + canonical JSON of the row)`, and the portfolio's `AUDITHEAD` item, which holds the newest hash, is
moved in the same transaction only if it still holds the hash the row was chained to. So two changes racing for the
same link cannot both land. The chain itself breaks only when an audit row is edited. A removed row leaves the next
one following nothing. The weekly walk that reads both is Planned (MA-397).

The canonical JSON has sorted keys, no spaces, and every number as its value's plain decimal string, written exactly
at every number of digits the table stores (`domain/numbers.py`; 2050.00 and the 2050 DynamoDB gives back are both
"2050"), so a row read back hashes as it did when written, and two numbers stored apart never hash alike.

Every item a unit writes carries `schema_version` (ARCHITECTURE §4.1): the records, the audit row (inside its hash),
the AUDITHEAD and the IDEMPOTENCY item. A new item starts at `version` 1. The IDEMPOTENCY item keeps the request's
hash, what it made and when it may expire (`expires_at`, epoch seconds, for the table's TTL on that attribute, on
since MA-109 and MA-393), at least `IDEMPOTENCY_RETENTION` after the request (MA-270 R1-b5 and R1-f10, fixed in MA-27):
a replayed key is refused for at least that long, and then expires."""

import hashlib
import json
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import datetime, timedelta
from decimal import Decimal
from enum import StrEnum
from typing import TYPE_CHECKING, cast

from botocore.exceptions import ClientError
from pydantic import BaseModel, ConfigDict

from mypaisa_agent.core.errors import ConflictError, UnavailableError
from mypaisa_agent.domain.numbers import decimal_text
from mypaisa_agent.registry.client import MAX_TRANSACT_ITEMS, DynamoTable, Item, error_code
from mypaisa_agent.registry.errors import (
    AuditChainMismatchError,
    CrossPartitionWriteError,
    DuplicateIdempotencyKeyError,
    MissingAuditError,
    OptimisticLockError,
)
from mypaisa_agent.registry.keys import Key, audit_head_sk, audit_sk, idempotency_sk, key, portfolio_pk
from mypaisa_agent.registry.serde import KEY_ATTRIBUTES, attributes, from_item, number, plain, to_attribute

if TYPE_CHECKING:
    from mypy_boto3_dynamodb.type_defs import AttributeValueTypeDef, TransactWriteItemTypeDef

GENESIS = "0" * 64  # the hash the first row of a portfolio's chain is chained to
CHAIN_ATTRIBUTES = frozenset({"ts", "seq", "prev_hash", "hash"})
VERSION = "version"
SCHEMA = "schema_version"
SCHEMA_VERSION = 1  # the shape of every item this code writes; a migration rewrites items of an older one (§4.1)
# A replay is refused for at least this long, and then the key expires: the table's TTL on `expires_at` (on since MA-109
# and MA-393) deletes the IDEMPOTENCY item some days after it; DynamoDB gives no bound.
IDEMPOTENCY_RETENTION = timedelta(days=30)


class _Part(StrEnum):
    NEW = "new"
    VERSIONED = "versioned"
    IDEMPOTENCY = "idempotency"
    AUDIT_ROW = "audit_row"
    AUDIT_HEAD = "audit_head"


class AuditHead(BaseModel):
    """The newest link of a portfolio's audit chain."""

    model_config = ConfigDict(frozen=True)

    hash: str
    seq: int
    ts: datetime


@dataclass(frozen=True, slots=True)
class AuditLink:
    """Where a row sits in the chain, as `audit()` wrote it."""

    seq: int
    prev_hash: str
    hash: str
    sk: str


def canonical_json(value: object) -> str:
    """Sorted keys, no spaces, numbers as their value's plain decimal string, so a row hashes the same written and
    read back."""
    return json.dumps(_canonical(value), sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def _canonical(value: object) -> object:
    match value:
        case bool() | str() | None:
            return value
        case int() | Decimal():
            return decimal_text(Decimal(value))
        case Mapping():
            return {str(k): _canonical(v) for k, v in cast("Mapping[object, object]", value).items()}
        case list() | tuple():
            return [_canonical(v) for v in cast("list[object] | tuple[object, ...]", value)]
        case _:
            msg = f"an audit row holds no {type(value).__name__}"
            raise TypeError(msg)


def chain_hash(prev_hash: str, row: Mapping[str, object]) -> str:
    """The row's hash: sha256 over the previous hash and the row's canonical JSON."""
    return hashlib.sha256((prev_hash + canonical_json(row)).encode()).hexdigest()


async def read_audit_head(table: DynamoTable, portfolio_id: str) -> AuditHead | None:
    """The portfolio's newest audit link, read strongly; `None` before its first row."""
    item = await table.get(key(portfolio_pk(portfolio_id), audit_head_sk()), consistent_read=True)
    return None if item is None else from_item(item, AuditHead)


class TransactWriteUnit:
    """The writes of one change in one portfolio, committed together with the change's audit row, or not at all."""

    __slots__ = ("_audited", "_committed", "_parts", "_pk", "_table")

    def __init__(self, table: DynamoTable, portfolio_id: str) -> None:
        self._table = table
        self._pk = portfolio_pk(portfolio_id)
        self._parts: list[tuple[_Part, TransactWriteItemTypeDef]] = []
        self._audited = False
        self._committed = False

    def __len__(self) -> int:
        return len(self._parts)

    def _add(self, part: _Part, op: TransactWriteItemTypeDef) -> None:
        if self._committed:
            msg = "this unit is committed; start a new one"
            raise RuntimeError(msg)
        # One household's change never writes into another's partition (ARCHITECTURE §4.5, the tenant is the key).
        for body in op.values():
            target = cast("Mapping[str, Mapping[str, AttributeValueTypeDef]]", body)
            written = target.get("Item") or target.get("Key") or {}
            if written.get("pk", {}).get("S") != self._pk:
                msg = "a unit writes only into its own portfolio's partition"
                raise CrossPartitionWriteError(msg)
        self._parts.append((part, op))

    def put_new(self, item: Item) -> None:
        """Write `item` only if no item has its key. It is written at `version` 1 with its `schema_version`; an item
        that says it is at another version is refused."""
        if VERSION in item and item[VERSION] != number(1):
            msg = "a new item starts at version 1"
            raise ValueError(msg)
        self._add(
            _Part.NEW,
            {
                "Put": {
                    "TableName": self._table.table_name,
                    "Item": {**_stamped(item), VERSION: number(1)},
                    "ConditionExpression": "attribute_not_exists(#pk)",
                    "ExpressionAttributeNames": {"#pk": "pk"},
                }
            },
        )

    def put_versioned(self, item: Item, expected_version: int) -> None:
        """Replace the item only if its stored `version` is still `expected_version`; it is written as the next."""
        if VERSION not in item:
            msg = "a versioned write needs an item with a version field"
            raise ValueError(msg)
        written: Item = {**_stamped(item), VERSION: number(expected_version + 1)}
        self._add(
            _Part.VERSIONED,
            {
                "Put": {
                    "TableName": self._table.table_name,
                    "Item": written,
                    "ConditionExpression": "#v = :expected",
                    "ExpressionAttributeNames": {"#v": VERSION},
                    "ExpressionAttributeValues": {":expected": number(expected_version)},
                }
            },
        )

    def delete_versioned(self, item_key: Key, expected_version: int) -> None:
        """Delete the item only if its stored `version` is still `expected_version`."""
        self._add(
            _Part.VERSIONED,
            {
                "Delete": {
                    "TableName": self._table.table_name,
                    "Key": _attr_key(item_key),
                    "ConditionExpression": "#v = :expected",
                    "ExpressionAttributeNames": {"#v": VERSION},
                    "ExpressionAttributeValues": {":expected": number(expected_version)},
                }
            },
        )

    def idempotency(
        self,
        idempotency_key: str,
        *,
        request_hash: str,
        expires_at: datetime,
        result: Mapping[str, object] | None = None,
    ) -> None:
        """Record the request's key, with the hash of what was asked, what it made (`result`) and when the key may
        expire; the unit fails as a duplicate if the key was recorded before."""
        if not request_hash:
            msg = "an idempotency key is recorded with its request's hash"
            raise ValueError(msg)
        if expires_at.tzinfo is None or expires_at.utcoffset() is None:
            msg = "an idempotency key's expiry carries its time zone"
            raise ValueError(msg)
        item: Item = {
            **_attr_key(key(self._pk, idempotency_sk(idempotency_key))),
            "request_hash": {"S": request_hash},
            "expires_at": number(int(expires_at.timestamp())),
            SCHEMA: number(SCHEMA_VERSION),
        }
        if result is not None:
            item["result"] = to_attribute(dict(result))
        self._add(
            _Part.IDEMPOTENCY,
            {
                "Put": {
                    "TableName": self._table.table_name,
                    "Item": item,
                    "ConditionExpression": "attribute_not_exists(#pk)",
                    "ExpressionAttributeNames": {"#pk": "pk"},
                }
            },
        )

    def audit(self, row: BaseModel, *, ts: datetime, head: AuditHead | None) -> AuditLink:
        """Append the change's audit row, chained to `head` (the portfolio's newest link as read, or `None` for its
        first row), and move the head to it. The row's own fields may not be named pk, sk, ts, seq, prev_hash, hash or
        schema_version: the chain writes those.

        The chain is walked by `seq`, and its time never runs backwards: a `ts` earlier than `head.ts` is refused, so
        the AUDIT# keys sort in the chain's order. An equal `ts` is allowed; the seq in the key breaks the tie."""
        if self._audited:
            msg = "a unit carries one audit row: one change, one row"
            raise ValueError(msg)
        content = attributes(row)
        clash = (KEY_ATTRIBUTES | CHAIN_ATTRIBUTES | {SCHEMA}) & content.keys()
        if clash:
            msg = f"an audit row's fields may not be named {sorted(clash)}: the chain writes those"
            raise ValueError(msg)
        seq = 1 if head is None else head.seq + 1
        prev_hash = GENESIS if head is None else head.hash
        sk = audit_sk(ts, seq)  # refuses a timestamp with no time zone
        if head is not None and ts < head.ts:
            msg = (
                f"an audit row's ts ({ts.isoformat()}) is earlier than the head's ({head.ts.isoformat()}); "
                "the chain's time never runs backwards"
            )
            raise ValueError(msg)
        hashed: dict[str, object] = {**content, "ts": plain(ts), "seq": seq, SCHEMA: SCHEMA_VERSION}
        row_hash = chain_hash(prev_hash, hashed)
        row_item: Item = {
            **_attr_key(key(self._pk, sk)),
            **{name: to_attribute(v) for name, v in {**hashed, "prev_hash": prev_hash, "hash": row_hash}.items()},
        }
        self._add(
            _Part.AUDIT_ROW,
            {
                "Put": {
                    "TableName": self._table.table_name,
                    "Item": row_item,
                    "ConditionExpression": "attribute_not_exists(#pk)",
                    "ExpressionAttributeNames": {"#pk": "pk"},
                }
            },
        )
        names = {"#h": "hash", "#s": "seq", "#t": "ts", "#sv": SCHEMA}
        values: dict[str, AttributeValueTypeDef] = {
            ":new": {"S": row_hash},
            ":seq": number(seq),
            ":ts": row_item["ts"],
            ":sv": number(SCHEMA_VERSION),
        }
        if head is None:
            condition = "attribute_not_exists(#pk)"
            names["#pk"] = "pk"
        else:
            condition = "#h = :prev"
            values[":prev"] = {"S": prev_hash}
        self._add(
            _Part.AUDIT_HEAD,
            {
                "Update": {
                    "TableName": self._table.table_name,
                    "Key": _attr_key(key(self._pk, audit_head_sk())),
                    "UpdateExpression": "SET #h = :new, #s = :seq, #t = :ts, #sv = :sv",
                    "ConditionExpression": condition,
                    "ExpressionAttributeNames": names,
                    "ExpressionAttributeValues": values,
                }
            },
        )
        self._audited = True
        return AuditLink(seq=seq, prev_hash=prev_hash, hash=row_hash, sk=sk)

    async def commit(self) -> None:
        """Send every write as one transaction. Refused with no audit row, or past DynamoDB's 100 items. A failed
        condition is raised as what it means, and nothing at all is written."""
        if not self._audited:
            msg = "a change is committed only with its audit row (ARCHITECTURE §4.6)"
            raise MissingAuditError(msg)
        if len(self._parts) > MAX_TRANSACT_ITEMS:
            msg = f"a unit writes at most {MAX_TRANSACT_ITEMS} items; this one has {len(self._parts)}"
            raise ValueError(msg)
        if self._committed:
            msg = "this unit is committed; start a new one"
            raise RuntimeError(msg)
        self._committed = True
        try:
            await self._table.transact_write([op for _, op in self._parts])
        except ClientError as e:
            if error_code(e) != "TransactionCanceledException":
                raise
            meaning = self._cancelled(e)
            if meaning is e:  # no reason it knows: raised as it came, never chained to itself
                raise
            raise meaning from e

    def _cancelled(self, e: ClientError) -> Exception:
        """What a cancelled transaction means. DynamoDB gives one reason per item, in the order the items were sent, so
        each reason's index names the part that failed. A replayed request is named first, since its other conditions
        fail only because it already happened; then a lost race on a version, then a moved audit chain. A
        TransactionConflict (another transaction writing the same item at the same moment) is named by its part the
        same way: on a versioned item a lost race, on the audit row or head a moved chain, elsewhere a plain
        conflict."""
        raw = cast("list[Mapping[str, str]]", e.response.get("CancellationReasons", []))
        failed = [
            (self._parts[i][0], str(reason.get("Code", "None")))
            for i, reason in enumerate(raw[: len(self._parts)])
            if reason.get("Code", "None") != "None"
        ]
        checks = {part for part, code in failed if code == "ConditionalCheckFailed"}
        for part, meaning in _CHECK_FAILED:
            if part in checks:
                return meaning()
        codes = {code for _, code in failed}
        if codes & _BUSY:
            return UnavailableError("The records are busy just now; try again shortly.")
        conflicts = {part for part, code in failed if code == "TransactionConflict"}
        for part, meaning in _CONFLICTED:
            if part in conflicts:
                return meaning()
        if conflicts:
            return ConflictError("Another change touched the same records; try again.")
        return e


# What a failed condition on each part means, in order of precedence.
_CHECK_FAILED: tuple[tuple[_Part, Callable[[], ConflictError]], ...] = (
    (_Part.IDEMPOTENCY, lambda: DuplicateIdempotencyKeyError("This request was already made.")),
    (_Part.VERSIONED, lambda: OptimisticLockError("The record changed since it was read; read it again.")),
    (_Part.AUDIT_HEAD, lambda: AuditChainMismatchError("Another change was recorded first; try again.")),
    (_Part.AUDIT_ROW, lambda: AuditChainMismatchError("Another change was recorded first; try again.")),
    (_Part.NEW, lambda: ConflictError("The item already exists.")),
)
# What a TransactionConflict on each part means, in the same order.
_CONFLICTED: tuple[tuple[_Part, Callable[[], ConflictError]], ...] = (
    (_Part.VERSIONED, lambda: OptimisticLockError("Another change is writing the same record; read it again.")),
    (_Part.AUDIT_HEAD, lambda: AuditChainMismatchError("Another change is being recorded; try again.")),
    (_Part.AUDIT_ROW, lambda: AuditChainMismatchError("Another change is being recorded; try again.")),
)
_BUSY = frozenset({"ThrottlingError", "ProvisionedThroughputExceeded", "RequestLimitExceeded"})


def _stamped(item: Item) -> Item:
    """`item` with this code's `schema_version`; one that names another version is refused."""
    if SCHEMA in item and item[SCHEMA] != number(SCHEMA_VERSION):
        msg = f"this code writes items at schema_version {SCHEMA_VERSION}"
        raise ValueError(msg)
    return {**item, SCHEMA: number(SCHEMA_VERSION)}


def _attr_key(k: Key) -> dict[str, AttributeValueTypeDef]:
    return {"pk": {"S": k["pk"]}, "sk": {"S": k["sk"]}}
