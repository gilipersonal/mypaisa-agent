"""The kinds the seed defines (MA-110, ARCHITECTURE §4.8): data in `kinds.json`, never code.

`kinds.json` is a list of `KindSpec`s in the model's own shape. Each passes `check_kind`, so it combines only what the
valuation library has. A kind changes by a new entry at the next version, never by an edit to a version already
written: the seed refuses a stored version that differs from the catalogue's (`run.py`). Every kind is `last_figure`
until its phase brings its method (accrual, amortising, market-priced), as a new version."""

import json
from collections.abc import Sequence
from decimal import Decimal
from importlib import resources
from typing import cast

from mypaisa_agent.domain.kinds import KindSpec, KindViolation
from mypaisa_agent.wealth.valuation import check_kind

CATALOGUE = "kinds.json"


class CatalogueError(RuntimeError):
    """The catalogue shipped with the seed is broken: a fault in this package, never in the figure file."""


def _no_fraction(text: str) -> Decimal:
    msg = f"a kind holds no fraction ({text})"
    raise CatalogueError(msg)


def parse_catalogue(text: str) -> tuple[KindSpec, ...]:
    """The kinds in `text`, in order, each checked, each kind's versions numbered from 1 with none missed."""
    raw: object = json.loads(text, parse_float=_no_fraction)
    if not isinstance(raw, list):
        msg = "the catalogue is a list of kinds"
        raise CatalogueError(msg)
    specs = tuple(KindSpec.model_validate(item) for item in cast("list[object]", raw))
    versions: dict[str, int] = {}
    for spec in specs:
        try:
            check_kind(spec)
        except KindViolation as e:
            msg = f"{spec.kind} {spec.version}: {e}"
            raise CatalogueError(msg) from e
        expected = versions.get(spec.kind, 0) + 1
        if spec.version != expected:
            msg = f"{spec.kind}: version {spec.version} where {expected} comes next"
            raise CatalogueError(msg)
        versions[spec.kind] = spec.version
    return specs


def load_catalogue() -> tuple[KindSpec, ...]:
    """Every version of every kind in `kinds.json`, in the order it lists them."""
    text = resources.files("mypaisa_agent.seed").joinpath(CATALOGUE).read_text(encoding="utf-8")
    return parse_catalogue(text)


def newest(catalogue: Sequence[KindSpec]) -> dict[str, KindSpec]:
    """Each kind's newest version in the catalogue."""
    out: dict[str, KindSpec] = {}
    for spec in catalogue:
        if spec.kind not in out or spec.version > out[spec.kind].version:
            out[spec.kind] = spec
    return out
