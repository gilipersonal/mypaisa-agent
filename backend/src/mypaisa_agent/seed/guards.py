"""The seed's guards (MA-110, `.claude/rules/aws-changes.md`): which target, table, endpoint and file a run may use.
Every one runs before a client is made, and before the figure file is read; a refusal is a `SeedRefusedError` and the
command's exit 2. They read the environment they are given and the file system's paths, nothing else.

- **Both targets.** Only `local` and `dev`: prod is never seeded, as a target, as `MYPAISA_ENVIRONMENT`, or in a
  table's name. `MYPAISA_ENVIRONMENT` (`local` when unset) must be the target. The run comes through `scripts/seed.sh`
  (`MYPAISA_SEED_ENTRY=seed.sh`), which catches a module run by mistake; it is not a security boundary, IAM is.
- **local.** `MYPAISA_DYNAMODB_ENDPOINT` is required and on this machine (`localhost` or a loopback address), and the
  table is `mypaisa-local-core` or a `mypaisa-local-*` or `mypaisa-test-*` one. The client sends a dummy key pair, so
  a real profile's keys go nowhere (`wiring.py`).
- **dev.** AWS's own DynamoDB in us-east-1: no endpoint set (`MYPAISA_DYNAMODB_ENDPOINT`, nor AWS's own
  `AWS_ENDPOINT_URL` or `AWS_ENDPOINT_URL_DYNAMODB`, R1-f7), the table `mypaisa-dev-core` and no other. The file is
  household-v5 in a git checkout, or since MA-431 the owner's own figures (Arun, 16 Dec 2026: "Dev, change the rule"),
  §17.1, aws-changes. Once the client is made, `wiring.connect` refuses it unless it talks to `AWS_DYNAMODB` in
  us-east-1, whatever an AWS config file says (an `endpoint_url` in a profile, say), before it reads or writes anything.
- **The owner's figures.** A file other than a checkout's household-v5 is refused under Claude Code and its agents
  (`CLAUDECODE` or `CLAUDE_CODE_ENTRYPOINT` set), as `stack.sh`'s `--owner` is; a dry run, which `seed.sh` never
  makes, reads household-v5 alone. `seed.sh` takes it only from an interactive terminal.
- **Replace** (MA-431): emptying the table before the load is dev's alone, and the owner's alone: refused for local,
  under Claude Code and its agents, and in a dry run, whichever file is loaded.
- **Keep** (MA-148, `keep.py`): a file kept with a record, through the same targets' guards, and the file store's: on
  local the S3 stand-in at `MYPAISA_S3_ENDPOINT` on loopback and a `mypaisa-local-*` bucket
  (`MYPAISA_DOCUMENTS_BUCKET_NAME`); on dev AWS's own S3, no S3 endpoint set, and the bucket `mypaisa-dev-documents`
  and no other. Whose hand may keep one is `keep.py`'s."""

import ipaddress
import re
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit

from mypaisa_agent.seed.errors import SeedRefusedError

type Target = Literal["local", "dev"]

REGION = "us-east-1"
ENTRY = "seed.sh"
LOCAL_TABLE = "mypaisa-local-core"
DEV_TABLE = "mypaisa-dev-core"
LOCAL_TABLES = re.compile(r"mypaisa-(local|test)-[a-z0-9-]{1,48}")
PORTFOLIO = re.compile(r'[!"$-~]{1,96}')  # an id, as ID_PATTERN, short enough for every key made from it
V5_PATH = ("docs", "design", "figures", "household-v5.json")
CLAUDE_MARKS = ("CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT")
AWS_DYNAMODB = f"https://dynamodb.{REGION}.amazonaws.com"  # dev's one endpoint: AWS's own DynamoDB in us-east-1
ENDPOINT_VARIABLES = ("MYPAISA_DYNAMODB_ENDPOINT", "AWS_ENDPOINT_URL", "AWS_ENDPOINT_URL_DYNAMODB")


@dataclass(frozen=True, slots=True)
class SeedTarget:
    """Where one run writes, and from which file: resolved by `resolve_target`, read by `wiring.connect`."""

    target: Target
    table: str
    endpoint: str | None
    region: str
    portfolio: str
    file: Path
    replace: bool = False


def is_checkout_v5(file: Path) -> bool:
    """Whether `file` is `docs/design/figures/household-v5.json` in a git checkout (a worktree's `.git` is a file)."""
    try:
        resolved = file.resolve(strict=True)
    except OSError:
        return False
    if resolved.parts[-len(V5_PATH) :] != V5_PATH or not resolved.is_file():
        return False
    return (resolved.parents[len(V5_PATH) - 1] / ".git").exists()


def is_loopback(endpoint: str) -> bool:
    """An http(s) endpoint on this machine: `localhost`, or an address that is loopback. `localhost.evil.example` and
    `10.0.0.5` are not."""
    parts = urlsplit(endpoint)
    host = parts.hostname
    if parts.scheme not in {"http", "https"} or host is None:
        return False
    if host == "localhost":
        return True
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


def resolve_target(  # noqa: PLR0913 - the command's own options, keyword-only
    target: str,
    *,
    file: Path,
    table: str | None,
    portfolio: str,
    env: Mapping[str, str],
    dry_run: bool = False,
    replace: bool = False,
) -> SeedTarget:
    """The run's target, or a `SeedRefusedError` saying which guard refused it. `replace` empties dev's table first
    (MA-431)."""
    environment = env.get("MYPAISA_ENVIRONMENT", "local")
    if target == "prod" or environment == "prod" or "prod" in (table or ""):
        msg = "prod is never seeded: its data comes only through the app (aws-changes)"
        raise SeedRefusedError(msg)
    if target not in {"local", "dev"}:
        msg = "--target is local or dev"
        raise SeedRefusedError(msg)
    if environment != target:
        msg = f"MYPAISA_ENVIRONMENT is not {target}"
        raise SeedRefusedError(msg)
    if PORTFOLIO.fullmatch(portfolio) is None:
        msg = "--portfolio is an id of 1 to 96 printable characters, no space and no '#'"
        raise SeedRefusedError(msg)
    v5 = is_checkout_v5(file)
    if not v5 and (dry_run or any(env.get(mark) for mark in CLAUDE_MARKS)):
        msg = "only household-v5 in a git checkout is read here: the owner's figures are his alone (seed --owner)"
        raise SeedRefusedError(msg)
    if replace and (target != "dev" or dry_run or any(env.get(mark) for mark in CLAUDE_MARKS)):
        msg = "--replace empties dev's table, the owner's alone: never local, a dry run or inside Claude Code"
        raise SeedRefusedError(msg)
    if not dry_run and env.get("MYPAISA_SEED_ENTRY") != ENTRY:
        msg = "run the seed through scripts/seed.sh local|dev"
        raise SeedRefusedError(msg)
    if target == "local":
        return _local(file=file, table=table, portfolio=portfolio, env=env, dry_run=dry_run)
    return _dev(file=file, table=table, portfolio=portfolio, env=env, replace=replace)


def _local(*, file: Path, table: str | None, portfolio: str, env: Mapping[str, str], dry_run: bool) -> SeedTarget:
    endpoint = env.get("MYPAISA_DYNAMODB_ENDPOINT")
    if endpoint is None and not dry_run:
        msg = "local needs MYPAISA_DYNAMODB_ENDPOINT, DynamoDB Local's address (stack.sh seed sets it)"
        raise SeedRefusedError(msg)
    if endpoint is not None and not is_loopback(endpoint):
        msg = "MYPAISA_DYNAMODB_ENDPOINT is not on this machine: local writes only to DynamoDB Local on loopback"
        raise SeedRefusedError(msg)
    name = table or LOCAL_TABLE
    if LOCAL_TABLES.fullmatch(name) is None:
        msg = "a local table is mypaisa-local-* or mypaisa-test-*"
        raise SeedRefusedError(msg)
    return SeedTarget(target="local", table=name, endpoint=endpoint, region=REGION, portfolio=portfolio, file=file)


def _dev(*, file: Path, table: str | None, portfolio: str, env: Mapping[str, str], replace: bool) -> SeedTarget:
    for name in ENDPOINT_VARIABLES:
        if name in env:
            msg = f"dev writes to AWS's own DynamoDB: unset {name}"
            raise SeedRefusedError(msg)
    if table is not None:
        msg = f"dev's table is {DEV_TABLE}, and --table is refused"
        raise SeedRefusedError(msg)
    return SeedTarget(
        target="dev", table=DEV_TABLE, endpoint=None, region=REGION, portfolio=portfolio, file=file, replace=replace
    )


# ---------- keep (MA-148) ----------

LOCAL_BUCKETS = re.compile(r"mypaisa-local-[a-z0-9-]{1,48}")
DEV_BUCKET = "mypaisa-dev-documents"
S3_ENDPOINT_VARIABLES = ("MYPAISA_S3_ENDPOINT", "AWS_ENDPOINT_URL", "AWS_ENDPOINT_URL_S3")


@dataclass(frozen=True, slots=True)
class KeepTarget:
    """Where one keep writes: the table, as a seed's, and the file store's endpoint and bucket. Read by
    `wiring.connect_keep`."""

    target: Target
    table: str
    endpoint: str | None
    region: str
    portfolio: str
    s3_endpoint: str | None
    bucket: str


def resolve_keep_target(target: str, *, table: str | None, portfolio: str, env: Mapping[str, str]) -> KeepTarget:
    """The keep's target, by the seed's own guards and the file store's, or a `SeedRefusedError` naming the one that
    refused it. Nothing is read or written before it."""
    environment = env.get("MYPAISA_ENVIRONMENT", "local")
    if target == "prod" or environment == "prod" or "prod" in (table or ""):
        msg = "prod is never written from here: its files come only through the app (aws-changes)"
        raise SeedRefusedError(msg)
    if target not in {"local", "dev"}:
        msg = "--target is local or dev"
        raise SeedRefusedError(msg)
    if environment != target:
        msg = f"MYPAISA_ENVIRONMENT is not {target}"
        raise SeedRefusedError(msg)
    if PORTFOLIO.fullmatch(portfolio) is None:
        msg = "--portfolio is an id of 1 to 96 printable characters, no space and no '#'"
        raise SeedRefusedError(msg)
    if env.get("MYPAISA_SEED_ENTRY") != ENTRY:
        msg = "keep a file through scripts/seed.sh keep local|dev"
        raise SeedRefusedError(msg)
    bucket = env.get("MYPAISA_DOCUMENTS_BUCKET_NAME")
    if target == "local":
        return _keep_local(table=table, portfolio=portfolio, env=env, bucket=bucket)
    return _keep_dev(table=table, portfolio=portfolio, env=env, bucket=bucket)


def _keep_local(*, table: str | None, portfolio: str, env: Mapping[str, str], bucket: str | None) -> KeepTarget:
    endpoint = env.get("MYPAISA_DYNAMODB_ENDPOINT")
    if endpoint is None or not is_loopback(endpoint):
        msg = "local writes only to DynamoDB Local on this machine: MYPAISA_DYNAMODB_ENDPOINT is its address"
        raise SeedRefusedError(msg)
    s3 = env.get("MYPAISA_S3_ENDPOINT")
    if s3 is None or not is_loopback(s3):
        msg = "local keeps files only in the S3 stand-in on this machine: MYPAISA_S3_ENDPOINT is its address"
        raise SeedRefusedError(msg)
    name = table or LOCAL_TABLE
    if LOCAL_TABLES.fullmatch(name) is None:
        msg = "a local table is mypaisa-local-* or mypaisa-test-*"
        raise SeedRefusedError(msg)
    if bucket is None or LOCAL_BUCKETS.fullmatch(bucket) is None:
        msg = "local keeps files in a mypaisa-local-* bucket: MYPAISA_DOCUMENTS_BUCKET_NAME names it"
        raise SeedRefusedError(msg)
    return KeepTarget(
        target="local",
        table=name,
        endpoint=endpoint,
        region=REGION,
        portfolio=portfolio,
        s3_endpoint=s3,
        bucket=bucket,
    )


def _keep_dev(*, table: str | None, portfolio: str, env: Mapping[str, str], bucket: str | None) -> KeepTarget:
    for name in (*ENDPOINT_VARIABLES, *S3_ENDPOINT_VARIABLES):
        if name in env:
            msg = f"dev writes to AWS's own DynamoDB and S3: unset {name}"
            raise SeedRefusedError(msg)
    if table is not None:
        msg = f"dev's table is {DEV_TABLE}, and --table is refused"
        raise SeedRefusedError(msg)
    if bucket is not None and bucket != DEV_BUCKET:
        msg = f"dev's files are kept in {DEV_BUCKET} and no other bucket"
        raise SeedRefusedError(msg)
    return KeepTarget(
        target="dev",
        table=DEV_TABLE,
        endpoint=None,
        region=REGION,
        portfolio=portfolio,
        s3_endpoint=None,
        bucket=DEV_BUCKET,
    )
