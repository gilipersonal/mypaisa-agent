"""The ports sign-in reads and writes through (MA-75, MA-185, MA-172, MA-416; docs/backend/auth-design.md §5.6). The
DynamoDB adapters are `registry/identity.py`'s; Cognito's, SSM's and Google's keys are `gateways/`'; the in-memory
fakes are in `tests/fakes.py`. The services call these ports, never a gateway.

Every value a secret is kept as is its SHA-256 (`domain/identity.py`'s `HASH_PATTERN`): the stores are given and keyed
by hashes, never by a token, a nonce, a challenge or a session id.

The stores are read ports, with two exceptions that are not changes to the household and leave no audit row: a
pre-auth value is issued and consumed once (`PreAuthStore`), and a session's last-seen time is touched
(`SessionStore.touch`). Every other write (a link, a session made or ended, a passkey, a claim) goes through the one
write service, `services/records.py`, and its unit of work (`IdentityUnitOfWork`), with the household's audit row in
the same transaction (§5.7).

Errors: a gateway that cannot reach Cognito, SSM or Google raises `SignInUnavailableError`; one that is refused
raises the refusal named on its method. Nothing here returns a fallback in their place."""

from datetime import datetime
from typing import Protocol

from pydantic import SecretStr

from mypaisa_agent.domain.audit import AuditEvent
from mypaisa_agent.domain.identity import (
    Anchor,
    BrokerAnswer,
    BrokerChallenge,
    Claim,
    CognitoTokens,
    IdentityLink,
    Passkey,
    Purpose,
    Session,
)
from mypaisa_agent.repositories.records import Change, UnitOfWork

# ---------- the table's sign-in items (registry/identity.py) ----------


class IdentityIndex(Protocol):
    async def by_subject(self, issuer: str, subject: str) -> IdentityLink | None:
        """`IDENTITY#<issuer>#<sub>`: the member this provider's account is linked to here, if any (§3.1 step 7).
        `issuer` is `domain/identity.py`'s `Issuer.GOOGLE` (later `Issuer.APPLE`), whichever form the token's `iss`
        took."""
        ...

    async def by_cognito(self, username: str) -> IdentityLink | None:
        """`IDENTITY#cognito#<username>`: the member a Cognito user is, for MA-168's bearer path."""
        ...


class PreAuthStore(Protocol):
    async def issue(self, pre_id_hash: str, purpose: Purpose, value_hash: str, until: datetime) -> None:
        """Keep `PREAUTH#<pre_id_hash>` / `purpose`, holding the nonce's or challenge's hash, until `until` (§3.1 step
        2, §3.3 step 2, §3.4 step 1). A new item only: one already under that key is a `ConflictError`."""
        ...

    async def consume(self, pre_id_hash: str, purpose: Purpose, value_hash: str, now: datetime) -> bool:
        """Delete that item only if it holds `value_hash` and `now` is before its `until`: one conditional delete, so
        a value is used once, and only by the browser that asked for it (§3.1 step 6). `True` if it was deleted;
        `False` if it was missing, held another value, or had expired. Never raises for those."""
        ...


class SessionStore(Protocol):
    async def get(self, session_hash: str) -> Session | None:
        """`SESSION#<session_hash>`, read consistently (§3.5 step 2); `None` if there is none. Whether it has ended is
        the caller's to judge."""
        ...

    async def touch(self, session_hash: str, seen: datetime, idle_until: datetime) -> None:
        """Move a live session's `last_seen_at` to `seen` and its `idle_until` on (§3.5 step 4). Only an item that
        still exists is touched: a session deleted meanwhile (signed out) stays deleted, and the touch does nothing."""
        ...


class PasskeyStore(Protocol):
    async def get(self, credential_hash: str) -> Passkey | None:
        """`PASSKEY#<credential_hash>`, the passkey the browser offered (§3.4 step 3); `None` if this database does
        not know it."""
        ...

    async def of_member(self, portfolio_id: str, member_id: str) -> tuple[Passkey, ...]:
        """Every passkey of one member of one household, for `excludeCredentials` (§3.3 step 2)."""
        ...


class ClaimStore(Protocol):
    async def get(self, token_hash: str) -> Claim | None:
        """`CLAIM#<token_hash>` (§3.2 step 4), used or not, expired or not; `None` if there is none."""
        ...


# ---------- the services outside the table (gateways/) ----------


class CognitoBroker(Protocol):
    """Cognito's public calls, made with the pool's web client id and no IAM (§3.1 steps 8 and 9, §6.2). A refusal
    from Cognito (a wrong answer, a disabled user) is a `ProofRefusedError`; Cognito out of reach or throttling is a
    `SignInUnavailableError`."""

    async def start(self, username: str) -> BrokerChallenge:
        """InitiateAuth with CUSTOM_AUTH for `username`: Cognito's session and the C its Create trigger issued."""
        ...

    async def answer(self, challenge: BrokerChallenge, answer: BrokerAnswer) -> CognitoTokens:
        """RespondToAuthChallenge with `answer` written as `identity/broker.py`'s `answer_text`."""
        ...

    async def revoke(self, refresh_token: SecretStr) -> None:
        """RevokeToken on the refresh token, so Cognito's tokens end at sign-in [S1]."""
        ...


class IdentityAdmin(Protocol):
    """Cognito's admin calls, which need IAM: a claim's redemption alone uses them (§3.2 step 7, §6.2)."""

    async def ensure_user(self, username: str, anchor: Anchor) -> None:
        """Make the user with `anchor` as its immutable attribute and confirm it with a password nobody keeps; or, if
        the user exists already (linked before, in another database or before a reset), check that its anchor is this
        one. A user whose anchor differs is a `ProofRefusedError`."""
        ...


class ProviderKeys(Protocol):
    async def signing_key(self, issuer: str, kid: str) -> bytes:
        """The public key `issuer` signs with under `kid`, as PEM, RS256 only: from its JWKS, cached for its
        `Cache-Control` age and fetched once more on an unknown `kid` (§3.1 step 5). A `kid` still unknown after that
        is a `ProofRefusedError`; JWKS out of reach is a `SignInUnavailableError`."""
        ...


class BrokerKey(Protocol):
    def mac(self, message: bytes) -> bytes:
        """HMAC-SHA256 of `message` under this pool's broker key, raw (32 bytes). The key is read from SSM once, at
        start, and never returned, logged or shown (§2, §6.2)."""
        ...


# ---------- the unit of work's sign-in writes (services/records.py calls them; registry/uow.py makes them) ----------


class IdentityUnitOfWork(UnitOfWork, Protocol):
    """The unit of work with sign-in's writes (§5.6). Each method is one TransactWriteItems: its items, the household's
    audit row and the idempotency key, written whole or not at all. The items outside the household's partition
    (`IDENTITY#`, `CLAIM#`, `SESSION#`, `PASSKEY#`) are in the same transaction as the row. As for every write, a
    replayed key is a `DuplicateIdempotencyKeyError` and a moved audit chain an `AuditChainMismatchError`; each
    refusal named below is raised in their place when its own condition is the one that failed."""

    async def make_claim(self, portfolio_id: str, *, claim: Claim, audit: AuditEvent, change: Change) -> None:
        """A new `CLAIM#` item, unused (§3.2 step 2, the seed's, as the system). One under its hash already is a
        `ConflictError`."""
        ...

    async def link_identity(
        self, portfolio_id: str, *, claim: Claim, link: IdentityLink, audit: AuditEvent, change: Change
    ) -> None:
        """Redeem a claim and link its member (§3.2 step 8). `claim` is as it is to be stored: used, with no email;
        `link` is the provider's, under its issuer and sub. Written together:

        - the claim, only if the stored one is unused and its `expires_at` is after `change.at`, else
          `ClaimUsedError`;
        - `link` under `IDENTITY#<issuer>#<sub>`, and its twin under `IDENTITY#cognito#<username>`, each only if no
          item is there, else `AlreadyLinkedError`;
        - the member's `google_sub` (or `apple_sub`), `cognito_username` and `linked_at`, from `link`, only if the
          member exists and has no sub for that provider, else `MemberAlreadyLinkedError`."""
        ...

    async def record_sign_in(
        self, portfolio_id: str, *, session: Session, passkey: Passkey | None, audit: AuditEvent, change: Change
    ) -> None:
        """A new `SESSION#` item (§3.1 step 10). For a passkey sign-in (§3.4 step 5), `passkey` as it is to be stored,
        with its new `sign_count` and `last_used_at`, only if it still exists, else `OptimisticLockError`."""
        ...

    async def record_sign_out(self, portfolio_id: str, *, session_hash: str, audit: AuditEvent, change: Change) -> None:
        """Delete `SESSION#<session_hash>` (§3.6)."""
        ...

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
        """Set the member's `session_epoch` to `epoch`, so every session made before it has ended, and delete this
        browser's session when there is one (§3.7). A member that does not exist is an `OptimisticLockError`."""
        ...

    async def add_passkey(
        self,
        portfolio_id: str,
        *,
        passkey: Passkey,
        webauthn_handle: str | None,
        audit: AuditEvent,
        change: Change,
    ) -> None:
        """A new `PASSKEY#` item, else `PasskeyKnownError` (§3.3 step 5). With `webauthn_handle` (the member's first
        passkey), the member's handle too, only if they have none yet, else `OptimisticLockError`."""
        ...
