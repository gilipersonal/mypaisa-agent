"""The islands as a viewer is sent them (MA-497, docs/backend/isles-design.md §4): the lengths that give an amount away
taken out, the words and the days kept, and nothing that moves however much there is (lesson 71). That every new length
is decided on, and that the whole of Home and Assets stands still, `test_masking_pictures.py` holds with the rest."""

import copy
from collections.abc import Iterator
from decimal import Decimal
from typing import cast

import pytest
from pydantic import ValidationError

from mypaisa_agent.domain.bits import Bit
from mypaisa_agent.domain.isles import Isles
from mypaisa_agent.domain.money import Money
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.services.masking import mask_assets, mask_isles
from tests.isles_docs import TODAY, full_isles
from tests.seedkit import PORTFOLIO
from tests.unit.test_assets_service import full_page
from tests.unit.test_masking import DOTS, PLANTED, figs, said_anything, strings
from tests.unit.test_masking_pictures import HOME, HOUSEHOLDS, MONEY, ONE_ROUNDING, PAGE, UNITS, field, read, sent
from tests.viewer import GUEST, Doc, World, leaves, moved, scaled, sharing, worlds

ALWAYS_ONE = {"$.kinds.part", "$.kinds.things.part", "$.stones.part"}
THERE_OR_NOT = {f"$.{of}.kinds.{name}" for of in ("members", "places") for name in ("share", "ofIsle")}
NOT_A_BAR = {"$.kinds.who.share", "$.kinds.where.share", "$.kinds.soon.share", "$.members.share", "$.places.share"}
COUNTED = {"$.kinds.who.count", "$.kinds.where.count", "$.kinds.soon.count", "$.kinds.types.count"}
TIME = {"$.kinds.things.gone"}


def isles_in(docs: dict[str, Doc], path: str) -> Doc | None:
    doc = docs[path]
    return cast("Doc | None", (cast("Doc", doc["page"]) if path == HOME else doc).get("isles"))


def all_isles(asker: str = GUEST) -> Iterator[Doc]:
    for name in HOUSEHOLDS:
        for path in (HOME, PAGE):
            found = isles_in(sent(name, asker), path)
            assert found is not None, (name, path)
            yield found


def numbers(isles: Doc) -> dict[str, set[float]]:
    """Every number of the islands but an amount, which is a string, by where it sits."""
    found: dict[str, set[float]] = {}
    for path, value in leaves(isles):
        if isinstance(value, int | float) and not isinstance(value, bool):
            found.setdefault(field(path), set()).add(value)
    return found


# ---------- by hand, on every field ----------


def test_ma497_what_gives_an_amount_away_goes_and_what_does_not_stays() -> None:
    whole, seen = full_isles(), mask_isles(full_isles())
    assert (whole.even, seen.even) == (False, True)
    assert seen.today == whole.today == TODAY
    assert {f.amount for f in figs(seen).values()} == {Decimal(0)}
    [isle], [was] = seen.kinds, whole.kinds
    assert (isle.part, isle.brief, isle.pct, isle.count) == (1, "", was.pct, was.count)
    assert [(p.id, p.label, p.share, p.count) for p in (*isle.who, *isle.where, *isle.soon)] == [
        (p.id, p.label, 0, p.count) for p in (*was.who, *was.where, *was.soon)
    ]
    for thing, before in zip(isle.things, was.things, strict=True):
        assert (thing.part, thing.up, thing.down, thing.drawn) == (1, None, None, None)
        kept = ("id", "name", "short", "href", "note", "built", "pays", "gone", "locked", "tags", "who", "where")
        assert {n: getattr(thing, n) for n in kept} == {n: getattr(before, n) for n in kept}
    assert seen.stones is not None
    [stone] = seen.stones
    assert (stone.part, stone.repaid, stone.on, stone.short) == (1, None, "property", "Car loan")
    for one in (*seen.members, *seen.places):
        assert one.share == 0
        assert [(k.share, k.of_isle, k.brief) for k in one.kinds] == [(1, 1, ""), (0, 0, "")]


def test_ma497_a_piece_of_a_changes_sentence_is_words_or_an_amount_never_both() -> None:
    """So no amount sits in a string, and masking the figures masks the sentence."""
    for made in ({}, {"text": "£90", "fig": Fig(amount=Decimal(90), currency="GBP")}):
        with pytest.raises(ValidationError, match="words or an amount"):
            Bit.model_validate(made)


def test_ma497_the_two_pages_mask_them_alike() -> None:
    page = full_page().model_copy(update={"isles": full_isles()})
    assert mask_assets(page).isles == mask_isles(full_isles())


def test_ma497_an_amount_somebody_typed_in_a_name_is_hidden_on_an_island_too() -> None:
    planted = cast("Isles", said_anything(full_isles()))
    seen = [(model, name, text) for model, name, text in strings(mask_isles(planted)) if text == PLANTED]
    assert {(model, name) for model, name, _ in seen} >= {("IsleThing", "who"), ("IsleThing", "where")}
    assert {name for _, name, _ in seen} == {"id", "href", "who", "where", "tone", "currency", "way"}
    names = [t.short for k in mask_isles(planted).kinds for t in k.things]
    assert names
    assert all(DOTS in n for n in names)


# ---------- of every household there is ----------


@pytest.mark.parametrize("path", [HOME, PAGE])
@pytest.mark.parametrize("name", HOUSEHOLDS)
def test_ma502_qa_s10_a_viewer_is_sent_the_households_day_which_is_no_amount(name: str, path: str) -> None:
    mine, theirs = isles_in(sent(name, "akash"), path), isles_in(sent(name, GUEST), path)
    assert mine is not None
    assert theirs is not None
    assert theirs["today"] == mine["today"] == worlds()[name].clock.now().date().isoformat()


def test_ma497_every_number_left_is_the_same_for_all_a_count_or_time() -> None:
    found: dict[str, set[float]] = {}
    for isles in all_isles():
        assert isles["even"] is True
        for path, values in numbers(isles).items():
            found.setdefault(path, set()).update(values)
    assert found.keys() == ALWAYS_ONE | THERE_OR_NOT | NOT_A_BAR | COUNTED | TIME
    assert {p: found[p] for p in ALWAYS_ONE} == {p: {1} for p in ALWAYS_ONE}
    assert {p: found[p] for p in NOT_A_BAR} == {p: {0} for p in NOT_A_BAR}
    assert all(found[p] <= {0, 1} for p in THERE_OR_NOT)


@pytest.mark.parametrize("change", [MONEY, UNITS])
@pytest.mark.parametrize("name", HOUSEHOLDS)
def test_ma497_a_viewers_islands_stand_still_however_much_there_is(name: str, change: str) -> None:
    for path in (HOME, PAGE):
        before, after = isles_in(sent(name), path), isles_in(sent(name, change=change), path)
        assert before is not None
        assert moved(before, after, ONE_ROUNDING) == {}


def test_ma497_and_the_check_sees_a_members_move() -> None:
    """Three times the assets beside the same debts: a stone is a third of the size it was. One record alone worth more
    moves every other length there is."""
    before, after = (isles_in(sent("v5", "akash", c), HOME) for c in (None, MONEY))
    assert "$.stones.part" in {field(p) for p in moved(before, after, ONE_ROUNDING)}
    more = read(scaled(worlds()["v5"], only=["cash_1", "sbi_fd"]), "akash")
    seen = {field(p) for p in moved(before, isles_in(more, HOME), ONE_ROUNDING)}
    assert seen >= {
        "$.kinds.part",
        "$.kinds.brief",
        "$.kinds.things.part",
        "$.kinds.who.share",
        "$.kinds.soon.share",
        "$.members.share",
        "$.members.kinds.share",
        "$.members.kinds.ofIsle",
        "$.places.kinds.ofIsle",
    }


@pytest.mark.parametrize("record_id", ["home", "sbi_fd", "cash_1", "share_2"])
def test_ma497_nor_when_one_record_alone_is_worth_more(record_id: str) -> None:
    """No length moves. A per cent of one hidden amount in another does, as it does in what Assets sends them today."""
    after = read(scaled(worlds()["v5"], money=Decimal("1.002"), only=[record_id]), GUEST)
    said = {"$.kinds.pct", "$.members.pct", "$.places.pct", "$.kinds.changes.pct", "$.kinds.changes.note.text"}
    for path in (HOME, PAGE):
        found = moved(isles_in(sent("v5"), path), isles_in(after, path), ONE_ROUNDING)
        assert {field(p) for p in found} <= said


FLAT = "property_under_construction_1"


def more_drawn(world: World, by: int) -> World:
    """The loan on the flat drawn `by` times as far, its limit as it was."""
    store = copy.deepcopy(world.store)
    held = store.of(PORTFOLIO)
    (loan,) = [r for r, x in held.records.items() if (held.states[r].attrs | x.attrs).get("linked") == FLAT]
    was = held.states[loan].value
    more = Money(amount=was.amount * by, currency=was.currency)
    held.states[loan] = held.states[loan].model_copy(update={"value": more})
    return World(world.name, store, copy.deepcopy(world.clock))


@pytest.mark.parametrize("path", [HOME, PAGE])
def test_ma504_r1_f404_a_viewers_home_being_built_says_nothing_of_how_much_is_drawn(path: str) -> None:
    """Three times as much drawn lifts a member's walls and no viewer's: theirs are not sent at all."""
    more = more_drawn(worlds()["v5"], 3)

    def flat(docs: dict[str, Doc]) -> Doc:
        kinds = cast("list[Doc]", cast("Doc", isles_in(docs, path))["kinds"])
        (found,) = [t for k in kinds for t in cast("list[Doc]", k["things"]) if t["id"] == FLAT]
        return found

    before, after = flat(sent("v5", "akash")), flat(read(more, "akash"))
    assert 0 < cast("float", before["drawn"]) < cast("float", after["drawn"])
    seen, then = flat(sent("v5")), flat(read(more, GUEST))
    assert "drawn" not in seen
    assert seen == then


def test_ma497_the_per_cents_are_the_ones_assets_sends_a_viewer_already() -> None:
    page, isles = sent("v5")[PAGE], isles_in(sent("v5"), PAGE)
    assert isles is not None
    groups = {g["id"]: g for g in cast("list[Doc]", page["groups"])}
    for isle in cast("list[Doc]", isles["kinds"]):
        group = groups[isle["id"]]
        assert str(isle["pct"]).startswith(f"{group['shareText']} of ")
        assert isle["changes"] == group.get("changes", [])


def test_ma497_homes_islands_are_assets_and_a_member_shares_only_their_own() -> None:
    """One member shares: both pages show the same islands, of what counts for that member and nothing else."""
    world: World = sharing(worlds()["v5"], "mashu")
    docs = read(world, GUEST)
    home, assets = isles_in(docs, HOME), isles_in(docs, PAGE)
    assert home is not None
    assert assets is not None
    assert "stones" not in assets
    assert {k: v for k, v in home.items() if k != "stones"} == assets
    things = [t for k in cast("list[Doc]", assets["kinds"]) for t in cast("list[Doc]", k["things"])]
    assert things
    assert all("mashu" in cast("list[str]", t["who"]) for t in things)
    listed = [r["id"] for g in cast("list[Doc]", docs[PAGE]["groups"]) for r in cast("list[Doc]", g["rows"])]
    assert {t["id"] for t in things} <= set(listed)


def test_ma497_a_viewer_nobody_shares_with_has_todays_home() -> None:
    whole = sharing(worlds()["v5"], "nobody")
    docs = read(whole, GUEST)
    assert "isles" not in cast("Doc", docs[HOME]["page"])
    assert "isles" not in docs[PAGE]
    assert isles_in(read(whole, "akash"), HOME) is not None
