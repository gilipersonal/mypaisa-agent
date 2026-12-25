"""MA-446: the parts a chart's bar splits into (option A): the currency beside the page's, the tokens for parts with
no colour of their own, the largest-remainder split that keeps a switch's parts adding up to the whole in both
currencies, a panel's lines adding up to their part, what a share is of, a member's button only where the reader has
their tab, and a switch's hidden line naming no figure. Every figure here is made up."""

import re
from datetime import UTC, datetime
from decimal import Decimal

from mypaisa_agent.domain.assets import ViewTo
from mypaisa_agent.domain.home import Reader
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.records import Owner
from mypaisa_agent.wealth.parts import (
    Amounts,
    Whole,
    alt_of,
    cross,
    figure_lines,
    of_words,
    split,
    switch,
    tone_at,
    view_link,
)
from mypaisa_agent.wealth.rounding import sum_of

FIGURE = re.compile(r"[0-9£₹$€]")


def d(text: str | int) -> Decimal:
    return Decimal(text)


def test_the_figure_beside_is_in_rupees_or_in_pounds_on_a_rupee_page() -> None:
    assert [alt_of(c) for c in ("GBP", "INR", "USD", "EUR")] == ["INR", "GBP", "INR", "INR"]


def test_a_part_with_no_colour_of_its_own_takes_the_tokens_in_order_round_again() -> None:
    assert [tone_at(i) for i in range(7)] == ["c1", "c2", "c3", "c4", "c5", "c1", "c2"]


def test_the_parts_add_up_to_the_whole_in_both_currencies_and_their_shares_to_one() -> None:
    parts = [
        Amounts(d("654912.6"), d("72158383.7"), d("654912.6")),
        Amounts(d("21708.4"), d("2391772.4"), d("21708.4")),
        Amounts(d("0.4"), d("44.1"), d("0.4")),
    ]
    whole = Whole(d("676621"), d("74550200"))
    out = split(parts, whole)
    assert sum_of([s.head for s in out]) == whole.head
    assert sum_of([s.alt for s in out]) == whole.alt
    assert abs(sum_of([s.share for s in out]) - 1) < d("1e-50")
    assert [s.head for s in out] == [d(654913), d(21708), d(0)]


def test_a_share_is_of_the_pounds_so_it_is_the_same_in_every_currency() -> None:
    out = split([Amounts(d(10), d(5), d(1)), Amounts(d(10), d(5), d(3))], Whole(d(20), d(10)))
    assert [s.share for s in out] == [d("0.25"), d("0.75")]


def test_nothing_split_has_no_share() -> None:
    assert [s.share for s in split([Amounts(d(0), d(0), d(0))], Whole(d(0), d(0)))] == [d(0)]


def test_a_panels_lines_add_up_to_their_part_and_a_line_at_nothing_is_left_out() -> None:
    lines = figure_lines([d("325719.4"), d("293305.7"), d("0.2"), d("35887.7")], d(654913), list("ABCD"), "GBP")
    assert [(x.label, x.fig) for x in lines] == [
        ("A", Fig(amount=d(325719), currency="GBP")),
        ("B", Fig(amount=d(293306), currency="GBP")),
        ("D", Fig(amount=d(35888), currency="GBP")),
    ]
    assert sum_of([x.fig.amount for x in lines if x.fig is not None]) == d(654913)


def test_a_share_is_of_the_pages_own_words_for_the_whole() -> None:
    assert of_words("What we own") == "of what we own"
    assert of_words("What Mashu owes") == "of what Mashu owes"


def reader(*tabs: str) -> Reader:
    member = Member(member_id="akash", role=Role.OWNER, joined_at=datetime(2026, 12, 2, 9, tzinfo=UTC))
    return Reader(member=member, tabs=tabs)


def test_a_members_button_goes_to_their_view_only_when_the_reader_has_their_tab() -> None:
    assert view_link(reader("akash", "mashu"), "mashu", "Mashu") == (ViewTo(view="mashu"), "See Mashu\u2019s view")
    assert view_link(reader("akash"), "mashu", "Mashu") == (None, None)


def test_a_switch_says_the_whole_and_its_hidden_line_names_no_figure() -> None:
    wholes: tuple[tuple[Currency, Decimal], ...] = (
        ("GBP", d(1178527)),
        ("INR", d(129850155)),
        ("USD", d(1471391)),
        ("EUR", d(1378877)),
    )
    for head, total in wholes:
        s = switch("kind", "Kind", total=total, head=head, whole="What we own", by="kind", parts=[])
        assert s.hidden == "What we own, by kind."
        assert not FIGURE.search(s.hidden)
    gbp = switch("owner", "Owner", total=d(1178527), head="GBP", whole="What we own", by="owner", parts=[])
    assert (gbp.id, gbp.label, gbp.line) == ("owner", "Owner", "£1,178,527, by owner.")


def owners(**shares: int) -> tuple[Owner, ...]:
    return tuple(Owner(member=m, share_pct=d(pc)) for m, pc in shares.items())


def test_ma484_ac3_the_whole_is_split_both_ways_at_once() -> None:
    held = [
        ("property", owners(akash=50, mashu=50), d(600)),
        ("property", owners(akash=100), d(100)),
        ("cash", owners(mashu=100), d(300)),
    ]
    found = cross(held, ["akash", "mashu"])
    assert [(x.a, x.b, x.share) for x in found] == [
        ("property", "akash", d("0.4")),
        ("property", "mashu", d("0.3")),
        ("cash", "mashu", d("0.3")),
    ]


def test_ma484_ac3_what_two_parts_do_not_share_or_owe_has_no_piece() -> None:
    held = [("cash", owners(akash=100), d(-40)), ("deposits", owners(akash=100), d(140))]
    assert [(x.a, x.b) for x in cross(held, ["akash", "mashu"])] == [("deposits", "akash")]
    assert cross([], ["akash"]) == ()
