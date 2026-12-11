"""MA-388 AC6, the parity gate: on household-v5, for every view and currency, Home's documents from the api equal the
stub's. The stub writes the golden files (`web/src/lib/stub/golden-home.test.ts`, `MP_WRITE_GOLDEN=1`); the api here
reads household-v5 as the seed writes it into the fakes, asked as the stub asks (Akash, the household's admin). A
failure names each JSON path where the two differ, with both values."""

import copy
import json
from collections.abc import Iterator
from pathlib import Path
from typing import cast

import pytest
from fastapi.testclient import TestClient

from tests.golden.jsondiff import Json, differences
from tests.golden.seeded import app_for, asking, seeded

HOME = Path(__file__).parent / "home"
CASES_FILE = HOME / "cases.json"
VIEWS = ("household", "akash", "mashu", "mani")
CURRENCIES = ("GBP", "INR", "USD", "EUR")
DOCS = ("overview", "own-owe")
ROUTES = {"overview": "/v1/overview", "own-owe": "/v1/own-owe", "rates": "/v1/rates"}

type Case = dict[str, object]


def cases() -> list[Case]:
    """The golden set's index as the stub wrote it; empty when it is missing, which the wholeness test refuses."""
    if not CASES_FILE.is_file():
        return []
    return cast("list[Case]", json.loads(CASES_FILE.read_text(encoding="utf-8")))


def golden(file: str) -> Json:
    return cast("Json", json.loads((HOME / file).read_text(encoding="utf-8")))


def chosen(doc: str, *, empty: bool) -> list[Case]:
    return [c for c in cases() if c["doc"] == doc and c["empty"] is empty]


def ids(found: list[Case]) -> list[str]:
    return [str(c["file"]) for c in found]


def ask(client: TestClient, case: Case) -> Json:
    doc = str(case["doc"])
    params = {} if doc == "rates" else {"view": str(case["view"]), "currency": str(case["currency"])}
    response = client.get(ROUTES[doc], params=params)
    assert response.status_code == 200, f"{case['file']}: {response.status_code} {response.text}"
    return cast("Json", response.json())


def assert_same(case: Case, api: Json) -> None:
    found = differences(api, golden(str(case["file"])))
    assert not found, f"{case['file']} differs from the stub in {len(found)} places:\n" + "\n".join(found)


@pytest.fixture(scope="module")
def household() -> Iterator[TestClient]:
    with asking(app_for(*seeded()), "akash") as client:
        yield client


@pytest.fixture(scope="module")
def empty() -> Iterator[TestClient]:
    with asking(app_for(*seeded(empty=True)), "akash") as client:
        yield client


@pytest.mark.parametrize("case", chosen("overview", empty=False), ids=ids(chosen("overview", empty=False)))
def test_ma388_ac6_overview_equals_the_stub(household: TestClient, case: Case) -> None:
    assert_same(case, ask(household, case))


@pytest.mark.parametrize("case", chosen("own-owe", empty=False), ids=ids(chosen("own-owe", empty=False)))
def test_ma388_ac6_own_owe_equals_the_stub(household: TestClient, case: Case) -> None:
    assert_same(case, ask(household, case))


def test_ma388_ac6_rates_equal_the_stub(household: TestClient) -> None:
    (case,) = chosen("rates", empty=False)
    assert_same(case, ask(household, case))


def test_ma388_ac6_empty_household_equals_the_stub(empty: TestClient) -> None:
    found = chosen("overview", empty=True) + chosen("own-owe", empty=True)
    assert sorted(str(c["doc"]) for c in found) == ["overview", "own-owe"]
    failures: list[str] = []
    for case in found:
        failures += [f"{case['file']} {line}" for line in differences(ask(empty, case), golden(str(case["file"])))]
    assert not failures, "the empty household differs from the stub:\n" + "\n".join(failures)


def test_ma388_ac6_the_golden_set_is_whole() -> None:
    """Fails closed (lesson 12): a missing index, a view or currency it lacks, or a file it names that is not there."""
    listed = cases()
    assert listed, f"{CASES_FILE} is missing or empty: write the goldens with MP_WRITE_GOLDEN=1"
    have = {(c["doc"], c["view"], c["currency"]) for c in listed if c["empty"] is False and c["asker"] == "akash"}
    lacking = [(d, v, c) for d in DOCS for v in VIEWS for c in CURRENCIES if (d, v, c) not in have]
    assert not lacking, f"cases.json lacks {lacking}"
    assert sorted(str(c["doc"]) for c in listed if c["empty"] is True) == ["overview", "own-owe"]
    assert [c["doc"] for c in listed if c["doc"] == "rates"] == ["rates"]
    missing = [c["file"] for c in listed if not (HOME / str(c["file"])).is_file()]
    assert not missing, f"cases.json names files that are not there: {missing}"


# ---------- the comparison bites (lesson 16): each fault it must report, planted in a copy of a real golden ----------


def household_gbp() -> dict[str, Json]:
    return cast("dict[str, Json]", copy.deepcopy(golden("overview.akash.household.GBP.json")))


def test_the_comparison_passes_a_golden_against_itself() -> None:
    assert differences(household_gbp(), household_gbp()) == []


def test_the_comparison_names_a_changed_amount_by_its_path() -> None:
    api = household_gbp()
    cast("dict[str, dict[str, Json]]", api["hero"])["net"] = {"amount": "859225", "currency": "GBP"}
    assert differences(api, household_gbp()) == ["$.hero.net.amount: api='859225' stub='859224'"]


def test_the_comparison_names_a_missing_and_an_extra_key() -> None:
    api = household_gbp()
    del api["foot"]
    api["masked"] = True
    found = differences(api, household_gbp())
    assert any(line.startswith("$.foot: api=<missing>") for line in found)
    assert "$.masked: api=True stub=<missing>" in found


def test_the_comparison_names_a_list_of_another_length() -> None:
    api = household_gbp()
    api["views"] = cast("list[Json]", api["views"])[:-1]
    assert "$.views: api has 3 items, stub 4" in differences(api, household_gbp())


def test_the_comparison_reads_numbers_to_1e_9_and_never_a_boolean_as_one() -> None:
    assert differences({"share": 0.1 + 0.2}, {"share": 0.3}) == []
    assert differences({"share": 1}, {"share": 1.0}) == []
    assert differences({"share": 0.3 + 2e-9}, {"share": 0.3}) != []
    assert differences({"flag": True}, {"flag": 1}) == ["$.flag: api=True stub=1"]
    assert differences({"amount": "1"}, {"amount": 1}) == ["$.amount: api='1' stub=1"]
