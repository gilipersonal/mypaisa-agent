"""MA-270: a page token reads back only for the query it was made for, and one that was edited is refused."""

import base64
import hashlib
import hmac
import json
from http import HTTPStatus

import pytest

from mypaisa_agent.api.problems import status_of
from mypaisa_agent.core.errors import InvalidInputError
from mypaisa_agent.registry.client import Item
from mypaisa_agent.registry.errors import InvalidCursorError
from mypaisa_agent.registry.pagination import CursorCodec

KEY = b"k" * 32
SCOPE = "PORTFOLIO#p1|records"
LAST: Item = {"pk": {"S": "PORTFOLIO#p1"}, "sk": {"S": "RECORD#r7"}}


def b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def signed(payload: bytes, scope: str = SCOPE, key: bytes = KEY) -> str:
    """A token as the codec documents it: base64(payload) '.' base64(HMAC(len(scope) || scope || payload))."""
    scoped = scope.encode()
    mac = hmac.new(key, len(scoped).to_bytes(4, "big") + scoped + payload, hashlib.sha256).digest()
    return f"{b64(payload)}.{b64(mac)}"


def test_a_token_reads_back_to_the_key_it_was_made_from() -> None:
    codec = CursorCodec(KEY)
    token = codec.encode(LAST, SCOPE)
    assert codec.decode(token, SCOPE) == LAST


def test_a_token_is_url_safe_and_holds_its_documented_shape() -> None:
    token = CursorCodec(KEY).encode(LAST, SCOPE)
    assert set(token) <= set("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_.")
    payload = json.dumps(LAST, sort_keys=True, separators=(",", ":")).encode()
    assert token == signed(payload)


def test_a_token_for_another_scope_is_refused() -> None:
    codec = CursorCodec(KEY)
    token = codec.encode(LAST, SCOPE)
    with pytest.raises(InvalidCursorError):
        codec.decode(token, "PORTFOLIO#p2|records")


def test_a_token_signed_with_another_key_is_refused() -> None:
    token = CursorCodec(b"x" * 32).encode(LAST, SCOPE)
    with pytest.raises(InvalidCursorError):
        CursorCodec(KEY).decode(token, SCOPE)


def test_an_edited_payload_is_refused_even_with_its_old_signature() -> None:
    codec = CursorCodec(KEY)
    _, mac = codec.encode(LAST, SCOPE).split(".")
    other = json.dumps({"pk": {"S": "PORTFOLIO#p2"}, "sk": {"S": "RECORD#r7"}}, separators=(",", ":")).encode()
    with pytest.raises(InvalidCursorError):
        codec.decode(f"{b64(other)}.{mac}", SCOPE)


def test_every_flipped_character_is_refused() -> None:
    codec = CursorCodec(KEY)
    token = codec.encode(LAST, SCOPE)
    for i, ch in enumerate(token):
        if ch == ".":
            continue
        flipped = token[:i] + ("A" if ch != "A" else "B") + token[i + 1 :]
        with pytest.raises(InvalidCursorError):
            codec.decode(flipped, SCOPE)


def test_a_second_spelling_of_the_same_bytes_is_refused() -> None:
    """The last base64 character of the signature carries two unused bits; a token is accepted in one spelling only."""
    codec = CursorCodec(KEY)
    token = codec.encode(LAST, SCOPE)
    alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
    respelt = token[:-1] + alphabet[alphabet.index(token[-1]) ^ 1]
    assert base64.urlsafe_b64decode(respelt.split(".")[1] + "=") == base64.urlsafe_b64decode(token.split(".")[1] + "=")
    with pytest.raises(InvalidCursorError):
        codec.decode(respelt, SCOPE)


@pytest.mark.parametrize(
    "garbage",
    ["", ".", "abc", "a.b.c", "!!!.???", "é.é", "YWJj.", ".YWJj", "YWJj.YWJj", 7, None],
)
def test_garbage_is_refused(garbage: object) -> None:
    with pytest.raises(InvalidCursorError):
        CursorCodec(KEY).decode(garbage, SCOPE)  # pyright: ignore[reportArgumentType]


@pytest.mark.parametrize(
    "payload",
    [
        b"not json",
        b"\xff\xfe",
        b"[]",
        b"{}",
        b'{"pk": "PORTFOLIO#p1"}',
        b'{"pk": {"S": 1}}',
        b'{"pk": {"B": "AAAA"}}',
        b'{"pk": {"S": "a", "N": "1"}}',
    ],
)
def test_a_signed_payload_that_is_not_a_key_is_refused(payload: bytes) -> None:
    with pytest.raises(InvalidCursorError):
        CursorCodec(KEY).decode(signed(payload), SCOPE)


def test_a_short_key_is_refused_and_the_key_never_shows() -> None:
    with pytest.raises(ValueError, match="at least 32 bytes"):
        CursorCodec(b"short")
    codec = CursorCodec(KEY)
    assert "k" * 8 not in repr(codec)
    assert "hidden" in repr(codec)


def test_a_bad_cursor_is_a_400_with_its_own_code() -> None:
    err = InvalidCursorError("x")
    assert isinstance(err, InvalidInputError)
    assert err.code == "invalid_cursor"
    assert status_of(err) is HTTPStatus.BAD_REQUEST
