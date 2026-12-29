"""MA-499: a debt's whole account number never reaches a viewer. Debts are shown to a viewer in figures (Arun, 20 Dec
2026), so the page and a debt's sheet were sent as an admin reads them, the account number with them. It is looked for
in everything both routes answer, as it was typed and as it is set for reading, wherever the record can hold it: its key
detail, its name, the notes somebody typed and what its events say. The amounts stay. Every number here is made up."""

import json
import re
from typing import cast

import pytest
from fastapi.testclient import TestClient

from mypaisa_agent.services.masking import HIDDEN
from tests.golden.seeded import app_for, asking, seeded, with_viewer
from tests.seedkit import PORTFOLIO

type Doc = dict[str, object]

NUMBER = "556677001234"
SPACED = "5566 7700 1234"
DASHED = "55-66-77 001234"
OTHER = "998877665544"  # typed in a note, and in no record's own field
SHEETS = ("mortgage", "home_loan_2", "personal_loan_2", "car", "hdfc", "card")
PAGE = "/v1/debts"
ASSET = "saver"  # an account of household-v5's, given the same number: a debt's sheet does as its does
ROLES = {"akash": "admin", "mashu": "member", "mani": "member", "guest": "viewer"}
SHOWN = "The account number shows in full to everyone who can open this record; Hide amounts hides it."
KEPT = "The account number is not shown to a viewer."
PATHS = (PAGE, f"{PAGE}?currency=INR", *(f"{PAGE}/{i}" for i in SHEETS))


@pytest.fixture(scope="module")
def answers() -> dict[str, dict[str, str]]:
    """What an admin and a viewer are sent of household-v5, each debt holding the number wherever words can be typed."""
    store, clock = seeded()
    with_viewer(store)
    held = store.of(PORTFOLIO)
    for record_id in SHEETS:
        state, record = held.states[record_id], held.records[record_id]
        typed = {
            "account_number": NUMBER,
            "name": f"{state.attrs['name']} {SPACED}",
            "value_note": f"the balance of a/c {NUMBER}",
            "rate_note": f"account {DASHED}, floating",
            "estimate_basis": f"the statement of {SPACED} and of {OTHER}",
            "scheme": f"Loan {NUMBER}",
            "holders": f"Akash ({SPACED})",
            "held_with": "Harbour",
        }
        held.states[record_id] = state.model_copy(update={"attrs": {**state.attrs, **typed}})
        held.records[record_id] = record.model_copy(update={"attrs": {**record.attrs, **typed}})
    account, kept = held.states[ASSET], held.records[ASSET]
    held.states[ASSET] = account.model_copy(update={"attrs": {**account.attrs, "account_number": NUMBER}})
    held.records[ASSET] = kept.model_copy(update={"attrs": {**kept.attrs, "account_number": NUMBER}})
    held.members["mashu"] = held.members["mashu"].model_copy(update={"share_detail": True})  # a viewer opens hers
    app, out = app_for(store, clock), dict[str, dict[str, str]]()
    for who in ROLES:
        with asking(app, who) as client:
            out[who] = {path: read(client, path) for path in (*PATHS, f"/v1/assets/{ASSET}")}
    return out


def read(client: TestClient, path: str) -> str:
    response = client.get(path)
    assert response.status_code == 200, f"{path}: {response.text}"
    return response.text


def digits_in(text: str) -> str:
    """The text with nothing between its digits, so a number set out any way at all is found."""
    return re.sub(r"[\s-]", "", text)


def details(text: str) -> Doc:
    sections = cast("list[Doc]", cast("Doc", json.loads(text))["sections"])
    return next(s for s in sections if s["kind"] == "details")


def detail(text: str) -> Doc:
    return next(r for r in cast("list[Doc]", details(text)["rows"]) if r["id"] == "account_number")


@pytest.mark.parametrize("path", PATHS)
def test_ma499_a_viewer_is_sent_no_whole_account_number_of_a_debt(
    answers: dict[str, dict[str, str]], path: str
) -> None:
    seen = digits_in(answers["guest"][path])
    assert NUMBER not in seen
    assert OTHER not in seen


@pytest.mark.parametrize("path", PATHS)
def test_ma499_an_admin_still_reads_it(answers: dict[str, dict[str, str]], path: str) -> None:
    """The same documents with the number in them, so the check above is not blind."""
    assert NUMBER in digits_in(answers["akash"][path])


@pytest.mark.parametrize("record_id", SHEETS)
def test_ma499_the_key_detail_is_masked_as_an_assets_sheet_masks_it(
    answers: dict[str, dict[str, str]], record_id: str
) -> None:
    admin, viewer = (detail(answers[who][f"{PAGE}/{record_id}"]) for who in ("akash", "guest"))
    assert (admin["value"], admin["private"]) == (SPACED, True)
    assert (viewer["value"], viewer["private"], "edit" in viewer) == (HIDDEN, True, False)


@pytest.mark.parametrize("record_id", SHEETS)
@pytest.mark.parametrize("who", ROLES)
def test_ma499_each_role_reads_a_debts_number_as_it_reads_an_assets(
    answers: dict[str, dict[str, str]], who: str, record_id: str
) -> None:
    """MA-452, the owner's: shown in full to everyone who can open the record, which a member can; corrected by an admin
    alone; and never sent to a viewer. A debt's own row is an asset's, role by role, but for its pencil's record."""
    asset, debt = detail(answers[who][f"/v1/assets/{ASSET}"]), detail(answers[who][f"{PAGE}/{record_id}"])
    assert {k: v for k, v in debt.items() if k != "edit"} == {k: v for k, v in asset.items() if k != "edit"}
    assert ("edit" in debt, "edit" in asset) == (ROLES[who] == "admin", ROLES[who] == "admin")
    assert debt["value"] == (HIDDEN if ROLES[who] == "viewer" else SPACED)


@pytest.mark.parametrize("record_id", SHEETS)
@pytest.mark.parametrize("who", ROLES)
def test_ma499_a_viewer_is_never_told_the_number_shows_in_full(
    answers: dict[str, dict[str, str]], who: str, record_id: str
) -> None:
    """An asset's page tells a viewer the number is hidden with the amounts. A debt's amounts are not, so the api says
    what is true of the number alone."""
    foot = str(details(answers[who][f"{PAGE}/{record_id}"])["foot"])
    said, never = (KEPT, SHOWN) if ROLES[who] == "viewer" else (SHOWN, KEPT)
    assert foot.startswith(said)
    assert never not in foot


def test_ma499_the_amounts_of_a_debt_stay_shown_to_a_viewer(answers: dict[str, dict[str, str]]) -> None:
    """Arun, 20 Dec 2026: Debts are shown to everyone. Only the number goes."""
    for path in PATHS:
        admin, viewer = (cast("Doc", json.loads(answers[who][path])) for who in ("akash", "guest"))
        assert figures(viewer) == figures(admin)
        assert figures(viewer)
    assert "\u00a3223,080" in answers["guest"][f"{PAGE}/mortgage"] or "223080" in answers["guest"][f"{PAGE}/mortgage"]


def figures(value: object) -> list[object]:
    """Every amount in a document, in its order; a pencil's, which a viewer never has, left out."""
    if isinstance(value, dict):
        held = cast("Doc", value)
        if "amount" in held:
            return [held["amount"]]
        return [n for k, v in held.items() if k not in {"edit", "valueEdit"} for n in figures(v)]
    if isinstance(value, list):
        return [n for v in cast("list[object]", value) for n in figures(v)]
    return []
