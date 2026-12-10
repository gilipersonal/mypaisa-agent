"""Opaque, signed page tokens (ARCHITECTURE §4.8). A token is the URL-safe base64 of the last key's JSON, a dot, and
the URL-safe base64 of an HMAC-SHA256 over the scope and that JSON. The scope names the query it was made for (the
portfolio and the listing), so a token is good for that query alone, and one that was edited is refused.

The key is handed in by whoever builds the codec (it comes from SSM at run time); no setting holds it, and the codec
never shows it, not even in its repr."""

import base64
import binascii
import hashlib
import hmac
import json
from collections.abc import Mapping
from typing import TYPE_CHECKING, cast, override

from mypaisa_agent.registry.errors import InvalidCursorError

if TYPE_CHECKING:
    from mypy_boto3_dynamodb.type_defs import AttributeValueTypeDef

MIN_KEY_BYTES = 32
_KEY_TYPES = frozenset({"S", "N"})  # the table's keys are strings; a number key is read too, nothing else


def _b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _unb64(text: str) -> bytes:
    if not text or not text.isascii():
        raise ValueError
    raw = base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))
    if _b64(raw) != text:  # one spelling per token: no stray characters, no set padding bits
        raise ValueError
    return raw


class CursorCodec:
    """Encodes a Query's `LastEvaluatedKey` as a token, and reads it back only for the scope it was made for."""

    __slots__ = ("_key",)

    def __init__(self, key: bytes) -> None:
        if len(key) < MIN_KEY_BYTES:
            msg = f"a cursor key is at least {MIN_KEY_BYTES} bytes"
            raise ValueError(msg)
        self._key = bytes(key)

    @override
    def __repr__(self) -> str:
        return "CursorCodec(key=<hidden>)"

    def _mac(self, scope: str, payload: bytes) -> bytes:
        scoped = scope.encode()
        message = len(scoped).to_bytes(4, "big") + scoped + payload
        return hmac.new(self._key, message, hashlib.sha256).digest()

    def encode(self, last_evaluated_key: Mapping[str, AttributeValueTypeDef], scope: str) -> str:
        payload = json.dumps(dict(last_evaluated_key), sort_keys=True, separators=(",", ":")).encode()
        return f"{_b64(payload)}.{_b64(self._mac(scope, payload))}"

    def decode(self, token: str, scope: str) -> dict[str, AttributeValueTypeDef]:
        """The key `token` holds, if this codec signed it for `scope`; otherwise an `InvalidCursorError`."""
        refused = InvalidCursorError("The page token is not valid; start from the first page.")
        if not isinstance(token, str) or token.count(".") != 1:  # pyright: ignore[reportUnnecessaryIsInstance]
            raise refused
        body, signature = token.split(".")
        try:
            payload, mac = _unb64(body), _unb64(signature)
        except (ValueError, binascii.Error) as e:
            raise refused from e
        if not hmac.compare_digest(mac, self._mac(scope, payload)):
            raise refused
        try:
            loaded: object = json.loads(payload)
        except (ValueError, UnicodeDecodeError) as e:
            raise refused from e
        if not _is_key(loaded):
            raise refused
        return cast("dict[str, AttributeValueTypeDef]", loaded)


def _is_key(value: object) -> bool:
    """A non-empty map of attribute names to one string or number attribute each."""
    if not isinstance(value, dict) or not value:
        return False
    for name, attr in cast("dict[object, object]", value).items():
        if not isinstance(name, str) or not isinstance(attr, dict) or len(cast("dict[object, object]", attr)) != 1:
            return False
        ((kind, inner),) = cast("dict[object, object]", attr).items()
        if kind not in _KEY_TYPES or not isinstance(inner, str):
            return False
    return True
