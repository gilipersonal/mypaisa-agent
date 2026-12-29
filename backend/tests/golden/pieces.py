"""What the bars of Assets and Debts come apart into (MA-484): each record's part of its kind, the rest's, and the whole
split both ways at once. They are the api's alone: the stub has none, so the parity gates compare the documents without
them, and `test_pieces_golden.py` holds them."""

import copy
from typing import cast

from tests.golden.jsondiff import Json


def _group(group: dict[str, object]) -> None:
    rows = cast("list[dict[str, object]]", group["rows"])
    for held in (group.get("rest"), *rows, *(row.get("restIf") for row in rows)):
        cast("dict[str, object]", held or {}).pop("part", None)


def without_pieces(api: Json) -> Json:
    doc = copy.deepcopy(cast("dict[str, object]", api))
    doc.pop("drawn", None)  # what Debts is drawn from is the api's alone too (MA-496, `test_debt_drawn_golden.py`)
    summary = cast("dict[str, object]", doc.get("summary") or {})
    cast("dict[str, object]", summary.get("chart") or {}).pop("cross", None)
    for group in cast("list[dict[str, object]]", doc.get("groups") or []):
        _group(group)
    return doc


def pieces_of(api: Json) -> Json:
    """Only the pieces, as the golden files hold them."""
    doc = cast("dict[str, object]", api)
    summary = cast("dict[str, object]", doc.get("summary") or {})
    chart = cast("dict[str, object]", summary.get("chart") or {})
    return {
        "cross": chart.get("cross"),
        "groups": [
            {
                "id": g["id"],
                "rows": {str(r["id"]): r.get("part") for r in cast("list[dict[str, object]]", g["rows"])},
                "rest": cast("dict[str, object]", g.get("rest") or {}).get("part"),
            }
            for g in cast("list[dict[str, object]]", doc.get("groups") or [])
        ],
    }
