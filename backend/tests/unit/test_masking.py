"""A viewer's documents are masked as privacy mode masks them (MA-388 AC4, ARCHITECTURE §11): `masked`, every amount 0
wherever it sits, no `edit`, and nothing else changed. The walk is generic, so it is checked against every amount the
documents can hold, found by walking them independently of the code under test."""

from collections.abc import Iterator
from decimal import Decimal
from typing import cast

from pydantic import BaseModel

from mypaisa_agent.domain.overview import Fig, Overview, OwnOwe, RecordRow
from mypaisa_agent.services.masking import mask_overview, mask_own_owe
from tests.home_docs import bare_overview, full_overview, full_own_owe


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
    doc = full_overview()
    assert without_amounts_or_edits(mask_overview(doc)) == without_amounts_or_edits(doc)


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
    assert masked.owe_share == doc.owe_share
    assert masked.kinds[0].share_text == "74.1%"
    assert without_amounts_or_edits(masked) == without_amounts_or_edits(doc)


def test_the_walk_reads_every_part_of_the_sample() -> None:
    """The sample holds every kind of part, so a part the mask missed would show above."""
    kinds = {str(getattr(node, "kind", "")) for _, node in walk(full_overview()) if isinstance(node, BaseModel)}
    assert {"meters", "stack", "due", "runoff", "rows", "list", "text", "link", "ownowe"} <= kinds
    assert isinstance(mask_overview(full_overview()), Overview)
