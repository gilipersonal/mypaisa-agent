"""MA-489: what a picture sends of a value that is nothing, one that is "no" and one that is not known."""

import json
from decimal import Decimal

import pytest

from mypaisa_agent.api.schemas.pictures import picture_out
from mypaisa_agent.domain.assets import Bit
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.pictures import Drawing, FlatDraw, GraphCol, GraphDraw, GraphRead, PicSay, Picture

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
