"""The builders' practice api: the shipped app over household-v5 in memory (made up), its investment accounts beside it.
No database, no Docker, no sign-in. MP_LAB_AS=guest asks as a viewer. A file overlay/<record id>.json is laid over that
record's page, so a page can be drawn before the server sends its picture."""
import json, os
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from fastapi import Depends, FastAPI, Request, Response
from fastapi.testclient import TestClient
from tests.golden.seeded import app_for, asking, seeded, with_viewer
from tests.accounts import NOW, Accounts, BOARD
from tests.fakes import TickingClock
from tests.pensions import board
from tests.seedkit import PORTFOLIO
from tests.viewer import World, sharing

WHO = os.environ.get("MP_LAB_AS", "akash")
OVER = Path(__file__).parent / "overlay"


KEPT = []  # held, so a client is not closed behind the server
POTS = ("grew", "line", "five_only", "fell", "one", "income", "nps", "forecast")


def opened(store, clock):
    if WHO == "guest":
        if "guest" not in store.of(PORTFOLIO).members:
            with_viewer(store)
        store = sharing(World("lab", store, clock)).store
    return asking(app_for(store, clock), WHO)


def build():
    made, pots = Accounts(dict(BOARD)), board(*POTS)
    KEPT.extend((opened(*seeded()), opened(made.store, TickingClock(NOW)), opened(pots.store, TickingClock(NOW))))
    return [c.__enter__() for c in KEPT]


with ThreadPoolExecutor(1) as pool:  # the seed runs its own event loop, so it is built off the server's
    main, accounts, pots = pool.submit(build).result()
app = FastAPI()

async def body_of(request: Request) -> bytes:
    return await request.body()


@app.api_route("/{path:path}", methods=["GET", "POST", "PATCH", "PUT", "DELETE"])
def every(path: str, request: Request, sent: bytes = Depends(body_of)) -> Response:
    rid = path.removeprefix("v1/assets/") if path.startswith("v1/assets/") else ""
    use = accounts if rid in BOARD else pots if rid in POTS else main
    r = use.request(request.method, "/" + path, params=dict(request.query_params), content=sent,
                    headers={k: v for k, v in request.headers.items() if k in ("content-type", "origin", "accept")})
    body = r.content
    over = OVER / f"{rid}.json"
    if rid and r.status_code == 200 and over.is_file():
        body = json.dumps({**r.json(), **json.loads(over.read_text())}).encode()
    return Response(body, r.status_code, media_type=r.headers.get("content-type"))
