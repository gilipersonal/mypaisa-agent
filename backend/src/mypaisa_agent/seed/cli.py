"""The seed's command (MA-110): `python -m mypaisa_agent.seed --target local|dev --file PATH [--table NAME]
[--portfolio ID] [--dry-run] [--replace]`, run through `scripts/seed.sh`.

It resolves and checks the target (`guards.py`, exit 2 on a refusal or a usage error, with nothing read or written),
reads and plans the whole file (exit 1 if it is refused, with nothing written), then connects (exit 2 if a dev client
would not reach AWS's own DynamoDB in us-east-1; exit 1 if the endpoint does not answer, dev has no credentials, or
there is no table; nothing written) and writes what is missing (`run.py`; exit 1 on a conflict with what is stored or a
failed check after writing). `--replace` (MA-431, dev only, the owner's alone) empties dev's table once the file is
planned and the client checked, then seeds it, and says how many items it deleted. `--dry-run` plans household-v5 and
prints its counts, connecting to nothing; the rates are named by their key and the currencies they hold (MA-388),
never their values.

Its output is counts, ids and keys, never a figure, a name or anything else read from the file: one summary line and
one "left out:" line on stdout, and each fault on its own line on stderr.

The household it writes says what it was seeded from (MA-417): `household-v5` when the file is the checkout's own
household-v5, `owner` for any other file (`run.py`), so a copy of household-v5 is never taken for it.

`python -m mypaisa_agent.seed claim --target local|dev --member ID --email ADDRESS [--table NAME] [--portfolio ID]`
makes one claim link (MA-416, `claim.py`), run through `scripts/seed.sh claim`: exit 2 on a refusal (inside Claude
Code, from no terminal, a guard, the member, the owner not yet bound), with nothing written; 1 when the table or the
endpoint is not there, or the write fails. It prints the link once on stdout, with the member's id and when the link
ends; never the address.

`python -m mypaisa_agent.seed keep --target local|dev --record ID --file PATH [--member ID] [--caption TEXT] [--table
NAME] [--portfolio ID]` keeps one file with a record (MA-148, `keep.py`), run through `scripts/seed.sh keep`: exit 2 on
a refusal (dev from anything but the owner's hand, a guard, the owner's household without his hand, the member), with
nothing written; 1 when the file cannot be read, is refused (not a photo or a PDF, over 20 MB), the record, table,
bucket or endpoint is not there, or the write fails. It prints the document's id, its record, its type and its size,
never the file's name.

`python -m mypaisa_agent.seed link --target local|dev --record ID --file SOURCES.json [--table NAME] [--portfolio ID]`
says which of the record's figures its kept files gave (MA-463, `link.py`), run through `scripts/seed.sh link`, with
keep's guards and exits. It prints the record's id and counts, never a day, an amount or a file's name.

`python -m mypaisa_agent.seed upgrade --target local|dev [--write] [--table NAME] [--portfolio ID]` gives a household
the catalogue's missing kind versions and moves its properties to the newest (MA-503, `upgrade.py`), run through
`scripts/seed.sh upgrade`, with link's refusals: exit 2 on one, with nothing written; 1 when the table or the endpoint
is not there, a kind is stored differently, or a write fails, and then a second run does what is left. Without `--write`
it says what it would do. It prints ids, versions and counts."""

import argparse
import asyncio
import os
import sys
from collections.abc import Mapping, Sequence
from pathlib import Path
from zoneinfo import ZoneInfo

from mypaisa_agent.core.errors import MyPaisaError
from mypaisa_agent.domain.documents import MAX_BYTES
from mypaisa_agent.domain.household import SeededFrom
from mypaisa_agent.domain.rates import CURRENCY_ORDER
from mypaisa_agent.repositories.system import SystemClock
from mypaisa_agent.seed.catalogue import load_catalogue
from mypaisa_agent.seed.claim import MadeClaim, make_claim, refuse_unless_the_owners_hand, resolve_claim_target
from mypaisa_agent.seed.errors import (
    NoTableError,
    SeedConflictError,
    SeedFileError,
    SeedRefusedError,
    SeedVerifyError,
    UnreachableError,
)
from mypaisa_agent.seed.figures import read_figures
from mypaisa_agent.seed.guards import SeedTarget, is_checkout_v5, resolve_keep_target, resolve_target
from mypaisa_agent.seed.keep import KeptFile, keep_file, owners_hand
from mypaisa_agent.seed.keep import refuse_unless_the_owners_hand as keep_needs_the_owner
from mypaisa_agent.seed.link import link_sources, read_sources
from mypaisa_agent.seed.plan import SeedPlan, build_plan
from mypaisa_agent.seed.run import SeedReport, seed
from mypaisa_agent.seed.upgrade import Upgraded, resolve_upgrade_target, upgrade
from mypaisa_agent.seed.upgrade import refuse_unless_the_owners_hand as upgrade_needs_the_owner
from mypaisa_agent.seed.wiring import connect, connect_claim, connect_keep, empty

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
    parser.add_argument("--replace", action="store_true", help="dev only: empty its table first (MA-431)")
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


def main(
    argv: Sequence[str] | None = None, env: Mapping[str, str] | None = None, *, interactive: bool | None = None
) -> int:
    """Run the seed, or the command named first (`claim`, `keep`, `link`, `upgrade`); the exit code: 0 seeded (or
    nothing left to do) or the command done, 1 refused or failed, 2 a guard or usage. `interactive` is whether stdin and
    stdout are a terminal (a claim's test); unset, they are looked at."""
    environ: Mapping[str, str] = os.environ if env is None else env
    args_given = list(sys.argv[1:] if argv is None else argv)
    if args_given[:1] in (["claim"], ["keep"], ["link"], ["upgrade"]):
        here = sys.stdin.isatty() and sys.stdout.isatty() if interactive is None else interactive
        run = {"claim": _claim, "keep": _keep, "link": _link, "upgrade": _upgrade}[args_given[0]]
        return run(args_given[1:], environ, interactive=here)
    try:
        args = _parser().parse_args(argv)
    except SystemExit as e:  # argparse's own exit: 0 for --help, 2 for a usage error
        return e.code if isinstance(e.code, int) else EXIT_REFUSED
    try:
        target = resolve_target(
            args.target,
            file=args.file,
            table=args.table,
            portfolio=args.portfolio,
            env=environ,
            dry_run=args.dry_run,
            replace=args.replace,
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


def seeded_from(target: SeedTarget) -> SeededFrom:
    """The household's marker (MA-417): household-v5 for the checkout's own file, the owner's for any other."""
    return SeededFrom.HOUSEHOLD_V5 if is_checkout_v5(target.file) else SeededFrom.OWNER


def _write(plan: SeedPlan, target: SeedTarget) -> int:
    """Connect to the target and write the plan: the command's exit code, as `main` says."""
    try:
        ports = connect(target)
        if target.replace:
            _out(f"emptied {target.table}: {empty(target, replace=True)} items deleted")
    except SeedRefusedError as e:
        _err(f"seed: refused: {e}")
        return EXIT_REFUSED
    except (NoTableError, UnreachableError) as e:
        _err(f"seed: {type(e).__name__}: {e}")
        return 1
    try:
        report = asyncio.run(seed(plan, ports, seeded_from=seeded_from(target)))
    except (SeedConflictError, SeedVerifyError, MyPaisaError) as e:
        _err(f"seed: {type(e).__name__}: {e}")
        return 1
    _out(_seeded(report, target.target, target.table))
    _out(_left_out(report.left_out))
    return 0


# ---------- claim links (MA-416) ----------


def _claim_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m mypaisa_agent.seed claim",
        description="Make one claim link for a member, as the system (MA-416). Run it through scripts/seed.sh claim.",
    )
    parser.add_argument("--target", required=True, help="local (DynamoDB Local) or dev; prod is never written")
    parser.add_argument("--member", required=True, help="the member's id")
    parser.add_argument("--email", required=True, help="the Google address the link is made for")
    parser.add_argument("--table", help="local only: a mypaisa-local-* or mypaisa-test-* table")
    parser.add_argument("--portfolio", default="household", help="the household's id (default: household)")
    return parser


def _claim(argv: Sequence[str], environ: Mapping[str, str], *, interactive: bool) -> int:
    """Make one claim link: refused before anything is parsed, read or written inside Claude Code or with no terminal,
    then by the target's guards, then by the member; the link printed once."""
    try:
        refuse_unless_the_owners_hand(environ, interactive=interactive)
        args = _claim_parser().parse_args(argv)
        target = resolve_claim_target(args.target, table=args.table, portfolio=args.portfolio, env=environ)
        ports = connect_claim(target)
        made = asyncio.run(
            make_claim(
                ports, portfolio_id=target.portfolio, member_id=args.member, email=args.email, origin=target.origin
            )
        )
    except SystemExit as e:  # argparse's own exit: 0 for --help, 2 for a usage error
        return e.code if isinstance(e.code, int) else EXIT_REFUSED
    except SeedRefusedError as e:  # a claim's own refusals among them: nothing was written
        _err(f"seed claim: refused: {e}; nothing written")
        return EXIT_REFUSED
    except (NoTableError, UnreachableError, MyPaisaError) as e:
        _err(f"seed claim: {type(e).__name__}: {e}")
        return 1
    _out(_made(made, target.table))
    _out(made.link)
    return 0


def _made(made: MadeClaim, table: str) -> str:
    until = made.expires_at.astimezone(LONDON).strftime("%H:%M on %d %b %Y")
    return (
        f"claim link for member {made.member_id} in {table}, single use, until {until} London time. "
        "Open it in their own browser profile; it is shown once:"
    )


# ---------- keeping a file (MA-148) ----------


def _keep_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m mypaisa_agent.seed keep",
        description="Keep one file with a record, as the system (MA-148). Run it through scripts/seed.sh keep.",
    )
    parser.add_argument("--target", required=True, help="local (DynamoDB Local and the S3 stand-in) or dev")
    parser.add_argument("--record", required=True, help="the record's id")
    parser.add_argument("--file", required=True, type=Path, help="the photo or PDF")
    parser.add_argument("--member", help="who sent it (default: the household's owner)")
    parser.add_argument("--caption", help="a few words shown with it on the record's sheet")
    parser.add_argument("--table", help="local only: a mypaisa-local-* or mypaisa-test-* table")
    parser.add_argument("--portfolio", default="household", help="the household's id (default: household)")
    return parser


def _link_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m mypaisa_agent.seed link",
        description="Say which of a record's figures its kept files gave (MA-463), through scripts/seed.sh link.",
    )
    parser.add_argument("--target", required=True, help="local (DynamoDB Local and the S3 stand-in) or dev")
    parser.add_argument("--record", required=True, help="the record's id")
    parser.add_argument("--file", required=True, type=Path, help="the sources, as JSON")
    parser.add_argument("--table", help="local only: a mypaisa-local-* or mypaisa-test-* table")
    parser.add_argument("--portfolio", default="household", help="the household's id (default: household)")
    return parser


def _link(argv: Sequence[str], environ: Mapping[str, str], *, interactive: bool) -> int:
    """Tie a record's figures to the files that gave them: keep's guards, then every figure matched before a write."""
    try:
        args = _link_parser().parse_args(argv)
        keep_needs_the_owner(args.target, environ, interactive=interactive)
        target = resolve_keep_target(args.target, table=args.table, portfolio=args.portfolio, env=environ)
        figures = read_sources(read_file(args.file))
        done = asyncio.run(
            link_sources(
                connect_keep(target),
                portfolio_id=target.portfolio,
                record_id=args.record,
                figures=figures,
                hand=owners_hand(environ, interactive=interactive),
            )
        )
    except SystemExit as e:  # argparse's own exit: 0 for --help, 2 for a usage error
        return e.code if isinstance(e.code, int) else EXIT_REFUSED
    except SeedRefusedError as e:
        _err(f"seed link: refused: {e}; nothing written")
        return EXIT_REFUSED
    except OSError as e:  # the file cannot be read: its name and the OS's words stay out of the output
        _err(f"seed link: the sources file cannot be read ({type(e).__name__}); nothing written")
        return 1
    except (NoTableError, UnreachableError, MyPaisaError) as e:
        _err(f"seed link: {type(e).__name__}: {e}")
        return 1
    _out(
        f"linked record {args.record} in {target.table}: {done.figures} figures from {done.files} files; "
        f"{done.new} new links, {done.files - done.new} already there"
    )
    return 0


def read_file(file: Path) -> bytes:
    """The file's bytes, at most one past the cap, so a larger file is refused by the service and never read whole."""
    with file.open("rb") as handle:
        return handle.read(MAX_BYTES + 1)


def _keep(argv: Sequence[str], environ: Mapping[str, str], *, interactive: bool) -> int:
    """Keep one file: dev refused before anything is read but from the owner's hand, then the target's guards, then
    the household and the member; the document's id printed."""
    try:
        args = _keep_parser().parse_args(argv)
        keep_needs_the_owner(args.target, environ, interactive=interactive)
        target = resolve_keep_target(args.target, table=args.table, portfolio=args.portfolio, env=environ)
        content = read_file(args.file)
        ports = connect_keep(target)
        kept = asyncio.run(
            keep_file(
                ports,
                portfolio_id=target.portfolio,
                record_id=args.record,
                content=content,
                name=args.file.name,
                member_id=args.member,
                caption=args.caption,
                hand=owners_hand(environ, interactive=interactive),
            )
        )
    except SystemExit as e:  # argparse's own exit: 0 for --help, 2 for a usage error
        return e.code if isinstance(e.code, int) else EXIT_REFUSED
    except SeedRefusedError as e:
        _err(f"seed keep: refused: {e}; nothing written")
        return EXIT_REFUSED
    except OSError as e:  # the file cannot be read: its name and the OS's words stay out of the output
        _err(f"seed keep: the file cannot be read ({type(e).__name__}); nothing written")
        return 1
    except (NoTableError, UnreachableError, MyPaisaError) as e:
        _err(f"seed keep: {type(e).__name__}: {e}")
        return 1
    _out(_kept(kept, target.table, target.bucket))
    return 0


def _kept(kept: KeptFile, table: str, bucket: str) -> str:
    return (
        f"kept document {kept.document_id} with record {kept.record_id} in {table} and {bucket}: "
        f"{kept.mime}, {kept.size} bytes"
    )


# ---------- a newer version of a kind (MA-503) ----------


def _upgrade_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m mypaisa_agent.seed upgrade",
        description="Give a household its kinds' missing versions and move its properties to the newest (MA-503). Run "
        "it through scripts/seed.sh upgrade.",
    )
    parser.add_argument("--target", required=True, help="local (DynamoDB Local) or dev; prod is never written")
    parser.add_argument("--write", action="store_true", help="write it; without this, only say what would be written")
    parser.add_argument("--table", help="local only: a mypaisa-local-* or mypaisa-test-* table")
    parser.add_argument("--portfolio", default="household", help="the household's id (default: household)")
    return parser


def _upgrade(argv: Sequence[str], environ: Mapping[str, str], *, interactive: bool) -> int:
    """Upgrade one household: dev refused but from the owner's hand, then the target's guards, then the household."""
    try:
        args = _upgrade_parser().parse_args(argv)
        upgrade_needs_the_owner(args.target, environ, interactive=interactive)
        target = resolve_upgrade_target(args.target, table=args.table, portfolio=args.portfolio, env=environ)
        done = asyncio.run(
            upgrade(
                connect(target),
                load_catalogue(),
                portfolio_id=target.portfolio,
                hand=owners_hand(environ, interactive=interactive),
                write=args.write,
            )
        )
    except SystemExit as e:  # argparse's own exit: 0 for --help, 2 for a usage error
        return e.code if isinstance(e.code, int) else EXIT_REFUSED
    except SeedRefusedError as e:
        _err(f"seed upgrade: refused: {e}; nothing written")
        return EXIT_REFUSED
    except (NoTableError, UnreachableError, SeedConflictError) as e:  # each before the first write
        _err(f"seed upgrade: {type(e).__name__}: {e}; nothing written")
        return 1
    except MyPaisaError as e:
        _err(f"seed upgrade: {type(e).__name__}: {e} What was written stays; run it again for the rest")
        return 1
    _out(_upgraded(done, target.table, written=args.write))
    return 0


def _upgraded(done: Upgraded, table: str, *, written: bool) -> str:
    kinds, moved = ", ".join(done.kinds) or "none", ", ".join(done.moved) or "none"
    head = f"upgraded {table}" if written else f"upgrade plan for {table} (dry run, nothing written)"
    return (
        f"{head}: kind versions {len(done.kinds)} ({kinds}); properties moved to version {done.to_version}: "
        f"{len(done.moved)} of {done.records} ({moved})" + ("" if written else "; --write writes it")
    )
