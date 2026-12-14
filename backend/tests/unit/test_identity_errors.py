"""Sign-in's errors (MA-75, MA-185, MA-172, MA-416; docs/backend/auth-design.md §3.8, §5.1 and §5.6): each carries the
`code` §5.1 names, under the parent that gives it §5.1's status, as `api/problems.py` maps it. Two parents are new, a
410 and a 415; and the one `proof_refused` that §5.1 answers with a 400, a passkey's registration, is its own class, so
a signed-in member is never told to sign in for it."""

from http import HTTPStatus

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from mypaisa_agent.api.app import create_app
from mypaisa_agent.api.problems import PROBLEM_JSON, status_of
from mypaisa_agent.core.config import Settings
from mypaisa_agent.core.errors import (
    AlreadyLinkedError,
    ClaimExpiredError,
    ClaimUnknownError,
    ClaimUsedError,
    ClaimWrongAccountError,
    ConflictError,
    ForbiddenError,
    GoneError,
    InvalidInputError,
    MemberAlreadyLinkedError,
    MyPaisaError,
    NotFoundError,
    NotLinkedError,
    OriginRefusedError,
    PasskeyKnownError,
    PausedError,
    ProofRefusedError,
    RegistrationRefusedError,
    SessionEndedError,
    SignInAgainError,
    SignInUnavailableError,
    UnauthenticatedError,
    UnavailableError,
    UnsupportedMediaError,
)
from tests.conftest import fake_container

SIGN_IN_ERRORS: list[tuple[type[MyPaisaError], type[MyPaisaError], str, HTTPStatus]] = [
    (ProofRefusedError, UnauthenticatedError, "proof_refused", HTTPStatus.UNAUTHORIZED),
    (NotLinkedError, UnauthenticatedError, "not_linked", HTTPStatus.UNAUTHORIZED),
    (SessionEndedError, UnauthenticatedError, "session_ended", HTTPStatus.UNAUTHORIZED),
    (SignInAgainError, UnauthenticatedError, "sign_in_again", HTTPStatus.UNAUTHORIZED),
    (PausedError, ForbiddenError, "paused", HTTPStatus.FORBIDDEN),
    (OriginRefusedError, ForbiddenError, "origin_refused", HTTPStatus.FORBIDDEN),
    (AlreadyLinkedError, ConflictError, "already_linked", HTTPStatus.CONFLICT),
    (MemberAlreadyLinkedError, ConflictError, "member_already_linked", HTTPStatus.CONFLICT),
    (PasskeyKnownError, ConflictError, "passkey_known", HTTPStatus.CONFLICT),
    (ClaimUsedError, GoneError, "claim_used", HTTPStatus.GONE),
    (ClaimExpiredError, GoneError, "claim_expired", HTTPStatus.GONE),
    (ClaimUnknownError, NotFoundError, "claim_unknown", HTTPStatus.NOT_FOUND),
    (ClaimWrongAccountError, ForbiddenError, "claim_wrong_account", HTTPStatus.FORBIDDEN),
    (UnsupportedMediaError, MyPaisaError, "unsupported_media", HTTPStatus.UNSUPPORTED_MEDIA_TYPE),
    (SignInUnavailableError, UnavailableError, "sign_in_unavailable", HTTPStatus.SERVICE_UNAVAILABLE),
    (RegistrationRefusedError, InvalidInputError, "proof_refused", HTTPStatus.BAD_REQUEST),
]


@pytest.mark.parametrize(("error", "parent", "code", "status"), SIGN_IN_ERRORS)
def test_each_sign_in_error_has_its_code_its_parent_and_its_status(
    error: type[MyPaisaError], parent: type[MyPaisaError], code: str, status: HTTPStatus
) -> None:
    raised = error("detail")
    assert isinstance(raised, parent)
    assert raised.code == code
    assert status_of(raised) == status


def test_the_new_parents_map_to_their_own_status() -> None:
    assert status_of(GoneError("gone")) == HTTPStatus.GONE
    assert status_of(UnsupportedMediaError("not json")) == HTTPStatus.UNSUPPORTED_MEDIA_TYPE


def test_a_claims_two_refusals_share_the_gone_parent_and_differ_in_code() -> None:
    """The web draws both as the used page (§3.2 step 4); a service may catch them as one."""
    assert issubclass(ClaimUsedError, GoneError)
    assert issubclass(ClaimExpiredError, GoneError)
    assert ClaimUsedError.code != ClaimExpiredError.code


def test_the_two_conflicts_of_a_claim_are_apart() -> None:
    """§3.2 step 8: this account holding another member, and this member held by another account, are told apart."""
    assert not issubclass(MemberAlreadyLinkedError, AlreadyLinkedError)
    assert not issubclass(AlreadyLinkedError, MemberAlreadyLinkedError)


def app_raising(exc: MyPaisaError) -> FastAPI:
    app = create_app(Settings(environment="local", version="0.0.0-test"), fake_container())

    @app.get("/v1/boom")
    async def boom() -> None:
        raise exc

    return app


@pytest.mark.anyio
@pytest.mark.parametrize(("error", "code", "status"), [(e, c, s) for e, _, c, s in SIGN_IN_ERRORS])
async def test_the_api_answers_each_as_a_problem_with_its_code(
    error: type[MyPaisaError], code: str, status: HTTPStatus
) -> None:
    transport = ASGITransport(app=app_raising(error("Said plainly.")), raise_app_exceptions=False)
    async with AsyncClient(transport=transport, base_url="http://test") as c:
        r = await c.get("/v1/boom")
    assert (r.status_code, r.headers["content-type"]) == (status.value, PROBLEM_JSON)
    assert r.json() == {
        "type": f"about:blank#{code}",
        "title": status.phrase,
        "status": status.value,
        "detail": "Said plainly.",
    }
