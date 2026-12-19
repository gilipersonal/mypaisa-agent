"""MA-185 against AWS's own DynamoDB Local (MA-387): the unit of work's six sign-in writes (docs/backend/auth-design.md
§5.6, §5.7). Each is one TransactWriteItems that spans the household's partition and sign-in's own items, with the
household's audit row and idempotency key: written whole, or not at all. Each refusal the port names is proved by the
table's own condition failing, and nothing is left half written. Each test makes a table of its own and drops it.
Every value here is made up."""

import hashlib
import os
import time
import uuid
from collections.abc import AsyncIterator, Callable
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, Any, cast

import anyio
import boto3
import pytest
from botocore.exceptions import ClientError, EndpointConnectionError

from local import aws, config
from mypaisa_agent.core.errors import (
    AlreadyLinkedError,
    ClaimUsedError,
    ConflictError,
    MemberAlreadyLinkedError,
    OptimisticLockError,
    PasskeyKnownError,
)
from mypaisa_agent.domain.audit import AuditAction, AuditEntity, AuditEvent, AuthVia
from mypaisa_agent.domain.identity import Claim, IdentityLink, Issuer, Passkey, Provider, Session, SessionWay
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.records import EventSource
from mypaisa_agent.registry import keys
from mypaisa_agent.registry.client import DynamoTable
from mypaisa_agent.registry.errors import CrossPartitionWriteError, DuplicateIdempotencyKeyError
from mypaisa_agent.registry.identity import (
    DynamoClaimStore,
    DynamoIdentityIndex,
    DynamoPasskeyStore,
    DynamoSessionStore,
)
from mypaisa_agent.registry.records import DynamoMembers, DynamoUnitOfWork
from mypaisa_agent.registry.serde import to_item
from mypaisa_agent.registry.uow import GENESIS, deadline_attributes, read_audit_head, timed_item
from mypaisa_agent.repositories.identity import IdentityUnitOfWork
from mypaisa_agent.repositories.records import Change
from tests.integration.scratch import scratch_table

if TYPE_CHECKING:
    from mypy_boto3_dynamodb import DynamoDBClient

pytestmark = pytest.mark.anyio

ENDPOINT = os.environ.get("MYPAISA_TEST_DYNAMODB_ENDPOINT", f"http://{config.HOST}:8000")
PID = "demo"
OTHER = "other"
NOW = datetime(2026, 12, 14, 9, 30, 15, 250_000, tzinfo=UTC)
USERNAME = "g_" + "a" * 32
SUB = "109876543210987654321"
HANDLE = "H" * 43


def h(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()


class Recording:
    """boto3's client, with every call it is asked to make written down first."""

    def __init__(self, client: DynamoDBClient) -> None:
        self._client = client
        self.calls: list[tuple[str, dict[str, Any]]] = []

    def __getattr__(self, name: str) -> Callable[..., Any]:
        method = cast("Callable[..., Any]", getattr(self._client, name))

        def call(**kwargs: Any) -> Any:
            self.calls.append((name, kwargs))
            return method(**kwargs)

        return call


@dataclass
class Stack:
    table: DynamoTable
    client: Recording
    uow: DynamoUnitOfWork
    n: int = 0

    def change(self, at: datetime = NOW) -> Change:
        self.n += 1
        return Change(idempotency_key=f"req-{self.n}", request_hash=h(f"req-{self.n}"), at=at)

    def transactions(self) -> list[list[dict[str, Any]]]:
        return [
            cast("list[dict[str, Any]]", kw["TransactItems"])
            for op, kw in self.client.calls
            if op == "transact_write_items"
        ]


@pytest.fixture
async def stack() -> AsyncIterator[Stack]:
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
    recording = Recording(client)
    table = DynamoTable(cast("DynamoDBClient", recording), name)
    yield Stack(table=table, client=recording, uow=DynamoUnitOfWork(table))
    client.delete_table(TableName=name)


def audit(action: AuditAction, via: AuthVia | EventSource = AuthVia.GOOGLE, actor: str = "mani") -> AuditEvent:
    return AuditEvent(
        actor=actor,
        via=via,
        action=action,
        entity=AuditEntity.MEMBER,
        entity_id="mani",
        after={"provider": "google", "hash": "abcd1234"},
    )


async def put_member(table: DynamoTable, member: Member, portfolio_id: str = PID) -> None:
    k = keys.key(keys.portfolio_pk(portfolio_id), keys.member_sk(member.member_id))
    await table.put({**to_item(member, k), "schema_version": {"N": "1"}, "version": {"N": "1"}})


def claim(**changes: object) -> Claim:
    base: dict[str, object] = {
        "token_hash": h("T"),
        "portfolio_id": PID,
        "member_id": "mani",
        "email": "mani@example.com",
        "created_by": "system:migration",
        "created_at": NOW,
        "expires_at": NOW + timedelta(minutes=30),
    }
    return Claim.model_validate({**base, **changes})


def used(made: Claim, at: datetime = NOW + timedelta(minutes=1)) -> Claim:
    return Claim.model_validate({**made.model_dump(), "email": None, "used_by": USERNAME, "used_at": at})


def link(**changes: object) -> IdentityLink:
    base: dict[str, object] = {
        "issuer": Issuer.GOOGLE,
        "subject": SUB,
        "portfolio_id": PID,
        "member_id": "mani",
        "cognito_username": USERNAME,
        "provider": Provider.GOOGLE,
        "linked_at": NOW + timedelta(minutes=1),
    }
    return IdentityLink.model_validate({**base, **changes})


def session(name: str = "S", portfolio_id: str = PID, **changes: object) -> Session:
    base: dict[str, object] = {
        "session_hash": h(name),
        "portfolio_id": portfolio_id,
        "member_id": "mani",
        "way": SessionWay.GOOGLE,
        "created_at": NOW,
        "last_seen_at": NOW,
        "idle_until": NOW + timedelta(days=7),
        "expires_at": NOW + timedelta(days=30),
    }
    return Session.model_validate({**base, **changes})


def passkey(name: str = "C", **changes: object) -> Passkey:
    base: dict[str, object] = {
        "credential_hash": h(name),
        "portfolio_id": PID,
        "member_id": "mani",
        "credential_id": "Y3JlZGVudGlhbC0x",
        "public_key": "cHVibGljLWtleS0x",
        "sign_count": 5,
        "rp_id": "local.dashboard-dev.mypaisapp.com",
        "aaguid": "00000000-0000-0000-0000-000000000000",
        "transports": ("internal",),
        "created_at": NOW,
    }
    return Passkey.model_validate({**base, **changes})


async def audit_seq(table: DynamoTable, portfolio_id: str = PID) -> int:
    head = await read_audit_head(table, portfolio_id)
    return 0 if head is None else head.seq


async def made_claim(s: Stack) -> Claim:
    made = claim()
    await s.uow.make_claim(
        PID, claim=made, audit=audit(AuditAction.CREATE, EventSource.MIGRATION, "system:migration"), change=s.change()
    )
    return made


def test_the_unit_of_work_is_the_identity_port() -> None:
    """pyright holds the shape: the one unit of work answers the records' port and sign-in's."""
    uow: IdentityUnitOfWork = DynamoUnitOfWork(DynamoTable(cast("DynamoDBClient", object()), "unused"))
    assert isinstance(uow, DynamoUnitOfWork)


def written_to(txn: list[dict[str, Any]]) -> list[tuple[str, str]]:
    """Each part of a transaction as its operation and the partition it writes."""
    out: list[tuple[str, str]] = []
    for op in txn:
        for name, body in op.items():
            target = body.get("Item") or body.get("Key")
            out.append((name, target["pk"]["S"]))
    return sorted(out)


# ---------- make_claim ----------


async def test_a_claim_is_made_with_its_audit_row_in_one_transaction_across_partitions(stack: Stack) -> None:
    made = await made_claim(stack)
    assert await DynamoClaimStore(stack.table).get(made.token_hash) == made
    [txn] = stack.transactions()
    assert {pk for _, pk in written_to(txn)} == {"CLAIM#" + made.token_hash, keys.portfolio_pk(PID)}
    head = await read_audit_head(stack.table, PID)
    assert head is not None
    assert head.seq == 1


async def test_a_claim_under_a_hash_already_made_is_a_conflict_and_writes_nothing(stack: Stack) -> None:
    await made_claim(stack)
    with pytest.raises(ConflictError):
        await stack.uow.make_claim(
            PID, claim=claim(member_id="kabir"), audit=audit(AuditAction.CREATE), change=stack.change()
        )
    assert await audit_seq(stack.table) == 1
    got = await DynamoClaimStore(stack.table).get(h("T"))
    assert got is not None
    assert got.member_id == "mani"


async def test_a_claim_is_never_made_used_nor_for_another_household(stack: Stack) -> None:
    with pytest.raises(ValueError, match="unused"):
        await stack.uow.make_claim(PID, claim=used(claim()), audit=audit(AuditAction.CREATE), change=stack.change())
    with pytest.raises(CrossPartitionWriteError):
        await stack.uow.make_claim(OTHER, claim=claim(), audit=audit(AuditAction.CREATE), change=stack.change())
    assert await DynamoClaimStore(stack.table).get(h("T")) is None


# ---------- link_identity ----------


async def test_a_claim_links_its_member_in_one_transaction_with_its_audit_row(stack: Stack) -> None:
    await put_member(stack.table, Member(member_id="mani", role=Role.MEMBER))
    made = await made_claim(stack)
    redeemed = used(made)
    google = link()
    await stack.uow.link_identity(
        PID, claim=redeemed, link=google, audit=audit(AuditAction.LINK, AuthVia.CLAIM), change=stack.change()
    )

    assert await DynamoClaimStore(stack.table).get(made.token_hash) == redeemed
    index = DynamoIdentityIndex(stack.table)
    assert await index.by_subject(Issuer.GOOGLE, SUB) == google
    assert await index.by_cognito(USERNAME) == google.twin
    member = await DynamoMembers(stack.table).get(PID, "mani")
    assert member is not None
    assert (member.google_sub, member.cognito_username, member.linked_at) == (SUB, USERNAME, google.linked_at)
    item = await stack.table.get(keys.key(keys.portfolio_pk(PID), keys.member_sk("mani")), consistent_read=True)
    assert item is not None
    assert item["version"] == {"N": "2"}
    claim_item = await stack.table.get(keys.claim_key(made.token_hash), consistent_read=True)
    assert claim_item is not None
    assert "email" not in claim_item

    assert written_to(stack.transactions()[-1]) == sorted(
        [
            ("Update", "CLAIM#" + made.token_hash),
            ("Put", "IDENTITY#https://accounts.google.com#" + SUB),
            ("Put", "IDENTITY#cognito#" + USERNAME),
            ("Update", keys.portfolio_pk(PID)),  # the member
            ("Put", keys.portfolio_pk(PID)),  # the idempotency key
            ("Put", keys.portfolio_pk(PID)),  # the audit row
            ("Update", keys.portfolio_pk(PID)),  # the audit head
        ]
    )
    head = await read_audit_head(stack.table, PID)
    assert head is not None
    assert head.seq == 2


async def unchanged_after(stack: Stack, refused: type[Exception], redeemed: Claim, google: IdentityLink) -> None:
    """The link is refused with `refused`, and the household's chain did not move: nothing was written."""
    seq = await audit_seq(stack.table)
    with pytest.raises(refused):
        await stack.uow.link_identity(
            PID, claim=redeemed, link=google, audit=audit(AuditAction.LINK, AuthVia.CLAIM), change=stack.change()
        )
    assert await audit_seq(stack.table) == seq


async def test_a_used_claim_is_claim_used_and_nothing_is_written(stack: Stack) -> None:
    await put_member(stack.table, Member(member_id="mani", role=Role.MEMBER))
    made = await made_claim(stack)
    await stack.uow.link_identity(
        PID, claim=used(made), link=link(), audit=audit(AuditAction.LINK, AuthVia.CLAIM), change=stack.change()
    )
    await unchanged_after(stack, ClaimUsedError, used(made), link(subject="2", cognito_username="g_" + "b" * 32))
    assert await DynamoIdentityIndex(stack.table).by_subject(Issuer.GOOGLE, "2") is None


async def test_an_expired_or_unknown_claim_is_claim_used(stack: Stack) -> None:
    await put_member(stack.table, Member(member_id="mani", role=Role.MEMBER))
    made = await made_claim(stack)
    expiry = made.expires_at
    with pytest.raises(ClaimUsedError):
        await stack.uow.link_identity(
            PID, claim=used(made, expiry), link=link(), audit=audit(AuditAction.LINK), change=stack.change(at=expiry)
        )
    with pytest.raises(ClaimUsedError):
        await stack.uow.link_identity(
            PID,
            claim=used(claim(token_hash=h("unknown"))),
            link=link(),
            audit=audit(AuditAction.LINK),
            change=stack.change(),
        )
    assert await DynamoIdentityIndex(stack.table).by_subject(Issuer.GOOGLE, SUB) is None
    still = await DynamoClaimStore(stack.table).get(made.token_hash)
    assert still == made  # unused, with its email
    just_in_time = expiry - timedelta(microseconds=1)
    await stack.uow.link_identity(
        PID,
        claim=used(made, just_in_time),
        link=link(),
        audit=audit(AuditAction.LINK),
        change=stack.change(at=just_in_time),
    )


async def test_an_account_that_holds_another_member_is_already_linked(stack: Stack) -> None:
    await put_member(stack.table, Member(member_id="mani", role=Role.MEMBER))
    await put_member(stack.table, Member(member_id="kabir", role=Role.MEMBER))
    made = await made_claim(stack)
    await stack.uow.link_identity(
        PID, claim=used(made), link=link(), audit=audit(AuditAction.LINK), change=stack.change()
    )
    second = claim(token_hash=h("T2"), member_id="kabir")
    await stack.uow.make_claim(PID, claim=second, audit=audit(AuditAction.CREATE), change=stack.change())
    await unchanged_after(stack, AlreadyLinkedError, used(second), link(member_id="kabir"))
    assert await DynamoClaimStore(stack.table).get(second.token_hash) == second
    kabir = await DynamoMembers(stack.table).get(PID, "kabir")
    assert kabir is not None
    assert not kabir.linked


async def test_a_claim_made_on_the_fixed_clock_outlives_the_ttl_sweeper(stack: Stack) -> None:
    """MA-433: NOW's claim expires on a day the real date has passed, and DynamoDB Local's time to live deletes such an
    item within about a second, so a test that wrote it passed or failed as a sweep happened to fall (CI on PR #215:
    `ClaimUsedError` for `AlreadyLinkedError`). This test's table has no TTL; a control table with one shows that two
    sweeps have run since the claim was made, and the claim is still there and links."""
    client = cast("DynamoDBClient", stack.client)
    assert aws.ttl_attribute(client, stack.table.table_name) is None, "a fixed-clock test's table has no TTL"
    await put_member(stack.table, Member(member_id="mani", role=Role.MEMBER))
    made = await made_claim(stack)
    assert made.expires_at < datetime.now(UTC), "the premise: the fixed clock's claim is past its real deadline"
    # Made after this test's own table: DynamoDB Local finds a new table's items a sweep or two late (up to about 9 s),
    # so once the control has been swept twice, this test's table has been through a sweep too.
    control = f"mypaisa-test-{uuid.uuid4().hex[:12]}"
    try:
        aws.ensure_table(client, control)
        for sweep in ("first", "second"):
            canary = {"pk": {"S": "CANARY#MA-433"}, "sk": {"S": sweep}}
            client.put_item(TableName=control, Item={**canary, **deadline_attributes(made.expires_at)})
            give_up = time.monotonic() + 20
            while "Item" in client.get_item(TableName=control, Key=canary, ConsistentRead=True):
                if time.monotonic() > give_up:
                    pytest.fail(f"DynamoDB Local made no {sweep} sweep in 20 s, so this test would prove nothing")
                await anyio.sleep(0.1)
    finally:
        client.delete_table(TableName=control)
    assert await DynamoClaimStore(stack.table).get(made.token_hash) == made
    await stack.uow.link_identity(
        PID, claim=used(made), link=link(), audit=audit(AuditAction.LINK), change=stack.change()
    )
    assert await DynamoIdentityIndex(stack.table).by_subject(Issuer.GOOGLE, SUB) is not None


async def test_a_cognito_username_already_held_is_already_linked(stack: Stack) -> None:
    await put_member(stack.table, Member(member_id="mani", role=Role.MEMBER))
    made = await made_claim(stack)
    twin = link().twin
    await stack.table.put({**to_item(twin, keys.identity_key(twin.issuer, twin.subject)), "schema_version": {"N": "1"}})
    await unchanged_after(stack, AlreadyLinkedError, used(made), link())
    assert await DynamoIdentityIndex(stack.table).by_subject(Issuer.GOOGLE, SUB) is None


async def test_a_member_already_linked_or_missing_is_member_already_linked(stack: Stack) -> None:
    linked = Member(member_id="mani", role=Role.MEMBER, google_sub="1", cognito_username="g_" + "c" * 32, linked_at=NOW)
    await put_member(stack.table, linked)
    made = await made_claim(stack)
    await unchanged_after(stack, MemberAlreadyLinkedError, used(made), link())
    assert await DynamoIdentityIndex(stack.table).by_subject(Issuer.GOOGLE, SUB) is None
    for_ghost = claim(token_hash=h("ghost"), member_id="ghost")
    await stack.uow.make_claim(PID, claim=for_ghost, audit=audit(AuditAction.CREATE), change=stack.change())
    await unchanged_after(stack, MemberAlreadyLinkedError, used(for_ghost), link(member_id="ghost"))
    assert await DynamoMembers(stack.table).get(PID, "ghost") is None


# Each condition the link can fail, planted alone: its refusal, and the index of the one part DynamoDB names. The link
# sends the claim (0), the link and its Cognito twin (1, 2), the member (3), the idempotency key and the audit row and
# head (4 to 6).
SINGLE_CONDITIONS: dict[str, tuple[type[Exception], int]] = {
    "claim used": (ClaimUsedError, 0),
    "claim expired": (ClaimUsedError, 0),
    "member missing": (MemberAlreadyLinkedError, 3),
    "member already linked": (MemberAlreadyLinkedError, 3),
}


async def plant(stack: Stack, condition: str) -> tuple[Claim, Claim, IdentityLink, datetime]:
    """Plant `condition` and nothing else: the claim as stored, the claim as redeemed, the link, and when."""
    member = "ghost" if condition == "member missing" else "mani"
    if condition == "member already linked":
        linked_at = {"google_sub": "1", "cognito_username": "g_" + "c" * 32, "linked_at": NOW}
        await put_member(stack.table, Member.model_validate({"member_id": "mani", "role": Role.MEMBER, **linked_at}))
    elif condition != "member missing":
        await put_member(stack.table, Member(member_id="mani", role=Role.MEMBER))
    made = claim(token_hash=h(condition), member_id=member)
    if condition == "claim used":  # used by another sign-in, while its member is still unlinked
        stored = used(made)
        planted = timed_item(stored, keys.claim_key(made.token_hash))
        await stack.table.put({**planted, "schema_version": {"N": "1"}, "version": {"N": "2"}})
    else:
        stored = made
        await stack.uow.make_claim(PID, claim=made, audit=audit(AuditAction.CREATE), change=stack.change())
    at = made.expires_at if condition == "claim expired" else NOW + timedelta(minutes=1)
    return stored, used(made, at), link(member_id=member), at


@pytest.mark.parametrize("run", range(10))
@pytest.mark.parametrize("condition", list(SINGLE_CONDITIONS))
async def test_each_link_condition_alone_is_refused_by_its_own_index(stack: Stack, condition: str, run: int) -> None:
    """MA-429: PR #227's CI read `ClaimUsedError` for a missing member, because DynamoDB Local's TTL had swept the
    fixed-clock claim (MA-433), so the claim's condition failed beside the member's and the claim, sent first, won.
    Here each condition fails alone, on a scratch table with no TTL, and the refusal is the failed part's own; ten
    runs of each, since the fault came and went."""
    del run
    client = cast("DynamoDBClient", stack.client)
    assert aws.ttl_attribute(client, stack.table.table_name) is None, "a fixed-clock test's table has no TTL"
    refused, index = SINGLE_CONDITIONS[condition]
    stored, redeemed, google, at = await plant(stack, condition)
    assert await DynamoClaimStore(stack.table).get(stored.token_hash) == stored, "the claim is there before the link"
    seq = await audit_seq(stack.table)
    with pytest.raises(refused) as raised:
        await stack.uow.link_identity(
            PID, claim=redeemed, link=google, audit=audit(AuditAction.LINK, AuthVia.CLAIM), change=stack.change(at=at)
        )
    assert type(raised.value) is refused
    cancelled = raised.value.__cause__
    assert isinstance(cancelled, ClientError)
    reasons = cast("list[dict[str, str]]", cancelled.response.get("CancellationReasons", []))
    assert len(reasons) == len(stack.transactions()[-1])
    assert [i for i, reason in enumerate(reasons) if reason.get("Code", "None") != "None"] == [index]
    assert await audit_seq(stack.table) == seq
    assert await DynamoClaimStore(stack.table).get(stored.token_hash) == stored


async def test_a_claim_redeemed_for_another_member_is_refused_before_it_is_sent(stack: Stack) -> None:
    made = claim()
    with pytest.raises(ValueError, match="its own member"):
        await stack.uow.link_identity(
            PID, claim=used(made), link=link(member_id="kabir"), audit=audit(AuditAction.LINK), change=stack.change()
        )
    with pytest.raises(ValueError, match="used"):
        await stack.uow.link_identity(
            PID, claim=made, link=link(), audit=audit(AuditAction.LINK), change=stack.change()
        )
    assert stack.transactions() == []


async def test_a_replayed_link_is_a_duplicate_request(stack: Stack) -> None:
    await put_member(stack.table, Member(member_id="mani", role=Role.MEMBER))
    made = await made_claim(stack)
    change = stack.change()
    await stack.uow.link_identity(PID, claim=used(made), link=link(), audit=audit(AuditAction.LINK), change=change)
    with pytest.raises(DuplicateIdempotencyKeyError):
        await stack.uow.link_identity(PID, claim=used(made), link=link(), audit=audit(AuditAction.LINK), change=change)


# ---------- record_sign_in, record_sign_out, end_sessions ----------


async def test_a_sign_in_writes_its_session_and_audit_row_and_a_second_is_a_conflict(stack: Stack) -> None:
    s = session()
    await stack.uow.record_sign_in(
        PID, session=s, passkey=None, audit=audit(AuditAction.SIGN_IN), change=stack.change()
    )
    assert await DynamoSessionStore(stack.table).get(s.session_hash) == s
    assert await audit_seq(stack.table) == 1
    with pytest.raises(ConflictError):
        await stack.uow.record_sign_in(
            PID, session=s, passkey=None, audit=audit(AuditAction.SIGN_IN), change=stack.change()
        )
    assert await audit_seq(stack.table) == 1


async def test_a_session_for_another_household_is_refused(stack: Stack) -> None:
    with pytest.raises(CrossPartitionWriteError):
        await stack.uow.record_sign_in(
            PID,
            session=session(portfolio_id=OTHER),
            passkey=None,
            audit=audit(AuditAction.SIGN_IN),
            change=stack.change(),
        )
    assert stack.transactions() == []


async def test_a_passkey_sign_in_moves_its_count_and_last_use(stack: Stack) -> None:
    await put_member(stack.table, Member(member_id="mani", role=Role.MEMBER))
    p = passkey()
    await stack.uow.add_passkey(
        PID, passkey=p, webauthn_handle=HANDLE, audit=audit(AuditAction.PASSKEY_ADD), change=stack.change()
    )
    later = p.model_copy(update={"sign_count": 6, "last_used_at": NOW + timedelta(hours=1)})
    await stack.uow.record_sign_in(
        PID, session=session(), passkey=later, audit=audit(AuditAction.SIGN_IN, AuthVia.PASSKEY), change=stack.change()
    )
    assert await DynamoPasskeyStore(stack.table).get(p.credential_hash) == later


async def test_a_passkey_gone_or_with_a_higher_count_refuses_the_sign_in_whole(stack: Stack) -> None:
    await put_member(stack.table, Member(member_id="mani", role=Role.MEMBER))
    with pytest.raises(OptimisticLockError):
        await stack.uow.record_sign_in(
            PID, session=session("S1"), passkey=passkey(), audit=audit(AuditAction.SIGN_IN), change=stack.change()
        )
    assert await DynamoSessionStore(stack.table).get(h("S1")) is None
    p = passkey()
    await stack.uow.add_passkey(
        PID, passkey=p, webauthn_handle=None, audit=audit(AuditAction.PASSKEY_ADD), change=stack.change()
    )
    falling = p.model_copy(update={"sign_count": 4})
    with pytest.raises(OptimisticLockError):
        await stack.uow.record_sign_in(
            PID, session=session("S2"), passkey=falling, audit=audit(AuditAction.SIGN_IN), change=stack.change()
        )
    assert await DynamoSessionStore(stack.table).get(h("S2")) is None
    assert await DynamoPasskeyStore(stack.table).get(p.credential_hash) == p


async def test_a_sign_out_deletes_the_session_and_again_is_no_fault(stack: Stack) -> None:
    s = session()
    await stack.uow.record_sign_in(
        PID, session=s, passkey=None, audit=audit(AuditAction.SIGN_IN), change=stack.change()
    )
    await stack.uow.record_sign_out(
        PID, session_hash=s.session_hash, audit=audit(AuditAction.SIGN_OUT), change=stack.change()
    )
    assert await DynamoSessionStore(stack.table).get(s.session_hash) is None
    await stack.uow.record_sign_out(
        PID, session_hash=s.session_hash, audit=audit(AuditAction.SIGN_OUT), change=stack.change()
    )
    assert await audit_seq(stack.table) == 3
    await DynamoSessionStore(stack.table).touch(s.session_hash, NOW + timedelta(hours=2), NOW + timedelta(days=8))
    assert await DynamoSessionStore(stack.table).get(s.session_hash) is None  # a touch never brings it back


async def test_a_sign_out_never_deletes_another_households_session(stack: Stack) -> None:
    theirs = session("theirs", portfolio_id=OTHER)
    await stack.uow.record_sign_in(
        OTHER, session=theirs, passkey=None, audit=audit(AuditAction.SIGN_IN), change=stack.change()
    )
    with pytest.raises(CrossPartitionWriteError):
        await stack.uow.record_sign_out(
            PID, session_hash=theirs.session_hash, audit=audit(AuditAction.SIGN_OUT), change=stack.change()
        )
    assert await DynamoSessionStore(stack.table).get(theirs.session_hash) == theirs
    assert await audit_seq(stack.table) == 0


async def test_ending_sessions_sets_the_epoch_and_deletes_this_browsers_session(stack: Stack) -> None:
    await put_member(stack.table, Member(member_id="mani", role=Role.MEMBER))
    s = session()
    await stack.uow.record_sign_in(
        PID, session=s, passkey=None, audit=audit(AuditAction.SIGN_IN), change=stack.change()
    )
    epoch = NOW + timedelta(seconds=5)
    await stack.uow.end_sessions(
        PID,
        member_id="mani",
        epoch=epoch,
        session_hash=s.session_hash,
        audit=audit(AuditAction.END_SESSIONS),
        change=stack.change(),
    )
    member = await DynamoMembers(stack.table).get(PID, "mani")
    assert member is not None
    assert member.session_epoch == epoch
    assert await DynamoSessionStore(stack.table).get(s.session_hash) is None
    later = epoch + timedelta(seconds=1)
    await stack.uow.end_sessions(
        PID,
        member_id="mani",
        epoch=later,
        session_hash=None,
        audit=audit(AuditAction.END_SESSIONS),
        change=stack.change(),
    )
    again = await DynamoMembers(stack.table).get(PID, "mani")
    assert again is not None
    assert again.session_epoch == later


async def test_ending_a_missing_members_sessions_is_a_lost_race_and_keeps_the_session(stack: Stack) -> None:
    s = session()
    await stack.uow.record_sign_in(
        PID, session=s, passkey=None, audit=audit(AuditAction.SIGN_IN), change=stack.change()
    )
    with pytest.raises(OptimisticLockError):
        await stack.uow.end_sessions(
            PID,
            member_id="ghost",
            epoch=NOW,
            session_hash=s.session_hash,
            audit=audit(AuditAction.END_SESSIONS),
            change=stack.change(),
        )
    assert await DynamoSessionStore(stack.table).get(s.session_hash) == s
    assert await DynamoMembers(stack.table).get(PID, "ghost") is None


# ---------- add_passkey ----------


async def test_a_passkey_is_added_with_the_members_handle_and_listed_for_them(stack: Stack) -> None:
    await put_member(stack.table, Member(member_id="mani", role=Role.MEMBER))
    first, second = passkey("C1"), passkey("C2", credential_id="Y3JlZGVudGlhbC0y")
    await stack.uow.add_passkey(
        PID, passkey=first, webauthn_handle=HANDLE, audit=audit(AuditAction.PASSKEY_ADD), change=stack.change()
    )
    await stack.uow.add_passkey(
        PID, passkey=second, webauthn_handle=None, audit=audit(AuditAction.PASSKEY_ADD), change=stack.change()
    )
    store = DynamoPasskeyStore(stack.table)
    assert await store.get(first.credential_hash) == first
    assert await store.of_member(PID, "mani") == tuple(sorted((first, second), key=lambda p: p.credential_hash))
    assert await store.of_member(PID, "kabir") == ()
    assert await store.of_member(OTHER, "mani") == ()
    member = await DynamoMembers(stack.table).get(PID, "mani")
    assert member is not None
    assert member.webauthn_handle == HANDLE
    assert len(await DynamoMembers(stack.table).all(PID)) == 1  # the list never reads as a member


async def test_a_known_passkey_is_passkey_known_and_nothing_is_written(stack: Stack) -> None:
    await put_member(stack.table, Member(member_id="mani", role=Role.MEMBER))
    p = passkey()
    await stack.uow.add_passkey(
        PID, passkey=p, webauthn_handle=HANDLE, audit=audit(AuditAction.PASSKEY_ADD), change=stack.change()
    )
    with pytest.raises(PasskeyKnownError):
        await stack.uow.add_passkey(
            PID,
            passkey=p.model_copy(update={"sign_count": 0}),
            webauthn_handle=None,
            audit=audit(AuditAction.PASSKEY_ADD),
            change=stack.change(),
        )
    assert await DynamoPasskeyStore(stack.table).get(p.credential_hash) == p
    assert await audit_seq(stack.table) == 1


async def test_a_second_handle_or_a_missing_member_refuses_the_passkey_whole(stack: Stack) -> None:
    await put_member(stack.table, Member(member_id="mani", role=Role.MEMBER, webauthn_handle=HANDLE))
    with pytest.raises(OptimisticLockError):
        await stack.uow.add_passkey(
            PID,
            passkey=passkey("C1"),
            webauthn_handle="J" * 43,
            audit=audit(AuditAction.PASSKEY_ADD),
            change=stack.change(),
        )
    with pytest.raises(OptimisticLockError):
        await stack.uow.add_passkey(
            PID,
            passkey=passkey("C2", member_id="ghost"),
            webauthn_handle=HANDLE,
            audit=audit(AuditAction.PASSKEY_ADD),
            change=stack.change(),
        )
    store = DynamoPasskeyStore(stack.table)
    assert await store.get(h("C1")) is None
    assert await store.get(h("C2")) is None
    assert await store.of_member(PID, "mani") == ()
    member = await DynamoMembers(stack.table).get(PID, "mani")
    assert member is not None
    assert member.webauthn_handle == HANDLE


async def test_a_handle_not_in_its_form_is_refused_before_it_is_sent(stack: Stack) -> None:
    with pytest.raises(ValueError, match="base64url"):
        await stack.uow.add_passkey(
            PID, passkey=passkey(), webauthn_handle="short", audit=audit(AuditAction.PASSKEY_ADD), change=stack.change()
        )
    assert stack.transactions() == []


# ---------- the chain holds across sign-in's rows ----------


async def test_sign_ins_rows_are_chained_as_every_audit_row_is(stack: Stack) -> None:
    await put_member(stack.table, Member(member_id="mani", role=Role.MEMBER))
    made = await made_claim(stack)
    await stack.uow.link_identity(
        PID, claim=used(made), link=link(), audit=audit(AuditAction.LINK, AuthVia.CLAIM), change=stack.change()
    )
    await stack.uow.record_sign_in(
        PID, session=session(), passkey=None, audit=audit(AuditAction.SIGN_IN), change=stack.change()
    )
    page = await stack.table.query(keys.portfolio_pk(PID), sk_prefix=keys.AUDIT, consistent_read=True)
    rows = page.items
    assert [r["action"].get("S") for r in rows] == ["create", "link", "sign_in"]
    prev = GENESIS
    for row in rows:
        assert row["prev_hash"].get("S") == prev
        prev = row["hash"].get("S", "")
    head = await read_audit_head(stack.table, PID)
    assert head is not None
    assert head.hash == prev
