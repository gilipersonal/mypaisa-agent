"""The random values sign-in makes, and the hashes they are kept as (MA-185; docs/backend/auth-design.md §3.1 to §3.4,
§5.2).

Every secret the api hands out is 32 random bytes as unpadded base64url text (43 characters): the pre-auth id P, the
nonce N, a WebAuthn challenge, the session id S and a claim token T. Each is stored only as `token_hash`, the SHA-256
of that text exactly as it travels in a cookie, a URL fragment or a body, so the stores hold `HASH_PATTERN` values and
never a value that works. A passkey is keyed by `credential_hash`, the SHA-256 of its raw credential id's bytes (§5.2).

A Cognito username is made from the Google sub (`cognito_username`, §3.2 step 7): opaque, and the same sub always
gives the same name. A Cognito user's password (`random_password`) is 128 random characters nobody keeps (§4.1).

Pure: no I/O, no settings, no AWS. A value that cannot be what it says is a `ValueError`; nothing is used in its
place."""

import base64
import hashlib
import re
import secrets
import string
from typing import Final

from mypaisa_agent.domain.identity import MAX_CREDENTIAL_ID
from mypaisa_agent.domain.members import SUBJECT_PATTERN

TOKEN_BYTES: Final = 32  # P, N, a challenge, S, T and a WebAuthn handle: 43 characters of unpadded base64url
USERNAME_PREFIX: Final = "g_"  # a Google-first person's Cognito username (§3.2 step 7); Apple's `a_` is MA-419's
USERNAME_HEX: Final = 32
USERNAME_DOMAIN: Final = "mp-user-v1|google|"
PASSWORD_LENGTH: Final = 128

# The pool's password policy wants a lower-case letter, a capital, a digit and a symbol (infra/modules/mypaisa/
# cognito.tf, minimum length 99). These symbols are all on Cognito's list of special characters, and none of them is a
# quote, a backslash, a backtick or a space.
COGNITO_SYMBOLS: Final = "^$*.[]{}()?!@#%&/,><:;|_~=+-"
_PASSWORD_CLASSES: Final = (string.ascii_lowercase, string.ascii_uppercase, string.digits, COGNITO_SYMBOLS)
_PASSWORD_ALPHABET: Final = "".join(_PASSWORD_CLASSES)

_B64URL: Final = re.compile(r"[A-Za-z0-9_-]+")
_SUBJECT: Final = re.compile(SUBJECT_PATTERN)


def new_token() -> str:
    """32 fresh random bytes as unpadded base64url (43 characters): P, N, a WebAuthn challenge, S or T."""
    return secrets.token_urlsafe(TOKEN_BYTES)


def new_handle() -> str:
    """A member's WebAuthn user handle (§3.3 step 2): 32 fresh random bytes as unpadded base64url, never their id or
    address."""
    return secrets.token_urlsafe(TOKEN_BYTES)


def token_hash(text: str) -> str:
    """The SHA-256 of `text`'s UTF-8 form, as 64 lower-case hex characters: how a token, a nonce, a challenge or a
    session id is kept and looked up. The text is hashed exactly as it travelled; any text has a hash, and one no
    store holds simply matches nothing."""
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def b64url_bytes(text: str, *, limit: int) -> bytes:
    """The bytes `text` carries as unpadded base64url (WebAuthn's JSON form), read strictly: 1 to `limit` characters
    of the URL-safe alphabet, no padding, and the one canonical spelling of its bytes. A `ValueError` otherwise."""
    if not 0 < len(text) <= limit or not _B64URL.fullmatch(text) or len(text) % 4 == 1:
        msg = f"not 1 to {limit} characters of unpadded base64url"
        raise ValueError(msg)
    # The alphabet and the length are checked above, so the padding added here always completes the last quantum.
    raw = base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))
    if b64url_text(raw) != text:
        msg = "not the canonical base64url of its bytes"
        raise ValueError(msg)
    return raw


def b64url_text(raw: bytes) -> str:
    """`raw` as unpadded base64url, as WebAuthn's JSON carries bytes."""
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def credential_hash(raw_id_b64url: str) -> str:
    """The key of `PASSKEY#<hash>` (§5.2): the SHA-256 of the raw credential id's bytes, as 64 lower-case hex
    characters. `raw_id_b64url` is the credential's `rawId`, unpadded base64url of at most 1023 bytes (WebAuthn's
    limit); anything else is a `ValueError`."""
    return hashlib.sha256(b64url_bytes(raw_id_b64url, limit=MAX_CREDENTIAL_ID)).hexdigest()


def cognito_username(sub: str) -> str:
    """The Cognito username for a Google account (§3.2 step 7): `g_` and the first 32 hex characters of
    `sha256("mp-user-v1|google|" + sub)`. Opaque, and the same sub always makes the same name. A sub that cannot be one
    (`domain/members.py`'s `SUBJECT_PATTERN`) is a `ValueError`."""
    if not _SUBJECT.fullmatch(sub):
        msg = "a Google sub is 1 to 255 printable ASCII characters with no space, '#' or '|'"
        raise ValueError(msg)
    digest = hashlib.sha256((USERNAME_DOMAIN + sub).encode("ascii")).hexdigest()
    return USERNAME_PREFIX + digest[:USERNAME_HEX]


def random_password() -> str:
    """A Cognito user's password (§3.2 step 7, §4.1): 128 random characters, with at least one lower-case letter, one
    capital, one digit and one symbol, as the pool's policy asks. Nobody keeps it, and no client flow can use it."""
    chosen = [secrets.choice(kind) for kind in _PASSWORD_CLASSES]
    chosen += [secrets.choice(_PASSWORD_ALPHABET) for _ in range(PASSWORD_LENGTH - len(chosen))]
    secrets.SystemRandom().shuffle(chosen)
    return "".join(chosen)
