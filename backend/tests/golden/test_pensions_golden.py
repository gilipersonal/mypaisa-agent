"""MA-471 (docs/backend/pension-design.md §6): a pension's own page, `tests/golden/pensions/*.json`, one document a file
as the api answers it for the picked board's made-up pensions (`tests/pensions.py`), and household-v5's five. The stub
has no such page, so the backend writes these and the web's tests draw the same files. To write them again after a
change made on purpose:

    MP_WRITE_GOLDEN=1 uv run pytest tests/golden/test_pensions_golden.py

and read the diff."""

import json
import os
from pathlib import Path
from typing import cast

import pytest

from mypaisa_agent.api.app import create_app
from mypaisa_agent.core.config import Settings
from tests.golden.jsondiff import Json, differences
from tests.golden.seeded import app_for, asking, seeded
from tests.pensions import BOARD, board, served

GOLDEN = Path(__file__).parent / "pensions"
WRITE = os.environ.get("MP_WRITE_GOLDEN") == "1"
V5 = ("workplace_pension_1", "workplace_pension_2", "nps_1", "pension_arun", "sipp_asha")


def held_to(name: str, doc: Json) -> None:
    file = GOLDEN / f"{name}.json"
    if WRITE:
        GOLDEN.mkdir(exist_ok=True)
        file.write_text(json.dumps(doc, ensure_ascii=False, indent="\t") + "\n", encoding="utf-8")
    found = differences(doc, cast("Json", json.loads(file.read_text(encoding="utf-8"))))
    assert not found, f"{file.name} differs in {len(found)} places:\n" + "\n".join(found)


def answered(path: str, *ids: str, asker: str = "akash", **params: str) -> dict[str, Json]:
    app = create_app(Settings(environment="local", version="0.0.0-test"), served(board(*ids)))
    with asking(app, asker) as client:
        response = client.get(path, params={"currency": "GBP", **params})
    assert response.status_code == 200, f"{path}: {response.status_code} {response.text}"
    return cast("dict[str, Json]", response.json())


@pytest.mark.parametrize("record_id", BOARD)
def test_ma471_ac2_each_of_the_boards_pensions_is_the_golden(record_id: str) -> None:
    held_to(record_id, answered(f"/v1/assets/{record_id}", record_id))


def test_ma471_ac6_a_member_who_does_not_write_reads_the_golden() -> None:
    held_to("reader", answered("/v1/assets/grew", "grew", asker="mashu"))


def test_ma471_ac4_the_assets_pages_pensions_are_the_golden() -> None:
    groups = cast("list[dict[str, Json]]", answered("/v1/assets", view="household")["groups"])
    (pensions,) = [g for g in groups if g["id"] == "pensions"]
    held_to("rows", cast("Json", pensions))


@pytest.mark.parametrize("record_id", V5)
def test_ma471_ac3_household_v5s_pensions_are_the_golden(record_id: str) -> None:
    with asking(app_for(*seeded()), "akash") as client:
        response = client.get(f"/v1/assets/{record_id}", params={"currency": "GBP"})
    assert response.status_code == 200
    held_to(f"v5.{record_id}", cast("Json", response.json()))


def test_ma471_ac2_the_golden_set_is_whole() -> None:
    assert {f.stem for f in GOLDEN.glob("*.json")} == {*BOARD, "reader", "rows", *(f"v5.{i}" for i in V5)}
