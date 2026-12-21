"""MA-217 AC3: a record's growth (home-slice-design §12; contract §6.1, §6.2): XIRR exactly as the stub solves it
(`web/src/lib/stub/loans.ts` `xirr`), in exact Decimal, with the board's two solves on household-v5 (Parag Parikh Flexi
Cap 10.7% over 47 dated flows; Akash's Workplace pension · Aviva 18.8% over its two dated valuations, 604 days or 1.65
years apart), the reasons no rate is worked out, and the method each kind's growth gives a record.

`v5_assets` builds household-v5 as Assets reads it, from the seed's own plan: each record's events folded through its
kind exactly as the write service folds them, so a record's figure, its day and its history are what the seed writes.
The other Assets tests use it; the parity gate (`tests/golden/`) reads the same household through the services."""

import random
from collections.abc import Sequence
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from functools import cache

from mypaisa_agent.domain.assets import AssetFigures
from mypaisa_agent.domain.home import Holding, HouseholdFigures
from mypaisa_agent.domain.household import HouseholdSettings
from mypaisa_agent.domain.kinds import EventType, GrowthMethod
from mypaisa_agent.domain.money import Money
from mypaisa_agent.domain.records import Event, EventSource, Record, RecordStatus
from mypaisa_agent.wealth.returns import (
    HIGH,
    LOW,
    Flow,
    Growth,
    Valuation,
    counted_flows,
    flow_events,
    growth_of,
    xirr,
    year_text,
    years_between,
)
from mypaisa_agent.wealth.rounding import WIDE
from mypaisa_agent.wealth.valuation import apply, check_event, opening_payload
from mypaisa_agent.wealth.words import fixed_pct, places_pct
from tests.accounts import Accounts, only
from tests.seedkit import plan_of

T0 = datetime(2026, 12, 2, 9, tzinfo=UTC)
SYSTEM = "system:migration"


def event(holding: Holding, seq: int, kind: EventType, day: date, payload: dict[str, object]) -> Event:
    """An event of `holding`'s, its payload typed against its kind as the write service types it."""
    typed = check_event(holding.spec, holding.state, kind, payload, holding.record.ccy)
    return Event(
        record_id=holding.record.record_id,
        seq=seq,
        type=kind,
        effective_date=day,
        payload=typed,
        source=EventSource.MIGRATION,
        actor=SYSTEM,
        recorded_at=T0,
    )


@cache
def v5_assets() -> AssetFigures:
    """household-v5 as the seed writes it: every record opened and its events folded in order (`wealth/valuation.py`),
    the open ones as the household's holdings (assets and debts, in the file's order) and the matured ones apart."""
    plan = plan_of()
    specs = {(k.kind, k.version): k for k in plan.kinds}
    holdings: list[Holding] = []
    others: list[Holding] = []
    history: dict[str, tuple[Event, ...]] = {}
    for i, planned in enumerate(plan.records):
        draft = planned.draft
        spec = specs[draft.kind, draft.kind_version or 0]
        opening = Event(
            record_id=planned.record_id,
            seq=1,
            type=EventType.OPENING,
            effective_date=draft.opening.effective_date,
            payload=opening_payload(spec, draft.attrs, draft.opening.value, draft.ccy),
            source=EventSource.MIGRATION,
            actor=SYSTEM,
            recorded_at=T0,
        )
        state = apply(spec, None, opening)
        record = Record(
            record_id=planned.record_id,
            kind=draft.kind,
            kind_version=spec.version,
            owners=draft.resolved_owners(),
            country=draft.country or spec.grouping.country or "",
            ccy=draft.ccy,
            liquidity=draft.liquidity or spec.grouping.liquidity,
            attrs=state.attrs,
            version=1,
            created_at=T0 + timedelta(milliseconds=i),
            created_by=SYSTEM,
        )
        events = [opening]
        for seq, planned_event in enumerate(planned.events, start=2):
            held = Holding(record=record, state=state, spec=spec)
            written = event(held, seq, planned_event.type, planned_event.effective_date, dict(planned_event.payload))
            state = apply(spec, state, written)
            events.append(written)
        holding = Holding(record=record.model_copy(update={"status": state.status}), state=state, spec=spec)
        history[planned.record_id] = tuple(events)
        (holdings if state.status is RecordStatus.OPEN else others).append(holding)
    figures = HouseholdFigures(members=plan.members, holdings=tuple(holdings), rates=plan.rates, today=plan.today)
    return AssetFigures(figures=figures, settings=plan.household, history=history, others=tuple(others))


def holding_of(record_id: str, a: AssetFigures | None = None) -> Holding:
    a = a or v5_assets()
    (found,) = [h for h in (*a.figures.holdings, *a.others) if h.record.record_id == record_id]
    return found


def growth(record_id: str, settings: HouseholdSettings | None = None) -> Growth:
    a = v5_assets()
    return growth_of(holding_of(record_id), a.history[record_id], settings or a.settings)


def steps_text(steps: Sequence[Decimal]) -> list[str]:
    """Each step as the working writes it, a repeat left out."""
    out: list[str] = []
    for step in steps:
        text = fixed_pct(step * 100, 3)
        if not out or out[-1] != text:
            out.append(text)
    return out


# ---------- the household the tests read ----------


def test_ma217_ac3_household_v5_folds_to_the_figures_the_seed_plans() -> None:
    plan = plan_of()
    a = v5_assets()
    for planned in plan.records:
        h = holding_of(planned.record_id, a)
        assert (h.state.value, h.state.as_of, h.state.status) == (planned.figure, planned.figure_on, planned.status)
    assert len([h for h in a.figures.holdings if h.spec.side.value == "asset"]) == 87
    assert len(a.others) == 6


# ---------- the solve ----------


def test_ma217_ac3_parag_parikh_solves_as_the_board_draws_it() -> None:
    g = growth("ppfas")
    assert g.method == "xirr"
    assert len(g.flows) == 47
    assert [f.what for f in g.flows] == ["in"] * 46 + ["value"]
    assert g.flows[0] == Flow(date(2023, 1, 10), Decimal(-10000), "in")
    assert g.flows[-1] == Flow(date(2026, 10, 23), Decimal(561995), "value")
    assert g.solve is not None
    assert steps_text(g.solve.steps) == ["8%", "10.501%", "10.686%", "10.687%"]
    assert g.rate_pct is not None
    assert fixed_pct(g.rate_pct, 1) == "10.7%"
    # The figure set's own rate, a cross-check only (S11): equal at one decimal.
    assert fixed_pct(Decimal("0.1069") * 100, 1) == fixed_pct(g.rate_pct, 1)


def test_ma217_ac3_a_pension_solves_over_its_first_and_newest_dated_valuations() -> None:
    g = growth("workplace_pension_1")
    assert g.method == "valuation_xirr"
    assert g.flows == (
        Flow(date(2025, 1, 6), Decimal(-48440), "in"),
        Flow(date(2026, 9, 2), Decimal(64396), "value"),
    )
    assert (g.flows[1].day - g.flows[0].day).days == 604
    assert year_text(years_between(g.flows[0].day, g.flows[1].day)) == "1.65"
    assert g.solve is not None
    assert steps_text(g.solve.steps) == ["8%", "17.515%", "18.771%", "18.789%"]
    assert g.rate_pct is not None
    assert fixed_pct(g.rate_pct, 1) == "18.8%"
    assert [v.day for v in g.valuations] == [date(2025, 1, 6), date(2026, 9, 2)]
    assert [v.note for v in g.valuations] == ["an earlier statement", "the newest statement"]
    assert g.undated == Valuation(None, Decimal(38752), "a figure from an old sheet")


def test_ma217_ac3_the_rate_is_exact_at_the_root() -> None:
    g = growth("workplace_pension_1")
    assert g.solve is not None
    assert g.solve.rate is not None
    # (64,396 / 48,440)^(365.25 / 604) - 1, to 20 places.
    assert g.solve.rate.quantize(Decimal("1E-20")) == Decimal("0.18789026889018374155")


def test_ma217_ac3_flows_that_all_go_one_way_have_no_rate() -> None:
    solve = xirr([Flow(date(2026, 1, 1), Decimal(-100), "in"), Flow(date(2026, 6, 1), Decimal(-50), "in")])
    assert solve == (None, (), "one_sided")
    solve = xirr([Flow(date(2026, 1, 1), Decimal(100), "out"), Flow(date(2026, 6, 1), Decimal(0), "value")])
    assert solve.reason == "one_sided"


def test_ma217_ac3_a_rate_beyond_a_thousand_percent_is_not_worked_out() -> None:
    """The board's made-up allotment (g28): ₹1,40,000 in on Mon 16 Nov, ₹1,96,000 at the Tue 1 Dec close. Newton
    converges, at 361,491% a year, far above 1,000%."""
    solve = xirr([Flow(date(2026, 11, 16), Decimal(-140000), "in"), Flow(date(2026, 12, 1), Decimal(196000), "value")])
    assert solve.rate is None
    assert solve.reason == "no_root"
    assert steps_text(solve.steps)[-1] == "361491.047%"


def test_ma217_ac3_a_near_total_loss_has_no_root_in_the_bracket() -> None:
    """Newton steps below -99%, and the bisection's ends have the same sign: no root from -99% to 1,000%."""
    solve = xirr([Flow(date(2025, 1, 1), Decimal(-100000), "in"), Flow(date(2026, 1, 1), Decimal(100), "value")])
    assert solve.rate is None
    assert solve.reason == "no_root"
    assert solve.steps == (Decimal("0.08"),)


def test_ma217_ac3_a_step_below_minus_99_percent_bisects_to_the_root() -> None:
    """A loss of 98% in a year: Newton's first step falls below -99%, the bisection finds the root, Newton settles."""
    solve = xirr([Flow(date(2025, 1, 1), Decimal(-100000), "in"), Flow(date(2026, 1, 1), Decimal(2000), "value")])
    assert solve.reason is None
    assert solve.rate is not None
    assert LOW < solve.steps[1] < HIGH
    assert abs(solve.steps[1] - solve.rate) < Decimal("1E-50")  # the bisection's midpoint is the root already
    # 2,000 of 100,000 a year later, over 365 days of 365.25: a loss of 98.005% a year
    assert fixed_pct(solve.rate * 100, 3) == "-98.005%"


def test_ma217_ac3_a_flat_slope_bisects() -> None:
    """Flows on one day have no slope: the step bisects at once, to the rate that nets them to nothing at any r."""
    day = date(2026, 1, 1)
    solve = xirr([Flow(day, Decimal(-100), "in"), Flow(day, Decimal(100), "value")])
    assert solve.reason is None
    assert len(solve.steps) == 3  # 8%, the bisection's midpoint, then a second bisection that does not move


def test_ma217_ac3_fifty_steps_that_never_settle_are_not_worked_out() -> None:
    """Flows that change sign twice and never net to nothing, whose Newton steps wander: 50 steps end unconverged."""
    flows = [
        Flow(date(2020, 1, 1), Decimal(-558), "in"),
        Flow(date(2021, 1, 1), Decimal(1902), "out"),
        Flow(date(2022, 1, 1), Decimal(-1623), "value"),
    ]
    solve = xirr(flows)
    assert (solve.rate, solve.reason, len(solve.steps)) == (None, "no_root", 51)


def test_ma217_ac3_a_step_too_large_to_raise_to_its_power_bisects() -> None:
    """A step so large that (1 + r)^years overflows is not a number to the stub: the solve bisects, as it does."""
    flows = [
        Flow(date(2020, 1, 1), Decimal(-4157), "in"),
        Flow(date(2021, 1, 1), Decimal(-308), "in"),
        Flow(date(2022, 1, 1), Decimal(-3553), "in"),
        Flow(date(2023, 1, 1), Decimal(573), "value"),
    ]
    solve = xirr(flows)
    assert solve.reason is None
    assert solve.rate is not None
    assert LOW < solve.rate < 0


def test_ma217_ac3_years_count_365_25_days() -> None:
    assert years_between(date(2025, 1, 6), date(2026, 9, 2)) == WIDE.divide(Decimal(604), Decimal("365.25"))
    assert year_text(Decimal(0)) == "0.00"
    assert year_text(Decimal("3.775")) == "3.78"


# ---------- the method by kind ----------


def test_ma217_ac3_a_fund_with_no_dated_flow_takes_the_households_default() -> None:
    g = growth("mutual_fund_1")
    assert (g.method, g.rate_pct, g.flows, g.solve) == ("default", Decimal(6), (), None)
    seven = HouseholdSettings(default_growth_pct=Decimal(7), property_cagr_pct=Decimal(6))
    assert growth("mutual_fund_1", seven).rate_pct == Decimal(7)


def test_ma217_ac3_a_pension_with_one_valuation_takes_the_default_and_keeps_it() -> None:
    g = growth("nps_1")
    assert (g.method, g.rate_pct, g.flows) == ("default", Decimal(6), ())
    assert [v.day for v in g.valuations] == [date(2026, 10, 8)]


def test_ma217_ac3_a_kind_that_takes_no_xirr_carries_only_its_method() -> None:
    a = v5_assets()
    seen: dict[GrowthMethod, set[str]] = {}
    for h in a.figures.holdings:
        g = growth_of(h, a.history[h.record.record_id], a.settings)
        seen.setdefault(h.spec.growth, set()).add(g.method)
        if h.spec.growth in {GrowthMethod.FIXED_MATURITY, GrowthMethod.VALUATION_CAGR, GrowthMethod.NONE}:
            assert (g.rate_pct, g.flows, g.solve) == (None, (), None)
    assert seen[GrowthMethod.FIXED_MATURITY] == {"fixed_maturity"}
    assert seen[GrowthMethod.VALUATION_CAGR] == {"valuation_cagr"}
    assert seen[GrowthMethod.NONE] == {"none"}
    assert seen[GrowthMethod.XIRR_OR_DEFAULT] == {"xirr", "default"}
    assert seen[GrowthMethod.VALUATION_XIRR] == {"valuation_xirr", "default"}


def test_ma217_ac3_household_v5_takes_36_xirrs_and_51_records_take_none() -> None:
    a = v5_assets()
    methods = [
        growth_of(h, a.history[h.record.record_id], a.settings).method
        for h in a.figures.holdings
        if h.spec.side.value == "asset"
    ]
    assert methods.count("xirr") == 1
    assert methods.count("valuation_xirr") == 1
    assert methods.count("default") == 34
    assert len(methods) - 36 == 51


# ---------- dated valuations, corrections and the undated figure ----------


def pension_with(*events: tuple[EventType, date, dict[str, object]], undated: bool = False) -> Growth:
    """workplace_pension_1 opened afresh with `events` after its opening, and its undated earlier value if asked."""
    a = v5_assets()
    base = holding_of("workplace_pension_1")
    attrs = dict(base.state.attrs)
    if undated:
        attrs["undated_value"] = Money(amount=Decimal(38752), currency="GBP")
        attrs["undated_note"] = "a figure from an old sheet"
    state = base.state.model_copy(update={"attrs": attrs})
    h = base.model_copy(update={"state": state})
    # The opening and the earlier statement, as the seed writes them; `events` stand in for the newest valuation.
    history = [e for e in a.history["workplace_pension_1"] if e.effective_date < date(2026, 9, 2)]
    for seq, (kind, day, payload) in enumerate(events, start=len(history) + 1):
        history.append(event(h, seq, kind, day, payload))
    return growth_of(h, history, a.settings)


def gbp(n: int) -> Money:
    return Money(amount=Decimal(n), currency="GBP")


def test_ma217_ac3_three_dated_valuations_solve_the_first_and_the_newest() -> None:
    g = pension_with(
        (EventType.VALUATION, date(2025, 9, 1), {"value": gbp(55000), "note": "a mid-year statement"}),
        (EventType.VALUATION, date(2026, 9, 2), {"value": gbp(64396)}),
    )
    assert [v.amount for v in g.valuations] == [Decimal(48440), Decimal(55000), Decimal(64396)]
    assert g.valuations[1].note == "a mid-year statement"
    assert [f.amount for f in g.flows] == [Decimal(-48440), Decimal(64396)]
    assert g.rate_pct is not None
    assert fixed_pct(g.rate_pct, 1) == "18.8%"


def test_ma217_ac3_a_correction_replaces_the_valuation_in_force() -> None:
    g = pension_with(
        (EventType.VALUATION, date(2026, 9, 2), {"value": gbp(64396)}),
        (EventType.CORRECTION, date(2026, 9, 3), {"field": "value", "value": gbp(65000)}),
    )
    assert [v.amount for v in g.valuations] == [Decimal(48440), Decimal(65000)]
    assert g.flows[-1] == Flow(date(2026, 9, 2), Decimal(65000), "value")


def test_ma217_ac3_a_valuation_on_a_valued_day_replaces_that_days() -> None:
    g = pension_with(
        (EventType.VALUATION, date(2026, 9, 2), {"value": gbp(64000)}),
        (EventType.VALUATION, date(2026, 9, 2), {"value": gbp(64396)}),
    )
    assert [v.amount for v in g.valuations] == [Decimal(48440), Decimal(64396)]


def test_ma217_ac3_the_undated_figure_is_kept_apart_and_left_out_of_the_solve() -> None:
    g = pension_with((EventType.VALUATION, date(2026, 9, 2), {"value": gbp(64396)}), undated=True)
    assert g.undated == Valuation(None, Decimal(38752), "a figure from an old sheet")
    assert len(g.flows) == 2
    assert g.valuations[0].note == "an earlier statement"  # the seed writes the figure set's `what` (Q1 b)


def test_ma217_ac3_a_valuation_with_no_note_and_no_value_note_is_a_valuation() -> None:
    a = v5_assets()
    base = holding_of("workplace_pension_1")
    attrs = {k: v for k, v in base.state.attrs.items() if k != "value_note"}
    h = base.model_copy(update={"state": base.state.model_copy(update={"attrs": attrs})})
    g = growth_of(h, a.history["workplace_pension_1"], a.settings)
    assert [v.note for v in g.valuations] == ["an earlier statement", "a valuation"]


def test_ma217_ac3_the_newest_valuation_says_the_records_value_note_over_its_own() -> None:
    g = pension_with((EventType.VALUATION, date(2026, 9, 2), {"value": gbp(64396), "note": "said in the chat"}))
    assert g.valuations[-1].note == "the newest statement"


def test_ma217_ac3_an_empty_opening_is_neither_a_valuation_nor_a_flow() -> None:
    a = v5_assets()
    history = a.history["ppfas"]
    assert history[0].type is EventType.OPENING
    assert history[0].figure == Money(amount=Decimal(0), currency="INR")
    assert len(flow_events(history)) == 46


def test_ma217_ac3_a_pay_out_and_a_sell_are_flows_out() -> None:
    a = v5_assets()
    base = holding_of("ppfas")
    history = list(a.history["ppfas"])
    history.append(
        event(
            base,
            len(history) + 1,
            EventType.WITHDRAWAL,
            date(2026, 10, 20),
            {"amount": Money(amount=Decimal(5000), currency="INR")},
        )
    )
    g = growth_of(base, history, a.settings)
    assert g.flows[-2] == Flow(date(2026, 10, 20), Decimal(5000), "out")
    assert g.method == "xirr"
    assert g.rate_pct is not None


# ---------- a backdated kind's payments (MA-459) ----------


def rate_text(g: Growth) -> str | None:
    return None if g.rate_pct is None else places_pct(g.rate_pct, 1)


def test_ma459_a_payment_after_the_balances_day_does_not_move_the_return() -> None:
    """The board's ISA is 9.4% (investments-design §1.2). £500 paid in the day after its last balance would read as a
    loss and drop it to 8.4%, as it still would for a kind that is not backdated."""
    _, a = Accounts(only("isa")).read()
    isa, history = a.figures.holdings[0], a.history["isa"]
    paid = event(isa, len(history) + 1, EventType.CONTRIBUTION, date(2026, 12, 22), {"amount": gbp(500)})
    assert rate_text(growth_of(isa, history, a.settings)) == "9.4%"
    assert rate_text(growth_of(isa, (*history, paid), a.settings)) == "9.4%"
    assert len(counted_flows(isa, (*history, paid))) == 43
    not_backdated = isa.model_copy(update={"spec": isa.spec.model_copy(update={"backdated": False})})
    assert rate_text(growth_of(not_backdated, (*history, paid), a.settings)) == "8.4%"


def test_ma459_an_accounts_flows_go_by_day_whatever_order_they_were_recorded_in() -> None:
    _, a = Accounts(only("gia"), random.Random(5)).read()  # noqa: S311 - a fixed seed, so a failure can be read again
    recorded = [e.effective_date for e in flow_events(a.history["gia"])]
    counted = [e.day for e in counted_flows(a.figures.holdings[0], a.history["gia"])]
    assert recorded != sorted(recorded)
    assert counted == sorted(recorded)


def test_ma459_every_other_kinds_flows_are_as_they_were_recorded() -> None:
    a = v5_assets()
    seen = 0
    for holding in a.figures.holdings:
        history = a.history[holding.record.record_id]
        moved = [e.model_dump()["payload"]["amount"]["amount"] for e in flow_events(history)]
        assert [e.amount for e in counted_flows(holding, history)] == moved
        assert [e.seq for e in counted_flows(holding, history)] == [e.seq for e in flow_events(history)]
        seen += len(moved)
    assert seen >= 46
