"""MA-185: Google's ID token, checked by the api itself (docs/backend/auth-design.md §3.1 step 5, §3.2 step 6).

A token signed RS256 by the key its `kid` names, from Google, for the web client, fresh and carrying a nonce, passes
and gives its claims. Each planted fault is refused: `alg: none`, HS256 signed with the public key, an unknown `kid`, a
wrong `iss`, the iOS `aud` on the web, `exp` past, `iat` 301 s old or 31 s ahead, no `nonce`; and so are a forged or
tampered signature, a list audience, a sub that cannot be a key and malformed times. Each edge the design names is
taken one second inside it. The keys are made here with cryptography; every value is made up, and nothing touches the
network."""

import base64
import hashlib
import hmac
import json
from collections.abc import Callable
from datetime import UTC, datetime, timedelta

import jwt
import pytest
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec, padding, rsa

from mypaisa_agent.core.errors import ProofRefusedError
from mypaisa_agent.domain.identity import Issuer
from mypaisa_agent.identity import google
from mypaisa_agent.identity.google import GoogleClaims, TokenRefusedError
from tests.fakes import FakeProviderKeys

NOW = datetime(2026, 12, 14, 12, 0, tzinfo=UTC)
T = int(NOW.timestamp())
WEB = "100000000001-web0123456789abcdef.apps.googleusercontent.com"
IOS = "100000000001-ios0123456789abcdef.apps.googleusercontent.com"
SUB = "110169484474386276334"
NONCE = "bm9uY2Utbm9uY2Utbm9uY2Utbm9uY2Utbm9uY2UtMDE"
KID = "a1b2c3d4e5f6"

KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
OTHER_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)


def pem(key: rsa.RSAPrivateKey | ec.EllipticCurvePrivateKey) -> bytes:
    return key.public_key().public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo)


PUBLIC = pem(KEY)


def rs256(data: bytes) -> bytes:
    """Google's key's RS256 signature over `data`: PKCS #1 v1.5 over SHA-256."""
    return KEY.sign(data, padding.PKCS1v15(), hashes.SHA256())


def claims(*drop: str, **change: object) -> dict[str, object]:
    """A Google ID token's claims for the web client, issued 10 s before NOW, with `change` applied and `drop` left
    out."""
    base: dict[str, object] = {
        "iss": "https://accounts.google.com",
        "azp": WEB,
        "aud": WEB,
        "sub": SUB,
        "email": "akash@example.com",
        "email_verified": True,
        "nonce": NONCE,
        "name": "Akash",
        "iat": T - 10,
        "exp": T + 3590,
    }
    return {k: v for k, v in (base | change).items() if k not in drop}


def token(payload: dict[str, object] | None = None, *, key: rsa.RSAPrivateKey = KEY, kid: str = KID) -> str:
    return jwt.encode(payload or claims(), key, algorithm="RS256", headers={"kid": kid})


def b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def forged(header: dict[str, object], payload: dict[str, object], sign: Callable[[bytes], bytes]) -> str:
    """A token made by hand, as an attacker would: any header, any payload, any signature."""
    signing_input = f"{b64(json.dumps(header).encode())}.{b64(json.dumps(payload).encode())}"
    return f"{signing_input}.{b64(sign(signing_input.encode()))}"


def signed(payload: dict[str, object]) -> str:
    """A token signed by Google's key as Google would, but made by hand, so its claims may be of any type."""
    return forged({"alg": "RS256", "kid": KID, "typ": "JWT"}, payload, rs256)


def check(text: str, *, signing_key: bytes = PUBLIC, audience: str = WEB, now: datetime = NOW) -> GoogleClaims:
    return google.verify_id_token(text, signing_key=signing_key, audience=audience, now=now)


# ---------- a good token ----------


def test_a_good_token_gives_its_sub_email_and_nonce() -> None:
    assert check(token()) == GoogleClaims(sub=SUB, email="akash@example.com", email_verified=True, nonce=NONCE)


def test_the_kid_is_read_from_the_header_before_anything_is_verified() -> None:
    assert google.unverified_kid(token()) == KID
    assert google.unverified_kid(token(key=OTHER_KEY, kid="another-kid")) == "another-kid"


@pytest.mark.parametrize("iss", ["https://accounts.google.com", "accounts.google.com"])
def test_both_of_googles_issuer_forms_are_taken(iss: str) -> None:
    assert check(token(claims(iss=iss))).sub == SUB


def test_an_email_google_has_not_verified_is_carried_as_unverified() -> None:
    assert check(token(claims(email_verified=False))).email_verified is False
    assert check(token(claims("email_verified"))).email_verified is False


@pytest.mark.parametrize("said", ["true", 1, "yes"])
def test_only_a_json_true_counts_as_verified(said: object) -> None:
    """The email only guards a claim (§3.2 step 6): anything but exactly `true` reads as unverified, never verified."""
    assert check(signed(claims(email_verified=said))).email_verified is False


def test_a_token_with_no_email_still_signs_in_by_its_sub() -> None:
    got = check(token(claims("email", "email_verified")))
    assert (got.sub, got.email, got.email_verified) == (SUB, None, False)


def test_a_token_with_an_nbf_already_reached_is_taken() -> None:
    assert check(token(claims(nbf=T - 10))).sub == SUB


# ---------- the times, at each edge ----------


def test_exp_inside_its_30_seconds_of_leeway_is_taken() -> None:
    assert check(token(claims(exp=T - 29))).sub == SUB


@pytest.mark.parametrize("exp", [T - 30, T - 31, T - 3600])
def test_an_expired_token_is_refused(exp: int) -> None:
    with pytest.raises(TokenRefusedError, match="expired"):
        check(token(claims(exp=exp)))


def test_iat_300_seconds_old_is_taken() -> None:
    assert check(token(claims(iat=T - 300))).sub == SUB


def test_iat_301_seconds_old_is_refused() -> None:
    with pytest.raises(TokenRefusedError, match="300 seconds ago"):
        check(token(claims(iat=T - 301)))


def test_iat_30_seconds_ahead_is_taken() -> None:
    assert check(token(claims(iat=T + 30))).sub == SUB


def test_iat_31_seconds_ahead_is_refused() -> None:
    with pytest.raises(TokenRefusedError, match="future"):
        check(token(claims(iat=T + 31)))


def test_the_times_are_judged_against_the_now_given_not_the_clock() -> None:
    later = NOW + timedelta(hours=2)
    with pytest.raises(TokenRefusedError, match="expired"):
        check(token(), now=later)
    issued_then = claims(iat=int(later.timestamp()) - 5, exp=int(later.timestamp()) + 3600)
    assert check(token(issued_then), now=later).sub == SUB  # PyJWT's own clock would call this token from the future


def test_an_nbf_more_than_30_seconds_ahead_is_refused() -> None:
    with pytest.raises(TokenRefusedError, match="not valid yet"):
        check(token(claims(nbf=T + 31)))


@pytest.mark.parametrize("name", ["exp", "iat"])
def test_a_token_missing_exp_or_iat_is_refused(name: str) -> None:
    with pytest.raises(TokenRefusedError, match=name):
        check(token(claims(name)))


@pytest.mark.parametrize("value", ["1765713600", 1765713600.5, True, None])
@pytest.mark.parametrize("name", ["exp", "iat", "nbf"])
def test_a_time_that_is_not_a_whole_number_of_seconds_is_refused(name: str, value: object) -> None:
    """Signed by Google's key, so PyJWT's own reading never sees them: these are refused by our checks alone."""
    with pytest.raises(TokenRefusedError, match=f"{name} is not a whole number"):
        check(signed(claims(**{name: value})))


# ---------- the planted refusals ----------


def test_alg_none_is_refused_before_a_key_is_fetched_and_when_checked() -> None:
    text = forged({"alg": "none", "kid": KID}, claims(), lambda _: b"")
    with pytest.raises(TokenRefusedError, match="RS256"):
        google.unverified_kid(text)
    with pytest.raises(TokenRefusedError, match="RS256"):
        check(text)


def test_hs256_signed_with_the_public_key_is_refused() -> None:
    """The classic confusion: a verifier that let the header pick the algorithm would take the PEM as an HMAC secret."""
    text = forged({"alg": "HS256", "kid": KID}, claims(), lambda data: hmac.new(PUBLIC, data, hashlib.sha256).digest())
    with pytest.raises(TokenRefusedError, match="RS256"):
        google.unverified_kid(text)
    with pytest.raises(TokenRefusedError, match="RS256"):
        check(text)


def test_an_hmac_signature_under_an_rs256_header_is_refused_by_the_signature() -> None:
    text = forged({"alg": "RS256", "kid": KID}, claims(), lambda data: hmac.new(PUBLIC, data, hashlib.sha256).digest())
    with pytest.raises(TokenRefusedError, match="signature"):
        check(text)


@pytest.mark.anyio
async def test_an_unknown_kid_finds_no_key_and_is_refused() -> None:
    """The caller fetches the key by the token's `kid` (§3.1 step 5); Google's keys hold no such kid, so the port
    refuses (its gateway fetches once more first, lane 8's tests), and no key reaches the check."""
    keys = FakeProviderKeys(keys={(Issuer.GOOGLE.value, KID): PUBLIC})
    text = token(key=OTHER_KEY, kid="not-a-google-kid")
    with pytest.raises(ProofRefusedError):
        await keys.signing_key(Issuer.GOOGLE.value, google.unverified_kid(text))
    assert keys.asked == [(Issuer.GOOGLE.value, "not-a-google-kid")]


def test_a_token_signed_by_another_key_under_a_known_kid_is_refused() -> None:
    with pytest.raises(TokenRefusedError, match="signature"):
        check(token(key=OTHER_KEY, kid=KID))


@pytest.mark.parametrize(
    "iss",
    [
        "https://accounts.google.co",
        "http://accounts.google.com",
        "https://evil.example",
        "",
        ["accounts.google.com"],
        1,
    ],
)
def test_a_wrong_issuer_is_refused(iss: object) -> None:
    with pytest.raises(TokenRefusedError, match="not Google's"):
        check(signed(claims(iss=iss)))


def test_a_token_with_no_issuer_is_refused() -> None:
    with pytest.raises(TokenRefusedError, match="not Google's"):
        check(token(claims("iss")))


def test_the_ios_clients_token_is_refused_on_the_web() -> None:
    """One audience per door (§3.1 step 5): a token Google issued to the iOS client is not the web's."""
    with pytest.raises(TokenRefusedError, match="audience"):
        check(token(claims(aud=IOS, azp=IOS)))
    assert check(token(claims(aud=IOS, azp=IOS)), audience=IOS).sub == SUB  # and is the iOS door's, once it has one


@pytest.mark.parametrize("aud", [[WEB], [WEB, IOS], WEB.upper(), WEB + " ", None])
def test_an_audience_that_is_not_exactly_the_web_client_id_is_refused(aud: object) -> None:
    with pytest.raises(TokenRefusedError, match="audience"):
        check(signed(claims(aud=aud)))


def test_a_token_with_no_nonce_is_refused() -> None:
    with pytest.raises(TokenRefusedError, match="nonce"):
        check(token(claims("nonce")))


@pytest.mark.parametrize("nonce", ["", "has space", 42, None, "x" * 256])
def test_a_nonce_that_is_not_one_is_refused(nonce: object) -> None:
    with pytest.raises(TokenRefusedError, match="nonce"):
        check(signed(claims(nonce=nonce)))


@pytest.mark.parametrize("sub", ["", "a#b", "a|b", "has space", 1234, None])
def test_a_sub_that_cannot_be_a_key_is_refused(sub: object) -> None:
    with pytest.raises(TokenRefusedError, match="subject"):
        check(signed(claims(sub=sub)))


def test_a_token_with_no_sub_is_refused() -> None:
    with pytest.raises(TokenRefusedError, match="subject"):
        check(token(claims("sub")))


@pytest.mark.parametrize("email", [42, ["akash@example.com"], "a" * 250 + "@x.io"])
def test_an_email_that_is_not_one_address_is_refused(email: object) -> None:
    with pytest.raises(TokenRefusedError, match="email"):
        check(signed(claims(email=email)))


# ---------- forged, tampered and malformed ----------


def test_a_tampered_payload_is_refused() -> None:
    header, _, signature = token().split(".")
    payload = b64(json.dumps(claims(sub="110169484474386276335")).encode())
    with pytest.raises(TokenRefusedError, match="signature"):
        check(f"{header}.{payload}.{signature}")


@pytest.mark.parametrize("text", ["", "not a token", "a.b", "a.b.c", "....", "x" * 8193])
def test_text_that_is_not_a_token_is_refused(text: str) -> None:
    with pytest.raises(TokenRefusedError):
        google.unverified_kid(text)
    with pytest.raises(TokenRefusedError):
        check(text)


@pytest.mark.parametrize("header", [{"alg": "RS256"}, {"alg": "RS256", "kid": ""}, {"alg": "RS256", "kid": "a b"}])
def test_a_header_with_no_usable_key_id_is_refused(header: dict[str, object]) -> None:
    text = forged(header, claims(), rs256)
    with pytest.raises(TokenRefusedError, match="key id"):
        google.unverified_kid(text)
    with pytest.raises(TokenRefusedError, match="key id"):
        check(text)


def test_a_kid_that_is_not_text_is_refused() -> None:
    text = forged({"alg": "RS256", "kid": 7}, claims(), rs256)
    with pytest.raises(TokenRefusedError, match="header"):
        google.unverified_kid(text)


def test_a_refusal_is_never_pyjwts_own_exception() -> None:
    with pytest.raises(TokenRefusedError) as refused:
        check(token(key=OTHER_KEY))
    assert not isinstance(refused.value, jwt.PyJWTError)
    assert not isinstance(refused.value, ValueError)


# ---------- the caller's own mistakes fail loudly, never as a refusal ----------


def test_a_time_with_no_zone_is_the_callers_mistake() -> None:
    with pytest.raises(ValueError, match="zone"):
        check(token(), now=datetime(2026, 12, 14, 12, 0))  # noqa: DTZ001 - the mistake under test


def test_an_empty_audience_is_the_callers_mistake() -> None:
    with pytest.raises(ValueError, match="audience"):
        check(token(), audience="")


def test_a_key_that_is_not_pem_is_the_callers_mistake() -> None:
    with pytest.raises(ValueError):  # noqa: PT011 - cryptography's own words
        check(token(), signing_key=b"not a key")


def test_a_key_that_is_not_rsa_is_the_callers_mistake() -> None:
    with pytest.raises(ValueError, match="RSA"):
        check(token(), signing_key=pem(ec.generate_private_key(ec.SECP256R1())))


def test_an_rsa_key_under_2048_bits_is_the_callers_mistake() -> None:
    # Built from its numbers (an odd 1024-bit modulus) rather than generated, so no weak key is ever made (CodeQL
    # py/weak-crypto-key, PR #222); only its size is read.
    short = rsa.RSAPublicNumbers(65537, (1 << 1023) | 1).public_key()
    short_pem = short.public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo)
    with pytest.raises(ValueError, match="2048"):
        check(token(), signing_key=short_pem)
