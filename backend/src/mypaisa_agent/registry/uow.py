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
a replayed key is refused for at least that long, and then expires.

Sign-in's items live outside the household's partition (MA-75, MA-185, MA-416; docs/backend/auth-design.md §5.2,
§5.6): `IDENTITY#`, `CLAIM#`, `SESSION#` and `PASSKEY#`. A unit writes them in the same transaction as the household's
audit row, and only them: a write into another `PORTFOLIO#` partition is still refused. Each such item holds the
household's `portfolio_id`, and the unit holds it to its own: a new item must carry it, and an update or delete is
conditioned on it, so one household's change never touches another's sign-in items. Each conditioned part names its
own refusal (`ClaimUsedError`, `AlreadyLinkedError`, and so on), raised when its condition is the one that failed.

A deadline (`expires_at` on a SESSION, PREAUTH or CLAIM item) is written twice: `expires_at` as whole epoch seconds,
rounded up, which is what the table's TTL reads (MA-393) and which never removes an item before its deadline; and
`expires_at_us`, the exact instant in epoch microseconds, which the conditions compare and the reads give back. The TTL
only tidies: every deadline is still checked, in a condition or in code.

A kept file's rows (MA-148, docs/backend/files-design.md §3) are the change writer's too: its `DOC#` item and its first
`DOCOF#` link (five items with the idempotency key, the audit row and the head), a link to another record (four), what a
file gave a record (MA-463: its `GAVE#` item, four), and an opening, which writes its audit row alone (three). Each item
is written once, conditioned on not existing."""

import hashlib
import json
import re
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from enum import StrEnum
from typing import TYPE_CHECKING, cast

from botocore.exceptions import ClientError
from pydantic import BaseModel, ConfigDict

from mypaisa_agent.core.errors import (
    AlreadyLinkedError,
    ClaimUsedError,
    ConflictError,
    MemberAlreadyLinkedError,
    PasskeyKnownError,
    UnavailableError,
)
from mypaisa_agent.domain.audit import AuditEvent
from mypaisa_agent.domain.documents import Document, DocumentLink
from mypaisa_agent.domain.identity import Claim, IdentityLink, Issuer, Passkey, Provider, Session
from mypaisa_agent.domain.members import WEBAUTHN_HANDLE_PATTERN
from mypaisa_agent.domain.numbers import decimal_text
from mypaisa_agent.domain.sources import SourceLink
from mypaisa_agent.registry import keys
from mypaisa_agent.registry.client import MAX_TRANSACT_ITEMS, DynamoTable, Item, error_code
from mypaisa_agent.registry.errors import (
    AuditChainMismatchError,
    CrossPartitionWriteError,
    DuplicateIdempotencyKeyError,
    MissingAuditError,
    OptimisticLockError,
)
from mypaisa_agent.registry.keys import Key, audit_head_sk, audit_sk, idempotency_sk, key, portfolio_pk
from mypaisa_agent.registry.serde import KEY_ATTRIBUTES, attributes, from_item, number, plain, to_attribute, to_item
from mypaisa_agent.repositories.records import Change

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
PORTFOLIO_ID = "portfolio_id"  # every sign-in item outside the partition holds its household's id (MA-185)
EXPIRES_AT = "expires_at"  # whole epoch seconds, rounded up: the table's TTL attribute (MA-393)
EXPIRES_AT_US = "expires_at_us"  # the exact deadline, epoch microseconds: what conditions compare and reads give back
_EPOCH = datetime(1970, 1, 1, tzinfo=UTC)
_MICROSECOND = timedelta(microseconds=1)
_PER_SECOND = 1_000_000
_PLACEHOLDER = re.compile(r"[#:][A-Za-z0-9_]+")

type Refusal = Callable[[], Exception]


class _Part(StrEnum):
    NEW = "new"
    VERSIONED = "versioned"
    IDEMPOTENCY = "idempotency"
    AUDIT_ROW = "audit_row"
    AUDIT_HEAD = "audit_head"
    CONDITIONED = "conditioned"  # a part whose failed condition has its own meaning, named with it (MA-185)


def epoch_micros(moment: datetime) -> int:
    """`moment` as whole microseconds since the epoch, exactly (no float on the way)."""
    if moment.tzinfo is None or moment.utcoffset() is None:
        msg = "a deadline carries its time zone"
        raise ValueError(msg)
    return (moment - _EPOCH) // _MICROSECOND


def from_epoch_micros(micros: int) -> datetime:
    return _EPOCH + timedelta(microseconds=micros)


def deadline_attributes(moment: datetime) -> dict[str, AttributeValueTypeDef]:
    """A deadline as its two attributes: `expires_at` in whole seconds rounded up (the TTL's), `expires_at_us` exact."""
    micros = epoch_micros(moment)
    return {EXPIRES_AT: number(-(-micros // _PER_SECOND)), EXPIRES_AT_US: number(micros)}


def timed_item(model: BaseModel, item_key: Key) -> Item:
    """The item that stores a model with an `expires_at` deadline (a Session, a Claim), that deadline written as its
    two numbers rather than as text."""
    deadline = cast("datetime", getattr(model, EXPIRES_AT))
    return {**to_item(model, item_key), **deadline_attributes(deadline)}


def timed_values(values: Mapping[str, object]) -> dict[str, object]:
    """An item's attributes as read, its deadline given back as the instant it was written: `expires_at_us` when it is
    there, else the whole seconds of `expires_at` (an item written by hand, with the TTL's attribute alone)."""
    out = {k: v for k, v in values.items() if k != EXPIRES_AT_US}
    exact = values.get(EXPIRES_AT_US)
    if isinstance(exact, Decimal):
        out[EXPIRES_AT] = from_epoch_micros(int(exact))
    elif isinstance(seconds := values.get(EXPIRES_AT), Decimal):
        out[EXPIRES_AT] = from_epoch_micros(int(seconds) * _PER_SECOND)
    return out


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

    __slots__ = ("_audited", "_committed", "_parts", "_pk", "_portfolio_id", "_table")

    def __init__(self, table: DynamoTable, portfolio_id: str) -> None:
        self._table = table
        self._pk = portfolio_pk(portfolio_id)
        self._portfolio_id = portfolio_id
        self._parts: list[tuple[_Part, TransactWriteItemTypeDef, Refusal | None]] = []
        self._audited = False
        self._committed = False

    def __len__(self) -> int:
        return len(self._parts)

    def _add(
        self, part: _Part, op: TransactWriteItemTypeDef, refusal: Refusal | None = None, *, outside: bool = False
    ) -> None:
        if self._committed:
            msg = "this unit is committed; start a new one"
            raise RuntimeError(msg)
        # One household's change never writes into another's partition (ARCHITECTURE §4.5, the tenant is the key).
        # Beside its own, it writes only sign-in's items, each held to this household by the method that adds it.
        for body in op.values():
            target = cast("Mapping[str, Mapping[str, AttributeValueTypeDef]]", body)
            written = target.get("Item") or target.get("Key") or {}
            pk = written.get("pk", {}).get("S", "")
            mine = pk.startswith(keys.OUTSIDE_PARTITIONS) if outside else pk == self._pk
            if not mine:
                msg = "a unit writes only into its own portfolio's partition and sign-in's items"
                raise CrossPartitionWriteError(msg)
        self._parts.append((part, op, refusal))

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

    # ---------- conditioned parts, and sign-in's items outside the partition (MA-185) ----------

    def _tenant(self) -> tuple[str, dict[str, str], dict[str, AttributeValueTypeDef]]:
        return "#portfolio = :portfolio", {"#portfolio": PORTFOLIO_ID}, {":portfolio": {"S": self._portfolio_id}}

    def put_outside(self, item: Item, refusal: Refusal) -> None:
        """Write a new sign-in item outside the partition, only if no item has its key, else `refusal`. It must hold
        this household's `portfolio_id`; it is written at `version` 1 with its `schema_version`."""
        if item.get(PORTFOLIO_ID) != {"S": self._portfolio_id}:
            msg = "a sign-in item a unit writes holds the unit's own portfolio_id"
            raise CrossPartitionWriteError(msg)
        if VERSION in item and item[VERSION] != number(1):
            msg = "a new item starts at version 1"
            raise ValueError(msg)
        self._add(
            _Part.CONDITIONED,
            {
                "Put": {
                    "TableName": self._table.table_name,
                    "Item": {**_stamped(item), VERSION: number(1)},
                    "ConditionExpression": "attribute_not_exists(#pk)",
                    "ExpressionAttributeNames": {"#pk": "pk"},
                }
            },
            refusal,
            outside=True,
        )

    def update(  # noqa: PLR0913 - one update's parts, keyword-only
        self,
        item_key: Key,
        *,
        assign: Mapping[str, AttributeValueTypeDef],
        remove: Sequence[str] = (),
        condition: str,
        names: Mapping[str, str] | None = None,
        values: Mapping[str, AttributeValueTypeDef] | None = None,
        refusal: Refusal,
    ) -> None:
        """Set `assign` and remove `remove` on one item, only if `condition` holds (written with `#pk` and the
        caller's `names` and `values`), else `refusal`; its `version` moves on by one. An item outside the partition
        is also held to this household: the condition gains `portfolio_id = <this one>`."""
        if not assign and not remove:
            msg = "an update changes something"
            raise ValueError(msg)
        clash = (KEY_ATTRIBUTES | {VERSION, SCHEMA, PORTFOLIO_ID}) & (set(assign) | set(remove))
        if clash:
            msg = f"an update may not change {sorted(clash)}"
            raise ValueError(msg)
        outside = item_key["pk"].startswith(keys.OUTSIDE_PARTITIONS)
        all_names: dict[str, str] = {"#pk": "pk", "#v": VERSION, **(names or {})}
        all_values: dict[str, AttributeValueTypeDef] = {":one": number(1), ":zero": number(0), **(values or {})}
        sets = ["#v = if_not_exists(#v, :zero) + :one"]
        for i, (name, value) in enumerate(assign.items()):
            all_names[f"#a{i}"] = name
            all_values[f":a{i}"] = value
            sets.append(f"#a{i} = :a{i}")
        expression = "SET " + ", ".join(sets)
        if remove:
            for i, name in enumerate(remove):
                all_names[f"#r{i}"] = name
            expression += " REMOVE " + ", ".join(f"#r{i}" for i in range(len(remove)))
        if outside:
            tenant, tenant_names, tenant_values = self._tenant()
            condition = f"({condition}) AND {tenant}"
            all_names.update(tenant_names)
            all_values.update(tenant_values)
        used = set(_PLACEHOLDER.findall(expression + " " + condition))  # DynamoDB refuses a name or value never used
        all_names = {k: v for k, v in all_names.items() if k in used}
        all_values = {k: v for k, v in all_values.items() if k in used}
        self._add(
            _Part.CONDITIONED,
            {
                "Update": {
                    "TableName": self._table.table_name,
                    "Key": _attr_key(item_key),
                    "UpdateExpression": expression,
                    "ConditionExpression": condition,
                    "ExpressionAttributeNames": all_names,
                    "ExpressionAttributeValues": all_values,
                }
            },
            refusal,
            outside=outside,
        )

    def delete_outside(self, item_key: Key) -> None:
        """Delete a sign-in item outside the partition if it is this household's; one already gone is no fault (a
        sign-out is idempotent, §3.6). One that is another household's refuses the whole change: a bug in the code
        that built it, never the caller's (`CrossPartitionWriteError`)."""
        tenant, names, values = self._tenant()
        self._add(
            _Part.CONDITIONED,
            {
                "Delete": {
                    "TableName": self._table.table_name,
                    "Key": _attr_key(item_key),
                    "ConditionExpression": f"attribute_not_exists(#pk) OR {tenant}",
                    "ExpressionAttributeNames": {"#pk": "pk", **names},
                    "ExpressionAttributeValues": values,
                }
            },
            lambda: CrossPartitionWriteError("a unit deletes only its own household's sign-in items"),
            outside=True,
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
            await self._table.transact_write([op for _, op, _ in self._parts])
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
            (self._parts[i][0], str(reason.get("Code", "None")), self._parts[i][2])
            for i, reason in enumerate(raw[: len(self._parts)])
            if reason.get("Code", "None") != "None"
        ]
        checks = {part for part, code, _ in failed if code == "ConditionalCheckFailed"}
        # A conditioned part's own refusal comes after a replay and a lost race on a version, before a moved chain:
        # a claim another sign-in used first is "used", not "try again". Among them, the first sent wins.
        refusals = [r for _, code, r in failed if code == "ConditionalCheckFailed" and r is not None]
        for part, meaning in _CHECK_FAILED:
            if part is _Part.AUDIT_HEAD and refusals:
                return refusals[0]()
            if part in checks:
                return meaning()
        codes = {code for _, code, _ in failed}
        if codes & _BUSY:
            return UnavailableError("The records are busy just now; try again shortly.")
        conflicts = {part for part, code, _ in failed if code == "TransactionConflict"}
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


# ---------- the writes of a change, and sign-in's six (MA-185, the port's IdentityUnitOfWork) ----------


class ChangeWriter:
    """Commits each change as one `TransactWriteUnit`: its items, its idempotency key, and its audit row chained to the
    head as read just before. A row's time is the change's, or the head's when another Lambda's clock ran a little
    ahead: the chain's time never runs backwards, and the seq orders rows at the same time.

    It makes sign-in's six writes (§5.6), each with the household's audit row in the same transaction and its items
    outside the partition held to the household. `registry/records.py`'s `DynamoUnitOfWork` adds the record writes."""

    __slots__ = ("_retention", "_table")

    def __init__(self, table: DynamoTable, retention: timedelta = IDEMPOTENCY_RETENTION) -> None:
        self._table = table
        self._retention = retention

    async def _commit(self, portfolio_id: str, unit: TransactWriteUnit, audit: AuditEvent, change: Change) -> None:
        head = await read_audit_head(self._table, portfolio_id)
        unit.idempotency(
            change.idempotency_key,
            request_hash=change.request_hash,
            expires_at=change.at + self._retention,
            result=change.result,
        )
        ts = change.at if head is None else max(change.at, head.ts)
        unit.audit(audit, ts=ts, head=head)
        await unit.commit()

    async def make_claim(self, portfolio_id: str, *, claim: Claim, audit: AuditEvent, change: Change) -> None:
        """A new, unused `CLAIM#` item (§3.2 step 2); one under its hash already is a `ConflictError`."""
        if claim.used:
            msg = "a claim is made unused"
            raise ValueError(msg)
        unit = TransactWriteUnit(self._table, portfolio_id)
        unit.put_outside(
            timed_item(claim, keys.claim_key(claim.token_hash)), lambda: ConflictError("The item already exists.")
        )
        await self._commit(portfolio_id, unit, audit, change)

    async def link_identity(
        self, portfolio_id: str, *, claim: Claim, link: IdentityLink, audit: AuditEvent, change: Change
    ) -> None:
        """Redeem a claim and link its member (§3.2 step 8), in the order the port names its refusals: the claim
        (`ClaimUsedError`: missing, used, expired at `change.at`, or another member's or household's), the link and
        its Cognito twin (`AlreadyLinkedError`), the member (`MemberAlreadyLinkedError`: missing, or with a sub for
        that provider already). When several fail in one transaction, each read by its reason's index, the first sent
        wins, in the port's order: a claim gone (swept by the TTL) for a missing member is `ClaimUsedError` (MA-429)."""
        if not claim.used:
            msg = "a claim is redeemed as it is to be stored: used, with no email"
            raise ValueError(msg)
        if (claim.portfolio_id, claim.member_id) != (link.portfolio_id, link.member_id):
            msg = "a claim links its own member"
            raise ValueError(msg)
        if link.issuer is Issuer.COGNITO:
            msg = "a claim links a provider's account; its Cognito twin comes with it"
            raise ValueError(msg)
        used_by, used_at = cast("str", claim.used_by), cast("datetime", claim.used_at)
        sub = "google_sub" if link.provider is Provider.GOOGLE else "apple_sub"
        unit = TransactWriteUnit(self._table, portfolio_id)
        unit.update(
            keys.claim_key(claim.token_hash),
            assign={"used_by": to_attribute(used_by), "used_at": to_attribute(used_at)},
            remove=("email",),
            condition="attribute_exists(#pk) AND attribute_not_exists(#used) AND #exp > :now AND #m = :m",
            names={"#used": "used_by", "#exp": EXPIRES_AT_US, "#m": "member_id"},
            values={":now": number(epoch_micros(change.at)), ":m": {"S": claim.member_id}},
            refusal=lambda: ClaimUsedError("That claim link was used already."),
        )
        for each in (link, link.twin):
            unit.put_outside(
                to_item(each, keys.identity_key(each.issuer, each.subject)),
                lambda: AlreadyLinkedError("That account already holds another member here."),
            )
        unit.update(
            key(portfolio_pk(portfolio_id), keys.member_sk(link.member_id)),
            assign={
                sub: to_attribute(link.subject),
                "cognito_username": to_attribute(link.cognito_username),
                "linked_at": to_attribute(link.linked_at),
            },
            condition="attribute_exists(#pk) AND attribute_not_exists(#sub)",
            names={"#sub": sub},
            refusal=lambda: MemberAlreadyLinkedError("That member is already linked."),
        )
        await self._commit(portfolio_id, unit, audit, change)

    async def record_sign_in(
        self, portfolio_id: str, *, session: Session, passkey: Passkey | None, audit: AuditEvent, change: Change
    ) -> None:
        """A new `SESSION#` item (§3.1 step 10), else a `ConflictError`. With `passkey` (§3.4 step 5), its new
        `sign_count` and `last_used_at`, only if it still exists as this member's and its count has not moved past
        the new one, else `OptimisticLockError`."""
        unit = TransactWriteUnit(self._table, portfolio_id)
        unit.put_outside(
            timed_item(session, keys.session_key(session.session_hash)),
            lambda: ConflictError("The item already exists."),
        )
        if passkey is not None:
            if (passkey.portfolio_id, passkey.member_id) != (session.portfolio_id, session.member_id):
                msg = "a passkey sign-in's session is the passkey's member's"
                raise ValueError(msg)
            assign = {"sign_count": number(passkey.sign_count)}
            if passkey.last_used_at is not None:
                assign["last_used_at"] = to_attribute(passkey.last_used_at)
            unit.update(
                keys.passkey_key(passkey.credential_hash),
                assign=assign,
                condition="attribute_exists(#pk) AND #m = :m AND #count <= :count",
                names={"#m": "member_id", "#count": "sign_count"},
                values={":m": {"S": passkey.member_id}, ":count": number(passkey.sign_count)},
                refusal=lambda: OptimisticLockError("The passkey changed since it was read."),
            )
        await self._commit(portfolio_id, unit, audit, change)

    async def record_sign_out(self, portfolio_id: str, *, session_hash: str, audit: AuditEvent, change: Change) -> None:
        """Delete `SESSION#<session_hash>` (§3.6); one already gone is no fault."""
        unit = TransactWriteUnit(self._table, portfolio_id)
        unit.delete_outside(keys.session_key(session_hash))
        await self._commit(portfolio_id, unit, audit, change)

    async def end_sessions(  # noqa: PLR0913 - one transaction's parts
        self,
        portfolio_id: str,
        *,
        member_id: str,
        epoch: datetime,
        session_hash: str | None,
        audit: AuditEvent,
        change: Change,
    ) -> None:
        """Set the member's `session_epoch` (§3.7), else `OptimisticLockError` if they do not exist; and delete this
        browser's session when there is one."""
        unit = TransactWriteUnit(self._table, portfolio_id)
        unit.update(
            key(portfolio_pk(portfolio_id), keys.member_sk(member_id)),
            assign={"session_epoch": to_attribute(epoch)},
            condition="attribute_exists(#pk)",
            refusal=lambda: OptimisticLockError("The member changed since it was read."),
        )
        if session_hash is not None:
            unit.delete_outside(keys.session_key(session_hash))
        await self._commit(portfolio_id, unit, audit, change)

    async def add_passkey(
        self,
        portfolio_id: str,
        *,
        passkey: Passkey,
        webauthn_handle: str | None,
        audit: AuditEvent,
        change: Change,
    ) -> None:
        """A new `PASSKEY#` item, else `PasskeyKnownError` (§3.3 step 5), listed under its member in the household's
        partition (`PASSKEYOF#`, for `of_member`). With `webauthn_handle`, the member's handle too, only if the member
        exists and has none yet, else `OptimisticLockError`."""
        if webauthn_handle is not None and not re.fullmatch(WEBAUTHN_HANDLE_PATTERN, webauthn_handle):
            msg = "a WebAuthn handle is 32 bytes as unpadded base64url"
            raise ValueError(msg)
        pk = portfolio_pk(portfolio_id)
        unit = TransactWriteUnit(self._table, portfolio_id)
        unit.put_outside(
            to_item(passkey, keys.passkey_key(passkey.credential_hash)),
            lambda: PasskeyKnownError("That passkey is already registered."),
        )
        unit.put_new(
            {
                **_attr_key(key(pk, keys.passkey_of_sk(passkey.member_id, passkey.credential_hash))),
                "credential_hash": {"S": passkey.credential_hash},
            }
        )
        if webauthn_handle is not None:
            unit.update(
                key(pk, keys.member_sk(passkey.member_id)),
                assign={"webauthn_handle": to_attribute(webauthn_handle)},
                condition="attribute_exists(#pk) AND attribute_not_exists(#handle)",
                names={"#handle": "webauthn_handle"},
                refusal=lambda: OptimisticLockError("The member changed since it was read."),
            )
        await self._commit(portfolio_id, unit, audit, change)

    # ---------- the kept files (MA-148, the port's keep_document, link_document and record_opening) ----------

    def _put_link(self, unit: TransactWriteUnit, pk: str, link: DocumentLink) -> None:
        unit.put_new(to_item(link, key(pk, keys.doc_of_sk(link.record_id, link.sent_at, link.document_id))))

    async def keep_document(
        self, portfolio_id: str, *, document: Document, link: DocumentLink, audit: AuditEvent, change: Change
    ) -> None:
        """A new `DOC#` item and its first `DOCOF#` link, each only if no item has its key, else a `ConflictError`,
        with the audit row: five items in one transaction."""
        if link.model_dump(exclude={"record_id"}) != DocumentLink.of(document, link.record_id).model_dump(
            exclude={"record_id"}
        ):
            msg = "a document's link copies the document it keeps"
            raise ValueError(msg)
        pk = portfolio_pk(portfolio_id)
        unit = TransactWriteUnit(self._table, portfolio_id)
        unit.put_new(to_item(document, key(pk, keys.doc_sk(document.document_id))))
        self._put_link(unit, pk, link)
        await self._commit(portfolio_id, unit, audit, change)

    async def link_document(self, portfolio_id: str, *, link: DocumentLink, audit: AuditEvent, change: Change) -> None:
        """A kept document's `DOCOF#` link to another record, only if it has none yet, else a `ConflictError`, with
        the audit row: four items in one transaction."""
        unit = TransactWriteUnit(self._table, portfolio_id)
        self._put_link(unit, portfolio_pk(portfolio_id), link)
        await self._commit(portfolio_id, unit, audit, change)

    async def link_source(self, portfolio_id: str, *, source: SourceLink, audit: AuditEvent, change: Change) -> None:
        """What a kept file gave a record, its `GAVE#` item only if there is none, else a `ConflictError`, with the
        audit row: four items in one transaction (MA-463)."""
        pk, unit = portfolio_pk(portfolio_id), TransactWriteUnit(self._table, portfolio_id)
        unit.put_new(to_item(source, key(pk, keys.gave_sk(source.record_id, source.source_id))))
        await self._commit(portfolio_id, unit, audit, change)

    async def record_opening(self, portfolio_id: str, *, audit: AuditEvent, change: Change) -> None:
        """An opening's audit row alone, with its idempotency key: three items in one transaction."""
        await self._commit(portfolio_id, TransactWriteUnit(self._table, portfolio_id), audit, change)
