"""MA-109: the broker's MAC (docs/backend/auth-design.md §3.1 step 8, §4.3, §4.4). The message is built in one place,
exactly as the design writes it; the MAC is HMAC-SHA256 (a known answer from RFC 4231 proves it); the key from SSM is
refused at the placeholder, off base64 and under 32 bytes; the answer is written and read strictly; and `check` refuses
a wrong MAC, a wrong C, another pool, client or username, a wrong subject, no anchor and a malformed answer, while the
correct answer passes. Every value here is made up."""

import base64
import hashlib
import hmac
import json

import pytest

from mypaisa_agent.identity import broker
from mypaisa_agent.identity.broker import BrokerInputError, BrokerKeyError, Refusal

KEY = bytes(range(48))  # what `openssl rand -base64 48` puts, decoded
POOL = "us-east-1_TestPool1"
CLIENT = "3abcdefghij0123456789klmno"
USERNAME = "g_0123456789abcdef0123456789abcdef"
CHALLENGE = "c" * 43
SUBJECT = "100000000000000000001"
PARTS = {
    "pool_id": POOL,
    "client_id": CLIENT,
    "username": USERNAME,
    "challenge": CHALLENGE,
    "provider": "google",
    "subject": SUBJECT,
}


def answer(*, key: bytes = KEY, **change: str) -> str:
    """The answer the api would send, its MAC taken over PARTS with `change` applied."""
    parts = PARTS | change
    mac = broker.digest(key, broker.message(**parts))
    return broker.answer_text(provider=parts["provider"], subject=parts["subject"], mac=mac)


def verdict(text: str, *, key: bytes = KEY, anchor: str | None = SUBJECT, **event: str) -> Refusal | None:
    """Verify's verdict on `text` for an event over PARTS' pool, client, username and C, with `event` applied."""
    facts = {k: v for k, v in (PARTS | event).items() if k in {"pool_id", "client_id", "username", "challenge"}}
    return broker.check(key, anchor=anchor, answer=text, **facts)


# ---------- the message ----------


def test_the_message_is_the_designs_string_exactly() -> None:
    assert broker.message(**PARTS) == f"mp-auth-v1|{POOL}|{CLIENT}|{USERNAME}|{CHALLENGE}|google|{SUBJECT}".encode()


@pytest.mark.parametrize("part", ["pool_id", "client_id", "username", "challenge", "subject"])
@pytest.mark.parametrize("bad", ["", "a|b", "|", "has space", "naïve", "tab\there", "x" * 256])
def test_a_part_that_could_blur_the_message_is_refused(part: str, bad: str) -> None:
    """A `|` would let two tuples make one message; so is anything but 1 to 255 printable ASCII characters refused."""
    with pytest.raises(BrokerInputError):
        broker.message(**(PARTS | {part: bad}))


def test_a_part_of_255_characters_is_taken() -> None:
    assert broker.message(**(PARTS | {"subject": "9" * 255})).endswith(b"|" + b"9" * 255)


@pytest.mark.parametrize("provider", ["facebook", "Google", "", "google|x"])
def test_an_unknown_provider_is_refused(provider: str) -> None:
    with pytest.raises(BrokerInputError):
        broker.message(**(PARTS | {"provider": provider}))


@pytest.mark.parametrize("provider", ["google", "passkey", "apple"])
def test_the_three_providers_are_taken(provider: str) -> None:
    assert f"|{provider}|".encode() in broker.message(**(PARTS | {"provider": provider}))


@pytest.mark.parametrize("part", ["pool_id", "client_id", "username", "challenge", "provider", "subject"])
def test_the_mac_binds_every_part(part: str) -> None:
    other = "passkey" if part == "provider" else PARTS[part] + "x"
    assert broker.digest(KEY, broker.message(**PARTS)) != broker.digest(KEY, broker.message(**(PARTS | {part: other})))


# ---------- the MAC and the key ----------


def test_the_mac_is_hmac_sha256_by_rfc_4231s_known_answer() -> None:
    """RFC 4231 test case 6: a 131-byte key, so the 32-byte floor does not stand in the way."""
    mac = broker.digest(b"\xaa" * 131, b"Test Using Larger Than Block-Size Key - Hash Key First")
    assert mac.hex() == "60e431591ee0b67f0d8a26aacbf5b77f8e0bc6213728c5140546040f0ee37f54"


def test_the_mac_is_hmac_sha256_of_the_message() -> None:
    text = broker.message(**PARTS)
    assert broker.digest(KEY, text) == hmac.new(KEY, text, hashlib.sha256).digest()


def test_a_short_key_is_refused_by_the_mac_itself() -> None:
    with pytest.raises(BrokerKeyError):
        broker.digest(KEY[:31], broker.message(**PARTS))


def test_the_owners_key_is_read_from_its_base64() -> None:
    assert broker.key_from_parameter(base64.b64encode(KEY).decode()) == KEY


def test_a_key_of_32_bytes_is_taken() -> None:
    assert broker.key_from_parameter(base64.b64encode(KEY[:32]).decode()) == KEY[:32]


@pytest.mark.parametrize(
    "value",
    [
        broker.PLACEHOLDER,
        "unset: put by hand",  # the placeholder as infra/modules/secrets/main.tf writes it
        base64.b64encode(KEY[:31]).decode(),  # a short key
        base64.b64encode(b"").decode(),
        "",
        base64.urlsafe_b64encode(b"\xfb\xff" * 24).decode(),  # base64url, not standard
        base64.b64encode(KEY).decode() + "\n",
        " " + base64.b64encode(KEY).decode(),
        base64.b64encode(KEY).decode().rstrip("=")[:-1],  # padding gone
        "not base64 at all, but long enough to pass a length check",
    ],
)
def test_a_key_that_cannot_be_used_is_refused(value: str) -> None:
    with pytest.raises(BrokerKeyError):
        broker.key_from_parameter(value)


def test_the_placeholders_refusal_says_what_to_do() -> None:
    with pytest.raises(BrokerKeyError, match="placeholder"):
        broker.key_from_parameter(broker.PLACEHOLDER)


def test_a_challenge_is_32_fresh_random_bytes_as_base64url() -> None:
    made = {broker.new_challenge() for _ in range(64)}
    assert len(made) == 64
    for challenge in made:
        assert len(challenge) == 43
        assert len(base64.urlsafe_b64decode(challenge + "=")) == 32
        assert broker.message(**(PARTS | {"challenge": challenge}))  # a C is always a part the message takes


# ---------- the answer ----------


def test_the_answer_is_the_designs_compact_json() -> None:
    mac = broker.digest(KEY, broker.message(**PARTS))
    text = broker.answer_text(provider="google", subject=SUBJECT, mac=mac)
    assert json.loads(text) == {
        "v": 1,
        "provider": "google",
        "subject": SUBJECT,
        "mac": base64.urlsafe_b64encode(mac).decode().rstrip("="),
    }
    assert " " not in text


def test_the_answer_reads_back_as_written() -> None:
    read = broker.parse_answer(answer(provider="passkey"))
    assert (read.provider, read.subject) == ("passkey", SUBJECT)
    assert len(read.mac) == 43


@pytest.mark.parametrize("mac", [b"", b"\x00" * 31, b"\x00" * 33])
def test_an_answer_with_a_mac_of_the_wrong_size_is_not_written(mac: bytes) -> None:
    with pytest.raises(BrokerInputError):
        broker.answer_text(provider="google", subject=SUBJECT, mac=mac)


@pytest.mark.parametrize(("provider", "subject"), [("facebook", SUBJECT), ("google", "a|b"), ("google", "")])
def test_an_answer_with_a_bad_part_is_not_written(provider: str, subject: str) -> None:
    with pytest.raises(BrokerInputError):
        broker.answer_text(provider=provider, subject=subject, mac=b"\x00" * 32)


GOOD = json.loads(answer())
MALFORMED = [
    "",
    "not json",
    "[]",
    "1",
    "null",
    '"a string"',
    json.dumps({"v": 1}),
    json.dumps(GOOD | {"extra": 1}),
    json.dumps({k: v for k, v in GOOD.items() if k != "mac"}),
    json.dumps(GOOD | {"v": 2}),
    json.dumps(GOOD | {"v": True}),
    json.dumps(GOOD | {"v": 1.0}),
    json.dumps(GOOD | {"v": "1"}),
    json.dumps(GOOD | {"provider": "facebook"}),
    json.dumps(GOOD | {"provider": 1}),
    json.dumps(GOOD | {"subject": ""}),
    json.dumps(GOOD | {"subject": "a|b"}),
    json.dumps(GOOD | {"subject": 100000000000000000001}),
    json.dumps(GOOD | {"subject": "x" * 256}),
    json.dumps(GOOD | {"mac": GOOD["mac"][:-1]}),
    json.dumps(GOOD | {"mac": GOOD["mac"] + "="}),
    json.dumps(GOOD | {"mac": GOOD["mac"][:-1] + "+"}),
    json.dumps(GOOD | {"mac": None}),
    json.dumps(GOOD)[:-1] + ',"mac":"' + GOOD["mac"] + '"}',  # the mac named twice
    json.dumps(GOOD | {"v": "NAN"}).replace('"NAN"', "NaN"),
    "[" * 511 + "]" * 511,
    json.dumps(GOOD) + " " * 1025,  # JSON that reads, refused for its length alone
]


@pytest.mark.parametrize("text", MALFORMED)
def test_a_malformed_answer_is_refused(text: str) -> None:
    with pytest.raises(BrokerInputError):
        broker.parse_answer(text)
    assert verdict(text) is Refusal.MALFORMED


# ---------- Verify's check ----------


def test_the_correct_answer_passes() -> None:
    assert verdict(answer()) is None


@pytest.mark.parametrize("provider", ["passkey", "apple"])
def test_the_correct_answer_passes_for_each_provider(provider: str) -> None:
    """A passkey's (and later Apple's) subject is still the user's anchor sub (§3.4 step 5, §9)."""
    assert verdict(answer(provider=provider)) is None


def test_a_wrong_mac_is_refused() -> None:
    good = json.loads(answer())
    flipped = good["mac"][:5] + ("A" if good["mac"][5] != "A" else "B") + good["mac"][6:]
    assert verdict(json.dumps(good | {"mac": flipped})) is Refusal.MAC


def test_a_mac_made_with_another_key_is_refused() -> None:
    assert verdict(answer(key=bytes(range(1, 49)))) is Refusal.MAC


def test_a_mac_over_another_challenge_is_refused() -> None:
    assert verdict(answer(challenge="d" * 43)) is Refusal.MAC


def test_a_mac_made_for_another_pool_is_refused() -> None:
    assert verdict(answer(), pool_id="us-east-1_OtherPool2") is Refusal.MAC


def test_a_mac_made_for_another_client_is_refused() -> None:
    assert verdict(answer(), client_id="4abcdefghij0123456789klmno") is Refusal.MAC


def test_a_mac_made_for_another_username_is_refused() -> None:
    assert verdict(answer(), username="g_ffffffffffffffffffffffffffffffff") is Refusal.MAC


def test_a_correct_mac_over_another_subject_is_refused_by_the_anchor() -> None:
    """The MAC holds, so only the anchor check stands between this answer and a sign-in."""
    assert verdict(answer(subject="100000000000000000002")) is Refusal.SUBJECT


def test_a_user_with_no_anchor_is_refused() -> None:
    assert verdict(answer(), anchor=None) is Refusal.NO_ANCHOR


def test_a_short_key_fails_closed_in_the_check() -> None:
    with pytest.raises(BrokerKeyError):
        verdict(answer(), key=KEY[:16])


@pytest.mark.parametrize("bad", ["a|b", "", "naïve"])
def test_a_username_that_could_blur_the_message_is_refused_not_raised(bad: str) -> None:
    """The username is the caller's (InitiateAuth's USERNAME): a malformed one is a refusal, never an error."""
    assert verdict(answer(), username=bad) is Refusal.MALFORMED
