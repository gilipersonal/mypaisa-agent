"""The errors the services raise. The api layer maps each to an HTTP problem (RFC 9457); nothing below the api
knows a status code."""


class MyPaisaError(Exception):
    """Base of every error MyPaisa raises on purpose. `code` is stable and safe to show a member."""

    code = "error"

    def __init__(self, detail: str) -> None:
        super().__init__(detail)
        self.detail = detail


class NotFoundError(MyPaisaError):
    code = "not_found"


class ConflictError(MyPaisaError):
    code = "conflict"


class ForbiddenError(MyPaisaError):
    code = "forbidden"


class UnavailableError(MyPaisaError):
    code = "unavailable"


class InvalidInputError(MyPaisaError):
    """What the caller sent cannot be read: a tampered cursor, a malformed id (MA-270)."""

    code = "invalid"


# The registry raises these three (MA-270); a service catches them by name, the api answers each with a 409.
class OptimisticLockError(ConflictError):
    """The item's version moved since it was read: another write won the race."""

    code = "stale_version"


class DuplicateIdempotencyKeyError(ConflictError):
    """The request's idempotency key is already recorded: this exact change was made before."""

    code = "duplicate_request"


class AuditChainMismatchError(ConflictError):
    """The audit head moved since it was read: another change took the next link in the chain."""

    code = "audit_chain_moved"
