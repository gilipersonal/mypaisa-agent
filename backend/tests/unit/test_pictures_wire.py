"""MA-489: what a picture sends of a value that is nothing, one that is "no" and one that is not known; and the record's
days (MA-501), whose names here are the ones the web reads."""

import json
from decimal import Decimal

import pytest

from mypaisa_agent.api.schemas.assets import record_sheet_out
from mypaisa_agent.api.schemas.pictures import picture_out
from mypaisa_agent.domain.assets import Bit, SheetTrail, TriedTime, WhatIf, WhatIfStop
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.pictures import (
    Drawing,
    FlatDraw,
    GraphCol,
    GraphDraw,
    GraphRead,
    PicSay,
    Picture,
    SliceDraw,
    TimeFlow,
    Timeline,
    TimePair,
    TimeStop,
)
from tests.unit.test_assets_service import full_sheet

REST = (Bit(text="It is being built."),)


def drawn(draw: Drawing) -> str:
    """The drawing as it is sent."""
    return json.dumps(
        picture_out(Picture(today="2026-12-02", rest=REST, draw=draw)).model_dump(exclude_none=True)["draw"]
    )


@pytest.mark.parametrize(("months", "is_sent"), [(0, True), (7, True), (None, False)])
def test_ma489_no_months_left_is_said_and_months_not_on_record_are_not(months: int | None, *, is_sent: bool) -> None:
    sent = json.loads(drawn(FlatDraw(owners=(), months=months)))
    assert sent.get("months", "unsaid") == (months if is_sent else "unsaid")


def test_ma489_none_of_it_owned_is_not_the_same_as_not_known() -> None:
    assert json.loads(drawn(FlatDraw(owners=(), owned=Decimal(0))))["owned"] == 0
    assert "owned" not in json.loads(drawn(FlatDraw(owners=())))


@pytest.mark.parametrize("good", [True, False, None])
def test_ma489_a_column_that_lost_says_so(good: bool | None) -> None:  # noqa: FBT001 - the value under test
    fig = Fig(amount=Decimal(100), currency="GBP")
    col = GraphCol(key="gain", label="Fell", fig=fig, good=good, low=Decimal(0), high=Decimal(1))
    sent = json.loads(drawn(GraphDraw(of="account", reads=(GraphRead(range="all", cols=(col,)),))))
    assert sent["reads"][0]["cols"][0].get("good") is good


def test_ma489_a_flag_that_is_down_and_an_empty_list_are_left_out() -> None:
    sent = picture_out(Picture(today="2026-12-02", rest=REST, says=(PicSay(key="own", text=REST),)))
    assert "apart" not in sent.model_dump(exclude_none=True)["says"][0]
    assert "quiet" not in sent.model_dump(exclude_none=True)["says"][0]
    assert "facts" not in sent.model_dump(exclude_none=True)


def test_ma489_what_a_sentence_set_apart_gives_way_to_is_sent_with_it() -> None:
    """The door reads it with amounts hidden (`untold` in its `picture/page.ts`)."""
    say = PicSay(key="loan", text=(Bit(text="Half of it is owed."),), apart=True, quiet=(Bit(text="Some is owed."),))
    sent = picture_out(Picture(today="2026-12-02", rest=REST, says=(say,))).model_dump(exclude_none=True)["says"]
    assert sent == [
        {"key": "loan", "text": [{"text": "Half of it is owed."}], "apart": True, "quiet": [{"text": "Some is owed."}]}
    ]


# ---------- a record through its days (MA-501) ----------

GBP = Fig(amount=Decimal(330000), currency="GBP")
BOUGHT = TimeStop(
    id="value:0",
    mark="bought",
    name="Bought",
    label="Fri 18 Jun 2021",
    short="Jun 2021",
    day="2021-06-18",
    done=True,
    fig=GBP,
    about=True,
    text=(Bit(text="Bought for "), Bit(fig=GBP)),
    quiet=(Bit(text="Bought."),),
    pairs=(
        TimePair(key="own", label="Yours", fig=GBP, tone="own", apart=True),
        TimePair(key="interest", label="Interest", text="none yet"),
    ),
    at=Decimal(0),
    size=Decimal("0.63580001"),
    line=Decimal(0),
    gone=Decimal(1),
    lights=("bought",),
)
KEYS = TimeStop(
    id="keys",
    mark="handover",
    name="The keys",
    label="June 2029",
    short="Jun 2029",
    text=(Bit(text="The keys are expected in June 2029."),),
    at=Decimal(1),
)


def timed(time: Timeline | None) -> dict[str, object]:
    sent = picture_out(Picture(today="2026-12-02", rest=REST, time=time))
    return sent.model_dump(mode="json", by_alias=True, exclude_none=True)


def test_ma501_a_stop_sends_all_that_is_known_of_it_to_four_places() -> None:
    figure = {"amount": "330000", "currency": "GBP"}
    flow = TimeFlow(day="2024-05-01", at=Decimal("0.5"), way="in")
    sent = timed(Timeline(shows="owed", here=0, today=Decimal("0.9"), stops=(BOUGHT,), flows=(flow,)))["time"]
    assert sent == {
        "shows": "owed",
        "here": 0,
        "today": 0.9,
        "stops": [
            {
                "id": "value:0",
                "mark": "bought",
                "name": "Bought",
                "label": "Fri 18 Jun 2021",
                "short": "Jun 2021",
                "day": "2021-06-18",
                "done": True,
                "fig": figure,
                "about": True,
                "text": [{"text": "Bought for "}, {"fig": figure}],
                "quiet": [{"text": "Bought."}],
                "pairs": [
                    {"key": "own", "label": "Yours", "fig": figure, "tone": "own", "apart": True},
                    {"key": "interest", "label": "Interest", "text": "none yet"},
                ],
                "at": 0.0,
                "size": 0.6358,
                "line": 0.0,
                "gone": 1.0,
                "lights": ["bought"],
            }
        ],
        "flows": [{"day": "2024-05-01", "at": 0.5, "way": "in"}],
    }


def test_ma501_a_stop_to_come_sends_nothing_it_does_not_know() -> None:
    sent = timed(Timeline(shows="plain", here=0, today=Decimal(0), stops=(KEYS,)))["time"]
    assert sent == {
        "shows": "plain",
        "here": 0,
        "today": 0.0,
        "stops": [
            {
                "id": "keys",
                "mark": "handover",
                "name": "The keys",
                "label": "June 2029",
                "short": "Jun 2029",
                "text": [{"text": "The keys are expected in June 2029."}],
                "at": 1.0,
            }
        ],
    }
    assert "time" not in timed(None)


def test_ma501_its_part_of_its_kind_goes_with_the_one_stop_there_is() -> None:
    share = SliceDraw(
        share=Decimal("0.25"),
        of="everything in Cash",
        total=GBP,
        count=4,
        others=GBP,
        owners=(),
        taken="2026-12-02",
        taken_label="Wed 2 Dec 2026",
    )
    sent = json.dumps(timed(Timeline(shows="plain", here=0, today=Decimal(1), stops=(KEYS,), share=share))["time"])
    assert json.loads(sent)["share"]["share"] == 0.25
    assert json.loads(sent)["share"]["of"] == "everything in Cash"


def test_ma501_a_try_of_the_what_if_sends_its_size_and_its_line_and_leaves_out_what_it_has_not() -> None:
    def tried(time: TriedTime | None) -> object:
        what_if = WhatIf(label="Price", at=0, stops=(WhatIfStop(say=Bit(text="The same"), outs=(), time=time),))
        sheet = full_sheet().model_copy(update={"trail": SheetTrail(title="What if", what_if=what_if)})
        trail = record_sheet_out(sheet).model_dump(mode="json", by_alias=True, exclude_none=True)["trail"]
        return trail["whatIf"]["stops"][0].get("time")

    assert tried(TriedTime(size=Decimal("0.5"), line=Decimal(1))) == {"size": 0.5, "line": 1.0}
    assert tried(TriedTime(size=Decimal(0))) == {"size": 0.0}
    assert tried(None) is None
