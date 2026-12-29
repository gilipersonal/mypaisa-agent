"""An asset's page as a viewer is sent it: its picture (MA-489), its two tags (MA-491) and what rose or fell (MA-492),
Home's included (docs/backend/asset-page-design.md §5).

Looking for amounts alone passes (lesson 71 of `.claude/rules/independent-review.md`): a height, a share, a count of
units and a per cent each say an amount once it is set beside another. So every document is composed again with three
times the money, and with three times the units at a third of the price, and nothing a viewer is sent may move; then the
same with one record alone worth more, for a share of one hidden amount in another stands still while both grow. Each
check is shown to bite on a member's copy. What the shapes may still hold is a closed list, so that a length added to a
drawing is decided on here. The households are `tests/viewer.py`'s, all made up."""

import re
from collections import Counter
from collections.abc import Callable, Iterator
from decimal import Decimal
from functools import cache
from typing import Final, TypeAliasType, cast, get_args

import pytest

from mypaisa_agent.domain.asset_sheet import AssetSheet
from mypaisa_agent.domain.assets import Bit, Change, TagPart, Tags, TagTotal
from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.debt_drawn import DebtDrawn, DebtsDrawn
from mypaisa_agent.domain.isles import Isles
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.pictures import (
    Drawing,
    FlatDraw,
    GraphCol,
    GraphDraw,
    GraphRead,
    GraphYear,
    HoldingDraw,
    HomeDraw,
    PayoutsDraw,
    PicDay,
    PicFact,
    PicMonth,
    PicOwner,
    PicSay,
    PicStep,
    Picture,
    PicValue,
    PlanDraw,
    SliceDraw,
    StepsDraw,
    TermDraw,
)
from mypaisa_agent.services.masking import HIDDEN, UNDRAWN, mask_asset, mask_document
from mypaisa_agent.wealth.pictures import homes
from tests.golden.seeded import asking
from tests.unit.test_assets_service import full_sheet
from tests.unit.test_masking import MASK, said_anything, strings
from tests.viewer import GUEST, Doc, Json, World, get, leaves, moved, scaled, worlds

HOUSEHOLDS = ("v5", "every kind", "fees", "accounts", "pensions", "home board")
PAGE = "/v1/assets"
HOME = "/v1/home"
ONE_ROUNDING = 0.00101  # a number is sent to three places: the last may fall either way
MONEY: Final = "three times the money"
UNITS: Final = "three times the units at a third of the price"
CHANGES: dict[str, Callable[[World], World]] = {
    MONEY: lambda w: scaled(w, money=3),
    UNITS: lambda w: scaled(w, money=1, units=3),
}
KINDS = {"flat", "home", "slice", "steps", "payouts", "term", "holding", "plan", "graph"}

type Docs = dict[str, Doc]


def sheet(record_id: str) -> str:
    return f"{PAGE}/{record_id}"


def read(world: World, asker: str, *ids: str) -> Docs:
    """Assets, Home and every asset's page, or those of `ids` alone."""
    with asking(world.app(), asker) as client:
        both = {} if ids else {p: get(client, p, view="household", currency="GBP") for p in (PAGE, HOME)}
        return both | {r: get(client, sheet(r), currency="GBP") for r in ids or world.assets()}


@cache
def sent(name: str, asker: str = GUEST, change: str | None = None) -> Docs:
    """What `asker` is sent of a household, composed once for all the tests that read it."""
    return read(worlds()[name] if change is None else CHANGES[change](worlds()[name]), asker)


def pictures(docs: Docs) -> dict[str, Doc]:
    return {r: cast("Doc", doc["picture"]) for r, doc in docs.items() if "picture" in doc}


def kind_of(picture: Doc) -> str:
    return cast("str", cast("Doc", picture.get("draw", {"kind": "the section it leads with"}))["kind"])


def field(path: str) -> str:
    """Where a value sits, whichever of a list it is in."""
    return re.sub(r"\[\d+\]", "", path)


def listed(doc: Doc, name: str) -> list[Doc]:
    return cast("list[Doc]", doc.get(name, []))


# ---------- nothing a viewer is sent says how much there is ----------


def test_ma489_every_drawing_there_is_is_among_the_households() -> None:
    met = Counter(kind_of(p) for name in HOUSEHOLDS for p in pictures(sent(name)).values())
    assert met.keys() == KINDS | {"the section it leads with"}
    assert {cast("Doc", p["draw"])["of"] for p in pictures(sent("pensions")).values() if kind_of(p) == "graph"} == {
        "pension"
    }
    assert {cast("Doc", p["draw"])["of"] for p in pictures(sent("accounts")).values() if kind_of(p) == "graph"} == {
        "account"
    }


@pytest.mark.parametrize("change", CHANGES)
@pytest.mark.parametrize("name", HOUSEHOLDS)
def test_ma489_a_viewers_copy_is_the_same_however_much_there_is(name: str, change: str) -> None:
    """Every record, Assets and Home, with the debts as they are, which Debts tells a viewer."""
    after = sent(name, change=change)
    assert after.keys() == sent(name).keys()
    for what, before in sent(name).items():
        assert moved(before, after[what], ONE_ROUNDING) == {}, what


def test_ma489_the_check_sees_a_members_copy_move() -> None:
    """A home's split and what it says of it move with the money, the number held with the units, and Home's rise."""

    def seen(name: str, change: str) -> set[str]:
        after = sent(name, "akash", change)
        return {
            field(path)
            for what, before in sent(name, "akash").items()
            for path in moved(before, after[what], ONE_ROUNDING)
            if not path.endswith("amount")
        }

    richer = seen("v5", MONEY)
    assert richer >= {
        "$.picture.draw.owned",
        "$.picture.draw.owed",
        "$.picture.says.text.text",
        "$.page.months.netChange.pct",
        "$.page.months.netChange.note.text",
    }
    assert seen("v5", UNITS) >= {"$.picture.draw.held", "$.picture.facts.text"}


# One record of each drawing whose lengths set one hidden amount against another.
ALONE = {
    "v5": (
        "home",
        "savings_account_1",
        "sbi_fd",
        "mis_1",
        "kvp_1",
        "endowment_3",
        "lic",
        "ppfas",
        "share_2",
        "balanced",
        "property_under_construction_1",
        "property_1",
        "pune",
        "workplace_pension_1",
    ),
    "accounts": ("isa", "demat_m"),
    "pensions": ("grew", "one"),
}


@pytest.mark.parametrize(("name", "record_id"), [(n, r) for n, ids in ALONE.items() for r in ids])
def test_ma489_nor_when_one_record_alone_is_worth_three_times_as_much(name: str, record_id: str) -> None:
    """Its own page: its part of a whole moves here, and nowhere above."""
    after = read(scaled(worlds()[name], only=[record_id]), GUEST, record_id)
    assert moved(sent(name)[record_id], after[record_id], ONE_ROUNDING) == {}


# ---------- what may still be said of a part that is set apart ----------

THE_LOANS = frozenset({"home", "property_1", "property_under_construction_1", "pune"})  # each home with a loan on it
OF_THE_OWNED = re.compile(r"%|\b(?:own\w*|worth|valu\w*|equity|more|less|part|half|all|above|below)\b", re.IGNORECASE)


def still_said(docs: Docs) -> dict[tuple[str, str], str]:
    """The words of every sentence that stands in place of one set apart, a figure in them a dash."""
    return {
        (record_id, cast("str", say["key"])): "".join(cast("str", b.get("text", "-")) for b in listed(say, "quiet"))
        for record_id, picture in pictures(docs).items()
        for say in listed(picture, "says")
        if say.get("apart") and "quiet" in say
    }


def test_ma489_what_is_still_said_of_a_loan_is_no_share_and_says_nothing_of_what_is_owned() -> None:
    said = {(name, *at): words for name in HOUSEHOLDS for at, words in still_said(sent(name, "akash")).items()}
    assert {record_id for _, record_id, _ in said} == THE_LOANS
    assert {at: words for at, words in said.items() if OF_THE_OWNED.search(words)} == {}


@pytest.mark.parametrize("record_id", sorted(THE_LOANS))
def test_ma489_a_viewer_reads_the_same_of_a_home_worth_less_than_its_loan(record_id: str) -> None:
    less = scaled(worlds()["v5"], money=Decimal("0.1"), only=[record_id])
    assert "more is owed on it than it is worth" in str(read(less, "akash", record_id)[record_id]["picture"])
    assert moved(sent("v5")[record_id], read(less, GUEST, record_id)[record_id], ONE_ROUNDING) == {}


LEAKS: dict[str, tuple[str, Callable[[PicSay], tuple[Bit, ...]]]] = {
    "a loan's share of the value": ("loan_says", lambda say: say.text),
    "whether more is owed than it is worth": (
        "own_says",
        lambda say: tuple(Bit(text=b.text) for b in say.text if b.text is not None and "%" not in b.text),
    ),
}


@pytest.mark.parametrize("leak", LEAKS)
def test_ma489_a_sentence_still_said_that_gives_the_value_away_is_caught(
    leak: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Planted in the composer: the words are refused, and one home alone worth more, or less, moves them."""
    composer, quiet = LEAKS[leak]
    made = cast("Callable[..., tuple[PicSay, ...]]", getattr(homes, composer))

    def leaking(*args: object) -> tuple[PicSay, ...]:
        return tuple(s.model_copy(update={"quiet": quiet(s)}) if s.apart else s for s in made(*args))

    monkeypatch.setattr(homes, composer, leaking)
    whole = worlds()["v5"]
    less = scaled(whole, money=Decimal("0.4"), only=["home"])
    said = (still_said(read(w, "akash", "home")) for w in (whole, less))
    assert any(OF_THE_OWNED.search(words) for one in said for words in one.values())
    after = moved(read(whole, GUEST, "home"), read(less, GUEST, "home"), ONE_ROUNDING)
    assert any(path.startswith("$.home.picture.says") for path in after)


def test_ma491_a_part_of_a_whole_moves_in_a_members_copy_and_not_in_a_viewers() -> None:
    more = scaled(worlds()["v5"], only=["cash_1", "sbi_fd"])

    def parts(docs: Docs) -> dict[str, Json]:
        page = docs[PAGE]
        splits = {cast("str", g["id"]): cast("Json", g.get("split")) for g in listed(page, "groups")}
        return {"cash_1": docs["cash_1"]["picture"], "tags": page["tags"], "split": cast("Json", splits)}

    for asker in ("akash", GUEST):
        found = {field(p) for p in moved(parts(sent("v5", asker)), parts(read(more, asker)), ONE_ROUNDING)}
        if asker == GUEST:
            assert found == set()
        else:
            assert found >= {"$.cash_1.draw.share", "$.cash_1.rest.text", "$.split.deposits.share"}
            assert "$.tags.total.amount" in found


# ---------- what is left in it is a closed list ----------

# Every number a viewer is sent of a picture, a tag or a split that is not nought: how many there are, a day, whose it
# is, and how much of a loan is drawn, which Debts tells them too.
COUNTED = {
    "$.groups.split.count",
    "$.picture.draw.count",
    "$.picture.draw.days",
    "$.picture.draw.drawn",
    "$.picture.draw.gone",
    "$.picture.draw.next",
    "$.picture.draw.owners.share",
    "$.picture.draw.paid",
    "$.picture.draw.since",
    "$.tags.count",
}
# And every per cent: a rate, a gain, whose it is, how much of a loan is drawn, and what a pension grew by a year.
PER_CENT = {
    "facts": {"gain", "growth", "rate", "whose"},
    "says": {"at", "drawn", "gain", "growth", "interest", "rate", "whose"},
}


def test_ma489_every_number_left_is_a_count_a_day_or_an_owners_part() -> None:
    new = re.compile(r"\$\.(?:picture|tags|change|groups\.(?:split|changes)|groups\.rows\.(?:tags|change))\b")
    numbers = {
        field(path)
        for name in HOUSEHOLDS
        for doc in sent(name).values()
        for path, value in leaves(doc)
        if new.match(field(path)) and value and isinstance(value, int | float) and not isinstance(value, bool)
    }
    assert numbers == COUNTED


def test_ma489_every_per_cent_left_is_a_rate_a_gain_or_an_owners_part() -> None:
    found: dict[str, set[str]] = {"facts": set(), "says": set()}
    for name in HOUSEHOLDS:
        for picture in pictures(sent(name)).values():
            assert "%" not in str(picture["rest"])
            for fact in listed(picture, "facts"):
                if "%" in str(fact):
                    found["facts"].add(cast("str", fact["id"]))
            for say in listed(picture, "says"):
                if "%" in str(say):
                    found["says"].add(cast("str", say["key"]).split(":")[0])
    assert found == PER_CENT


TOLD = {("FlatDraw", "drawn"), ("PicOwner", "share"), ("IsleThing", "gone")}  # the last is time, not an amount


def held_in(kind: object) -> Iterator[type]:
    """The types a field may hold, its unions, tuples and names read through."""
    if isinstance(kind, TypeAliasType):
        yield from held_in(kind.__value__)
    elif isinstance(kind, type):
        yield kind
    else:
        for part in get_args(kind):
            yield from held_in(part)


def test_ma489_every_length_of_a_drawing_is_decided_on() -> None:
    """A number added to a shape, to an island (MA-497) or to what Debts is drawn from (MA-496) is either taken away in
    `UNDRAWN` or said here to give nothing away."""
    left = set[tuple[str, str]]()
    met: list[type[DomainModel]] = [Picture, Tags, TagTotal, TagPart, Change, Isles, DebtsDrawn, DebtDrawn]
    for shape in met:  # grows as it is read
        gone = UNDRAWN.get(shape, {})
        for name, info in shape.model_fields.items():
            for kind in held_in(info.annotation) if name not in gone else ():
                if kind is Decimal:
                    left.add((shape.__name__, name))
                elif issubclass(kind, DomainModel) and kind is not Fig and kind not in met:  # a figure is 0 anywhere
                    met.append(kind)
    assert set(met) >= UNDRAWN.keys()
    assert left == TOLD
    assert all(gone.keys() <= shape.model_fields.keys() for shape, gone in UNDRAWN.items())


# ---------- what is still drawn ----------


@pytest.mark.parametrize("name", HOUSEHOLDS)
def test_ma489_the_days_the_keys_and_the_names_are_a_members_own(name: str) -> None:
    """So the drawing is still drawn, and pressing a part of it still finds its words: only what is `apart` is not,
    unless it has a `quiet` to give way to."""

    def shape(picture: Doc) -> dict[str, Json]:
        draw = cast("Doc", picture.get("draw", {}))
        rows = {n: draw.get(n) for n in ("steps", "months", "leaves", "days", "values")}
        days = {n: [d["day"] for d in cast("list[Doc]", v)] for n, v in rows.items() if isinstance(v, list)}
        says = [s["key"] for s in listed(picture, "says") if "quiet" in s or not s.get("apart")]
        facts = [(f["id"], f["label"], f.get("lights")) for f in listed(picture, "facts") if not f.get("apart")]
        return {
            "today": picture["today"],
            "event": picture.get("event"),
            "says": [k for k in says if k != "from"],  # what somebody typed of the figure, which no viewer is sent
            "facts": cast("Json", [f for f in facts if f[0] != "from"]),
            "sums": cast("Json", [(s["key"], s["label"], s.get("sign")) for s in listed(picture, "sums")]),
            "days": cast("Json", days),
            "counts": [draw.get(n) for n in ("count", "gone", "paid", "next", "since", "noun", "of", "scheme")],
        }

    members = pictures(sent(name, "mashu"))
    for record_id, picture in pictures(sent(name)).items():
        assert shape(picture) == shape(members[record_id]), record_id


def sentence_at_rest(picture: Doc) -> bool:
    return "quiet" in picture


def sentence_of_a_part(picture: Doc) -> bool:
    return any("quiet" in s for s in listed(picture, "says"))


def test_ma489_a_viewer_is_sent_no_sentence_or_figure_set_apart() -> None:
    before = [p for name in HOUSEHOLDS for p in pictures(sent(name, "akash")).values()]
    after = [p for name in HOUSEHOLDS for p in pictures(sent(name)).values()]
    for name in ("says", "facts"):
        assert any(x.get("apart") for p in before for x in listed(p, name))
        assert not any(x.get("apart") for p in after for x in listed(p, name))
    for has_quiet in (sentence_at_rest, sentence_of_a_part):
        assert any(has_quiet(p) for p in before)
        assert not any(has_quiet(p) for p in after)


def test_ma489_the_newest_event_never_lights_a_sentence_that_went() -> None:
    for name in HOUSEHOLDS:
        for record_id, picture in pictures(sent(name)).items():
            if "event" in picture:
                assert picture["event"] in {s["key"] for s in listed(picture, "says")}, record_id


def dumb(picture: Doc) -> set[tuple[str, str]]:
    """Each figure that lights a part no sentence is for: pressed, it would say nothing."""
    keys = {s["key"] for s in listed(picture, "says")}
    lit = [(cast("str", f["id"]), cast("list[str]", f["lights"])[0]) for f in listed(picture, "facts") if "lights" in f]
    return {(fact, key) for fact, key in lit if key not in keys}


@pytest.mark.parametrize("asker", ["akash", GUEST])
def test_ma489_every_figure_that_can_be_pressed_says_something(asker: str) -> None:
    found = {(name, r): dumb(p) for name in HOUSEHOLDS for r, p in pictures(sent(name, asker)).items()}
    assert {at: facts for at, facts in found.items() if facts} == {}
    assert all(("loan", "loan") in dumb({**pictures(sent("v5", asker))[r], "says": []}) for r in THE_LOANS)


# ---------- each shape, by itself ----------

HALF = Decimal("0.5")
ONE = Decimal(1)


def gbp(n: int | str) -> Fig:
    return Fig(amount=Decimal(n), currency="GBP")


def bits(*parts: str | Fig) -> tuple[Bit, ...]:
    return tuple(Bit(text=p) if isinstance(p, str) else Bit(fig=p) for p in parts)


OWNERS = (PicOwner(name="Akash", share=HALF, fig=gbp(200)), PicOwner(name="Mashu", share=HALF, fig=gbp(200)))
ROSE = Change(way="up", good=True, fig=gbp(40), pct="12.4%", size="medium", words="gained", note=bits(gbp(40), " more"))
DAY = PicDay(day="2027-04-02", label="Fri 2 Apr 2027", what="year")
STEP = PicStep(day="2026-12-10", label="Thu 10 Dec 2026", added=gbp(8), value=gbp(408), y=HALF, done=True)
MONTH = PicMonth(day="2026-10-05", label="Oct 2026", paid_in=gbp(300), worth=gbp(400), in_y=HALF, y=ONE)
COLUMN = GraphCol(key="gain", label="Grew 12.4%", fig=gbp(40), good=True, low=HALF, high=ONE)
WAS = PicValue(day="2021-06-18", label="Fri 18 Jun 2021", fig=gbp(300), y=HALF, bought=True)

FULL: tuple[Drawing, ...] = (
    FlatDraw(owned=HALF, owed=HALF, owners=OWNERS, drawn=HALF, handover="2029", months=27, done=gbp(900)),
    HomeDraw(owned=HALF, owed=HALF, owners=OWNERS, values=(WAS,), due="Sun 6 Dec 2026"),
    SliceDraw(
        share=HALF,
        of="everything in Cash",
        total=gbp(800),
        count=4,
        others=gbp(400),
        owners=OWNERS,
        taken="2026-12-02",
        taken_label="Wed 2 Dec 2026",
        pieces=("The bank it is in",),
    ),
    StepsDraw(put_y=HALF, steps=(STEP,), years=(gbp(32),), gone=267, days=1096),
    PayoutsDraw(leaves=(DAY,), paid=1, next=1),
    TermDraw(scheme="endowment", now_y=HALF, cover_y=HALF, end_y=ONE, days=(DAY,), since=2),
    HoldingDraw(held="174", noun="shares", price=gbp(4), price_y=ONE, put=gbp(2), put_y=HALF, up=True),
    PlanDraw(months=(MONTH,), count=1),
    GraphDraw(
        of="pension",
        reads=(GraphRead(range="1y", day="2026-10-05", cols=(COLUMN,)),),
        years=(GraphYear(label="2026", change=ROSE, y=ONE),),
    ),
)
LEFT: dict[str, dict[str, object]] = {
    "flat": {"owned": None, "owed": None, "drawn": HALF, "handover": "2029", "months": 27},
    "home": {"owned": None, "owed": None, "due": "Sun 6 Dec 2026"},
    "slice": {"share": Decimal(0), "of": "everything in Cash", "count": 4, "pieces": ("The bank it is in",)},
    "steps": {"put_y": None, "years": (), "gone": 267, "days": 1096},
    "payouts": {"leaves": (DAY,), "paid": 1, "next": 1},
    "term": {"now_y": Decimal(0), "cover_y": Decimal(0), "end_y": Decimal(0), "days": (DAY,), "since": 2},
    "holding": {"held": HIDDEN, "noun": "shares", "price_y": None, "put_y": None, "up": True},
    "plan": {"count": 1},
    "graph": {"reads": (), "years": ()},
}


def a_picture(draw: Drawing | None = None) -> Picture:
    return Picture(
        today="2026-12-28",
        rest=bits(gbp(200), " is owned, 50.0% of it."),
        quiet=bits("It is worth ", gbp(400), "."),
        says=(
            PicSay(key="own", text=bits(gbp(200), " is owned, 50.0%."), apart=True),
            PicSay(key="value", text=bits("All of them come to ", gbp(400), ".")),
        ),
        facts=(
            PicFact(id="owned", label="Owned", fig=gbp(200), apart=True),
            PicFact(id="units", label="Shares", text="174", sub=bits("at ", gbp(4), " each"), counts=True),
            PicFact(id="rate", label="Rate", text="7.1%", rate=True),
            PicFact(id="gain", label="Gain", change=ROSE, lights=("gain",)),
        ),
        event="value",
        draw=draw,
    )


def seen(picture: Picture) -> Picture:
    """The picture on an asset's page as a viewer is sent it."""
    masked = mask_asset(full_sheet().model_copy(update={"picture": picture})).picture
    assert masked is not None
    return masked


def figs(node: object) -> Iterator[Fig]:
    match node:
        case Fig():
            yield node
        case DomainModel():
            for name in type(node).model_fields:
                yield from figs(getattr(node, name))
        case tuple():
            for item in cast("tuple[object, ...]", node):
                yield from figs(item)
        case _:
            return


def test_ma489_the_samples_are_every_drawing() -> None:
    assert {d.kind for d in FULL} == KINDS == LEFT.keys()


@pytest.mark.parametrize("draw", FULL, ids=lambda d: d.kind)
def test_ma489_a_drawing_keeps_its_days_and_counts_and_no_length(draw: Drawing) -> None:
    masked = seen(a_picture(draw)).draw
    assert masked is not None
    assert {name: getattr(masked, name) for name in LEFT[draw.kind]} == LEFT[draw.kind]
    assert all(f.amount == 0 for f in figs(masked))
    assert [f.amount for f in figs(draw)] == [] or any(f.amount for f in figs(draw))


def test_ma489_a_quarter_a_month_and_a_value_keep_their_day_and_stand_at_nothing() -> None:
    drawn = {d.kind: seen(a_picture(d)).draw for d in FULL}
    steps, plan, home = drawn["steps"], drawn["plan"], drawn["home"]
    assert isinstance(steps, StepsDraw)
    assert isinstance(plan, PlanDraw)
    assert isinstance(home, HomeDraw)
    assert steps.steps == (STEP.model_copy(update={"added": gbp(0), "value": gbp(0), "y": Decimal(0)}),)
    nothing = {"paid_in": gbp(0), "worth": gbp(0), "in_y": Decimal(0), "y": Decimal(0)}
    assert plan.months == (MONTH.model_copy(update=nothing),)
    assert home.values == (WAS.model_copy(update={"fig": gbp(0), "y": Decimal(0)}),)


def test_ma489_a_policys_figure_that_is_on_record_is_hidden_and_not_said_to_be_missing() -> None:
    policy = seen(a_picture(TermDraw(scheme="endowment", now_y=HALF, end_y=ONE))).draw
    assert isinstance(policy, TermDraw)
    assert (policy.now_y, policy.cover_y, policy.end_y) == (Decimal(0), None, Decimal(0))


def test_ma489_what_is_apart_goes_and_the_quiet_sentence_is_read_at_rest() -> None:
    masked = seen(a_picture())
    assert masked.rest == bits("It is worth ", gbp(0), ".")
    assert masked.quiet is None
    assert [s.key for s in masked.says] == ["value"]
    assert [f.id for f in masked.facts] == ["units", "rate", "gain"]
    loan = PicSay(
        key="loan", text=bits(gbp(200), " is owed, 50.0% of it."), apart=True, quiet=bits(gbp(200), " is owed.")
    )
    assert seen(a_picture().model_copy(update={"says": (loan,)})).says == (
        PicSay(key="loan", text=bits(gbp(0), " is owed.")),
    )
    alone = a_picture().model_copy(update={"quiet": None, "rest": bits("Two of the twelve are in.")})
    assert seen(alone).rest == bits("Two of the twelve are in.")


def test_ma489_how_many_are_held_goes_and_a_rate_and_a_gains_per_cent_stay() -> None:
    units, rate, gain = seen(a_picture()).facts
    assert (units.text, units.sub) == (HIDDEN, bits("at ", gbp(0), " each"))
    assert rate.text == "7.1%"
    assert gain.change == ROSE.model_copy(update={"fig": gbp(0), "note": bits(gbp(0), " more")})


def test_ma489_masking_leaves_the_composed_picture_as_it_was() -> None:
    for draw in FULL:
        picture = a_picture(draw)
        before = picture.model_copy(deep=True)
        assert seen(picture) != picture
        assert picture == before


@pytest.mark.parametrize("draw", FULL, ids=lambda d: d.kind)
def test_ma489_an_amount_in_any_string_of_a_picture_is_masked(draw: Drawing) -> None:
    """A name, a place or a sentence somebody typed may hold one."""
    planted = cast("AssetSheet", said_anything(full_sheet().model_copy(update={"picture": a_picture(draw)})))
    found = list(strings(mask_asset(planted).picture))
    assert len(found) > 8
    for model, name, value in found:
        if name not in {"id", "key", "kind", "href", "way", "currency"}:
            assert value in {MASK, HIDDEN}, (model, name)


def test_ma491_a_kinds_split_and_a_words_total_keep_their_counts_alone() -> None:
    part = TagPart(id="fixed_term", count=3, fig=gbp(300), share=Decimal("0.75"))
    assert mask_document(part) == TagPart(id="fixed_term", count=3, fig=gbp(0), share=Decimal(0))
    total = TagTotal(id="movable", count=5, total=gbp(400))
    assert mask_document(total) == TagTotal(id="movable", count=5, total=gbp(0))
    tags = Tags(nature="movable", liquidity="fixed_term", when="14 Apr 2027", says="Pays on Wed 14 Apr 2027.")
    assert mask_document(tags) == tags


# ---------- Home (MA-492) ----------


def months(name: str, asker: str) -> list[Doc]:
    return listed(cast("Doc", sent(name, asker)[HOME].get("page", {})), "months")


def test_ma492_net_worths_rise_is_sent_with_nothing_but_which_way_it_went() -> None:
    """It rises by exactly what the debts fall by, which Debts tells a viewer: the per cent, and even its size, would
    say what the household is worth."""
    told = [cast("Doc", m["netChange"]) for m in months("home board", "akash") if "netChange" in m]
    assert told
    assert all(c.keys() >= {"pct", "size", "note"} for c in told)
    left = [cast("Doc", m["netChange"]) for m in months("home board", GUEST) if "netChange" in m]
    assert [c["way"] for c in left] == [c["way"] for c in told]
    assert all(c.keys() <= {"way", "good", "fig", "words", "note"} for c in left)
    assert [c["note"] for c in left if c["note"]] == []
    assert {cast("Doc", c["fig"])["amount"] for c in left} == {"0"}
    assert not any("%" in cast("str", c.get("words", "")) for c in left)


def test_ma492_what_the_debts_fell_by_stays_a_per_cent() -> None:
    """It is of what is owed, all of it on Debts."""
    per_cents = [
        [cast("Doc", m["owedChange"]).get("pct") for m in months("home board", a) if "owedChange" in m]
        for a in ("akash", GUEST)
    ]
    assert per_cents[0] == per_cents[1]
    assert any(per_cents[0])
