"""Google's ID token, checked by the api itself (MA-185; docs/backend/auth-design.md §3.1 step 5, §3.2 step 6).

The caller reads the token's `kid` with `unverified_kid`, fetches Google's public key for it through the
`ProviderKeys` port (`repositories/identity.py`; the gateway caches Google's JWKS and fetches once more on an unknown
`kid`), and hands the PEM to `verify_id_token` with the door's audience and the time. The token holds only if:

- its header names RS256 and a `kid`, and its signature verifies under that RSA key (never `none`, never HS256 or any
  algorithm the header picks);
- `iss` is one of `GOOGLE_TOKEN_ISSUERS` (`domain/identity.py`);
- `aud` is exactly the audience given: one string, the web client id on the web route, so the iOS client's token is
  refused there;
- `exp` has not passed, with 30 seconds of leeway; `iat` is no more than 300 seconds old and no more than 30 seconds
  ahead; an `nbf`, if there is one, is no more than 30 seconds ahead;
- `sub` can be a key (`domain/members.py`'s `SUBJECT_PATTERN`) and a `nonce` is present.

What it returns is `GoogleClaims`: the sub, the email and whether Google verified it, and the nonce. The nonce is
checked against the pre-auth item by the caller (§3.1 step 6); the email only guards a claim (§3.2 step 6).

A token that does not hold is a `TokenRefusedError`. identity imports no `core` (pyproject's identity rule, §5.5), so
the caller answers it as `core.errors.ProofRefusedError` (401 `proof_refused`). A caller's own mistake (a time with no
zone, an empty audience, a key that is not an RSA public key of 2048 bits or more) is a `ValueError`: it fails loudly
and is never told apart from a refusal by a member.

Pure: no I/O, no settings, no AWS, no network."""

import re
from datetime import datetime
from typing import Any, Final

import jwt
from cryptography.hazmat.primitives.asymmetric.rsa import RSAPublicKey
from cryptography.hazmat.primitives.serialization import load_pem_public_key
from pydantic import Field

from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.identity import GOOGLE_TOKEN_ISSUERS, MAX_EMAIL
from mypaisa_agent.domain.members import SUBJECT_PATTERN, aware

ALGORITHM: Final = "RS256"
LEEWAY_SECONDS: Final = 30  # exp may have passed by this much, and iat or nbf be this far ahead
MAX_AGE_SECONDS: Final = 300  # iat no older than this
MIN_KEY_BITS: Final = 2048
MAX_TOKEN_CHARS: Final = 8192  # a Google ID token is about 1.2 KB; anything far longer is refused unread
NONCE_PATTERN = r"^[\x21-\x7e]{1,255}$"  # printable ASCII, no space: ours are 43 base64url characters
KID_PATTERN = r"^[\x21-\x7e]{1,128}$"

_NONCE: Final = re.compile(NONCE_PATTERN)
_KID: Final = re.compile(KID_PATTERN)
_SUBJECT: Final = re.compile(SUBJECT_PATTERN)


class TokenRefusedError(Exception):
    """Google's ID token does not hold: malformed, signed with another key or algorithm, from another issuer, for
    another audience, expired, too old, from the future, or with no nonce. The service answers it as
    `ProofRefusedError`."""


class GoogleClaims(DomainModel):
    """What a checked Google ID token says (§3.1 step 5): `sub`, the account's stable id and the only key; `email` and
    `email_verified`, which only guard a claim (§3.2 step 6); and `nonce`, which the caller consumes (§3.1 step 6).
    `email_verified` is true only when the token says exactly `true`."""

    sub: str = Field(pattern=SUBJECT_PATTERN)
    email: str | None = Field(default=None, max_length=MAX_EMAIL)
    email_verified: bool = False
    nonce: str = Field(pattern=NONCE_PATTERN)


def _header(token: str) -> dict[str, Any]:
    """The token's header, unverified, holding RS256 and a `kid`; anything else is refused."""
    if len(token) > MAX_TOKEN_CHARS:
        msg = f"the token is longer than {MAX_TOKEN_CHARS} characters"
        raise TokenRefusedError(msg)
    try:
        header = jwt.get_unverified_header(token)
    except jwt.PyJWTError as error:
        msg = "the token's header cannot be read"
        raise TokenRefusedError(msg) from error
    if header.get("alg") != ALGORITHM:
        msg = f"the token is not signed with {ALGORITHM}"
        raise TokenRefusedError(msg)
    kid = header.get("kid")
    if not isinstance(kid, str) or not _KID.fullmatch(kid):
        msg = "the token's header names no key id"
        raise TokenRefusedError(msg)
    return header


def unverified_kid(token: str) -> str:
    """The `kid` the token's header names, read before anything is verified, for the caller to fetch Google's key by
    (`ProviderKeys.signing_key`). A token whose header cannot be read, names another algorithm than RS256 (`none` and
    HS256 included) or names no key id is refused here, before any key is fetched."""
    kid: str = _header(token)["kid"]
    return kid


def _rsa_key(pem: bytes) -> RSAPublicKey:
    key = load_pem_public_key(pem)  # a ValueError if it is not PEM
    if not isinstance(key, RSAPublicKey) or key.key_size < MIN_KEY_BITS:
        msg = f"Google's signing key must be an RSA public key of at least {MIN_KEY_BITS} bits"
        raise ValueError(msg)
    return key


def _seconds(claims: dict[str, Any], name: str) -> int:
    value: object = claims.get(name)
    if not isinstance(value, int) or isinstance(value, bool):
        msg = f"the token's {name} is not a whole number of seconds"
        raise TokenRefusedError(msg)
    return value


def _check_times(claims: dict[str, Any], now: float) -> None:
    if now >= _seconds(claims, "exp") + LEEWAY_SECONDS:
        msg = "the token has expired"
        raise TokenRefusedError(msg)
    issued = _seconds(claims, "iat")
    if issued < now - MAX_AGE_SECONDS:
        msg = f"the token was issued more than {MAX_AGE_SECONDS} seconds ago"
        raise TokenRefusedError(msg)
    if issued > now + LEEWAY_SECONDS:
        msg = "the token was issued in the future"
        raise TokenRefusedError(msg)
    if "nbf" in claims and _seconds(claims, "nbf") > now + LEEWAY_SECONDS:
        msg = "the token is not valid yet"
        raise TokenRefusedError(msg)


def _text(claims: dict[str, Any], name: str, pattern: re.Pattern[str], what: str) -> str:
    value: object = claims.get(name)
    if not isinstance(value, str) or not pattern.fullmatch(value):
        msg = f"the token carries no {what}"
        raise TokenRefusedError(msg)
    return value


def _email(claims: dict[str, Any]) -> str | None:
    value: object = claims.get("email")
    if value is None:
        return None
    if not isinstance(value, str) or len(value) > MAX_EMAIL:
        msg = "the token's email is not one address"
        raise TokenRefusedError(msg)
    return value


def verify_id_token(token: str, *, signing_key: bytes, audience: str, now: datetime) -> GoogleClaims:
    """Google's ID token `token`, checked against `signing_key` (the PEM `ProviderKeys` gave for its `kid`), the door's
    `audience` (the web client id on the web) and `now` (aware). Returns its claims, or raises `TokenRefusedError`; see
    the module's docstring for every check."""
    moment = aware(now).timestamp()
    if not audience:
        msg = "the audience is the door's Google client id, never empty"
        raise ValueError(msg)
    key = _rsa_key(signing_key)
    _header(token)
    try:
        claims = jwt.decode(
            token,
            key=key,
            algorithms=[ALGORITHM],
            options={
                "verify_signature": True,
                "enforce_minimum_key_length": True,
                # PyJWT checks the signature alone. Every claim is checked below, the times against the `now` given and
                # the design's own limits, never the clock PyJWT reads.
                "verify_exp": False,
                "verify_iat": False,
                "verify_nbf": False,
                "verify_aud": False,
                "verify_iss": False,
                "verify_sub": False,
                "verify_jti": False,
            },
        )
    except jwt.PyJWTError as error:
        msg = "the token's signature does not verify under Google's key"
        raise TokenRefusedError(msg) from error
    iss: object = claims.get("iss")
    if not isinstance(iss, str) or iss not in GOOGLE_TOKEN_ISSUERS:
        msg = "the token is not Google's"
        raise TokenRefusedError(msg)
    aud: object = claims.get("aud")
    if not isinstance(aud, str) or aud != audience:
        msg = "the token is for another audience"
        raise TokenRefusedError(msg)
    _check_times(claims, moment)
    return GoogleClaims(
        sub=_text(claims, "sub", _SUBJECT, "subject that can be a key"),
        email=_email(claims),
        email_verified=claims.get("email_verified") is True,
        nonce=_text(claims, "nonce", _NONCE, "nonce"),
    )
