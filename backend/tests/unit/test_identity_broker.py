"""MA-109: the broker's MAC (docs/backend/auth-design.md §3.1 step 8, §4.3, §4.4). The message is built in one place,
exactly as the design writes it; the MAC is HMAC-SHA256 (a known answer from RFC 4231 proves it); the key from SSM is
refused at the placeholder, off base64 and under 32 bytes; the answer is written and read strictly; and `check` refuses
a wrong MAC, a wrong C, another pool, client or username, a wrong subject, no anchor and a malformed answer, while the
correct answer passes. An ast walk holds that the MAC is compared only through hmac.compare_digest, never with an
operator (R1-f7). Every value here is made up."""

import ast
import base64
import hashlib
import hmac
import json
from pathlib import Path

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


# ---------- the MAC is compared in constant time, and only so (R1-f7) ----------

BROKER_SOURCE = Path(broker.__file__).read_text()
SAFE_CALLS = frozenset({"compare_digest", "len", "isinstance", "type"})  # their result is not the MAC
MAC_SOURCES = frozenset({"digest", "hexdigest", "_encode", "parse_answer", "Answer"})  # their result is, or holds it
NOT_THE_MAC = frozenset({"subject", "provider"})  # an Answer's other fields


def _called(func: ast.expr) -> str | None:
    if isinstance(func, ast.Name):
        return func.id
    if isinstance(func, ast.Attribute):
        return func.attr
    return None


Scope = ast.Module | ast.FunctionDef | ast.AsyncFunctionDef | ast.Lambda


def in_scope(scope: Scope) -> list[ast.AST]:
    """Every node of `scope` but those of the functions defined inside it, which are scopes of their own."""
    found: list[ast.AST] = []
    todo: list[ast.AST] = list(ast.iter_child_nodes(scope))
    while todo:
        node = todo.pop()
        found.append(node)
        if not isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef | ast.Lambda):
            todo.extend(ast.iter_child_nodes(node))
    return found


class MacTaint:
    """What in one scope of broker.py is a MAC or holds one: a name `mac`, an attribute `.mac`, what digest, hmac.new,
    _encode, parse_answer or Answer return, and every name the scope binds from any of them; never a length, a type or a
    constant-time verdict. Any comparison on one of them (==, !=, <, in, is) is a timing leak."""

    def __init__(self, scope: Scope) -> None:
        self.names = {"mac"}
        bindings: list[tuple[ast.expr, ast.expr]] = []
        for node in in_scope(scope):
            if isinstance(node, ast.Assign):
                bindings += [(target, node.value) for target in node.targets]
            elif isinstance(node, ast.AnnAssign | ast.NamedExpr) and node.value is not None:
                bindings.append((node.target, node.value))
        grew = True
        while grew:
            before = len(self.names)
            for target, value in bindings:
                self._bind(target, value)
            grew = len(self.names) > before

    def _bind(self, target: ast.expr, value: ast.expr) -> None:
        if isinstance(target, ast.Tuple) and isinstance(value, ast.Tuple) and len(target.elts) == len(value.elts):
            for one, its in zip(target.elts, value.elts, strict=True):
                self._bind(one, its)
        elif isinstance(target, ast.Name) and self(value):
            self.names.add(target.id)

    def __call__(self, node: ast.AST) -> bool:
        if isinstance(node, ast.Name):
            return node.id in self.names
        if isinstance(node, ast.Attribute):
            return node.attr == "mac" or (node.attr not in NOT_THE_MAC and self(node.value))
        if isinstance(node, ast.Call):
            name = _called(node.func)
            if name in SAFE_CALLS:
                return False
            hmac_new = isinstance(node.func, ast.Attribute) and name == "new"
            if name in MAC_SOURCES or hmac_new:
                return True
        return any(self(child) for child in ast.iter_child_nodes(node))


def mac_comparisons(source: str) -> list[str]:
    """Each comparison in `source` with a MAC on either side, as its line and text."""
    tree = ast.parse(source)
    scopes: list[Scope] = [tree]
    scopes += [n for n in ast.walk(tree) if isinstance(n, ast.FunctionDef | ast.AsyncFunctionDef | ast.Lambda)]
    found: list[str] = []
    for scope in scopes:
        taint = MacTaint(scope)
        found.extend(
            f"{node.lineno}: {ast.unparse(node)}"
            for node in in_scope(scope)
            if isinstance(node, ast.Compare) and any(taint(side) for side in (node.left, *node.comparators))
        )
    return sorted(found)


def constant_time_checks(source: str) -> int:
    """How many `hmac.compare_digest(a, b)` calls in `check` compare the recomputed MAC with the answer's."""
    tree = ast.parse(source)
    (check,) = [n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == "check"]
    taint = MacTaint(check)
    return sum(
        1
        for node in in_scope(check)
        if isinstance(node, ast.Call)
        and isinstance(node.func, ast.Attribute)
        and node.func.attr == "compare_digest"
        and isinstance(node.func.value, ast.Name)
        and node.func.value.id == "hmac"
        and len(node.args) == 2  # the two MACs
        and all(taint(arg) for arg in node.args)
    )


def test_the_mac_is_compared_only_through_hmac_compare_digest() -> None:
    """R1-f7: `check` compares the MAC it recomputed with the answer's through hmac.compare_digest, and no comparison
    anywhere in the module puts a MAC beside ==, != or any other operator."""
    assert constant_time_checks(BROKER_SOURCE) == 1
    assert mac_comparisons(BROKER_SOURCE) == []


THE_CHECK = "hmac.compare_digest(_encode(digest(key, text)), given.mac)"


@pytest.mark.parametrize(
    "planted",
    [
        "_encode(digest(key, text)) == given.mac",
        "given.mac == _encode(digest(key, text))",
        "not (_encode(digest(key, text)) != given.mac)",
        "(expected := _encode(digest(key, text))) == given.mac",
        "digest(key, text) == base64.urlsafe_b64decode(given.mac + '=')",
        "hmac.new(key, text, hashlib.sha256).hexdigest() == given.mac",
        "given.mac in {_encode(digest(key, text))}",
        "given == Answer(given.provider, given.subject, _encode(digest(key, text)))",
    ],
)
def test_a_mac_compared_with_an_operator_is_caught(planted: str) -> None:
    assert BROKER_SOURCE.count(THE_CHECK) == 1  # the mutation lands, so a pass is the walk's, not the harness's
    mutated = BROKER_SOURCE.replace(THE_CHECK, planted)
    assert mac_comparisons(mutated) != []
    assert constant_time_checks(mutated) == 0


def test_a_mac_bound_to_a_name_and_compared_later_is_caught() -> None:
    assert BROKER_SOURCE.count(f"mac_ok = {THE_CHECK}") == 1
    mutated = BROKER_SOURCE.replace(
        f"mac_ok = {THE_CHECK}", "expected = _encode(digest(key, text))\n    mac_ok = expected == given.mac"
    )
    assert [found.split(": ", 1)[1] for found in mac_comparisons(mutated)] == ["expected == given.mac"]


def test_a_compare_digest_from_elsewhere_is_not_the_constant_time_check() -> None:
    """Only hmac's own: a bare compare_digest (whatever it was imported as) does not count."""
    mutated = BROKER_SOURCE.replace(THE_CHECK, "compare_digest(_encode(digest(key, text)), given.mac)")
    assert mutated != BROKER_SOURCE
    assert constant_time_checks(mutated) == 0


def test_the_walk_lets_a_length_or_another_field_by() -> None:
    """A MAC's length, its type and the answer's subject are no leak: the module's own checks of them pass."""
    planted = BROKER_SOURCE + "\n\ndef extra(mac: bytes, given: Answer) -> bool:\n"
    planted += "    return len(mac) != MAC_BYTES or given.subject == 'x' or isinstance(given.mac, str)\n"
    assert mac_comparisons(planted) == []
