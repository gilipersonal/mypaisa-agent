"""Home's documents on the wire (MA-388, home-slice-design §6): the web's names in camelCase, `from` for a segment's
start, amounts as decimal strings, ratios as numbers, an optional field omitted and never null, `masked` only when
true; and the published schema names the web's types, none of them nullable, so the generated TypeScript is the web's
own (`field?: T`)."""

import json
from datetime import date
from decimal import Decimal
from typing import Any

from fastapi import FastAPI

from mypaisa_agent.api.schemas.wealth import overview_out, own_owe_out, rates_out
from mypaisa_agent.domain.rates import DayRates
from mypaisa_agent.services.masking import mask_overview, mask_own_owe
from tests.home_docs import bare_overview, full_overview, full_own_owe

WEB_TYPES = {
    "Overview",
    "OwnOwe",
    "Rates",
    "PerPound",
    "Fig",
    "Meter",
    "StackItem",
    "Chip",
    "DueItem",
    "RunoffItem",
    "AxisTick",
    "RecordRow",
    "RecordEdit",
    "StartItem",
    "MetersPart",
    "StackPart",
    "DuePart",
    "RunoffPart",
    "RowsPart",
    "ListPart",
    "TextPart",
    "LinkPart",
    "OwnOwePart",
    "WealthCard",
    "CardRow",
    "Hero",
    "ViewOption",
    "RingPart",
    "PaidRow",
}


def wire(model: Any) -> Any:
    """The body as FastAPI sends it for these routes: by alias, with every None left out."""
    return json.loads(model.model_dump_json(by_alias=True, exclude_none=True))


def keys_anywhere(node: Any) -> set[str]:
    if isinstance(node, dict):
        return set(node) | {k for v in node.values() for k in keys_anywhere(v)}  # pyright: ignore[reportUnknownVariableType, reportUnknownArgumentType]
    if isinstance(node, list):
        return {k for v in node for k in keys_anywhere(v)}  # pyright: ignore[reportUnknownVariableType]
    return set()


def nulls_anywhere(node: Any) -> int:
    if node is None:
        return 1
    if isinstance(node, dict):
        return sum(nulls_anywhere(v) for v in node.values())  # pyright: ignore[reportUnknownVariableType]
    if isinstance(node, list):
        return sum(nulls_anywhere(v) for v in node)  # pyright: ignore[reportUnknownVariableType]
    return 0


def test_ma388_ac1_the_overview_is_camel_case_with_amounts_as_text_and_ratios_as_numbers() -> None:
    body = wire(overview_out(full_overview()))
    assert body["hero"]["net"] == {"amount": "859224", "currency": "GBP"}
    card = body["rows"][0]["columns"][0][0]
    assert card["asideFig"]["amount"] == "2024"
    meters = card["parts"][0]
    assert meters["kind"] == "meters"
    assert meters["items"][0]["share"] == 0.71
    assert meters["items"][0]["noteFig"] == {"amount": "1234", "currency": "GBP", "pre": "of which "}
    row = card["parts"][4]["items"][0]
    assert row["alt"] == {"amount": "45724700", "currency": "INR", "pre": "≈ "}
    assert row["edit"]["recordId"] == "property_1"
    assert row["edit"]["current"] == "415000"
    assert card["parts"][3]["axis"] == [{"label": "2026", "at": 0.0}, {"label": "2036", "at": 1.0}]
    assert card["parts"][1]["items"][0]["noteAfter"] == " today"
    assert body["rows"][1]["columns"][0][0] == {"id": "due", "title": "", "aside": "", "parts": []}
    assert not {k for k in keys_anywhere(body) if "_" in k}


def test_ma388_ac1_an_optional_field_is_left_out_never_null_and_masked_only_when_true() -> None:
    body = wire(overview_out(bare_overview()))
    assert "net" not in body["hero"]
    assert "masked" not in body
    assert nulls_anywhere(body) == 0
    full = overview_out(full_overview()).model_dump(by_alias=True, exclude_none=True)
    assert "masked" not in full


def test_ma388_ac4_a_masked_document_says_so_on_the_wire_with_every_amount_zero() -> None:
    body = wire(overview_out(mask_overview(full_overview())))
    assert body["masked"] is True
    assert body["hero"]["net"]["amount"] == "0"
    assert "edit" not in body["rows"][0]["columns"][0][0]["parts"][4]["items"][0]
    owe = wire(own_owe_out(mask_own_owe(full_own_owe())))
    assert owe["masked"] is True
    assert {owe["own"]["amount"], owe["owe"]["amount"], owe["kinds"][0]["fig"]["amount"]} == {"0"}


def test_ma388_ac1_own_owe_is_camel_case_and_a_segment_starts_from() -> None:
    body = wire(own_owe_out(full_own_owe()))
    assert {"ownLabel", "oweLabel", "ofOwn", "oweShare", "oweShareText", "nothingOwed"} <= set(body)
    ring = body["kinds"][0]
    assert ring["from"] == 0.0
    assert ring["arc"] == 0.5
    assert ring["shareText"] == "74.1%"
    assert "start" not in ring
    assert "alt" not in body["loans"][0]
    assert body["paid"][0]["fig"]["amount"] == "0"


def test_ma388_ac1_rates_are_the_day_and_each_currencys_units_to_the_pound_as_text() -> None:
    rates = DayRates(
        day=date(2026, 12, 1),
        per_pound={"GBP": Decimal(1), "INR": Decimal("110.180"), "USD": Decimal("1.2485"), "EUR": Decimal("1.17")},
        source="ECB",
        prices_close=date(2026, 12, 1),
    )
    assert wire(rates_out(rates)) == {
        "day": "2026-12-01",
        "perPound": {"GBP": "1", "INR": "110.18", "USD": "1.2485", "EUR": "1.17"},
    }


# ---------- the published schema (backend/openapi.json, read by the web's generated client) ----------


def schemas(app: FastAPI) -> dict[str, Any]:
    return app.openapi()["components"]["schemas"]


def test_ma388_ac1_the_schema_names_the_webs_types(app: FastAPI) -> None:
    published = schemas(app)
    assert set(published) >= WEB_TYPES
    assert not {name for name in published if name.endswith(("-Output", "-Input"))}


def test_ma388_ac1_no_field_of_homes_documents_is_nullable(app: FastAPI) -> None:
    published = json.dumps({name: schemas(app)[name] for name in WEB_TYPES})
    assert '"null"' not in published
    assert "anyOf" not in published


def test_ma388_ac1_an_optional_field_is_not_required_and_masked_is_only_true(app: FastAPI) -> None:
    published = schemas(app)
    overview = published["Overview"]
    assert set(overview["required"]) == {"empty", "head", "view", "views", "currency", "hero", "rows", "foot"}
    assert overview["properties"]["masked"] == {"const": True, "title": "Masked", "type": "boolean"}
    assert set(published["Fig"]["required"]) == {"amount", "currency"}
    assert published["Fig"]["properties"]["amount"]["type"] == "string"
    assert "from" in published["RingPart"]["required"]
    assert set(published["PerPound"]["required"]) == {"GBP", "INR", "USD", "EUR"}
    assert set(published["Rates"]["required"]) == {"day", "perPound"}


def test_ma388_ac1_the_three_routes_are_published_with_their_refusals(app: FastAPI) -> None:
    paths = app.openapi()["paths"]
    for path in ("/v1/overview", "/v1/own-owe", "/v1/rates"):
        answers = paths[path]["get"]["responses"]
        assert {"200", "401", "403", "503"} <= set(answers)
    params = {p["name"]: p for p in paths["/v1/overview"]["get"]["parameters"]}
    assert set(params) == {"view", "currency"}
    assert params["currency"]["schema"]["default"] == "GBP"
    assert params["view"]["schema"]["default"] == "household"
