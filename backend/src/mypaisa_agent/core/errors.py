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


# A correction in place raises these (MA-459, docs/backend/investments-design.md §9.2); the api answers each with its
# parent's status. None of them holds an amount, nor anything the caller sent.
class NotCorrectableError(InvalidInputError):
    """Not a figure this record corrects in place: no field of its kind, one its kind does not mark as corrected so, or
    a payment or a balance that does not stand. The api answers it with a 400."""

    code = "not_correctable"


class FigureFollowsError(InvalidInputError):
    """A figure whose correction is held back: the record's value has to follow it, and nothing works that out yet (a
    holding's units, an MIS's principal, a compounding deposit's terms). The api answers it with a 400."""

    code = "figure_follows"


class FigureMovedError(ConflictError):
    """The figure is no longer what the correction was made from: another door changed it. Nothing is written, and the
    page is read again. The api answers it with a 409."""

    code = "figure_moved"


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


# Sign-in raises these (MA-75, MA-185, MA-172, MA-416; docs/backend/auth-design.md §3.8, §5.1 and §5.6). Each `code` is
# the one §5.1 names; the api answers each with its parent's status.
class ProofRefusedError(UnauthenticatedError):
    """Google's token or a passkey's assertion does not hold: forged, for another audience, too old, or with a wrong,
    reused or expired nonce or challenge (§3.1 steps 5 and 6, §3.4). The api answers it with a 401."""

    code = "proof_refused"


class NotLinkedError(UnauthenticatedError):
    """No member here is linked to that account or passkey, or that member has left or lost their link (§3.1 step 7,
    §3.4 step 3): the same refusal for each, so none can be told apart. The api answers it with a 401."""

    code = "not_linked"


class SessionEndedError(UnauthenticatedError):
    """The session cookie names no live session: gone, expired, idle too long, made before the member's session epoch,
    or its member has left or lost their link (§3.5). The api answers it with a 401 and clears the cookie."""

    code = "session_ended"


class SignInAgainError(UnauthenticatedError):
    """Adding a passkey needs a session made in the last 10 minutes (§3.3 step 1, OQ-7). The api answers it with a
    401."""

    code = "sign_in_again"


class PausedError(ForbiddenError):
    """The household's owner has paused this member's access (§3.1 step 7, §3.5 step 3; MA-102 pauses). The api
    answers it with a 403."""

    code = "paused"


class OriginRefusedError(ForbiddenError):
    """A state-changing request whose `Origin` is not exactly the web origin (§5.4): missing, `null`, a sibling
    subdomain or another site. The api answers it with a 403."""

    code = "origin_refused"


class AlreadyLinkedError(ConflictError):
    """The Google account a claim is redeemed with already holds another member of this household (§3.2 steps 6 and
    8). The api answers it with a 409."""

    code = "already_linked"


class MemberAlreadyLinkedError(ConflictError):
    """The member a claim names is already linked to an account (§3.2 steps 6 and 8). The api answers it with a 409."""

    code = "member_already_linked"


class PasskeyKnownError(ConflictError):
    """That passkey is already registered (§3.3 step 5). The api answers it with a 409."""

    code = "passkey_known"


class GoneError(MyPaisaError):
    """What the request names existed, and can no longer be used. The api answers it with a 410."""

    code = "gone"


class ClaimUsedError(GoneError):
    """The claim link was used already (§3.2 steps 4 and 8). The api answers it with a 410."""

    code = "claim_used"


class ClaimExpiredError(GoneError):
    """The claim link's 30 minutes have passed (§3.2 step 4). The api answers it with a 410."""

    code = "claim_expired"


class ClaimWrongAccountError(ForbiddenError):
    """The Google account's verified email is not the one the owner named on the claim (§3.2 step 6, the email guard).
    The claim stays unused, so the right person can still use it. Arun, 14 Dec 2026 (MA-185 round 2): its own answer,
    so the page shows the drawn wrong-account state. The api answers it with a 403."""

    code = "claim_wrong_account"


class ClaimUnknownError(NotFoundError):
    """No claim link has that token (§3.2 step 4). The api answers it with a 404."""

    code = "claim_unknown"


class UnsupportedMediaError(MyPaisaError):
    """A state-changing request whose body is not `application/json` (§5.4). The api answers it with a 415."""

    code = "unsupported_media"


class SignInUnavailableError(UnavailableError):
    """Cognito, or Google's keys, cannot be reached, or sign-in is not set up here (no broker, §5.6). The api answers
    it with a 503."""

    code = "sign_in_unavailable"


class RegistrationRefusedError(InvalidInputError):
    """A new passkey's registration does not hold: a wrong origin, relying party or challenge, or no user verification
    (§3.3 step 4). §5.1 answers it `400 proof_refused`, not a 401: the member is signed in, and stays so."""

    code = "proof_refused"


# Keeping and opening a file raise these (MA-148, docs/backend/files-design.md §1, §4); the api answers each with its
# parent's status.
class FileRefusedError(InvalidInputError):
    """A file that is not kept: empty, or not a JPEG, PNG, WebP, HEIC or PDF by its own bytes (HTML, SVG and zip among
    those refused). The api answers it with a 400."""

    code = "file_refused"


class FileTooLargeError(InvalidInputError):
    """A file over 20 MB. The api answers it with a 400."""

    code = "file_too_large"


class FileNotFoundForReaderError(NotFoundError):
    """No file has that id, or the reader may not open it: the same answer for each, so a file's existence is never
    confirmed to someone who may not open it (§1 item 4). The api answers it with a 404."""

    code = "file_not_found"


class FilesNotForViewersError(ForbiddenError):
    """A viewer opens no file (§4.5, §4.6). The api answers it with a 403."""

    code = "not_for_viewers"


class FileStoreUnavailableError(UnavailableError):
    """No file store is set up here, or it cannot be reached just now: nothing is kept or opened. The api answers it
    with a 503."""

    code = "files_unavailable"
