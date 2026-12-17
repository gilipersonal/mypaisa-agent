"""The owner's claim links (MA-416; docs/backend/auth-design.md §3.2 steps 1 to 3, §6.5): one member of a seeded
household linked to their own Google account by a single-use, 30-minute link the owner makes himself.

`python -m mypaisa_agent.seed claim --target local|dev --member ID --email ADDRESS`, run through
`scripts/seed.sh claim local|dev <member-id> [--email <address>]` (and `scripts/local/stack.sh claim` on the laptop).

**Who may make one.** The owner alone, by his own hand: refused inside Claude Code and its agents (`CLAUDECODE` or
`CLAUDE_CODE_ENTRYPOINT` set) and from anything but an interactive terminal, as `stack.sh`'s `--owner` is [S9]. The
target's guards are the seed's (`guards.py`): never prod, `MYPAISA_ENVIRONMENT` the target's, through `seed.sh`;
local writes only to DynamoDB Local on loopback and a `mypaisa-local-*` or `mypaisa-test-*` table; dev only to AWS's
own DynamoDB and `mypaisa-dev-core`.

**The owner binds himself first** [S9]: a claim for any other member is refused while the household's owner has no
Google account linked. A member who is not active, or is linked already, is refused too; the write service refuses an
unknown or linked member again, in the same check it makes for every claim.

**What it writes.** One `CLAIM#<sha256(T)>` item through the write service, as the system (`make_claim`), with its
audit row on the household's chain: the member's id, the claim's first 8 hex and when it ends, never the token or the
address. T is 32 random bytes (`identity/secrets.py`'s `new_token`), kept nowhere in clear: it is in the link the
command prints once, `https://local.dashboard-dev.mypaisapp.com/claim#t=<T>` on the laptop or
`https://dashboard-dev.mypaisapp.com/claim#t=<T>` on dev, in a fragment no server ever sees [S5]. The address is kept,
normalised, only until the link is used, so the api can check the Google account it is used with [S9]."""

import re
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import datetime
from typing import Final

from mypaisa_agent.domain.identity import CLAIM_FOR, Claim, normal_email
from mypaisa_agent.domain.members import MemberStatus, Role
from mypaisa_agent.domain.system import SystemActor
from mypaisa_agent.identity.secrets import new_token, token_hash
from mypaisa_agent.repositories.records import Clock, MemberRepository
from mypaisa_agent.seed.errors import SeedRefusedError
from mypaisa_agent.seed.guards import (
    CLAUDE_MARKS,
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
from mypaisa_agent.services.records import RecordWriteService

# The page a claim link opens, per target (§3.2 step 2, §6.3): the laptop's HTTPS host, or dev's dashboard.
WEB_ORIGINS: Final[Mapping[Target, str]] = {
    "local": "https://local.dashboard-dev.mypaisapp.com",
    "dev": "https://dashboard-dev.mypaisapp.com",
}
CLAIM_PATH: Final = "/claim"
KEY: Final = "seed:claim"
HASH_IN_KEY: Final = 16  # the idempotency key names the claim by the first 16 hex of its hash, never T
_MEMBER: Final = re.compile(r'[!"$-~]{1,128}')  # a member id, as domain/members.py's ID_PATTERN


class ClaimRefusedError(SeedRefusedError):
    """A claim link this command will not make: who is asking, the target, or the member. Nothing is written."""


@dataclass(frozen=True, slots=True)
class ClaimTarget:
    """Where a claim is written: as `guards.py`'s `SeedTarget`, with no figure file."""

    target: Target
    table: str
    endpoint: str | None
    region: str
    portfolio: str

    @property
    def origin(self) -> str:
        return WEB_ORIGINS[self.target]


@dataclass(frozen=True, slots=True)
class ClaimPorts:
    """The write service, the members it checks and its clock: built by `wiring.connect_claim`, or a test's fakes."""

    service: RecordWriteService
    members: MemberRepository
    clock: Clock


@dataclass(frozen=True, slots=True)
class MadeClaim:
    """A claim made: the link to print once (T is in it, and nowhere else), its member and when it ends."""

    link: str
    member_id: str
    expires_at: datetime


def refuse_unless_the_owners_hand(env: Mapping[str, str], *, interactive: bool) -> None:
    """A `ClaimRefusedError` inside Claude Code or its agents, or from anything but an interactive terminal [S9]."""
    if any(env.get(mark) for mark in CLAUDE_MARKS):
        msg = "a claim link is the owner's to make: refused inside Claude Code and its agents"
        raise ClaimRefusedError(msg)
    if not interactive:
        msg = "a claim link is made only from an interactive terminal"
        raise ClaimRefusedError(msg)


def resolve_claim_target(target: str, *, table: str | None, portfolio: str, env: Mapping[str, str]) -> ClaimTarget:
    """The claim's target, by the seed's own guards (`guards.py`), or a `ClaimRefusedError` naming the one that
    refused it."""
    environment = env.get("MYPAISA_ENVIRONMENT", "local")
    if target == "prod" or environment == "prod" or "prod" in (table or ""):
        msg = "prod is never written from here: its data comes only through the app (aws-changes)"
        raise ClaimRefusedError(msg)
    if target not in {"local", "dev"}:
        msg = "--target is local or dev"
        raise ClaimRefusedError(msg)
    if environment != target:
        msg = f"MYPAISA_ENVIRONMENT is not {target}"
        raise ClaimRefusedError(msg)
    if PORTFOLIO.fullmatch(portfolio) is None:
        msg = "--portfolio is an id of 1 to 96 printable characters, no space and no '#'"
        raise ClaimRefusedError(msg)
    if env.get("MYPAISA_SEED_ENTRY") != ENTRY:
        msg = "make a claim link through scripts/seed.sh claim local|dev"
        raise ClaimRefusedError(msg)
    if target == "local":
        return _local(table=table, portfolio=portfolio, env=env)
    return _dev(table=table, portfolio=portfolio, env=env)


def _local(*, table: str | None, portfolio: str, env: Mapping[str, str]) -> ClaimTarget:
    endpoint = env.get("MYPAISA_DYNAMODB_ENDPOINT")
    if endpoint is None or not is_loopback(endpoint):
        msg = "local writes only to DynamoDB Local on this machine: MYPAISA_DYNAMODB_ENDPOINT is its address"
        raise ClaimRefusedError(msg)
    name = table or LOCAL_TABLE
    if LOCAL_TABLES.fullmatch(name) is None:
        msg = "a local table is mypaisa-local-* or mypaisa-test-*"
        raise ClaimRefusedError(msg)
    return ClaimTarget(target="local", table=name, endpoint=endpoint, region=REGION, portfolio=portfolio)


def _dev(*, table: str | None, portfolio: str, env: Mapping[str, str]) -> ClaimTarget:
    for name in ENDPOINT_VARIABLES:
        if name in env:
            msg = f"dev writes to AWS's own DynamoDB: unset {name}"
            raise ClaimRefusedError(msg)
    if table is not None:
        msg = f"dev's table is {DEV_TABLE}, and --table is refused"
        raise ClaimRefusedError(msg)
    return ClaimTarget(target="dev", table=DEV_TABLE, endpoint=None, region=REGION, portfolio=portfolio)


async def make_claim(  # noqa: PLR0913 - the ports, then the claim's own parts, keyword-only
    ports: ClaimPorts,
    *,
    portfolio_id: str,
    member_id: str,
    email: str,
    origin: str,
    token: str | None = None,
) -> MadeClaim:
    """Make one claim link for `member_id`, as the system, with its audit row, and return the link to print once.
    `token` is for a test alone; the command always makes a fresh one. A `ClaimRefusedError` before anything is
    written: an id no member can have, an address that is not one, a member the household does not hold, one not
    active or linked already, or any member but the owner while the owner has no Google account linked."""
    if _MEMBER.fullmatch(member_id) is None:
        msg = "a member id is 1 to 128 printable characters, no space and no '#'"
        raise ClaimRefusedError(msg)
    try:
        address = normal_email(email)
    except ValueError:
        msg = "that is not one email address"
        raise ClaimRefusedError(msg) from None
    household = await ports.members.all(portfolio_id)
    member = next((m for m in household if m.member_id == member_id), None)
    if member is None:
        msg = f"household {portfolio_id} has no member {member_id}"
        raise ClaimRefusedError(msg)
    owner = next((m for m in household if m.role is Role.OWNER), None)
    if owner is None:
        msg = f"household {portfolio_id} has no owner to bind first"
        raise ClaimRefusedError(msg)
    if member.member_id != owner.member_id and owner.google_sub is None:
        msg = (
            f"the owner binds himself first: make {owner.member_id}'s claim link and sign in with it, then the others'"
        )
        raise ClaimRefusedError(msg)
    if member.status is not MemberStatus.ACTIVE:
        msg = f"member {member_id} is {member.status.value}: a claim link is for an active member"
        raise ClaimRefusedError(msg)
    if member.linked:
        msg = f"member {member_id} is linked to an account already"
        raise ClaimRefusedError(msg)
    system = SystemActor(portfolio_id=portfolio_id)
    t = token or new_token()
    now = ports.clock.now()
    claim = Claim(
        token_hash=token_hash(t),
        portfolio_id=portfolio_id,
        member_id=member_id,
        email=address,
        created_by=system.actor_id,
        created_at=now,
        expires_at=now + CLAIM_FOR,
    )
    await ports.service.make_claim(system, claim, f"{KEY}:{claim.token_hash[:HASH_IN_KEY]}")
    return MadeClaim(link=f"{origin}{CLAIM_PATH}#t={t}", member_id=member_id, expires_at=claim.expires_at)
