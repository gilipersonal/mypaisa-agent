"""MA-489: the pictures' goldens, `tests/golden/pictures/*.json`, one file for each drawing as the api answers it for
household-v5 (made up) and one made-up account with a fee: the record's two tags (MA-491) and its picture. `page.json`
is what the tags and what rose or fell (MA-492) add to the Assets page, and `viewer.json` every one of the drawings with
its amounts hidden. The backend writes them, so no second implementation of a picture exists to drift. To write them
again after a change made on purpose:

    MP_WRITE_GOLDEN=1 uv run pytest tests/golden/test_pictures_golden.py

and read the diff. A record's What if is in `trails/`, but the flat's, whose trail is nothing else."""

import json
import os
from pathlib import Path
from typing import Final, cast, get_args

import pytest

from mypaisa_agent.domain.pictures import Drawing
from tests.golden.jsondiff import Json, differences
from tests.golden.seeded import asking
from tests.viewer import GUEST, Doc, get, worlds

GOLDEN = Path(__file__).parent / "pictures"
WRITE = os.environ.get("MP_WRITE_GOLDEN") == "1"
FLAT: Final = "flat"
# The file, and the household and the record it is of: each drawing, a deposit whose interest waits for its last day,
# and a term's four schemes.
DRAWN: dict[str, tuple[str, str]] = {
    FLAT: ("v5", "property_under_construction_1"),
    "home": ("v5", "home"),
    "slice": ("v5", "savings_account_1"),
    "steps": ("v5", "sbi_fd"),
    "steps.at_maturity": ("v5", "fixed_deposit_16"),
    "payouts": ("v5", "mis_1"),
    "term.endowment": ("v5", "endowment_3"),
    "term.ppf": ("v5", "ppf"),
    "term.certificate": ("v5", "kvp_1"),
    "term.matured": ("v5", "fixed_deposit_1"),
    "holding": ("v5", "share_2"),
    "plan": ("v5", "ppfas"),
    "graph.account": ("fees", "x"),
    "graph.pension": ("v5", "workplace_pension_1"),
}
RECORD = ("tags", "picture")
PAGE = ("tags", "change")
GROUP = ("id", "split", "changes")


def answered(household: str, path: str, asker: str = "akash", **params: str) -> Doc:
    with asking(worlds()[household].app(), asker) as client:
        return get(client, f"/v1/assets{path}", currency="GBP", **params)


def held_to(name: str, doc: Json) -> None:
    file = GOLDEN / f"{name}.json"
    if WRITE:
        GOLDEN.mkdir(exist_ok=True)
        file.write_text(json.dumps(doc, ensure_ascii=False, indent="\t") + "\n", encoding="utf-8")
    found = differences(doc, cast("Json", json.loads(file.read_text(encoding="utf-8"))))
    assert not found, f"{file.name} differs in {len(found)} places:\n" + "\n".join(found)


def only(doc: Doc, keys: tuple[str, ...]) -> Doc:
    return {k: doc[k] for k in keys if k in doc}


@pytest.mark.parametrize("name", DRAWN)
def test_ma489_each_drawing_is_the_golden(name: str) -> None:
    household, record_id = DRAWN[name]
    keys = (*RECORD, "trail") if name == FLAT else RECORD
    held_to(name, cast("Json", only(answered(household, f"/{record_id}"), keys)))


def test_ma489_each_drawing_with_its_amounts_hidden_is_the_golden() -> None:
    seen = {name: answered(household, f"/{i}", GUEST)["picture"] for name, (household, i) in DRAWN.items()}
    held_to("viewer", cast("Json", seen))


def test_ma491_the_pages_tags_splits_and_changes_are_the_golden() -> None:
    page = answered("v5", "", view="household")
    groups = [only(g, GROUP) for g in cast("list[Doc]", page["groups"])]
    held_to("page", cast("Json", {**only(page, PAGE), "groups": groups}))


def test_ma489_the_golden_set_is_whole() -> None:
    """Fails closed: a file for every drawing there is, and no file nothing holds."""
    assert {f.stem for f in GOLDEN.glob("*.json")} == {*DRAWN, "viewer", "page"}
    kinds = {k.model_fields["kind"].default for k in get_args(get_args(Drawing.__value__)[0])}
    assert {name.split(".")[0] for name in DRAWN} == kinds
