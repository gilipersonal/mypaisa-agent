"""A viewer's documents are masked as privacy mode masks them (MA-388 AC4, ARCHITECTURE §11): `masked`, every amount 0
wherever it sits, no `edit`, and nothing else changed. The walk is generic, so it is checked against every amount the
documents can hold, found by walking them independently of the code under test. Since MA-452 a private key detail (the
account number) is hidden too, so a masked document never carries one. Since MA-396 Assets' two documents are masked in
their words as well: an amount is planted in every string they can hold, and none is found after."""

from collections.abc import Callable, Iterator
from decimal import Decimal
from typing import TypeAliasType, cast, get_args

import pytest
from pydantic import BaseModel

from mypaisa_agent.domain.asset_sheet import AssetSheet, KeyDetail
from mypaisa_agent.domain.assets import (
    AssetsPage,
    GroupRest,
    ListRow,
    PartCross,
    PartsChart,
    RowPic,
    RowSource,
    SheetTrail,
)
from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.overview import Fig, Meter, Overview, OwnOwe, RecordRow, TextPart
from mypaisa_agent.services.masking import (
    AS_SENT,
    NAMES,
    SPOKEN,
    mask_asset,
    mask_assets,
    mask_document,
    mask_overview,
    mask_own_owe,
)
from mypaisa_agent.wealth.asset_sheet import compose_asset
from mypaisa_agent.wealth.own_owe import apart
from tests.home_docs import bare_overview, full_overview, full_own_owe
from tests.unit.test_assets_service import full_page, full_sheet
from tests.unit.test_wealth_asset_sheet import changed, read


def walk(node: object, path: str = "$") -> Iterator[tuple[str, object]]:
    """Every value in a document with its path, depth first."""
    yield path, node
    if isinstance(node, BaseModel):
        for name in type(node).model_fields:
            yield from walk(getattr(node, name), f"{path}.{name}")
    elif isinstance(node, tuple):
        for i, item in enumerate(cast("tuple[object, ...]", node)):
            yield from walk(item, f"{path}[{i}]")


def figs(doc: BaseModel) -> dict[str, Fig]:
    return {path: node for path, node in walk(doc) if isinstance(node, Fig)}


def without_amounts_or_edits(doc: BaseModel) -> list[tuple[str, object]]:
    """Every leaf that is neither an amount nor an edit, nor under one, nor `masked`: what the mask must leave alone."""
    return [
        (path, node)
        for path, node in walk(doc)
        if not isinstance(node, BaseModel | tuple) and not path.endswith((".amount", ".masked")) and ".edit" not in path
    ]


def test_ma388_ac4_every_amount_in_the_overview_is_zero_and_it_says_masked() -> None:
    doc = full_overview()
    masked = mask_overview(doc)
    assert masked.masked is True
    before, after = figs(doc), figs(masked)
    assert len(before) >= 15  # every place an amount can sit is in the sample
    assert any(f.amount != 0 for f in before.values())
    assert before.keys() == after.keys()
    assert {p: f.amount for p, f in after.items()} == dict.fromkeys(after, Decimal(0))
    assert {p: f.currency for p, f in after.items()} == {p: f.currency for p, f in before.items()}


def test_ma388_ac4_a_masked_overview_has_no_edit() -> None:
    masked = mask_overview(full_overview())
    rows = [node for _, node in walk(masked) if isinstance(node, RecordRow)]
    assert rows
    assert all(r.edit is None for r in rows)
    assert all(node is None for path, node in walk(masked) if path.endswith(".edit"))


def test_ma388_ac4_the_words_shares_and_layout_stay_as_composed() -> None:
    """All but a bar's share of net worth, which is what is owned less what is owed (MA-479)."""

    def but_the_bars(doc: Overview) -> list[tuple[str, object]]:
        bars = [path for path, node in walk(doc) if isinstance(node, Meter)]
        assert bars
        own = {f"{bar}.{name}" for bar in bars for name in ("share", "note", "aria")}
        return [(path, node) for path, node in without_amounts_or_edits(doc) if path not in own]

    doc = full_overview()
    masked = mask_overview(doc)
    assert but_the_bars(masked) == but_the_bars(doc)
    before, after = (next(node for _, node in walk(d) if isinstance(node, Meter)) for d in (doc, masked))
    assert (before.share, before.note, before.aria) == (Decimal("0.71"), "71% · 7 records", "United Kingdom, 71%")
    assert (after.share, after.note, after.aria) == (None, "7 records", "United Kingdom")


def test_ma388_ac4_masking_leaves_the_composed_document_as_it_was() -> None:
    doc = full_overview()
    copy = doc.model_copy(deep=True)
    mask_overview(doc)
    assert doc == copy
    assert doc.masked is False


def test_ma388_ac4_an_empty_households_overview_is_masked_too() -> None:
    masked = mask_overview(bare_overview())
    assert masked.masked is True
    assert masked.hero.net is None
    assert without_amounts_or_edits(masked) == without_amounts_or_edits(bare_overview())


def test_ma388_ac4_what_we_own_and_owe_is_masked_the_same_way() -> None:
    doc = full_own_owe()
    masked = mask_own_owe(doc)
    assert isinstance(masked, OwnOwe)
    assert masked.masked is True
    before, after = figs(doc), figs(masked)
    assert len(before) == 6  # own, owe, a kind's fig and alt, a loan's fig, a paid row's fig
    assert before.keys() == after.keys()
    assert all(f.amount == 0 for f in after.values())
    assert masked.kinds[0].share_text == "74.1%"
    assert (doc.owe_share, doc.owe_share_text) == (Decimal("0.05"), "5%")
    assert (masked.owe_share, masked.owe_share_text) == (None, None)  # MA-479: neither set against the other
    assert without_amounts_or_edits(masked) == without_amounts_or_edits(apart(doc))


def test_ma479_a_share_is_sent_to_four_places_and_a_viewers_words_take_the_place_of_the_rest() -> None:
    share = Decimal(752400) / Decimal(1178527)
    doc = full_own_owe()
    ring = doc.kinds[0].model_copy(update={"share": share, "arc": share})
    assert mask_own_owe(doc.model_copy(update={"kinds": (ring,)})).kinds[0].share == Decimal("0.6384")
    said = TextPart(kind="text", text="Home; Mortgage; Flat", to_viewer="Home; Flat; Mortgage")
    assert mask_document(said).text == "Home; Flat; Mortgage"
    assert (
        mask_document(TextPart(kind="text", text="Each loan frees its payment.")).text == "Each loan frees its payment."
    )


def test_the_walk_reads_every_part_of_the_sample() -> None:
    """The sample holds every kind of part, so a part the mask missed would show above."""
    kinds = {str(getattr(node, "kind", "")) for _, node in walk(full_overview()) if isinstance(node, BaseModel)}
    assert {"meters", "stack", "due", "runoff", "rows", "list", "text", "link", "ownowe"} <= kinds
    assert isinstance(mask_overview(full_overview()), Overview)


# ---------- MA-452: a private key detail is hidden with the amounts ----------

DOTS = "\u2022\u2022\u2022\u2022"
NUMBER = "556677001234"  # made up, never a household's


def filled_mis() -> AssetSheet:
    """household-v5's MIS with a made-up account number and the other details, as an admin reads it."""
    _, base = read()
    a = changed(base, "mis_1", attrs={"account_number": NUMBER, "held_with": "Post Office", "scheme": "MIS"})
    reader, _ = read()
    return compose_asset(a, reader, "mis_1", "INR")


def details(doc: BaseModel) -> list[KeyDetail]:
    return [node for _, node in walk(doc) if isinstance(node, KeyDetail)]


def test_ma452_a_masked_sheet_never_carries_the_account_number() -> None:
    doc = filled_mis()
    masked = mask_document(doc)
    (number,) = [r for r in details(masked) if r.id == "account_number"]
    assert (number.value, number.private, number.edit) == (DOTS, True, None)
    text = masked.model_dump_json()
    assert NUMBER not in text
    assert "5566 7700 1234" not in text
    assert "5566 7700 1234" in doc.model_dump_json()  # the sample carries it before the mask


def test_ma452_the_other_key_details_stay_as_composed_and_lose_their_pencils() -> None:
    doc = filled_mis()
    masked = mask_document(doc)
    before = {r.id: r for r in details(doc)}
    after = {r.id: r for r in details(masked)}
    assert before.keys() == after.keys()
    assert all(r.edit is not None for i, r in before.items() if i != "read_from")
    assert all(r.edit is None for r in after.values())
    for i in before.keys() - {"account_number"}:
        assert after[i] == before[i].model_copy(update={"edit": None}), i
    assert after["held_with"].value == "Post Office"


def test_ma452_a_not_applicable_account_number_is_not_private_and_stays_in_words() -> None:
    reader, a = read()
    masked = mask_document(compose_asset(a, reader, "mis_1", "INR"))
    (number,) = [r for r in details(masked) if r.id == "account_number"]
    assert (number.value, number.private, number.blank) == ("Not applicable", False, True)


def test_ma452_the_overview_and_own_owe_masks_are_the_same_walk() -> None:
    doc = full_overview()
    assert mask_overview(doc) == mask_document(doc).model_copy(update={"masked": True})


def test_ma484_ac5_a_viewer_is_sent_no_records_part_of_its_kind_and_no_split_both_ways() -> None:
    some = Fig(amount=Decimal(300), currency="GBP")
    left = GroupRest(label="The other 2 funds", total=some, part=Decimal("0.4"))
    row = ListRow(
        id="x",
        href="/assets/x",
        lead="Fu",
        name="A fund",
        note="Akash",
        fig=some,
        rest_if=left,
        part=Decimal("0.6"),
        what="mutual_fund",
        where="GB",
    )
    chart = PartsChart(
        title="What it is made of",
        of="of what we own",
        switches=(),
        cross=(PartCross(a="cash", b="akash", share=Decimal(1)),),
    )
    seen, hidden = mask_document(row), mask_document(chart)
    assert (seen.part, seen.fig.amount, seen.name) == (None, 0, "A fund")
    assert seen.rest_if is not None
    assert (seen.rest_if.part, seen.rest_if.label) == (None, "The other 2 funds")
    assert (hidden.cross, hidden.title) == (None, "What it is made of")


# ---------- MA-396: Assets' words ----------

PLANTED = "£98,765 and 4.5 lakh, 87.125 units \u00d7 ₹12.34"
MASK = f"£{DOTS} and {DOTS}, {DOTS} units \u00d7 ₹{DOTS}"
HEARD = "hidden and hidden, hidden units \u00d7 hidden"


def said_anything(node: object) -> object:
    """The document with the same amount in every string of it, whatever field it is in."""
    match node:
        case str():
            return PLANTED
        case BaseModel():
            return node.model_copy(update={n: said_anything(getattr(node, n)) for n in type(node).model_fields})
        case tuple():
            return tuple(said_anything(item) for item in cast("tuple[object, ...]", node))
        case _:
            return node


def strings(node: object, model: str = "", field: str = "") -> Iterator[tuple[str, str, str]]:
    """Every string with the model and the field that hold it."""
    if isinstance(node, str):
        yield model, field, node
    elif isinstance(node, BaseModel):
        for name in type(node).model_fields:
            yield from strings(getattr(node, name), type(node).__name__, name)
    elif isinstance(node, tuple):
        for item in cast("tuple[object, ...]", node):
            yield from strings(item, model, field)


def seen_by_a_viewer(doc: AssetsPage | AssetSheet) -> BaseModel:
    return mask_assets(doc) if isinstance(doc, AssetsPage) else mask_asset(doc)


@pytest.mark.parametrize("sample", [full_page, full_sheet])
def test_ma396_an_amount_in_any_string_is_masked(sample: Callable[[], AssetsPage | AssetSheet]) -> None:
    planted = cast("AssetsPage | AssetSheet", said_anything(sample()))
    found = list(strings(seen_by_a_viewer(planted)))
    assert len(found) > 80
    for model, field, value in found:
        if field in AS_SENT:
            assert value == PLANTED
        elif field == "brief":  # an island's figure in short (MA-497), taken away whole
            assert not value
        elif (model, field) in NAMES:
            assert "£98,765" not in value
            assert "₹12.34" not in value
        else:
            assert value in {HEARD if field in SPOKEN else MASK, DOTS}, (model, field)


def test_ma396_what_the_mask_leaves_as_sent_is_an_id_a_link_or_a_closed_word() -> None:
    """A string kept by its field's name must be one of these: a new one, free text above all, is decided on here."""
    kept, met = set[tuple[str, str]](), set[type[DomainModel]]()

    def visit(kind: object, model: str, field: str) -> None:
        if isinstance(kind, TypeAliasType):
            visit(kind.__value__, model, field)
        elif isinstance(kind, type) and issubclass(kind, DomainModel):
            if kind not in met:
                met.add(kind)
                for name, info in kind.model_fields.items():
                    visit(info.annotation, kind.__name__, name)
        elif kind is str and field in AS_SENT:
            kept.add((model, field))
        else:
            for part in get_args(kind):
                visit(part, model, field)

    visit(AssetsPage, "", "")
    visit(AssetSheet, "", "")
    assert len(met) > 100
    assert {field for _, field in kept} == {"id", "href", "icon", "key", "kind", "record", "view", "where", "who"}
    assert {model for model, field in kept if field in {"kind", "record", "view"}} == {"KindTo", "RecordTo", "ViewTo"}
    # a part of an asset's picture, named by the drawing's own word for it (MA-489)
    assert {model for model, field in kept if field == "key"} == {"PicSay", "PicSum", "TimePair", "WhatIfOut"}
    # the members a record on an island counts for, by their ids, and its country's two letters (MA-497), which every
    # record's picture has as well (MA-503)
    assert {model for model, field in kept if field == "who"} == {"IsleThing"}
    assert {model for model, field in kept if field == "where"} == {"AssetSheet", "IsleThing", "ListRow"}


def test_ma396_the_documents_say_they_are_masked_and_the_composed_ones_stay_as_they_were() -> None:
    page, sheet = full_page(), full_sheet()
    before = (page.model_copy(deep=True), sheet.model_copy(deep=True))
    masked = (mask_assets(page), mask_asset(sheet))
    assert [d.masked for d in masked] == [True, True]
    assert (page, sheet) == before
    assert [d.masked for d in before] == [False, False]
    assert all(f.amount == 0 for d in masked for f in figs(d).values())


def test_ma396_a_masked_sheet_has_no_units_and_no_trail_that_was_only_a_what_if() -> None:
    sheet = full_sheet().model_copy(update={"secret": "87.125", "trail": SheetTrail(title="How it got here", steps=())})
    masked = mask_asset(sheet)
    assert (masked.secret, masked.trail) == (None, None)


def test_ma396_what_sets_a_loan_against_its_home_and_what_names_a_file_go() -> None:
    house = RowPic(kind="house", share=Decimal("0.4"))
    block = RowPic(kind="block", share=Decimal("0.4"), up=True)
    assert (mask_document(house).share, mask_document(block).share) == (None, Decimal("0.4"))
    source = RowSource(kind="file", file="0" * 32, n=1)
    assert mask_document(source) == RowSource(kind="file")
    detail = KeyDetail(id="provider", label="Provider", value="Elm", document_id="0" * 32)
    assert mask_document(detail) == KeyDetail(id="provider", label="Provider", value="Elm")
