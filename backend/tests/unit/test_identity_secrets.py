"""MA-185: the random values sign-in makes, and their hashes (docs/backend/auth-design.md §3.1 to §3.4, §5.2). A token
and a handle are 32 random bytes as 43 characters of unpadded base64url; a token is kept as the SHA-256 of its text,
64 lower-case hex characters; a passkey is keyed by the SHA-256 of its raw id's bytes, read strictly; a Cognito
username is the design's opaque `g_` name; a password has every class the pool's policy asks for. Every value here is
made up."""

import hashlib
import re
import secrets as stdlib_secrets
import string

import pytest

from mypaisa_agent.domain.identity import CHALLENGE_PATTERN, HASH_PATTERN, MAX_CREDENTIAL_ID
from mypaisa_agent.domain.members import COGNITO_USERNAME_PATTERN, WEBAUTHN_HANDLE_PATTERN
from mypaisa_agent.identity import secrets

SUB = "110169484474386276334"


# ---------- tokens and handles ----------


def test_a_token_is_32_random_bytes_as_43_base64url_characters() -> None:
    made = {secrets.new_token() for _ in range(64)}
    assert len(made) == 64
    for token in made:
        assert re.fullmatch(CHALLENGE_PATTERN, token)
        assert len(secrets.b64url_bytes(token, limit=43)) == 32


def test_a_handle_is_32_random_bytes_a_member_can_hold() -> None:
    made = {secrets.new_handle() for _ in range(64)}
    assert len(made) == 64
    for handle in made:
        assert re.fullmatch(WEBAUTHN_HANDLE_PATTERN, handle)
        assert len(secrets.b64url_bytes(handle, limit=43)) == 32


def test_a_tokens_hash_is_the_sha256_of_its_text_in_lower_case_hex() -> None:
    assert secrets.token_hash("abc") == "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    token = secrets.new_token()
    assert secrets.token_hash(token) == hashlib.sha256(token.encode()).hexdigest()
    assert re.fullmatch(HASH_PATTERN, secrets.token_hash(token))


def test_a_tokens_hash_is_over_its_text_as_it_travelled_not_its_bytes() -> None:
    token = secrets.new_token()
    assert secrets.token_hash(token) != hashlib.sha256(secrets.b64url_bytes(token, limit=43)).hexdigest()


def test_any_text_has_a_hash_so_an_empty_cookie_matches_nothing_rather_than_failing() -> None:
    assert secrets.token_hash("") == hashlib.sha256(b"").hexdigest()
    assert secrets.token_hash("naïve") == hashlib.sha256("naïve".encode()).hexdigest()


# ---------- a passkey's key ----------


def test_a_credentials_hash_is_the_sha256_of_its_raw_ids_bytes() -> None:
    raw = bytes(range(40))
    text = secrets.b64url_text(raw)
    assert "=" not in text
    assert secrets.credential_hash(text) == hashlib.sha256(raw).hexdigest()
    assert re.fullmatch(HASH_PATTERN, secrets.credential_hash(text))


def test_a_raw_id_at_webauthns_limit_is_taken() -> None:
    text = secrets.b64url_text(b"\x01" * 1023)
    assert len(text) <= MAX_CREDENTIAL_ID
    assert secrets.credential_hash(text) == hashlib.sha256(b"\x01" * 1023).hexdigest()


@pytest.mark.parametrize(
    "bad",
    [
        "",  # nothing
        "AAAA=",  # padded
        "AA+/",  # the standard alphabet, not the URL-safe one
        "AA AA",  # a space
        "AAAAA",  # one more than a multiple of 4: no bytes end there
        "AB",  # a non-canonical spelling of b"\x00": its spare bits are not zero
        "x" * (MAX_CREDENTIAL_ID + 4),  # longer than WebAuthn's 1023 bytes
    ],
)
def test_a_raw_id_that_is_not_strict_unpadded_base64url_is_refused(bad: str) -> None:
    with pytest.raises(ValueError, match="base64url"):
        secrets.credential_hash(bad)


# ---------- the Cognito username ----------


def test_the_cognito_username_is_the_designs_opaque_name() -> None:
    expected = "g_" + hashlib.sha256(f"mp-user-v1|google|{SUB}".encode()).hexdigest()[:32]
    assert secrets.cognito_username(SUB) == expected
    assert re.fullmatch(COGNITO_USERNAME_PATTERN, expected)
    assert SUB not in expected


def test_the_same_sub_always_makes_the_same_username_and_another_sub_another() -> None:
    assert secrets.cognito_username(SUB) == secrets.cognito_username(SUB)
    assert secrets.cognito_username(SUB) != secrets.cognito_username(SUB[:-1] + "5")


@pytest.mark.parametrize("bad", ["", "has space", "a#b", "a|b", "naïve", "9" * 256])
def test_a_sub_that_cannot_be_a_key_makes_no_username(bad: str) -> None:
    with pytest.raises(ValueError, match="sub"):
        secrets.cognito_username(bad)


# ---------- the password nobody keeps ----------


def test_a_password_is_128_characters_with_every_class_the_pool_asks_for() -> None:
    allowed = set(string.ascii_letters + string.digits + secrets.COGNITO_SYMBOLS)
    made = [secrets.random_password() for _ in range(200)]
    assert len(set(made)) == len(made)
    for password in made:
        assert len(password) == 128
        assert set(password) <= allowed
        assert any(c in string.ascii_lowercase for c in password)
        assert any(c in string.ascii_uppercase for c in password)
        assert any(c in string.digits for c in password)
        assert any(c in secrets.COGNITO_SYMBOLS for c in password)


def test_the_passwords_symbols_are_all_on_cognitos_list_and_none_needs_escaping() -> None:
    cognito = set("^$*.[]{}()?\"!@#%&/\\,><':;|_~`=+- ")
    assert set(secrets.COGNITO_SYMBOLS) <= cognito
    assert not set(secrets.COGNITO_SYMBOLS) & set("\"'\\` ")


def test_every_class_is_guaranteed_not_left_to_chance(monkeypatch: pytest.MonkeyPatch) -> None:
    """Drawn from the whole alphabet alone, a password would miss one class now and then; with every draw rigged to the
    alphabet's first character, it still holds one of each."""

    def first(chars: str) -> str:
        return chars[0]

    monkeypatch.setattr(stdlib_secrets, "choice", first)  # the module identity/secrets.py draws from
    password = secrets.random_password()
    assert len(password) == 128
    assert set(password) == {"a", "A", "0", secrets.COGNITO_SYMBOLS[0]}
