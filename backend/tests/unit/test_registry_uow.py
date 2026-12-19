"""MA-270: a change is one transaction with its hash-chained audit row. The unit refuses a write with no audit row and
past 100 items, and names what a cancelled transaction means by the index of the part that failed."""

import hashlib
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import TYPE_CHECKING, Any, cast, override

import pytest
from botocore.exceptions import ClientError
from pydantic import BaseModel

from mypaisa_agent.core.errors import (
    AlreadyLinkedError,
    ClaimUsedError,
    ConflictError,
    MemberAlreadyLinkedError,
    MyPaisaError,
    UnavailableError,
)
from mypaisa_agent.domain.audit import AuditAction, AuditEntity, AuditEvent, AuthVia
from mypaisa_agent.domain.identity import CLAIM_FOR, Claim, IdentityLink, Issuer, Provider
from mypaisa_agent.domain.money import Money
from mypaisa_agent.registry.client import DynamoTable
from mypaisa_agent.registry.errors import (
    AuditChainMismatchError,
    CrossPartitionWriteError,
    DuplicateIdempotencyKeyError,
    MissingAuditError,
    OptimisticLockError,
)
from mypaisa_agent.registry.keys import key
from mypaisa_agent.registry.serde import from_attributes, to_item
from mypaisa_agent.registry.uow import (
    GENESIS,
    AuditHead,
    ChangeWriter,
    TransactWriteUnit,
    canonical_json,
    chain_hash,
    read_audit_head,
)
from mypaisa_agent.repositories.records import Change
from tests.fakes import FakeDynamoClient, client_error

if TYPE_CHECKING:
    from mypy_boto3_dynamodb import DynamoDBClient

pytestmark = pytest.mark.anyio

TABLE = "mypaisa-test-core"
TS = datetime(2026, 12, 2, 9, 0, tzinfo=UTC)


class Row(BaseModel):
    actor: str
    action: str
    entity_id: str
    after: Money | None = None


class Rec(BaseModel):
    name: str
    version: int


ROW = Row(actor="m1", action="update", entity_id="r1", after=Money(amount=Decimal("2050.00"), currency="GBP"))


def unit_on(fake: FakeDynamoClient) -> TransactWriteUnit:
    return TransactWriteUnit(DynamoTable(cast("DynamoDBClient", fake), TABLE), "p1")


def sent_items(fake: FakeDynamoClient) -> list[dict[str, Any]]:
    ((op, sent),) = [c for c in fake.calls if c[0] == "transact_write_items"]
    assert op == "transact_write_items"
    return cast("list[dict[str, Any]]", sent["TransactItems"])


def cancelled(*codes: str) -> Exception:
    return client_error(
        "TransactionCanceledException",
        "TransactWriteItems",
        CancellationReasons=[{"Code": c, "Message": "x"} if c != "None" else {"Code": "None"} for c in codes],
    )


# ---------- the chain ----------


def test_canonical_json_sorts_keys_drops_spaces_and_writes_numbers_by_value() -> None:
    got = canonical_json({"b": Decimal("2050.00"), "a": [1, True, None, "x"]})
    assert got == '{"a":["1",true,null,"x"],"b":"2050"}'
    assert canonical_json({"z": Decimal("0.00"), "y": Decimal("-0"), "x": Decimal("1E+3")}) == (
        '{"x":"1000","y":"0","z":"0"}'
    )


def test_a_row_hashes_the_same_written_and_read_back_without_its_trailing_zeros() -> None:
    written = {"amount": Decimal("2050.00"), "seq": 3}
    read_back = {"amount": Decimal(2050), "seq": Decimal(3)}
    assert chain_hash(GENESIS, written) == chain_hash(GENESIS, read_back)


def test_the_hash_is_sha256_of_the_previous_hash_and_the_canonical_row() -> None:
    row = {"a": "b"}
    assert chain_hash("abc", row) == hashlib.sha256(b'abc{"a":"b"}').hexdigest()
    assert chain_hash("abd", row) != chain_hash("abc", row)


def test_canonical_json_refuses_what_a_row_cannot_hold() -> None:
    with pytest.raises(TypeError, match="float"):
        canonical_json({"x": 1.0})


async def test_the_first_row_chains_to_genesis_and_creates_the_head() -> None:
    fake = FakeDynamoClient()
    unit = unit_on(fake)
    link = unit.audit(ROW, ts=TS, head=None)
    await unit.commit()
    row_put, head_update = sent_items(fake)
    assert link.seq == 1
    assert link.prev_hash == GENESIS
    assert link.sk == "AUDIT#2026-12-02T09:00:00.000000Z#0000000001"
    row = row_put["Put"]
    assert row["Item"]["sk"] == {"S": link.sk}
    assert row["Item"]["hash"] == {"S": link.hash}
    assert row["Item"]["prev_hash"] == {"S": GENESIS}
    assert row["ConditionExpression"] == "attribute_not_exists(#pk)"
    stored = from_attributes(row["Item"])
    content = {k: v for k, v in stored.items() if k not in {"prev_hash", "hash"}}
    assert chain_hash(GENESIS, content) == link.hash  # the row as stored verifies
    head = head_update["Update"]
    assert head["Key"] == {"pk": {"S": "PORTFOLIO#p1"}, "sk": {"S": "AUDITHEAD"}}
    assert head["ConditionExpression"] == "attribute_not_exists(#pk)"
    assert head["ExpressionAttributeValues"][":new"] == {"S": link.hash}
    assert set(head["ExpressionAttributeNames"]) == {"#pk", "#h", "#s", "#t", "#sv"}
    assert head["ExpressionAttributeValues"][":sv"] == {"N": "1"}  # MA-270 R1-b5: the head carries schema_version
    assert stored["schema_version"] == 1  # and so does the row, inside its hash


async def test_a_later_row_chains_to_the_head_it_read_and_moves_it_only_from_there() -> None:
    fake = FakeDynamoClient()
    unit = unit_on(fake)
    head = AuditHead(hash="a" * 64, seq=41, ts=TS)
    link = unit.audit(ROW, ts=TS, head=head)
    await unit.commit()
    _, head_update = sent_items(fake)
    assert link.seq == 42
    assert link.prev_hash == "a" * 64
    update = head_update["Update"]
    assert update["ConditionExpression"] == "#h = :prev"
    assert update["ExpressionAttributeValues"][":prev"] == {"S": "a" * 64}
    assert "#pk" not in update["ExpressionAttributeNames"]  # DynamoDB refuses a name the expressions do not use


def test_an_audit_row_may_not_carry_the_chains_own_fields() -> None:
    class Clashing(BaseModel):
        hash: str

    with pytest.raises(ValueError, match="the chain writes those"):
        unit_on(FakeDynamoClient()).audit(Clashing(hash="x"), ts=TS, head=None)


def test_a_unit_carries_one_audit_row() -> None:
    unit = unit_on(FakeDynamoClient())
    unit.audit(ROW, ts=TS, head=None)
    with pytest.raises(ValueError, match="one audit row"):
        unit.audit(ROW, ts=TS, head=None)


def test_an_audit_row_earlier_than_the_head_is_refused() -> None:
    """MA-270 R1-f2: the chain's time never runs backwards, so the AUDIT# keys sort in the chain's (seq) order."""
    unit = unit_on(FakeDynamoClient())
    head = AuditHead(hash="a" * 64, seq=41, ts=TS)
    with pytest.raises(ValueError, match="earlier than the head's"):
        unit.audit(ROW, ts=TS - timedelta(microseconds=1), head=head)
    assert len(unit) == 0  # nothing was added: the unit can still take the row at a later time


async def test_an_audit_row_at_the_heads_own_time_is_taken_and_its_seq_breaks_the_tie() -> None:
    fake = FakeDynamoClient()
    unit = unit_on(fake)
    head = AuditHead(hash="a" * 64, seq=41, ts=TS)
    link = unit.audit(ROW, ts=TS, head=head)
    await unit.commit()
    assert link.seq == 42
    assert link.sk == "AUDIT#2026-12-02T09:00:00.000000Z#0000000042"
    assert link.sk > "AUDIT#2026-12-02T09:00:00.000000Z#0000000041"


async def test_the_head_is_read_strongly_and_none_before_the_first_row() -> None:
    fake = FakeDynamoClient(answers={"get_item": {}})
    table = DynamoTable(cast("DynamoDBClient", fake), TABLE)
    assert await read_audit_head(table, "p1") is None
    _, sent = fake.calls[0]
    assert sent["ConsistentRead"] is True
    assert sent["Key"] == {"pk": {"S": "PORTFOLIO#p1"}, "sk": {"S": "AUDITHEAD"}}
    fake.answers["get_item"] = {
        "Item": {**sent["Key"], "hash": {"S": "b" * 64}, "seq": {"N": "7"}, "ts": {"S": "2026-12-02T09:00:00+00:00"}}
    }
    assert await read_audit_head(table, "p1") == AuditHead(hash="b" * 64, seq=7, ts=TS)


# ---------- what the unit refuses ----------


async def test_a_write_with_no_audit_row_is_refused_and_nothing_is_sent() -> None:
    fake = FakeDynamoClient()
    unit = unit_on(fake)
    unit.put_new(to_item(Rec(name="a", version=1), key("PORTFOLIO#p1", "RECORD#r1")))
    unit.idempotency("req-1", request_hash="h1", expires_at=TS + timedelta(days=30))
    with pytest.raises(MissingAuditError):
        await unit.commit()
    assert fake.calls == []


async def test_an_empty_unit_is_refused_too() -> None:
    with pytest.raises(MissingAuditError):
        await unit_on(FakeDynamoClient()).commit()


async def test_more_than_100_items_is_refused_and_nothing_is_sent() -> None:
    fake = FakeDynamoClient()
    unit = unit_on(fake)
    for i in range(99):
        unit.put_new(to_item(Rec(name="a", version=1), key("PORTFOLIO#p1", f"RECORD#r{i}")))
    unit.audit(ROW, ts=TS, head=None)  # 99 + the row + the head = 101
    assert len(unit) == 101
    with pytest.raises(ValueError, match="at most 100"):
        await unit.commit()
    assert fake.calls == []


async def test_exactly_100_items_commit() -> None:
    fake = FakeDynamoClient()
    unit = unit_on(fake)
    for i in range(98):
        unit.put_new(to_item(Rec(name="a", version=1), key("PORTFOLIO#p1", f"RECORD#r{i}")))
    unit.audit(ROW, ts=TS, head=None)
    await unit.commit()
    assert len(sent_items(fake)) == 100


async def test_a_committed_unit_takes_nothing_more() -> None:
    unit = unit_on(FakeDynamoClient())
    unit.audit(ROW, ts=TS, head=None)
    await unit.commit()
    with pytest.raises(RuntimeError, match="committed"):
        await unit.commit()
    with pytest.raises(RuntimeError, match="committed"):
        unit.idempotency("again", request_hash="h1", expires_at=TS + timedelta(days=30))


def test_a_versioned_write_needs_a_version_field() -> None:
    class Unversioned(BaseModel):
        name: str

    with pytest.raises(ValueError, match="version field"):
        unit_on(FakeDynamoClient()).put_versioned(to_item(Unversioned(name="a"), key("P", "S")), 1)


async def test_the_writes_carry_their_conditions() -> None:
    fake = FakeDynamoClient()
    unit = unit_on(fake)
    unit.put_new(to_item(Rec(name="new", version=1), key("PORTFOLIO#p1", "RECORD#r1")))
    unit.put_versioned(to_item(Rec(name="moved", version=99), key("PORTFOLIO#p1", "RECORD#r2")), 4)
    unit.delete_versioned(key("PORTFOLIO#p1", "RECORD#r3"), 2)
    unit.idempotency("req-1", request_hash="h1", expires_at=TS + timedelta(days=30))
    unit.audit(ROW, ts=TS, head=None)
    await unit.commit()
    new, versioned, deleted, idem, _, _ = sent_items(fake)
    assert new["Put"]["ConditionExpression"] == "attribute_not_exists(#pk)"
    assert versioned["Put"]["ConditionExpression"] == "#v = :expected"
    assert versioned["Put"]["ExpressionAttributeValues"] == {":expected": {"N": "4"}}
    assert versioned["Put"]["Item"]["version"] == {"N": "5"}  # written as the next version, whatever it held
    assert deleted["Delete"]["ConditionExpression"] == "#v = :expected"
    assert deleted["Delete"]["ExpressionAttributeValues"] == {":expected": {"N": "2"}}
    assert idem["Put"]["Item"] == {
        "pk": {"S": "PORTFOLIO#p1"},
        "sk": {"S": "IDEMPOTENCY#req-1"},
        "request_hash": {"S": "h1"},
        "expires_at": {"N": str(int((TS + timedelta(days=30)).timestamp()))},
        "schema_version": {"N": "1"},
    }
    assert new["Put"]["Item"]["version"] == {"N": "1"}
    assert new["Put"]["Item"]["schema_version"] == {"N": "1"}
    assert versioned["Put"]["Item"]["schema_version"] == {"N": "1"}
    assert idem["Put"]["ConditionExpression"] == "attribute_not_exists(#pk)"


# ---------- what a cancelled transaction means ----------


def a_full_unit(fake: FakeDynamoClient) -> TransactWriteUnit:
    """Parts in this order: 0 new, 1 versioned, 2 idempotency, 3 audit row, 4 audit head."""
    unit = unit_on(fake)
    unit.put_new(to_item(Rec(name="new", version=1), key("PORTFOLIO#p1", "RECORD#r1")))
    unit.put_versioned(to_item(Rec(name="moved", version=1), key("PORTFOLIO#p1", "RECORD#r2")), 1)
    unit.idempotency("req-1", request_hash="h1", expires_at=TS + timedelta(days=30))
    unit.audit(ROW, ts=TS, head=AuditHead(hash="c" * 64, seq=1, ts=TS))
    return unit


@pytest.mark.parametrize(
    ("codes", "expected"),
    [
        (("None", "ConditionalCheckFailed", "None", "None", "None"), OptimisticLockError),
        (("None", "None", "ConditionalCheckFailed", "None", "None"), DuplicateIdempotencyKeyError),
        (("None", "None", "None", "None", "ConditionalCheckFailed"), AuditChainMismatchError),
        (("None", "None", "None", "ConditionalCheckFailed", "None"), AuditChainMismatchError),
        (("ConditionalCheckFailed", "None", "None", "None", "None"), ConflictError),
        # a replay fails its other conditions too, and is named a replay
        (
            ("None", "ConditionalCheckFailed", "ConditionalCheckFailed", "None", "ConditionalCheckFailed"),
            DuplicateIdempotencyKeyError,
        ),
        (("None", "ConditionalCheckFailed", "None", "None", "ConditionalCheckFailed"), OptimisticLockError),
        # MA-270 R1-f6: a TransactionConflict is named by its part, as a failed condition is
        (("None", "TransactionConflict", "None", "None", "None"), OptimisticLockError),
        (("None", "None", "None", "None", "TransactionConflict"), AuditChainMismatchError),
        (("None", "None", "None", "TransactionConflict", "None"), AuditChainMismatchError),
        (("TransactionConflict", "None", "None", "None", "None"), ConflictError),
        (("None", "None", "TransactionConflict", "None", "None"), ConflictError),
        (("None", "TransactionConflict", "None", "None", "TransactionConflict"), OptimisticLockError),
        (("None", "None", "None", "None", "ThrottlingError"), UnavailableError),
    ],
)
async def test_a_cancelled_transaction_is_named_by_the_part_that_failed(
    codes: tuple[str, ...], expected: type[Exception]
) -> None:
    fake = FakeDynamoClient(fails=cancelled(*codes))
    with pytest.raises(expected) as raised:
        await a_full_unit(fake).commit()
    assert type(raised.value) is expected
    assert isinstance(raised.value.__cause__, ClientError)  # the cancellation it means stays on the record


def test_the_three_named_conflicts_are_conflicts_with_their_own_codes() -> None:
    errors = [OptimisticLockError("x"), DuplicateIdempotencyKeyError("x"), AuditChainMismatchError("x")]
    assert all(isinstance(e, ConflictError) for e in errors)
    assert len({e.code for e in errors} | {ConflictError.code}) == 4


async def test_a_cancellation_with_no_reason_it_knows_is_raised_as_it_came() -> None:
    error = cancelled("None", "ValidationError", "None", "None", "None")
    fake = FakeDynamoClient(fails=error)
    with pytest.raises(type(error)) as raised:
        await a_full_unit(fake).commit()
    assert raised.value is error


async def test_a_cancellation_raised_as_it_came_is_never_chained_to_itself() -> None:
    """MA-270 R1-f5: `raise e from e` would make the error its own cause."""
    error = cancelled("None", "ValidationError", "None", "None", "None")
    with pytest.raises(type(error)) as raised:
        await a_full_unit(FakeDynamoClient(fails=error)).commit()
    assert raised.value is error
    assert raised.value.__cause__ is None
    assert raised.value.__context__ is None


async def test_another_client_error_passes_through() -> None:
    error = client_error("ValidationException", "TransactWriteItems")
    fake = FakeDynamoClient(fails=error)
    with pytest.raises(type(error)) as raised:
        await a_full_unit(fake).commit()
    assert raised.value is error


async def test_a_throttled_transaction_is_unavailable() -> None:
    fake = FakeDynamoClient(fails=client_error("ThrottlingException", "TransactWriteItems"))
    with pytest.raises(UnavailableError):
        await a_full_unit(fake).commit()


# ---------- the identity link's refusals, each by its reason's index (MA-429) ----------


class FailsOnCommit(FakeDynamoClient):
    """The household has no audit head yet (every read finds nothing); the transaction raises `fails`."""

    @override
    def get_item(self, **kwargs: Any) -> dict[str, Any]:
        self.calls.append(("get_item", kwargs))
        return {}


LINK_AT = datetime(2026, 12, 14, 9, 0, tzinfo=UTC)
LINKED_AS = "g_" + "0123456789abcdef" * 2


def link_parts() -> tuple[Claim, IdentityLink, AuditEvent, Change]:
    made = Claim(
        token_hash="a" * 64,
        portfolio_id="p1",
        member_id="mani",
        email=None,
        created_by="system:migration",
        created_at=LINK_AT,
        expires_at=LINK_AT + CLAIM_FOR,
        used_by=LINKED_AS,
        used_at=LINK_AT,
    )
    link = IdentityLink(
        issuer=Issuer.GOOGLE,
        subject="104857600123456789012",
        portfolio_id="p1",
        member_id="mani",
        cognito_username=LINKED_AS,
        provider=Provider.GOOGLE,
        linked_at=LINK_AT,
    )
    audit = AuditEvent(
        actor="mani", via=AuthVia.CLAIM, action=AuditAction.LINK, entity=AuditEntity.MEMBER, entity_id="mani"
    )
    return made, link, audit, Change(idempotency_key="req-1", request_hash="h1", at=LINK_AT)


async def link_cancelled(*failed: int) -> Exception:
    """Link a claim while DynamoDB cancels the transaction with `ConditionalCheckFailed` at each index in `failed`."""
    codes = ["ConditionalCheckFailed" if i in failed else "None" for i in range(7)]
    fake = FailsOnCommit(fails=cancelled(*codes))
    made, link, audit, change = link_parts()
    with pytest.raises(MyPaisaError) as raised:
        await ChangeWriter(DynamoTable(cast("DynamoDBClient", fake), TABLE)).link_identity(
            "p1", claim=made, link=link, audit=audit, change=change
        )
    # The indexes below are the order the parts are sent in: the claim, the link, its twin, the member, the
    # idempotency key, the audit row, the audit head.
    order: list[tuple[str, str, str]] = []
    for part in sent_items(fake):
        ((op, body),) = part.items()
        at = body.get("Key") or body["Item"]
        order.append((op, at["pk"]["S"].split("#")[0], at["sk"]["S"].split("#")[0]))
    assert order == [
        ("Update", "CLAIM", "CLAIM"),
        ("Put", "IDENTITY", "LINK"),
        ("Put", "IDENTITY", "LINK"),
        ("Update", "PORTFOLIO", "MEMBER"),
        ("Put", "PORTFOLIO", "IDEMPOTENCY"),
        ("Put", "PORTFOLIO", "AUDIT"),
        ("Update", "PORTFOLIO", "AUDITHEAD"),
    ]
    assert isinstance(raised.value.__cause__, ClientError)
    return raised.value


@pytest.mark.parametrize(
    ("failed", "expected"),
    [
        # each part's own condition, alone, is named by that part
        ((0,), ClaimUsedError),  # the claim: gone, used, expired, or another member's
        ((1,), AlreadyLinkedError),  # the provider's account holds a member already
        ((2,), AlreadyLinkedError),  # its Cognito twin does
        ((3,), MemberAlreadyLinkedError),  # the member: missing, or linked already
        ((4,), DuplicateIdempotencyKeyError),
        ((5,), AuditChainMismatchError),
        ((6,), AuditChainMismatchError),
        # several at once: by index, the first sent wins, in the port's order. PR #227's CI: the claim swept by
        # DynamoDB Local's TTL (MA-433) and the member missing, reasons at 0 and 3.
        ((0, 3), ClaimUsedError),
        ((1, 3), AlreadyLinkedError),
        ((0, 1, 2, 3), ClaimUsedError),
        # a replay is named first; a part's own refusal comes before a moved chain
        ((0, 3, 4), DuplicateIdempotencyKeyError),
        ((3, 6), MemberAlreadyLinkedError),
    ],
)
async def test_an_identity_link_is_refused_by_the_part_whose_condition_failed(
    failed: tuple[int, ...], expected: type[Exception]
) -> None:
    assert type(await link_cancelled(*failed)) is expected


# ---------- one portfolio per unit ----------


def test_a_unit_refuses_to_write_into_another_portfolios_partition() -> None:
    """MA-270: one household's change never writes into another's partition, by put, versioned put or delete. R1-f4:
    that is a bug in the code, so it is its own `RuntimeError`, never a `MyPaisaError` the api would answer as a 4xx."""
    unit = unit_on(FakeDynamoClient())
    other = key("PORTFOLIO#p2", "RECORD#r1")
    with pytest.raises(CrossPartitionWriteError) as raised:
        unit.put_new(to_item(Rec(name="x", version=1), other))
    assert isinstance(raised.value, RuntimeError)
    assert not isinstance(raised.value, MyPaisaError)
    with pytest.raises(CrossPartitionWriteError):
        unit.put_versioned(to_item(Rec(name="x", version=1), other), 1)
    with pytest.raises(CrossPartitionWriteError):
        unit.delete_versioned(other, 1)
    assert len(unit) == 0


# ---------- every item carries schema_version; a new one starts at version 1 (MA-270 R1-b5, R1-f10; MA-27) ----------


def test_a_new_item_said_to_be_at_another_version_is_refused() -> None:
    with pytest.raises(ValueError, match="version 1"):
        unit_on(FakeDynamoClient()).put_new(to_item(Rec(name="a", version=2), key("PORTFOLIO#p1", "RECORD#r1")))


async def test_a_new_item_with_no_version_is_written_at_version_1() -> None:
    class Bare(BaseModel):
        name: str

    fake = FakeDynamoClient()
    unit = unit_on(fake)
    unit.put_new(to_item(Bare(name="a"), key("PORTFOLIO#p1", "EVENT#r1#0000000001")))
    unit.audit(ROW, ts=TS, head=None)
    await unit.commit()
    new, _, _ = sent_items(fake)
    assert new["Put"]["Item"]["version"] == {"N": "1"}
    assert new["Put"]["Item"]["schema_version"] == {"N": "1"}


def test_an_item_naming_another_schema_version_is_refused() -> None:
    class Old(BaseModel):
        name: str
        version: int
        schema_version: int

    unit = unit_on(FakeDynamoClient())
    with pytest.raises(ValueError, match="schema_version"):
        unit.put_new(to_item(Old(name="a", version=1, schema_version=0), key("PORTFOLIO#p1", "RECORD#r1")))
    with pytest.raises(ValueError, match="schema_version"):
        unit.put_versioned(to_item(Old(name="a", version=1, schema_version=2), key("PORTFOLIO#p1", "RECORD#r1")), 1)


def test_an_audit_row_may_not_carry_its_own_schema_version() -> None:
    class Sneaky(BaseModel):
        schema_version: int

    with pytest.raises(ValueError, match="schema_version"):
        unit_on(FakeDynamoClient()).audit(Sneaky(schema_version=9), ts=TS, head=None)


def test_an_idempotency_key_needs_its_request_hash_and_an_expiry_with_a_zone() -> None:
    unit = unit_on(FakeDynamoClient())
    with pytest.raises(ValueError, match="hash"):
        unit.idempotency("req-1", request_hash="", expires_at=TS)
    with pytest.raises(ValueError, match="time zone"):
        unit.idempotency("req-1", request_hash="h", expires_at=TS.replace(tzinfo=None))


async def test_an_idempotency_key_keeps_what_the_request_made() -> None:
    fake = FakeDynamoClient()
    unit = unit_on(fake)
    unit.idempotency("req-1", request_hash="h", expires_at=TS, result={"record_id": "r1", "version": 2})
    unit.audit(ROW, ts=TS, head=None)
    await unit.commit()
    idem, _, _ = sent_items(fake)
    assert from_attributes(idem["Put"]["Item"])["result"] == {"record_id": "r1", "version": Decimal(2)}
