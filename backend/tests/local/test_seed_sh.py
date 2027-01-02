"""MA-110: scripts/seed.sh's refusals bite (lessons 3, 12, 16 and 49 of the review checklist). Each run puts a fake
`docker`, `uv` and `git` first on a PATH: they log their arguments (uv its environment too), docker's `ps` lists the
owner's database as up, or not, or fails, and git's `rev-parse HEAD:<path>` and `hash-object` give the committed blob's
hash and the file's, as the case asks. Nothing reaches the real Docker, uv or AWS: a `dev` run here ends at the fake uv.
The one case that runs the real git does so in a throwaway repo of its own under the test's tmp folder, never this one.

The owner's own load (MYPAISA_SEED_FILE from an interactive terminal outside Claude Code) is his alone: here it is run
only on a pseudo-terminal, with a made-up file, against the fake docker and the fake uv, to prove that its guard, the
owner's database being up, refuses; a copy of seed.sh with that guard's line deleted shows each such case fails
without it, and a control shows the pseudo-terminal passes the terminal check, so the refusal is the guard's own."""

import os
import shutil
import subprocess
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[3]
SEED = REPO / "scripts/seed.sh"
V5 = REPO / "docs/design/figures/household-v5.json"
V5_PATH = "docs/design/figures/household-v5.json"
BASH = shutil.which("bash") or "/bin/bash"
OWNER_VOLUME = "mypaisa-local-ddb-owner"
LOOPBACK = "http://127.0.0.1:8000"
BLOB = "0123456789abcdef0123456789abcdef01234567"
OTHER_BLOB = "89abcdef0123456789abcdef0123456789abcdef"
NOT_UP = "the owner's database is not up: his figures go only into his own (stack.sh up --owner)"
OWNER_GUARD = f'      owner_up || die "{NOT_UP}"\n'

FAKE_DOCKER = """#!/bin/sh
printf 'docker %s\\n' "$*" >> "$FAKE_LOG"
case "$1" in
  ps)
    [ "$FAKE_PS" = fail ] && { echo "Cannot connect to the Docker daemon" >&2; exit 1; }
    [ "$FAKE_PS" = owner ] && echo "container 0123456789ab"
    exit 0 ;;
esac
exit 0
"""
FAKE_UV = """#!/bin/sh
printf 'uv %s\\n' "$*" >> "$FAKE_LOG"
printf 'env environment=%s entry=%s endpoint=%s file=%s\\n' "${MYPAISA_ENVIRONMENT-unset}" \
  "${MYPAISA_SEED_ENTRY-unset}" "${MYPAISA_DYNAMODB_ENDPOINT-unset}" "${MYPAISA_SEED_FILE-unset}" >> "$FAKE_LOG"
exit 0
"""
# rev-parse prints FAKE_GIT_HEAD, the committed blob's hash, or fails when it is "none" (no such path at HEAD);
# hash-object prints FAKE_GIT_WORK, the file's own hash, or fails when it is "fail". Anything else git is asked fails.
FAKE_GIT = """#!/bin/sh
printf 'git %s\\n' "$*" >> "$FAKE_LOG"
for arg in "$@"; do
  case "$arg" in
    rev-parse)
      [ "$FAKE_GIT_HEAD" = none ] && exit 1
      printf '%s\\n' "$FAKE_GIT_HEAD"; exit 0 ;;
    hash-object)
      [ "$FAKE_GIT_WORK" = fail ] && { echo "fatal: could not open" >&2; exit 128; }
      printf '%s\\n' "$FAKE_GIT_WORK"; exit 0 ;;
  esac
done
exit 1
"""


@dataclass
class Fakes:
    bin: Path
    log: Path

    def environ(self, ps: str, git_head: str, git_work: str, env: Mapping[str, str]) -> dict[str, str]:
        return {
            "PATH": f"{self.bin}:/usr/bin:/bin",
            "HOME": str(self.bin.parent),
            "FAKE_LOG": str(self.log),
            "FAKE_PS": ps,
            "FAKE_GIT_HEAD": git_head,
            "FAKE_GIT_WORK": git_work,
            **env,
        }

    def run(
        self, *args: str, ps: str = "none", git_head: str = BLOB, git_work: str = BLOB, **env: str
    ) -> subprocess.CompletedProcess[str]:
        self.log.write_text("", encoding="utf-8")
        return subprocess.run(  # noqa: S603 - the repo's own script, fixed arguments
            [BASH, str(SEED), *args],
            env=self.environ(ps, git_head, git_work, env),
            capture_output=True,
            text=True,
            timeout=60,
            check=False,
            stdin=subprocess.DEVNULL,
        )

    def run_on_a_terminal(
        self, script: Path, *args: str, ps: str, answer: str | None = None, **env: str
    ) -> tuple[int, str]:
        """`script` with its stdin and stdout on a pseudo-terminal, as the owner's own shell has them; stderr is a pipe,
        so its refusal is read whole. `answer` is typed at the terminal, as the owner would type it at a prompt.
        Returns the exit code and stderr."""
        self.log.write_text("", encoding="utf-8")
        leader, follower = os.openpty()
        try:
            proc = subprocess.Popen(  # noqa: S603 - the repo's own script, or a copy of it, fixed arguments
                [BASH, str(script), *args],
                env=self.environ(ps, BLOB, BLOB, env),
                stdin=follower,
                stdout=follower,
                stderr=subprocess.PIPE,
                text=True,
            )
            os.close(follower)
            follower = -1
            if answer is not None:
                os.write(leader, f"{answer}\n".encode())
            _, err = proc.communicate(timeout=60)
        finally:
            if follower != -1:
                os.close(follower)
            os.close(leader)
        return proc.returncode, err

    def calls(self) -> list[str]:
        return self.log.read_text(encoding="utf-8").splitlines()

    def ran_the_seed(self) -> bool:
        return any(c.startswith("uv ") for c in self.calls())


@pytest.fixture
def fakes(tmp_path: Path) -> Fakes:
    fake_bin = tmp_path / "bin"
    fake_bin.mkdir()
    for name, body in (("docker", FAKE_DOCKER), ("uv", FAKE_UV), ("git", FAKE_GIT)):
        path = fake_bin / name
        path.write_text(body, encoding="utf-8")
        path.chmod(0o755)
    path = f"{fake_bin}:/usr/bin:/bin"
    for name in ("docker", "uv", "git"):
        assert shutil.which(name, path=path) == str(fake_bin / name), f"the real {name} must be out of reach"
    return Fakes(bin=fake_bin, log=tmp_path / "calls.log")


@pytest.fixture
def owner_file(tmp_path: Path) -> Path:
    owner = tmp_path / "made-up-owner.json"
    owner.write_text("{}", encoding="utf-8")
    return owner


def seed_copy_without_the_owner_guard(tmp_path: Path) -> Path:
    """A copy of seed.sh, at <tmp>/scripts/seed.sh so its repo is <tmp>, with the owner guard's one line deleted."""
    text = SEED.read_text(encoding="utf-8")
    assert text.count(OWNER_GUARD) == 1, "the owner guard's line is in seed.sh exactly once"
    copy = tmp_path / "mutant" / "scripts" / "seed.sh"
    copy.parent.mkdir(parents=True)
    copy.write_text(text.replace(OWNER_GUARD, ""), encoding="utf-8")
    return copy


def asked_for_the_owners_volume(fakes: Fakes) -> bool:
    return f"docker ps --filter volume={OWNER_VOLUME} --format container {{{{.ID}}}}" in fakes.calls()


@pytest.mark.parametrize("args", [(), ("prod",), ("staging",), ("local", "extra"), ("--target", "local")])
def test_anything_but_local_or_dev_is_a_usage_error(fakes: Fakes, args: tuple[str, ...]) -> None:
    """MA-110 AC1: prod is no target of seed.sh; nor is anything else but local and dev."""
    done = fakes.run(*args, MYPAISA_DYNAMODB_ENDPOINT=LOOPBACK)
    assert done.returncode == 2
    assert "scripts/seed.sh local" in done.stderr
    assert fakes.calls() == []


@pytest.mark.parametrize(
    ("target", "environment"),
    [("local", "prod"), ("local", "dev"), ("dev", "prod"), ("dev", "local"), ("local", ""), ("dev", "")],
)
def test_an_environment_that_is_not_the_target_is_refused(fakes: Fakes, target: str, environment: str) -> None:
    """MA-110 AC1 (R1-a1): a MYPAISA_ENVIRONMENT already set that is not the target stops seed.sh before anything is
    asked, never overwritten by the target (MYPAISA_ENVIRONMENT=prod scripts/seed.sh dev exited 0)."""
    env = {"MYPAISA_ENVIRONMENT": environment}
    if target == "local":
        env["MYPAISA_DYNAMODB_ENDPOINT"] = LOOPBACK
    done = fakes.run(target, **env)
    assert done.returncode == 2, done.stderr
    assert f"MYPAISA_ENVIRONMENT is '{environment}', not {target}" in done.stderr
    assert fakes.calls() == []
    assert not fakes.ran_the_seed()


@pytest.mark.parametrize("target", ["local", "dev"])
@pytest.mark.parametrize("environment", [None, "same"])
def test_no_environment_that_is_not_the_target_hands_the_target_to_the_seed(
    fakes: Fakes, target: str, environment: str | None
) -> None:
    """MA-110 AC1 (R1-a1): unset, MYPAISA_ENVIRONMENT is exported as the target; set to the target, it is kept."""
    env = {} if environment is None else {"MYPAISA_ENVIRONMENT": target}
    if target == "local":
        env["MYPAISA_DYNAMODB_ENDPOINT"] = LOOPBACK
    done = fakes.run(target, **env)
    assert done.returncode == 0, done.stderr
    assert [c for c in fakes.calls() if c.startswith("env ")] == [
        f"env environment={target} entry=seed.sh endpoint={LOOPBACK if target == 'local' else 'unset'} file=unset"
    ]


def test_local_needs_dynamodb_locals_endpoint(fakes: Fakes) -> None:
    done = fakes.run("local")
    assert done.returncode == 2
    assert "local needs MYPAISA_DYNAMODB_ENDPOINT" in done.stderr
    assert fakes.calls() == []


def test_local_refuses_while_the_owners_database_is_up(fakes: Fakes) -> None:
    """MA-110 AC2: household-v5 never goes into the owner's database."""
    done = fakes.run("local", ps="owner", MYPAISA_DYNAMODB_ENDPOINT=LOOPBACK)
    assert done.returncode == 2
    assert "the owner's own database is up" in done.stderr
    assert asked_for_the_owners_volume(fakes)
    assert not fakes.ran_the_seed()


def test_local_fails_closed_when_docker_ps_fails(fakes: Fakes) -> None:
    done = fakes.run("local", ps="fail", MYPAISA_DYNAMODB_ENDPOINT=LOOPBACK)
    assert done.returncode == 2
    assert "docker ps failed" in done.stderr
    assert not fakes.ran_the_seed()


@pytest.mark.parametrize("mark", ["CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT"])
def test_the_owners_file_is_refused_under_claude_code(fakes: Fakes, owner_file: Path, mark: str) -> None:
    """MA-110 AC2: the owner's figures are his alone: refused inside Claude Code and its agents, before anything."""
    env = {"MYPAISA_DYNAMODB_ENDPOINT": LOOPBACK, "MYPAISA_SEED_FILE": str(owner_file), mark: "1"}
    done = fakes.run("local", ps="owner", **env)
    assert done.returncode == 2
    assert "refused inside Claude Code" in done.stderr
    assert fakes.calls() == []


def test_the_owners_file_is_refused_with_no_terminal(fakes: Fakes, owner_file: Path) -> None:
    """MA-110 AC2: by his own hand: never from a pipe or a job with no terminal."""
    done = fakes.run("local", ps="owner", MYPAISA_DYNAMODB_ENDPOINT=LOOPBACK, MYPAISA_SEED_FILE=str(owner_file))
    assert done.returncode == 2
    assert "only from an interactive terminal" in done.stderr
    assert fakes.calls() == []


def test_the_owner_file_on_a_terminal_reaches_the_seed_while_his_database_is_up(fakes: Fakes, owner_file: Path) -> None:
    """MA-110 AC2 (R1-a2), the control: on a pseudo-terminal, with his database up, the terminal check passes and uv
    gets his file, so the refusals below come from the owner guard, not from the terminal check."""
    code, err = fakes.run_on_a_terminal(
        SEED, "local", ps="owner", MYPAISA_DYNAMODB_ENDPOINT=LOOPBACK, MYPAISA_SEED_FILE=str(owner_file)
    )
    assert code == 0, err
    assert asked_for_the_owners_volume(fakes)
    assert [c for c in fakes.calls() if c.startswith("uv ")] == [
        f"uv run --directory {REPO}/backend python -m mypaisa_agent.seed --target local --file {owner_file}"
    ]


@pytest.mark.parametrize(
    ("ps", "says"),
    [
        ("none", NOT_UP),
        ("fail", "docker ps failed: cannot tell whether the owner's database is up"),
    ],
)
def test_the_owner_file_on_a_terminal_is_refused_unless_his_database_is_up(
    fakes: Fakes, owner_file: Path, ps: str, says: str
) -> None:
    """MA-110 AC2 (R1-a2): from his own terminal, his file goes only into his own database while it is up: with it
    down, or with `docker ps` failing, seed.sh refuses with exit 2 and uv is never called."""
    code, err = fakes.run_on_a_terminal(
        SEED, "local", ps=ps, MYPAISA_DYNAMODB_ENDPOINT=LOOPBACK, MYPAISA_SEED_FILE=str(owner_file)
    )
    assert code == 2, err
    assert says in err
    assert "interactive terminal" not in err, "the pseudo-terminal passed the terminal check"
    assert asked_for_the_owners_volume(fakes)
    assert not fakes.ran_the_seed()


@pytest.mark.parametrize("ps", ["none", "fail"])
def test_the_owner_file_on_a_terminal_reaches_uv_with_the_guard_line_deleted(
    fakes: Fakes, owner_file: Path, tmp_path: Path, ps: str
) -> None:
    """MA-110 AC2 (R1-a2), lessons 3 and 16: the refusals above bite. A copy of seed.sh with the owner guard's line
    deleted hands his file to uv in the same case, so each refusal case fails without that line."""
    mutant = seed_copy_without_the_owner_guard(tmp_path)
    code, err = fakes.run_on_a_terminal(
        mutant, "local", ps=ps, MYPAISA_DYNAMODB_ENDPOINT=LOOPBACK, MYPAISA_SEED_FILE=str(owner_file)
    )
    assert code == 0, err
    assert not asked_for_the_owners_volume(fakes)
    assert fakes.ran_the_seed()


def test_local_hands_household_v5_to_the_seed_as_local_through_seed_sh(fakes: Fakes) -> None:
    done = fakes.run("local", MYPAISA_DYNAMODB_ENDPOINT=LOOPBACK, CLAUDECODE="1")
    assert done.returncode == 0, done.stderr
    assert asked_for_the_owners_volume(fakes)
    seeded = [c for c in fakes.calls() if c.startswith(("uv ", "env "))]
    assert seeded == [
        f"uv run --directory {REPO}/backend python -m mypaisa_agent.seed --target local --file {V5}",
        f"env environment=local entry=seed.sh endpoint={LOOPBACK} file=unset",
    ]


@pytest.mark.parametrize(
    ("env", "says"),
    [
        ({"MYPAISA_DYNAMODB_ENDPOINT": LOOPBACK}, "unset MYPAISA_DYNAMODB_ENDPOINT"),
        ({"MYPAISA_SEED_FILE": "/made-up.json"}, "loaded into dev only from an interactive terminal"),
        ({"MYPAISA_SEED_FILE": "/made-up.json", "CLAUDECODE": "1"}, "refused inside Claude Code"),
        ({"MYPAISA_SEED_FILE": "", "CLAUDE_CODE_ENTRYPOINT": "cli"}, "refused inside Claude Code"),
    ],
)
def test_dev_refuses_an_endpoint_or_the_owners_file_from_anyone_but_him(
    fakes: Fakes, env: dict[str, str], says: str
) -> None:
    """MA-110 AC1, MA-431: dev is AWS's own DynamoDB; the owner's figures reach it only from his own interactive
    terminal, never from a pipe or inside Claude Code and its agents."""
    done = fakes.run("dev", **env)
    assert done.returncode == 2
    assert says in done.stderr
    assert not fakes.ran_the_seed()


@pytest.mark.parametrize(
    ("git_head", "git_work"),
    [(BLOB, OTHER_BLOB), ("none", BLOB), (BLOB, "fail"), ("", "")],
    ids=["content-differs", "not-at-head", "unreadable", "no-hash"],
)
def test_dev_refuses_a_household_v5_that_differs_from_head(fakes: Fakes, git_head: str, git_work: str) -> None:
    """MA-110 AC1 (R1-a4): dev is seeded only with household-v5 as committed, compared by content: the file's own
    hash against the blob HEAD holds; a difference, a path HEAD lacks or a hash that cannot be taken refuses."""
    done = fakes.run("dev", git_head=git_head, git_work=git_work)
    assert done.returncode == 2
    assert "not as committed" in done.stderr
    assert f"git -C {REPO} rev-parse --verify --quiet HEAD:{V5_PATH}" in fakes.calls()
    assert not fakes.ran_the_seed()


def test_dev_hands_the_committed_household_v5_to_the_seed_as_dev(fakes: Fakes) -> None:
    """Arun's answer A3: dev is built and tested, and nothing runs against AWS: the uv here is a fake."""
    done = fakes.run("dev")
    assert done.returncode == 0, done.stderr
    assert f"git -C {REPO} rev-parse --verify --quiet HEAD:{V5_PATH}" in fakes.calls()
    assert f"git -C {REPO} hash-object -- {REPO}/{V5_PATH}" in fakes.calls()
    assert [c for c in fakes.calls() if c.startswith(("uv ", "env "))] == [
        f"uv run --directory {REPO}/backend python -m mypaisa_agent.seed --target dev --file {V5}",
        "env environment=dev entry=seed.sh endpoint=unset file=unset",
    ]
    assert not any(c.startswith("docker") for c in fakes.calls()), "dev never asks the laptop's Docker"


def test_dev_sees_an_edit_that_skip_worktree_hides_from_git_diff(fakes: Fakes, tmp_path: Path) -> None:
    """MA-110 AC1 (R1-a4), with the real git in a throwaway repo of its own: household-v5 committed, marked
    skip-worktree and then edited is invisible to `git diff --quiet HEAD` (the old check), and seed.sh dev still
    refuses it; the committed file, unedited, reaches the fake uv."""
    real_git = shutil.which("git", path="/usr/bin:/bin:/usr/local/bin:/opt/homebrew/bin")
    if real_git is None:  # pragma: no cover - every machine this runs on has git
        pytest.fail("the real git is needed for this case")
    repo = tmp_path / "throwaway"
    (repo / "scripts").mkdir(parents=True)
    (repo / "docs/design/figures").mkdir(parents=True)
    shutil.copy(SEED, repo / "scripts/seed.sh")
    figures = repo / V5_PATH
    figures.write_text('{"made_up": 1}\n', encoding="utf-8")
    git_env = {
        "PATH": "/usr/bin:/bin",
        "HOME": str(tmp_path),
        "GIT_CONFIG_NOSYSTEM": "1",
        "GIT_CONFIG_GLOBAL": os.devnull,
        "GIT_AUTHOR_NAME": "test",
        "GIT_AUTHOR_EMAIL": "test@example.invalid",
        "GIT_COMMITTER_NAME": "test",
        "GIT_COMMITTER_EMAIL": "test@example.invalid",
    }

    def git(*args: str) -> subprocess.CompletedProcess[str]:
        return subprocess.run(  # noqa: S603 - the real git, fixed arguments, in the throwaway repo
            [real_git, "-C", str(repo), *args], env=git_env, capture_output=True, text=True, timeout=60, check=False
        )

    for args in (("init", "-q"), ("add", V5_PATH), ("commit", "-q", "--no-verify", "-m", "made-up figures")):
        assert git(*args).returncode == 0
    fakes.bin.joinpath("git").unlink()  # the real git, here, in the throwaway repo
    environ = {**fakes.environ("none", "", "", {}), **git_env, "PATH": f"{fakes.bin}:/usr/bin:/bin"}

    def seed_dev() -> subprocess.CompletedProcess[str]:
        fakes.log.write_text("", encoding="utf-8")
        return subprocess.run(  # noqa: S603 - a copy of the repo's own script, fixed arguments
            [BASH, str(repo / "scripts/seed.sh"), "dev"],
            env=environ,
            capture_output=True,
            text=True,
            timeout=60,
            check=False,
            stdin=subprocess.DEVNULL,
        )

    done = seed_dev()
    assert done.returncode == 0, done.stderr
    assert fakes.ran_the_seed()
    assert git("update-index", "--skip-worktree", V5_PATH).returncode == 0
    figures.write_text('{"made_up": 2}\n', encoding="utf-8")
    assert git("diff", "--quiet", "HEAD", "--", V5_PATH).returncode == 0, "skip-worktree hides the edit from git diff"
    done = seed_dev()
    assert done.returncode == 2
    assert "not as committed" in done.stderr
    assert not fakes.ran_the_seed()


# ---------- the owner's figures into dev, and --replace (MA-431) ----------


def dev_uv_calls(fakes: Fakes) -> list[str]:
    return [c for c in fakes.calls() if c.startswith("uv ")]


def test_the_owners_file_on_a_terminal_reaches_the_seed_as_dev(fakes: Fakes, owner_file: Path) -> None:
    """MA-431 (Arun, 16 Dec 2026: "Dev, change the rule"): from his own terminal, his file goes to dev's seed; the
    household-v5 check against HEAD is not asked of it, and the laptop's Docker never is."""
    code, err = fakes.run_on_a_terminal(SEED, "dev", ps="none", MYPAISA_SEED_FILE=str(owner_file))
    assert code == 0, err
    assert dev_uv_calls(fakes) == [
        f"uv run --directory {REPO}/backend python -m mypaisa_agent.seed --target dev --file {owner_file}"
    ]
    assert not any(c.startswith(("docker", "git")) for c in fakes.calls())


def test_an_empty_owner_file_is_refused_on_a_terminal(fakes: Fakes) -> None:
    code, err = fakes.run_on_a_terminal(SEED, "dev", ps="none", MYPAISA_SEED_FILE="")
    assert code == 2
    assert "MYPAISA_SEED_FILE is empty" in err
    assert not fakes.ran_the_seed()


@pytest.mark.parametrize("mark", ["CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT"])
def test_replace_is_refused_under_claude_code_even_for_household_v5(fakes: Fakes, mark: str) -> None:
    """MA-431: emptying dev's table is the owner's alone, whichever file is loaded after it."""
    done = fakes.run("dev", "--replace", **{mark: "1"})
    assert done.returncode == 2
    assert "emptying dev's table is the owner's alone" in done.stderr
    assert not fakes.ran_the_seed()


def test_replace_is_refused_with_no_terminal(fakes: Fakes) -> None:
    done = fakes.run("dev", "--replace")
    assert done.returncode == 2
    assert "emptied only from an interactive terminal" in done.stderr
    assert not fakes.ran_the_seed()


@pytest.mark.parametrize("answer", ["", "yes", "mypaisa-prod-core", "MYPAISA-DEV-CORE"])
def test_replace_on_a_terminal_deletes_nothing_unless_he_types_the_tables_name(fakes: Fakes, answer: str) -> None:
    code, err = fakes.run_on_a_terminal(SEED, "dev", "--replace", ps="none", answer=answer)
    assert code == 2, err
    assert "not confirmed: nothing deleted" in err
    assert not fakes.ran_the_seed()


@pytest.mark.parametrize("file", ["v5", "owner"])
def test_replace_on_a_terminal_with_the_tables_name_hands_replace_to_the_seed(
    fakes: Fakes, owner_file: Path, file: str
) -> None:
    env = {"MYPAISA_SEED_FILE": str(owner_file)} if file == "owner" else {}
    chosen = owner_file if file == "owner" else V5
    code, err = fakes.run_on_a_terminal(SEED, "dev", "--replace", ps="none", answer="mypaisa-dev-core", **env)
    assert code == 0, err
    assert dev_uv_calls(fakes) == [
        f"uv run --directory {REPO}/backend python -m mypaisa_agent.seed --target dev --file {chosen} --replace"
    ]


def test_the_confirmation_bites(fakes: Fakes, tmp_path: Path) -> None:
    """MA-431, lessons 3 and 16: a copy of seed.sh with the confirmation's check deleted hands --replace to the seed
    on a wrong answer, so the refusal above is that line's own."""
    line = '      [[ "$answer" == mypaisa-dev-core ]] || die "not confirmed: nothing deleted"\n'
    text = SEED.read_text(encoding="utf-8")
    assert text.count(line) == 1, "the confirmation's check is in seed.sh exactly once"
    mutant = tmp_path / "mutant" / "scripts" / "seed.sh"
    mutant.parent.mkdir(parents=True)
    mutant.write_text(text.replace(line, ""), encoding="utf-8")
    code, err = fakes.run_on_a_terminal(mutant, "dev", "--replace", ps="none", answer="yes")
    assert code == 0, err
    assert fakes.ran_the_seed()


@pytest.mark.parametrize("args", [("local", "--replace"), ("dev", "--force"), ("dev", "--replace", "extra")])
def test_replace_is_dev_s_one_flag(fakes: Fakes, args: tuple[str, ...]) -> None:
    done = fakes.run(*args, MYPAISA_DYNAMODB_ENDPOINT=LOOPBACK)
    assert done.returncode == 2
    assert not fakes.ran_the_seed()


# ---------- upgrade (MA-503) ----------

UPGRADE = f"uv run --directory {REPO}/backend python -m mypaisa_agent.seed upgrade --target"


@pytest.mark.parametrize(("flags", "handed"), [((), ""), (("--write",), " --write")])
def test_ma503_upgrade_is_a_dry_run_unless_told_to_write(fakes: Fakes, flags: tuple[str, ...], handed: str) -> None:
    """On household-v5's database, for an agent too; the owner's being up is looked for first."""
    done = fakes.run("upgrade", "local", *flags, MYPAISA_DYNAMODB_ENDPOINT=LOOPBACK, CLAUDECODE="1")
    assert done.returncode == 0, done.stderr
    assert asked_for_the_owners_volume(fakes)
    assert [c for c in fakes.calls() if c.startswith(("uv ", "env "))] == [
        f"{UPGRADE} local{handed}",
        f"env environment=local entry=seed.sh endpoint={LOOPBACK} file=unset",
    ]


@pytest.mark.parametrize(
    ("args", "env", "ps", "says"),
    [
        (("upgrade",), {}, "none", "upgrade takes local or dev"),
        (("upgrade", "prod"), {}, "none", "upgrade takes local or dev"),
        (("upgrade", "local", "--all"), {"MYPAISA_DYNAMODB_ENDPOINT": LOOPBACK}, "none", "not --all"),
        (("upgrade", "local", "--write", "x"), {"MYPAISA_DYNAMODB_ENDPOINT": LOOPBACK}, "none", "not x"),
        (("upgrade", "local"), {}, "none", "local needs MYPAISA_DYNAMODB_ENDPOINT"),
        (("upgrade", "local"), {"MYPAISA_ENVIRONMENT": "prod"}, "none", "not local"),
        (("upgrade", "local"), {"MYPAISA_DYNAMODB_ENDPOINT": LOOPBACK}, "owner", "only from an interactive terminal"),
        (("upgrade", "local"), {"MYPAISA_DYNAMODB_ENDPOINT": LOOPBACK, "CLAUDECODE": "1"}, "owner", "his alone"),
        (("upgrade", "local"), {"MYPAISA_DYNAMODB_ENDPOINT": LOOPBACK}, "fail", "docker ps failed"),
        (("upgrade", "dev"), {"CLAUDECODE": "1"}, "none", "refused inside Claude Code"),
        (("upgrade", "dev", "--write"), {"CLAUDE_CODE_ENTRYPOINT": "cli"}, "none", "refused inside Claude Code"),
        (("upgrade", "dev"), {}, "none", "only from an interactive terminal"),
    ],
)
def test_ma503_upgrade_is_refused_before_the_seed_is_reached(
    fakes: Fakes, args: tuple[str, ...], env: dict[str, str], ps: str, says: str
) -> None:
    done = fakes.run(*args, ps=ps, **env)
    assert done.returncode == 2
    assert says in done.stderr
    assert not fakes.ran_the_seed()


@pytest.mark.parametrize(
    ("where", "env"), [("local", {"MYPAISA_DYNAMODB_ENDPOINT": LOOPBACK}), ("dev", dict[str, str]())]
)
def test_ma503_upgrade_from_the_owners_own_terminal_reaches_the_seed(
    fakes: Fakes, where: str, env: dict[str, str]
) -> None:
    code, err = fakes.run_on_a_terminal(SEED, "upgrade", where, "--write", ps="owner", **env)
    assert code == 0, err
    assert [c for c in fakes.calls() if c.startswith("uv ")] == [f"{UPGRADE} {where} --write"]


def test_ma503_upgrade_on_dev_refuses_an_endpoint(fakes: Fakes) -> None:
    code, err = fakes.run_on_a_terminal(SEED, "upgrade", "dev", ps="none", MYPAISA_DYNAMODB_ENDPOINT=LOOPBACK)
    assert code == 2
    assert "unset MYPAISA_DYNAMODB_ENDPOINT" in err
    assert not fakes.ran_the_seed()
