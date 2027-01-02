"""The seed's `upgrade` (MA-503): a household seeded before its kinds had a new version is given that version, and its
properties are moved to it, so that what a home is can be told where it stands. Run through `scripts/seed.sh upgrade`.

It writes two things and no other, through the one write service, as the system (`system:migration`), each with its
audit row: every version of the catalogue (`kinds.json`) the household does not hold, in order; and, for every property
below the newest, one `kind_upgrade` event (`RecordWriteService.upgrade_kind`, MA-452), which keeps its id, owners,
figure, status, events and files. A closed property is moved too, so none is left behind.

**Dry run first.** It says what it would write, and writes nothing unless asked to (`--write`). What is stored is read
first, so a second run finds everything there and writes nothing, and one stopped part way finishes on the next. A kind
stored differently from the catalogue's is refused (`SeedConflictError`) before anything is written. A record corrected
in the app between the read and its move is refused by the service, and the next run moves it.

**Whose hand.** As `link`'s (`link.py`): dev is the owner's alone, before anything is read; so is a household that is
not household-v5, wherever it is; and the target's guards are the seed's, less the file store's, which this never
opens. What it prints is ids, versions and counts, never a name or a figure."""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import Final

from mypaisa_agent.domain.household import SeededFrom
from mypaisa_agent.domain.kinds import KindSpec
from mypaisa_agent.domain.system import SystemActor
from mypaisa_agent.seed.catalogue import newest
from mypaisa_agent.seed.errors import SeedConflictError, SeedRefusedError
from mypaisa_agent.seed.guards import (
    DEV_TABLE,
    ENDPOINT_VARIABLES,
    ENTRY,
    LOCAL_TABLE,
    LOCAL_TABLES,
    PORTFOLIO,
    REGION,
    Target,
    is_loopback,
)
from mypaisa_agent.seed.keep import owners_hand
from mypaisa_agent.seed.run import KEY, SeedPorts

MOVED: Final = "property"  # the one kind whose records are moved: it alone has a version a record waits for


class UpgradeRefusedError(SeedRefusedError):
    """An upgrade this command will not make: whose hand, the target or the household. Nothing is written."""


@dataclass(frozen=True, slots=True)
class UpgradeTarget:
    """Where one upgrade reads and writes. Read by `wiring.connect`."""

    target: Target
    table: str
    endpoint: str | None
    region: str
    portfolio: str


@dataclass(frozen=True, slots=True)
class Upgraded:
    """What a run wrote, or in a dry run would: each kind version ("property 5"), the version the records go to, and
    the ids of those moved; with how many properties there are."""

    kinds: tuple[str, ...]
    to_version: int
    moved: tuple[str, ...]
    records: int


def refuse_unless_the_owners_hand(target: Target, env: Mapping[str, str], *, interactive: bool) -> None:
    """An `UpgradeRefusedError` for dev from anything but the owner's own hand, before anything is read or written."""
    if target == "dev" and not owners_hand(env, interactive=interactive):
        msg = "dev's records are the owner's alone to upgrade: refused inside Claude Code or with no terminal"
        raise UpgradeRefusedError(msg)


def resolve_upgrade_target(target: str, *, table: str | None, portfolio: str, env: Mapping[str, str]) -> UpgradeTarget:
    """The upgrade's target, by the seed's own guards (`guards.py`), or an `UpgradeRefusedError` naming the one that
    refused it. Nothing is read or written before it."""
    environment = env.get("MYPAISA_ENVIRONMENT", "local")
    if target == "prod" or environment == "prod" or "prod" in (table or ""):
        msg = "prod is never written from here: its data comes only through the app (aws-changes)"
        raise UpgradeRefusedError(msg)
    if target not in {"local", "dev"}:
        msg = "--target is local or dev"
        raise UpgradeRefusedError(msg)
    if environment != target:
        msg = f"MYPAISA_ENVIRONMENT is not {target}"
        raise UpgradeRefusedError(msg)
    if PORTFOLIO.fullmatch(portfolio) is None:
        msg = "--portfolio is an id of 1 to 96 printable characters, no space and no '#'"
        raise UpgradeRefusedError(msg)
    if env.get("MYPAISA_SEED_ENTRY") != ENTRY:
        msg = "upgrade a household's kinds through scripts/seed.sh upgrade local|dev"
        raise UpgradeRefusedError(msg)
    if target == "local":
        return _local(table=table, portfolio=portfolio, env=env)
    return _dev(table=table, portfolio=portfolio, env=env)


def _local(*, table: str | None, portfolio: str, env: Mapping[str, str]) -> UpgradeTarget:
    endpoint = env.get("MYPAISA_DYNAMODB_ENDPOINT")
    if endpoint is None or not is_loopback(endpoint):
        msg = "local writes only to DynamoDB Local on this machine: MYPAISA_DYNAMODB_ENDPOINT is its address"
        raise UpgradeRefusedError(msg)
    name = table or LOCAL_TABLE
    if LOCAL_TABLES.fullmatch(name) is None:
        msg = "a local table is mypaisa-local-* or mypaisa-test-*"
        raise UpgradeRefusedError(msg)
    return UpgradeTarget(target="local", table=name, endpoint=endpoint, region=REGION, portfolio=portfolio)


def _dev(*, table: str | None, portfolio: str, env: Mapping[str, str]) -> UpgradeTarget:
    for name in ENDPOINT_VARIABLES:
        if name in env:
            msg = f"dev writes to AWS's own DynamoDB: unset {name}"
            raise UpgradeRefusedError(msg)
    if table is not None:
        msg = f"dev's table is {DEV_TABLE}, and --table is refused"
        raise UpgradeRefusedError(msg)
    return UpgradeTarget(target="dev", table=DEV_TABLE, endpoint=None, region=REGION, portfolio=portfolio)


async def upgrade(
    ports: SeedPorts, catalogue: Sequence[KindSpec], *, portfolio_id: str, hand: bool, write: bool
) -> Upgraded:
    """Give the household the catalogue's missing kind versions and move its properties to the newest; without `write`,
    only say what that would be. An `UpgradeRefusedError` before anything is read past the household's settings: no
    household here, or one that is not household-v5 without the owner's hand (`hand`)."""
    household = await ports.household.get(portfolio_id)
    if household is None:
        msg = f"household {portfolio_id} is not here: seed it first"
        raise UpgradeRefusedError(msg)
    if household.seeded_from is not SeededFrom.HOUSEHOLD_V5 and not hand:
        msg = "this household is the owner's: its records are upgraded only by his own hand, from his own terminal"
        raise UpgradeRefusedError(msg)
    stored = {(spec.kind, spec.version): spec for spec in await ports.kinds.all(portfolio_id)}
    for spec in catalogue:
        if stored.get((spec.kind, spec.version), spec) != spec:
            msg = f"kind {spec.kind} version {spec.version} is stored differently from the catalogue's"
            raise SeedConflictError(msg)
    missing = [spec for spec in catalogue if (spec.kind, spec.version) not in stored]
    to_version = newest(catalogue)[MOVED].version
    records = [r for r in await ports.records.all(portfolio_id) if r.kind == MOVED]
    behind = [r for r in records if r.kind_version < to_version]
    if write:
        actor = SystemActor(portfolio_id=portfolio_id)
        for spec in missing:
            await ports.service.define_kind(actor, spec, f"{KEY}:kind:{spec.kind}:{spec.version}")
        for r in behind:
            key = f"{KEY}:upgrade:{r.record_id}:{to_version}"
            await ports.service.upgrade_kind(actor, r.record_id, to_version, r.version, key)
    return Upgraded(
        kinds=tuple(f"{spec.kind} {spec.version}" for spec in missing),
        to_version=to_version,
        moved=tuple(r.record_id for r in behind),
        records=len(records),
    )
