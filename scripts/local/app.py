"""One local ASGI app: the real `create_app` with the stand-ins for what phase 1 builds, behind a loopback-only gate.

The routes speak the wire ARCHITECTURE §19.5 and §19.1 fix, so a door written against them meets MA-30 and MA-31
unchanged.

**Who is asking** (MA-417; docs/backend/auth-design.md §6.1 to §6.4). Home's, Assets' and the members' reads are the
real routes, answered by the real `CurrentMember`: the session cookie and `SessionGate`, with no override and no
header. The laptop signs in one of two ways, `MYPAISA_LOCAL_AUTH` (`local_settings`):

- **stub** (unset, it is stub), for tests and agents on household-v5 alone. `POST /v1/auth/local {member}` makes a
  real `SESSION#` item, `way: stub`, for a member of household-v5 and sets the plain-HTTP session cookie; it writes no
  audit row. The route answers only while the table's household says `seeded_from: household-v5`, read on every
  sign-in, so on any other table no stub sign-in answers 200. The app refuses to start on a table whose household
  is marked otherwise or not at all (the owner's, or one seeded before MA-417); a table with no household yet starts,
  so `stack.sh up` then `stack.sh seed` still works on a fresh volume, and its stub sign-in is a 401 until the seed has
  run. `run.py` refuses to start stub mode beside any AWS credential (§6.4 item 4); `Settings` refuses it beside any
  Cognito setting, and anywhere but `environment == "local"`.
- **cognito**, for people. There is no stub route (`/v1/auth/local` is a 404), and the app refuses to start unless
  Cognito's admin calls run as `mypaisa-dev-local-api` (`gateways/cognito.py`'s `CognitoAdmin.check_caller`, §6.2).

As the app starts, `refuse_to_start` runs first, then the shipped app's own start steps (the container's: the broker
key, the caller check), then the stand-ins' pipeline; a refusal stops the start, and uvicorn exits.

**Live mode outlasts its hour (MA-449, §6.2).** The local api role's credentials last an hour, and live mode builds
the app again on every reload, so a reload after the hour would fail the start on expired credentials alone. In live
mode, and in Cognito mode, a start whose one fault is `CREDENTIALS_EXPIRED` starts with sign-in waiting
(`start_or_wait`): the start steps are skipped, so the broker key stays unread and a new sign-in or a claim answers
that sign-in is unavailable (`SsmBrokerKey.mac`), while a member already signed in keeps working, since a session
lives in the stack's table and needs no AWS. The caller is still checked before any admin call
(`CognitoAdmin.ensure_user`). Every other refusal (another role, no admin calls, stub mode's) still stops the start,
and outside live mode expired credentials still do. `stack.sh auth` restarts the api with fresh credentials, live.

The chat's stand-ins (MA-198: `owner_arun`, `member_asha`, `viewer_guest`, no member of any household) keep their own
token for the stand-in chat api and stream alone, in stub mode alone: `POST /v1/auth/local` answers a stand-in with
`local.<id>`, sent back as `Authorization: Bearer` or the `mp_local_chat` cookie, and refused on a table whose
household is not household-v5's. No real route reads it: `Bearer local.akash` is a 401 on Home in both modes. In
Cognito mode the stand-in chat takes the member from the real session instead.

Every shortcut lives here, beside the local app, and never in `backend/src`, so no deployed image can be talked into
one (lesson 62).
"""

import asyncio
import json
import os
from collections.abc import AsyncGenerator, AsyncIterator, Awaitable, Callable, Mapping
from contextlib import AbstractAsyncContextManager, asynccontextmanager, nullcontext
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from typing import Annotated, Any, Final, Protocol
from zoneinfo import ZoneInfo

from fastapi import Cookie, Depends, FastAPI, Header, Query, Request, Response, status
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, Field

from local import config
from local.agents import Agent
from local.aws import Stack
from local.pipeline import Pipeline
from local.streamlog import StreamLog
from mypaisa_agent.api.app import create_app
from mypaisa_agent.api.container import Container, build_container
from mypaisa_agent.api.cookies import set_session
from mypaisa_agent.api.deps import CurrentMember
from mypaisa_agent.core.config import Settings
from mypaisa_agent.core.errors import SignInUnavailableError
from mypaisa_agent.domain.household import SeededFrom
from mypaisa_agent.domain.identity import Session, SessionWay
from mypaisa_agent.domain.members import ID_PATTERN
from mypaisa_agent.gateways.cognito import CREDENTIALS_EXPIRED, CognitoAdmin
from mypaisa_agent.identity.secrets import new_token, token_hash
from mypaisa_agent.registry import keys
from mypaisa_agent.registry.client import DynamoTable
from mypaisa_agent.registry.serde import number
from mypaisa_agent.registry.uow import SCHEMA, SCHEMA_VERSION, VERSION, timed_item
from mypaisa_agent.repositories.records import Clock, HouseholdRepository
from mypaisa_agent.repositories.system import SystemClock

CHAT_COOKIE = "mp_local_chat"  # the stand-ins' chat token alone (MA-198); never a member's session
TOKEN_PREFIX = "local."  # noqa: S105 - marks a stand-in's chat token, which is not a secret
STUB_LABEL: Final = "Stub sign-in on this laptop"  # a stub session's browser label (§5.2)
SIGN_IN_FIRST = "Sign in first."
BEARER = "Bearer "
PROBLEM_JSON = "application/problem+json"
RESEED = "stack.sh reset, stack.sh up, then stack.sh seed"


class LocalStartRefusedError(Exception):
    """The local app refuses to start in this mode, on this table or as this caller (§6.2, §6.4)."""


class SignIn(BaseModel):
    member: str = Field(pattern=ID_PATTERN)


class StandInSession(BaseModel):
    """A chat stand-in's token, for the stand-in chat api and stream alone (MA-198)."""

    token: str
    member: str
    role: str


class MemberSession(BaseModel):
    """A household-v5 member signed in by stub mode: the session is in its cookie, never in the body."""

    member: str
    role: str


class NewMessage(BaseModel):
    client_id: str = Field(min_length=1, max_length=128, pattern=r"^[A-Za-z0-9_-]+$")
    text: str = Field(min_length=1, max_length=4000)


class Accepted(BaseModel):
    client_id: str


def problem(code: str, title: str, http_status: int) -> JSONResponse:
    body = {"type": f"https://mypaisapp.com/problems#{code}", "title": title, "status": http_status, "detail": title}
    return JSONResponse(body, status_code=http_status, media_type=PROBLEM_JSON)


class UnauthorisedError(Exception):
    """No stub sign-in, or no stand-in's chat token, on the request."""


def member_from(token: str | None) -> str:
    """The chat stand-in a `local.<id>` token names; anything else is an `UnauthorisedError`."""
    member = (token or "").removeprefix(TOKEN_PREFIX)
    if not (token or "").startswith(TOKEN_PREFIX) or member not in config.MEMBERS:
        raise UnauthorisedError
    return member


# ---------- the two modes (§6.1) ----------


def local_settings() -> Settings:
    """The local app's settings, from `MYPAISA_LOCAL_AUTH` (stub when unset) and the rest of the environment.

    Stub mode: the plain-HTTP session cookie, the web app on `config.STUB_ORIGIN` unless `MYPAISA_WEB_ORIGIN` names
    another, and no Cognito setting. Cognito mode: the laptop's HTTPS host as the origin and the passkeys' relying
    party, and the laptop pool's public ids from `config`; a `LocalStartRefusedError` while any is not set there.
    `MYPAISA_ENVIRONMENT` is read as it is set, so `Settings` refuses either mode anywhere but local (planted test
    5)."""
    mode = os.environ.get(config.LOCAL_AUTH) or config.STUB
    if mode != config.COGNITO:
        stub: dict[str, Any] = {"table_name": config.TABLE, "local_auth": mode, "session_cookie_secure": False}
        if not os.environ.get("MYPAISA_WEB_ORIGIN"):
            stub["web_origin"] = config.STUB_ORIGIN
        return Settings(**stub)
    ids: dict[str, Any] = {
        "cognito_pool_id": config.LOCAL_POOL_ID,
        "cognito_web_client_id": config.LOCAL_WEB_CLIENT_ID,
        "google_web_client_id": config.GOOGLE_WEB_CLIENT_ID,
    }
    missing = sorted(name for name, value in ids.items() if value is None)
    if missing:
        msg = (
            f"Cognito mode needs the laptop pool's public ids in scripts/local/config.py, and {', '.join(missing)} "
            "is not set there yet (dev's Terraform output cognito_pools; Google's web client is MA-143's)"
        )
        raise LocalStartRefusedError(msg)
    return Settings(
        table_name=config.TABLE,
        local_auth=config.COGNITO,
        web_origin=config.LAPTOP_ORIGIN,
        passkey_rp_id=config.LAPTOP_HOST,
        broker_key_param=config.LOCAL_BROKER_KEY_PARAM,
        session_cookie_secure=True,
        **ids,
    )


def credential_variables(environ: Mapping[str, str]) -> list[str]:
    """The AWS credential variables set in `environ`, by name; never a value (§6.4 item 4)."""
    return [name for name in config.AWS_CREDENTIAL_VARIABLES if environ.get(name)]


async def stub_refusal(household: HouseholdRepository) -> str | None:
    """Why stub mode may not run on this table, or `None` (§6.4 item 2). The household's `seeded_from` must be
    household-v5; one marked `owner`, or marked not at all (seeded before MA-417), refuses. A table with no household
    yet is fresh: nothing in it can be signed in to, so it is no refusal."""
    settings = await household.get(config.PORTFOLIO)
    if settings is None or settings.seeded_from is SeededFrom.HOUSEHOLD_V5:
        return None
    if settings.seeded_from is None:
        return f"this table's household carries no seed marker (it was seeded before MA-417): reseed it, {RESEED}"
    return "this table's household is the owner's: stub mode runs on household-v5's database alone"


async def household_v5(household: HouseholdRepository) -> bool:
    """Whether this table's household says it was seeded from household-v5: the only one a stub sign-in answers."""
    settings = await household.get(config.PORTFOLIO)
    return settings is not None and settings.seeded_from is SeededFrom.HOUSEHOLD_V5


SIGN_IN_WAITS: Final = (
    "dev's credentials have expired: members signed in keep working; a new sign-in or a claim waits for "
    "stack.sh auth (auth-design §6.2)."
)


async def start_or_wait(settings: Settings, container: Container, *, live: bool) -> bool:
    """Run `refuse_to_start` and, in live mode, the container's own start steps (the broker key, the caller check;
    each runs once, so the shipped lifespan's second call reads nothing). True when the start goes on with sign-in
    waiting: live mode, Cognito mode, and the one fault expired credentials (MA-449). Any other refusal is raised."""
    try:
        await refuse_to_start(settings, container)
        if live and settings.local_auth == config.COGNITO:
            for step in container.on_start:
                await step()
    except (LocalStartRefusedError, SignInUnavailableError) as error:
        if live and settings.local_auth == config.COGNITO and str(error) == CREDENTIALS_EXPIRED:
            return True
        raise
    return False


async def refuse_to_start(settings: Settings, container: Container) -> None:
    """Run before the app answers anything: stub mode on a table it may not use, or Cognito mode as a caller other
    than `mypaisa-dev-local-api`, is a `LocalStartRefusedError` (§6.2, §6.4)."""
    if settings.local_auth == config.COGNITO:
        admin = container.identity_admin
        if not isinstance(admin, CognitoAdmin):
            msg = "Cognito mode makes Cognito's admin calls, and this app has none to make them with"
            raise LocalStartRefusedError(msg)
        try:
            await admin.check_caller()
        except SignInUnavailableError as e:
            raise LocalStartRefusedError(str(e)) from e
        return
    reason = await stub_refusal(container.household)
    if reason is not None:
        msg = f"stub mode refuses to start: {reason}"
        raise LocalStartRefusedError(msg)


# ---------- stub sessions (§6.4): a real SESSION# item, written with no audit row ----------


class StubSessions(Protocol):
    async def put(self, session: Session) -> None:
        """Keep `session` as a new `SESSION#<hash>` item, as the registry's sign-in writes one."""
        ...


class DynamoStubSessions:
    """The stub's sessions in the stack's table: the item `registry/uow.py` writes for a sign-in, its deadline as the
    TTL's seconds and exact microseconds, at this code's `schema_version` and version 1, new only.
    `registry/identity.py` reads it back as any other session."""

    __slots__ = ("_table",)

    def __init__(self, table: DynamoTable) -> None:
        self._table = table

    async def put(self, session: Session) -> None:
        item = {
            **timed_item(session, keys.session_key(session.session_hash)),
            SCHEMA: number(SCHEMA_VERSION),
            VERSION: number(1),
        }
        await self._table.put(item, condition="attribute_not_exists(#pk)", names={"#pk": "pk"})


def stub_session(settings: Settings, clock: Clock, member_id: str) -> tuple[str, Session]:
    """A new session for a household-v5 member: its value S, for the cookie, and the session kept under S's hash."""
    token = new_token()
    now = clock.now()
    session = Session(
        session_hash=token_hash(token),
        portfolio_id=config.PORTFOLIO,
        member_id=member_id,
        way=SessionWay.STUB,
        created_at=now,
        last_seen_at=now,
        idle_until=now + timedelta(days=settings.session_idle_days),
        expires_at=now + timedelta(days=settings.session_days),
        label=STUB_LABEL,
    )
    return token, session


# ---------- the household's day (MA-388, S6) ----------


@dataclass(frozen=True)
class DayClock:
    """The household's day pinned (MYPAISA_LOCAL_TODAY, S6): noon in London on `day`, every time it is asked."""

    day: date

    def now(self) -> datetime:
        return datetime.combine(self.day, time(12), tzinfo=ZoneInfo("Europe/London")).astimezone(UTC)


def local_clock() -> Clock:
    """The pinned day's clock when MYPAISA_LOCAL_TODAY is set, else the system's."""
    day = config.local_today()
    return SystemClock() if day is None else DayClock(day)


def local_container(stack: Stack, settings: Settings) -> Container:
    """The real container over the stack's DynamoDB and its table, with the local clock."""
    return build_container(settings, dynamodb=stack.dynamodb, clock=local_clock())


@dataclass(frozen=True)
class Parts:
    log: StreamLog
    pipeline: Pipeline
    pacing: config.Pacing


def frame(event: str, data: dict[str, Any], event_id: int | None = None) -> str:
    head = f"id: {event_id}\n" if event_id is not None else ""
    return f"{head}event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


async def stream_events(parts: Parts, member: str, after: int) -> AsyncIterator[str]:
    """§19.5 in order: what the log holds after the door's last event, then each turn's words as they arrive."""
    log, pacing = parts.log, parts.pacing
    yield "retry: 2000\n\n"
    last = after
    if last > await asyncio.to_thread(log.head, member):
        yield frame("resync", {})
        last = 0
    sent = ""
    loop = asyncio.get_running_loop()
    started = beat = loop.time()
    while loop.time() - started < pacing.max_stream_s:
        for event in await asyncio.to_thread(log.after, member, last):
            last = event.seq
            sent = ""
            yield frame(event.kind, event.data, event.seq)
        live = await asyncio.to_thread(log.live, member)
        if live and live.text.startswith(sent) and live.text != sent:
            yield frame("delta", {"turn_id": live.turn_id, "text": live.text[len(sent) :]})
            sent = live.text
        if loop.time() - beat >= pacing.heartbeat_s:
            beat = loop.time()
            yield ": heartbeat\n\n"
        await asyncio.sleep(pacing.active_poll_s if live else pacing.idle_poll_s)
    yield "retry: 0\n\n"


def resume_point(after: int | None, last_event_id: str | None) -> int:
    if last_event_id is not None and last_event_id.isdecimal():
        return int(last_event_id)
    return after or 0


def chat_member_for(settings: Settings, container: Container) -> Callable[..., Awaitable[str]]:
    """Who the stand-in chat api and stream speak for. Stub mode: a stand-in's `local.<id>` token, from the
    `Authorization: Bearer` header if there is one, else the chat cookie, refused on a table whose household is not
    household-v5's. Cognito mode: the member of the real session, and no token at all."""
    if settings.local_auth == config.COGNITO:

        async def session_member(principal: CurrentMember) -> str:
            return principal.member_id

        return session_member

    async def stand_in(
        authorization: Annotated[str | None, Header()] = None,
        chat: Annotated[str | None, Cookie(alias=CHAT_COOKIE)] = None,
    ) -> str:
        member = member_from(authorization.removeprefix(BEARER) if authorization else chat)
        if await stub_refusal(container.household) is not None:
            raise UnauthorisedError
        return member

    return stand_in


def create_local_app(  # noqa: PLR0913 - the stack, the agent and what a test passes in their place
    stack: Stack,
    agent: Agent,
    pacing: config.Pacing | None = None,
    container: Container | None = None,
    *,
    settings: Settings | None = None,
    sessions: StubSessions | None = None,
    live: bool = False,
) -> FastAPI:
    """The real app with the stand-ins, in the mode `settings` (else `local_settings()`) names. Its reads go through
    `container` (a test passes fakes), else the real one over the stack's DynamoDB; stub sessions through `sessions`,
    else the stack's table. `live` is live mode's (MA-448), where expired credentials start with sign-in waiting
    (MA-449)."""
    settings = settings or local_settings()
    pacing = pacing or config.Pacing()
    log = StreamLog(stack)
    parts = Parts(log=log, pipeline=Pipeline(stack, log, agent, pacing), pacing=pacing)
    container = container or local_container(stack, settings)
    app = create_app(settings, container)
    chat_member = chat_member_for(settings, container)

    shipped = app.router.lifespan_context  # the container's own start steps (the broker key, the caller check)

    @asynccontextmanager
    async def lifespan(started: FastAPI) -> AsyncGenerator[None]:
        waiting = await start_or_wait(settings, container, live=live)
        if waiting:
            print(f"local stack: {SIGN_IN_WAITS}", flush=True)  # noqa: T201 - the owner reads it in stack.sh logs
        steps: AbstractAsyncContextManager[object] = nullcontext() if waiting else shipped(started)
        async with steps:
            task = asyncio.create_task(parts.pipeline.run())
            yield
            task.cancel()

    app.router.lifespan_context = lifespan

    @app.middleware("http")
    async def loopback_only(request: Request, call_next: Callable[[Request], Awaitable[Response]]) -> Response:
        """Answers only this machine, by peer and by Host, so a page elsewhere cannot rebind its way in."""
        peer = request.client.host if request.client else None
        host = request.url.hostname
        allowed = config.is_loopback(host) or (settings.local_auth == config.COGNITO and host == config.LAPTOP_HOST)
        if not config.peer_allowed(peer) or not allowed:
            return problem("forbidden", "The local stack answers only on this machine.", status.HTTP_403_FORBIDDEN)
        return await call_next(request)

    @app.exception_handler(UnauthorisedError)
    async def unauthorised(_: Request, __: Exception) -> JSONResponse:
        return problem("unauthorised", SIGN_IN_FIRST, status.HTTP_401_UNAUTHORIZED)

    if settings.local_auth != config.COGNITO:
        stub_store = sessions or DynamoStubSessions(DynamoTable(stack.dynamodb, config.TABLE))
        add_stub_sign_in(app, settings, container, stub_store)

    @app.post("/v1/chat/messages", status_code=status.HTTP_202_ACCEPTED, tags=["local"])
    async def post_message(body: NewMessage, member: Annotated[str, Depends(chat_member)]) -> Accepted:
        await asyncio.to_thread(parts.pipeline.accept, member, body.client_id, body.text)
        return Accepted(client_id=body.client_id)

    @app.get("/v1/stream", tags=["local"])
    async def stream(
        member: Annotated[str, Depends(chat_member)],
        after: Annotated[int | None, Query(ge=0)] = None,
        last_event_id: Annotated[str | None, Header()] = None,
    ) -> StreamingResponse:
        return StreamingResponse(
            stream_events(parts, member, resume_point(after, last_event_id)),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
        )

    return app


def add_stub_sign_in(app: FastAPI, settings: Settings, container: Container, sessions: StubSessions) -> None:
    """`POST /v1/auth/local` (stub mode alone, §6.4): a chat stand-in gets its chat token; a member of household-v5
    gets a real stub session and its cookie, only while the table's household says household-v5. No audit row."""

    @app.post("/v1/auth/local", tags=["local"])
    async def sign_in(body: SignIn, response: Response) -> StandInSession | MemberSession:
        role = config.MEMBERS.get(body.member)
        if role is not None:
            if await stub_refusal(container.household) is not None:
                raise UnauthorisedError
            token = f"{TOKEN_PREFIX}{body.member}"
            response.set_cookie(CHAT_COOKIE, token, httponly=True, samesite="strict")
            return StandInSession(token=token, member=body.member, role=role)
        if not await household_v5(container.household):
            raise UnauthorisedError
        member = await container.members.get(config.PORTFOLIO, body.member)
        if member is None:
            raise UnauthorisedError
        token, session = stub_session(settings, container.clock, member.member_id)
        await sessions.put(session)
        set_session(response, settings, token)
        return MemberSession(member=member.member_id, role=member.role.value)
