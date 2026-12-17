"""Who signs in, and how (MA-75, MA-185, MA-172, MA-416; docs/backend/auth-design.md §3, §5.2 and §5.6).

The value objects the sign-in ports carry (`repositories/identity.py`): the link from a provider's account to a member
(`IdentityLink`), the purpose a pre-auth nonce or challenge was issued for (`Purpose`), a browser's session
(`Session`), a passkey (`Passkey`), a claim link the owner makes (`Claim`), and what passes between the api and
Cognito's broker (`BrokerChallenge`, `BrokerAnswer`, `CognitoTokens`, `Anchor`).

Every secret is stored only as its SHA-256, 64 lowercase hex characters (`HASH_PATTERN`): the pre-auth id, a nonce or
challenge, the session id and a claim token (§5.2). A passkey is keyed by the SHA-256 of its raw credential id, which
keeps the key short. No email is ever a key, and none is kept once its claim is used [S3]. Cognito's tokens are
`SecretStr`, so no repr or log line shows one.

Pure: no I/O, no settings, no AWS."""

import re
from datetime import timedelta
from enum import StrEnum
from typing import Final

from pydantic import Field, SecretStr, field_validator, model_validator

from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.members import (
    COGNITO_USERNAME_PATTERN,
    ID_PATTERN,
    SUBJECT_PATTERN,
    Instant,
    MemberId,
)

# ---------- the providers and their issuers ----------


class Provider(StrEnum):
    """How the api checked the proof, as the broker's answer names it (`identity/broker.py`'s PROVIDERS): Google's ID
    token, a passkey's assertion, or Apple's ID token once MA-419 brings Apple (§9; the trigger takes it already)."""

    GOOGLE = "google"
    PASSKEY = "passkey"
    APPLE = "apple"


class Issuer(StrEnum):
    """The issuer an `IDENTITY#<issuer>#<sub>` item is keyed by (§5.2). Google's is written in its `https://` form
    whichever form the token carried; `cognito` keys MA-168's bearer path by the Cognito username."""

    GOOGLE = "https://accounts.google.com"
    APPLE = "https://appleid.apple.com"
    COGNITO = "cognito"


# The `iss` a Google ID token may carry (§3.1 step 5): both name the one issuer, keyed as `Issuer.GOOGLE`.
GOOGLE_TOKEN_ISSUERS: Final = frozenset({"https://accounts.google.com", "accounts.google.com"})

# The Cognito user's immutable anchor attribute for each provider that can make one (§4.1): Google's now, Apple's slot.
ANCHOR_ATTRIBUTE: Final = {Provider.GOOGLE: "custom:google_sub", Provider.APPLE: "custom:apple_sub"}
_ISSUER_OF: Final = {Provider.GOOGLE: Issuer.GOOGLE, Provider.APPLE: Issuer.APPLE}

# ---------- the forms a key's parts take ----------

HASH_PATTERN = r"^[0-9a-f]{64}$"  # SHA-256, as 64 lowercase hex characters
B64URL_PATTERN = r"^[A-Za-z0-9_-]+$"  # unpadded base64url, as WebAuthn's JSON carries bytes
CHALLENGE_PATTERN = r"^[A-Za-z0-9_-]{43}$"  # Cognito's C: 32 random bytes, unpadded base64url (identity/broker.py)
BROKER_FIELD_PATTERN = r"^[\x21-\x7b\x7d\x7e]{1,255}$"  # a pool or client id: printable ASCII, no space or '|'
AAGUID_PATTERN = r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"  # as py_webauthn gives it
TRANSPORT_PATTERN = r"^[a-z][a-z-]{0,31}$"  # usb, nfc, ble, hybrid, internal, smart-card, cable
LABEL_PATTERN = r"^[\x20-\x7e]{1,64}$"  # a coarse browser label, "Safari on a Mac"
MAX_CREDENTIAL_ID = 1366  # 1023 bytes (WebAuthn's limit), as unpadded base64url
MAX_PUBLIC_KEY = 2048  # a COSE key, as unpadded base64url; an RS256 key is about 360 characters
MAX_SIGN_COUNT = 2**32 - 1  # WebAuthn's counter is 32 bits
MAC_BYTES = 32  # HMAC-SHA256
MAX_EMAIL = 254
_EMAIL = re.compile(r"[^@\s]{1,64}@[^@\s]{1,253}")

# ---------- the design's fixed times (§3.1 to §3.5; the session's own lengths are Settings', OQ-9) ----------

PREAUTH_FOR: Final = timedelta(minutes=10)  # a nonce or a WebAuthn challenge, from issue to consume
CLAIM_FOR: Final = timedelta(minutes=30)  # a claim link, from made to used (OQ-16)
FRESH_SIGN_IN_FOR: Final = timedelta(minutes=10)  # a session this young may add a passkey (OQ-7)
TOUCH_AFTER: Final = timedelta(hours=1)  # a session's last_seen_at moves on at most once an hour (§3.5 step 4)


def normal_email(address: str) -> str:
    """`address` as a claim keeps it and compares it (§3.2 steps 2 and 6): trimmed and in lower case. A `ValueError`
    if what is left is not one address."""
    normal = address.strip().lower()
    if len(normal) > MAX_EMAIL or not _EMAIL.fullmatch(normal):
        msg = "an email address is one local part, an @ and a domain, with no space"
        raise ValueError(msg)
    return normal


# ---------- the values ----------


class Purpose(StrEnum):
    """What a pre-auth item was issued for (§5.2): its sort key, so a value issued for one use is never consumed for
    another."""

    GOOGLE_SIGN_IN = "google_sign_in"
    CLAIM = "claim"
    PASSKEY_SIGN_IN = "passkey_sign_in"
    PASSKEY_REGISTER = "passkey_register"


class SessionWay(StrEnum):
    """How a session was made (§3.1 step 10, §3.4 step 5): Google (a claim's first sign-in included) or a passkey.
    `stub` is the laptop's stub mode alone (§6.4): only `scripts/local/` makes one, never `backend/src`."""

    GOOGLE = "google"
    PASSKEY = "passkey"
    STUB = "stub"


class Anchor(DomainModel):
    """A Cognito user's immutable anchor (§3.2 step 7, §4.1): the provider's sub, set once when the user is made and
    checked by the broker's Verify trigger on every sign-in. Google's now; Apple's with MA-419. Never a passkey."""

    provider: Provider
    subject: str = Field(pattern=SUBJECT_PATTERN)

    @field_validator("provider")
    @classmethod
    def _makes_users(cls, provider: Provider) -> Provider:
        if provider not in ANCHOR_ATTRIBUTE:
            msg = "only Google or Apple anchors a Cognito user"
            raise ValueError(msg)
        return provider

    @property
    def attribute(self) -> str:
        """The Cognito attribute that holds it: `custom:google_sub` or `custom:apple_sub`."""
        return ANCHOR_ATTRIBUTE[self.provider]


class IdentityLink(DomainModel):
    """`IDENTITY#<issuer>#<sub>` (§5.2): which member of which household an account is. A claim writes two, in one
    transaction (§3.2 step 8): one under the provider's issuer and sub, and its twin under `cognito` and the Cognito
    username, for MA-168's bearer path. Both say the same member, username, provider and time. One account never holds
    two members of one household; each local database holds its own links."""

    issuer: Issuer
    subject: str = Field(pattern=SUBJECT_PATTERN)
    portfolio_id: str = Field(pattern=ID_PATTERN)
    member_id: MemberId
    cognito_username: str = Field(pattern=COGNITO_USERNAME_PATTERN)
    provider: Provider
    linked_at: Instant

    @model_validator(mode="after")
    def _agrees(self) -> IdentityLink:
        if self.provider not in _ISSUER_OF:
            msg = "a link is to a Google or Apple account, never a passkey"
            raise ValueError(msg)
        if self.issuer is Issuer.COGNITO:
            if self.subject != self.cognito_username:
                msg = "a Cognito link's subject is its username"
                raise ValueError(msg)
        elif self.issuer is not _ISSUER_OF[self.provider]:
            msg = "a link's issuer is its provider's"
            raise ValueError(msg)
        return self

    @property
    def twin(self) -> IdentityLink:
        """This link under `cognito` and its username (§3.2 step 8): the item MA-168's bearer path reads."""
        return IdentityLink.model_validate(
            {**self.model_dump(), "issuer": Issuer.COGNITO, "subject": self.cognito_username}
        )

    @property
    def anchor(self) -> Anchor:
        """The Cognito user's anchor this link was made with: its provider's sub. A Cognito link has no sub of its own
        and refuses (`ValueError`)."""
        if self.issuer is Issuer.COGNITO:
            msg = "a Cognito link carries no provider's sub"
            raise ValueError(msg)
        return Anchor(provider=self.provider, subject=self.subject)


class Session(DomainModel):
    """`SESSION#<sha256(S)>` (§5.2): one browser's session, made at sign-in. It has ended once `expires_at` (absolute,
    30 days by default) or `idle_until` (7 days after it was last seen) has passed, or once the member's
    `session_epoch` is after `created_at` (§3.5). `label` is a coarse browser label, for MA-76's notice later."""

    session_hash: str = Field(pattern=HASH_PATTERN)
    portfolio_id: str = Field(pattern=ID_PATTERN)
    member_id: MemberId
    way: SessionWay
    created_at: Instant
    last_seen_at: Instant
    idle_until: Instant
    expires_at: Instant
    label: str | None = Field(default=None, pattern=LABEL_PATTERN)

    @model_validator(mode="after")
    def _in_order(self) -> Session:
        if not self.created_at <= self.last_seen_at < self.idle_until:
            msg = "a session is made, then last seen, then idle"
            raise ValueError(msg)
        if not self.created_at < self.expires_at:
            msg = "a session expires after it is made"
            raise ValueError(msg)
        return self


class Passkey(DomainModel):
    """`PASSKEY#<sha256 hex of the raw credential id>` (§3.3 step 5, §5.2). `credential_id` and `public_key` (COSE) are
    the browser's bytes as unpadded base64url, as WebAuthn's JSON carries them; decode them before handing them to
    py_webauthn. `sign_count` is what the authenticator last reported; synced passkeys report 0."""

    credential_hash: str = Field(pattern=HASH_PATTERN)
    portfolio_id: str = Field(pattern=ID_PATTERN)
    member_id: MemberId
    credential_id: str = Field(pattern=B64URL_PATTERN, max_length=MAX_CREDENTIAL_ID)
    public_key: str = Field(pattern=B64URL_PATTERN, max_length=MAX_PUBLIC_KEY)
    sign_count: int = Field(ge=0, le=MAX_SIGN_COUNT)
    rp_id: str = Field(min_length=1, max_length=253)
    aaguid: str = Field(pattern=AAGUID_PATTERN)
    transports: tuple[str, ...] = ()
    created_at: Instant
    last_used_at: Instant | None = None

    @field_validator("transports")
    @classmethod
    def _transports(cls, transports: tuple[str, ...]) -> tuple[str, ...]:
        if any(not re.fullmatch(TRANSPORT_PATTERN, t) for t in transports) or len(set(transports)) != len(transports):
            msg = "a passkey's transports are short lower-case names, each once"
            raise ValueError(msg)
        return transports


class Claim(DomainModel):
    """`CLAIM#<sha256(T)>` (§3.2, MA-416): a single-use link the owner makes for one member of one household, for 30
    minutes. `email` is the address it was made for, normalised (`normal_email`), kept only until it is used and then
    removed. `created_by` is who made it: the seed, as the system. `used_by` is the Cognito username of the account
    that used it (opaque: never the sub or the address), set with `used_at`."""

    token_hash: str = Field(pattern=HASH_PATTERN)
    portfolio_id: str = Field(pattern=ID_PATTERN)
    member_id: MemberId
    email: str | None = None
    created_by: str = Field(pattern=ID_PATTERN)
    created_at: Instant
    expires_at: Instant
    used_by: str | None = Field(default=None, pattern=COGNITO_USERNAME_PATTERN)
    used_at: Instant | None = None

    @field_validator("email")
    @classmethod
    def _normal(cls, email: str | None) -> str | None:
        if email is not None and normal_email(email) != email:
            msg = "a claim's email is kept normalised: trimmed and in lower case"
            raise ValueError(msg)
        return email

    @model_validator(mode="after")
    def _whole(self) -> Claim:
        if not self.created_at < self.expires_at:
            msg = "a claim expires after it is made"
            raise ValueError(msg)
        if (self.used_by is None) != (self.used_at is None):
            msg = "a used claim says who used it and when"
            raise ValueError(msg)
        if self.used == (self.email is not None):
            msg = "a claim keeps its email until it is used, and not after"
            raise ValueError(msg)
        return self

    @property
    def used(self) -> bool:
        return self.used_by is not None


class BrokerChallenge(DomainModel):
    """What Cognito's Create trigger issued for one sign-in (§3.1 step 8): the pool and web client the call was made
    to, the user, Cognito's own session for the answer (opaque, so never shown), and C, over which the api takes the
    broker's MAC (`identity/broker.py`'s `message`)."""

    pool_id: str = Field(pattern=BROKER_FIELD_PATTERN)
    client_id: str = Field(pattern=BROKER_FIELD_PATTERN)
    username: str = Field(pattern=COGNITO_USERNAME_PATTERN)
    session: SecretStr
    challenge: str = Field(pattern=CHALLENGE_PATTERN)


class BrokerAnswer(DomainModel):
    """The api's answer to that challenge: the provider it checked, the user's anchor sub, and the raw HMAC-SHA256 the
    broker key made over the message. The broker's gateway writes it as `identity/broker.py`'s `answer_text`."""

    provider: Provider
    subject: str = Field(pattern=SUBJECT_PATTERN)
    mac: bytes = Field(min_length=MAC_BYTES, max_length=MAC_BYTES, repr=False)


class CognitoTokens(DomainModel):
    """What Cognito returns once the broker's answer is accepted. The api revokes the refresh token at once and drops
    all three [S1]: no Cognito token ever reaches the browser, a log or a table."""

    id_token: SecretStr
    access_token: SecretStr
    refresh_token: SecretStr
