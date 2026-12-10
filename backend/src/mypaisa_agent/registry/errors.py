"""What the registry raises. The three a caller may act on (a lost race, a replayed request, a moved audit chain) are
`ConflictError`s defined in `core.errors`, so the services catch them by name without importing the registry, and the
api answers each with a 409; they are re-exported here for the registry's own use."""

from mypaisa_agent.core.errors import (
    AuditChainMismatchError,
    DuplicateIdempotencyKeyError,
    InvalidInputError,
    OptimisticLockError,
)

__all__ = [
    "AuditChainMismatchError",
    "DuplicateIdempotencyKeyError",
    "FloatNotAllowedError",
    "ForbiddenScanError",
    "InvalidCursorError",
    "InvalidKeyError",
    "MissingAuditError",
    "OptimisticLockError",
]


class InvalidKeyError(ValueError):
    """An id that cannot be part of a key: empty, over 128 characters, holding `#`, or not printable ASCII."""


class FloatNotAllowedError(TypeError):
    """A `float` reached the wire. Money and every other number are `Decimal` (ARCHITECTURE §4.8)."""


class ForbiddenScanError(RuntimeError):
    """Every read is a Query on one portfolio's partition; a Scan is refused in code (ARCHITECTURE §4.8)."""


class MissingAuditError(RuntimeError):
    """A transaction that writes but carries no audit row (ARCHITECTURE §4.6)."""


class InvalidCursorError(InvalidInputError):
    """A page token that was tampered with, made for another query, or is not a token at all."""

    code = "invalid_cursor"
