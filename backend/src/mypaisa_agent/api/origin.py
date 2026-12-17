"""The request guard every request passes (MA-75; docs/backend/auth-design.md §5.4).

`install(app, settings)` puts it on an app, once (`api/app.py` calls it). It does three things:

- **The exact Origin.** A `POST`, `PUT`, `PATCH` or `DELETE`, on any path, whose `Origin` is not exactly
  `settings.web_origin` is refused with 403 `origin_refused`: a missing Origin, `null`, a sibling or parent domain,
  another scheme or port, a trailing slash, another case, and two Origin headers included. With no `web_origin` set,
  every such request is refused.
- **JSON only.** Such a request whose one `Content-Type` is not `application/json` (parameters such as `charset` aside)
  is refused with 415 `unsupported_media`, so no HTML form can send one. The Origin is checked first. Neither check
  reads the body.
- **No caching.** Every response under `/v1` carries `Cache-Control: no-store`, a refusal included, replacing any
  value a route set.

With the session cookie's `SameSite=Strict`, these are why no CSRF token is needed (§5.4). The guard is a plain ASGI
middleware, so its refusals are written here as problems (RFC 9457, `api/problems.py`) rather than raised.

`install` also registers the answer to `SessionEndedError` (§3.5 step 2): the same problem `api/problems.py` writes,
with the session cookie cleared (`api/cookies.py`), whichever route raised it."""

from collections.abc import Awaitable, Callable
from http import HTTPStatus
from typing import Final

from fastapi import FastAPI, Request, Response
from starlette.datastructures import MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from mypaisa_agent.api import cookies, problems
from mypaisa_agent.core.config import Settings
from mypaisa_agent.core.errors import OriginRefusedError, SessionEndedError, UnsupportedMediaError

WRITES: Final = frozenset({"POST", "PUT", "PATCH", "DELETE"})
JSON: Final = b"application/json"
NO_STORE: Final = "no-store"
VERSIONED: Final = "/v1"
ORIGIN_REFUSED: Final = "A change is taken only from MyPaisa's own page."
NOT_JSON: Final = "A change is sent as application/json."

type ExceptionHandler = Callable[[Request, Exception], Awaitable[Response]]


class RequestGuard:
    """The ASGI middleware `install` adds: the Origin and JSON checks on every write, and `no-store` under `/v1`."""

    def __init__(self, app: ASGIApp, *, web_origin: str | None) -> None:
        self.app = app
        self._origin = None if web_origin is None else web_origin.encode("latin-1")

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        if versioned(scope["path"]):
            send = no_store(send)
        refusal = self._refusal(scope)
        if refusal is not None:
            await refusal(scope, receive, send)
            return
        await self.app(scope, receive, send)

    def _refusal(self, scope: Scope) -> Response | None:
        if scope["method"] not in WRITES:
            return None
        headers: list[tuple[bytes, bytes]] = scope["headers"]
        origins = [value for name, value in headers if name == b"origin"]
        if self._origin is None or origins != [self._origin]:
            return problems.problem(HTTPStatus.FORBIDDEN, OriginRefusedError.code, ORIGIN_REFUSED)
        types = [value for name, value in headers if name == b"content-type"]
        if len(types) != 1 or types[0].split(b";", 1)[0].strip().lower() != JSON:
            return problems.problem(HTTPStatus.UNSUPPORTED_MEDIA_TYPE, UnsupportedMediaError.code, NOT_JSON)
        return None


def install(app: FastAPI, settings: Settings) -> None:
    """Put the request guard on `app` and register the session-ended answer. A second install is a `RuntimeError`."""
    if any(m.cls is RequestGuard for m in app.user_middleware):
        msg = "the request guard is installed once"
        raise RuntimeError(msg)
    app.add_middleware(RequestGuard, web_origin=settings.web_origin)
    app.add_exception_handler(SessionEndedError, _ending_session(settings))


def versioned(path: str) -> bool:
    """Whether `path` is under `/v1`."""
    return path == VERSIONED or path.startswith(f"{VERSIONED}/")


def no_store(send: Send) -> Send:
    """`send`, with `Cache-Control: no-store` set on the answer's start, replacing any value. `api/middleware.py`'s
    outermost layer uses it too, for the answers made outside this guard (Starlette's own 500)."""

    async def sending(message: Message) -> None:
        if message["type"] == "http.response.start":
            MutableHeaders(scope=message)["Cache-Control"] = NO_STORE
        await send(message)

    return sending


def _ending_session(settings: Settings) -> ExceptionHandler:
    async def on_session_ended(request: Request, exc: Exception) -> Response:
        response = await problems.on_mypaisa_error(request, exc)
        cookies.clear_session(response, settings)
        return response

    return on_session_ended
