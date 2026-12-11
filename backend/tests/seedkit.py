"""The seed's tests' shared reading (MA-110): household-v5 and the generator's other files, read from where the
generator writes them (`docs/design/figures/`), never typed into a test. Every figure and person in them is made up."""

import copy
import importlib.util
from collections.abc import Mapping
from datetime import date
from pathlib import Path
from typing import cast

from mypaisa_agent.seed.catalogue import load_catalogue
from mypaisa_agent.seed.figures import parse_figures
from mypaisa_agent.seed.plan import SeedPlan, build_plan

REPO = Path(__file__).resolve().parents[2]
FIGURES = REPO / "docs" / "design" / "figures"
V5 = FIGURES / "household-v5.json"
SCENES = FIGURES / "scenes-v5.json"
SCHEMA = FIGURES / "household_v5.py"
PORTFOLIO = "household"

type Json = dict[str, object]


def v5() -> Json:
    """A fresh copy of household-v5, read as the seed reads it (every number a Decimal or an int)."""
    return parse_figures(V5.read_text(encoding="utf-8"))


def v5_today() -> date:
    clock = cast("Json", v5()["clock"])
    return date.fromisoformat(cast("str", clock["today"]))


def plan_of(figures: Mapping[str, object] | None = None, *, real_today: date | None = None) -> SeedPlan:
    """The seed's plan for `figures` (household-v5 by default), on London's today `real_today` (the file's own clock
    day by default)."""
    return build_plan(
        v5() if figures is None else figures,
        load_catalogue(),
        portfolio_id=PORTFOLIO,
        real_today=real_today or v5_today(),
    )


def records(figures: Json) -> list[Json]:
    """Every asset, then every debt, as the file lists them: the objects themselves, to change in a test's copy."""
    return [*cast("list[Json]", figures["assets"]), *cast("list[Json]", figures["debts"])]


def record(figures: Json, record_id: str) -> Json:
    (found,) = [r for r in records(figures) if r["id"] == record_id]
    return found


def changed(record_id: str, **changes: object) -> Json:
    """household-v5 with one record's keys changed; a value of `...` (Ellipsis) removes the key."""
    figures = copy.deepcopy(v5())
    item = record(figures, record_id)
    for key, value in changes.items():
        if value is Ellipsis:
            item.pop(key, None)
        else:
            item[key] = value
    return figures


def schema_lists() -> tuple[list[str], list[str], frozenset[str], frozenset[str]]:
    """The household-v5 schema's own lists (MA-378's schema file): asset kinds, debt kinds, and every key an asset
    and a debt may hold."""
    spec = importlib.util.spec_from_file_location("household_v5_schema", SCHEMA)
    assert spec is not None
    assert spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    asset_kinds = cast("list[str]", module.ASSET_KINDS_V5)
    debt_kinds = cast("list[str]", module.DEBT_KINDS_V5)
    asset = cast("tuple[str, dict[str, object]]", module.ASSET)
    debt = cast("tuple[str, dict[str, object]]", module.DEBT)
    return asset_kinds, debt_kinds, frozenset(asset[1]), frozenset(debt[1])
