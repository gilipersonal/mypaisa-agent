"""An asset's page as a viewer is sent it: its picture (MA-489), its two tags (MA-491), what rose or fell (MA-492),
Home's included, and its days on a ruler (MA-501; docs/backend/asset-page-design.md §5). With them, the sorts of thing
on an island and on Debts (MA-502), and a loan's own lengths with the amounts hidden (MA-505).

Looking for amounts alone passes (lesson 71 of `.claude/rules/independent-review.md`): a height, a share, a count of
units and a per cent each say an amount once it is set beside another. So every document is composed again with three
times the money, and with three times the units at a third of the price, and nothing a viewer is sent may move; then the
same with one record alone worth more, for a share of one hidden amount in another stands still while both grow. Each
check is shown to bite on a member's copy. What the shapes may still hold is a closed list, so that a length added to a
drawing is decided on here. The households are `tests/viewer.py`'s, all made up."""

import copy
import re
from collections import Counter
from collections.abc import Callable, Iterator
from datetime import date
from decimal import Decimal
from functools import cache
from typing import Final, TypeAliasType, cast, get_args

import pytest

from mypaisa_agent.domain.asset_sheet import AssetSheet
from mypaisa_agent.domain.assets import Bit, Change, TagPart, Tags, TagTotal, TriedTime
from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.bits import What
from mypaisa_agent.domain.debt_drawn import DebtDrawn, DebtsDrawn, DebtType, LoanDraw, LoanPay, LoanRead
from mypaisa_agent.domain.isles import Isles, IsleThing, IsleType
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.money import Money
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
    TimeFlow,
    Timeline,
    TimePair,
    TimeStop,
)
from mypaisa_agent.domain.records import RecordStatus
from mypaisa_agent.services.masking import HIDDEN, UNDRAWN, mask_asset, mask_debt, mask_document, mask_isles
from mypaisa_agent.wealth.debts_page import compose_debt_page
from mypaisa_agent.wealth.pictures import homes
from tests.golden.seeded import asking
from tests.isles_docs import full_isles
from tests.seedkit import PORTFOLIO
from tests.unit.test_assets_service import full_sheet
from tests.unit.test_masking import MASK, said_anything, strings
from tests.unit.test_wealth_asset_sheet import event
from tests.unit.test_wealth_asset_sheet import gbp as pounds
from tests.unit.test_wealth_assets import reader_for
from tests.unit.test_wealth_pictures_deposits import money
from tests.unit.test_wealth_returns import v5_assets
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


TOLD_OF_LATE = ("share_2", "share_3", "mis_1", "fixed_deposit_4", "home")


def with_days() -> World:
    """household-v5 with what a ruler and a trail say most of: a total that opened one day, a payment and a fee, two
    deposits closed before their day, and a home valued again while its loan's past is known."""
    world = worlds()["v5"]
    store = copy.deepcopy(world.store)
    held = store.of(PORTFOLIO)

    def happened(record_id: str, kind: EventType, day: str, **payload: Money | str) -> None:
        events = held.events[record_id]
        events.append(event(record_id, events[-1].seq + 1, kind, date.fromisoformat(day), **payload))

    share = held.states["share_2"]
    held.states["share_2"] = share.model_copy(update={"attrs": {**share.attrs, "opened": "2019-02-11"}})
    happened("share_3", EventType.CONTRIBUTION, "2024-03-04", amount=money(40000))
    happened("share_3", EventType.WITHDRAWAL, "2025-03-04", amount=money(90), note="Fee for the year")
    happened("home", EventType.VALUATION, "2024-03-15", value=pounds("371000"))
    for record_id in ("mis_1", "fixed_deposit_4"):
        over = {"status": RecordStatus.CLOSED}
        held.states[record_id] = held.states[record_id].model_copy(update=over)
        held.records[record_id] = held.records[record_id].model_copy(update=over)
        happened(record_id, EventType.CLOSURE, "2026-12-02", status="closed")
    return World("days", store, copy.deepcopy(world.clock))


@pytest.mark.parametrize("change", CHANGES)
def test_ma501_r1_f102_to_f106_what_a_ruler_says_of_late_moves_nothing_a_viewer_is_sent(change: str) -> None:
    world = with_days()
    docs = read(world, GUEST, *TOLD_OF_LATE)
    names = {s["name"] for p in pictures(docs).values() for s in listed(cast("Doc", p["time"]), "stops")}
    assert names >= {"Opened", "Fee", "Bought", "Priced", "Valued"}, "each is among them"
    after = read(CHANGES[change](world), GUEST, *TOLD_OF_LATE)
    assert {r: moved(docs[r], after[r], ONE_ROUNDING) for r in docs} == {r: {} for r in TOLD_OF_LATE}
    member = read(world, "akash", *TOLD_OF_LATE)
    richer = read(CHANGES[change](world), "akash", *TOLD_OF_LATE)
    assert any(moved(member[r], richer[r], ONE_ROUNDING) for r in TOLD_OF_LATE), "and a member's copy does move"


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
        "$.picture.time.stops.line",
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
    "$.picture.time.flows.at",
    "$.picture.time.here",
    "$.picture.time.share.count",
    "$.picture.time.share.owners.share",
    "$.picture.time.stops.at",
    "$.picture.time.stops.gone",
    "$.picture.time.today",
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


# How much of a loan is drawn, whose a record is, and time, which is no amount.
TOLD = {
    ("FlatDraw", "drawn"),
    ("PicOwner", "share"),
    ("IsleThing", "gone"),
    ("TimeFlow", "at"),
    ("TimeStop", "at"),
    ("TimeStop", "gone"),
    ("Timeline", "today"),
}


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
    drawn: list[type[DomainModel]] = [Picture, Tags, TagTotal, TagPart, Change, Isles, DebtsDrawn, DebtDrawn]
    met = [*drawn, TriedTime]  # a try of the What if, which a viewer is not sent, on the picture's own scale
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
        time = cast("Doc", picture["time"])
        named = ("id", "mark", "name", "label", "short", "day", "done", "about")
        days = {n: [d["day"] for d in cast("list[Doc]", v)] for n, v in rows.items() if isinstance(v, list)}
        said = [s["key"] for s in listed(picture, "says") if "quiet" in s or not s.get("apart")]
        says = [k for k in said if k != "from"]  # what somebody typed of the figure, which no viewer is sent
        stops = [(s, [k for k in cast("list[str]", s.get("lights", [])) if k in says]) for s in listed(time, "stops")]
        facts = [(f["id"], f["label"], f.get("lights")) for f in listed(picture, "facts") if not f.get("apart")]
        return {
            "today": picture["today"],
            "event": picture.get("event"),
            "says": says,
            "facts": cast("Json", [f for f in facts if f[0] != "from"]),
            "sums": cast("Json", [(s["key"], s["label"], s.get("sign")) for s in listed(picture, "sums")]),
            "days": cast("Json", days),
            "stops": cast("Json", [([s.get(n) for n in named], lit) for s, lit in stops]),
            "flows": cast("Json", [(f["day"], f["way"]) for f in listed(time, "flows")]),
            "shows": [time["shows"], time["here"]],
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
    """Nor does a stop on the ruler (MA-501)."""
    for name in HOUSEHOLDS:
        for record_id, picture in pictures(sent(name)).items():
            keys = {s["key"] for s in listed(picture, "says")}
            if "event" in picture:
                assert picture["event"] in keys, record_id
            stops = listed(cast("Doc", picture["time"]), "stops")
            assert {k for s in stops for k in cast("list[str]", s.get("lights", []))} <= keys, record_id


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


# ---------- a record through its days (MA-501) ----------

OWED = TimeStop(
    id="value:1",
    mark="value",
    name="Valued",
    label="Thu 30 Apr 2026",
    short="Apr 2026",
    day="2026-04-30",
    done=True,
    fig=gbp(400),
    text=bits("Valued at ", gbp(400), ". ", gbp(200), " of it is owed, and ", gbp(200), " is yours."),
    quiet=bits("Valued at ", gbp(400), ". ", gbp(200), " is owed."),
    pairs=(
        TimePair(key="own", label="Yours", fig=gbp(200), tone="own", apart=True),
        TimePair(key="owed", label="Owed on it", fig=gbp(200), tone="owed"),
        TimePair(key="cover", label="Life cover", text="not known yet"),
    ),
    at=HALF,
    size=ONE,
    line=HALF,
    gone=HALF,
    lights=("value",),
)
RULER = Timeline(shows="owed", here=0, today=ONE, stops=(OWED,), flows=(TimeFlow(day="2024-05-01", at=HALF, way="in"),))


def test_ma501_a_stop_keeps_its_day_and_its_place_and_loses_its_size_and_what_is_left_over() -> None:
    masked = seen(a_picture().model_copy(update={"time": RULER})).time
    assert masked is not None
    (stop,) = masked.stops
    assert (stop.size, stop.line, stop.quiet) == (None, None, None)
    assert stop.text == bits("Valued at ", gbp(0), ". ", gbp(0), " is owed.")
    assert [(p.key, p.fig, p.text) for p in stop.pairs] == [("owed", gbp(0), None), ("cover", None, "not known yet")]
    left = {"size", "line", "quiet", "text", "pairs", "fig"}
    assert stop.fig == gbp(0)
    assert stop.model_dump(exclude=left) == OWED.model_dump(exclude=left)
    assert masked.model_copy(update={"stops": RULER.stops}) == RULER


def test_ma501_a_stop_with_nothing_set_apart_is_read_as_it_was() -> None:
    plain = OWED.model_copy(update={"text": bits("Bought for ", gbp(300), "."), "quiet": None, "pairs": ()})
    assert mask_document(plain).text == bits("Bought for ", gbp(0), ".")


def test_ma501_a_try_of_the_what_if_loses_its_size_and_its_line() -> None:
    assert mask_document(TriedTime(size=HALF, line=HALF)) == TriedTime()


def test_ma501_a_viewer_is_sent_no_size_and_no_pair_set_apart_of_any_record() -> None:
    def stops(asker: str) -> list[Doc]:
        every = [cast("Doc", p["time"]) for n in HOUSEHOLDS for p in pictures(sent(n, asker)).values()]
        return [s for t in every for s in listed(t, "stops")]

    members, viewers = stops("akash"), stops(GUEST)
    for name in ("size", "line", "quiet"):
        assert any(name in s for s in members)
        assert not any(name in s for s in viewers)
    assert any(p.get("apart") for s in members for p in listed(s, "pairs"))
    assert not any(p.get("apart") or p["key"] == "own" for s in viewers for p in listed(s, "pairs"))
    assert [s["id"] for s in members] == [s["id"] for s in viewers]


@pytest.mark.parametrize("record_id", sorted(THE_LOANS))
def test_ma501_no_stop_says_whether_a_home_is_worth_more_than_its_loan(record_id: str) -> None:
    less = scaled(worlds()["v5"], money=Decimal("0.1"), only=[record_id])
    whole = [pictures(d)[record_id]["time"] for d in (sent("v5", "akash"), read(less, "akash", record_id))]
    assert ["more than it is worth" in str(t) for t in whole] == [False, True]
    hidden = [pictures(d)[record_id]["time"] for d in (sent("v5"), read(less, GUEST, record_id))]
    assert "than it is worth" not in str(hidden)
    assert hidden[0] == hidden[1]


# ---------- the sorts of thing there are (MA-502) and a loan's own lengths (MA-505) ----------


def test_ma502_each_sort_of_thing_comes_in_the_words_order_and_not_the_largest_first() -> None:
    sorts: tuple[tuple[What, int, int], ...] = (("cash", 1, 9), ("savings_account", 3, 5), ("fixed_deposit", 2, 1))
    [isle], whole = full_isles().kinds, full_isles()
    isle = isle.model_copy(update={"types": tuple(IsleType(what=w, count=n, fig=gbp(f)) for w, n, f in sorts)})
    masked = mask_isles(whole.model_copy(update={"kinds": (isle,)})).kinds[0].types
    assert [(t.what, t.count, t.fig.amount) for t in masked] == [
        ("savings_account", 3, 0),
        ("cash", 1, 0),
        ("fixed_deposit", 2, 0),
    ]


def sorts_of(docs: Docs, path: str) -> dict[str, list[str]]:
    isles = cast("Doc", (cast("Doc", docs[path]["page"]) if path == HOME else docs[path])["isles"])
    return {cast("str", k["id"]): [cast("str", t["what"]) for t in listed(k, "types")] for k in listed(isles, "kinds")}


@pytest.mark.parametrize("path", [HOME, PAGE])
def test_ma502_which_sort_comes_first_does_not_say_which_is_worth_more(path: str) -> None:
    """One deposit alone worth far more goes first in a member's copy, and moves nothing in a viewer's."""
    more = scaled(worlds()["v5"], money=Decimal(50), only=["mis_1"])
    before, after = (sorts_of(d, path)["deposits"] for d in (sent("v5", "akash"), read(more, "akash")))
    assert sorted(before) == sorted(after)
    assert before != after
    seen_before, seen_after = (sorts_of(d, path) for d in (sent("v5"), read(more, GUEST)))
    assert seen_before == seen_after
    words = list(get_args(What))
    assert all(sorts == sorted(sorts, key=words.index) for sorts in seen_before.values())


def test_ma502_who_a_thing_is_with_stays_and_no_amount_typed_in_it_does() -> None:
    def seen(held: str) -> IsleThing:
        [isle], whole = full_isles().kinds, full_isles()
        thing = isle.things[0].model_copy(update={"held": held, "handover": "2029-06", "form": "silver"})
        one = isle.model_copy(update={"things": (thing,)})
        return mask_isles(whole.model_copy(update={"kinds": (one,)})).kinds[0].things[0]

    named = seen("Harbour & 2nd Street Bank")
    assert (named.held, named.handover, named.form) == ("Harbour & 2nd Street Bank", "2029-06", "silver")
    assert named.what == full_isles().kinds[0].things[0].what
    assert seen("Harbour Bank, 4.5 lakh").held == f"Harbour Bank, {HIDDEN}"


def test_ma502_the_sorts_of_a_debt_keep_their_order_for_a_viewer_who_reads_the_figures() -> None:
    """Debts shows its figures whole; its hidden form, which the page's Hide amounts makes, is in the words' order."""
    page = DebtsDrawn(
        today="2026-12-02",
        debts=(),
        ends=(),
        loans=0,
        types=(DebtType(what="mortgage", count=1, fig=gbp(900)), DebtType(what="car_loan", count=2, fig=gbp(100))),
    )
    page = page.model_copy(update={"types": page.types[::-1]})
    assert mask_debt(page, ()).types == page.types
    hidden = mask_document(page).types
    assert [(t.what, t.count, t.fig) for t in hidden] == [("mortgage", 1, gbp(0)), ("car_loan", 2, gbp(0))]


def test_ma505_a_loans_lengths_go_and_its_days_stay() -> None:
    pay = LoanPay(fig=gbp(90), off=gbp(60), interest=gbp(30), over=gbp(5), off_y=HALF, interest_y=HALF)
    assert mask_document(pay) == LoanPay(fig=gbp(0), off=gbp(0), interest=gbp(0), over=gbp(0))
    was = LoanRead(day="2026-10-31", left=gbp(400), left_y=HALF)
    assert mask_document(was) == LoanRead(day="2026-10-31", left=gbp(0), left_y=Decimal(0))
    assert UNDRAWN[LoanDraw]["course"] is None


def test_ma505_the_day_a_balance_was_read_is_never_taken_for_an_account_number() -> None:
    """Its digits are eight in a row, as a number's are; so is the day of each that was read."""
    drawn = compose_debt_page(v5_assets(), reader_for("akash"), "hdfc", "GBP").drawn
    assert drawn is not None
    assert isinstance(drawn.draw, LoanDraw)
    assert drawn.draw.read is not None
    seen = mask_debt(drawn, (drawn.draw.read.replace("-", ""),)).draw
    assert isinstance(seen, LoanDraw)
    assert seen.read == drawn.draw.read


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
