"""Google's signing keys (MA-185; docs/backend/auth-design.md §3.1 step 5).

`GoogleKeys` is the `ProviderKeys` port over Google's JWKS, `https://www.googleapis.com/oauth2/v3/certs`, fetched over
HTTPS with the standard library (no redirect followed, a 3 second timeout, at most 64 KB read) off the event loop.

- **RS256 only.** Only an entry with `kty` RSA and `alg` RS256, a public key of 2048 bits or more, is kept; it is
  handed out as PEM (SubjectPublicKeyInfo). Any other entry is left out, and an RS256 entry that cannot be read makes
  the whole answer unreadable.
- **Cached for its `Cache-Control` age** (`max-age`, less any `Age`, at most a day); `no-store`, `no-cache` or no age
  at all keep nothing, so every call fetches. A stale cache is never used: once its age has passed, a fetch that fails
  fails the sign-in.
- **Fetched once more on an unknown `kid`**, so a key Google has just rotated in is found; a `kid` still unknown after
  that is a `ProofRefusedError`. That refetch is made at most once a minute, so a stream of made-up `kid`s cannot turn
  each sign-in attempt into a call to Google.
- Google out of reach, an answer that is not 200, too long, or not a JWKS with an RS256 key is a
  `SignInUnavailableError`. An issuer other than Google's is a `ProofRefusedError`: Apple's keys come with MA-419.

Concurrent callers share one fetch. Nothing here logs."""

import asyncio
import base64
import binascii
import http.client
import json
import re
import ssl
import time
import urllib.request
from collections.abc import Callable
from email.message import Message
from typing import Final, Protocol, cast, override

from cryptography.hazmat.primitives.asymmetric.rsa import RSAPublicNumbers
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat

from mypaisa_agent.core.errors import ProofRefusedError, SignInUnavailableError
from mypaisa_agent.domain.identity import GOOGLE_TOKEN_ISSUERS

GOOGLE_JWKS_URL: Final = "https://www.googleapis.com/oauth2/v3/certs"
FETCH_TIMEOUT_S: Final = 3.0
MAX_JWKS_BYTES: Final = 64 * 1024
MAX_CACHE_S: Final = 86_400  # a day, whatever max-age says
REFETCH_AFTER_S: Final = 60.0  # an unknown kid fetches again at most once a minute
MIN_RSA_BITS: Final = 2048
RS256: Final = "RS256"
_AGE: Final = re.compile(r"max-age=([0-9]{1,10})")
_DIGITS: Final = re.compile(r"[0-9]{1,10}")

UNAVAILABLE: Final = "Google's signing keys cannot be reached just now; try again shortly."
UNREADABLE: Final = "Google's signing keys came back in a form that cannot be read."
UNKNOWN_KID: Final = "The token is signed with a key Google does not publish."
NOT_GOOGLE: Final = "The token's issuer is not Google."


class Response(Protocol):
    """What the opener answers: `http.client.HTTPResponse`, or a test's fake."""

    @property
    def status(self) -> int: ...

    @property
    def headers(self) -> Message: ...

    def read(self, amt: int, /) -> bytes: ...

    def close(self) -> None: ...


type Opener = Callable[[urllib.request.Request, float], Response]


class NoRedirect(urllib.request.HTTPRedirectHandler):
    """A redirect is never followed: the keys come from the one URL, or not at all."""

    @override
    def redirect_request(self, *_: object, **__: object) -> None:
        return None


def https_opener(context: ssl.SSLContext | None = None) -> Opener:
    """The standard library's opener for HTTPS alone (no plain HTTP, file, FTP or data URL, and no proxy), certificates
    verified, no redirect followed; an answer that is not 2xx is raised as `HTTPError`."""
    director = urllib.request.OpenerDirector()
    for handler in (
        urllib.request.HTTPSHandler(context=context or ssl.create_default_context()),
        NoRedirect(),
        urllib.request.HTTPErrorProcessor(),
        urllib.request.HTTPDefaultErrorHandler(),
        urllib.request.UnknownHandler(),
    ):
        director.add_handler(handler)

    def open_(request: urllib.request.Request, timeout: float) -> Response:
        return cast("Response", director.open(request, timeout=timeout))

    return open_


def max_age(headers: Message) -> float:
    """How long the answer may be kept, in seconds: `Cache-Control`'s `max-age` less `Age`, from 0 to a day."""
    control = (headers.get("Cache-Control") or "").lower()
    directives = {part.strip() for part in control.split(",")}
    if {"no-store", "no-cache"} & directives:
        return 0.0
    ages = [m.group(1) for d in directives if (m := _AGE.fullmatch(d))]
    if len(ages) != 1:
        return 0.0
    age = (headers.get("Age") or "0").strip()
    used = int(age) if _DIGITS.fullmatch(age) else 0
    return float(min(max(int(ages[0]) - used, 0), MAX_CACHE_S))


def _b64url_int(value: object) -> int:
    if not isinstance(value, str) or not re.fullmatch(r"[A-Za-z0-9_-]+", value):
        raise SignInUnavailableError(UNREADABLE)
    try:
        return int.from_bytes(base64.urlsafe_b64decode(value + "=" * (-len(value) % 4)), "big")
    except (binascii.Error, ValueError) as error:
        raise SignInUnavailableError(UNREADABLE) from error


def _pem(entry: dict[str, object]) -> bytes:
    if "d" in entry:  # a private key has no place in a JWKS
        raise SignInUnavailableError(UNREADABLE)
    try:
        key = RSAPublicNumbers(_b64url_int(entry.get("e")), _b64url_int(entry.get("n"))).public_key()
    except ValueError as error:
        raise SignInUnavailableError(UNREADABLE) from error
    if key.key_size < MIN_RSA_BITS:
        raise SignInUnavailableError(UNREADABLE)
    return key.public_bytes(Encoding.PEM, PublicFormat.SubjectPublicKeyInfo)


def parse_jwks(body: bytes) -> dict[str, bytes]:
    """Each RS256 key of a JWKS, as PEM, by `kid`. A body that is not a JWKS, a `kid` named twice, an RS256 entry that
    cannot be read and a JWKS with no RS256 key are each a `SignInUnavailableError`."""
    try:
        read: object = json.loads(body)
    except (ValueError, RecursionError) as error:
        raise SignInUnavailableError(UNREADABLE) from error
    entries = cast("dict[str, object]", read).get("keys") if isinstance(read, dict) else None
    if not isinstance(entries, list):
        raise SignInUnavailableError(UNREADABLE)
    keys: dict[str, bytes] = {}
    for raw in cast("list[object]", entries):
        if not isinstance(raw, dict):
            raise SignInUnavailableError(UNREADABLE)
        entry = cast("dict[str, object]", raw)
        if entry.get("kty") != "RSA" or entry.get("alg") != RS256 or entry.get("use", "sig") != "sig":
            continue  # RS256 only
        kid = entry.get("kid")
        if not isinstance(kid, str) or not kid or kid in keys:
            raise SignInUnavailableError(UNREADABLE)
        keys[kid] = _pem(entry)
    if not keys:
        raise SignInUnavailableError(UNREADABLE)
    return keys


class GoogleKeys:
    """The `ProviderKeys` port for Google. `opener` fetches (the standard library's HTTPS by default; a fake in a
    test), `clock` is monotonic seconds."""

    __slots__ = ("_clock", "_keys", "_lock", "_opener", "_tried_at", "_until", "_url")

    def __init__(
        self,
        *,
        opener: Opener | None = None,
        clock: Callable[[], float] = time.monotonic,
        url: str = GOOGLE_JWKS_URL,
    ) -> None:
        if not url.startswith("https://"):
            msg = "Google's keys are fetched over HTTPS only"
            raise ValueError(msg)
        self._opener = opener or https_opener()
        self._clock = clock
        self._url = url
        self._keys: dict[str, bytes] = {}
        self._until = float("-inf")  # nothing cached yet
        self._tried_at = float("-inf")
        self._lock = asyncio.Lock()

    @override
    def __repr__(self) -> str:
        return f"GoogleKeys(url={self._url!r}, kids={sorted(self._keys)!r})"

    async def signing_key(self, issuer: str, kid: str) -> bytes:
        """The PEM Google signs with under `kid`: from the cache while it is fresh; fetched when it is stale, and once
        more when `kid` is unknown."""
        if issuer not in GOOGLE_TOKEN_ISSUERS:
            raise ProofRefusedError(NOT_GOOGLE)
        key = self._fresh(kid)
        if key is not None:
            return key
        async with self._lock:
            key = self._fresh(kid)  # another caller may have fetched while this one waited
            if key is not None:
                return key
            now = self._clock()
            if now >= self._until or now - self._tried_at >= REFETCH_AFTER_S:
                await self._fetch()  # the keys just read, used for this call even if they may not be kept
            key = self._keys.get(kid)
        if key is None:
            raise ProofRefusedError(UNKNOWN_KID)
        return key

    def _fresh(self, kid: str) -> bytes | None:
        return self._keys.get(kid) if self._clock() < self._until else None

    async def _fetch(self) -> None:
        self._tried_at = self._clock()
        body, keep_for = await asyncio.to_thread(self._get)
        self._keys = parse_jwks(body)
        self._until = self._tried_at + keep_for

    def _get(self) -> tuple[bytes, float]:
        request = urllib.request.Request(self._url, headers={"Accept": "application/json"})  # noqa: S310 - https only
        try:
            response = self._opener(request, FETCH_TIMEOUT_S)
            try:
                if response.status != http.client.OK:
                    raise SignInUnavailableError(UNAVAILABLE)
                body = response.read(MAX_JWKS_BYTES + 1)
                keep_for = max_age(response.headers)
            finally:
                response.close()
        except (OSError, http.client.HTTPException) as error:  # URLError, HTTPError, a timeout, TLS, a reset
            raise SignInUnavailableError(UNAVAILABLE) from error
        if len(body) > MAX_JWKS_BYTES:
            raise SignInUnavailableError(UNREADABLE)
        return body, keep_for
