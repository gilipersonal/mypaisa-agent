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


class UnauthenticatedError(MyPaisaError):
    """No member is vouched for on the request (MA-388). Deployed, MA-75's authorizer vouches; until then every request
    is refused with this. The api answers it with a 401."""

    code = "unauthenticated"


class InvalidInputError(MyPaisaError):
    """What the caller sent cannot be used: a page token that is not one this service signed for the query, or an id
    that cannot be part of a key (MA-270). The api answers it with a 400."""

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


# The write service raises these (MA-27); the api answers each with its parent's status.
class DoesNotFitKindError(InvalidInputError):
    """A record or an event that does not fit its kind's spec: a field it does not have, a value of the wrong type,
    a field not editable in place, an event the kind does not take, owners whose shares do not add up to 100, or a
    kind that does not exist."""

    code = "does_not_fit_kind"


class NotAWriterError(ForbiddenError):
    """Only the household's owner or an admin writes (ARCHITECTURE §4.5, MA-307, MA-308)."""

    code = "not_a_writer"


# The write service raises this one too (MA-110); the api answers it with a 403, as its parent.
class SystemOnlyError(ForbiddenError):
    """A change only the system makes: adding a member directly, setting the household's settings, or any write that
    claims `migration` or `system` as its source (MA-110). The api answers it with a 403."""

    code = "system_only"


# Home's reads raise this one (MA-388); the api answers it with a 403, as its parent.
class NotAMemberError(ForbiddenError):
    """The member the request is made as is not one of the household's members (MA-388)."""

    code = "not_a_member"


# Home's reads raise these two too (MA-388); the api answers each with a 503, as its parent.
class NoRatesError(UnavailableError):
    """The household has no day's rates stored, so no figure can be put into another currency (MA-388)."""

    code = "no_rates"


class RecordUnreadableError(UnavailableError):
    """A record whose view or kind cannot be read, or a view whose record is gone: the household's figures cannot be
    composed without it, and none is left out unsaid (MA-388)."""

    code = "record_unreadable"


# Assets' reads raise these two (MA-217); the api answers each with its parent's status.
class NoSettingsError(UnavailableError):
    """The household has no settings stored, so no record's growth can be worked out: the default rate and the
    property CAGR are the household's, never code's (MA-217 S12). The api answers it with a 503."""

    code = "no_settings"


class ViewerNotYetError(ForbiddenError):
    """Assets are not shown to a viewer until MA-396 masks them: their words carry amounts, which masking the figures
    alone would leave in sight (MA-217 S2). The api answers it with a 403."""

    code = "not_for_viewers"
