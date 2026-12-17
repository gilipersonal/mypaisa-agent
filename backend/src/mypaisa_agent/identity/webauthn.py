"""The passkey ceremonies, checked: thin wrappers over py_webauthn 3.0.x (MA-185; docs/backend/auth-design.md §3.3,
§3.4).

The options the browser is given are fixed here: ES256 and RS256 only, a discoverable credential (`residentKey`
required), user verification required, no attestation, two minutes. A registration or an assertion holds only for the
exact origin, the relying party and the challenge given, with the user verified (`require_user_verification=True`);
an assertion also only for the member's own user handle, under the stored public key, and with a sign count that
rises whenever either count is above 0 (py_webauthn's rule: synced passkeys report 0).

The caller's order, for both ceremonies: `read_credential` first, which reads the credential's id, its hash (the
`PASSKEY#` key) and the challenge in its client data without verifying anything; the caller consumes that challenge's
`token_hash` from its pre-auth item (a conditional delete, §3.3 step 4, §3.4 step 3), which proves the challenge was
issued to this browser; then `verify_registration` or `verify_authentication` with that challenge.

A credential that does not hold is a `PasskeyRefusedError`; py_webauthn's own exceptions never leave this module.
identity imports no `core` (pyproject's identity rule, §5.5), so the caller answers a sign-in's refusal as
`core.errors.ProofRefusedError` (401) and a registration's as `core.errors.RegistrationRefusedError` (400). The
caller's own mistake (a challenge, handle or stored key it should never hold) is a `ValueError`.

Pure: no I/O, no settings, no AWS, no network."""

import json
import re
from collections.abc import Mapping, Sequence
from typing import Final, cast

from pydantic import Field
from webauthn import (
    generate_authentication_options,
    generate_registration_options,
    options_to_json,
    verify_authentication_response,
    verify_registration_response,
)
from webauthn.helpers.cose import COSEAlgorithmIdentifier
from webauthn.helpers.exceptions import WebAuthnException
from webauthn.helpers.structs import (
    AttestationConveyancePreference,
    AuthenticatorSelectionCriteria,
    PublicKeyCredentialCreationOptions,
    PublicKeyCredentialDescriptor,
    PublicKeyCredentialRequestOptions,
    ResidentKeyRequirement,
    UserVerificationRequirement,
)

from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.identity import (
    AAGUID_PATTERN,
    B64URL_PATTERN,
    CHALLENGE_PATTERN,
    HASH_PATTERN,
    MAX_CREDENTIAL_ID,
    MAX_PUBLIC_KEY,
    MAX_SIGN_COUNT,
    TRANSPORT_PATTERN,
    Passkey,
)
from mypaisa_agent.domain.members import WEBAUTHN_HANDLE_PATTERN
from mypaisa_agent.identity.secrets import b64url_bytes, b64url_text, credential_hash

RP_NAME: Final = "MyPaisa"
TIMEOUT_MS: Final = 120_000
ALGORITHMS: Final = (COSEAlgorithmIdentifier.ECDSA_SHA_256, COSEAlgorithmIdentifier.RSASSA_PKCS1_v1_5_SHA_256)
MAX_CREDENTIAL_CHARS: Final = 65_536  # the whole credential as JSON; an attestation with its certificates fits
MAX_USER_HANDLE: Final = 86  # 64 bytes, WebAuthn's limit, as unpadded base64url
MAX_TRANSPORTS: Final = 8

_CHALLENGE: Final = re.compile(CHALLENGE_PATTERN)
_HANDLE: Final = re.compile(WEBAUTHN_HANDLE_PATTERN)
_TRANSPORT: Final = re.compile(TRANSPORT_PATTERN)
# What py_webauthn raises from a credential it cannot read or verify: its own exceptions, and the plain ones its
# parsers let through (base64 and CBOR errors are ValueErrors; a COSE key missing a field is a KeyError).
_REFUSED_BY_PY_WEBAUTHN: Final = (WebAuthnException, ValueError, TypeError, KeyError, IndexError)


class PasskeyRefusedError(Exception):
    """A passkey's registration or assertion does not hold: malformed, for another origin, relying party or challenge,
    without user verification, from another member's handle, under another key, or with a sign count that fell. The
    service answers a sign-in's as `ProofRefusedError` and a registration's as `RegistrationRefusedError`."""


class OfferedCredential(DomainModel):
    """What a credential the browser posted says, before anything is verified: its id (`rawId`, unpadded base64url),
    that id's `credential_hash` (the `PASSKEY#` key, §5.2), the challenge in its client data, for the caller to
    consume, and the user handle an assertion carries (a registration carries none)."""

    credential_id: str = Field(pattern=B64URL_PATTERN, max_length=MAX_CREDENTIAL_ID)
    credential_hash: str = Field(pattern=HASH_PATTERN)
    challenge: str = Field(pattern=CHALLENGE_PATTERN)
    user_handle: str | None = Field(default=None, pattern=B64URL_PATTERN, max_length=MAX_USER_HANDLE)


class RegisteredCredential(DomainModel):
    """A new passkey, verified (§3.3 step 4): what `Passkey` keeps of it, besides whose it is, its relying party and
    when it was made. `public_key` is the COSE key and `credential_id` the raw id, each as unpadded base64url."""

    credential_id: str = Field(pattern=B64URL_PATTERN, max_length=MAX_CREDENTIAL_ID)
    credential_hash: str = Field(pattern=HASH_PATTERN)
    public_key: str = Field(pattern=B64URL_PATTERN, max_length=MAX_PUBLIC_KEY)
    sign_count: int = Field(ge=0, le=MAX_SIGN_COUNT)
    aaguid: str = Field(pattern=AAGUID_PATTERN)
    transports: tuple[str, ...] = ()


# ---------- the options (§3.3 step 2, §3.4 step 1) ----------


def _challenge(text: str) -> bytes:
    if not _CHALLENGE.fullmatch(text):
        msg = "a challenge is 32 random bytes as 43 characters of unpadded base64url (secrets.new_token)"
        raise ValueError(msg)
    return b64url_bytes(text, limit=len(text))


def _json(options: PublicKeyCredentialCreationOptions | PublicKeyCredentialRequestOptions) -> dict[str, object]:
    return cast("dict[str, object]", json.loads(options_to_json(options)))


def registration_options(  # noqa: PLR0913 - the ceremony's own parts, each keyword-only
    *, rp_id: str, user_handle: str, user_name: str, display_name: str, challenge: str, exclude: Sequence[str] = ()
) -> dict[str, object]:
    """`PublicKeyCredentialCreationOptionsJSON` for adding a passkey (§3.3 step 2): `rp` is `{id: rp_id, name:
    "MyPaisa"}`; `user` is the member's `webauthn_handle` (never their id or address), name and display name; ES256 and
    RS256; `residentKey` and `userVerification` required; attestation `none`; `exclude` (the member's own credential
    ids, unpadded base64url) as `excludeCredentials`; and a timeout of 120000 ms."""
    if not _HANDLE.fullmatch(user_handle):
        msg = "a WebAuthn user handle is 43 characters of unpadded base64url (secrets.new_handle)"
        raise ValueError(msg)
    options = generate_registration_options(
        rp_id=rp_id,
        rp_name=RP_NAME,
        user_name=user_name,
        user_id=b64url_bytes(user_handle, limit=len(user_handle)),
        user_display_name=display_name,
        challenge=_challenge(challenge),
        timeout=TIMEOUT_MS,
        attestation=AttestationConveyancePreference.NONE,
        authenticator_selection=AuthenticatorSelectionCriteria(
            resident_key=ResidentKeyRequirement.REQUIRED,
            user_verification=UserVerificationRequirement.REQUIRED,
        ),
        exclude_credentials=[
            PublicKeyCredentialDescriptor(id=b64url_bytes(known, limit=MAX_CREDENTIAL_ID)) for known in exclude
        ],
        supported_pub_key_algs=list(ALGORITHMS),
    )
    return _json(options)


def authentication_options(*, rp_id: str, challenge: str) -> dict[str, object]:
    """`PublicKeyCredentialRequestOptionsJSON` for a passkey sign-in (§3.4 step 1): `{challenge, rpId,
    userVerification: "required", allowCredentials: [], timeout: 120000}`. The empty list asks for a discoverable
    credential: the member taps, and types nothing."""
    options = generate_authentication_options(
        rp_id=rp_id,
        challenge=_challenge(challenge),
        timeout=TIMEOUT_MS,
        allow_credentials=[],
        user_verification=UserVerificationRequirement.REQUIRED,
    )
    return _json(options)


# ---------- reading what the browser posted ----------


def _object(value: object, what: str) -> dict[str, object]:
    if not isinstance(value, dict):
        msg = f"{what} is not a JSON object"
        raise PasskeyRefusedError(msg)
    return cast("dict[str, object]", value)


def _string(body: dict[str, object], key: str, what: str) -> str:
    value = body.get(key)
    if not isinstance(value, str):
        msg = f"{what} has no {key}"
        raise PasskeyRefusedError(msg)
    return value


def _bytes(text: str, *, limit: int, what: str) -> bytes:
    try:
        return b64url_bytes(text, limit=limit)
    except ValueError as error:
        msg = f"{what} is not unpadded base64url"
        raise PasskeyRefusedError(msg) from error


def _plain(credential: Mapping[str, object]) -> dict[str, object]:
    """The credential as plain JSON (dicts, lists, strings, numbers), bounded in size, as py_webauthn reads it."""
    try:
        text = json.dumps(dict(credential), allow_nan=False)
    except (TypeError, ValueError, RecursionError) as error:
        msg = "the credential is not JSON"
        raise PasskeyRefusedError(msg) from error
    if len(text) > MAX_CREDENTIAL_CHARS:
        msg = f"the credential is longer than {MAX_CREDENTIAL_CHARS} characters"
        raise PasskeyRefusedError(msg)
    return _object(json.loads(text), "the credential")


def _read(body: dict[str, object]) -> OfferedCredential:
    raw_id = _string(body, "rawId", "the credential")
    if _string(body, "id", "the credential") != raw_id:
        msg = "the credential's id and rawId differ"
        raise PasskeyRefusedError(msg)
    if body.get("type") != "public-key":
        msg = "the credential is not a public key credential"
        raise PasskeyRefusedError(msg)
    _bytes(raw_id, limit=MAX_CREDENTIAL_ID, what="the credential's rawId")
    response = _object(body.get("response"), "the credential's response")
    client_data_text = _string(response, "clientDataJSON", "the credential's response")
    try:
        client_data: object = json.loads(_bytes(client_data_text, limit=MAX_CREDENTIAL_CHARS, what="clientDataJSON"))
    except (ValueError, RecursionError) as error:  # a UnicodeDecodeError, a JSONDecodeError, or nesting too deep
        msg = "the credential's clientDataJSON is not JSON"
        raise PasskeyRefusedError(msg) from error
    challenge = _string(_object(client_data, "the credential's clientDataJSON"), "challenge", "the client data")
    if not _CHALLENGE.fullmatch(challenge):
        msg = "the client data's challenge is not one this api issues"
        raise PasskeyRefusedError(msg)
    handle = response.get("userHandle")
    if handle is not None:
        if not isinstance(handle, str):
            msg = "the credential's userHandle is not text"
            raise PasskeyRefusedError(msg)
        _bytes(handle, limit=MAX_USER_HANDLE, what="the credential's userHandle")
    return OfferedCredential(
        credential_id=raw_id, credential_hash=credential_hash(raw_id), challenge=challenge, user_handle=handle
    )


def read_credential(credential: Mapping[str, object]) -> OfferedCredential:
    """What `credential` (a `RegistrationResponseJSON` or an `AuthenticationResponseJSON`, as posted) says, verified
    by nothing: its id and that id's hash, to look the passkey up by; the challenge its client data carries, to
    consume; and an assertion's user handle. A credential that cannot be read is refused."""
    return _read(_plain(credential))


# ---------- verifying (§3.3 step 4, §3.4 step 4) ----------


def _transports(body: dict[str, object]) -> tuple[str, ...]:
    response = _object(body.get("response"), "the credential's response")
    given = response.get("transports", [])
    if not isinstance(given, list):
        msg = "the credential's transports are not a list"
        raise PasskeyRefusedError(msg)
    names: list[str] = []
    for name in cast("list[object]", given):
        if not isinstance(name, str) or not _TRANSPORT.fullmatch(name):
            msg = "a transport is a short lower-case name"
            raise PasskeyRefusedError(msg)
        names.append(name)
    if len(names) > MAX_TRANSPORTS or len(set(names)) != len(names):
        msg = "the credential lists too many transports, or one twice"
        raise PasskeyRefusedError(msg)
    return tuple(names)


def verify_registration(
    credential: Mapping[str, object], *, challenge: str, rp_id: str, origin: str
) -> RegisteredCredential:
    """A new passkey's `RegistrationResponseJSON`, verified by py_webauthn against `challenge` (the one consumed),
    `rp_id` and the exact `origin`, with user verification required and its key ES256 or RS256. Returns what
    `Passkey` keeps of it; anything that does not hold is a `PasskeyRefusedError`."""
    body = _plain(credential)
    offered = _read(body)
    expected = _challenge(challenge)
    transports = _transports(body)
    try:
        verified = verify_registration_response(
            credential=body,
            expected_challenge=expected,
            expected_rp_id=rp_id,
            expected_origin=origin,
            require_user_presence=True,
            require_user_verification=True,
            supported_pub_key_algs=list(ALGORITHMS),
        )
    except _REFUSED_BY_PY_WEBAUTHN as error:
        msg = "the passkey's registration does not hold"
        raise PasskeyRefusedError(msg) from error
    if b64url_text(verified.credential_id) != offered.credential_id:
        msg = "the credential's rawId is not the id the authenticator attested"
        raise PasskeyRefusedError(msg)
    public_key = b64url_text(verified.credential_public_key)
    if len(public_key) > MAX_PUBLIC_KEY:
        msg = f"the credential's public key is longer than {MAX_PUBLIC_KEY} characters"
        raise PasskeyRefusedError(msg)
    return RegisteredCredential(
        credential_id=offered.credential_id,
        credential_hash=offered.credential_hash,
        public_key=public_key,
        sign_count=verified.sign_count,
        aaguid=verified.aaguid,
        transports=transports,
    )


def verify_authentication(  # noqa: PLR0913 - the ceremony's own parts, each keyword-only
    credential: Mapping[str, object], *, passkey: Passkey, user_handle: str, challenge: str, rp_id: str, origin: str
) -> int:
    """A passkey sign-in's `AuthenticationResponseJSON`, verified by py_webauthn against `challenge` (the one
    consumed), `rp_id` and the exact `origin`, under `passkey`'s stored public key and sign count, with user
    verification required; its user handle must be `user_handle`, the member's `webauthn_handle` (§3.4 step 3).
    Returns the authenticator's new sign count, to store. `passkey` must be the one looked up by this credential's
    hash; anything that does not hold is a `PasskeyRefusedError`."""
    body = _plain(credential)
    offered = _read(body)
    if offered.credential_hash != passkey.credential_hash:
        msg = "the passkey given is not the one this credential names"
        raise ValueError(msg)
    if not _HANDLE.fullmatch(user_handle):
        msg = "a WebAuthn user handle is 43 characters of unpadded base64url (secrets.new_handle)"
        raise ValueError(msg)
    if offered.user_handle != user_handle:
        msg = "the passkey is not this member's"
        raise PasskeyRefusedError(msg)
    expected = _challenge(challenge)
    public_key = b64url_bytes(passkey.public_key, limit=MAX_PUBLIC_KEY)
    try:
        verified = verify_authentication_response(
            credential=body,
            expected_challenge=expected,
            expected_rp_id=rp_id,
            expected_origin=origin,
            credential_public_key=public_key,
            credential_current_sign_count=passkey.sign_count,
            require_user_verification=True,
        )
    except _REFUSED_BY_PY_WEBAUTHN as error:
        msg = "the passkey's assertion does not hold"
        raise PasskeyRefusedError(msg) from error
    return verified.new_sign_count
