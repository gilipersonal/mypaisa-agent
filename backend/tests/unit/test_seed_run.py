"""MA-110: the seed writes household-v5 through the write service, on the in-memory fakes. A second run writes
nothing; a run stopped part way finishes on the next; anything stored that differs from the file is refused, never
rewritten; a racing seed's writes are read and counted as found; and the check after writing catches a record that
does not end at the file's figure."""

import dataclasses
from collections import Counter

import pytest

from mypaisa_agent.core.errors import UnavailableError
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.members import Member, MemberStatus, Role
from mypaisa_agent.domain.records import EventSource, Record
from mypaisa_agent.seed.errors import SeedConflictError, SeedVerifyError
from mypaisa_agent.seed.plan import SeedPlan
from mypaisa_agent.seed.run import PlannedIds, SeedReport, seed
from tests.household import T0
from tests.seed_fakes import World
from tests.seedkit import plan_of

pytestmark = pytest.mark.anyio

ITEMS = ("household", "rates", "kinds", "members", "records", "events")
WRITES = 1 + 1 + 80 + 3 + 180  # one audit row a write: settings, rates, kinds, members, and every event


@pytest.fixture(scope="module")
def plan() -> SeedPlan:
    return plan_of()


@pytest.fixture
def world() -> World:
    return World.empty()


def counted(report: SeedReport, which: str) -> dict[str, int]:
    tally = report.written if which == "written" else report.found
    return {item: tally[item] for item in ITEMS}


async def test_the_seed_writes_household_v5_as_the_system_with_an_audit_row_for_each_write(
    world: World, plan: SeedPlan
) -> None:
    """MA-110 AC5: the seed writes household-v5 through the write service, as the system, every write audited."""
    report = await seed(plan, world.ports())
    c = plan.counts()
    assert counted(report, "written") == {
        "household": 1,
        "rates": 1,
        "kinds": c["kinds"],
        "members": c["members"],
        "records": c["records"],
        "events": c["events"],
    }
    assert counted(report, "found") == dict.fromkeys(ITEMS, 0)
    assert report.verified == 103
    assert report.left_out == plan.left_out
    audit = world.household.audit
    assert len(audit) == WRITES
    assert Counter(a.entity.value for a in audit) == {
        "household": 1,
        "rates": 1,
        "kind": 80,
        "member": 3,
        "record": 180,
    }
    assert {(a.actor, a.via) for a in audit} == {("system:migration", EventSource.MIGRATION)}
    assert len(world.household.records) == 103
    assert sum(len(e) for e in world.household.events.values()) == 180
    assert world.household.settings == plan.household
    assert world.household.rates == {plan.rates.day: plan.rates}
    assert {r.created_by for r in world.household.records.values()} == {"system:migration"}


async def test_seeding_twice_writes_nothing_the_second_time(world: World, plan: SeedPlan) -> None:
    """MA-110 AC4: a second run writes nothing, and counts everything as found."""
    await seed(plan, world.ports())
    audit, requests = list(world.household.audit), dict(world.household.requests)
    again = await seed(plan, world.ports())
    assert counted(again, "written") == dict.fromkeys(ITEMS, 0)
    c = plan.counts()
    assert counted(again, "found") == {
        "household": 1,
        "rates": 1,
        "kinds": c["kinds"],
        "members": c["members"],
        "records": c["records"],
        "events": c["events"],
    }
    assert world.household.audit == audit
    assert world.household.requests == requests
    assert again.verified == 103


@pytest.mark.parametrize("allowed", [0, 1, 2, 20, 81, 84, 85, 86, 94, 175, 263])
async def test_a_seed_stopped_part_way_finishes_on_the_next_run(world: World, plan: SeedPlan, allowed: int) -> None:
    """MA-110 AC4: a stopped run finishes on the next. Stopped after `allowed` writes: in the settings, the rates
    (MA-388), the kinds, the members, a record's opening, or part way through a record's events (ppfas's 46 SIPs among
    them); the next run writes the rest and the check passes."""
    world.uow.allowed = allowed
    with pytest.raises(UnavailableError):
        await seed(plan, world.ports())
    assert len(world.household.audit) == allowed
    world.uow.allowed = None
    report = await seed(plan, world.ports())
    # one audit row a write: a record's registration is its opening event's row
    assert sum(report.written.values()) - report.written["records"] == WRITES - allowed
    assert sum(report.found.values()) - report.found["records"] == allowed
    assert report.verified == 103
    assert len(world.household.audit) == WRITES


async def test_a_racing_seeds_writes_are_read_and_counted_as_found(world: World, plan: SeedPlan) -> None:
    """A second seed racing this one: each of these writes is answered as already made, read again, checked and
    counted as found, never written twice."""
    world.uow.race = {
        "seed:household",
        "seed:rates:2026-12-01",
        "seed:kind:cash:1",
        "seed:member:mashu",
        "seed:record:ppfas",
        "seed:event:ppfas:5",
        "seed:event:mortgage:3",
    }
    report = await seed(plan, world.ports())
    assert report.found == Counter({"household": 1, "rates": 1, "kinds": 1, "members": 1, "records": 1, "events": 3})
    assert report.written["events"] + report.found["events"] == 180
    assert len(world.household.audit) == WRITES
    assert world.uow.race == set()


async def test_a_record_another_seed_keeps_writing_is_refused_after_five_reads(world: World, plan: SeedPlan) -> None:
    world.uow.always_duplicate = {"seed:record:cash_1"}
    with pytest.raises(SeedConflictError, match="record cash_1: another seed kept writing it"):
        await seed(plan, world.ports())
    assert "cash_1" not in world.household.records


def stored(world: World, record_id: str) -> Record:
    return world.household.records[record_id]


async def written_then(world: World, plan: SeedPlan) -> int:
    await seed(plan, world.ports())
    return len(world.household.audit)


@pytest.mark.parametrize(
    ("change", "says"),
    [
        ({"kind": "savings_account"}, "record cash_1: its kind is stored differently"),
        ({"kind_version": 1}, "record cash_1: its kind_version is stored differently"),
        ({"country": "IN"}, "record cash_1: its country is stored differently"),
        ({"ccy": "INR"}, "record cash_1: its ccy is stored differently"),
        ({"liquidity": "locked"}, "record cash_1: its liquidity is stored differently"),
    ],
)
async def test_a_record_changed_since_it_was_seeded_is_refused_not_rewritten(
    world: World, plan: SeedPlan, change: dict[str, object], says: str
) -> None:
    before = await written_then(world, plan)
    changed = stored(world, "cash_1").model_copy(update=change)
    world.household.records["cash_1"] = changed
    with pytest.raises(SeedConflictError, match=says):
        await seed(plan, world.ports())
    assert stored(world, "cash_1") == changed
    assert len(world.household.audit) == before


async def test_a_record_with_other_owners_is_refused(world: World, plan: SeedPlan) -> None:
    await written_then(world, plan)
    record = stored(world, "home")
    world.household.records["home"] = record.model_copy(
        update={"owners": (record.owners[0].model_copy(update={"member": "mani"}), record.owners[1])}
    )
    with pytest.raises(SeedConflictError, match="record home: its owners"):
        await seed(plan, world.ports())


@pytest.mark.parametrize(
    ("record_id", "seq", "change"),
    [
        ("mortgage", 1, {"effective_date": T0.date()}),
        ("mortgage", 2, {"type": EventType.REPAYMENT}),
        ("mortgage", 3, {"source": EventSource.CHAT}),
        ("ppfas", 7, {"effective_date": T0.date()}),
    ],
)
async def test_a_stored_event_that_differs_is_refused_by_its_seq(
    world: World, plan: SeedPlan, record_id: str, seq: int, change: dict[str, object]
) -> None:
    before = await written_then(world, plan)
    events = world.household.events[record_id]
    events[seq - 1] = events[seq - 1].model_copy(update=change)
    with pytest.raises(SeedConflictError, match=f"record {record_id}: event {seq} differs from the file's"):
        await seed(plan, world.ports())
    assert len(world.household.audit) == before


async def test_a_record_holding_more_events_than_the_file_gives_is_refused(world: World, plan: SeedPlan) -> None:
    await written_then(world, plan)
    events = world.household.events["cash_1"]
    events.append(events[-1].model_copy(update={"seq": len(events) + 1}))
    with pytest.raises(SeedConflictError, match="record cash_1: it holds more events than the file gives it"):
        await seed(plan, world.ports())


async def test_settings_a_kind_or_a_member_stored_differently_is_refused(world: World, plan: SeedPlan) -> None:
    await written_then(world, plan)
    good = world.household.settings
    assert good is not None
    world.household.settings = good.model_copy(update={"default_growth_pct": good.default_growth_pct + 1})
    with pytest.raises(SeedConflictError, match="the household's settings differ"):
        await seed(plan, world.ports())
    world.household.settings = good
    cash = world.household.kinds["cash", 1]
    world.household.kinds["cash", 1] = cash.model_copy(update={"growth": "xirr_or_default"})
    with pytest.raises(SeedConflictError, match="kind cash version 1 is stored differently"):
        await seed(plan, world.ports())
    world.household.kinds["cash", 1] = cash
    world.household.members["mani"] = Member(member_id="mani", role=Role.ADMIN, display_name="Mani")
    with pytest.raises(SeedConflictError, match="member mani is stored differently"):
        await seed(plan, world.ports())


async def test_a_member_who_has_claimed_and_signed_in_is_found_on_a_second_seed(world: World, plan: SeedPlan) -> None:
    """MA-401, MA-431: a claim links the member and signing in adds a session epoch, a passkey's handle or a pause; none
    of that is the seed's, so the next seed finds every member and writes nothing (dev stopped on member akash)."""
    await written_then(world, plan)
    for member_id, member in list(world.household.members.items()):
        world.household.members[member_id] = member.model_copy(
            update={
                "status": MemberStatus.PAUSED,
                "session_epoch": T0,
                "google_sub": "104857600123456789012",
                "cognito_username": "g_" + "0123456789abcdef" * 2,
                "linked_at": T0,
                "webauthn_handle": "A" * 43,
            }
        )
    audit = list(world.household.audit)
    again = await seed(plan, world.ports())
    assert counted(again, "written") == dict.fromkeys(ITEMS, 0)
    assert again.found["members"] == plan.counts()["members"]
    assert world.household.audit == audit


@pytest.mark.parametrize(
    "change",
    [{"role": Role.MEMBER}, {"share_detail": True}, {"display_name": "Someone else"}],
    ids=["role", "share_detail", "display_name"],
)
async def test_a_member_whose_seeded_fields_differ_is_still_refused(
    world: World, plan: SeedPlan, change: dict[str, object]
) -> None:
    """MA-431 (lesson 22): the narrowed comparison still refuses a change to what the file gives a member."""
    await written_then(world, plan)
    owner = next(m for m in world.household.members.values() if m.role is Role.OWNER)
    world.household.members[owner.member_id] = owner.model_copy(update=change)
    with pytest.raises(SeedConflictError, match=f"member {owner.member_id} is stored differently"):
        await seed(plan, world.ports())


async def test_the_check_after_writing_catches_a_figure_that_does_not_fold_to_the_file(
    world: World, plan: SeedPlan
) -> None:
    wrong = [
        dataclasses.replace(r, figure=r.figure.model_copy(update={"amount": r.figure.amount + 1}))
        if r.record_id in {"home", "ppfas"}
        else r
        for r in plan.records
    ]
    with pytest.raises(SeedVerifyError) as failed:
        await seed(dataclasses.replace(plan, records=tuple(wrong)), world.ports())
    assert set(failed.value.record_ids) == {"ppfas", "home"}
    assert "2 record(s) do not hold the file's figure" in str(failed.value)
    late = [dataclasses.replace(r, figure_on=T0.date()) if r.record_id == "sipp_asha" else r for r in plan.records]
    with pytest.raises(SeedVerifyError, match=r"1 record.*: sipp_asha$"):
        await seed(dataclasses.replace(plan, records=tuple(late)), world.ports())


async def test_a_record_whose_view_is_lost_fails_the_check(world: World, plan: SeedPlan) -> None:
    await written_then(world, plan)
    del world.household.states["cash_1"]
    with pytest.raises(SeedVerifyError, match="cash_1"):
        await seed(plan, world.ports())


async def test_a_plan_naming_a_kind_its_catalogue_lacks_is_a_fault_of_the_seed(world: World, plan: SeedPlan) -> None:
    await written_then(world, plan)
    short = dataclasses.replace(plan, kinds=tuple(k for k in plan.kinds if k.kind != "cash"))
    with pytest.raises(RuntimeError, match="a kind the catalogue does not hold: cash"):
        await seed(short, world.ports())


def test_planned_ids_give_out_each_planned_id_once() -> None:
    ids = PlannedIds()
    with pytest.raises(RuntimeError, match="no record id was planned"):
        ids.new_id()
    ids.expect("ppfas")
    assert ids.new_id() == "ppfas"
    with pytest.raises(RuntimeError):
        ids.new_id()
