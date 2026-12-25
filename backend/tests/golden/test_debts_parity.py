"""MA-447, the parity gate for Debts: on household-v5, the Debts page for every view and currency, and every debt's
sheet, from the api equal the stub's, as MA-217's gate holds Assets. The stub writes the golden files
(`web/src/lib/stub/golden-debts.test.ts`, `MP_WRITE_GOLDEN=1`); the api here reads household-v5 as the seed writes it
into the fakes, asked as each case's asker (Akash, the household's admin, or Mashu, a member who is not one). A failure
names each JSON path where the two differ, with both values.

The api tests skip, saying why, only while the shipped app has no `/v1/debts` route at all; the route walker that
decides it is proved on `/v1/assets` below, and once any `/v1/debts` route lands both must be there, so the gate bites
the moment the backend lane's route does."""

import copy
import json
from collections.abc import Iterator
from pathlib import Path
from typing import cast

import pytest
from fastapi.testclient import TestClient

from tests.fakes import FakeStore, TickingClock
from tests.golden.jsondiff import Json, differences
from tests.golden.pieces import without_pieces
from tests.golden.seeded import app_for, asking, seeded
from tests.household import T0
from tests.seedkit import v5

DEBTS = Path(__file__).parent / "debts"
CASES_FILE = DEBTS / "cases.json"
VIEWS = ("household", "akash", "mashu", "mani")
CURRENCIES = ("GBP", "INR", "USD", "EUR")
SHEET_CURRENCIES = ("GBP", "INR")
EVERY_CURRENCY = ("mortgage", "hdfc", "home_loan_2", "card")
MEMBER_CASES = (
    "debts.mashu.household.GBP.json",
    "debt.mashu.mortgage.GBP.json",
    "debt.mashu.card.GBP.json",
)
PAGE_ROUTE = "/v1/debts"
SHEET_ROUTE = "/v1/debts/{record_id}"

type Case = dict[str, object]


def routes(prefix: str) -> set[str]:
    """The GET paths under `prefix` that the shipped app builds, over an empty store, read from its own OpenAPI schema
    (the routers are included as `_IncludedRouter`s, which `app.routes` does not open)."""
    paths = cast("dict[str, dict[str, object]]", app_for(FakeStore(), TickingClock(T0)).openapi()["paths"])
    return {p for p, ops in paths.items() if "get" in ops and (p == prefix or p.startswith(f"{prefix}/"))}


def cases() -> list[Case]:
    """The golden set's index as the stub wrote it; empty when it is missing, which the wholeness test refuses."""
    if not CASES_FILE.is_file():
        return []
    return cast("list[Case]", json.loads(CASES_FILE.read_text(encoding="utf-8")))


def golden(file: str) -> Json:
    return cast("Json", json.loads((DEBTS / file).read_text(encoding="utf-8")))


def chosen(doc: str, *, empty: bool = False) -> list[Case]:
    return [c for c in cases() if c["doc"] == doc and c["empty"] is empty]


def ids(found: list[Case]) -> list[str]:
    return [str(c["file"]) for c in found]


def ask(client: TestClient, case: Case) -> Json:
    """The case's document from the api: the page with its view and currency, or the sheet in its currency."""
    if case["doc"] == "debts":
        params = {"view": str(case["view"]), "currency": str(case["currency"])}
        response = client.get(PAGE_ROUTE, params=params)
    else:
        response = client.get(f"{PAGE_ROUTE}/{case['id']}", params={"currency": str(case["currency"])})
    assert response.status_code == 200, f"{case['file']}: {response.status_code} {response.text}"
    return cast("Json", response.json())


def assert_same(case: Case, api: Json) -> None:
    found = differences(without_pieces(api), golden(str(case["file"])))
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


@pytest.mark.parametrize("case", chosen("debts"), ids=ids(chosen("debts")))
def test_ma447_debts_equal_the_stub(clients: dict[str, TestClient], case: Case) -> None:
    assert_same(case, ask(clients[str(case["asker"])], case))


@pytest.mark.parametrize("case", chosen("debt"), ids=ids(chosen("debt")))
def test_ma447_debt_sheets_equal_the_stub(clients: dict[str, TestClient], case: Case) -> None:
    assert_same(case, ask(clients[str(case["asker"])], case))


def test_ma447_empty_household_equals_the_stub(empty: TestClient) -> None:
    found = chosen("debts", empty=True)
    assert ids(found) == ["debts.empty.json"]
    assert_same(found[0], ask(empty, found[0]))


def test_ma447_the_page_and_the_sheet_land_together() -> None:
    """Once any /v1/debts route is built, both the page's and the sheet's are, at the paths the cases ask."""
    assert routes(PAGE_ROUTE) >= {PAGE_ROUTE, SHEET_ROUTE}


def test_ma447_the_route_walker_sees_a_built_route() -> None:
    """The skip above means the route is absent, not that the walker is blind: it finds Assets' two routes."""
    assert routes("/v1/assets") >= {"/v1/assets", "/v1/assets/{record_id}"}
    assert routes("/v1/no-such-page") == set()


def test_ma447_the_golden_set_is_whole() -> None:
    """Fails closed (lesson 12): a missing index; a view or currency it lacks; a household-v5 debt without its GBP or
    INR sheet (the ids read from the figure set, not from the index); a named sheet without USD or EUR; the member's,
    missing and empty cases; or a file it names that is not there."""
    listed = cases()
    assert listed, f"{CASES_FILE} is missing or empty: write the goldens with MP_WRITE_GOLDEN=1"
    pages = {(c["asker"], c["view"], c["currency"]) for c in listed if c["doc"] == "debts" and c["empty"] is False}
    lacking = [w for w in (("akash", v, c) for v in VIEWS for c in CURRENCIES) if w not in pages]
    assert not lacking, f"cases.json lacks the pages {lacking}"
    sheets = {(c["asker"], c["id"], c["currency"]) for c in listed if c["doc"] == "debt"}
    debt_ids = [str(cast("dict[str, object]", d)["id"]) for d in cast("list[object]", v5()["debts"])]
    assert len(debt_ids) == 10, "household-v5 holds 10 debts"
    want_sheets = [("akash", i, c) for i in debt_ids for c in SHEET_CURRENCIES]
    want_sheets += [("akash", i, c) for i in EVERY_CURRENCY for c in CURRENCIES]
    lacking_sheets = [w for w in want_sheets if w not in sheets]
    assert not lacking_sheets, f"cases.json lacks the sheets {lacking_sheets}"
    files = {str(c["file"]) for c in listed}
    for file in (*MEMBER_CASES, "debt.missing.json", "debts.empty.json"):
        assert file in files, f"cases.json lacks {file}"
    assert [c["file"] for c in listed if c["empty"] is True] == ["debts.empty.json"]
    missing = [c["file"] for c in listed if not (DEBTS / str(c["file"])).is_file()]
    assert not missing, f"cases.json names files that are not there: {missing}"


def test_ma447_the_member_cases_are_asked_as_the_member() -> None:
    """Mashu's page and Akash's two records opened by Mashu are compared as Mashu asks, never as Akash."""
    by_file = {str(c["file"]): c for c in cases()}
    assert [by_file[f]["asker"] for f in MEMBER_CASES] == ["mashu", "mashu", "mashu"]
    assert {c["asker"] for c in cases()} == {"akash", "mashu"}


# ---------- the comparison bites (lesson 16): each fault it must report, planted in a copy of a real golden ----------


def mortgage_gbp() -> dict[str, Json]:
    return cast("dict[str, Json]", copy.deepcopy(golden("debt.akash.mortgage.GBP.json")))


def test_the_comparison_passes_a_debt_golden_against_itself() -> None:
    assert differences(mortgage_gbp(), mortgage_gbp()) == []


def test_the_comparison_names_a_changed_title_by_its_path() -> None:
    api = mortgage_gbp()
    was = api["title"]
    api["title"] = "Mortgage"
    assert differences(api, mortgage_gbp()) == [f"$.title: api='Mortgage' stub={was!r}"]


def test_the_comparison_names_a_dropped_section_and_an_extra_key() -> None:
    api = mortgage_gbp()
    sections = cast("list[Json]", api["sections"])
    api["sections"] = sections[:-1]
    api["stale"] = {"title": "behind"}
    found = differences(api, mortgage_gbp())
    assert f"$.sections: api has {len(sections) - 1} items, stub {len(sections)}" in found
    assert any(line.startswith("$.stale: api={") and line.endswith("stub=<missing>") for line in found)


def test_the_comparison_names_a_changed_balance_and_a_dropped_lock() -> None:
    api = mortgage_gbp()
    value = cast("dict[str, Json]", api["value"])
    was = value["amount"]
    value["amount"] = "1"
    assert differences(api, mortgage_gbp()) == [f"$.value.amount: api='1' stub={was!r}"]
    members = cast("dict[str, Json]", copy.deepcopy(golden("debt.mashu.mortgage.GBP.json")))
    lock = members.pop("lock")
    assert differences(members, golden("debt.mashu.mortgage.GBP.json")) == [f"$.lock: api=<missing> stub={lock!r}"]


def test_the_comparison_reads_a_page_golden_as_its_own_twin_and_a_currency_swap_as_a_fault() -> None:
    gbp = golden("debts.akash.household.GBP.json")
    assert differences(gbp, copy.deepcopy(gbp)) == []
    found = differences(golden("debts.akash.household.INR.json"), gbp)
    assert "$.currency: api='INR' stub='GBP'" in found


def test_debts_routes_are_served() -> None:
    """MA-447: both Debts routes exist, so no parity case can pass by being skipped."""
    assert routes(PAGE_ROUTE)
