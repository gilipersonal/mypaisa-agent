"""Sign-in's read ports over the single table (MA-75, MA-185, MA-172, MA-416; docs/backend/auth-design.md §5.2, §5.6):
one class per port in `repositories/identity.py`. Their writes that change the household go through the unit of work
(`registry/uow.py`'s `ChangeWriter`); these make only the two the port allows without an audit row: a pre-auth value
issued and consumed once, and a session's last-seen time touched.

Every item is under its own key outside any household's partition (`registry/keys.py`), found by a hash the caller
gives (64 lowercase hex, made by `identity/secrets.py`): nothing here hashes anything. Every read is strong. Every item
carries `schema_version`, and one read back at another is refused (`SchemaVersionError`). A deadline is read back from
its exact `expires_at_us` (`registry/uow.py`).

The table door has no single DeleteItem or UpdateItem with a condition (`registry/client.py`), so a consume and a touch
are each a one-item TransactWriteItems: the same condition, the same once-only effect."""

from collections.abc import Mapping
from datetime import datetime
from typing import TYPE_CHECKING, cast

from botocore.exceptions import ClientError
from pydantic import BaseModel

from mypaisa_agent.core.errors import UnavailableError
from mypaisa_agent.domain.identity import Claim, IdentityLink, Issuer, Passkey, Purpose, Session
from mypaisa_agent.registry import keys
from mypaisa_agent.registry.client import DynamoTable, Item, error_code
from mypaisa_agent.registry.errors import SchemaVersionError
from mypaisa_agent.registry.records import load
from mypaisa_agent.registry.serde import from_attributes, number, to_attribute
from mypaisa_agent.registry.uow import (
    SCHEMA,
    SCHEMA_VERSION,
    VERSION,
    deadline_attributes,
    epoch_micros,
    timed_values,
)

if TYPE_CHECKING:
    from mypy_boto3_dynamodb.type_defs import AttributeValueTypeDef, TransactWriteItemTypeDef

VALUE_HASH = "value_hash"  # what a PREAUTH item holds: the nonce's or the challenge's hash
_BUSY = frozenset({"ThrottlingError", "ProvisionedThroughputExceeded", "RequestLimitExceeded"})


def load_timed[M: BaseModel](item: Mapping[str, AttributeValueTypeDef], model_type: type[M]) -> M:
    """The model an item with a deadline holds (a Session, a Claim), if it was written at this code's schema version;
    its `expires_at` is the instant it was written."""
    if item.get(SCHEMA) != number(SCHEMA_VERSION):
        msg = f"an item at another schema_version than {SCHEMA_VERSION}; migrate it before reading it"
        raise SchemaVersionError(msg)
    return model_type.model_validate(timed_values(from_attributes(item)))


async def _one_write(table: DynamoTable, op: TransactWriteItemTypeDef) -> bool:
    """One conditioned write, as a one-item transaction: `True` if it was made, `False` if its condition failed or
    another write held the item at that moment. Busy is an `UnavailableError`; anything else is raised as it came."""
    try:
        await table.transact_write([op])
    except ClientError as e:
        if error_code(e) != "TransactionCanceledException":
            raise
        reasons = cast("list[Mapping[str, str]]", e.response.get("CancellationReasons", []))
        codes = {str(r.get("Code", "None")) for r in reasons}
        if codes & _BUSY:
            msg = "The records are busy just now; try again shortly."
            raise UnavailableError(msg) from e
        if codes & {"ConditionalCheckFailed", "TransactionConflict"}:
            return False
        raise
    return True


def _key(k: keys.Key) -> dict[str, AttributeValueTypeDef]:
    return {"pk": {"S": k["pk"]}, "sk": {"S": k["sk"]}}


class DynamoIdentityIndex:
    """`IDENTITY#<issuer>#<sub>` / `LINK`: the member an account is linked to here (§3.1 step 7)."""

    __slots__ = ("_table",)

    def __init__(self, table: DynamoTable) -> None:
        self._table = table

    async def by_subject(self, issuer: str, subject: str) -> IdentityLink | None:
        item = await self._table.get(keys.identity_key(issuer, subject), consistent_read=True)
        return None if item is None else load(item, IdentityLink)

    async def by_cognito(self, username: str) -> IdentityLink | None:
        return await self.by_subject(Issuer.COGNITO, username)


class DynamoPreAuthStore:
    """`PREAUTH#<sha256(P)>` / the purpose: a nonce's or challenge's hash, issued once and consumed once (§3.1 steps 2
    and 6, §3.3, §3.4)."""

    __slots__ = ("_table",)

    def __init__(self, table: DynamoTable) -> None:
        self._table = table

    async def issue(self, pre_id_hash: str, purpose: Purpose, value_hash: str, until: datetime) -> None:
        """A new item only; one already under that key is a `ConflictError` (the table's own refusal)."""
        item: Item = {
            **_key(keys.preauth_key(pre_id_hash, purpose)),
            VALUE_HASH: {"S": keys.check_hash(value_hash, "nonce or challenge hash")},
            **deadline_attributes(until),
            SCHEMA: number(SCHEMA_VERSION),
            VERSION: number(1),
        }
        await self._table.put(item, condition="attribute_not_exists(#pk)", names={"#pk": "pk"})

    async def consume(self, pre_id_hash: str, purpose: Purpose, value_hash: str, now: datetime) -> bool:
        """One conditional delete: only the value it holds, only while `now` is before its deadline. `False` when it
        was missing, held another value, had expired, or another consume held it at that moment."""
        return await _one_write(
            self._table,
            {
                "Delete": {
                    "TableName": self._table.table_name,
                    "Key": _key(keys.preauth_key(pre_id_hash, purpose)),
                    "ConditionExpression": "#value = :value AND #exp > :now",
                    "ExpressionAttributeNames": {"#value": VALUE_HASH, "#exp": "expires_at_us"},
                    "ExpressionAttributeValues": {
                        ":value": {"S": keys.check_hash(value_hash, "nonce or challenge hash")},
                        ":now": number(epoch_micros(now)),
                    },
                }
            },
        )


class DynamoSessionStore:
    """`SESSION#<sha256(S)>` / `SESSION`: a browser's session (§3.5)."""

    __slots__ = ("_table",)

    def __init__(self, table: DynamoTable) -> None:
        self._table = table

    async def get(self, session_hash: str) -> Session | None:
        item = await self._table.get(keys.session_key(session_hash), consistent_read=True)
        return None if item is None else load_timed(item, Session)

    async def touch(self, session_hash: str, seen: datetime, idle_until: datetime) -> None:
        """Move `last_seen_at` and `idle_until` on, only on an item that still exists: a session signed out meanwhile
        is never made again, and the touch does nothing. A touch another write held at that moment is skipped too: the
        next call touches it."""
        await _one_write(
            self._table,
            {
                "Update": {
                    "TableName": self._table.table_name,
                    "Key": _key(keys.session_key(session_hash)),
                    "UpdateExpression": "SET #seen = :seen, #idle = :idle",
                    "ConditionExpression": "attribute_exists(#pk)",
                    "ExpressionAttributeNames": {"#pk": "pk", "#seen": "last_seen_at", "#idle": "idle_until"},
                    "ExpressionAttributeValues": {":seen": to_attribute(seen), ":idle": to_attribute(idle_until)},
                }
            },
        )


class DynamoPasskeyStore:
    """`PASSKEY#<sha256 of the raw credential id>` / `PASSKEY` (§3.3, §3.4); a member's are listed in the household's
    partition under `PASSKEYOF#<member>#` (`registry/keys.py`)."""

    __slots__ = ("_table",)

    def __init__(self, table: DynamoTable) -> None:
        self._table = table

    async def get(self, credential_hash: str) -> Passkey | None:
        item = await self._table.get(keys.passkey_key(credential_hash), consistent_read=True)
        return None if item is None else load(item, Passkey)

    async def of_member(self, portfolio_id: str, member_id: str) -> tuple[Passkey, ...]:
        """One Query on the household's partition for the member's list, then each passkey read strongly, in the
        order of their hashes. A listed passkey that is gone, or is not this member's, is left out."""
        pk = keys.portfolio_pk(portfolio_id)
        prefix = keys.passkey_of_prefix(member_id)
        listed: list[str] = []
        start: Item | None = None
        while True:
            page = await self._table.query(pk, sk_prefix=prefix, exclusive_start_key=start, consistent_read=True)
            listed.extend(keys.parse_passkey_of_sk(i["sk"].get("S", "")) for i in page.items)
            if page.last_evaluated_key is None:
                break
            start = page.last_evaluated_key
        found: list[Passkey] = []
        for credential_hash in listed:
            passkey = await self.get(credential_hash)
            if passkey is not None and (passkey.portfolio_id, passkey.member_id) == (portfolio_id, member_id):
                found.append(passkey)
        return tuple(found)


class DynamoClaimStore:
    """`CLAIM#<sha256(T)>` / `CLAIM`: a claim link, used or not, expired or not (§3.2 step 4)."""

    __slots__ = ("_table",)

    def __init__(self, table: DynamoTable) -> None:
        self._table = table

    async def get(self, token_hash: str) -> Claim | None:
        item = await self._table.get(keys.claim_key(token_hash), consistent_read=True)
        return None if item is None else load_timed(item, Claim)
