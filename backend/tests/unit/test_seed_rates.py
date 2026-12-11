"""MA-388: what the seed adds for Home, on the in-memory fakes. The day's rates come from the file's `fx` (Arun's answer
D1: the pound's rates to the rupee, the dollar and the euro, each required), are written once through the write
service's `set_rates` with their audit row, and a stored day that differs is refused, never rewritten. Each asset
keeps its `valued` day as the field kinds version 2 adds (S4). Members are stamped with when they joined, in the file's
order, and a re-run compares them without that stamp (S3). Every refusal is planted in a copy of household-v5 and must
name its key, never the planted value."""

import copy
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, timedelta
from decimal import Decimal
from typing import cast

import pytest

from mypaisa_agent.domain.rates import DayRates
from mypaisa_agent.domain.records import RecordStatus
from mypaisa_agent.seed.errors import SeedConflictError, SeedFileError
from mypaisa_agent.seed.plan import SeedPlan
from mypaisa_agent.seed.run import seed
from tests.household import T0
from tests.seed_fakes import World
from tests.seedkit import Json, changed, plan_of, records, v5

pytestmark = pytest.mark.anyio

type Plant = Callable[[Json], None]


@pytest.fixture(scope="module")
def plan() -> SeedPlan:
    return plan_of()


@pytest.fixture
def world() -> World:
    return World.empty()


def fx_of(figures: Json) -> Json:
    return cast("Json", figures["fx"])


def rates_of(figures: Json) -> Json:
    return cast("Json", fx_of(figures)["rates"])


# ---------- the plan's rates ----------


def test_ma388_the_plan_holds_household_v5s_pound_rates_on_its_day(plan: SeedPlan) -> None:
    """The rates are the file's, exactly, with the pound at 1, the close the figures are at, and the source."""
    figures = v5()
    fx, rates = fx_of(figures), rates_of(figures)
    clock = cast("Json", figures["clock"])
    assert plan.rates == DayRates(
        day=date.fromisoformat(cast("str", fx["as_of"])),
        per_pound={
            "GBP": Decimal(1),
            "INR": cast("Decimal", rates["GBPINR"]),
            "USD": cast("Decimal", rates["GBPUSD"]),
            "EUR": cast("Decimal", rates["GBPEUR"]),
        },
        source=cast("str", fx["source"]),
        prices_close=date.fromisoformat(cast("str", clock["prices_as_of"])),
    )
    assert plan.rates.per_pound["EUR"] == Decimal("1.17")  # Arun's answer D1


def test_ma388_the_cross_rates_are_left_out_and_counted(plan: SeedPlan) -> None:
    reason = "a cross rate: the household's rates are to the pound"
    assert plan.left_out[f"fx.rates.USDINR ({reason})"] == 1
    assert plan.left_out[f"fx.rates.USDPLN ({reason})"] == 1
    assert not [k for k in plan.left_out if k.startswith(("fx (", "clock.prices_as_of"))]


def test_ma388_a_file_with_no_close_plans_its_rates_without_one() -> None:
    figures = copy.deepcopy(v5())
    cast("Json", figures["clock"]).pop("prices_as_of")
    assert plan_of(figures).rates.prices_close is None


def test_ma388_a_rate_written_with_trailing_zeros_is_planned_as_its_value() -> None:
    figures = copy.deepcopy(v5())
    rates_of(figures)["GBPEUR"] = Decimal("1.1700")
    assert str(plan_of(figures).rates.per_pound["EUR"]) == "1.17"


# ---------- refusals, each planted ----------


@dataclass(frozen=True)
class Case:
    name: str
    plant: Plant
    fault: str  # the start of the fault it must give: where, then what
    value: str | None = None  # the planted value, which no fault may hold


def fx_with(**changes: object) -> Plant:
    def plant(figures: Json) -> None:
        fx = fx_of(figures)
        for key, value in changes.items():
            if value is Ellipsis:
                fx.pop(key, None)
            else:
                fx[key] = value

    return plant


def rate(pair: str, value: object) -> Plant:
    def plant(figures: Json) -> None:
        rates = rates_of(figures)
        if value is Ellipsis:
            rates.pop(pair, None)
        else:
            rates[pair] = value

    return plant


def top(**changes: object) -> Plant:
    def plant(figures: Json) -> None:
        for key, value in changes.items():
            if value is Ellipsis:
                figures.pop(key, None)
            else:
                figures[key] = value

    return plant


def clock(**changes: object) -> Plant:
    def plant(figures: Json) -> None:
        cast("Json", figures["clock"]).update(changes)

    return plant


CASES = [
    Case("no fx at all", top(fx=...), "$.fx: missing"),
    Case("an fx that is not an object", top(fx=["110.18"]), "$.fx: not an object"),
    Case(
        "an fx key the seed does not read",
        fx_with(note="ecb-917"),
        "$.fx.note: a key the seed does not read",
        "ecb-917",
    ),
    Case("no day for the rates", fx_with(as_of=...), "$.fx.as_of: missing"),
    Case("a day that is not a day", fx_with(as_of="1 Dec 2026"), "$.fx.as_of: not a day", "1 Dec 2026"),
    Case("rates dated after the clock's today", fx_with(as_of="2026-12-03"), "$.fx.as_of: after the clock's today"),
    Case("no source", fx_with(source=...), "$.fx.source: missing"),
    Case("a source that is not text", fx_with(source=7123), "$.fx.source: not text", "7123"),
    Case("a blank source", fx_with(source="   "), "$.fx.source: not text"),
    Case("a source too long", fx_with(source="x" * 501), "$.fx.source: not text"),
    Case("no rates", fx_with(rates=...), "$.fx.rates: missing"),
    Case("rates that are not an object", fx_with(rates=[110.18]), "$.fx.rates: not an object"),
    Case("no euro", rate("GBPEUR", ...), "$.fx.rates.GBPEUR: missing: the seed needs the pound's rate"),
    Case("no dollar", rate("GBPUSD", ...), "$.fx.rates.GBPUSD: missing"),
    Case("no rupee", rate("GBPINR", ...), "$.fx.rates.GBPINR: missing"),
    Case("a rate of nought", rate("GBPUSD", 0), "$.fx.rates.GBPUSD: a number above 0 the table stores"),
    Case("a rate below nought", rate("GBPINR", Decimal("-110.18")), "$.fx.rates.GBPINR: a number above 0", "-110.18"),
    Case("a rate in words", rate("GBPEUR", "one point one seven"), "$.fx.rates.GBPEUR: a number above 0", "one point"),
    Case("a rate that is true", rate("GBPEUR", True), "$.fx.rates.GBPEUR: a number above 0"),  # noqa: FBT003 - planted
    Case("a rate the table cannot store", rate("GBPEUR", Decimal("1E+200")), "$.fx.rates.GBPEUR: a number above 0"),
    Case("a rate the seed does not read", rate("GBPCHF", Decimal("1.13")), "$.fx.rates.GBPCHF: a rate the seed does"),
    Case("a pound rate to the pound", rate("GBPGBP", 1), "$.fx.rates.GBPGBP: a rate the seed does not read"),
    Case("a close that is not a day", clock(prices_as_of="Tue 1 Dec"), "$.clock.prices_as_of: not a day", "Tue 1 Dec"),
    Case("a close after today", clock(prices_as_of="2026-12-03"), "$.clock.prices_as_of: after the clock's today"),
]


def faults_of(figures: Json) -> SeedFileError:
    with pytest.raises(SeedFileError) as refused:
        plan_of(figures)
    return refused.value


def test_ma388_household_v5_itself_plans_with_no_fault() -> None:
    assert plan_of(copy.deepcopy(v5())).rates.day == date(2026, 12, 1)


@pytest.mark.parametrize("case", CASES, ids=[c.name for c in CASES])
def test_ma388_a_planted_fault_in_the_rates_is_refused_by_key_never_by_value(case: Case) -> None:
    figures = copy.deepcopy(v5())
    case.plant(figures)
    error = faults_of(figures)
    assert any(f.startswith(case.fault) for f in error.faults), error.faults
    if case.value is not None:
        assert case.value not in str(error)
        assert not [f for f in error.faults if case.value in f], error.faults


def test_ma388_a_fault_in_the_rates_names_every_rate_at_fault_and_stops_before_the_records() -> None:
    figures = copy.deepcopy(v5())
    rate("GBPEUR", ...)(figures)
    rate("GBPUSD", 0)(figures)
    records(figures)[0]["colour"] = "x"
    error = faults_of(figures)
    assert [f.split(":")[0] for f in error.faults] == ["$.fx.rates.GBPUSD", "$.fx.rates.GBPEUR"]


def test_ma388_a_fault_in_the_clock_is_not_taken_for_one_in_the_rates() -> None:
    """A clock key the seed does not read is the clock's fault alone: the rates, read after it, add none of their own
    (the members stop the file there, as MA-110 left it)."""
    figures = copy.deepcopy(v5())
    clock(tz="Asia/Kolkata")(figures)
    error = faults_of(figures)
    assert [f.split(":")[0] for f in error.faults] == ["$.clock.tz"]


# ---------- valued: kept as the kinds version 2 field (S4) ----------


def test_ma388_every_valued_asset_keeps_its_day_as_its_valued_field(plan: SeedPlan) -> None:
    figures = v5()
    by_id = {r.record_id: r for r in plan.records}
    valued = [a for a in cast("list[Json]", figures["assets"]) if "valued" in a]
    assert valued, "household-v5 dates some figures by `valued`"
    for item in valued:
        made = by_id[cast("str", item["id"])]
        assert made.draft.attrs["valued"] == item["valued"], item["id"]
        assert made.figure_on == date.fromisoformat(cast("str", item["valued"]))
    unvalued = {cast("str", a["id"]) for a in cast("list[Json]", figures["assets"]) if "valued" not in a}
    assert all("valued" not in by_id[rid].draft.attrs for rid in unvalued)


def test_ma388_a_valued_that_is_no_day_is_refused_once_and_never_stored() -> None:
    error = faults_of(changed("sipp_asha", valued="30 April"))
    assert [f for f in error.faults if f.startswith("sipp_asha.valued")] == ["sipp_asha.valued: not a day, YYYY-MM-DD"]


# ---------- the seed writes the rates ----------


async def test_ma388_the_seed_writes_the_rates_once_with_their_audit_row(world: World, plan: SeedPlan) -> None:
    report = await seed(plan, world.ports())
    assert (report.written["rates"], report.found["rates"]) == (1, 0)
    assert world.household.rates == {plan.rates.day: plan.rates}
    (row,) = [a for a in world.household.audit if a.entity.value == "rates"]
    assert (row.actor, row.entity_id) == ("system:migration", "2026-12-01")
    assert row.after is not None
    assert (row.after["INR"], row.after["USD"], row.after["EUR"]) == ("110.18", "1.2485", "1.17")
    assert "seed:rates:2026-12-01" in world.household.requests
    again = await seed(plan, world.ports())
    assert (again.written["rates"], again.found["rates"]) == (0, 1)


async def test_ma388_rates_stored_differently_are_refused_never_rewritten(world: World, plan: SeedPlan) -> None:
    await seed(plan, world.ports())
    stored = world.household.rates[plan.rates.day]
    euro = {**stored.per_pound, "EUR": Decimal("1.18")}
    world.household.rates[plan.rates.day] = stored.model_copy(update={"per_pound": euro})
    audit = len(world.household.audit)
    with pytest.raises(SeedConflictError, match="the household's rates differ from the file's fx"):
        await seed(plan, world.ports())
    assert world.household.rates[plan.rates.day].per_pound["EUR"] == Decimal("1.18")
    assert len(world.household.audit) == audit


async def test_ma388_a_newer_day_stored_than_the_files_is_refused(world: World, plan: SeedPlan) -> None:
    await seed(plan, world.ports())
    later = plan.rates.model_copy(update={"day": plan.rates.day + timedelta(days=1)})
    world.household.rates[later.day] = later
    with pytest.raises(SeedConflictError, match="rates differ"):
        await seed(plan, world.ports())


# ---------- members: in the file's order, stamped apart (S3) ----------


async def test_ma388_members_are_stamped_in_the_files_order_and_a_rerun_ignores_the_stamp(
    world: World, plan: SeedPlan
) -> None:
    await seed(plan, world.ports())
    stored = world.household.members
    stamps = [stored[m.member_id].joined_at or T0 - timedelta(days=1) for m in plan.members]
    assert all(s >= T0 and s.tzinfo is not None for s in stamps), "every member stamped by the write service's clock"
    assert stamps == sorted(stamps), "stamped in the file's order"
    assert len(set(stamps)) == len(stamps), "no two members tie"
    in_order = sorted(stored.values(), key=lambda m: (m.joined_at or T0, m.member_id))
    assert [m.member_id for m in in_order] == [m.member_id for m in plan.members]
    again = await seed(plan, world.ports())
    assert (again.written["members"], again.found["members"]) == (0, len(plan.members))


async def test_ma388_a_member_written_before_joined_at_is_found_not_refused(world: World, plan: SeedPlan) -> None:
    """A member stored before MA-388 has no `joined_at`; the seed still finds it as the file's."""
    await seed(plan, world.ports())
    for member_id, member in list(world.household.members.items()):
        world.household.members[member_id] = member.model_copy(update={"joined_at": None})
    again = await seed(plan, world.ports())
    assert again.found["members"] == len(plan.members)


async def test_ma388_a_matured_record_still_keeps_its_valued_day_when_it_gives_one(world: World) -> None:
    figures = changed("fixed_deposit_1", valued=v5_matures("fixed_deposit_1"))
    plan = plan_of(figures)
    await seed(plan, world.ports())
    state = world.household.states["fixed_deposit_1"]
    assert state.status is RecordStatus.MATURED
    assert state.attrs["valued"] == v5_matures("fixed_deposit_1")


def v5_matures(record_id: str) -> str:
    (item,) = [r for r in records(v5()) if r["id"] == record_id]
    return cast("str", item["matures"])
