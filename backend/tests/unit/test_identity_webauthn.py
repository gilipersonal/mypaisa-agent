"""MA-185: the passkey ceremonies over py_webauthn (docs/backend/auth-design.md §3.3, §3.4).

The options are the design's exactly: ES256 and RS256, a discoverable credential, user verification required, no
attestation, 120000 ms, and an empty allow list for sign-in. A software authenticator, its keys made here with
cryptography, registers and signs in: its good registration and assertion pass, under ES256 and RS256. Each planted
fault is refused: a wrong origin, a wrong RP, UV off, a falling sign count and a wrong challenge, in both ceremonies
where it applies; so are another member's handle, another key's signature, an unsupported algorithm and a credential
that cannot be read. No refusal is py_webauthn's own exception. Every value here is made up; nothing touches the
network."""

import hashlib
import json
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import cast

import pytest
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec, ed25519, padding, rsa
from webauthn.helpers import encode_cbor
from webauthn.helpers.exceptions import WebAuthnException

from mypaisa_agent.domain.identity import Passkey
from mypaisa_agent.identity import webauthn
from mypaisa_agent.identity.secrets import b64url_text, credential_hash
from mypaisa_agent.identity.webauthn import OfferedCredential, PasskeyRefusedError, RegisteredCredential

RP_ID = "local.dashboard-dev.mypaisapp.com"
ORIGIN = "https://local.dashboard-dev.mypaisapp.com"
HANDLE = b64url_text(bytes(range(32)))
OTHER_HANDLE = b64url_text(bytes(range(1, 33)))
CHALLENGE = b64url_text(b"\x07" * 32)
OTHER_CHALLENGE = b64url_text(b"\x08" * 32)
AAGUID = bytes.fromhex("0123456789abcdef0123456789abcdef")
NOW = datetime(2026, 12, 14, 12, 0, tzinfo=UTC)

UP, UV, AT = 0x01, 0x04, 0x40
ES256, RS256, EDDSA = -7, -257, -8

EC_KEY = ec.generate_private_key(ec.SECP256R1())
RSA_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
EDDSA_KEY = ed25519.Ed25519PrivateKey.generate()

type PrivateKey = ec.EllipticCurvePrivateKey | rsa.RSAPrivateKey | ed25519.Ed25519PrivateKey


def b64(data: bytes) -> str:
    return b64url_text(data)


def cose(key: PrivateKey) -> dict[int, object]:
    """The authenticator's public key as a COSE map (RFC 9053)."""
    match key:
        case ec.EllipticCurvePrivateKey():
            numbers = key.public_key().public_numbers()
            return {1: 2, 3: ES256, -1: 1, -2: numbers.x.to_bytes(32), -3: numbers.y.to_bytes(32)}
        case rsa.RSAPrivateKey():
            numbers = key.public_key().public_numbers()
            return {1: 3, 3: RS256, -1: numbers.n.to_bytes(256), -2: numbers.e.to_bytes(3)}
        case ed25519.Ed25519PrivateKey():
            return {1: 1, 3: EDDSA, -1: 6, -2: key.public_key().public_bytes_raw()}


def sign(key: PrivateKey, data: bytes) -> bytes:
    match key:
        case ec.EllipticCurvePrivateKey():
            return key.sign(data, ec.ECDSA(hashes.SHA256()))
        case rsa.RSAPrivateKey():
            return key.sign(data, padding.PKCS1v15(), hashes.SHA256())
        case ed25519.Ed25519PrivateKey():
            return key.sign(data)


def client_data(kind: str, challenge: str, origin: str) -> bytes:
    return json.dumps({"type": kind, "challenge": challenge, "origin": origin, "crossOrigin": False}).encode()


@dataclass
class SoftAuthenticator:
    """A passkey authenticator in software: it makes what a browser posts, and can be told to get any part wrong."""

    key: PrivateKey = field(default_factory=lambda: EC_KEY)
    credential_id: bytes = bytes(range(16))
    count: int = 0

    def register(  # noqa: PLR0913 - each part a test can get wrong
        self,
        *,
        challenge: str = CHALLENGE,
        origin: str = ORIGIN,
        rp_id: str = RP_ID,
        flags: int = UP | UV | AT,
        kind: str = "webauthn.create",
        transports: object = ("internal", "hybrid"),
        attested_id: bytes | None = None,
        key_map: dict[int, object] | None = None,
    ) -> dict[str, object]:
        attested = self.credential_id if attested_id is None else attested_id
        auth_data = (
            hashlib.sha256(rp_id.encode()).digest()
            + bytes([flags])
            + self.count.to_bytes(4)
            + AAGUID
            + len(attested).to_bytes(2)
            + attested
            + encode_cbor(cose(self.key) if key_map is None else key_map)
        )
        attestation = encode_cbor({"fmt": "none", "attStmt": {}, "authData": auth_data})
        response: dict[str, object] = {
            "clientDataJSON": b64(client_data(kind, challenge, origin)),
            "attestationObject": b64(attestation),
        }
        if transports is not None:
            response["transports"] = transports  # a tuple reaches py_webauthn as a JSON list
        return self._credential(response)

    def assertion(  # noqa: PLR0913 - each part a test can get wrong
        self,
        *,
        challenge: str = CHALLENGE,
        origin: str = ORIGIN,
        rp_id: str = RP_ID,
        flags: int = UP | UV,
        kind: str = "webauthn.get",
        user_handle: str | None = HANDLE,
        count: int | None = None,
        signer: PrivateKey | None = None,
    ) -> dict[str, object]:
        reported = self.count if count is None else count
        auth_data = hashlib.sha256(rp_id.encode()).digest() + bytes([flags]) + reported.to_bytes(4)
        data = client_data(kind, challenge, origin)
        signature = sign(signer or self.key, auth_data + hashlib.sha256(data).digest())
        response: dict[str, object] = {
            "clientDataJSON": b64(data),
            "authenticatorData": b64(auth_data),
            "signature": b64(signature),
        }
        if user_handle is not None:
            response["userHandle"] = user_handle
        return self._credential(response)

    def _credential(self, response: dict[str, object]) -> dict[str, object]:
        raw = b64(self.credential_id)
        return {
            "id": raw,
            "rawId": raw,
            "type": "public-key",
            "response": response,
            "authenticatorAttachment": "platform",
            "clientExtensionResults": {},
        }


def registered(authenticator: SoftAuthenticator) -> RegisteredCredential:
    return webauthn.verify_registration(authenticator.register(), challenge=CHALLENGE, rp_id=RP_ID, origin=ORIGIN)


def stored(authenticator: SoftAuthenticator, *, sign_count: int | None = None) -> Passkey:
    """The `Passkey` the service keeps from the authenticator's good registration (§3.3 step 5)."""
    new = registered(authenticator)
    return Passkey(
        credential_hash=new.credential_hash,
        portfolio_id="household-v5",
        member_id="m-akash",
        credential_id=new.credential_id,
        public_key=new.public_key,
        sign_count=new.sign_count if sign_count is None else sign_count,
        rp_id=RP_ID,
        aaguid=new.aaguid,
        transports=new.transports,
        created_at=NOW,
    )


def sign_in(
    credential: dict[str, object],
    passkey: Passkey,
    *,
    challenge: str = CHALLENGE,
    origin: str = ORIGIN,
    rp_id: str = RP_ID,
) -> int:
    return webauthn.verify_authentication(
        credential, passkey=passkey, user_handle=HANDLE, challenge=challenge, rp_id=rp_id, origin=origin
    )


def register(
    credential: dict[str, object], *, challenge: str = CHALLENGE, origin: str = ORIGIN, rp_id: str = RP_ID
) -> RegisteredCredential:
    return webauthn.verify_registration(credential, challenge=challenge, rp_id=rp_id, origin=origin)


def refused(reason: str, attempt: Callable[[], object]) -> None:
    """`attempt` is refused for `reason`, py_webauthn's words for the planted fault (lesson 16: each case names the
    failure it expects, so a refusal for some other fault cannot pass it)."""
    with pytest.raises(PasskeyRefusedError) as refusal:
        attempt()
    assert reason in str(refusal.value.__cause__), refusal.value.__cause__


# ---------- the options ----------


def test_the_creation_options_are_the_designs_exactly() -> None:
    known = b64(b"\x09" * 16)
    options = webauthn.registration_options(
        rp_id=RP_ID, user_handle=HANDLE, user_name="Akash", display_name="Akash D", challenge=CHALLENGE, exclude=[known]
    )
    assert options == {
        "rp": {"id": RP_ID, "name": "MyPaisa"},
        "user": {"id": HANDLE, "name": "Akash", "displayName": "Akash D"},
        "challenge": CHALLENGE,
        "pubKeyCredParams": [{"type": "public-key", "alg": -7}, {"type": "public-key", "alg": -257}],
        "timeout": 120000,
        "excludeCredentials": [{"type": "public-key", "id": known}],
        "authenticatorSelection": {
            "residentKey": "required",
            "requireResidentKey": True,
            "userVerification": "required",
        },
        "attestation": "none",
    }
    json.dumps(options)  # plain JSON, ready for the wire


def test_the_request_options_ask_for_a_discoverable_credential_with_user_verification() -> None:
    assert webauthn.authentication_options(rp_id=RP_ID, challenge=CHALLENGE) == {
        "challenge": CHALLENGE,
        "timeout": 120000,
        "rpId": RP_ID,
        "allowCredentials": [],
        "userVerification": "required",
    }


@pytest.mark.parametrize("bad", ["", "short", CHALLENGE + "A", CHALLENGE[:-1] + "=", CHALLENGE[:-1] + "B"])
def test_options_are_never_made_over_a_challenge_secrets_did_not_make(bad: str) -> None:
    with pytest.raises(ValueError, match=r"challenge|base64url"):
        webauthn.authentication_options(rp_id=RP_ID, challenge=bad)
    with pytest.raises(ValueError, match=r"challenge|base64url"):
        webauthn.registration_options(
            rp_id=RP_ID, user_handle=HANDLE, user_name="Akash", display_name="Akash", challenge=bad
        )


@pytest.mark.parametrize("bad", ["", "akash@example.com", HANDLE[:-1]])
def test_creation_options_are_never_made_for_a_handle_that_is_not_one(bad: str) -> None:
    with pytest.raises(ValueError, match="handle"):
        webauthn.registration_options(
            rp_id=RP_ID, user_handle=bad, user_name="Akash", display_name="Akash", challenge=CHALLENGE
        )


def test_creation_options_refuse_an_excluded_id_that_is_not_base64url() -> None:
    with pytest.raises(ValueError, match="base64url"):
        webauthn.registration_options(
            rp_id=RP_ID,
            user_handle=HANDLE,
            user_name="Akash",
            display_name="Akash",
            challenge=CHALLENGE,
            exclude=["a=="],
        )


# ---------- reading what the browser posted ----------


def test_reading_an_assertion_gives_its_id_hash_challenge_and_handle_unverified() -> None:
    authenticator = SoftAuthenticator()
    raw = b64(authenticator.credential_id)
    assert webauthn.read_credential(authenticator.assertion(challenge=OTHER_CHALLENGE)) == OfferedCredential(
        credential_id=raw, credential_hash=credential_hash(raw), challenge=OTHER_CHALLENGE, user_handle=HANDLE
    )


def test_reading_a_registration_gives_no_handle() -> None:
    offered = webauthn.read_credential(SoftAuthenticator().register())
    assert (offered.challenge, offered.user_handle) == (CHALLENGE, None)
    assert offered.credential_hash == hashlib.sha256(bytes(range(16))).hexdigest()


def _with(credential: dict[str, object], **response: object) -> dict[str, object]:
    inner = cast("dict[str, object]", credential["response"]) | response
    return credential | {"response": inner}


def _unreadable() -> list[tuple[str, dict[str, object]]]:
    good = SoftAuthenticator().assertion()
    raw = b64(bytes(range(16)))
    return [
        ("no rawId", {k: v for k, v in good.items() if k != "rawId"}),
        ("rawId not text", good | {"rawId": 7}),
        ("id and rawId differ", good | {"id": b64(b"\x01" * 16)}),
        ("rawId padded", good | {"id": raw + "==", "rawId": raw + "=="}),
        ("rawId past WebAuthn's limit", good | {"id": "A" * 1368, "rawId": "A" * 1368}),
        ("another type", good | {"type": "password"}),
        ("no response", {k: v for k, v in good.items() if k != "response"}),
        ("response not an object", good | {"response": "x"}),
        ("no clientDataJSON", _with(good, clientDataJSON=None)),
        ("clientDataJSON not base64url", _with(good, clientDataJSON="e30=")),
        ("clientDataJSON not JSON", _with(good, clientDataJSON=b64(b"not json"))),
        ("clientDataJSON not UTF-8", _with(good, clientDataJSON=b64(b"\xff\xfe"))),
        ("clientDataJSON too deep", _with(good, clientDataJSON=b64(b"[" * 5000))),
        ("clientDataJSON not an object", _with(good, clientDataJSON=b64(b"[1]"))),
        ("no challenge", _with(good, clientDataJSON=b64(json.dumps({"type": "webauthn.get"}).encode()))),
        ("challenge of another length", _with(good, clientDataJSON=b64(client_data("webauthn.get", "AAAA", ORIGIN)))),
        ("userHandle not text", _with(good, userHandle=7)),
        ("userHandle not base64url", _with(good, userHandle="a+b")),
        ("userHandle past 64 bytes", _with(good, userHandle=b64(b"\x01" * 65))),
        ("a float no JSON holds", good | {"clientExtensionResults": {"x": float("nan")}}),
        ("a value JSON cannot hold", good | {"clientExtensionResults": {"x": object()}}),
        ("longer than 64 KiB", good | {"clientExtensionResults": {"x": "y" * 70_000}}),
    ]


@pytest.mark.parametrize(("why", "credential"), _unreadable(), ids=[why for why, _ in _unreadable()])
def test_a_credential_that_cannot_be_read_is_refused(why: str, credential: dict[str, object]) -> None:
    assert why
    with pytest.raises(PasskeyRefusedError):
        webauthn.read_credential(credential)


# ---------- registration (§3.3 step 4) ----------


@pytest.mark.parametrize("key", [EC_KEY, RSA_KEY], ids=["ES256", "RS256"])
def test_a_software_authenticators_good_registration_passes(key: PrivateKey) -> None:
    authenticator = SoftAuthenticator(key=key)
    new = registered(authenticator)
    assert new.credential_id == b64(authenticator.credential_id)
    assert new.credential_hash == hashlib.sha256(authenticator.credential_id).hexdigest()
    assert new.public_key == b64(encode_cbor(cose(key)))
    assert (new.sign_count, new.aaguid, new.transports) == (
        0,
        "01234567-89ab-cdef-0123-456789abcdef",
        ("internal", "hybrid"),
    )
    assert stored(authenticator).public_key == new.public_key  # it makes a Passkey the domain takes


def test_a_registration_with_no_transports_keeps_none() -> None:
    assert register(SoftAuthenticator().register(transports=None)).transports == ()


def test_registration_from_a_wrong_origin_is_refused() -> None:
    for origin in ["https://dashboard-dev.mypaisapp.com", "https://local.dashboard-dev.mypaisapp.com:443", "null"]:
        refused("origin", lambda origin=origin: register(SoftAuthenticator().register(origin=origin)))


def test_registration_for_a_wrong_rp_is_refused() -> None:
    refused("RP ID", lambda: register(SoftAuthenticator().register(rp_id="mypaisapp.com")))
    refused("RP ID", lambda: register(SoftAuthenticator().register(), rp_id="dashboard-dev.mypaisapp.com"))


def test_registration_without_user_verification_is_refused() -> None:
    refused("User verification is required", lambda: register(SoftAuthenticator().register(flags=UP | AT)))


def test_registration_over_a_wrong_challenge_is_refused() -> None:
    refused("challenge", lambda: register(SoftAuthenticator().register(), challenge=OTHER_CHALLENGE))


def test_an_assertion_posted_as_a_registration_is_refused() -> None:
    refused("client data type", lambda: register(SoftAuthenticator().register(kind="webauthn.get")))
    refused("attestationObject", lambda: register(SoftAuthenticator().assertion()))


def test_a_key_that_is_neither_es256_nor_rs256_is_refused() -> None:
    refused("Unsupported credential public key alg", lambda: register(SoftAuthenticator(key=EDDSA_KEY).register()))


def test_a_raw_id_that_is_not_the_attested_id_is_refused() -> None:
    with pytest.raises(PasskeyRefusedError, match="attested"):
        register(SoftAuthenticator().register(attested_id=b"\x02" * 16))


def test_a_public_key_too_long_to_keep_is_refused() -> None:
    bloated = cose(EC_KEY) | {-99: b"\x00" * 1600}
    with pytest.raises(PasskeyRefusedError, match="public key"):
        register(SoftAuthenticator().register(key_map=bloated))


def test_a_malformed_attestation_is_refused() -> None:
    refused(
        "attestationObject", lambda: register(_with(SoftAuthenticator().register(), attestationObject=b64(b"\xa0")))
    )


@pytest.mark.parametrize("transports", ["internal", [7], ["Internal"], ["usb", "usb"], ["usb"] * 9])
def test_transports_that_are_not_a_short_list_of_names_are_refused(transports: object) -> None:
    with pytest.raises(PasskeyRefusedError, match="transport"):
        register(SoftAuthenticator().register(transports=transports))


# ---------- sign-in (§3.4 step 4) ----------


@pytest.mark.parametrize("key", [EC_KEY, RSA_KEY], ids=["ES256", "RS256"])
def test_a_software_authenticators_good_assertion_passes_and_gives_its_new_count(key: PrivateKey) -> None:
    authenticator = SoftAuthenticator(key=key)
    passkey = stored(authenticator, sign_count=4)
    assert sign_in(authenticator.assertion(count=5), passkey) == 5


def test_a_synced_passkey_that_reports_0_passes() -> None:
    """py_webauthn checks the count only when either is above 0 (§3.4 step 4): synced passkeys report 0."""
    authenticator = SoftAuthenticator()
    assert sign_in(authenticator.assertion(count=0), stored(authenticator, sign_count=0)) == 0


@pytest.mark.parametrize(("stored_count", "reported"), [(5, 3), (5, 5), (5, 0)])
def test_a_sign_count_that_does_not_rise_is_refused(stored_count: int, reported: int) -> None:
    authenticator = SoftAuthenticator()
    passkey = stored(authenticator, sign_count=stored_count)
    refused("not greater than current count", lambda: sign_in(authenticator.assertion(count=reported), passkey))


def test_an_assertion_from_a_wrong_origin_is_refused() -> None:
    authenticator = SoftAuthenticator()
    passkey = stored(authenticator)
    for origin in ["https://dashboard-dev.mypaisapp.com", "http://local.dashboard-dev.mypaisapp.com", "null"]:
        refused("origin", lambda origin=origin: sign_in(authenticator.assertion(origin=origin), passkey))


def test_an_assertion_for_a_wrong_rp_is_refused() -> None:
    authenticator = SoftAuthenticator()
    passkey = stored(authenticator)
    refused("RP ID", lambda: sign_in(authenticator.assertion(rp_id="mypaisapp.com"), passkey))
    refused("RP ID", lambda: sign_in(authenticator.assertion(), passkey, rp_id="dashboard-dev.mypaisapp.com"))


def test_an_assertion_without_user_verification_is_refused() -> None:
    authenticator = SoftAuthenticator()
    passkey = stored(authenticator)
    refused("User verification is required", lambda: sign_in(authenticator.assertion(flags=UP), passkey))


def test_an_assertion_without_user_presence_is_refused() -> None:
    authenticator = SoftAuthenticator()
    passkey = stored(authenticator)
    refused("not present", lambda: sign_in(authenticator.assertion(flags=UV), passkey))


def test_an_assertion_over_a_wrong_challenge_is_refused() -> None:
    authenticator = SoftAuthenticator()
    passkey = stored(authenticator)
    refused("challenge", lambda: sign_in(authenticator.assertion(challenge=OTHER_CHALLENGE), passkey))
    refused("challenge", lambda: sign_in(authenticator.assertion(), passkey, challenge=OTHER_CHALLENGE))


def test_a_registration_posted_as_an_assertion_is_refused() -> None:
    authenticator = SoftAuthenticator()
    passkey = stored(authenticator)
    refused("client data type", lambda: sign_in(authenticator.assertion(kind="webauthn.create"), passkey))


def test_another_keys_signature_is_refused() -> None:
    authenticator = SoftAuthenticator()
    other = ec.generate_private_key(ec.SECP256R1())
    passkey = stored(authenticator)
    refused("signature", lambda: sign_in(authenticator.assertion(signer=other), passkey))


def test_another_members_handle_is_refused() -> None:
    """§3.4 step 3: the `userHandle` must be the member's own `webauthn_handle`."""
    authenticator = SoftAuthenticator()
    with pytest.raises(PasskeyRefusedError, match="member"):
        sign_in(authenticator.assertion(user_handle=OTHER_HANDLE), stored(authenticator))


def test_an_assertion_with_no_handle_is_refused() -> None:
    authenticator = SoftAuthenticator()
    with pytest.raises(PasskeyRefusedError, match="member"):
        sign_in(authenticator.assertion(user_handle=None), stored(authenticator))


def test_a_signature_that_is_not_one_is_refused() -> None:
    authenticator = SoftAuthenticator()
    passkey = stored(authenticator)
    refused("signature", lambda: sign_in(_with(authenticator.assertion(), signature=b64(b"\x30\x00")), passkey))


def test_a_stored_key_py_webauthn_cannot_decode_is_refused_never_leaked() -> None:
    """A COSE key missing its alg makes py_webauthn raise a bare KeyError; it leaves this module as a refusal."""
    authenticator = SoftAuthenticator()
    passkey = stored(authenticator).model_copy(update={"public_key": b64(encode_cbor({1: 2}))})
    with pytest.raises(PasskeyRefusedError, match="assertion") as refused:
        sign_in(authenticator.assertion(), passkey)
    assert isinstance(refused.value.__cause__, KeyError)


# ---------- the caller's own mistakes fail loudly, never as a refusal ----------


def test_a_passkey_that_is_not_the_one_this_credential_names_is_the_callers_mistake() -> None:
    authenticator = SoftAuthenticator()
    other = SoftAuthenticator(credential_id=b"\x03" * 16)
    with pytest.raises(ValueError, match="not the one"):
        sign_in(authenticator.assertion(), stored(other))


def test_a_member_handle_that_is_not_one_is_the_callers_mistake() -> None:
    authenticator = SoftAuthenticator()
    with pytest.raises(ValueError, match="handle"):
        webauthn.verify_authentication(
            authenticator.assertion(),
            passkey=stored(authenticator),
            user_handle="akash@example.com",
            challenge=CHALLENGE,
            rp_id=RP_ID,
            origin=ORIGIN,
        )


def test_verifying_against_a_challenge_secrets_did_not_make_is_the_callers_mistake() -> None:
    authenticator = SoftAuthenticator()
    with pytest.raises(ValueError, match="challenge"):
        sign_in(authenticator.assertion(), stored(authenticator), challenge="short")
    with pytest.raises(ValueError, match="challenge"):
        register(authenticator.register(), challenge="short")


# ---------- py_webauthn's exceptions never leave the module ----------


def test_no_refusal_is_py_webauthns_own_exception() -> None:
    authenticator = SoftAuthenticator()
    passkey = stored(authenticator)
    attempts = [
        lambda: register(authenticator.register(origin="https://evil.example")),
        lambda: register(authenticator.register(flags=UP | AT)),
        lambda: sign_in(authenticator.assertion(origin="https://evil.example"), passkey),
        lambda: sign_in(authenticator.assertion(flags=UP), passkey),
        lambda: sign_in(authenticator.assertion(challenge=OTHER_CHALLENGE), passkey),
    ]
    for attempt in attempts:
        with pytest.raises(PasskeyRefusedError) as refused:
            attempt()
        assert not isinstance(refused.value, WebAuthnException)
        assert isinstance(refused.value.__cause__, WebAuthnException)
