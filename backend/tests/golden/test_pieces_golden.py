"""MA-484: the pieces the bars of Assets and Debts come apart into, `tests/golden/pieces/*.json`, as the api answers
household-v5 (made up). The stub has none, so the backend writes these. To write them again after a change made on
purpose:

    MP_WRITE_GOLDEN=1 uv run pytest tests/golden/test_pieces_golden.py

and read the diff."""

import json
import os
from collections.abc import Iterator
from pathlib import Path
from typing import cast

import pytest
from fastapi.testclient import TestClient

from tests.golden.jsondiff import Json, differences
from tests.golden.pieces import pieces_of
from tests.golden.seeded import app_for, asking, seeded

GOLDEN = Path(__file__).parent / "pieces"
WRITE = os.environ.get("MP_WRITE_GOLDEN") == "1"
PAGES = [(page, view) for page in ("assets", "debts") for view in ("household", "akash")]

type Doc = dict[str, object]


@pytest.fixture(scope="module")
def client() -> Iterator[TestClient]:
    with asking(app_for(*seeded()), "akash") as found:
        yield found


def ask(client: TestClient, page: str, view: str, currency: str = "GBP") -> Doc:
    response = client.get(f"/v1/{page}", params={"view": view, "currency": currency})
    assert response.status_code == 200, response.text
    return cast("Doc", response.json())


@pytest.mark.parametrize(("page", "view"), PAGES)
def test_ma484_ac2_the_pieces_are_the_golden(client: TestClient, page: str, view: str) -> None:
    file, doc = GOLDEN / f"{page}.{view}.json", pieces_of(ask(client, page, view))
    if WRITE:
        GOLDEN.mkdir(exist_ok=True)
        file.write_text(json.dumps(doc, ensure_ascii=False, indent="\t") + "\n", encoding="utf-8")
    found = differences(doc, cast("Json", json.loads(file.read_text(encoding="utf-8"))))
    assert not found, f"{file.name} differs in {len(found)} places:\n" + "\n".join(found)


@pytest.mark.parametrize("page", ["assets", "debts"])
@pytest.mark.parametrize("currency", ["GBP", "INR"])
def test_ma484_ac2_a_kinds_pieces_fill_its_bar(client: TestClient, page: str, currency: str) -> None:
    groups = cast("list[Doc]", ask(client, page, "household", currency)["groups"])
    assert groups
    for g in groups:
        rows = cast("list[Doc]", g["rows"])
        parts = [cast("float", r["part"]) for r in rows]
        if any(cast("Doc", r["fig"])["amount"] != "0" for r in rows):
            assert sum(parts) == pytest.approx(1, abs=0.0001 * len(parts))
        rest = cast("Doc | None", g.get("rest"))
        if rest is not None:
            assert sum(parts[:3]) + cast("float", rest["part"]) == pytest.approx(1, abs=0.0005)
        for i, r in enumerate(rows[3:], start=3):
            if "restIf" in r:
                left = cast("Doc", r["restIf"])["part"]
                assert sum(parts[:3]) + parts[i] + cast("float", left) == pytest.approx(1, abs=0.0005)


@pytest.mark.parametrize("page", ["assets", "debts"])
def test_ma484_ac3_the_whole_split_both_ways_agrees_with_each_switch(client: TestClient, page: str) -> None:
    chart = cast("Doc", cast("Doc", ask(client, page, "household")["summary"])["chart"])
    pairs, switches = cast("list[Doc]", chart["cross"]), cast("list[Doc]", chart["switches"])
    assert len(switches) == 2
    for key, by in zip(("a", "b"), switches, strict=True):
        parts = cast("list[Doc]", by["parts"])
        assert {p[key] for p in pairs} <= {p["id"] for p in parts}
        for part in parts:
            mine = sum(cast("float", p["share"]) for p in pairs if p[key] == part["id"])
            assert mine == pytest.approx(cast("float", part["share"]), abs=0.00001), part["id"]


@pytest.mark.parametrize("page", ["assets", "debts"])
def test_ma484_ac3_one_members_page_is_split_one_way_alone(client: TestClient, page: str) -> None:
    assert "cross" not in cast("Doc", cast("Doc", ask(client, page, "akash")["summary"])["chart"])
