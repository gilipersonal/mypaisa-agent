"""The owner's claim links (MA-416; docs/backend/auth-design.md §3.2 steps 1 to 3, §6.5) and the seed's marker
(MA-417, §5.2, §6.4), on the in-memory fakes.

A claim is the owner's to make, by his own hand: refused inside Claude Code and from no terminal, before anything is
read. The owner binds himself first. A claim is written as the system through the write service, with its audit row,
and the row holds neither the token nor the address; the token is kept only as its hash and printed once, in the link.
The seed marks the household it writes household-v5 or owner, and refuses a stored household marked otherwise."""

import dataclasses
import json
import re
from collections.abc import Mapping
from datetime import timedelta
from pathlib import Path

import pytest

from mypaisa_agent.domain.audit import AuditAction, AuditEntity
from mypaisa_agent.domain.household import SeededFrom
from mypaisa_agent.domain.identity import CLAIM_FOR
from mypaisa_agent.domain.members import Member, MemberStatus, Role
from mypaisa_agent.identity.secrets import new_token, token_hash
from mypaisa_agent.seed import cli
from mypaisa_agent.seed.claim import (
    WEB_ORIGINS,
    ClaimPorts,
    ClaimRefusedError,
    ClaimTarget,
    make_claim,
    refuse_unless_the_owners_hand,
    resolve_claim_target,
)
from mypaisa_agent.seed.errors import SeedConflictError
from mypaisa_agent.seed.guards import SeedTarget
from mypaisa_agent.seed.plan import SeedPlan
from mypaisa_agent.seed.run import seed
from mypaisa_agent.services.records import RecordWriteService
from tests.conftest import TEST_NOW
from tests.fakes import CountingIds, FakeKinds, FakeMembers, FakeRecords, FakeStore, FakeUnitOfWork, FixedClock
from tests.seed_fakes import World
from tests.seedkit import plan_of

PID = "household"
LAPTOP = WEB_ORIGINS["local"]
ADDRESS = "Mashu.Example@Gmail.com"
GOOGLE_SUB = "109876543210987654321"
LINKED = {"google_sub": GOOGLE_SUB, "cognito_username": "g_" + "a" * 32, "linked_at": TEST_NOW}
LOCAL_ENV = {"MYPAISA_SEED_ENTRY": "seed.sh", "MYPAISA_DYNAMODB_ENDPOINT": "http://127.0.0.1:8000"}
REPO = Path(__file__).resolve().parents[3]
V5 = REPO / "docs/design/figures/household-v5.json"


def household(*, owner_linked: bool = False, **mashu: object) -> FakeStore:
    store = FakeStore()
    owner = Member(member_id="akash", role=Role.OWNER, display_name="Akash")
    if owner_linked:
        owner = Member.model_validate({**owner.model_dump(), **LINKED})
    store.add_member(PID, owner)
    store.add_member(PID, Member.model_validate({"member_id": "mashu", "role": Role.MEMBER, **mashu}))
    store.add_member(PID, Member(member_id="mani", role=Role.MEMBER))
    return store


def ports_of(store: FakeStore) -> ClaimPorts:
    clock = FixedClock(TEST_NOW)
    service = RecordWriteService(
        kinds=FakeKinds(store),
        records=FakeRecords(store),
        members=FakeMembers(store),
        uow=FakeUnitOfWork(store),
        clock=clock,
        ids=CountingIds(),
    )
    return ClaimPorts(service=service, members=FakeMembers(store), clock=clock)


async def claim_for(store: FakeStore, member: str, email: str = ADDRESS, token: str | None = None) -> str:
    made = await make_claim(
        ports_of(store), portfolio_id=PID, member_id=member, email=email, origin=LAPTOP, token=token
    )
    return made.link


pytestmark = pytest.mark.anyio


# ---------- the owner binds himself first [S9] ----------


@pytest.mark.parametrize("member", ["mashu", "mani"])
async def test_ma416_no_other_members_claim_while_the_owner_is_unlinked(member: str) -> None:
    store = household()
    with pytest.raises(ClaimRefusedError, match="the owner binds himself first: make akash's claim link"):
        await claim_for(store, member)
    assert store.claims == {}
    assert store.of(PID).audit == []


async def test_ma416_the_owners_own_claim_is_made_first() -> None:
    store = household()
    link = await claim_for(store, "akash", "akash@example.com")
    assert link.startswith("https://local.dashboard-dev.mypaisapp.com/claim#t=")
    [claim] = store.claims.values()
    assert (claim.member_id, claim.email, claim.used) == ("akash", "akash@example.com", False)


async def test_ma416_once_the_owner_is_linked_the_others_are_claimed() -> None:
    store = household(owner_linked=True)
    await claim_for(store, "mashu")
    await claim_for(store, "mani", "mani@example.com")
    assert sorted(c.member_id for c in store.claims.values()) == ["mani", "mashu"]


# ---------- what a claim holds, and what its audit row never does ----------


async def test_ma416_a_claim_keeps_its_token_as_a_hash_alone_and_the_link_carries_it() -> None:
    store = household(owner_linked=True)
    token = new_token()
    link = await claim_for(store, "mashu", token=token)
    assert link == f"{LAPTOP}/claim#t={token}"
    [(key, claim)] = store.claims.items()
    assert key == claim.token_hash == token_hash(token)
    assert token not in json.dumps(claim.model_dump(mode="json"))
    assert claim.email == "mashu.example@gmail.com"  # normalised, kept only until it is used
    assert (claim.created_by, claim.portfolio_id) == ("system:migration", PID)
    assert (claim.created_at, claim.expires_at) == (TEST_NOW, TEST_NOW + CLAIM_FOR)
    assert timedelta(minutes=30) == CLAIM_FOR


async def test_ma416_the_claims_audit_row_holds_no_token_and_no_address() -> None:
    store = household(owner_linked=True)
    token = new_token()
    await claim_for(store, "mashu", token=token)
    [row] = store.of(PID).audit
    assert (row.actor, row.action, row.entity, row.entity_id) == (
        "system:migration",
        AuditAction.CREATE,
        AuditEntity.MEMBER,
        "mashu",
    )
    text = json.dumps(row.model_dump(mode="json")).lower()
    for secret in (token.lower(), token_hash(token), ADDRESS.lower(), "mashu.example", "@"):
        assert secret not in text, secret
    [change] = store.of(PID).requests.values()
    held = json.dumps({"key": change.idempotency_key, "hash": change.request_hash, "result": change.result}).lower()
    for secret in (token.lower(), token_hash(token), "mashu.example", "@"):
        assert secret not in held, secret


async def test_ma416_each_claim_is_a_new_token() -> None:
    store = household(owner_linked=True)
    first, second = await claim_for(store, "mashu"), await claim_for(store, "mashu")
    assert first != second
    assert len(store.claims) == 2


# ---------- the member it is for ----------


@pytest.mark.parametrize(
    ("member", "mashu", "says"),
    [
        ("nobody", {}, "household household has no member nobody"),
        ("mashu", {"status": MemberStatus.PAUSED}, "member mashu is paused"),
        ("mashu", {"status": MemberStatus.LEFT}, "member mashu is left"),
        ("mashu", LINKED | {"google_sub": "1" * 21}, "member mashu is linked to an account already"),
        ("a#b", {}, "a member id is 1 to 128 printable characters"),
    ],
)
async def test_ma416_a_claim_for_a_member_who_cannot_take_one_is_refused(
    member: str, mashu: Mapping[str, object], says: str
) -> None:
    store = household(owner_linked=True, **mashu)
    with pytest.raises(ClaimRefusedError, match=re.escape(says)):
        await claim_for(store, member)
    assert store.claims == {}
    assert store.of(PID).audit == []


async def test_ma416_a_linked_owner_has_no_claim_of_his_own() -> None:
    with pytest.raises(ClaimRefusedError, match="member akash is linked to an account already"):
        await claim_for(household(owner_linked=True), "akash")


@pytest.mark.parametrize("email", ["", "not an address", "a@b@c", "two words@example.com"])
async def test_ma416_an_address_that_is_not_one_is_refused(email: str) -> None:
    store = household()
    with pytest.raises(ClaimRefusedError, match="not one email address"):
        await claim_for(store, "akash", email)
    assert store.claims == {}


async def test_ma416_a_household_with_no_owner_has_no_claims() -> None:
    store = FakeStore()
    store.add_member(PID, Member(member_id="mashu", role=Role.MEMBER))
    with pytest.raises(ClaimRefusedError, match="has no owner"):
        await claim_for(store, "mashu")


# ---------- the owner's own hand [S9] ----------


@pytest.mark.parametrize("mark", ["CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT"])
def test_ma416_a_claim_is_refused_inside_claude_code(mark: str) -> None:
    with pytest.raises(ClaimRefusedError, match="refused inside Claude Code"):
        refuse_unless_the_owners_hand({mark: "1"}, interactive=True)


def test_ma416_a_claim_is_refused_from_no_terminal() -> None:
    with pytest.raises(ClaimRefusedError, match="only from an interactive terminal"):
        refuse_unless_the_owners_hand({}, interactive=False)
    refuse_unless_the_owners_hand({}, interactive=True)


CLAIM_ARGS = ["claim", "--target", "local", "--member", "akash", "--email", "akash@example.com"]


def no_connection(_: ClaimTarget) -> ClaimPorts:
    pytest.fail("a refused claim connects to nothing")


@pytest.mark.parametrize(
    ("env", "interactive", "says"),
    [
        ({**LOCAL_ENV, "CLAUDECODE": "1"}, True, "refused inside Claude Code"),
        ({**LOCAL_ENV, "CLAUDE_CODE_ENTRYPOINT": "cli"}, True, "refused inside Claude Code"),
        (LOCAL_ENV, False, "only from an interactive terminal"),
    ],
)
def test_ma416_the_command_refuses_before_it_connects(
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    env: dict[str, str],
    *,
    interactive: bool,
    says: str,
) -> None:
    monkeypatch.setattr(cli, "connect_claim", no_connection)
    assert cli.main(CLAIM_ARGS, env, interactive=interactive) == cli.EXIT_REFUSED
    out, err = capsys.readouterr()
    assert says in err
    assert out == ""


def test_ma416_the_command_prints_the_link_once_and_never_the_address(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    store = household()
    targets: list[ClaimTarget] = []

    def fakes(target: ClaimTarget) -> ClaimPorts:
        targets.append(target)
        return ports_of(store)

    monkeypatch.setattr(cli, "connect_claim", fakes)
    assert cli.main(CLAIM_ARGS, LOCAL_ENV, interactive=True) == 0
    out, err = capsys.readouterr()
    [claim] = store.claims.values()
    lines = out.splitlines()
    assert len(lines) == 2
    assert "claim link for member akash in mypaisa-local-core" in lines[0]
    assert re.fullmatch(r"https://local\.dashboard-dev\.mypaisapp\.com/claim#t=[A-Za-z0-9_-]{43}", lines[1])
    assert token_hash(lines[1].rsplit("#t=", 1)[1]) == claim.token_hash
    assert "akash@example.com" not in out + err
    assert targets == [
        ClaimTarget(
            target="local",
            table="mypaisa-local-core",
            endpoint=LOCAL_ENV["MYPAISA_DYNAMODB_ENDPOINT"],
            region="us-east-1",
            portfolio=PID,
        )
    ]


def test_ma416_the_owner_first_refusal_reaches_the_command(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    store = household()

    def fakes(_: ClaimTarget) -> ClaimPorts:
        return ports_of(store)

    monkeypatch.setattr(cli, "connect_claim", fakes)
    argv = ["claim", "--target", "local", "--member", "mashu", "--email", ADDRESS]
    assert cli.main(argv, LOCAL_ENV, interactive=True) == cli.EXIT_REFUSED
    assert "the owner binds himself first" in capsys.readouterr().err
    assert store.claims == {}


def test_ma416_a_dev_link_opens_devs_dashboard() -> None:
    target = resolve_claim_target(
        "dev", table=None, portfolio=PID, env={"MYPAISA_SEED_ENTRY": "seed.sh", "MYPAISA_ENVIRONMENT": "dev"}
    )
    assert (target.table, target.endpoint, target.origin) == (
        "mypaisa-dev-core",
        None,
        "https://dashboard-dev.mypaisapp.com",
    )


# ---------- the target's guards, the seed's own ----------


@pytest.mark.parametrize(
    ("target", "table", "env", "says"),
    [
        ("prod", None, {}, "prod is never written"),
        ("local", None, {"MYPAISA_ENVIRONMENT": "prod"}, "prod is never written"),
        ("local", "mypaisa-prod-core", {}, "prod is never written"),
        ("staging", None, {}, "--target is local or dev"),
        ("dev", None, {}, "MYPAISA_ENVIRONMENT is not dev"),
        ("local", None, {"MYPAISA_SEED_ENTRY": ""}, "through scripts/seed.sh claim"),
        ("local", None, {"MYPAISA_DYNAMODB_ENDPOINT": "https://dynamodb.us-east-1.amazonaws.com"}, "on this machine"),
        ("local", None, {"MYPAISA_DYNAMODB_ENDPOINT": ""}, "on this machine"),
        ("local", "other-table", {}, "mypaisa-local-* or mypaisa-test-*"),
        (
            "dev",
            None,
            {"MYPAISA_ENVIRONMENT": "dev", "AWS_ENDPOINT_URL": "http://127.0.0.1:8000"},
            "unset AWS_ENDPOINT",
        ),
        ("dev", "mypaisa-dev-core", {"MYPAISA_ENVIRONMENT": "dev"}, "--table is refused"),
    ],
)
def test_ma416_the_claims_target_is_held_by_the_seeds_guards(
    target: str, table: str | None, env: dict[str, str], says: str
) -> None:
    environ = {**LOCAL_ENV, **env}
    if target == "dev":
        environ.pop("MYPAISA_DYNAMODB_ENDPOINT")
    with pytest.raises(ClaimRefusedError, match=re.escape(says)):
        resolve_claim_target(target, table=table, portfolio=PID, env=environ)


def test_ma416_a_portfolio_no_key_can_hold_is_refused() -> None:
    with pytest.raises(ClaimRefusedError, match="--portfolio"):
        resolve_claim_target("local", table=None, portfolio="a#b", env=LOCAL_ENV)


# ---------- the seed's marker (MA-417) ----------


@pytest.fixture(scope="module")
def plan() -> SeedPlan:
    return plan_of()


@pytest.mark.parametrize("marker", list(SeededFrom))
async def test_ma417_the_seed_marks_the_household_it_writes(plan: SeedPlan, marker: SeededFrom) -> None:
    world = World.empty()
    await seed(plan, world.ports(), seeded_from=marker)
    assert world.household.settings == plan.household.model_copy(update={"seeded_from": marker})
    again = await seed(plan, world.ports(), seeded_from=marker)
    assert again.found["household"] == 1


@pytest.mark.parametrize(
    ("stored", "running", "says"),
    [
        (SeededFrom.OWNER, SeededFrom.HOUSEHOLD_V5, "seeded from owner, not household-v5"),
        (SeededFrom.HOUSEHOLD_V5, SeededFrom.OWNER, "seeded from household-v5, not owner"),
        (None, SeededFrom.HOUSEHOLD_V5, "carries no seed marker (seeded before MA-417)"),
    ],
)
async def test_ma417_a_household_marked_otherwise_is_refused_never_rewritten(
    plan: SeedPlan, stored: SeededFrom | None, running: SeededFrom, says: str
) -> None:
    world = World.empty()
    await seed(plan, world.ports(), seeded_from=stored)
    before = world.household.settings
    with pytest.raises(SeedConflictError, match=re.escape(says)):
        await seed(plan, world.ports(), seeded_from=running)
    assert world.household.settings == before


def target_of(file: Path) -> SeedTarget:
    return SeedTarget(
        target="local", table="mypaisa-local-core", endpoint=None, region="us-east-1", portfolio=PID, file=file
    )


def test_ma417_the_checkouts_household_v5_is_marked_household_v5_and_any_other_file_owner(tmp_path: Path) -> None:
    assert cli.seeded_from(target_of(V5)) is SeededFrom.HOUSEHOLD_V5
    copy = tmp_path / "household-v5.json"
    copy.write_bytes(V5.read_bytes())
    assert cli.seeded_from(target_of(copy)) is SeededFrom.OWNER  # a copy is never taken for it
    assert cli.seeded_from(target_of(tmp_path / "household-local.json")) is SeededFrom.OWNER


def test_ma417_a_claims_target_has_no_figure_file() -> None:
    fields = {f.name for f in dataclasses.fields(ClaimTarget)}
    assert fields == {"target", "table", "endpoint", "region", "portfolio"}
