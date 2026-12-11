"""What the registry raises. The three a caller may act on (a lost race, a replayed request, a moved audit chain) are
`ConflictError`s defined in `core.errors`, so the services catch them by name without importing the registry, and the
api answers each with a 409; they are re-exported here for the registry's own use.

A malformed id or page token is what the caller sent, so it is an `InvalidInputError` (a 400). A write aimed at another
portfolio's partition is the code's own fault, never the caller's, so it is a `RuntimeError` and the api answers it
with a 500 that says nothing about it."""

from mypaisa_agent.core.errors import (
    AuditChainMismatchError,
    DuplicateIdempotencyKeyError,
    InvalidInputError,
    OptimisticLockError,
)

__all__ = [
    "AuditChainMismatchError",
    "CrossPartitionWriteError",
    "DuplicateIdempotencyKeyError",
    "FloatNotAllowedError",
    "ForbiddenScanError",
    "InvalidCursorError",
    "InvalidKeyError",
    "MissingAuditError",
    "OptimisticLockError",
    "SchemaVersionError",
]


class InvalidKeyError(InvalidInputError):
    """An id that cannot be part of a key: empty, over 128 characters, holding `#`, or not printable ASCII; or a key
    that does not parse. What the caller sent, so the api answers it with a 400."""

    code = "invalid_id"


class CrossPartitionWriteError(RuntimeError):
    """A unit of work given a write into another portfolio's partition (ARCHITECTURE §4.5). A bug in the code that
    built the write, never the caller's input, so it is not a `MyPaisaError` and the api answers it with a 500."""


class FloatNotAllowedError(TypeError):
    """A `float` reached the wire. Money and every other number are `Decimal` (ARCHITECTURE §4.8)."""


class ForbiddenScanError(RuntimeError):
    """Every read is a Query on one portfolio's partition; a Scan is refused in code (ARCHITECTURE §4.8)."""


class MissingAuditError(RuntimeError):
    """A transaction that writes but carries no audit row (ARCHITECTURE §4.6)."""


class InvalidCursorError(InvalidInputError):
    """A page token that was tampered with, made for another query, or is not a token at all."""

    code = "invalid_cursor"


class SchemaVersionError(RuntimeError):
    """An item read back at a `schema_version` this code does not read: written by newer code, or older than the
    migration that should have rewritten it (ARCHITECTURE §4.1). Never read as if it were current."""
