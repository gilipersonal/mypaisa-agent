"""The Cognito broker's MAC (MA-109; docs/backend/auth-design.md §3.1 step 8, §4.3 and §4.4).

The api vouches for a member to Cognito by answering the pool's custom-auth challenge with

    HMAC-SHA256(K, "mp-auth-v1|<pool id>|<client id>|<username>|<C>|<provider>|<subject>")

where C is the fresh challenge Cognito's Create trigger issued, and the Verify trigger recomputes it. This module is the
one place that message is built and the answer is written and read, so the api's broker and the trigger import the same
functions and can never drift apart.

It is pure: no I/O, no settings, no AWS. The key comes in as bytes, decoded by `key_from_parameter` from the SSM value
the caller read (`openssl rand -base64 48`, put by the owner by hand, §10 D). Both sides decode it that way.

A field holding `|` is refused, so no two different tuples ever make the same message; so is anything but printable
ASCII, which every part (a pool or client id, an opaque `g_<hex>` username, a base64url C, a provider, a provider's sub)
already is.
"""

import base64
import binascii
import hashlib
import hmac
import json
import re
import secrets
from dataclasses import dataclass
from enum import StrEnum
from typing import Final, cast

VERSION: Final = "mp-auth-v1"
CHALLENGE_METADATA: Final = "MP_BROKER_V1"
# The write-only placeholder every SSM secret is made with (infra/modules/secrets/main.tf): a key still at it is
# refused. It is neither base64 nor 32 bytes long either; it is named so that its refusal says what to do.
PLACEHOLDER: Final = "unset: put by hand"
MIN_KEY_BYTES: Final = 32
CHALLENGE_BYTES: Final = 32
MAC_BYTES: Final = 32  # SHA-256
ANSWER_VERSION: Final = 1
# Google and a passkey now; Apple's slot is taken by the trigger already (§9: "Verify already takes provider: apple").
PROVIDERS: Final = frozenset({"google", "passkey", "apple"})
MAX_ANSWER_CHARS: Final = 1024
_ANSWER_KEYS: Final = frozenset({"v", "provider", "subject", "mac"})

_FIELD: Final = re.compile(r"[\x21-\x7b\x7d\x7e]{1,255}")  # printable ASCII but space and "|", 1 to 255 characters
_B64URL_32: Final = re.compile(r"[A-Za-z0-9_-]{43}")  # 32 bytes, base64url, unpadded


class BrokerKeyError(ValueError):
    """The broker key cannot be used: still the placeholder, not base64, or shorter than 32 bytes. Fails closed."""


class BrokerInputError(ValueError):
    """A part of the message, or the answer, cannot be read."""


class Refusal(StrEnum):
    """Why Verify refused an answer: for its log line only, never for the caller."""

    MALFORMED = "malformed"
    NO_ANCHOR = "no_anchor"
    SUBJECT = "subject"
    MAC = "mac"


@dataclass(frozen=True, slots=True)
class Answer:
    """The challenge answer, read: `{"v":1,"provider":...,"subject":...,"mac":...}`, the MAC as unpadded base64url."""

    provider: str
    subject: str
    mac: str


def key_from_parameter(value: str) -> bytes:
    """K from the broker key's SSM value: standard base64, at least 32 bytes once decoded. The placeholder, anything
    that is not base64 (whitespace included) and a short key are refused; nothing is ever used in their place."""
    if value == PLACEHOLDER:
        msg = "the broker key is still the placeholder: the owner puts it by hand (auth-design §10 D)"
        raise BrokerKeyError(msg)
    try:
        key = base64.b64decode(value, validate=True)
    except binascii.Error as error:
        msg = "the broker key is not standard base64"
        raise BrokerKeyError(msg) from error
    if len(key) < MIN_KEY_BYTES:
        msg = f"the broker key is shorter than {MIN_KEY_BYTES} bytes"
        raise BrokerKeyError(msg)
    return key


def new_challenge() -> str:
    """C: 32 fresh random bytes, unpadded base64url (43 characters)."""
    return secrets.token_urlsafe(CHALLENGE_BYTES)


def _field(name: str, value: str) -> str:
    if not _FIELD.fullmatch(value):
        msg = f"the broker's {name} must be 1 to 255 printable ASCII characters with no space or '|'"
        raise BrokerInputError(msg)
    return value


def _provider(value: str) -> str:
    if value not in PROVIDERS:
        msg = "the broker's provider must be one of " + ", ".join(sorted(PROVIDERS))
        raise BrokerInputError(msg)
    return value


def message(  # noqa: PLR0913 - the MAC's own parts, each keyword-only
    *, pool_id: str, client_id: str, username: str, challenge: str, provider: str, subject: str
) -> bytes:
    """The bytes the MAC is taken over: `mp-auth-v1|<pool id>|<client id>|<username>|<C>|<provider>|<subject>`."""
    parts = (
        VERSION,
        _field("pool id", pool_id),
        _field("client id", client_id),
        _field("username", username),
        _field("challenge", challenge),
        _provider(provider),
        _field("subject", subject),
    )
    return "|".join(parts).encode("ascii")


def digest(key: bytes, text: bytes) -> bytes:
    """HMAC-SHA256 of `text` under `key`, raw. A key shorter than 32 bytes is refused."""
    if len(key) < MIN_KEY_BYTES:
        msg = f"the broker key is shorter than {MIN_KEY_BYTES} bytes"
        raise BrokerKeyError(msg)
    return hmac.new(key, text, hashlib.sha256).digest()


def _encode(mac: bytes) -> str:
    return base64.urlsafe_b64encode(mac).rstrip(b"=").decode("ascii")


def answer_text(*, provider: str, subject: str, mac: bytes) -> str:
    """The answer the api sends as `ANSWER` to RespondToAuthChallenge: compact JSON, the MAC as unpadded base64url."""
    if len(mac) != MAC_BYTES:
        msg = f"the broker's MAC must be {MAC_BYTES} bytes"
        raise BrokerInputError(msg)
    body = {
        "v": ANSWER_VERSION,
        "provider": _provider(provider),
        "subject": _field("subject", subject),
        "mac": _encode(mac),
    }
    return json.dumps(body, separators=(",", ":"))


def _unique(pairs: list[tuple[str, object]]) -> dict[str, object]:
    keys = [key for key, _ in pairs]
    if len(set(keys)) != len(keys):
        msg = "the answer names a key twice"
        raise ValueError(msg)
    return dict(pairs)


def _no_constant(name: str) -> object:
    msg = f"the answer holds {name}"
    raise ValueError(msg)


def parse_answer(text: str) -> Answer:
    """The answer, read strictly: one JSON object with exactly `v` (the integer 1), `provider` (a known one), `subject`
    and `mac` (43 base64url characters). Anything else, a key named twice included, is refused."""
    if len(text) > MAX_ANSWER_CHARS:
        msg = f"the answer is longer than {MAX_ANSWER_CHARS} characters"
        raise BrokerInputError(msg)
    try:
        read: object = json.loads(text, object_pairs_hook=_unique, parse_constant=_no_constant)
    except (ValueError, RecursionError) as error:
        msg = "the answer is not one JSON object"
        raise BrokerInputError(msg) from error
    if not isinstance(read, dict):
        msg = "the answer is not one JSON object"
        raise BrokerInputError(msg)
    body = cast("dict[str, object]", read)
    if frozenset(body) != _ANSWER_KEYS:
        msg = "the answer must hold exactly v, provider, subject and mac"
        raise BrokerInputError(msg)
    version, provider, subject, mac = body["v"], body["provider"], body["subject"], body["mac"]
    if not isinstance(version, int) or isinstance(version, bool) or version != ANSWER_VERSION:  # 1.0 and true are not 1
        msg = f"the answer's v must be {ANSWER_VERSION}"
        raise BrokerInputError(msg)
    if not isinstance(provider, str) or not isinstance(subject, str):
        msg = "the answer's provider and subject must be strings"
        raise BrokerInputError(msg)
    if not isinstance(mac, str) or not _B64URL_32.fullmatch(mac):
        msg = "the answer's mac must be 32 bytes as unpadded base64url"
        raise BrokerInputError(msg)
    return Answer(provider=_provider(provider), subject=_field("subject", subject), mac=mac)


def check(  # noqa: PLR0913 - the trigger's own facts, each keyword-only
    key: bytes, *, pool_id: str, client_id: str, username: str, challenge: str, anchor: str | None, answer: str
) -> Refusal | None:
    """Verify's verdict on `answer`: None when it is correct, else why not. Correct means the answer reads, its subject
    is the user's anchor, and its MAC, recomputed over this pool, client, username and C, matches in constant time.
    A short key raises BrokerKeyError: the trigger fails closed."""
    try:
        given = parse_answer(answer)
        text = message(
            pool_id=pool_id,
            client_id=client_id,
            username=username,
            challenge=challenge,
            provider=given.provider,
            subject=given.subject,
        )
    except BrokerInputError:
        return Refusal.MALFORMED
    mac_ok = hmac.compare_digest(_encode(digest(key, text)), given.mac)
    if anchor is None:
        return Refusal.NO_ANCHOR
    if given.subject != anchor:
        return Refusal.SUBJECT
    return None if mac_ok else Refusal.MAC
