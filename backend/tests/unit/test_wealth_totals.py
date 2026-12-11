"""MA-388: the household's sums (home-slice-design §6.2; `sums.ts` `totals`, `netWorth`; `overview.ts` `inDisplay`).
household-v5's own figures are the scenes' (`scenes-v5.json`, `expect.start`), read from the file, never typed here:
net worth £859,224, and the member split adds up to it.

`v5_figures` builds household-v5 as Home reads it from the seed's own plan: every open record with its figure, its
attributes and its kind's spec, the members in the file's order and the day's rates. The other wealth tests use it; the
parity gate (`tests/golden/`) reads the same household through the services instead."""

import json
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from functools import cache
from typing import cast

from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, Holding, HouseholdFigures
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.records import Record, RecordState, RecordStatus
from mypaisa_agent.wealth.fx import convert
from mypaisa_agent.wealth.rounding import sum_of
from mypaisa_agent.wealth.totals import in_display, net_worth, totals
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
    assert net_worth(h, "INR") == figure("net_inr")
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


def test_ma388_ac3_in_every_currency_the_hero_is_the_pound_total_converted_once() -> None:
    h = v5_figures()
    net = totals(h, HOUSEHOLD_VIEW).net
    for currency in ("USD", "EUR", "INR"):
        assert net_worth(h, currency) == convert(net, "GBP", currency, h.rates)
    assert net_worth(h, "EUR") == 1005292  # the board's €1,005,292 at €1.17


def test_ma388_ac3_in_display_every_split_still_adds_up() -> None:
    h = v5_figures()
    t = totals(h, HOUSEHOLD_VIEW)
    assert in_display(t, "GBP", h.rates) == t
    for currency in ("INR", "USD", "EUR"):
        d = in_display(t, currency, h.rates)
        assert d.net == net_worth(h, currency)
        assert sum_of([m.net for m in d.members]) == d.net
        assert d.uk + d.ind == d.net
        assert d.own - d.owe == d.net
        assert d.liquid + d.fixed + d.locked == d.own
        assert (d.n_assets, d.n_debts, d.ind_inr) == (t.n_assets, t.n_debts, t.ind_inr)
    assert in_display(t, "INR", h.rates).ind == t.ind_inr  # India in rupees is its own rupee sum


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
    assert in_display(nothing, "EUR", h.rates).net == 0


def test_ma388_ac2_a_member_named_by_id_when_they_have_no_display_name() -> None:
    h = v5_figures()
    bare = h.model_copy(update={"members": tuple(m.model_copy(update={"display_name": None}) for m in h.members)})
    assert [m.name for m in totals(bare, HOUSEHOLD_VIEW).members] == [m.member_id for m in h.members]


def test_ma388_ac2_the_figures_are_for_the_households_day() -> None:
    assert v5_figures().today == date(2026, 12, 2)
