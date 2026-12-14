"""Signing in and out (MA-185, MA-172's web part, MA-416; docs/backend/auth-design.md §5.1, the contract). Each route
parses its body, calls `services/auth.py`'s `SignInService` once, sets or clears its cookies through `api/cookies.py`
and shapes the answer. Every POST passes `api/origin.py`'s exact-Origin and JSON checks first.

The sign-in routes need no session; adding a passkey needs one (`CurrentMember`), made in the last 10 minutes; signing
out takes one if there is one, and always answers 204 with the session cookie cleared. With no Cognito broker here,
every route that starts or ends a sign-in answers 503 `sign_in_unavailable`. There is no stub route: the laptop's stub
mode mounts its own, beside the local app, never here (lesson 62, §6.4)."""

from typing import Annotated, Any

from fastapi import APIRouter, Depends, Request, Response, status

from mypaisa_agent.api import cookies
from mypaisa_agent.api.deps import ContainerDep, CurrentMember, SettingsDep
from mypaisa_agent.api.schemas.auth import (
    AuthConfig,
    ClaimPeekIn,
    ClaimPeekOut,
    CreationOptions,
    CredentialIn,
    EmptyIn,
    GoogleIn,
    NonceIn,
    NonceOut,
    PasskeysOut,
    RequestOptions,
    SignedInOut,
    SignOutIn,
    auth_config,
    claim_peek_out,
    signed_in_out,
)
from mypaisa_agent.repositories.system import RandomIds
from mypaisa_agent.services.auth import SignInService
from mypaisa_agent.services.records import RecordWriteService

router = APIRouter(prefix="/v1/auth", tags=["auth"])

type Answers = dict[int | str, dict[str, Any]]


def get_sign_in_service(settings: SettingsDep, c: ContainerDep) -> SignInService:
    writes = RecordWriteService(
        kinds=c.kinds, records=c.records, members=c.members, uow=c.uow, clock=c.clock, ids=RandomIds()
    )
    return SignInService(
        settings=settings,
        identities=c.identities,
        preauth=c.preauth,
        sessions=c.sessions,
        passkeys=c.passkeys,
        claims=c.claims,
        members=c.members,
        writes=writes,
        google_keys=c.google_keys,
        broker=c.broker,
        broker_key=c.broker_key,
        identity_admin=c.identity_admin,
        clock=c.clock,
    )


SignInServiceDep = Annotated[SignInService, Depends(get_sign_in_service)]


def _user_agent(request: Request) -> str | None:
    return request.headers.get("user-agent")


UNAVAILABLE: Answers = {
    status.HTTP_503_SERVICE_UNAVAILABLE: {
        "description": "Sign-in is not set up here, or cannot reach Cognito or Google just now (sign_in_unavailable)"
    }
}
ORIGIN = "Not from MyPaisa's own page (origin_refused)"
WRITE_REFUSED: Answers = {
    status.HTTP_403_FORBIDDEN: {"description": ORIGIN},
    status.HTTP_415_UNSUPPORTED_MEDIA_TYPE: {"description": "Not sent as application/json (unsupported_media)"},
}
PAUSED_TOO: Answers = {status.HTTP_403_FORBIDDEN: {"description": f"{ORIGIN}, or a paused member (paused)"}}
SIGNED_IN_REFUSED: Answers = {
    status.HTTP_401_UNAUTHORIZED: {
        "description": "The proof does not hold (proof_refused), or the account or "
        "passkey is linked to no one here (not_linked)"
    },
    **WRITE_REFUSED,
    **PAUSED_TOO,
    **UNAVAILABLE,
}
WRONG_ACCOUNT: Answers = {
    status.HTTP_403_FORBIDDEN: {
        "description": f"{ORIGIN}, a paused member (paused), or, for a claim, a Google account the link was not "
        "made for (claim_wrong_account)"
    }
}
CLAIM_REFUSED: Answers = {
    status.HTTP_404_NOT_FOUND: {"description": "No claim link has that token (claim_unknown)"},
    status.HTTP_409_CONFLICT: {
        "description": "The Google account holds another member here (already_linked), or "
        "the member is linked already (member_already_linked)"
    },
    status.HTTP_410_GONE: {"description": "The claim link was used (claim_used) or has expired (claim_expired)"},
}
SESSION_NEEDED: Answers = {
    status.HTTP_401_UNAUTHORIZED: {
        "description": "No session (unauthenticated), one that has ended "
        "(session_ended), or one older than 10 minutes (sign_in_again)"
    },
}


@router.get("/config", summary="The ways to sign in here, and Google's web client id", responses={**UNAVAILABLE})
async def config(service: SignInServiceDep) -> AuthConfig:
    return auth_config(service.setup())


@router.post(
    "/nonce",
    summary="A nonce for Google's button, kept against this browser's pre-auth cookie",
    responses={
        status.HTTP_400_BAD_REQUEST: {"description": "A purpose that is not google_sign_in or claim (invalid)"},
        **WRITE_REFUSED,
        **UNAVAILABLE,
    },
)
async def nonce(body: NonceIn, response: Response, settings: SettingsDep, service: SignInServiceDep) -> NonceOut:
    issued = await service.nonce(body.purpose)
    cookies.set_pre(response, settings, issued.pre_id)
    return NonceOut(nonce=issued.nonce)


@router.post(
    "/google",
    summary="Sign in with Google's ID token, or redeem a claim link with it",
    responses={**SIGNED_IN_REFUSED, **CLAIM_REFUSED, **WRONG_ACCOUNT},
)
async def google(
    body: GoogleIn, request: Request, response: Response, settings: SettingsDep, service: SignInServiceDep
) -> SignedInOut:
    signed = await service.google(
        body.id_token,
        pre_id=cookies.read_pre(request, settings),
        claim_token=body.claim,
        user_agent=_user_agent(request),
    )
    cookies.set_session(response, settings, signed.session_token)
    cookies.clear_pre(response, settings)
    return signed_in_out(signed.member)


@router.post(
    "/claims/peek",
    summary="Whose a claim link is, before signing in with it",
    responses={
        status.HTTP_404_NOT_FOUND: CLAIM_REFUSED[status.HTTP_404_NOT_FOUND],
        status.HTTP_410_GONE: CLAIM_REFUSED[status.HTTP_410_GONE],
        **WRITE_REFUSED,
        **UNAVAILABLE,
    },
)
async def peek_claim(body: ClaimPeekIn, service: SignInServiceDep) -> ClaimPeekOut:
    return claim_peek_out(await service.peek(body.token))


@router.post(
    "/passkey/options",
    summary="Options for signing in with a passkey, kept against this browser's pre-auth cookie",
    responses={**WRITE_REFUSED, **UNAVAILABLE},
)
async def passkey_options(
    _body: EmptyIn, response: Response, settings: SettingsDep, service: SignInServiceDep
) -> RequestOptions:
    issued = await service.passkey_options()
    cookies.set_pre(response, settings, issued.pre_id)
    return RequestOptions.model_validate(issued.options)


@router.post("/passkey", summary="Sign in with a passkey", responses={**SIGNED_IN_REFUSED})
async def passkey(
    body: CredentialIn, request: Request, response: Response, settings: SettingsDep, service: SignInServiceDep
) -> SignedInOut:
    signed = await service.passkey(
        body.credential, pre_id=cookies.read_pre(request, settings), user_agent=_user_agent(request)
    )
    cookies.set_session(response, settings, signed.session_token)
    cookies.clear_pre(response, settings)
    return signed_in_out(signed.member)


@router.post(
    "/passkey/register/options",
    summary="Options for adding a passkey, for a member signed in in the last 10 minutes",
    responses={**SESSION_NEEDED, **WRITE_REFUSED, **PAUSED_TOO, **UNAVAILABLE},
)
async def register_options(
    _body: EmptyIn,
    member: CurrentMember,
    request: Request,
    response: Response,
    settings: SettingsDep,
    service: SignInServiceDep,
) -> CreationOptions:
    issued = await service.register_options(member, cookies.read_session(request, settings))
    cookies.set_pre(response, settings, issued.pre_id)
    return CreationOptions.model_validate(issued.options)


@router.post(
    "/passkey/register",
    status_code=status.HTTP_201_CREATED,
    summary="Add the passkey the browser made",
    responses={
        status.HTTP_400_BAD_REQUEST: {"description": "The new passkey does not hold (proof_refused)"},
        status.HTTP_409_CONFLICT: {"description": "That passkey is registered already (passkey_known)"},
        **SESSION_NEEDED,
        **WRITE_REFUSED,
        **PAUSED_TOO,
        **UNAVAILABLE,
    },
)
async def register(  # noqa: PLR0913, PLR0917 - FastAPI's dependencies, each one parameter
    body: CredentialIn,
    member: CurrentMember,
    request: Request,
    response: Response,
    settings: SettingsDep,
    service: SignInServiceDep,
) -> PasskeysOut:
    count = await service.register(
        member, cookies.read_session(request, settings), body.credential, pre_id=cookies.read_pre(request, settings)
    )
    cookies.clear_pre(response, settings)
    return PasskeysOut(passkeys=count)


@router.post(
    "/sign-out",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Sign out of this browser, or everywhere; always 204, with the session cookie cleared",
    responses={**WRITE_REFUSED},
)
async def sign_out(body: SignOutIn, request: Request, settings: SettingsDep, service: SignInServiceDep) -> Response:
    await service.sign_out(cookies.read_session(request, settings), everywhere=body.everywhere)
    answer = Response(status_code=status.HTTP_204_NO_CONTENT)
    cookies.clear_session(answer, settings)
    return answer
