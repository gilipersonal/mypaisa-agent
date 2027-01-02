"""MA-110: the seed's plan for household-v5 (`seed/plan.py`, pure). Every count and figure is worked out here from the
generator's own files (household-v5, its schema, its scenes), never typed in from the code under test; the numbers
that are written down (103 records, 180 events, 46 SIPs) are the story's own. Every refusal is planted in a copy of
the file and must bite, naming the record and the key (or a key path), never the planted value."""

import calendar
import copy
import json
from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass, replace
from datetime import UTC, date, datetime
from decimal import Decimal, localcontext
from pathlib import Path
from typing import cast

import pytest

from mypaisa_agent.domain.kinds import EventType, KindSpec, Liquidity
from mypaisa_agent.domain.members import Role
from mypaisa_agent.domain.money import Money
from mypaisa_agent.domain.records import Event, EventSource, RecordState, RecordStatus
from mypaisa_agent.seed.catalogue import load_catalogue
from mypaisa_agent.seed.errors import SeedFileError
from mypaisa_agent.seed.figures import parse_figures, read_figures
from mypaisa_agent.seed.plan import PlannedRecord, SeedPlan, build_plan
from mypaisa_agent.wealth.valuation import apply, check_event, fold, opening_payload
from tests.seedkit import V5, Json, changed, plan_of, record, records, v5, v5_today

COUNTRY = {"UK": "GB", "IN": "IN"}
VALUATION_KINDS = frozenset({"workplace_pension", "nps", "property", "property_under_construction"})
PENSION_KINDS = frozenset({"workplace_pension", "nps", "sipp"})
PRICED = ("balanced", "nasdaq", "robotics", "silver")


@pytest.fixture(scope="module")
def plan() -> SeedPlan:
    return plan_of()


@pytest.fixture(scope="module")
def specs() -> dict[str, KindSpec]:
    return {s.kind: s for s in load_catalogue()}


def planned(plan: SeedPlan, record_id: str) -> PlannedRecord:
    (found,) = [r for r in plan.records if r.record_id == record_id]
    return found


def day(text: object) -> date:
    return date.fromisoformat(cast("str", text))


# ---------- what the plan holds ----------


def test_the_plan_for_household_v5_counts_what_the_seed_writes(plan: SeedPlan) -> None:
    """MA-110 AC3: household-v5 as one household: its kinds, members, settings, and 103 records with their history."""
    assert plan.counts() == {
        "household": 1,
        "rates": 1,
        "kinds": 84,
        "members": 3,
        "records": 103,
        "events": 180,
        "appended": 77,
    }
    types = Counter(e.type for r in plan.records for e in r.events)
    assert types[EventType.MATURITY] == 6
    assert types[EventType.CONTRIBUTION] == 46
    assert types[EventType.PREPAYMENT] == 1
    assert plan.portfolio_id == "household"
    assert plan.today == v5_today()
    assert all(e.source is EventSource.MIGRATION for r in plan.records for e in r.events)
    assert all(r.draft.opening.source is EventSource.MIGRATION for r in plan.records)


def test_each_record_keeps_its_id_owners_country_and_currency(plan: SeedPlan) -> None:
    figures = v5()
    assert [r.record_id for r in plan.records] == [x["id"] for x in records(figures)]
    asset_ids = {cast("str", a["id"]) for a in cast("list[Json]", figures["assets"])}
    for item, made in zip(records(figures), plan.records, strict=True):
        draft = made.draft
        owners = cast("list[list[object]]", item["owners"])
        assert [(o.member, o.share_pct) for o in draft.resolved_owners()] == [
            (m, Decimal(cast("int", s))) for m, s in owners
        ]
        assert draft.for_member == owners[0][0]
        assert draft.country == COUNTRY[cast("str", item["country"])]
        assert draft.ccy == item["ccy"]
        assert draft.kind == item["kind"]
        # each kind's newest: with its key details (MA-452), asset kinds at version 3 (2 since MA-388), the four
        # valuation kinds at version 4 (3 since MA-217), debts at version 2; a pension at two more (MA-471, MA-474) and
        # a property at one more (MA-503)
        version = 4 if draft.kind in VALUATION_KINDS else 3 if made.record_id in asset_ids else 2
        version += 2 if draft.kind in PENSION_KINDS else 1 if draft.kind == "property" else 0
        assert draft.kind_version == version, made.record_id
    assert {r.draft.country for r in plan.records} == {"GB", "IN"}, "UK is stored as ISO's GB (Arun's answer A4)"


def test_the_members_and_their_roles_come_from_the_file(plan: SeedPlan) -> None:
    members = cast("list[Json]", v5()["members"])
    assert [(m.member_id, m.display_name, m.share_detail) for m in plan.members] == [
        (x["id"], x["name"], False) for x in members
    ]
    assert [m.role for m in plan.members].count(Role.OWNER) == 1
    assert plan.kinds == load_catalogue()


def stub_liquidity(item: Json) -> Liquidity:
    """The web stub's `liquidityOf` (sums.ts): liquid or matured is liquid; else a maturity day is fixed; else
    locked."""
    if item["liquidity"] in {"liquid", "matured"}:
        return Liquidity.LIQUID
    return Liquidity.FIXED_TERM if item.get("matures") else Liquidity.LOCKED


def test_each_assets_liquidity_is_the_stubs_liquidity_of(plan: SeedPlan) -> None:
    assets = cast("list[Json]", v5()["assets"])
    assert len(assets) == 93
    for item in assets:
        assert planned(plan, cast("str", item["id"])).draft.liquidity is stub_liquidity(item), item["id"]
    assert all(r.draft.liquidity is None for r in plan.records[len(assets) :]), "a debt takes its kind's"


def test_rates_are_percentages_with_no_float_noise(plan: SeedPlan) -> None:
    policy = cast("Json", v5()["growth_policy"])
    assert plan.household.default_growth_pct == cast("Decimal", policy["default_rate"]) * 100
    assert str(plan.household.default_growth_pct) == "6"
    assert str(plan.household.property_cagr_pct) == "6"
    mortgage = planned(plan, "mortgage").draft.attrs["rate"]
    assert str(mortgage) == str((cast("Decimal", record(v5(), "mortgage")["rate"]) * 100).normalize())
    noisy = plan_of(changed("mortgage", rate=Decimal("0.07050000000000001")))
    assert str(planned(noisy, "mortgage").draft.attrs["rate"]) == "7.05"
    whole = plan_of(changed("mortgage", rate=Decimal("0.0700")))
    assert str(planned(whole, "mortgage").draft.attrs["rate"]) == "7"


# ---------- the history: openings, dated figures and flows ----------


def months(start: date, end: date, on: int) -> list[date]:
    out: list[date] = []
    y, m = start.year, start.month
    while (y, m) <= (end.year, end.month):
        out.append(date(y, m, min(on, calendar.monthrange(y, m)[1])))
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    return out


def xirr(flows: list[tuple[date, Decimal]]) -> Decimal:
    """A test-local XIRR: 365.25-day years, solved by bisection, in Decimal."""
    first = flows[0][0]

    def npv(rate: Decimal) -> Decimal:
        return sum(
            (amount / (1 + rate) ** (Decimal((when - first).days) / Decimal("365.25")) for when, amount in flows),
            Decimal(0),
        )

    low, high = Decimal("-0.99"), Decimal(10)
    with localcontext() as ctx:
        ctx.prec = 40
        for _ in range(200):
            mid = (low + high) / 2
            if npv(mid) > 0:
                low = mid
            else:
                high = mid
    return (low + high) / 2


def test_ppfas_holds_its_46_monthly_sips_and_they_solve_to_its_xirr(plan: SeedPlan) -> None:
    """Arun's answer A2: household-v5's ppfas SIPs are derived so its XIRR is the file's."""
    item = record(v5(), "ppfas")
    growth = cast("Json", item["growth"])
    sip_amount, sip_day = cast("list[Decimal]", item["sip"])
    made = planned(plan, "ppfas")
    sips = [e for e in made.events if e.type is EventType.CONTRIBUTION]
    assert len(sips) == 46
    assert [e.effective_date for e in sips] == months(day(growth["from"]), day(growth["to"]), int(sip_day))
    assert all(e.payload["amount"] == Money(amount=sip_amount, currency="INR") for e in sips)
    assert sum((cast("Money", e.payload["amount"]).amount for e in sips), Decimal(0)) == item["invested"]
    assert made.draft.opening.value == Money(amount=Decimal(0), currency="INR"), "a flow came first: it opened empty"
    assert made.draft.opening.effective_date == day(growth["from"])
    assert made.figure_on == day(growth["to"])
    flows = [(e.effective_date, -cast("Money", e.payload["amount"]).amount) for e in sips]
    solved = xirr([*flows, (made.figure_on, made.figure.amount)])
    assert solved.quantize(Decimal("0.0001")) == item["xirr"]


def test_ma217_the_pension_opens_empty_then_its_dated_statement_is_a_valuation_saying_what_it_was(
    plan: SeedPlan,
) -> None:
    """MA-217 (Arun's Q1 b): the dated statement keeps its words as its valuation's note. An opening holds no note, so
    the record opens empty on that day and the statement follows as a valuation the same day, then the figure on F."""
    item = record(v5(), "workplace_pension_1")
    dated = next(e for e in cast("list[Json]", item["earlier_values"]) if e["as_of"] is not None)
    made = planned(plan, "workplace_pension_1")
    assert made.draft.opening.effective_date == day(dated["as_of"])
    assert made.draft.opening.value == Money(amount=Decimal(0), currency="GBP")
    assert [(e.type, e.effective_date, e.payload) for e in made.events] == [
        (
            EventType.VALUATION,
            day(dated["as_of"]),
            {"value": Money(amount=cast("Decimal", dated["value"]), currency="GBP"), "note": dated["what"]},
        ),
        (
            EventType.VALUATION,
            day(item["valued"]),
            {"value": Money(amount=cast("Decimal", item["value"]), currency="GBP")},
        ),
    ]
    assert dated["what"] == "an earlier statement"


def test_ma217_a_valuation_records_one_undated_value_is_kept_as_its_kinds_fields(plan: SeedPlan) -> None:
    """MA-217 (Arun's Q1 b): workplace_pension_1's undated value and its words are kinds version 3's `undated_value`
    and `undated_note`; nothing else in the file is a valuation record with one."""
    item = record(v5(), "workplace_pension_1")
    undated = next(e for e in cast("list[Json]", item["earlier_values"]) if e["as_of"] is None)
    attrs = planned(plan, "workplace_pension_1").draft.attrs
    assert attrs["undated_value"] == Money(amount=cast("Decimal", undated["value"]), currency="GBP")
    assert attrs["undated_note"] == undated["what"] == "a figure from an old sheet"
    holding = [r.record_id for r in plan.records if "undated_value" in r.draft.attrs]
    assert holding == ["workplace_pension_1"]


def test_ma217_undated_values_of_records_that_are_not_valued_are_still_left_out_and_counted(plan: SeedPlan) -> None:
    left = sum(
        1
        for r in records(v5())
        if r["kind"] not in VALUATION_KINDS
        for e in cast("list[Json]", r.get("earlier_values", []))
        if e["as_of"] is None
    )
    assert left == 2  # share_1's and fixed_deposit_21's
    assert plan.left_out["assets[].earlier_values[] (undated)"] == left


def test_ma217_a_property_with_a_noted_valuation_after_its_purchase_keeps_its_purchase_as_its_opening() -> None:
    """A note moves the opening only when the noted figure would be the opening: a later one is a valuation."""
    figures = changed("home", earlier_values=[{"value": 300000, "as_of": "2024-05-01", "what": "a survey"}])
    made = planned(plan_of(figures), "home")
    bought_on, bought_for = cast("list[object]", record(v5(), "home")["bought"])
    assert made.draft.opening.effective_date == day(bought_on)
    assert made.draft.opening.value == Money(amount=Decimal(cast("int", bought_for)), currency="GBP")
    assert made.events[0].payload == {"value": Money(amount=Decimal(300000), currency="GBP"), "note": "a survey"}


def test_ma217_the_four_priced_holdings_store_their_units_and_price(plan: SeedPlan) -> None:
    """MA-217 (Arun's Q1 a): the file's `units` and `price` are stored as `units_held` and `price`."""
    for rid in PRICED:
        item, attrs = record(v5(), rid), planned(plan, rid).draft.attrs
        assert (attrs["units_held"], attrs["price"]) == (item["units"], item["price"]), rid


def test_ma217_a_valuation_record_without_kinds_version_3_cannot_keep_its_undated_value() -> None:
    """The fields are kinds version 3's alone: a catalogue that stops at version 2 refuses the file, naming the key."""
    figures = v5()
    older = tuple(spec for spec in load_catalogue() if spec.version < 3)
    with pytest.raises(SeedFileError) as refused:
        build_plan(figures, older, portfolio_id="household", real_today=v5_today())
    assert refused.value.faults == (
        "workplace_pension_1.earlier_values[1]: not a field of workplace_pension: a new version of the kind takes it",
    )


def test_the_home_opens_on_its_bought_day_at_its_price(plan: SeedPlan) -> None:
    item = record(v5(), "home")
    bought_on, bought_for = cast("list[object]", item["bought"])
    made = planned(plan, "home")
    assert made.draft.opening.effective_date == day(bought_on)
    assert made.draft.opening.value == Money(amount=Decimal(cast("int", bought_for)), currency="GBP")
    assert [(e.type, e.effective_date, e.payload["value"]) for e in made.events] == [
        (EventType.VALUATION, day(item["valued"]), Money(amount=Decimal(cast("int", item["value"])), currency="GBP"))
    ]


def test_a_deposit_opens_on_its_opening_day_at_its_principal(plan: SeedPlan) -> None:
    item = record(v5(), "fixed_deposit_2")
    made = planned(plan, "fixed_deposit_2")
    assert made.draft.opening.effective_date == day(item["opened"])
    assert made.draft.opening.value == Money(amount=cast("Decimal", item["principal"]), currency="INR")
    assert made.figure_on == v5_today()
    assert made.status is RecordStatus.OPEN


def test_the_mortgage_opens_at_its_first_payment_prepays_and_is_checkpointed_at_today(plan: SeedPlan) -> None:
    item = record(v5(), "mortgage")
    (over_day, over_amount, over_note) = cast("list[list[object]]", item["overpaid"])[0]
    made = planned(plan, "mortgage")
    assert made.draft.opening.effective_date == day(item["first_payment"])
    assert made.draft.opening.value == Money(amount=Decimal(cast("int", item["principal"])), currency="GBP")
    assert [(e.type, e.effective_date) for e in made.events] == [
        (EventType.PREPAYMENT, day(over_day)),
        (EventType.BALANCE_CHECKPOINT, v5_today()),
    ]
    assert made.events[0].payload == {
        "amount": Money(amount=Decimal(cast("int", over_amount)), currency="GBP"),
        "note": over_note,
    }
    assert made.events[1].payload == {"value": Money(amount=cast("Decimal", item["balance"]), currency="GBP")}


def test_a_deposit_past_its_maturity_is_matured_on_its_maturity_day(plan: SeedPlan) -> None:
    """Arun's answer A5: a deposit or policy past its maturity date is recorded matured, its maturity value its last
    figure, and leaves the totals."""
    stale = [r for r in records(v5()) if r.get("stale")]
    assert len(stale) == 6
    assert {r.record_id for r in plan.records if r.status is RecordStatus.MATURED} == {s["id"] for s in stale}
    for item in stale:
        made = planned(plan, cast("str", item["id"]))
        assert made.figure_on == day(item["matures"])
        assert made.events[-1].type is EventType.MATURITY
        assert made.events[-1].effective_date == day(item["matures"])
        assert made.figure == Money(amount=cast("Decimal", item["value"]), currency=cast("str", item["ccy"]))  # pyright: ignore[reportArgumentType]


def test_a_matured_deposit_valued_on_its_maturity_day_plans_as_one_with_no_valued(plan: SeedPlan) -> None:
    """R1-f4: a matured record's `valued` may say its maturity date, and nothing else; then it plans the same."""
    item = record(v5(), "fixed_deposit_1")
    assert item.get("stale") is True
    assert "valued" not in item
    made = planned(plan_of(changed("fixed_deposit_1", valued=item["matures"])), "fixed_deposit_1")
    attrs = dict(made.draft.attrs)
    assert attrs.pop("valued") == item["matures"]  # kept too, as the kind's `valued` field (MA-388)
    assert replace(made, draft=made.draft.model_copy(update={"attrs": attrs})) == planned(plan, "fixed_deposit_1")


def test_every_event_is_dated_in_order_between_its_opening_and_today(plan: SeedPlan) -> None:
    for made in plan.records:
        opened = made.draft.opening.effective_date
        days = [opened, *(e.effective_date for e in made.events)]
        assert days == sorted(days), made.record_id
        assert days[-1] <= made.figure_on <= plan.today, made.record_id


def fold_plan(spec: KindSpec, made: PlannedRecord) -> RecordState:
    """The record's view after its events, folded by the wealth maths as the write service folds them."""
    at = datetime(2026, 12, 2, tzinfo=UTC)
    opening = Event(
        record_id=made.record_id,
        seq=1,
        type=EventType.OPENING,
        effective_date=made.draft.opening.effective_date,
        payload=opening_payload(spec, made.draft.attrs, made.draft.opening.value, made.draft.ccy),
        source=EventSource.MIGRATION,
        actor="system:migration",
        recorded_at=at,
    )
    state = apply(spec, None, opening)
    events = [opening]
    for seq, draft in enumerate(made.events, start=2):
        payload = check_event(spec, state, draft.type, draft.payload, made.draft.ccy, day=draft.effective_date)
        event = Event(
            record_id=made.record_id,
            seq=seq,
            type=draft.type,
            effective_date=draft.effective_date,
            payload=payload,
            source=draft.source,
            actor="system:migration",
            recorded_at=at,
        )
        state = apply(spec, state, event)
        events.append(event)
    assert fold(spec, events) == state
    return state


def test_folding_every_plan_ends_at_the_files_figure_on_its_day(plan: SeedPlan, specs: dict[str, KindSpec]) -> None:
    for made in plan.records:
        state = fold_plan(specs[made.draft.kind], made)
        assert (state.value, state.as_of, state.status) == (made.figure, made.figure_on, made.status), made.record_id
    files = {cast("str", r["id"]): r for r in records(v5())}
    for made in plan.records:
        item = files[made.record_id]
        assert made.figure.amount == item.get("value", item.get("balance")), made.record_id


def test_every_left_out_key_is_counted(plan: SeedPlan) -> None:
    figures = v5()
    assets = cast("list[Json]", figures["assets"])
    for key in ("xirr", "xirr_note", "rate_implied_by_maturity", "valued_was"):
        assert plan.left_out.get(f"assets[].{key} (worked out by code, MA-217)", 0) == sum(
            1 for a in assets if key in a
        )
    growths = [cast("Json", a["growth"]) for a in assets if "growth" in a]
    assert plan.left_out["assets[].growth.rate (worked out by code, MA-217)"] == sum(1 for g in growths if "rate" in g)
    assert plan.left_out["assets[].growth.note (a note)"] == sum(1 for g in growths if "note" in g)
    # R1-f6: the window a return is worked out over is code's (MA-217); an XIRR record's `to` dates its figure instead
    dated_by_to = sum(
        1
        for a in assets
        if cast("Json", a.get("growth", {})).get("method") == "xirr"
        and cast("Json", a["growth"]).get("to") is not None
        and "valued" not in a
        and not a.get("stale")
    )
    assert dated_by_to == 1, "ppfas alone is dated by its growth.to"
    assert plan.left_out["assets[].growth.from (worked out by code, MA-217)"] == sum(1 for g in growths if "from" in g)
    assert plan.left_out["assets[].growth.to (worked out by code, MA-217)"] == (
        sum(1 for g in growths if "to" in g) - dated_by_to
    )
    debts = cast("list[Json]", figures["debts"])
    assert plan.left_out["debts[].pre_emi_schedule (MA-209)"] == sum(1 for d in debts if "pre_emi_schedule" in d)
    members = cast("list[Json]", figures["members"])
    assert plan.left_out["members[].salary_net_month_gbp (MA-96, MA-220)"] == sum(
        1 for m in members if "salary_net_month_gbp" in m
    )
    for top in (
        "about",
        "totals",
        "dependants",
        "payment_schedules",
        "income",
        "budget",
        "plans",
        "pot_projection",
    ):
        assert sum(n for k, n in plan.left_out.items() if k.startswith(f"{top} (")) == 1, top
    assert list(plan.left_out) == sorted(plan.left_out)
    assert all(n > 0 for n in plan.left_out.values())


# ---------- the flows a record carries (Arun's answer A1) ----------


def test_a_flow_is_a_list_or_an_object_and_its_sign_and_units_name_its_event() -> None:
    flows = [
        ["2024-01-01", 1000, 10],
        {"date": "2024-02-01", "amount": -500, "units": Decimal("2.5")},
        {"date": "2024-03-01", "amount": -200},
        ["2024-04-01", Decimal("300.50")],
    ]
    figures = changed("share_1")
    cast("Json", record(figures, "share_1")["growth"])["flows"] = flows
    made = planned(plan_of(figures), "share_1")
    assert made.draft.opening.value == Money(amount=Decimal(0), currency="GBP")
    assert made.draft.opening.effective_date == date(2024, 1, 1)

    def gbp(amount: str) -> Money:
        return Money(amount=Decimal(amount), currency="GBP")

    assert [(e.type, e.effective_date, e.payload) for e in made.events[:4]] == [
        (EventType.BUY, date(2024, 1, 1), {"amount": gbp("1000"), "units": Decimal(10)}),
        (EventType.SELL, date(2024, 2, 1), {"amount": gbp("500"), "units": Decimal("2.5")}),
        (EventType.WITHDRAWAL, date(2024, 3, 1), {"amount": gbp("200")}),
        (EventType.CONTRIBUTION, date(2024, 4, 1), {"amount": gbp("300.50")}),
    ]
    assert made.events[-1].type is EventType.VALUATION


def test_a_dated_figure_on_the_day_of_a_flow_comes_first() -> None:
    figures = changed("home")
    cast("Json", record(figures, "home")["growth"])["flows"] = [["2021-06-18", 1000], ["2021-06-17", 50]]
    made = planned(plan_of(figures), "home")
    assert made.draft.opening.effective_date == date(2021, 6, 17)
    assert made.draft.opening.value == Money(amount=Decimal(0), currency="GBP")
    assert [(e.type, e.effective_date) for e in made.events[:3]] == [
        (EventType.CONTRIBUTION, date(2021, 6, 17)),
        (EventType.VALUATION, date(2021, 6, 18)),
        (EventType.CONTRIBUTION, date(2021, 6, 18)),
    ]


# ---------- refusals, each planted ----------


type Plant = Callable[[Json], None]


@dataclass(frozen=True)
class Case:
    name: str
    plant: Plant
    fault: str  # the start of the fault it must give: where, then what
    value: str | None = None  # the planted value, which no fault may hold


def on(record_id: str, **changes: object) -> Plant:
    def plant(figures: Json) -> None:
        item = record(figures, record_id)
        for key, value in changes.items():
            if value is Ellipsis:
                item.pop(key, None)
            else:
                item[key] = value

    return plant


def growth_on(record_id: str, **changes: object) -> Plant:
    def plant(figures: Json) -> None:
        cast("Json", record(figures, record_id)["growth"]).update(changes)

    return plant


def top(**changes: object) -> Plant:
    def plant(figures: Json) -> None:
        for key, value in changes.items():
            if value is Ellipsis:
                figures.pop(key, None)
            else:
                figures[key] = value

    return plant


def under(path: str, **changes: object) -> Plant:
    def plant(figures: Json) -> None:
        cast("Json", figures[path]).update(changes)

    return plant


def member(index: int, **changes: object) -> Plant:
    def plant(figures: Json) -> None:
        item = cast("list[Json]", figures["members"])[index]
        for key, value in changes.items():
            if value is Ellipsis:
                item.pop(key, None)
            else:
                item[key] = value

    return plant


def both(*plants: Plant) -> Plant:
    def plant(figures: Json) -> None:
        for each in plants:
            each(figures)

    return plant


def classes(change: Callable[[dict[str, list[object]]], None]) -> Plant:
    def plant(figures: Json) -> None:
        change(cast("dict[str, list[object]]", cast("Json", figures["growth_policy"])["classes"]))

    return plant


def asset_index(record_id: str) -> int:
    return [a["id"] for a in cast("list[Json]", v5()["assets"])].index(record_id)


CASH_AT = asset_index("cash_1")

CASES = [
    # the top of the file, its clock and its settings
    Case(
        "a top key the seed does not read",
        top(weather="sunny-41"),
        "$.weather: a key the seed does not read",
        "sunny-41",
    ),
    Case("a top key missing", top(members=...), "$.members: missing"),
    Case("a clock that is not an object", top(clock="2026-12-02"), "$.clock: not an object"),
    Case(
        "a clock key the seed does not read",
        under("clock", tz="Asia/Kolkata"),
        "$.clock.tz: a key the seed does not read",
    ),
    Case(
        "a clock today that is not a day", under("clock", today="2 Dec 2026"), "$.clock.today: not a day", "2 Dec 2026"
    ),
    Case("a policy that is not an object", top(growth_policy=[]), "$.growth_policy: not an object"),
    Case(
        "a policy key the seed does not read",
        under("growth_policy", inflation=0.031),
        "$.growth_policy.inflation: a key",
    ),
    Case(
        "a policy with no classes object",
        under("growth_policy", classes="all"),
        "$.growth_policy.classes: not an object",
    ),
    Case(
        "a growth class that is no method",
        classes(lambda c: c.update(magic=["cash"])),
        "$.growth_policy.classes.magic: not a growth method",
    ),
    Case(
        "a growth class naming a record, not a kind",
        classes(lambda c: c["none"].append("cash_1")),
        "$.growth_policy.classes.none: names something that is not a kind",
    ),
    Case(
        "growth_policy disagreeing with the catalogue",
        classes(
            lambda c: c.update(
                none=[k for k in c["none"] if k != "cash"], xirr_or_default=[*c["xirr_or_default"], "cash"]
            )
        ),
        "$.growth_policy.classes.xirr_or_default: cash grows by none in the catalogue",
    ),
    Case(
        "a default rate that is no number",
        under("growth_policy", default_rate="six"),
        "$.growth_policy.default_rate: not a rate",
    ),
    Case(
        "a property rate over 100%",
        under("growth_policy", property_cagr=Decimal("1.5")),
        "$.growth_policy.property_cagr: a rate is from 0 to 1",
        "1.5",
    ),
    # the members
    Case("members that are not a list", top(members={}), "$.members: not a list"),
    Case(
        "a member that is not an object",
        lambda f: cast("list[object]", f["members"]).append("zed"),
        "$.members[3]: not an object",
    ),
    Case("a member id that is not an id", member(2, id="has space"), "$.members[2].id: an id of 1 to 96"),
    Case("a member id named as the system", member(2, id="system:x"), "system:x.member_id"),
    Case(
        "a member key the seed does not read", member(1, pin="4321"), "mashu.pin: a key the seed does not read", "4321"
    ),
    Case("a member role that is none", member(1, role="boss"), "mashu.role: owner, member or viewer", "boss"),
    Case("an admin flag that is no bool", member(1, admin="yes"), "mashu.admin: true or false"),
    Case("an access that is neither", member(1, access="root"), "mashu.access: admin or standard", "root"),
    Case(
        "an owner who is not an admin",
        member(0, admin=False, access=...),
        "akash.admin: the household's owner is an admin",
    ),
    Case(
        "a viewer who is an admin", member(2, role="viewer", access="admin"), "mani.admin: a viewer is never an admin"
    ),
    Case("a member with no name", member(1, name=7), "mashu.name: not text"),
    Case("a member whose name is too long", member(1, name="n" * 101), "mashu.display_name"),
    Case("a member id twice", member(2, id="mashu"), "mashu: a member id is used twice"),
    Case("two owners", member(1, role="owner", admin=True), "$.members: a household has exactly one owner"),
    # a record's head
    Case("assets that are not a list", top(assets={}), "$.assets: not a list"),
    Case(
        "a record that is not an object",
        lambda f: cast("list[object]", f["debts"]).append(3),
        "$.debts[10]: not an object",
    ),
    Case("an id over 96 characters", on("cash_1", id="c" * 97), f"$.assets[{CASH_AT}].id: an id of 1 to 96", "c" * 97),
    Case("a record id twice", on("cash_1", id="cash_2"), "cash_2: a record id is used twice"),
    Case(
        "a kind outside the catalogue",
        on("cash_1", kind="crypto_wallet"),
        "cash_1.kind: not a kind of assets",
        "crypto_wallet",
    ),
    Case(
        "a debt's kind on an asset",
        on("cash_1", kind="mortgage"),
        "cash_1.kind: not a kind of assets the catalogue holds",
    ),
    Case("a currency the household does not hold", on("cash_1", ccy="XYZ"), "cash_1.ccy: not a currency", "XYZ"),
    Case("an unknown key", on("cash_1", colour="teal-77"), "cash_1.colour: a key the seed does not read", "teal-77"),
    Case("a country neither UK nor IN", on("cash_1", country="FR"), "cash_1.country: UK or IN", "FR"),
    Case("a sipp outside the UK", on("sipp_asha", country="IN"), "sipp_asha.country: every sipp is in GB"),
    Case("a liquidity that is no text", on("cash_1", liquidity=5), "cash_1.liquidity: not text"),
    # owners
    Case("no owners", on("cash_1", owners=[]), "cash_1.owners: a list of [member, share] pairs"),
    Case(
        "an owner who is not a member",
        on("cash_1", owners=[["ghost-q", 100]]),
        "cash_1.owners[0]: an owner is a member",
        "ghost-q",
    ),
    Case("a share that is no number", on("cash_1", owners=[["mashu", "all"]]), "cash_1.owners[0]: a share is a number"),
    Case(
        "a share over 100",
        on("cash_1", owners=[["mashu", 150]]),
        "cash_1.owners[0]: a share is more than 0 and at most 100",
        "150",
    ),
    Case(
        "shares that do not sum to 100",
        on("cash_1", owners=[["mashu", 60], ["mani", 30]]),
        "cash_1.record: Value error, the owners' shares add up to 100",
    ),
    # attributes and values
    Case(
        "money with 3 decimal places",
        on("cash_1", value=Decimal("3612.125")),
        "cash_1.value: money has at most two decimal places",
        "3612.125",
    ),
    Case("money that is a bool", on("cash_1", value=True), "cash_1.value: not an amount of money"),
    Case("money that is no number", on("cash_1", value="lots"), "cash_1.value: not an amount of money", "lots"),
    Case(
        "money with more digits than a figure holds",
        on("cash_1", value=Decimal("1E+30")),
        "cash_1.value: more digits than a figure holds",
    ),
    Case("a field its kind does not have", on("cash_1", principal=100), "cash_1.principal: not a field of cash"),
    Case(
        "a key left for code, refused where its kind lacks it",
        on("cash_1", nav=Decimal("12.5")),
        "cash_1.nav: not a field of cash",
    ),
    Case("a rate that is no number", on("mortgage", rate="low"), "mortgage.rate: not a rate", "low"),
    Case("a rate over 100%", on("mortgage", rate=Decimal("1.2")), "mortgage.rate: a rate is from 0 to 1", "1.2"),
    Case("a rate past the table's range", on("mortgage", rate=Decimal("1E+300")), "mortgage.rate: not a rate"),
    Case("a rate of 5,000 digits", on("mortgage", rate=10**4999), "mortgage.rate: not a rate"),
    Case(
        "a default rate past the table's range",
        under("growth_policy", default_rate=Decimal("1E+300")),
        "$.growth_policy.default_rate: not a rate",
    ),
    Case("a decimal that is no number", on("ppfas", nav="high"), "ppfas.nav: not a number the table stores", "high"),
    Case(
        "an int that is not whole",
        on("mortgage", term_months=Decimal("300.5")),
        "mortgage.term_months: not a whole number",
        "300.5",
    ),
    Case(
        "a date that is not a day",
        on("fixed_deposit_2", opened="25/05/2022"),
        "fixed_deposit_2.opened: not a day",
        "25/05/2022",
    ),
    Case("a month that is not a month", on("bnpl_1", ends="2027-5"), "bnpl_1.ends: not a month, YYYY-MM", "2027-5"),
    Case("text that is empty", on("cash_1", account="  "), "cash_1.account: not text of 1 to 500"),
    Case("a bool that is not one", on("mortgage", autopay="yes"), "mortgage.autopay: not true or false", "yes"),
    Case("a kind's required field missing", on("cash_1", name=...), "cash_1: cash needs name"),
    Case("a nested key that is no object", on("card", statement="paid"), "card.statement: not an object", "paid"),
    Case(
        "a nested key the seed does not read",
        lambda f: cast("Json", record(f, "card")["statement"]).update(pin="9911"),
        "card.statement.pin: a key the seed does not read",
        "9911",
    ),
    Case("a pair that is not a pair", on("home", bought=["2021-06-18"]), "home.bought: a pair"),
    Case(
        "a joint holder who is an owner",
        on("savings_account_3", joint_holders=["mani"]),
        "savings_account_3.joint_holders: an owner is not also a joint holder",
    ),
    Case(
        "a joint holder who is not a member",
        on("savings_account_3", joint_holders=["zed-ghost"]),
        "savings_account_3.joint_holders: a list of the household's members",
        "zed-ghost",
    ),
    Case(
        "a linked id that is no record",
        on("hdfc", linked="pune, nowhere-9"),
        "hdfc.linked: names a record the file does not hold",
        "nowhere-9",
    ),
    Case(
        "a payer who is not a member",
        on("home_loan_1", paid_from="ghost-p"),
        "home_loan_1.paid_from: not a member",
        "ghost-p",
    ),
    # dates and history
    Case(
        "earlier values that are not a list",
        on("workplace_pension_1", earlier_values="some"),
        "workplace_pension_1.earlier_values: not a list",
    ),
    Case(
        "an earlier value of another shape",
        on("workplace_pension_1", earlier_values=[{"value": 1}]),
        "workplace_pension_1.earlier_values[0]: not {value, as_of, what}",
    ),
    Case(
        "an earlier value whose day is not a day",
        on("workplace_pension_1", earlier_values=[{"value": 100, "as_of": "Jan 2025"}]),
        "workplace_pension_1.earlier_values[0].as_of: not a day",
        "Jan 2025",
    ),
    Case(
        "a second undated value on a valuation record (MA-217)",
        on(
            "workplace_pension_1",
            earlier_values=[{"value": 1, "as_of": None, "what": "one"}, {"value": 2, "as_of": None, "what": "two"}],
        ),
        "workplace_pension_1.earlier_values[1]: a second undated value: a workplace_pension keeps one (undated_value)",
    ),
    Case(
        "an earlier value's words that are empty (MA-217)",
        on("workplace_pension_1", earlier_values=[{"value": 1, "as_of": "2025-01-06", "what": " "}]),
        "workplace_pension_1.earlier_values[0].what: not text of 1 to 500 characters",
    ),
    Case(
        "an earlier value's words past 500 characters (MA-217)",
        on("share_1", earlier_values=[{"value": 1, "as_of": None, "what": "w" * 501}]),
        "share_1.earlier_values[0].what: not text of 1 to 500 characters",
        "w" * 501,
    ),
    Case(
        "an earlier value's words that are not text (MA-217)",
        on("workplace_pension_1", earlier_values=[{"value": 1, "as_of": None, "what": 7}]),
        "workplace_pension_1.earlier_values[0].what: not text of 1 to 500 characters",
    ),
    Case(
        "a dated figure after the record's figure",
        on("workplace_pension_1", earlier_values=[{"value": 100, "as_of": "2026-10-01"}]),
        "workplace_pension_1.earlier_values[0]: dated after the record's figure (valued)",
        "2026-10-01",
    ),
    Case("flows that are not a list", growth_on("ppfas", flows="monthly"), "ppfas.growth.flows: not a list", "monthly"),
    Case(
        "a flow of no known shape",
        growth_on("ppfas", flows=[["2023-01-10"]]),
        "ppfas.growth.flows[0]: not [date, amount]",
    ),
    Case(
        "a flow object with a stray key",
        growth_on("ppfas", flows=[{"date": "2023-01-10", "amount": 5, "fee": 1}]),
        "ppfas.growth.flows[0]: not [date, amount]",
    ),
    Case(
        "a flow of zero",
        growth_on("ppfas", flows=[["2023-01-10", 0]]),
        "ppfas.growth.flows[0]: its amount is a number other than zero",
    ),
    Case(
        "a flow with no amount",
        growth_on("ppfas", flows=[{"date": "2023-01-10", "amount": None}]),
        "ppfas.growth.flows[0]: its amount",
    ),
    Case(
        "a flow whose date is no day",
        growth_on("ppfas", flows=[["2023-13-10", 10000]]),
        "ppfas.growth.flows[0]: its date is not a day",
        "2023-13-10",
    ),
    Case(
        "a flow with units below zero",
        growth_on("ppfas", flows=[["2023-01-10", 10000, -5]]),
        "ppfas.growth.flows[0]: its units are a number more than zero",
    ),
    Case(
        "a flow with 3 decimal places",
        growth_on("ppfas", flows=[["2023-01-10", Decimal("10000.125")]]),
        "ppfas.growth.flows[0].amount: money has at most two decimal places",
        "10000.125",
    ),
    Case(
        "a flow after the record's figure",
        growth_on("ppfas", flows=[["2026-11-10", 10000]]),
        "ppfas.growth.flows[0]: dated after the record's figure (growth.to)",
        "2026-11-10",
    ),
    Case(
        "a flow its kind does not take",
        both(on("cash_1", growth={"method": "none"}), growth_on("cash_1", flows=[["2025-01-01", 100, 1]])),
        "cash_1.growth.flows[0]: a cash takes no buy",
    ),
    Case("overpayments that are not a list", on("mortgage", overpaid="once"), "mortgage.overpaid: not a list"),
    Case(
        "overpayments with no first payment",
        on("mortgage", first_payment=...),
        "mortgage.overpaid: a loan with overpayments needs its first_payment and principal",
    ),
    Case(
        "an overpayment of another shape",
        on("mortgage", overpaid=[["2024-03-01", 5000]]),
        "mortgage.overpaid[0]: not [date, amount, note]",
    ),
    Case(
        "an overpayment whose day is no day",
        on("mortgage", overpaid=[["March 2024", 5000, "x"]]),
        "mortgage.overpaid[0][0]: not a day",
        "March 2024",
    ),
    Case(
        "an overpayment of nothing",
        on("mortgage", overpaid=[["2024-03-01", -5, "x"]]),
        "mortgage.overpaid[0][1]: an overpayment is more than zero",
    ),
    Case(
        "an overpayment with no note",
        on("mortgage", overpaid=[["2024-03-01", 5000, ""]]),
        "mortgage.overpaid[0][2]: not text of 1 to 500",
    ),
    Case("a stale flag that is no bool", on("fixed_deposit_1", stale="yes"), "fixed_deposit_1.stale: true or false"),
    Case(
        "a stale flag on a record not matured",
        on("cash_1", stale=True),
        "cash_1.stale: only a deposit or policy past its maturity date",
    ),
    Case(
        "a matured deposit not marked stale",
        on("fixed_deposit_1", stale=...),
        "fixed_deposit_1.matures: past, so the record is matured",
    ),
    Case(
        "a matured deposit valued on another day than its maturity",
        on("fixed_deposit_1", valued="2025-06-01"),
        "fixed_deposit_1.valued: a matured record is valued on its maturity date",
        "2025-06-01",
    ),
    Case(
        "a matured deposit valued before its maturity",
        on("fixed_deposit_1", valued="2025-03-29"),
        "fixed_deposit_1.valued: a matured record is valued on its maturity date",
        "2025-03-29",
    ),
    Case("a growth that is no object", on("ppfas", growth="fast"), "ppfas.growth: not an object", "fast"),
    Case(
        "a growth key the seed does not read",
        growth_on("ppfas", speed=3),
        "ppfas.growth.speed: a key the seed does not read",
    ),
    Case(
        "a growth method that is none",
        growth_on("ppfas", method="magic"),
        "ppfas.growth.method: not a growth method",
        "magic",
    ),
    Case(
        "a growth method not its kind's",
        growth_on("ppfas", method="none"),
        "ppfas.growth.method: a mutual_fund grows by xirr_or_default",
    ),
    Case("a figure day that is no day", on("sipp_asha", valued="soon"), "sipp_asha.valued: not a day", "soon"),
    Case("an xirr end that is no day", growth_on("ppfas", to="later"), "ppfas.growth.to: not a day", "later"),
    Case(
        "a growth start that is no day", growth_on("ppfas", **{"from": "soon"}), "ppfas.growth.from: not a day", "soon"
    ),
    Case(
        "a growth end that is no day on a record it does not date",
        growth_on("fixed_deposit_2", to="2027/05/25"),
        "fixed_deposit_2.growth.to: not a day",
        "2027/05/25",
    ),
    Case(
        "a growth start that is no day on a record of no growth",
        growth_on("savings_account_1", **{"from": 2026}),
        "savings_account_1.growth.from: not a day",
    ),
    Case(
        "a figure dated after the clock's today",
        on("sipp_asha", valued="2026-12-03"),
        "sipp_asha.valued: after the clock's today",
        "2026-12-03",
    ),
]


def faults_of(figures: Json, real_today: date | None = None) -> SeedFileError:
    with pytest.raises(SeedFileError) as refused:
        plan_of(figures, real_today=real_today)
    return refused.value


@pytest.mark.parametrize("case", CASES, ids=[c.name for c in CASES])
def test_a_planted_fault_is_refused_by_id_and_key_never_by_value(case: Case) -> None:
    figures = copy.deepcopy(v5())
    case.plant(figures)
    error = faults_of(figures)
    assert any(f.startswith(case.fault) for f in error.faults), error.faults
    if case.value is not None:
        assert case.value not in str(error)
        assert not [f for f in error.faults if case.value in f], error.faults
    names = [cast("str", m["name"]) for m in cast("list[Json]", v5()["members"])]
    assert not [f for f in error.faults for n in names if n in f], "no fault names a person"


def test_every_fault_is_collected_not_only_the_first() -> None:
    figures = copy.deepcopy(v5())
    on("cash_1", colour="x")(figures)
    on("mortgage", rate="low")(figures)
    on("hdfc", linked="nowhere")(figures)
    error = faults_of(figures)
    assert [f.split(":")[0] for f in error.faults] == ["cash_1.colour", "mortgage.rate", "hdfc.linked"]
    assert str(error) == "the figure file is refused: 3 fault(s)"


def test_a_clock_after_londons_today_is_refused_before_anything_else() -> None:
    error = faults_of(v5(), real_today=v5_today().replace(day=v5_today().day - 1))
    assert error.faults == ("$.clock.today: after today in London: the seed writes nothing dated in the future",)


def test_the_file_is_planned_on_a_later_today_as_it_is() -> None:
    assert plan_of(real_today=date(2027, 1, 1)).counts()["records"] == 103


# ---------- reading the file ----------


@pytest.mark.parametrize(
    ("text", "says"),
    [
        ("{", "$: not JSON (line 1, column 2)"),
        ("[]", "$: not an object"),
        ('{"schema": "household-v4"}', "$.schema: not household-v5"),
        ('{"schema": "household-v5", "x": NaN}', "$: NaN is not a number the seed reads"),
        ('{"schema": "household-v5", "x": -Infinity}', "$: -Infinity is not a number the seed reads"),
        ('{"schema": "household-v5", "schema": "household-v5"}', "$: a key is named twice in one object: schema"),
    ],
)
def test_a_file_that_is_not_a_household_v5_set_is_refused(text: str, says: str) -> None:
    with pytest.raises(SeedFileError) as refused:
        parse_figures(text)
    assert refused.value.faults == (says,)


def test_no_float_ever_exists_in_what_is_read() -> None:
    figures = parse_figures('{"schema": "household-v5", "a": 0.1, "b": 3, "c": 1e2}')
    assert figures["a"] == Decimal("0.1")
    assert isinstance(figures["b"], int)
    assert figures["c"] == Decimal("1E+2")


def test_an_integer_past_pythons_limit_is_read_exactly_and_named_by_its_key_never_a_crash() -> None:
    """R1-f5: a whole number longer than Python turns into an int (4,300 digits) is read as a Decimal exactly as
    written, so the plan names it where it is, as a number the table cannot store."""
    figures = cast("Json", json.loads(V5.read_text(encoding="utf-8")))
    record(figures, "cash_1")["value"] = "BIG-VALUE"
    record(figures, "mortgage")["rate"] = "BIG-RATE"
    text = json.dumps(figures).replace('"BIG-VALUE"', "7" * 5000).replace('"BIG-RATE"', "-" + "3" * 4400)
    read = parse_figures(text)
    assert record(read, "cash_1")["value"] == Decimal("7" * 5000)
    assert record(read, "mortgage")["rate"] == Decimal("-" + "3" * 4400)
    faults = faults_of(read).faults
    assert "cash_1.value: not an amount of money" in faults
    assert "mortgage.rate: not a rate" in faults
    assert not [f for f in faults if "777" in f or "333" in f]


def test_a_file_that_cannot_be_read_is_refused(tmp_path: Path) -> None:
    for path, says in (
        (tmp_path / "missing.json", "FileNotFoundError"),
        (tmp_path, "IsADirectoryError"),
    ):
        with pytest.raises(SeedFileError) as refused:
            read_figures(path)
        assert refused.value.faults == (f"$: the file cannot be read ({says})",)
    latin = tmp_path / "latin.json"
    latin.write_bytes(b'{"schema": "household-v5", "n": "\xe9"}')
    with pytest.raises(SeedFileError, match="1 fault"):
        read_figures(latin)
    assert read_figures(V5) == v5()


def test_household_v5_is_valid_json_with_no_number_lost() -> None:
    """The file the seed reads is the generator's: read with the standard reader, it has the same keys."""
    assert set(json.loads(V5.read_text(encoding="utf-8"))) == set(v5())


def test_a_viewer_and_an_admin_by_access_take_their_roles() -> None:
    figures = copy.deepcopy(v5())
    member(2, role="viewer", access="standard")(figures)
    member(1, admin=False, access="admin")(figures)
    roles = {m.member_id: m.role for m in plan_of(figures).members}
    assert (roles["mani"], roles["mashu"], roles["akash"]) == (Role.VIEWER, Role.ADMIN, Role.OWNER)


@pytest.mark.parametrize(
    ("plant", "fault"),
    [
        (growth_on("ppfas", flows=[["2023-02-30", 10000]]), "ppfas.growth.flows[0]: its date is not a day"),
        (
            on("workplace_pension_1", earlier_values=[{"value": "lots", "as_of": "2025-01-06"}]),
            "workplace_pension_1.earlier_values[0].value: not an amount of money",
        ),
    ],
)
def test_a_day_the_calendar_lacks_or_an_earlier_value_that_is_no_money_is_refused(plant: Plant, fault: str) -> None:
    figures = copy.deepcopy(v5())
    plant(figures)
    faults = faults_of(figures).faults
    assert any(f.startswith(fault) for f in faults), faults
