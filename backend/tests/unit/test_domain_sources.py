"""MA-463: which figures a kept file gave, as the link that says so. Every id here is made up."""

from datetime import UTC, datetime
from decimal import Decimal

import pytest
from pydantic import ValidationError

from mypaisa_agent.domain.sources import Gave, SourceLink, event_name, event_seq, source_id_for

AT = datetime(2026, 12, 22, 9, 0, tzinfo=UTC)
A, B = Gave(what="event.4", top=Decimal("0.2"), height=Decimal("0.04")), Gave(what="principal")


def test_ma463_a_link_says_the_same_thing_whatever_order_its_figures_come_in() -> None:
    assert source_id_for("r1", "d1", (A, B)) == source_id_for("r1", "d1", (B, A))
    assert source_id_for("r1", "d1", (A,)) != source_id_for("r1", "d2", (A,))
    assert source_id_for("r1", "d1", (A,)) != source_id_for("r2", "d1", (A,))


def test_ma463_an_event_is_named_by_its_seq_and_a_detail_by_its_field() -> None:
    assert event_name(12) == "event.12"
    assert event_seq("event.12") == 12
    assert event_seq("principal") is None


@pytest.mark.parametrize("what", ["", "event.0", "event.", "event.x", "Principal", "value", "a b"])
def test_ma463_a_name_no_record_can_hold_is_refused(what: str) -> None:
    with pytest.raises(ValidationError):
        Gave(what=what)


@pytest.mark.parametrize(
    ("top", "height"),
    [(Decimal("0.2"), None), (None, Decimal("0.2")), (Decimal("0.9"), Decimal("0.2")), (Decimal("-0.1"), Decimal(1))],
)
def test_ma463_a_place_is_whole_and_on_the_photo(top: Decimal | None, height: Decimal | None) -> None:
    with pytest.raises(ValidationError):
        Gave(what="event.1", top=top, height=height)


def test_ma463_a_link_names_each_figure_once_and_something() -> None:
    with pytest.raises(ValidationError):
        SourceLink.of("r1", "d1", AT, ())
    with pytest.raises(ValidationError):
        SourceLink.of("r1", "d1", AT, (B, B))


def test_ma463_a_link_whose_id_is_not_its_own_is_refused() -> None:
    link = SourceLink.of("r1", "d1", AT, (A, B))
    with pytest.raises(ValidationError):
        SourceLink.model_validate({**link.model_dump(), "source_id": "0" * 16})
