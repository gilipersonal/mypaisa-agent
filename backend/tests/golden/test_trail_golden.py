"""MA-469: the money trail's goldens, `tests/golden/trails/*.json`, as the api answers household-v5 (made up) and one
made-up account with a fee. The backend writes them and the web's tests draw the same files, so no second
implementation of the trail exists to drift. To write them again after a change made on purpose:

    MP_WRITE_GOLDEN=1 uv run pytest tests/golden/test_trail_golden.py

and read the diff. `page.json` holds only what the trail, the tags (MA-491) and what rose or fell (MA-492) add to the
Assets page, which the stub does not send; a sheet's file is its `trail`."""

import json
import os
from collections.abc import Iterator
from pathlib import Path
from typing import cast

import pytest
from fastapi.testclient import TestClient

from tests.accounts import NOW, Accounts, account, paid
from tests.fakes import TickingClock
from tests.golden.jsondiff import Json, differences
from tests.golden.seeded import app_for, asking, seeded

GOLDEN = Path(__file__).parent / "trails"
WRITE = os.environ.get("MP_WRITE_GOLDEN") == "1"
SHEETS = ("home", "mis_1", "sbi_fd", "share_2", "ppfas", "workplace_pension_1", "nasdaq")
ROW = ("id", "gain", "pic", "moved", "tags", "about", "change")
GROUP = ("id", "bar", "trail", "split", "changes")
PAGE = ("trail", "tags", "change")


@pytest.fixture(scope="module")
def household() -> Iterator[TestClient]:
    with asking(app_for(*seeded()), "akash") as client:
        yield client


@pytest.fixture(scope="module")
def fees() -> Iterator[TestClient]:
    held = account("2026-06-30:2400 2026-12-21:2585.40", "2026-01-05:2500 2026-07-01:500.25 2026-08-03:-200")
    made = Accounts({"x": held}).add("x", paid("2026-09-01", "-12.35", note="Fee for the quarter"))
    with asking(app_for(made.store, TickingClock(NOW)), "akash") as client:
        yield client


def held_to(name: str, doc: Json) -> None:
    file = GOLDEN / f"{name}.json"
    if WRITE:
        GOLDEN.mkdir(exist_ok=True)
        file.write_text(json.dumps(doc, ensure_ascii=False, indent="\t") + "\n", encoding="utf-8")
    found = differences(doc, cast("Json", json.loads(file.read_text(encoding="utf-8"))))
    assert not found, f"{file.name} differs in {len(found)} places:\n" + "\n".join(found)


def only(doc: dict[str, object], keys: tuple[str, ...]) -> dict[str, object]:
    return {k: doc[k] for k in keys if k in doc}


def test_ma469_ac3_the_pages_trail_is_the_golden(household: TestClient) -> None:
    page = household.get("/v1/assets", params={"view": "household", "currency": "GBP"}).json()
    groups = [{**only(g, GROUP), "rows": [only(r, ROW) for r in g["rows"]]} for g in page["groups"]]
    held_to("page", {**only(page, PAGE), "groups": groups})


@pytest.mark.parametrize("record_id", SHEETS)
def test_ma469_ac1_a_sheets_trail_is_the_golden(household: TestClient, record_id: str) -> None:
    held_to(
        f"sheet.{record_id}", household.get(f"/v1/assets/{record_id}", params={"currency": "GBP"}).json().get("trail")
    )


def test_ma469_ac1_an_account_with_a_fee_is_the_golden(fees: TestClient) -> None:
    held_to("sheet.fees", fees.get("/v1/assets/x", params={"currency": "GBP"}).json()["trail"])


def test_ma469_the_golden_set_is_whole() -> None:
    assert {f.stem for f in GOLDEN.glob("*.json")} == {"page", "sheet.fees", *(f"sheet.{i}" for i in SHEETS)}
