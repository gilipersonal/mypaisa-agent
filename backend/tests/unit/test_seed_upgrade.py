"""MA-503: the seed's `upgrade`, for a household seeded before a property had the version that says what it is.

A dry run writes nothing; a run writes the missing kind version and moves each property, a closed one too, by one event
that changes no figure; a second run writes nothing and a stopped one finishes on the next; a kind stored differently is
refused before anything is written. Whose hand and which table are `link`'s own refusals. And what every other command
does with such a household, before and after. On the in-memory fakes; household-v5 is made up."""

import asyncio
import json
from collections.abc import Callable
from dataclasses import replace
from datetime import date

import pytest

from mypaisa_agent.core.errors import OptimisticLockError, UnavailableError
from mypaisa_agent.domain.audit import AuditAction
from mypaisa_agent.domain.documents import Mime
from mypaisa_agent.domain.household import SeededFrom
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.records import EventDraft, EventSource
from mypaisa_agent.domain.system import SystemActor
from mypaisa_agent.seed import cli
from mypaisa_agent.seed.catalogue import load_catalogue
from mypaisa_agent.seed.errors import SeedConflictError, SeedRefusedError
from mypaisa_agent.seed.keep import keep_file
from mypaisa_agent.seed.link import link_sources, read_sources
from mypaisa_agent.seed.plan import SeedPlan, build_plan
from mypaisa_agent.seed.run import seed
from mypaisa_agent.seed.upgrade import (
    Upgraded,
    UpgradeRefusedError,
    UpgradeTarget,
    resolve_upgrade_target,
    upgrade,
)
from mypaisa_agent.wealth.valuation import fold
from tests.seed_fakes import World
from tests.seedkit import PORTFOLIO, plan_of, v5, v5_today
from tests.unit.test_seed_keep import PNG, ports_over

NEW = ("property", 5)
CATALOGUE = load_catalogue()
OLDER = tuple(s for s in CATALOGUE if (s.kind, s.version) != NEW)
HOMES = ("home", "property_1", "property_2", "pune")
SYSTEM = SystemActor(portfolio_id=PORTFOLIO)
LOCAL_ENV = {
    "MYPAISA_ENVIRONMENT": "local",
    "MYPAISA_SEED_ENTRY": "seed.sh",
    "MYPAISA_DYNAMODB_ENDPOINT": "http://127.0.0.1:8000",
}
DEV_ENV = {"MYPAISA_ENVIRONMENT": "dev", "MYPAISA_SEED_ENTRY": "seed.sh"}


def plan_before() -> SeedPlan:
    """household-v5 as it was seeded before the version: every property at version 4."""
    return build_plan(v5(), OLDER, portfolio_id=PORTFOLIO, real_today=v5_today())


@pytest.fixture
def world() -> World:
    held = World.empty()
    asyncio.run(seed(plan_before(), held.ports(), seeded_from=SeededFrom.HOUSEHOLD_V5))
    assert {held.household.records[i].kind_version for i in HOMES} == {4}
    assert NEW not in held.household.kinds
    return held


def marked(world: World, seeded_from: SeededFrom | None) -> World:
    settings = world.household.settings
    assert settings is not None
    world.store.households[PORTFOLIO] = replace(
        world.household, settings=settings.model_copy(update={"seeded_from": seeded_from})
    )
    return world


def size(world: World) -> tuple[int, int, int]:
    h = world.household
    return len(h.audit), sum(len(e) for e in h.events.values()), len(h.requests)


def run(world: World, *, write: bool = True, hand: bool = False) -> Upgraded:
    return asyncio.run(upgrade(world.ports(), CATALOGUE, portfolio_id=PORTFOLIO, hand=hand, write=write))


# ---------- what it writes ----------


def test_ma503_a_dry_run_says_what_it_would_write_and_writes_nothing(world: World) -> None:
    before = size(world)
    assert run(world, write=False) == Upgraded(kinds=("property 5",), to_version=5, moved=HOMES, records=4)
    assert size(world) == before
    assert NEW not in world.household.kinds


def test_ma503_it_adds_the_version_and_moves_each_property_changing_no_figure(world: World) -> None:
    household = world.household
    states = {i: household.states[i] for i in household.states}
    records = dict(household.records)
    audit = len(household.audit)
    assert run(world) == Upgraded(kinds=("property 5",), to_version=5, moved=HOMES, records=4)
    spec = household.kinds[NEW]
    assert spec.field("form") is not None
    for i, record in household.records.items():
        if i not in HOMES:
            assert (record, household.states[i]) == (records[i], states[i]), f"{i} is not a property: left as it was"
            continue
        seq = states[i].seq + 1
        assert record == records[i].model_copy(update={"kind_version": 5, "version": seq})
        assert household.states[i] == states[i].model_copy(update={"seq": seq})
        assert household.events[i][-1].type is EventType.KIND_UPGRADE
        assert fold(spec, household.events[i]) == household.states[i], "rebuilt from the ledger, the same"
    rows = household.audit[audit:]
    assert [(r.entity.value, r.entity_id, r.action) for r in rows] == [
        ("kind", "property:5", AuditAction.CREATE),
        *(("record", i, AuditAction.UPDATE) for i in HOMES),
    ]
    assert {(r.actor, r.via) for r in rows} == {("system:migration", EventSource.MIGRATION)}


def test_ma503_a_second_run_writes_nothing(world: World) -> None:
    run(world)
    before = size(world)
    assert run(world) == Upgraded(kinds=(), to_version=5, moved=(), records=4)
    assert size(world) == before


@pytest.mark.parametrize("more", [0, 1, 3])
def test_ma503_a_run_stopped_part_way_finishes_on_the_next(world: World, more: int) -> None:
    world.uow.allowed = world.uow.writes + more
    with pytest.raises(UnavailableError):
        run(world)
    world.uow.allowed = None
    done = run(world)
    assert len(done.kinds) + len(done.moved) == 5 - more
    assert {world.household.records[i].kind_version for i in HOMES} == {5}


def test_ma503_a_closed_property_is_moved_too(world: World) -> None:
    over = EventDraft(
        type=EventType.CLOSURE,
        effective_date=date(2026, 12, 1),
        payload={"status": "sold"},
        source=EventSource.MIGRATION,
    )
    at = world.household.records["pune"].version
    asyncio.run(world.ports().service.append_event(SYSTEM, "pune", over, at, "sold"))
    run(world)
    assert world.household.records["pune"].kind_version == 5
    assert world.household.states["pune"].status.value == "sold"


def test_ma503_every_version_a_household_lacks_is_added_in_its_order(world: World) -> None:
    """One seeded before the investment account there was: a kind no record of it needs, added all the same."""
    for kind, version in (("investment_account", 1), ("sipp", 5)):
        del world.household.kinds[kind, version]
        del world.household.requests[f"seed:kind:{kind}:{version}"]
    assert run(world).kinds == ("investment_account 1", "sipp 5", "property 5")


def test_ma503_a_kind_stored_differently_is_refused_before_anything_is_written(world: World) -> None:
    stored = world.household.kinds["cash", 1]
    world.household.kinds["cash", 1] = stored.model_copy(update={"fields": stored.fields[:-1]})
    before = size(world)
    with pytest.raises(SeedConflictError, match="kind cash version 1 is stored differently"):
        run(world)
    assert size(world) == before


def test_ma503_a_home_corrected_as_it_runs_is_left_for_the_next_run(world: World) -> None:
    """The record read is a version behind the one on file: the service refuses it, and nothing is overwritten."""
    ports = world.ports()
    stale = asyncio.run(ports.records.all(PORTFOLIO))

    class Stale:
        async def all(self, _: str) -> list[object]:
            return list(stale)

    told = EventDraft(
        type=EventType.CORRECTION,
        effective_date=date(2026, 12, 1),
        payload={"field": "nominee", "value": "Mashu"},
        source=EventSource.MIGRATION,
    )
    at = world.household.records["home"].version
    asyncio.run(ports.service.append_event(SYSTEM, "home", told, at, "told"))
    behind = replace(ports, records=Stale())
    with pytest.raises(OptimisticLockError):
        asyncio.run(upgrade(behind, CATALOGUE, portfolio_id=PORTFOLIO, hand=False, write=True))
    assert run(world).moved == HOMES
    assert world.household.states["home"].attrs["nominee"] == "Mashu"


# ---------- whose household, whose hand, and where ----------


@pytest.mark.parametrize("marker", [SeededFrom.OWNER, None])
@pytest.mark.parametrize("write", [True, False])
def test_ma503_the_owners_household_needs_his_hand_a_dry_run_too(
    world: World,
    marker: SeededFrom | None,
    write: bool,  # noqa: FBT001 - a table's column
) -> None:
    before = size(marked(world, marker))
    with pytest.raises(UpgradeRefusedError, match="his own hand"):
        run(world, write=write)
    assert size(world) == before
    assert run(world, write=write, hand=True).moved == HOMES


def test_ma503_no_household_is_refused() -> None:
    with pytest.raises(UpgradeRefusedError, match="seed it first"):
        run(World.empty())


@pytest.mark.parametrize(
    ("target", "env", "words"),
    [
        ("prod", LOCAL_ENV, "prod is never"),
        ("local", {**LOCAL_ENV, "MYPAISA_ENVIRONMENT": "prod"}, "prod is never"),
        ("staging", LOCAL_ENV, "local or dev"),
        ("dev", LOCAL_ENV, "MYPAISA_ENVIRONMENT is not dev"),
        ("local", {**LOCAL_ENV, "MYPAISA_SEED_ENTRY": ""}, "seed.sh upgrade"),
        ("local", {**LOCAL_ENV, "MYPAISA_DYNAMODB_ENDPOINT": "http://ddb:8000"}, "DynamoDB Local on this machine"),
        ("local", {"MYPAISA_SEED_ENTRY": "seed.sh"}, "DynamoDB Local on this machine"),
        ("dev", {**DEV_ENV, "MYPAISA_DYNAMODB_ENDPOINT": "http://127.0.0.1:8000"}, "unset MYPAISA_DYNAMODB_ENDPOINT"),
        ("dev", {**DEV_ENV, "AWS_ENDPOINT_URL": "http://x"}, "unset AWS_ENDPOINT_URL"),
    ],
)
def test_ma503_an_upgrades_target_is_refused_by_the_seeds_guards(target: str, env: dict[str, str], words: str) -> None:
    with pytest.raises(SeedRefusedError, match=words):
        resolve_upgrade_target(target, table=None, portfolio=PORTFOLIO, env=env)


def test_ma503_a_local_table_and_a_dev_table_keep_their_rules() -> None:
    with pytest.raises(SeedRefusedError, match="mypaisa-local-"):
        resolve_upgrade_target("local", table="other", portfolio=PORTFOLIO, env=LOCAL_ENV)
    with pytest.raises(SeedRefusedError, match="--table is refused"):
        resolve_upgrade_target("dev", table="mypaisa-dev-core", portfolio=PORTFOLIO, env=DEV_ENV)
    with pytest.raises(SeedRefusedError, match="--portfolio"):
        resolve_upgrade_target("local", table=None, portfolio="a#b", env=LOCAL_ENV)
    assert resolve_upgrade_target("local", table=None, portfolio=PORTFOLIO, env=LOCAL_ENV).table == "mypaisa-local-core"
    assert resolve_upgrade_target("dev", table=None, portfolio=PORTFOLIO, env=DEV_ENV) == UpgradeTarget(
        target="dev", table="mypaisa-dev-core", endpoint=None, region="us-east-1", portfolio=PORTFOLIO
    )


# ---------- the command ----------


def connecting(world: World) -> Callable[[UpgradeTarget], object]:
    def connect(_: UpgradeTarget) -> object:
        return world.ports()

    return connect


def test_ma503_the_command_is_a_dry_run_unless_told_to_write_and_prints_ids_and_counts(
    world: World, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr(cli, "connect", connecting(world))
    argv = ["upgrade", "--target", "local"]
    before = size(world)
    agent = {**LOCAL_ENV, "CLAUDECODE": "1"}
    assert cli.main(argv, agent, interactive=False) == 0
    assert size(world) == before
    assert cli.main([*argv, "--write"], agent, interactive=False) == 0
    assert cli.main([*argv, "--write"], agent, interactive=False) == 0
    out, err = capsys.readouterr()
    moved = "kind versions 1 (property 5); properties moved to version 5: 4 of 4 (home, property_1, property_2, pune)"
    assert out.splitlines() == [
        f"upgrade plan for mypaisa-local-core (dry run, nothing written): {moved}; --write writes it",
        f"upgraded mypaisa-local-core: {moved}",
        "upgraded mypaisa-local-core: kind versions 0 (none); properties moved to version 5: 0 of 4 (none)",
    ]
    assert not err


def test_ma503_the_command_refuses_dev_and_the_owners_household_from_anyone_but_him(
    world: World, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    def no_connection(_: UpgradeTarget) -> object:
        raise AssertionError

    monkeypatch.setattr(cli, "connect", no_connection)
    dev = ["upgrade", "--target", "dev"]
    assert cli.main(dev, {**DEV_ENV, "CLAUDECODE": "1"}, interactive=True) == cli.EXIT_REFUSED
    assert cli.main(dev, DEV_ENV, interactive=False) == cli.EXIT_REFUSED
    assert cli.main(["upgrade"], LOCAL_ENV, interactive=True) == cli.EXIT_REFUSED  # usage
    monkeypatch.setattr(cli, "connect", connecting(marked(world, SeededFrom.OWNER)))
    local = ["upgrade", "--target", "local", "--write"]
    assert cli.main(local, {**LOCAL_ENV, "CLAUDECODE": "1"}, interactive=True) == cli.EXIT_REFUSED
    assert "nothing written" in capsys.readouterr().err
    assert cli.main(local, LOCAL_ENV, interactive=True) == 0


def test_ma503_the_command_fails_with_1_on_a_conflict_and_on_a_write_that_fails(
    world: World, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr(cli, "connect", connecting(world))
    argv = ["upgrade", "--target", "local", "--write"]
    world.uow.allowed = world.uow.writes + 2
    assert cli.main(argv, LOCAL_ENV, interactive=False) == 1
    assert "run it again for the rest" in capsys.readouterr().err
    world.uow.allowed = None
    world.household.kinds.pop(("cash", 3))
    stored = world.household.kinds["cash", 1]
    world.household.kinds["cash", 1] = stored.model_copy(update={"fields": ()})
    assert cli.main(argv, LOCAL_ENV, interactive=False) == 1
    assert "SeedConflictError" in capsys.readouterr().err


# ---------- what the other commands do with a household at the version before ----------


def test_ma503_a_seed_over_it_stops_at_its_first_property_before_an_upgrade_and_after_one(world: World) -> None:
    """Said plainly, so nobody is surprised: a table already seeded is seeded whole again (`stack.sh reset`,
    `seed.sh dev --replace`), never over the top. Nothing of it is rewritten."""
    records = dict(world.household.records)
    with pytest.raises(SeedConflictError, match="its kind_version is stored differently"):
        asyncio.run(seed(plan_of(), world.ports(), seeded_from=SeededFrom.HOUSEHOLD_V5))
    assert world.household.records == records
    assert run(world).moved == HOMES, "the kind it wrote on its way is found, and the homes are moved"
    with pytest.raises(SeedConflictError, match="holds more events than the file gives it"):
        asyncio.run(seed(plan_of(), world.ports(), seeded_from=SeededFrom.HOUSEHOLD_V5))


@pytest.mark.parametrize("upgraded", [False, True])
def test_ma503_keep_and_link_take_a_home_at_either_version(
    world: World,
    upgraded: bool,  # noqa: FBT001 - a table's column
) -> None:
    if upgraded:
        run(world)
    store = world.store
    kept = asyncio.run(
        keep_file(
            ports_over(store),
            portfolio_id=PORTFOLIO,
            record_id="home",
            content=PNG,
            name="deed.png",
            member_id=None,
            caption=None,
            hand=False,
        )
    )
    assert kept.mime == Mime.PNG.value
    sources = read_sources(json.dumps([{"document_id": kept.document_id, "field": "bought_for"}]).encode())
    done = asyncio.run(
        link_sources(ports_over(store), portfolio_id=PORTFOLIO, record_id="home", figures=sources, hand=False)
    )
    assert done.new == 1
