"""MA-217 AC7, the parity gate for Assets: on household-v5, the Assets page for every view and currency and the filter
set, and every asset's sheet but a pension's (MA-471), from the api equal the stub's. The stub writes the golden files
(`web/src/lib/stub/golden-assets.test.ts`, `MP_WRITE_GOLDEN=1`); the api here reads household-v5 as the seed writes it
into the fakes, asked as each case's asker (Akash, the household's admin, or Mashu, a member, Q2). A failure names each
JSON path where the two differ, with both values."""

import copy
import json
from collections.abc import Iterator
from pathlib import Path
from typing import cast

import pytest
from fastapi.testclient import TestClient

from tests.golden.jsondiff import Json, differences
from tests.golden.pieces import without_pieces
from tests.golden.seeded import app_for, asking, seeded
from tests.seedkit import v5

ASSETS = Path(__file__).parent / "assets"
CASES_FILE = ASSETS / "cases.json"
VIEWS = ("household", "akash", "mashu", "mani")
CURRENCIES = ("GBP", "INR", "USD", "EUR")
SHEET_CURRENCIES = ("GBP", "INR")
EVERY_CURRENCY = (
    "ppfas",
    "sbi_fd",
    "home",
    "property_under_construction_1",
    "nasdaq",
    "savings_account_1",
    "mutual_fund_1",
    "lic",
)
KINDS = ("property", "pensions", "investments", "deposits", "cash")
ALL = {"kind": "all", "country": "all", "matures": "any"}
FILTERS = (
    *({**ALL, "kind": k} for k in KINDS),
    {**ALL, "country": "UK"},
    {**ALL, "country": "IN"},
    *({**ALL, "matures": m} for m in ("year", "five", "later", "none")),
    {"kind": "deposits", "country": "IN", "matures": "year"},
    {"kind": "pensions", "country": "IN", "matures": "year"},
)
MEMBER_CASES = (
    "assets.mashu.household.GBP.json",
    "asset.mashu.mutual_fund_1.GBP.json",
)
# A pension's own page is the api's alone (MA-471): `test_pensions_golden.py` holds these five sheets.
PENSIONS = ("workplace_pension_1", "workplace_pension_2", "nps_1", "pension_arun", "sipp_asha")

type Case = dict[str, object]


def cases() -> list[Case]:
    """The golden set's index as the stub wrote it; empty when it is missing, which the wholeness test refuses."""
    if not CASES_FILE.is_file():
        return []
    return cast("list[Case]", json.loads(CASES_FILE.read_text(encoding="utf-8")))


def golden(file: str) -> Json:
    return cast("Json", json.loads((ASSETS / file).read_text(encoding="utf-8")))


def chosen(doc: str, *, empty: bool = False) -> list[Case]:
    return [c for c in cases() if c["doc"] == doc and c["empty"] is empty]


def ids(found: list[Case]) -> list[str]:
    return [str(c["file"]) for c in found]


def ask(client: TestClient, case: Case) -> Json:
    """The case's document from the api: the page with its view, currency and filters, or the sheet in its currency."""
    if case["doc"] == "assets":
        params = {"view": str(case["view"]), "currency": str(case["currency"])}
        filters = cast("dict[str, str] | None", case["filters"])
        params |= filters or {}
        response = client.get("/v1/assets", params=params)
    else:
        response = client.get(f"/v1/assets/{case['id']}", params={"currency": str(case["currency"])})
    assert response.status_code == 200, f"{case['file']}: {response.status_code} {response.text}"
    return cast("Json", response.json())


# The money trail (MA-469) is the api's alone: the stub has none, and `test_trail_golden.py` holds it.
# So are the tags (MA-491), what rose or fell (MA-492) and an asset's picture (MA-489): `test_pictures_golden.py`; and
# the islands (MA-497): `test_isles_golden.py`; and what each is, where and of which form (MA-503):
# `tests/unit/test_wealth_what.py`. The key detail that says what a home is stands in both.
TRAIL = {
    "page": ("trail", "tags", "change", "picture", "isles", "what", "where", "form"),
    "group": ("trail", "bar", "split", "changes"),
    "row": ("gain", "pic", "moved", "tags", "about", "change", "what", "where", "form"),
}


def without_trail(api: Json) -> Json:
    doc = cast("dict[str, object]", without_pieces(api))
    for key in TRAIL["page"]:
        doc.pop(key, None)
    for group in cast("list[dict[str, object]]", doc.get("groups", [])):
        for key in TRAIL["group"]:
            group.pop(key, None)
        for row in cast("list[dict[str, object]]", group["rows"]):
            for key in TRAIL["row"]:
                row.pop(key, None)
    return doc


def assert_same(case: Case, api: Json) -> None:
    found = differences(without_trail(api), golden(str(case["file"])))
    assert not found, f"{case['file']} differs from the stub in {len(found)} places:\n" + "\n".join(found)


@pytest.fixture(scope="module")
def clients() -> Iterator[dict[str, TestClient]]:
    """One client per asker the golden set names. `asking` sets who asks on the app, so each asker gets its own app."""
    with asking(app_for(*seeded()), "akash") as akash, asking(app_for(*seeded()), "mashu") as mashu:
        yield {"akash": akash, "mashu": mashu}


@pytest.fixture(scope="module")
def empty() -> Iterator[TestClient]:
    with asking(app_for(*seeded(empty=True)), "akash") as client:
        yield client


@pytest.mark.parametrize("case", chosen("assets"), ids=ids(chosen("assets")))
def test_ma217_ac7_assets_equal_the_stub(clients: dict[str, TestClient], case: Case) -> None:
    assert_same(case, ask(clients[str(case["asker"])], case))


@pytest.mark.parametrize("case", chosen("asset"), ids=ids(chosen("asset")))
def test_ma217_ac7_asset_sheets_equal_the_stub(clients: dict[str, TestClient], case: Case) -> None:
    assert_same(case, ask(clients[str(case["asker"])], case))


def test_ma217_ac7_empty_household_equals_the_stub(empty: TestClient) -> None:
    found = chosen("assets", empty=True)
    assert ids(found) == ["assets.empty.json"]
    assert_same(found[0], ask(empty, found[0]))


def test_ma217_ac7_the_golden_set_is_whole() -> None:
    """Fails closed (lesson 12): a missing index; a view, currency or filter it lacks; a household-v5 asset without
    its GBP or INR sheet (the ids read from the figure set, not from the index); a named sheet without USD or EUR; the
    member's, missing and empty cases; or a file it names that is not there."""
    listed = cases()
    assert listed, f"{CASES_FILE} is missing or empty: write the goldens with MP_WRITE_GOLDEN=1"
    pages = {
        (c["asker"], c["view"], c["currency"], json.dumps(c["filters"], sort_keys=True))
        for c in listed
        if c["doc"] == "assets" and c["empty"] is False
    }
    want = [("akash", v, c, "null") for v in VIEWS for c in CURRENCIES]
    want += [("akash", "household", c, json.dumps(f, sort_keys=True)) for c in SHEET_CURRENCIES for f in FILTERS]
    lacking = [w for w in want if w not in pages]
    assert not lacking, f"cases.json lacks the pages {lacking}"
    sheets = {(c["asker"], c["id"], c["currency"]) for c in listed if c["doc"] == "asset"}
    asset_ids = [str(cast("dict[str, object]", a)["id"]) for a in cast("list[object]", v5()["assets"])]
    assert len(asset_ids) == 93, "household-v5 holds 93 assets, open and matured"
    want_sheets = [("akash", i, c) for i in asset_ids if i not in PENSIONS for c in SHEET_CURRENCIES]
    want_sheets += [("akash", i, c) for i in EVERY_CURRENCY for c in CURRENCIES]
    lacking_sheets = [w for w in want_sheets if w not in sheets]
    assert not lacking_sheets, f"cases.json lacks the sheets {lacking_sheets}"
    assert not {i for _, i, _ in sheets} & set(PENSIONS), "the stub draws no pension's page"
    files = {str(c["file"]) for c in listed}
    for file in (*MEMBER_CASES, "asset.missing.json", "assets.empty.json"):
        assert file in files, f"cases.json lacks {file}"
    assert [c["file"] for c in listed if c["empty"] is True] == ["assets.empty.json"]
    missing = [c["file"] for c in listed if not (ASSETS / str(c["file"])).is_file()]
    assert not missing, f"cases.json names files that are not there: {missing}"


def test_ma217_ac7_the_member_cases_are_asked_as_the_member() -> None:
    """Q2: Mashu's page and Akash's record opened by Mashu are compared as Mashu asks, never as Akash."""
    by_file = {str(c["file"]): c for c in cases()}
    assert [by_file[f]["asker"] for f in MEMBER_CASES] == ["mashu", "mashu"]
    assert {c["asker"] for c in cases()} == {"akash", "mashu"}


# ---------- the comparison bites (lesson 16): each fault it must report, planted in a copy of a real golden ----------


def ppfas_gbp() -> dict[str, Json]:
    return cast("dict[str, Json]", copy.deepcopy(golden("asset.akash.ppfas.GBP.json")))


def test_the_comparison_passes_an_asset_golden_against_itself() -> None:
    assert differences(ppfas_gbp(), ppfas_gbp()) == []


def test_the_comparison_names_a_changed_xirr_by_its_path() -> None:
    api = ppfas_gbp()
    xirr = cast("dict[str, Json]", api["xirr"])
    stub_text = xirr["text"]
    xirr["text"] = "XIRR 6% · Default"
    assert differences(api, ppfas_gbp()) == [f"$.xirr.text: api='XIRR 6% · Default' stub={stub_text!r}"]


def test_the_comparison_names_a_dropped_section_and_an_extra_key() -> None:
    api = ppfas_gbp()
    sections = cast("list[Json]", api["sections"])
    api["sections"] = sections[:-1]
    api["stale"] = {"title": "behind", "text": "prices"}
    found = differences(api, ppfas_gbp())
    assert f"$.sections: api has {len(sections) - 1} items, stub {len(sections)}" in found
    assert any(line.startswith("$.stale: api={") and line.endswith("stub=<missing>") for line in found)


def test_the_comparison_names_a_changed_amount_deep_in_the_working() -> None:
    api = ppfas_gbp()
    working = cast("dict[str, Json]", cast("dict[str, Json]", api["xirr"])["working"])
    rows = cast("list[dict[str, Json]]", cast("dict[str, Json]", working["payments"])["rows"])
    fig = cast("dict[str, Json]", rows[3]["worth"])
    was = fig["amount"]
    fig["amount"] = "1"
    assert differences(api, ppfas_gbp()) == [f"$.xirr.working.payments.rows[3].worth.amount: api='1' stub={was!r}"]


def test_the_comparison_reads_a_page_golden_as_its_own_twin_and_a_currency_swap_as_a_fault() -> None:
    gbp = golden("assets.akash.household.GBP.json")
    assert differences(gbp, copy.deepcopy(gbp)) == []
    found = differences(golden("assets.akash.household.INR.json"), gbp)
    assert "$.currency: api='INR' stub='GBP'" in found
