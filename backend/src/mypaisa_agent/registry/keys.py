"""The single table's keys (ARCHITECTURE §4.1, §4.8). Every item lives in its portfolio's partition,
`pk = PORTFOLIO#<id>`, and its `sk` says what it is. Numbers in a key are zero-padded so the string order is the
number order, and a timestamp is ISO-8601 UTC at a fixed width so the string order is the time order.

An id is non-empty, at most 128 characters of printable ASCII, and never holds `#`, the separator; anything else is an
`InvalidKeyError`, raised before a key is built."""

from datetime import UTC, datetime
from typing import NamedTuple, TypedDict

from mypaisa_agent.registry.errors import InvalidKeyError

SEP = "#"
MAX_ID_LENGTH = 128
SEQ_WIDTH = 10
VERSION_WIDTH = 6

PORTFOLIO = "PORTFOLIO#"
RECORD = "RECORD#"
EVENT = "EVENT#"
KIND = "KIND#"
MEMBER = "MEMBER#"
AUDIT = "AUDIT#"
AUDIT_HEAD = "AUDITHEAD"
IDEMPOTENCY = "IDEMPOTENCY#"

_TS_FORMAT = "%Y-%m-%dT%H:%M:%S.%fZ"  # always 27 characters, so AUDIT# keys sort by time


class Key(TypedDict):
    """An item's primary key, as strings."""

    pk: str
    sk: str


class EventRef(NamedTuple):
    record_id: str
    seq: int


class KindRef(NamedTuple):
    kind: str
    version: int


class AuditRef(NamedTuple):
    ts: datetime
    seq: int


def check_id(value: str, what: str = "id") -> str:
    """`value`, if it can be part of a key."""
    if not isinstance(value, str):  # pyright: ignore[reportUnnecessaryIsInstance] - callers outside pyright
        msg = f"a {what} is a string"
        raise InvalidKeyError(msg)
    if not value:
        msg = f"a {what} is never empty"
        raise InvalidKeyError(msg)
    if len(value) > MAX_ID_LENGTH:
        msg = f"a {what} is at most {MAX_ID_LENGTH} characters"
        raise InvalidKeyError(msg)
    if SEP in value:
        msg = f"a {what} never holds {SEP!r}"
        raise InvalidKeyError(msg)
    if not (value.isascii() and value.isprintable()):
        msg = f"a {what} is printable ASCII"
        raise InvalidKeyError(msg)
    return value


def _padded(number: int, width: int, what: str) -> str:
    if isinstance(number, bool) or not isinstance(number, int):  # pyright: ignore[reportUnnecessaryIsInstance]
        msg = f"a {what} is an int"
        raise InvalidKeyError(msg)
    if not 0 <= number < 10**width:
        msg = f"a {what} is from 0 to {10**width - 1}"
        raise InvalidKeyError(msg)
    return f"{number:0{width}d}"


def _timestamp(ts: datetime) -> str:
    if ts.tzinfo is None or ts.utcoffset() is None:
        msg = "a key's timestamp carries its time zone"
        raise InvalidKeyError(msg)
    return ts.astimezone(UTC).strftime(_TS_FORMAT)


def key(pk: str, sk: str) -> Key:
    return {"pk": pk, "sk": sk}


def portfolio_pk(portfolio_id: str) -> str:
    return PORTFOLIO + check_id(portfolio_id, "portfolio id")


def record_sk(record_id: str) -> str:
    return RECORD + check_id(record_id, "record id")


def event_prefix(record_id: str) -> str:
    """The sk prefix of every event of one record, for a Query."""
    return EVENT + check_id(record_id, "record id") + SEP


def event_sk(record_id: str, seq: int) -> str:
    return event_prefix(record_id) + _padded(seq, SEQ_WIDTH, "event seq")


def kind_prefix(kind: str) -> str:
    """The sk prefix of every version of one kind, for a Query."""
    return KIND + check_id(kind, "kind") + SEP


def kind_sk(kind: str, version: int) -> str:
    return kind_prefix(kind) + _padded(version, VERSION_WIDTH, "kind version")


def member_sk(member_id: str) -> str:
    return MEMBER + check_id(member_id, "member id")


def audit_sk(ts: datetime, seq: int) -> str:
    return AUDIT + _timestamp(ts) + SEP + _padded(seq, SEQ_WIDTH, "audit seq")


def audit_head_sk() -> str:
    return AUDIT_HEAD


def idempotency_sk(idempotency_key: str) -> str:
    return IDEMPOTENCY + check_id(idempotency_key, "idempotency key")


# ---------- back from a key ----------


def _after(value: str, prefix: str, what: str) -> str:
    if not value.startswith(prefix):
        msg = f"not a {what} key"
        raise InvalidKeyError(msg)
    return value.removeprefix(prefix)


def _number(text: str, width: int, what: str) -> int:
    if len(text) != width or not text.isdigit() or not text.isascii():
        msg = f"a {what} in a key is {width} digits"
        raise InvalidKeyError(msg)
    return int(text)


def _two_parts(rest: str, what: str) -> tuple[str, str]:
    head, sep, tail = rest.rpartition(SEP)
    if not sep:
        msg = f"not a {what} key"
        raise InvalidKeyError(msg)
    return head, tail


def parse_portfolio_pk(pk: str) -> str:
    return check_id(_after(pk, PORTFOLIO, "portfolio"), "portfolio id")


def parse_record_sk(sk: str) -> str:
    return check_id(_after(sk, RECORD, "record"), "record id")


def parse_event_sk(sk: str) -> EventRef:
    record_id, seq = _two_parts(_after(sk, EVENT, "event"), "event")
    return EventRef(check_id(record_id, "record id"), _number(seq, SEQ_WIDTH, "event seq"))


def parse_kind_sk(sk: str) -> KindRef:
    kind, version = _two_parts(_after(sk, KIND, "kind"), "kind")
    return KindRef(check_id(kind, "kind"), _number(version, VERSION_WIDTH, "kind version"))


def parse_member_sk(sk: str) -> str:
    return check_id(_after(sk, MEMBER, "member"), "member id")


def parse_audit_sk(sk: str) -> AuditRef:
    ts, seq = _two_parts(_after(sk, AUDIT, "audit"), "audit")
    try:
        when = datetime.strptime(ts, _TS_FORMAT).replace(tzinfo=UTC)
    except ValueError as e:
        msg = "an audit key's timestamp is ISO-8601 UTC"
        raise InvalidKeyError(msg) from e
    return AuditRef(when, _number(seq, SEQ_WIDTH, "audit seq"))


def parse_idempotency_sk(sk: str) -> str:
    return check_id(_after(sk, IDEMPOTENCY, "idempotency"), "idempotency key")
