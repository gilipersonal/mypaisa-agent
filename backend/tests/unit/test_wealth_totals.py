"""MA-388: the household's sums (home-slice-design §6.2; `sums.ts` `totals`, `display.ts` `inDisplay`, `netWorth`).
household-v5's own figures in pounds are the scenes' (`scenes-v5.json`, `expect.start`), read from the file, never typed
here: net worth £859,224, and the member split adds up to it. In rupees they are the records' own (MA-486), where the
scenes still convert the pounds. That these are Assets' and Debts' totals is `test_home_equals_assets_and_debts.py`'s.

`v5_figures` builds household-v5 as Home reads it from the seed's own plan: every open record with its figure, its
attributes and its kind's spec, the members in the file's order and the day's rates. The other wealth tests use it; the
parity gate (`tests/golden/`) reads the same household through the services instead."""

import json
from collections.abc import Sequence
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from functools import cache
from typing import cast

from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, Holding, HouseholdFigures
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.records import Record, RecordState, RecordStatus
from mypaisa_agent.wealth.fx import convert, in_head
from mypaisa_agent.wealth.rounding import js_round, sum_of
from mypaisa_agent.wealth.totals import amount_of, assets_of, debts_of, in_display, net_worth, share_held, totals
from tests.seedkit import SCENES, plan_of

T0 = datetime(2026, 12, 2, 9, tzinfo=UTC)
type Json = dict[str, object]


@cache
def v5_figures() -> HouseholdFigures:
    """household-v5 as the seed plans it: the open records (a matured deposit is out of the totals), in the file's
    order, each created a millisecond after the last."""
    plan = plan_of()
    specs = {(k.kind, k.version): k for k in plan.kinds}
    holdings: list[Holding] = []
    for i, planned in enumerate(plan.records):
        if planned.status is not RecordStatus.OPEN:
            continue
        draft = planned.draft
        spec = specs[draft.kind, draft.kind_version or 0]
        attrs = spec.coerce_attrs(draft.attrs, draft.ccy)
        record = Record(
            record_id=planned.record_id,
            kind=draft.kind,
            kind_version=spec.version,
            owners=draft.resolved_owners(),
            country=draft.country or spec.grouping.country or "",
            ccy=draft.ccy,
            liquidity=draft.liquidity or spec.grouping.liquidity,
            attrs=attrs,
            version=1,
            created_at=T0 + timedelta(milliseconds=i),
            created_by="system:migration",
        )
        state = RecordState(
            record_id=planned.record_id,
            value=planned.figure,
            as_of=planned.figure_on,
            status=RecordStatus.OPEN,
            attrs=attrs,
            seq=planned.event_count,
            opened_on=draft.opening.effective_date,
        )
        holdings.append(Holding(record=record, state=state, spec=spec))
    return HouseholdFigures(members=plan.members, holdings=tuple(holdings), rates=plan.rates, today=plan.today)


def emptied(h: HouseholdFigures) -> HouseholdFigures:
    return h.model_copy(update={"holdings": ()})


def expected() -> Json:
    scenes = cast("Json", json.loads(SCENES.read_text(encoding="utf-8")))
    return cast("Json", cast("Json", scenes["expect"])["start"])


def figure(key: str) -> Decimal:
    return Decimal(cast("int", expected()[key]))


def by(key: str) -> dict[str, Decimal]:
    return {k: Decimal(cast("int", v)) for k, v in cast("Json", expected()[key]).items()}


def test_ma388_ac2_household_v5_is_worth_what_its_scenes_say() -> None:
    h = v5_figures()
    t = totals(h, HOUSEHOLD_VIEW)
    assert t.net == figure("net_gbp") == 859224
    assert t.own == figure("own_gbp")
    assert t.owe == figure("owe_gbp")
    assert t.liquid == figure("liquid_gbp")
    assert {"UK": t.uk, "IN": t.ind} == by("by_country_gbp")
    assert net_worth(h, "GBP") == t.net
    assert t.n_assets + t.n_debts == len(h.holdings)


def test_ma388_ac2_the_member_split_adds_up_to_the_households_net_worth() -> None:
    h = v5_figures()
    t = totals(h, HOUSEHOLD_VIEW)
    assert {m.member_id: m.net for m in t.members} == by("by_member_gbp")
    assert sum_of([m.net for m in t.members]) == t.net
    assert [m.name for m in t.members] == [m.display_name for m in h.members]


def test_ma388_ac2_a_members_view_is_their_part_of_the_split_and_each_split_adds_up() -> None:
    h = v5_figures()
    split = by("by_member_gbp")
    for member in h.members:
        mine = totals(h, member.member_id)
        assert mine.net == split[member.member_id]
        assert net_worth(h, "GBP", member.member_id) == mine.net
        assert mine.own - mine.owe == mine.net
        assert mine.uk + mine.ind == mine.net
        assert mine.liquid + mine.fixed + mine.locked == mine.own
        assert mine.members == ()


def test_ma486_net_worth_in_rupees_is_the_records_own_rupees() -> None:
    """A rupee record is its rupees and a pound record its pounds at the day's rate, each side added up and rounded
    once: the pounds rounded first, then converted, are up to half a pound out, which is up to 60 rupees."""
    h = v5_figures()

    def rupees_of(side: Sequence[Holding]) -> Decimal:
        return js_round(sum_of([in_head(amount_of(x), x.record.ccy, "INR", h.rates) for x in side]))

    own, owe = rupees_of(assets_of(h)), rupees_of(debts_of(h))
    d = in_display(h, HOUSEHOLD_VIEW, "INR")
    assert (d.own, d.owe, d.net) == (own, owe, own - owe)
    assert d.net != convert(totals(h, HOUSEHOLD_VIEW).net, "GBP", "INR", h.rates)
    assert abs(d.net - figure("net_inr")) < 2 * h.rates.per_pound["INR"]


def test_ma486_in_dollars_and_euros_owned_and_owed_are_each_the_pound_total_converted_once() -> None:
    h = v5_figures()
    t = totals(h, HOUSEHOLD_VIEW)
    for currency in ("USD", "EUR"):
        d = in_display(h, HOUSEHOLD_VIEW, currency)
        assert (d.own, d.owe) == tuple(convert(n, "GBP", currency, h.rates) for n in (t.own, t.owe))
        assert net_worth(h, currency) == d.net == d.own - d.owe
    assert net_worth(h, "EUR") == 1005292  # the board's €1,005,292 at €1.17


def test_ma388_ac3_in_display_every_split_still_adds_up() -> None:
    h = v5_figures()
    for view in (HOUSEHOLD_VIEW, *(m.member_id for m in h.members)):
        t = totals(h, view)
        assert in_display(h, view, "GBP") == t
        for currency in ("INR", "USD", "EUR"):
            d = in_display(h, view, currency)
            assert d.net == net_worth(h, currency, view)
            assert sum_of([m.net for m in d.members]) == (d.net if view == HOUSEHOLD_VIEW else 0)
            assert d.uk + d.ind == d.net
            assert d.own - d.owe == d.net
            assert d.liquid + d.fixed + d.locked == d.own
            assert (d.n_assets, d.n_debts, d.ind_inr) == (t.n_assets, t.n_debts, t.ind_inr)
        assert in_display(h, view, "INR").ind == t.ind_inr  # India in rupees is its own rupee sum


def test_ma486_what_a_viewer_holds_is_never_given_to_the_last_member() -> None:
    """A viewer is left out of the list (§4.5), so those listed are the household's net worth less the viewer's."""
    h = v5_figures()
    viewer = h.members[1].model_copy(update={"role": Role.VIEWER})
    seen = h.model_copy(update={"members": (h.members[0], viewer, h.members[2])})
    for currency in ("INR", "USD", "EUR"):
        whole = {m.member_id: m.net for m in in_display(h, HOUSEHOLD_VIEW, currency).members}
        listed = {m.member_id: m.net for m in in_display(seen, HOUSEHOLD_VIEW, currency).members}
        assert listed == {k: n for k, n in whole.items() if k != viewer.member_id}


def test_ma486_a_part_that_is_held_reads_its_own_figure_and_the_others_share_the_rest() -> None:
    parts = [Decimal("100.6"), Decimal("50.3"), Decimal("20.3")]
    assert share_held(parts, [True, False, False], Decimal(171), "INR") == (101, 50, 20)
    assert share_held(parts, [True, False, False], Decimal(172), "INR") == (101, 51, 20)
    assert share_held(parts, [False, False, True], Decimal(171), "INR") == (101, 50, 20)
    # Nothing is left to take the unit, or less than nothing: every part shares the total, so they still add up.
    assert share_held([Decimal("100.5")] * 2, [True, True], Decimal(201), "INR") == (101, 100)
    assert share_held([Decimal("100.6"), Decimal("0.1")], [True, False], Decimal(100), "INR") == (100, 0)


def test_ma388_ac2_a_viewer_is_not_in_the_member_split_and_an_empty_household_is_all_zeros() -> None:
    h = v5_figures()
    guest = Member(member_id="guest", role=Role.VIEWER, display_name="Guest")
    with_viewer = h.model_copy(update={"members": (*h.members, guest)})
    t = totals(with_viewer, HOUSEHOLD_VIEW)
    assert [m.member_id for m in t.members] == [m.member_id for m in h.members]
    assert sum_of([m.net for m in t.members]) == t.net
    assert totals(with_viewer, "guest").net == 0
    nothing = totals(emptied(h), HOUSEHOLD_VIEW)
    assert (nothing.own, nothing.owe, nothing.net, nothing.n_assets) == (0, 0, 0, 0)
    assert sum_of([m.net for m in nothing.members]) == 0
    for currency in ("INR", "USD", "EUR"):
        d = in_display(emptied(h), HOUSEHOLD_VIEW, currency)
        assert (d.own, d.owe, d.net, sum_of([m.net for m in d.members])) == (0, 0, 0, 0)
        assert net_worth(with_viewer, currency, "guest") == net_worth(with_viewer, currency, "nobody") == 0


def test_ma388_ac2_a_member_named_by_id_when_they_have_no_display_name() -> None:
    h = v5_figures()
    bare = h.model_copy(update={"members": tuple(m.model_copy(update={"display_name": None}) for m in h.members)})
    assert [m.name for m in totals(bare, HOUSEHOLD_VIEW).members] == [m.member_id for m in h.members]


def test_ma388_ac2_the_figures_are_for_the_households_day() -> None:
    assert v5_figures().today == date(2026, 12, 2)
