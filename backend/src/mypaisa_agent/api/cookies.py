"""Every cookie the api reads or sets (MA-75, MA-185; docs/backend/auth-design.md §5.3). No other module names a
cookie: the routers and `api/deps.py` go through these helpers.

Two cookies, each named by `Settings.session_cookie_secure`. Secure (dev, prod, and the laptop over HTTPS):

- the session, S: `__Host-mp_session`, `Secure; HttpOnly; SameSite=Strict; Path=/`, for `session_days`;
- the pre-auth id, P: `__Host-mp_pre`, the same, for the 10 minutes a nonce or challenge lives (`PREAUTH_FOR`).

Over plain HTTP (stub mode on `http://localhost:5173` alone) they are `mp_session` and `mp_pre`, without `Secure`.

Only the configured name is read: over HTTPS a plain `mp_session`, which a sibling subdomain could set on the parent
domain, is never taken for the session. `Settings` refuses plain-HTTP cookies anywhere but `environment == "local"`.
A value set is what `identity/secrets.py`'s `new_token` makes (32 random bytes as 43 characters of unpadded
base64url); anything else is a `ValueError`, so a cookie is never written with a value it cannot carry as is."""

import re
from typing import Final

from fastapi import Request, Response

from mypaisa_agent.core.config import Settings
from mypaisa_agent.domain.identity import PREAUTH_FOR

HOST_PREFIX: Final = "__Host-"  # Secure, Path=/ and no Domain: no subdomain can set or shadow it
SESSION: Final = "mp_session"
PRE: Final = "mp_pre"
SECONDS_A_DAY: Final = 86_400
_TOKEN: Final = re.compile(r"[A-Za-z0-9_-]{43}")


def session_name(settings: Settings) -> str:
    """The session cookie's name: `__Host-mp_session`, or `mp_session` over plain HTTP on the laptop."""
    return _named(SESSION, settings)


def pre_name(settings: Settings) -> str:
    """The pre-auth cookie's name: `__Host-mp_pre`, or `mp_pre` over plain HTTP on the laptop."""
    return _named(PRE, settings)


def read_session(request: Request, settings: Settings) -> str | None:
    """The session cookie's value as it travelled, or `None` when the request carries none (or an empty one)."""
    return request.cookies.get(session_name(settings)) or None


def set_session(response: Response, settings: Settings, token: str) -> None:
    """Set the session cookie to `token` (S), for `session_days`, the session's absolute life."""
    _set(response, session_name(settings), settings, _token(token), max_age=settings.session_days * SECONDS_A_DAY)


def clear_session(response: Response, settings: Settings) -> None:
    """Clear the session cookie: an empty value with `Max-Age=0` and the attributes it was set with (§3.6)."""
    _set(response, session_name(settings), settings, "", max_age=0)


def read_pre(request: Request, settings: Settings) -> str | None:
    """The pre-auth cookie's value as it travelled, or `None` when the request carries none (or an empty one)."""
    return request.cookies.get(pre_name(settings)) or None


def set_pre(response: Response, settings: Settings, token: str) -> None:
    """Set the pre-auth cookie to `token` (P), for the 10 minutes a nonce or a challenge lives."""
    _set(response, pre_name(settings), settings, _token(token), max_age=int(PREAUTH_FOR.total_seconds()))


def clear_pre(response: Response, settings: Settings) -> None:
    """Clear the pre-auth cookie, as a sign-in that used it does (§5.1)."""
    _set(response, pre_name(settings), settings, "", max_age=0)


def _named(name: str, settings: Settings) -> str:
    return f"{HOST_PREFIX}{name}" if settings.session_cookie_secure else name


def _token(value: str) -> str:
    if not _TOKEN.fullmatch(value):
        msg = "a cookie carries a token as identity/secrets.py makes it: 43 characters of unpadded base64url"
        raise ValueError(msg)
    return value


def _set(response: Response, name: str, settings: Settings, value: str, *, max_age: int) -> None:
    response.set_cookie(
        name,
        value,
        max_age=max_age,
        path="/",
        secure=settings.session_cookie_secure,
        httponly=True,
        samesite="strict",
    )
