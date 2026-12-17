"""MA-185 against AWS's own DynamoDB Local (MA-387): sign-in's items (docs/backend/auth-design.md §5.2) read and
written by the registry's adapters. A nonce or challenge is consumed once, and never after its deadline; a session is
touched only while it exists; every deadline is a Number the table's TTL reads; a member or household written before
MA-185 still reads back. Each test makes a table of its own and drops it. Every value here is made up."""

import hashlib
import os
import uuid
from collections.abc import AsyncIterator
from datetime import UTC, datetime, timedelta

import boto3
import pytest
from botocore.exceptions import EndpointConnectionError

from local import aws, config
from mypaisa_agent.core.errors import ConflictError
from mypaisa_agent.domain.household import HouseholdSettings, SeededFrom
from mypaisa_agent.domain.identity import (
    Claim,
    IdentityLink,
    Issuer,
    Passkey,
    Provider,
    Purpose,
    Session,
    SessionWay,
)
from mypaisa_agent.domain.members import Member, MemberStatus, Role
from mypaisa_agent.registry import keys
from mypaisa_agent.registry.client import DynamoTable, Item
from mypaisa_agent.registry.errors import InvalidKeyError, SchemaVersionError
from mypaisa_agent.registry.identity import (
    DynamoClaimStore,
    DynamoIdentityIndex,
    DynamoPasskeyStore,
    DynamoPreAuthStore,
    DynamoSessionStore,
)
from mypaisa_agent.registry.records import DynamoHousehold, DynamoMembers
from mypaisa_agent.registry.serde import to_item
from mypaisa_agent.registry.uow import EXPIRES_AT, EXPIRES_AT_US, timed_item
from tests.integration.scratch import scratch_table

pytestmark = pytest.mark.anyio

ENDPOINT = os.environ.get("MYPAISA_TEST_DYNAMODB_ENDPOINT", f"http://{config.HOST}:8000")
PID = "demo"
NOW = datetime(2026, 12, 14, 9, 30, 15, 250_000, tzinfo=UTC)  # a fraction of a second, so rounding would show
USERNAME = "g_" + "a" * 32
STAMP: Item = {"schema_version": {"N": "1"}, "version": {"N": "1"}}


def h(text: str) -> str:
    """A made-up value's SHA-256, as the stores are given it."""
    return hashlib.sha256(text.encode()).hexdigest()


@pytest.fixture
async def table() -> AsyncIterator[DynamoTable]:
    client = boto3.client(  # pyright: ignore[reportUnknownMemberType]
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


def session(name: str = "s1", **changes: object) -> Session:
    base: dict[str, object] = {
        "session_hash": h(name),
        "portfolio_id": PID,
        "member_id": "mani",
        "way": SessionWay.GOOGLE,
        "created_at": NOW,
        "last_seen_at": NOW,
        "idle_until": NOW + timedelta(days=7),
        "expires_at": NOW + timedelta(days=30),
        "label": "Safari on a Mac",
    }
    return Session.model_validate({**base, **changes})


def passkey(name: str = "c1", **changes: object) -> Passkey:
    base: dict[str, object] = {
        "credential_hash": h(name),
        "portfolio_id": PID,
        "member_id": "mani",
        "credential_id": "Y3JlZGVudGlhbC0x",
        "public_key": "cHVibGljLWtleS0x",
        "sign_count": 0,
        "rp_id": "local.dashboard-dev.mypaisapp.com",
        "aaguid": "00000000-0000-0000-0000-000000000000",
        "transports": ("internal", "hybrid"),
        "created_at": NOW,
    }
    return Passkey.model_validate({**base, **changes})


def claim(**changes: object) -> Claim:
    base: dict[str, object] = {
        "token_hash": h("t1"),
        "portfolio_id": PID,
        "member_id": "mani",
        "email": "mani@example.com",
        "created_by": "system:migration",
        "created_at": NOW,
        "expires_at": NOW + timedelta(minutes=30),
    }
    return Claim.model_validate({**base, **changes})


def link(**changes: object) -> IdentityLink:
    base: dict[str, object] = {
        "issuer": Issuer.GOOGLE,
        "subject": "109876543210987654321",
        "portfolio_id": PID,
        "member_id": "mani",
        "cognito_username": USERNAME,
        "provider": Provider.GOOGLE,
        "linked_at": NOW,
    }
    return IdentityLink.model_validate({**base, **changes})


# ---------- PREAUTH: issued once, consumed once, never late ----------


async def test_a_nonce_is_consumed_once_and_a_second_consume_is_false(table: DynamoTable) -> None:
    store = DynamoPreAuthStore(table)
    await store.issue(h("P"), Purpose.GOOGLE_SIGN_IN, h("N"), NOW + timedelta(minutes=10))
    assert await store.consume(h("P"), Purpose.GOOGLE_SIGN_IN, h("N"), NOW) is True
    assert await store.consume(h("P"), Purpose.GOOGLE_SIGN_IN, h("N"), NOW) is False
    assert await table.get(keys.preauth_key(h("P"), Purpose.GOOGLE_SIGN_IN), consistent_read=True) is None


async def test_an_expired_nonce_is_false_to_the_microsecond_and_stays_unconsumed(table: DynamoTable) -> None:
    store = DynamoPreAuthStore(table)
    until = NOW + timedelta(minutes=10)
    await store.issue(h("P"), Purpose.CLAIM, h("N"), until)
    assert await store.consume(h("P"), Purpose.CLAIM, h("N"), until) is False
    assert await store.consume(h("P"), Purpose.CLAIM, h("N"), until + timedelta(microseconds=1)) is False
    assert await store.consume(h("P"), Purpose.CLAIM, h("N"), until - timedelta(microseconds=1)) is True


async def test_a_nonce_is_consumed_only_with_its_own_value_and_purpose(table: DynamoTable) -> None:
    store = DynamoPreAuthStore(table)
    await store.issue(h("P"), Purpose.PASSKEY_SIGN_IN, h("challenge"), NOW + timedelta(minutes=10))
    assert await store.consume(h("P"), Purpose.PASSKEY_SIGN_IN, h("another"), NOW) is False
    assert await store.consume(h("P"), Purpose.PASSKEY_REGISTER, h("challenge"), NOW) is False
    assert await store.consume(h("other P"), Purpose.PASSKEY_SIGN_IN, h("challenge"), NOW) is False
    assert await store.consume(h("P"), Purpose.PASSKEY_SIGN_IN, h("challenge"), NOW) is True


async def test_a_pre_auth_key_is_issued_once(table: DynamoTable) -> None:
    store = DynamoPreAuthStore(table)
    await store.issue(h("P"), Purpose.GOOGLE_SIGN_IN, h("N"), NOW + timedelta(minutes=10))
    with pytest.raises(ConflictError):
        await store.issue(h("P"), Purpose.GOOGLE_SIGN_IN, h("N2"), NOW + timedelta(minutes=10))
    assert await store.consume(h("P"), Purpose.GOOGLE_SIGN_IN, h("N"), NOW) is True


async def test_a_pre_auth_item_holds_hashes_and_a_ttl_number_never_the_secret(table: DynamoTable) -> None:
    until = NOW + timedelta(minutes=10)
    await DynamoPreAuthStore(table).issue(h("P"), Purpose.GOOGLE_SIGN_IN, h("N"), until)
    item = await table.get(keys.preauth_key(h("P"), Purpose.GOOGLE_SIGN_IN), consistent_read=True)
    assert item is not None
    assert item["pk"] == {"S": "PREAUTH#" + h("P")}
    assert item["sk"] == {"S": "google_sign_in"}
    assert item["value_hash"] == {"S": h("N")}
    assert item[EXPIRES_AT] == {"N": str(int(until.timestamp()) + 1)}  # rounded up: the TTL never comes early
    assert item[EXPIRES_AT_US] == {"N": str(int(until.timestamp()) * 1_000_000 + 250_000)}
    assert item["schema_version"] == {"N": "1"}


async def test_a_pre_auth_key_that_is_not_a_hash_is_refused(table: DynamoTable) -> None:
    store = DynamoPreAuthStore(table)
    with pytest.raises(InvalidKeyError):
        await store.issue("not-a-hash", Purpose.CLAIM, h("N"), NOW)
    with pytest.raises(InvalidKeyError):
        await store.issue(h("P"), Purpose.CLAIM, h("N").upper(), NOW)
    with pytest.raises(InvalidKeyError):
        await store.consume(h("P") + "#x", Purpose.CLAIM, h("N"), NOW)


# ---------- the table's TTL reads the attribute every deadline is written to ----------


async def test_the_tables_ttl_is_on_the_attribute_deadlines_are_written_to(table: DynamoTable) -> None:
    assert config.TABLE_TTL_ATTRIBUTE == EXPIRES_AT
    s = session()
    await table.put({**timed_item(s, keys.session_key(s.session_hash)), **STAMP})
    item = await table.get(keys.session_key(s.session_hash), consistent_read=True)
    assert item is not None
    assert int(item[EXPIRES_AT].get("N", "0")) >= int(s.expires_at.timestamp())


# ---------- SESSION ----------


async def test_a_session_reads_back_exactly_as_written(table: DynamoTable) -> None:
    s = session()
    await table.put({**timed_item(s, keys.session_key(s.session_hash)), **STAMP})
    assert await DynamoSessionStore(table).get(s.session_hash) == s
    assert await DynamoSessionStore(table).get(h("no such session")) is None


async def test_a_session_written_with_the_ttl_attribute_alone_reads_its_whole_seconds(table: DynamoTable) -> None:
    s = session()
    item = timed_item(s, keys.session_key(s.session_hash))
    del item[EXPIRES_AT_US]
    item[EXPIRES_AT] = {"N": str(int((NOW + timedelta(days=30)).timestamp()))}
    await table.put({**item, **STAMP})
    got = await DynamoSessionStore(table).get(s.session_hash)
    assert got is not None
    assert got.expires_at == (NOW + timedelta(days=30)).replace(microsecond=0)


async def test_a_touch_moves_a_live_session_on(table: DynamoTable) -> None:
    s = session()
    await table.put({**timed_item(s, keys.session_key(s.session_hash)), **STAMP})
    seen = NOW + timedelta(hours=2)
    await DynamoSessionStore(table).touch(s.session_hash, seen, seen + timedelta(days=7))
    got = await DynamoSessionStore(table).get(s.session_hash)
    assert got == s.model_copy(update={"last_seen_at": seen, "idle_until": seen + timedelta(days=7)})


async def test_a_touch_never_makes_a_session_that_is_gone(table: DynamoTable) -> None:
    store = DynamoSessionStore(table)
    await store.touch(h("signed out"), NOW, NOW + timedelta(days=7))
    assert await table.get(keys.session_key(h("signed out")), consistent_read=True) is None
    assert await store.get(h("signed out")) is None


async def test_a_session_at_another_schema_version_is_refused(table: DynamoTable) -> None:
    s = session()
    await table.put({**timed_item(s, keys.session_key(s.session_hash)), **STAMP, "schema_version": {"N": "2"}})
    with pytest.raises(SchemaVersionError):
        await DynamoSessionStore(table).get(s.session_hash)


# ---------- PASSKEY, CLAIM, IDENTITY ----------


async def test_a_passkey_reads_back_and_an_unknown_one_is_none(table: DynamoTable) -> None:
    p = passkey()
    await table.put({**to_item(p, keys.passkey_key(p.credential_hash)), **STAMP})
    store = DynamoPasskeyStore(table)
    assert await store.get(p.credential_hash) == p
    assert await store.get(h("unknown")) is None
    assert await store.of_member(PID, "nobody") == ()


async def test_a_claim_reads_back_used_or_not_with_its_exact_deadline(table: DynamoTable) -> None:
    made = claim()
    await table.put({**timed_item(made, keys.claim_key(made.token_hash)), **STAMP})
    used = claim(token_hash=h("t2"), email=None, used_by=USERNAME, used_at=NOW + timedelta(minutes=1))
    await table.put({**timed_item(used, keys.claim_key(used.token_hash)), **STAMP})
    store = DynamoClaimStore(table)
    assert await store.get(made.token_hash) == made
    assert await store.get(used.token_hash) == used
    assert await store.get(h("unknown")) is None
    item = await table.get(keys.claim_key(made.token_hash), consistent_read=True)
    assert item is not None
    assert "N" in item[EXPIRES_AT]
    assert item["pk"] == {"S": "CLAIM#" + made.token_hash}  # the email is never a key
    assert all("@" not in item[k].get("S", "") for k in ("pk", "sk"))


async def test_a_link_is_found_by_its_issuer_and_sub_in_either_form_and_by_its_cognito_twin(
    table: DynamoTable,
) -> None:
    google = link()
    for each in (google, google.twin):
        await table.put({**to_item(each, keys.identity_key(each.issuer, each.subject)), **STAMP})
    index = DynamoIdentityIndex(table)
    assert await index.by_subject(Issuer.GOOGLE, google.subject) == google
    assert await index.by_subject("accounts.google.com", google.subject) == google
    assert await index.by_cognito(USERNAME) == google.twin
    assert await index.by_subject(Issuer.GOOGLE, "1") is None
    assert await index.by_subject(Issuer.APPLE, google.subject) is None
    item = await table.get(keys.identity_key(Issuer.GOOGLE, google.subject), consistent_read=True)
    assert item is not None
    assert item["pk"] == {"S": "IDENTITY#https://accounts.google.com#" + google.subject}
    assert item["sk"] == {"S": "LINK"}


async def test_a_link_lookup_refuses_an_unknown_issuer_or_a_malformed_sub(table: DynamoTable) -> None:
    index = DynamoIdentityIndex(table)
    with pytest.raises(InvalidKeyError):
        await index.by_subject("https://evil.example", "1")
    with pytest.raises(InvalidKeyError):
        await index.by_subject(Issuer.GOOGLE, "has#hash")
    with pytest.raises(InvalidKeyError):
        await index.by_subject(Issuer.GOOGLE, "")


# ---------- a member and a household written before MA-185 ----------


async def test_a_member_written_before_sign_in_reads_back_active_with_no_links(table: DynamoTable) -> None:
    pk = keys.portfolio_pk(PID)
    old: Item = {
        "pk": {"S": pk},
        "sk": {"S": keys.member_sk("mani")},
        "member_id": {"S": "mani"},
        "role": {"S": "member"},
        "share_detail": {"BOOL": False},
        **STAMP,
    }
    await table.put(old)
    got = await DynamoMembers(table).get(PID, "mani")
    assert got == Member(member_id="mani", role=Role.MEMBER)
    assert got is not None
    assert got.status is MemberStatus.ACTIVE
    assert (got.session_epoch, got.linked, got.cognito_username, got.webauthn_handle) == (None, False, None, None)


async def test_a_members_sign_in_fields_round_trip(table: DynamoTable) -> None:
    member = Member(
        member_id="mani",
        role=Role.MEMBER,
        status=MemberStatus.PAUSED,
        session_epoch=NOW,
        google_sub="109876543210987654321",
        cognito_username=USERNAME,
        linked_at=NOW,
        webauthn_handle="A" * 43,
    )
    await table.put({**to_item(member, keys.key(keys.portfolio_pk(PID), keys.member_sk("mani"))), **STAMP})
    assert await DynamoMembers(table).get(PID, "mani") == member


async def test_a_household_written_before_reads_back_with_no_seed_marker_and_a_new_one_keeps_it(
    table: DynamoTable,
) -> None:
    pk = keys.portfolio_pk(PID)
    old: Item = {
        "pk": {"S": pk},
        "sk": {"S": keys.household_sk()},
        "default_growth_pct": {"N": "6"},
        "property_cagr_pct": {"N": "4"},
        **STAMP,
    }
    await table.put(old)
    got = await DynamoHousehold(table).get(PID)
    assert got is not None
    assert got.seeded_from is None
    marked = HouseholdSettings.model_validate({**got.model_dump(), "seeded_from": SeededFrom.HOUSEHOLD_V5})
    await table.put({**to_item(marked, keys.key(keys.portfolio_pk("other"), keys.household_sk())), **STAMP})
    again = await DynamoHousehold(table).get("other")
    assert again is not None
    assert again.seeded_from is SeededFrom.HOUSEHOLD_V5
