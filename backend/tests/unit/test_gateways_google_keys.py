"""MA-185: Google's signing keys (docs/backend/auth-design.md §3.1 step 5).

The JWKS is fetched through the opener, kept for its Cache-Control age, and fetched once more on an unknown kid (at most
once a minute); a kid still unknown is refused. RS256 RSA keys of 2048 bits or more alone are handed out, as PEM; a
JWKS that cannot be read, an answer that is not 200 or too long, and Google out of reach are each unavailable; a stale
cache is never used in their place. No test reaches the network: the opener is a fake, the clock a counter, and the
standard library's opener is driven only with a URL it refuses before any socket. The keys are made here."""

import asyncio
import base64
import http.client
import io
import json
import threading
import urllib.error
import urllib.request
from collections.abc import Callable
from email.message import Message
from typing import Final

import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat, load_pem_public_key

from mypaisa_agent.core.errors import ProofRefusedError, SignInUnavailableError
from mypaisa_agent.gateways import google_keys
from mypaisa_agent.gateways.google_keys import GoogleKeys, Response, https_opener, max_age, parse_jwks
from mypaisa_agent.repositories.identity import ProviderKeys

pytestmark = pytest.mark.anyio

GOOGLE: Final = "https://accounts.google.com"
KEY_A: Final = rsa.generate_private_key(public_exponent=65537, key_size=2048).public_key()
KEY_B: Final = rsa.generate_private_key(public_exponent=65537, key_size=2048).public_key()
# A 1024-bit public key, the size the gateway refuses: built from its numbers (an odd 1024-bit modulus), so no weak key
# is ever generated (CodeQL py/weak-crypto-key, PR #222). Only its size is read; it signs nothing.
SMALL: Final = rsa.RSAPublicNumbers(65537, (1 << 1023) | 1).public_key()


def b64(n: int) -> str:
    return base64.urlsafe_b64encode(n.to_bytes((n.bit_length() + 7) // 8, "big")).rstrip(b"=").decode()


def jwk(kid: str, key: rsa.RSAPublicKey = KEY_A, **changes: object) -> dict[str, object]:
    numbers = key.public_numbers()
    return {"kty": "RSA", "alg": "RS256", "use": "sig", "kid": kid, "n": b64(numbers.n), "e": b64(numbers.e), **changes}


def pem(key: rsa.RSAPublicKey) -> bytes:
    return key.public_bytes(Encoding.PEM, PublicFormat.SubjectPublicKeyInfo)


def jwks(*entries: dict[str, object]) -> bytes:
    return json.dumps({"keys": list(entries)}).encode()


def headers(
    cache: str | None = "public, max-age=3600, must-revalidate, no-transform", age: str | None = None
) -> Message:
    held = Message()
    if cache is not None:
        held["Cache-Control"] = cache
    if age is not None:
        held["Age"] = age
    return held


class Answer:
    """One canned HTTP answer, as `http.client.HTTPResponse` gives it."""

    def __init__(self, body: bytes, status: int = 200, held: Message | None = None) -> None:
        self.body = body
        self.status = status
        self.headers = headers() if held is None else held
        self.closed = False

    def read(self, amt: int, /) -> bytes:
        return self.body[:amt]

    def close(self) -> None:
        self.closed = True


class Opener:
    """A fake opener: hands out its answers in order (an exception is raised), and records each request."""

    def __init__(self, *answers: Answer | Exception) -> None:
        self.answers = list(answers)
        self.requests: list[tuple[str, float]] = []
        self.given: list[Answer] = []
        self.gate: threading.Event | None = None

    def __call__(self, request: urllib.request.Request, timeout: float) -> Response:
        if self.gate is not None:
            self.gate.wait(2)
        self.requests.append((request.full_url, timeout))
        answer = self.answers.pop(0)
        if isinstance(answer, Exception):
            raise answer
        self.given.append(answer)
        return answer


class Clock:
    def __init__(self) -> None:
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now


def keys(*answers: Answer | Exception) -> tuple[GoogleKeys, Opener, Clock]:
    opener, clock = Opener(*answers), Clock()
    return GoogleKeys(opener=opener, clock=clock), opener, clock


def test_the_keys_meet_their_port_and_making_them_fetches_nothing() -> None:
    port: ProviderKeys = GoogleKeys(opener=Opener())
    assert port is not None
    assert GoogleKeys() is not None  # the standard library's opener, made, never called


async def test_a_key_is_fetched_from_googles_jwks_and_handed_out_as_pem() -> None:
    g, opener, _ = keys(Answer(jwks(jwk("a"), jwk("b", KEY_B))))
    got = await g.signing_key(GOOGLE, "b")
    assert got == pem(KEY_B)
    assert load_pem_public_key(got).public_numbers() == KEY_B.public_numbers()  # pyright: ignore[reportAttributeAccessIssue, reportUnknownMemberType]
    assert opener.requests == [(google_keys.GOOGLE_JWKS_URL, google_keys.FETCH_TIMEOUT_S)]
    assert opener.given[0].closed


async def test_the_bare_issuer_google_also_uses_is_googles() -> None:
    g, _, _ = keys(Answer(jwks(jwk("a"))))
    assert await g.signing_key("accounts.google.com", "a") == pem(KEY_A)


@pytest.mark.parametrize("issuer", ["https://appleid.apple.com", "https://evil.example", "cognito"])
async def test_another_issuer_is_refused_without_a_fetch(issuer: str) -> None:
    g, opener, _ = keys()
    with pytest.raises(ProofRefusedError):
        await g.signing_key(issuer, "a")
    assert opener.requests == []


async def test_the_keys_are_kept_for_their_max_age_then_fetched_again() -> None:
    g, opener, clock = keys(Answer(jwks(jwk("a"))), Answer(jwks(jwk("a", KEY_B))))
    assert await g.signing_key(GOOGLE, "a") == pem(KEY_A)
    clock.now += 3599
    assert await g.signing_key(GOOGLE, "a") == pem(KEY_A)
    assert len(opener.requests) == 1
    clock.now += 1
    assert await g.signing_key(GOOGLE, "a") == pem(KEY_B)
    assert len(opener.requests) == 2


async def test_an_unknown_kid_fetches_once_more_and_finds_a_key_rotated_in() -> None:
    g, opener, clock = keys(Answer(jwks(jwk("a"))), Answer(jwks(jwk("a"), jwk("b", KEY_B))))
    await g.signing_key(GOOGLE, "a")
    clock.now += google_keys.REFETCH_AFTER_S
    assert await g.signing_key(GOOGLE, "b") == pem(KEY_B)
    assert len(opener.requests) == 2


async def test_a_kid_still_unknown_after_the_one_refetch_is_refused() -> None:
    g, opener, clock = keys(Answer(jwks(jwk("a"))), Answer(jwks(jwk("a"))))
    await g.signing_key(GOOGLE, "a")
    clock.now += google_keys.REFETCH_AFTER_S
    with pytest.raises(ProofRefusedError):
        await g.signing_key(GOOGLE, "zz")
    assert len(opener.requests) == 2


async def test_an_unknown_kid_on_the_first_fetch_is_refused_after_that_one_fetch() -> None:
    g, opener, _ = keys(Answer(jwks(jwk("a"))))
    with pytest.raises(ProofRefusedError):
        await g.signing_key(GOOGLE, "zz")
    assert len(opener.requests) == 1


async def test_made_up_kids_refetch_at_most_once_a_minute() -> None:
    g, opener, clock = keys(Answer(jwks(jwk("a"))), Answer(jwks(jwk("a"))))
    await g.signing_key(GOOGLE, "a")
    for n in range(5):
        clock.now += 10
        with pytest.raises(ProofRefusedError):
            await g.signing_key(GOOGLE, f"made-up-{n}")
    assert len(opener.requests) == 1  # 50 seconds on: no refetch yet
    clock.now += 10
    with pytest.raises(ProofRefusedError):
        await g.signing_key(GOOGLE, "made-up-6")
    assert len(opener.requests) == 2


async def test_a_failed_refetch_on_an_unknown_kid_is_unavailable_and_keeps_the_fresh_keys() -> None:
    g, opener, clock = keys(Answer(jwks(jwk("a"))), urllib.error.URLError("down"))
    await g.signing_key(GOOGLE, "a")
    clock.now += google_keys.REFETCH_AFTER_S
    with pytest.raises(SignInUnavailableError):
        await g.signing_key(GOOGLE, "b")
    assert await g.signing_key(GOOGLE, "a") == pem(KEY_A)
    assert len(opener.requests) == 2


async def test_a_stale_cache_is_never_used_when_the_fetch_fails() -> None:
    g, _, clock = keys(Answer(jwks(jwk("a"))), TimeoutError("timed out"))
    await g.signing_key(GOOGLE, "a")
    clock.now += 3600
    with pytest.raises(SignInUnavailableError):
        await g.signing_key(GOOGLE, "a")


async def test_an_answer_that_may_not_be_kept_serves_its_call_and_the_next_fetches_again() -> None:
    no_cache = headers("no-cache, no-store, max-age=0, must-revalidate")
    g, opener, _ = keys(Answer(jwks(jwk("a")), held=no_cache), Answer(jwks(jwk("a")), held=no_cache))
    assert await g.signing_key(GOOGLE, "a") == pem(KEY_A)
    assert await g.signing_key(GOOGLE, "a") == pem(KEY_A)
    assert len(opener.requests) == 2


async def test_callers_at_once_share_one_fetch() -> None:
    g, opener, _ = keys(Answer(jwks(jwk("a"), jwk("b", KEY_B))))
    gate = threading.Event()
    opener.gate = gate
    calls = [g.signing_key(GOOGLE, kid) for kid in ("a", "b", "a")]
    loop = asyncio.get_running_loop()
    loop.call_later(0.05, gate.set)
    got = await asyncio.gather(*calls)
    assert got == [pem(KEY_A), pem(KEY_B), pem(KEY_A)]
    assert len(opener.requests) == 1


@pytest.mark.parametrize(
    "failure",
    [
        urllib.error.URLError("no route"),
        urllib.error.HTTPError(google_keys.GOOGLE_JWKS_URL, 503, "busy", Message(), io.BytesIO(b"busy")),
        TimeoutError("timed out"),
        ConnectionResetError("reset"),
        http.client.RemoteDisconnected("gone"),
    ],
)
async def test_google_out_of_reach_is_unavailable(failure: Exception) -> None:
    g, _, _ = keys(failure)
    with pytest.raises(SignInUnavailableError) as caught:
        await g.signing_key(GOOGLE, "a")
    assert caught.value.__cause__ is failure
    if isinstance(failure, urllib.error.HTTPError):
        failure.close()


async def test_an_answer_that_is_not_200_is_unavailable_and_closed() -> None:
    g, opener, _ = keys(Answer(jwks(jwk("a")), status=204))
    with pytest.raises(SignInUnavailableError):
        await g.signing_key(GOOGLE, "a")
    assert opener.given[0].closed


async def test_an_answer_longer_than_64_kb_is_refused() -> None:
    g, _, _ = keys(Answer(jwks(jwk("a")) + b" " * google_keys.MAX_JWKS_BYTES))
    with pytest.raises(SignInUnavailableError, match="cannot be read"):
        await g.signing_key(GOOGLE, "a")


@pytest.mark.parametrize(
    "body",
    [
        pytest.param(b"<html>", id="not-json"),
        pytest.param(b"[]", id="not-an-object"),
        pytest.param(b'{"keys": {}}', id="keys-not-a-list"),
        pytest.param(b'{"keys": ["a"]}', id="entry-not-an-object"),
        pytest.param(jwks(), id="no-keys"),
        pytest.param(jwks(jwk("e", alg="ES256", kty="EC")), id="no-rs256-key"),
        pytest.param(jwks(jwk("a"), jwk("a", KEY_B)), id="a-kid-twice"),
        pytest.param(jwks(jwk("")), id="empty-kid"),
        pytest.param(jwks({**jwk("a"), "kid": 7}), id="kid-not-a-string"),
        pytest.param(jwks(jwk("a", d="AQAB")), id="a-private-key"),
        pytest.param(jwks(jwk("a", SMALL)), id="under-2048-bits"),
        pytest.param(jwks(jwk("a", n="not base64!")), id="n-not-base64url"),
        pytest.param(jwks(jwk("a", n="A")), id="n-one-character"),
        pytest.param(jwks(jwk("a", e=None)), id="no-e"),
        pytest.param(jwks(jwk("a", e="AQ")), id="e-of-one"),
    ],
)
def test_a_jwks_that_cannot_be_read_is_unavailable(body: bytes) -> None:
    with pytest.raises(SignInUnavailableError):
        parse_jwks(body)


def test_only_rs256_rsa_signing_keys_are_kept() -> None:
    body = jwks(
        jwk("rs256", KEY_A),
        jwk("rs512", KEY_B, alg="RS512"),
        jwk("no-alg", KEY_B, alg=None),
        jwk("ec", KEY_B, kty="EC"),
        jwk("enc", KEY_B, use="enc"),
    )
    assert parse_jwks(body) == {"rs256": pem(KEY_A)}
    no_use = {k: v for k, v in jwk("plain", KEY_B).items() if k != "use"}
    assert parse_jwks(jwks(no_use)) == {"plain": pem(KEY_B)}


@pytest.mark.parametrize(
    ("cache", "age", "kept"),
    [
        ("public, max-age=19856, must-revalidate, no-transform", None, 19856.0),
        ("public, max-age=19856", "856", 19000.0),
        ("max-age=100", "500", 0.0),
        ("max-age=100", "soon", 100.0),
        ("Public, Max-Age=600", None, 600.0),
        ("max-age=9999999", None, float(google_keys.MAX_CACHE_S)),
        ("no-cache", None, 0.0),
        ("max-age=600, no-store", None, 0.0),
        ("public", None, 0.0),
        ("max-age=1, max-age=2", None, 0.0),
        ("max-age=-5", None, 0.0),
        (None, None, 0.0),
    ],
)
def test_the_cache_age_is_max_age_less_age_from_zero_to_a_day(cache: str | None, age: str | None, kept: float) -> None:
    assert max_age(headers(cache, age)) == kept


def test_keys_are_fetched_over_https_alone() -> None:
    with pytest.raises(ValueError, match="HTTPS only"):
        GoogleKeys(opener=Opener(), url="http://www.googleapis.com/oauth2/v3/certs")


def test_the_repr_names_the_url_and_kids_alone() -> None:
    assert repr(GoogleKeys(opener=Opener())) == f"GoogleKeys(url={google_keys.GOOGLE_JWKS_URL!r}, kids=[])"


# ---------- the standard library's opener: HTTPS, verified, no redirect, nothing else ----------


@pytest.mark.parametrize("url", ["file:///etc/hosts", "http://127.0.0.1:9/", "ftp://127.0.0.1/x", "data:,hello"])
def test_the_default_opener_speaks_https_alone(url: str) -> None:
    """Driven only with URLs it refuses before any socket opens: no network is reached."""
    open_: Callable[[urllib.request.Request, float], Response] = https_opener()
    with pytest.raises(urllib.error.URLError, match="unknown url type"):
        open_(urllib.request.Request(url), 1.0)  # noqa: S310 - the scheme is the point of the test


def test_the_default_opener_follows_no_redirect() -> None:
    handler = google_keys.NoRedirect()
    request = urllib.request.Request(google_keys.GOOGLE_JWKS_URL)  # noqa: S310 - https, never opened
    assert handler.redirect_request(request, None, 302, "Found", Message(), "https://evil.example/") is None
