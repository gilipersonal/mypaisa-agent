"""The seed's command (MA-110): `python -m mypaisa_agent.seed --target local|dev --file PATH [--table NAME]
[--portfolio ID] [--dry-run]`, run through `scripts/seed.sh`.

It resolves and checks the target (`guards.py`, exit 2 on a refusal or a usage error, with nothing read or written),
reads and plans the whole file (exit 1 if it is refused, with nothing written), then connects (exit 2 if a dev client
would not reach AWS's own DynamoDB in us-east-1; exit 1 if the endpoint does not answer, dev has no credentials, or
there is no table; nothing written) and writes what is missing (`run.py`; exit 1 on a conflict with what is stored or a
failed check after writing). `--dry-run` plans household-v5 and prints its counts, connecting to nothing; the rates are
named by their key and the currencies they hold (MA-388), never their values.

Its output is counts, ids and keys, never a figure, a name or anything else read from the file: one summary line and
one "left out:" line on stdout, and each fault on its own line on stderr."""

import argparse
import asyncio
import os
import sys
from collections.abc import Mapping, Sequence
from pathlib import Path
from zoneinfo import ZoneInfo

from mypaisa_agent.core.errors import MyPaisaError
from mypaisa_agent.domain.rates import CURRENCY_ORDER
from mypaisa_agent.repositories.system import SystemClock
from mypaisa_agent.seed.catalogue import load_catalogue
from mypaisa_agent.seed.errors import (
    NoTableError,
    SeedConflictError,
    SeedFileError,
    SeedRefusedError,
    SeedVerifyError,
    UnreachableError,
)
from mypaisa_agent.seed.figures import read_figures
from mypaisa_agent.seed.guards import SeedTarget, resolve_target
from mypaisa_agent.seed.plan import SeedPlan, build_plan
from mypaisa_agent.seed.run import SeedReport, seed
from mypaisa_agent.seed.wiring import connect

LONDON = ZoneInfo("Europe/London")  # the household's day (lesson 58)
ITEMS = ("household", "rates", "kinds", "members", "records", "events")
EXIT_REFUSED = 2


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m mypaisa_agent.seed",
        description="Seed a household from a household-v5 figure set, through the write service (MA-110). "
        "Run it through scripts/seed.sh local|dev.",
    )
    parser.add_argument("--target", required=True, help="local (DynamoDB Local) or dev; prod is never seeded")
    parser.add_argument("--file", required=True, type=Path, help="the household-v5 figure set")
    parser.add_argument("--table", help="local only: a mypaisa-local-* or mypaisa-test-* table")
    parser.add_argument("--portfolio", default="household", help="the household's id (default: household)")
    parser.add_argument("--dry-run", action="store_true", help="plan household-v5 and print its counts; write nothing")
    return parser


def _err(line: str) -> None:
    print(line, file=sys.stderr)  # noqa: T201 - the command's own output


def _out(line: str) -> None:
    print(line)  # noqa: T201 - the command's own output


def _left_out(left: Mapping[str, int]) -> str:
    return "left out: " + ("; ".join(f"{path} {n}" for path, n in left.items()) or "nothing")


def _planned(plan: SeedPlan, target: str) -> str:
    c = plan.counts()
    rates = f"{_rates_key(plan)}: {' '.join(CURRENCY_ORDER)}"
    return (
        f"seed plan for {target} (dry run, nothing written): household {c['household']}, "
        f"rates {c['rates']} ({rates}), kinds {c['kinds']}, "
        f"members {c['members']}, records {c['records']}, events {c['events']} ({c['records']} openings, "
        f"{c['appended']} appended)"
    )


def _rates_key(plan: SeedPlan) -> str:
    """The key the plan's rates are written under, as `registry/keys.py` names it (`fx_sk`): `FX#<day>`."""
    return f"FX#{plan.rates.day.isoformat()}"


def _seeded(report: SeedReport, target: str, table: str) -> str:
    parts = [f"{item} {report.written[item]} written, {report.found[item]} found" for item in ITEMS]
    return f"seed {target} {table}: " + "; ".join(parts) + f"; {report.verified} records verified"


def main(argv: Sequence[str] | None = None, env: Mapping[str, str] | None = None) -> int:
    """Run the seed; the exit code: 0 seeded (or nothing left to do), 1 refused or failed, 2 a guard or usage."""
    environ: Mapping[str, str] = os.environ if env is None else env
    try:
        args = _parser().parse_args(argv)
    except SystemExit as e:  # argparse's own exit: 0 for --help, 2 for a usage error
        return e.code if isinstance(e.code, int) else EXIT_REFUSED
    try:
        target = resolve_target(
            args.target, file=args.file, table=args.table, portfolio=args.portfolio, env=environ, dry_run=args.dry_run
        )
    except SeedRefusedError as e:
        _err(f"seed: refused: {e}")
        return EXIT_REFUSED
    try:
        today = SystemClock().now().astimezone(LONDON).date()
        plan = build_plan(read_figures(target.file), load_catalogue(), portfolio_id=target.portfolio, real_today=today)
    except SeedFileError as e:
        _err(f"seed: {e}; nothing written")
        for fault in e.faults:
            _err(f"  {fault}")
        return 1
    if args.dry_run:
        _out(_planned(plan, target.target))
        _out(_left_out(plan.left_out))
        return 0
    return _write(plan, target)


def _write(plan: SeedPlan, target: SeedTarget) -> int:
    """Connect to the target and write the plan: the command's exit code, as `main` says."""
    try:
        ports = connect(target)
    except SeedRefusedError as e:
        _err(f"seed: refused: {e}")
        return EXIT_REFUSED
    except (NoTableError, UnreachableError) as e:
        _err(f"seed: {type(e).__name__}: {e}")
        return 1
    try:
        report = asyncio.run(seed(plan, ports))
    except (SeedConflictError, SeedVerifyError, MyPaisaError) as e:
        _err(f"seed: {type(e).__name__}: {e}")
        return 1
    _out(_seeded(report, target.target, target.table))
    _out(_left_out(report.left_out))
    return 0
