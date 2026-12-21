"""The request guard (MA-75; docs/backend/auth-design.md §5.4): a route walker enumerates every state-changing route
`create_app()` builds and proves each refuses a wrong Origin (403 `origin_refused`) and a body that is not JSON (415
`unsupported_media`), and lets the exact Origin with JSON through. Every `/v1` response is `Cache-Control: no-store`.
The walker is proved to bite on a planted unguarded route, and to refuse a route kind it cannot read (lessons 16,
49)."""

import re
from collections.abc import Iterable
from typing import Any

import pytest
from fastapi import FastAPI, Response
from fastapi.routing import iter_route_contexts
from fastapi.testclient import TestClient
from starlette.routing import Mount, Route, WebSocketRoute

from mypaisa_agent.api import origin, problems
from mypaisa_agent.api.app import create_app
from mypaisa_agent.api.origin import RequestGuard
from mypaisa_agent.core.config import Settings
from tests.conftest import fake_container

WEB = "https://dashboard-dev.mypaisapp.com"
SETTINGS = Settings(environment="dev", version="0", web_origin=WEB)
WRITES = frozenset({"POST", "PUT", "PATCH", "DELETE"})
JSON = ("content-type", "application/json")

# The write routes §5.1 names, and the correction of a record's figure (MA-459, docs/backend/investments-design.md
# §9.2). The walker must find each, so it can never pass by seeing nothing (lesson 49).
CONTRACT_WRITES = frozenset({("PATCH", "/v1/records/x")}) | frozenset(
    ("POST", f"/v1/auth/{p}")
    for p in (
        "nonce",
        "google",
        "claims/peek",
        "passkey/options",
        "passkey",
        "passkey/register/options",
        "passkey/register",
        "sign-out",
    )
)

type Headers = list[tuple[str, str]]

WRONG_ORIGINS: dict[str, Headers] = {
    "missing": [],
    "null": [("origin", "null")],
    "empty": [("origin", "")],
    "a sibling subdomain": [("origin", "https://dev.mypaisapp.com")],
    "the parent domain": [("origin", "https://mypaisapp.com")],
    "a child of the origin": [("origin", f"https://evil.{WEB.removeprefix('https://')}")],
    "the origin as a prefix": [("origin", f"{WEB}.evil.example")],
    "plain http": [("origin", WEB.replace("https://", "http://"))],
    "the default port spelt out": [("origin", f"{WEB}:443")],
    "a trailing slash": [("origin", f"{WEB}/")],
    "another case": [("origin", WEB.upper())],
    "the right one and another": [("origin", WEB), ("origin", "https://evil.example")],
    "the right one twice": [("origin", WEB), ("origin", WEB)],
}

# Each as (headers beyond the exact Origin, the body): what an HTML form, a "simple" request or a near miss sends.
MULTIPART = b'--b\r\nContent-Disposition: form-data; name="everywhere"\r\n\r\ntrue\r\n--b--\r\n'
NOT_JSON: dict[str, tuple[Headers, bytes]] = {
    "a form": ([("content-type", "application/x-www-form-urlencoded")], b"everywhere=true"),
    "a multipart form": ([("content-type", "multipart/form-data; boundary=b")], MULTIPART),
    "text/plain": ([("content-type", "text/plain")], b"{}"),
    "no content type": ([], b"{}"),
    "a json suffix type": ([("content-type", "application/vnd.api+json")], b"{}"),
    "json with text after": ([("content-type", "application/json, text/plain")], b"{}"),
    "two content types": ([JSON, ("content-type", "text/plain")], b"{}"),
}


def concrete(path: str) -> str:
    """`path` with each parameter filled in, so a request reaches the route."""
    return re.sub(r"\{[^}:]+(?::(int|float))?[^}]*\}", lambda m: "1" if m.group(1) else "x", path)


def routes(app: FastAPI, methods: Iterable[str]) -> list[tuple[str, str]]:
    """Every (method, path) `app` serves for `methods`. A route kind the walker cannot read fails the walk, so a
    mounted app can never hide a write route from it."""
    wanted, found = frozenset(methods), list[tuple[str, str]]()
    for context in iter_route_contexts(app.routes):
        route = context.original_route
        if isinstance(route, WebSocketRoute):
            continue
        assert isinstance(route, Route), f"the walker reads no {type(route).__name__}: teach it, or it misses writes"
        path = context.path
        assert path is not None, route
        found += [(m, concrete(path)) for m in sorted((context.methods or set()) & wanted)]
    return found


def code_of(response: Any) -> str:  # starlette's TestClient answers httpx2's Response
    if response.headers.get("content-type") != problems.PROBLEM_JSON:
        return f"(not a problem: {response.headers.get('content-type')})"
    body: dict[str, object] = response.json()
    return str(body["type"]).removeprefix("about:blank#")


def faults(client: TestClient, method: str, path: str) -> list[str]:
    """What the guard fails to do for one write route: each wrong Origin refused 403, each body not JSON refused 415,
    and the exact Origin with JSON let through."""
    found: list[str] = []
    for name, headers in WRONG_ORIGINS.items():
        r = client.request(method, path, headers=[*headers, JSON], content=b"{}")
        if (r.status_code, code_of(r)) != (403, "origin_refused"):
            found.append(f"{method} {path}, Origin {name}: {r.status_code} {code_of(r)}")
    for name, (headers, body) in NOT_JSON.items():
        r = client.request(method, path, headers=[("origin", WEB), *headers], content=body)
        if (r.status_code, code_of(r)) != (415, "unsupported_media"):
            found.append(f"{method} {path}, {name}: {r.status_code} {code_of(r)}")
    r = client.request(method, path, headers=[("origin", WEB), JSON], content=b"{}")
    if code_of(r) in {"origin_refused", "unsupported_media"}:
        found.append(f"{method} {path}, the exact Origin with JSON: refused {code_of(r)}")
    return found


def planted(settings: Settings | None = SETTINGS) -> FastAPI:
    """An app with one write route and its problems, guarded when `settings` is given."""
    app = FastAPI()
    problems.install(app)

    @app.post("/v1/planted")
    async def write(body: dict[str, object]) -> dict[str, object]:
        return body

    @app.get("/v1/cached")
    async def cached(response: Response) -> dict[str, str]:
        response.headers["Cache-Control"] = "public, max-age=600"
        return {"cached": "yes"}

    @app.get("/elsewhere")
    async def elsewhere(response: Response) -> dict[str, str]:
        response.headers["Cache-Control"] = "public, max-age=600"
        return {"elsewhere": "yes"}

    if settings is not None:
        origin.install(app, settings)
    return app


def client_of(app: FastAPI) -> TestClient:
    return TestClient(app, base_url="https://dashboard-dev.mypaisapp.com", raise_server_exceptions=False)


# ---------- the shipped app ----------


def test_ma75_create_app_installs_the_request_guard_once() -> None:
    app = create_app(SETTINGS, fake_container())
    assert sum(m.cls is RequestGuard for m in app.user_middleware) == 1


def test_ma75_the_walker_sees_every_write_route_the_contract_names() -> None:
    walked = set(routes(create_app(SETTINGS, fake_container()), WRITES))
    assert walked >= CONTRACT_WRITES, sorted(CONTRACT_WRITES - walked)


def test_ma75_every_write_route_refuses_a_wrong_origin_and_a_body_not_json() -> None:
    app = create_app(SETTINGS, fake_container())
    writes = routes(app, WRITES)
    assert writes, "the walker found no write route"
    with client_of(app) as client:
        found = [fault for method, path in writes for fault in faults(client, method, path)]
    assert found == []


def test_ma75_every_v1_response_is_no_store_whatever_its_status() -> None:
    app = create_app(SETTINGS, fake_container())
    reads = [p for _, p in routes(app, {"GET"}) if p.startswith("/v1/")]
    assert "/v1/members" in reads
    with client_of(app) as client:
        answers = [client.get(p) for p in [*reads, "/v1/no-such-thing"]]
        answers += [client.put("/v1/members", headers=[("origin", WEB), JSON], content=b"{}")]  # 405
        answers += [client.post("/v1/members", content=b"{}")]  # refused by the guard
    statuses = {r.status_code for r in answers}
    assert {200, 401, 403, 404, 405} <= statuses, statuses
    assert [(str(r.request.url), r.headers.get_list("cache-control")) for r in answers] == [
        (str(r.request.url), ["no-store"]) for r in answers
    ]


# ---------- the guard, on a planted route ----------


def test_ma75_the_walker_finds_every_fault_on_an_unguarded_write_route() -> None:
    with client_of(planted(settings=None)) as client:
        found = faults(client, "POST", "/v1/planted")
    assert len(found) == len(WRONG_ORIGINS) + len(NOT_JSON), found


def test_ma75_the_walker_finds_no_fault_on_a_guarded_write_route() -> None:
    with client_of(planted()) as client:
        assert faults(client, "POST", "/v1/planted") == []


def test_ma75_the_walker_refuses_a_route_kind_it_cannot_read() -> None:
    app = planted()
    app.mount("/v1/mounted", planted(settings=None))
    with pytest.raises(AssertionError, match="the walker reads no Mount"):
        routes(app, WRITES)
    assert isinstance(app.routes[-1], Mount)


def test_ma75_the_origin_is_checked_before_the_body() -> None:
    with client_of(planted()) as client:
        r = client.post("/v1/planted", headers={"origin": "https://dev.mypaisapp.com"}, data={"a": "1"})
    assert (r.status_code, code_of(r)) == (403, "origin_refused")


@pytest.mark.parametrize("content_type", ["application/json", "application/json; charset=utf-8", "Application/JSON"])
def test_ma75_json_with_parameters_or_in_another_case_passes(content_type: str) -> None:
    with client_of(planted()) as client:
        r = client.post("/v1/planted", headers={"origin": WEB, "content-type": content_type}, content=b'{"a": 1}')
    assert (r.status_code, r.json()) == (200, {"a": 1})


@pytest.mark.parametrize("method", sorted(WRITES))
def test_ma75_with_no_web_origin_set_every_write_is_refused(method: str) -> None:
    app = planted(Settings(environment="dev", version="0"))
    with client_of(app) as client:
        for headers in ([], [("origin", WEB)], [("origin", "null")]):
            r = client.request(method, "/v1/planted", headers=[*headers, JSON], content=b"{}")
            assert (r.status_code, code_of(r)) == (403, "origin_refused"), (method, headers)


@pytest.mark.parametrize("method", ["GET", "HEAD", "OPTIONS"])
def test_ma75_a_read_needs_no_origin_and_no_body(method: str) -> None:
    with client_of(planted()) as client:
        r = client.request(method, "/v1/cached")
    assert r.status_code in {200, 405}  # the route's own answer: never the guard's 403 or 415


def test_ma75_a_route_s_own_cache_control_under_v1_is_replaced_by_no_store() -> None:
    with client_of(planted()) as client:
        r = client.get("/v1/cached")
    assert (r.status_code, r.headers.get_list("cache-control")) == (200, ["no-store"])


def test_ma75_a_response_outside_v1_keeps_its_own_cache_control() -> None:
    with client_of(planted()) as client:
        r = client.get("/elsewhere")
    assert r.headers.get_list("cache-control") == ["public, max-age=600"]


def test_ma75_the_guard_is_installed_once() -> None:
    with pytest.raises(RuntimeError, match="installed once"):
        origin.install(planted(), SETTINGS)
