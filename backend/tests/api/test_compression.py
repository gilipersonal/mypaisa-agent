"""MA-478: a larger read goes gzipped to a caller that takes it, and nothing else is touched: not a small answer, a
stream, a write, a problem, an answer that sets a cookie or anything under `/v1/auth` (`api/middleware.py`,
`Compression`). Through the api's Lambda handler the gzipped body is the base64 API Gateway turns back into bytes,
which it does only while the REST API's binary media types are `*/*` (`infra/modules/mypaisa/api.tf`).

BREACH reads a secret from the length of an answer that compresses it beside text the attacker chose. So a read that is
compressed never repeats its caller's text: `free_text` lists the ones that could, and there are none. The one answer
that repeats an id, a sheet that is not there, holds no figure and is too small to be compressed."""

import asyncio
import base64
import gzip
import json
import re
from collections.abc import AsyncIterator, Iterator
from pathlib import Path
from types import SimpleNamespace
from typing import Any, cast

import pytest
from fastapi import APIRouter, FastAPI, Response
from fastapi.responses import JSONResponse, StreamingResponse
from fastapi.testclient import TestClient
from mangum.types import LambdaContext

from mypaisa_agent.api.app import create_app
from mypaisa_agent.api.container import Container
from mypaisa_agent.api.deps import get_current_member
from mypaisa_agent.api.middleware import COMPRESS_FROM
from mypaisa_agent.core.config import Settings
from mypaisa_agent.domain.members import Principal
from mypaisa_agent.handlers import api as api_handler
from tests.conftest import fake_container
from tests.fakes import FakeStore, TickingClock
from tests.golden.seeded import app_for, asking, container, seeded
from tests.seedkit import PORTFOLIO

WEB = "https://dashboard-dev.mypaisapp.com"
DEV = Settings(environment="dev", version="0.0.0-test", web_origin=WEB)
BROWSER = "gzip, deflate, br, zstd"
WRITE = {"Origin": WEB, "Content-Type": "application/json"}
LARGE = {"words": "made up " * COMPRESS_FROM}
CANARY = "a-callers-own-text".ljust(128, "x")  # the longest id a read takes (`ID_PATTERN`)
CONTEXT = cast("LambdaContext", SimpleNamespace(aws_request_id="0b2c7b0e-1111-2222-3333-444455556666"))
API_TF = Path(__file__).parents[3] / "infra/modules/mypaisa/api.tf"

# The parameters a read may take beside a closed list of words: ids, never sent back in a compressed answer
# (`test_ma478_ac3_no_compressed_read_sends_its_callers_text_back`).
IDS = {"view", "record_id"}


@pytest.fixture(scope="module")
def world() -> tuple[FakeStore, TickingClock]:
    return seeded()


def planted() -> FastAPI:
    """The shipped app with routes of a test's own, every answer larger than `COMPRESS_FROM` unless it says so."""
    app = create_app(DEV, fake_container())
    body = json.dumps(LARGE)

    async def large() -> dict[str, str]:
        return LARGE

    app.add_api_route("/v1/large", large, methods=["GET", "POST", "PATCH"])
    app.add_api_route("/v1/auth/large", large, methods=["GET"])
    app.add_api_route("/v1/authors", large, methods=["GET"])
    app.add_api_route("/large", large, methods=["GET"])

    @app.get("/v1/sized/{size}")
    async def sized(size: int) -> Response:
        return Response(b'"' + b"a" * (size - 2) + b'"', media_type="application/json")

    @app.get("/v1/cookie")
    async def cookie(response: Response) -> dict[str, str]:
        response.set_cookie("made_up", "value")
        return LARGE

    @app.get("/v1/problem")
    async def problem() -> Response:
        return JSONResponse(LARGE, status_code=409, media_type="application/problem+json")

    @app.get("/v1/created")
    async def created() -> Response:
        return JSONResponse(LARGE, status_code=201)

    @app.get("/v1/pdf")
    async def pdf() -> Response:
        return Response(body, media_type="application/pdf")

    @app.get("/v1/live")
    async def live() -> StreamingResponse:
        async def events() -> AsyncIterator[str]:
            for n in range(3):
                yield f"id: {n}\ndata: {body}\n\n"

        return StreamingResponse(events(), media_type="text/event-stream")

    return app


@pytest.fixture
def client() -> Iterator[TestClient]:
    with TestClient(planted(), base_url=WEB, headers={"Accept-Encoding": BROWSER}) as c:
        yield c


# ---------- what is compressed ----------


@pytest.mark.parametrize("path", ["/v1/home", "/v1/assets", "/v1/debts"])
def test_ma478_ac1_a_page_arrives_gzipped_with_the_same_document(
    world: tuple[FakeStore, TickingClock], path: str
) -> None:
    with asking(app_for(*world), "akash") as c:
        plain = c.get(path, headers={"Accept-Encoding": "identity"})
        zipped = c.get(path, headers={"Accept-Encoding": BROWSER})
    assert "content-encoding" not in plain.headers
    assert zipped.headers["content-encoding"] == "gzip"
    assert zipped.json() == plain.json()
    assert int(zipped.headers["content-length"]) * 4 < int(plain.headers["content-length"])
    assert zipped.headers["cache-control"] == "no-store"
    assert zipped.headers["vary"] == "Accept-Encoding"


@pytest.mark.parametrize("sent", ["identity", "br", ""])
def test_ma478_ac1_a_caller_that_does_not_take_gzip_gets_plain_json(client: TestClient, sent: str) -> None:
    r = client.get("/v1/large", headers={"Accept-Encoding": sent})
    assert (r.json(), "content-encoding" in r.headers) == (LARGE, False)


@pytest.mark.parametrize(("size", "zipped"), [(COMPRESS_FROM - 1, False), (COMPRESS_FROM, True)])
def test_ma478_ac2_only_an_answer_of_2_kb_or_more_is_compressed(client: TestClient, size: int, *, zipped: bool) -> None:
    r = client.get(f"/v1/sized/{size}")
    assert len(r.content) == size
    assert ("content-encoding" in r.headers) is zipped


# ---------- what is left alone ----------


def test_ma478_ac2_a_live_stream_is_not_compressed(client: TestClient) -> None:
    r = client.get("/v1/live")
    assert r.headers["content-type"].startswith("text/event-stream")
    assert "content-encoding" not in r.headers
    assert r.text.count("\n\n") == 3


@pytest.mark.parametrize("path", ["/v1/cookie", "/v1/auth/large", "/v1/problem", "/v1/created", "/v1/pdf", "/large"])
def test_ma478_ac3_an_answer_with_a_cookie_a_sign_in_value_or_no_document_is_not_compressed(
    client: TestClient, path: str
) -> None:
    r = client.get(path)
    assert len(r.content) > COMPRESS_FROM
    assert "content-encoding" not in r.headers


@pytest.mark.parametrize("method", ["POST", "PATCH"])
def test_ma478_ac3_a_writes_answer_is_not_compressed(client: TestClient, method: str) -> None:
    r = client.request(method, "/v1/large", headers=WRITE, json={})
    assert (r.status_code, r.json(), "content-encoding" in r.headers) == (200, LARGE, False)


def test_ma478_a_path_that_only_starts_as_the_sign_in_routes_do_is_a_read(client: TestClient) -> None:
    assert client.get("/v1/authors").headers["content-encoding"] == "gzip"


# ---------- BREACH: a compressed read never repeats its caller's text ----------


def free_text(app: FastAPI) -> list[str]:
    """Every parameter of a `GET` under `/v1`, outside `/v1/auth`, that is neither a closed list of words nor one of
    `IDS`, as `path name`."""
    return [
        f"{path} {p['name']}"
        for path, methods in app.openapi()["paths"].items()
        if path.startswith("/v1/") and not path.startswith("/v1/auth/")
        for p in methods.get("get", {}).get("parameters", [])
        if p["name"] not in IDS and "enum" not in p["schema"]
    ]


def test_ma478_ac3_no_read_takes_free_text() -> None:
    """A new read that does (a search) either never repeats it beside a figure, and joins `IDS` with a test of that,
    or is left out of `may_compress`."""
    app = create_app(DEV, fake_container())
    assert "/v1/home" in app.openapi()["paths"]  # it reads the routes
    assert free_text(app) == []


def test_ma478_ac3_a_read_that_takes_free_text_is_found() -> None:
    app = create_app(DEV, fake_container())
    router = APIRouter(prefix="/v1")

    @router.get("/search")
    async def search(q: str) -> str:
        return q

    app.include_router(router)
    assert free_text(app) == ["/v1/search q"]


@pytest.mark.parametrize(
    "path",
    [
        *(f"/v1/{page}?view={CANARY}" for page in ("home", "overview", "own-owe", "assets", "debts")),
        *(f"/v1/{page}/{CANARY}" for page in ("assets", "debts")),
    ],
)
def test_ma478_ac3_no_compressed_read_sends_its_callers_text_back(
    world: tuple[FakeStore, TickingClock], path: str
) -> None:
    with asking(app_for(*world), "akash") as c:
        r = c.get(path, headers={"Accept-Encoding": BROWSER})
        too_long = c.get(path.replace(CANARY, f"{CANARY}x"))
    assert (r.status_code, too_long.status_code) == (200, 422)
    if "content-encoding" in r.headers:
        assert CANARY not in r.text
    else:
        assert r.json()["missing"] is True  # the sheet of an id that is no record's: the id and no figure


# ---------- through Mangum and API Gateway ----------


@pytest.fixture
def event_loop_of_its_own() -> Iterator[None]:
    """Mangum runs each invocation on the thread's event loop, as the Lambda runtime has one: a fresh one per test."""
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    yield
    loop.close()
    asyncio.set_event_loop(None)


def event(method: str, path: str, headers: dict[str, str], body: str | None = None) -> dict[str, Any]:
    """API Gateway's REST proxy event; a `body` goes as base64, as an API with binary media types may send it."""
    return {
        "resource": "/v1/{proxy+}",
        "path": path,
        "httpMethod": method,
        "headers": headers,
        "multiValueHeaders": {k: [v] for k, v in headers.items()},
        "queryStringParameters": None,
        "multiValueQueryStringParameters": None,
        "requestContext": {"requestId": "c6af9ac6-7b61-11e6-9a41-93e8deadbeef", "identity": {}},
        "body": None if body is None else base64.b64encode(body.encode()).decode(),
        "isBase64Encoded": body is not None,
    }


@pytest.mark.usefixtures("event_loop_of_its_own")
def test_ma478_ac1_the_lambda_sends_a_gzipped_page_as_base64_and_says_so(
    world: tuple[FakeStore, TickingClock], monkeypatch: pytest.MonkeyPatch
) -> None:
    app = create_app(DEV, container(*world))
    app.dependency_overrides[get_current_member] = lambda: Principal(portfolio_id=PORTFOLIO, member_id="akash")

    def built(_settings: Settings, _container: Container | None) -> FastAPI:
        return app

    monkeypatch.setattr(api_handler, "create_app", built)
    adapter = api_handler.adapter(DEV)
    plain = adapter(event("GET", "/v1/home", {}), CONTEXT)
    zipped = adapter(event("GET", "/v1/home", {"Accept-Encoding": BROWSER}), CONTEXT)
    assert (plain["isBase64Encoded"], zipped["isBase64Encoded"]) == (False, True)
    assert zipped["headers"]["content-encoding"] == "gzip"
    sent = base64.b64decode(zipped["body"], validate=True)  # what API Gateway hands on
    assert int(zipped["headers"]["content-length"]) == len(sent)
    assert json.loads(gzip.decompress(sent)) == json.loads(plain["body"])


@pytest.mark.usefixtures("event_loop_of_its_own")
def test_ma478_a_body_api_gateway_sends_as_base64_is_read(monkeypatch: pytest.MonkeyPatch) -> None:
    app = create_app(DEV, fake_container())

    @app.post("/v1/echo")
    async def echo(body: dict[str, str]) -> dict[str, str]:
        return body

    def built(_settings: Settings, _container: Container | None) -> FastAPI:
        return app

    monkeypatch.setattr(api_handler, "create_app", built)
    out = api_handler.adapter(DEV)(event("POST", "/v1/echo", WRITE, '{"name": "₹ made up"}'), CONTEXT)
    assert (out["statusCode"], json.loads(out["body"])) == (200, {"name": "₹ made up"})


def test_ma478_api_gateway_takes_every_type_as_binary_and_redeploys_for_it() -> None:
    """Without `*/*` on the live stage a browser is told gzip and handed base64."""
    text = re.sub(r"^\s*#.*$", "", API_TF.read_text(encoding="utf-8"), flags=re.MULTILINE)
    rest_api = text.split('resource "aws_api_gateway_rest_api" "api"', 1)[1].split("\nresource ", 1)[0]
    assert re.search(r'^\s*binary_media_types\s*=\s*\["\*/\*"\]$', rest_api, re.MULTILINE)
    assert "minimum_compression_size" not in text
    deployment = text.split('resource "aws_api_gateway_deployment" "api"', 1)[1].split("\nresource ", 1)[0]
    assert "aws_api_gateway_rest_api.api[0].binary_media_types" in deployment.split("triggers", 1)[1]
