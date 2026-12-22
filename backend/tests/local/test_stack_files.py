"""The laptop's files (MA-148, docs/backend/files-design.md §5, §6 and decisions 5 and 10).

S3 on the laptop is versitygw, compose.yaml's `s3` service, on a named volume beside each database, published on
127.0.0.1:7070 alone and pinned by digest; moto stays for SNS and SSM. `stack.sh keep` keeps one file on a record
through scripts/seed.sh keep local, and never prints the file's name; `keep --owner` is the owner's alone. `reset`
empties household-v5's database and its files; `reset --owner` his database alone, and `reset --owner --files` his files
too.

The compose file is read as YAML, and each shape check has a twin that plants a fault in a copy and expects the refusal
(lesson 3). stack.sh runs against a fake `docker`, `uv` and `aws` first on a PATH that holds no real ones (as
test_stack_refusals.py runs it); the owner's paths run only with CLAUDECODE unset on a pseudo-terminal, against the
fakes alone. Where stack.sh hands over to scripts/seed.sh, a copy of stack.sh runs beside a fake seed.sh, so the
handover is proved whatever the seed's own `keep` does.

The Docker proof, a made-up PNG kept on household-v5 that still opens after `down` and `up`, needs the real stack, so it
runs only with MYPAISA_DOCKER_PROOF=1 (the lead runs it, with the owner's database down)."""

import os
import re
import shutil
import struct
import subprocess
import uuid
import zlib
from pathlib import Path
from typing import TYPE_CHECKING, Any, cast

import httpx
import pytest
import yaml

from local import aws, config, stack_check
from tests.local.test_stack_refusals import Fakes

if TYPE_CHECKING:
    from mypy_boto3_s3 import S3Client

REPO = Path(__file__).resolve().parents[3]
LOCAL = REPO / "scripts/local"
STACK = LOCAL / "stack.sh"
COMPOSE = LOCAL / "compose.yaml"
BASH = shutil.which("bash") or "/bin/bash"
V5_DB, OWNER_DB = "mypaisa-local-ddb-v5", "mypaisa-local-ddb-owner"
V5_FILES, OWNER_FILES = "mypaisa-local-s3-v5", "mypaisa-local-s3-owner"
DIGEST = re.compile(r"^versity/versitygw@sha256:[0-9a-f]{64}$")
LOOPBACK_PORT = re.compile(r"^127\.0\.0\.1:\d+:\d+$")
# A name no output may carry: the file's name is never printed by stack.sh, not even in a refusal.
HIDDEN_NAME = "made-up-slip-name-never-shown.png"


# ---------- compose.yaml: the s3 service, its volume, the api's settings ----------


def load(text: str) -> dict[str, Any]:
    return cast("dict[str, Any]", yaml.safe_load(text))


def services(compose: dict[str, Any]) -> dict[str, dict[str, Any]]:
    return cast("dict[str, dict[str, Any]]", compose["services"])


def assert_loopback_only(compose: dict[str, Any]) -> None:
    """Every published port of every service binds to 127.0.0.1 alone."""
    for name, service in services(compose).items():
        for port in cast("list[str]", service.get("ports", [])):
            if not LOOPBACK_PORT.match(str(port)):
                message = f"{name} publishes {port}, not on 127.0.0.1 alone"
                raise AssertionError(message)


def assert_s3_shape(compose: dict[str, Any]) -> None:
    """The s3 service: versitygw pinned by digest, the POSIX backend on its named volume, the dummy root pair, its own
    port published on loopback, and a health check on its health path."""
    s3 = services(compose).get("s3")
    if s3 is None:
        message = "compose.yaml has no s3 service"
        raise AssertionError(message)
    image = str(s3["image"])
    if not DIGEST.match(image):
        message = f"the s3 service's image is not versitygw pinned by digest: {image}"
        raise AssertionError(message)
    env = cast("dict[str, str]", s3["environment"])
    want = {
        "ROOT_ACCESS_KEY_ID": aws.KEY,
        "ROOT_SECRET_ACCESS_KEY": aws.KEY,
        "VGW_REGION": config.REGION,
        "VGW_PORT": f":{config.S3_PORT}",
        "VGW_BACKEND": "posix",
        "VGW_BACKEND_ARG": "/data",
    }
    wrong = {k: env.get(k) for k, v in want.items() if env.get(k) != v}
    if wrong:
        message = f"the s3 service's environment differs: {wrong}"
        raise AssertionError(message)
    if s3.get("volumes") != ["s3-data:/data"]:
        message = f"the s3 service keeps its files in {s3.get('volumes')}, not the s3-data volume at /data"
        raise AssertionError(message)
    if s3.get("ports") != [f"127.0.0.1:{config.S3_PORT}:{config.S3_PORT}"]:
        message = f"the s3 service publishes {s3.get('ports')}"
        raise AssertionError(message)
    test = cast("list[str]", s3["healthcheck"]["test"])
    if test[:1] != ["CMD"] or f"http://127.0.0.1:{config.S3_PORT}{env['VGW_HEALTH']}" not in test:
        message = f"the s3 service's health check does not ask its health path: {test}"
        raise AssertionError(message)
    volume = cast("dict[str, Any]", cast("dict[str, Any]", compose["volumes"]).get("s3-data") or {})
    if volume.get("name") != f"${{MYPAISA_S3_VOLUME:-{V5_FILES}}}":
        message = f"the s3-data volume is named {volume.get('name')}, not by MYPAISA_S3_VOLUME with household-v5's"
        raise AssertionError(message)


def assert_api_reaches_s3(compose: dict[str, Any]) -> None:
    """The api reaches versitygw by its service name, signs links for its loopback address, names the documents bucket,
    and starts only once the s3 service is healthy."""
    api = services(compose)["api"]
    env = cast("dict[str, str]", api["environment"])
    want = {
        "MYPAISA_S3_ENDPOINT": f"http://s3:{config.S3_PORT}",
        "MYPAISA_S3_LINK_ENDPOINT": f"http://{config.HOST}:{config.S3_PORT}",
        "MYPAISA_DOCUMENTS_BUCKET_NAME": config.BUCKET,
    }
    wrong = {k: env.get(k) for k, v in want.items() if env.get(k) != v}
    if wrong:
        message = f"the api's S3 settings differ: {wrong}"
        raise AssertionError(message)
    if cast("dict[str, Any]", api["depends_on"]).get("s3") != {"condition": "service_healthy"}:
        message = "the api does not wait for the s3 service to be healthy"
        raise AssertionError(message)


def assert_compose(compose: dict[str, Any]) -> None:
    assert_loopback_only(compose)
    assert_s3_shape(compose)
    assert_api_reaches_s3(compose)


def test_ma148_the_compose_file_holds_the_s3_service_its_volume_and_the_apis_settings() -> None:
    compose = load(COMPOSE.read_text(encoding="utf-8"))
    assert_compose(compose)
    assert "aws" in services(compose), "moto stays, for SNS and SSM"


def test_ma148_the_apis_s3_endpoints_pass_the_local_guards() -> None:
    """Inside the container the service name `s3` is a stand-in the guard allows; the link's host is loopback."""
    assert "s3" in config.DOCKER_HOSTS
    assert config.is_loopback(config.HOST)


PLANTS = {
    "published on every interface": ("127.0.0.1:7070:7070", "7070:7070", "not on 127.0.0.1 alone"),
    "published on 0.0.0.0": ("127.0.0.1:7070:7070", "0.0.0.0:7070:7070", "not on 127.0.0.1 alone"),
    "pinned by tag": ("versity/versitygw@sha256:", "versity/versitygw:v1.12.0#", "not versitygw pinned by digest"),
    "a real-looking root key": ("ROOT_ACCESS_KEY_ID: local", "ROOT_ACCESS_KEY_ID: AKIAEXAMPLE", "environment differs"),
    "no files volume": ("      - s3-data:/data\n", "", "not the s3-data volume"),
    "the owner's files by default": (
        "${MYPAISA_S3_VOLUME:-mypaisa-local-s3-v5}",
        "${MYPAISA_S3_VOLUME:-mypaisa-local-s3-owner}",
        "not by MYPAISA_S3_VOLUME",
    ),
    "the api on moto's S3": ("MYPAISA_S3_ENDPOINT: http://s3:7070", "MYPAISA_S3_ENDPOINT: http://aws:5000", "differ"),
    "the api not waiting": ("      s3: { condition: service_healthy }\n", "", "does not wait"),
}


@pytest.mark.parametrize(("old", "new", "refusal"), PLANTS.values(), ids=PLANTS.keys())
def test_ma148_a_planted_fault_in_the_compose_file_is_refused(old: str, new: str, refusal: str) -> None:
    text = COMPOSE.read_text(encoding="utf-8")
    changed = text.replace(old, new, 1)
    assert changed != text, "the plant must land, or this test proves nothing"
    compose = load(changed)
    with pytest.raises(AssertionError, match=refusal):
        assert_compose(compose)


# ---------- stack_check reads the buckets from the s3 service ----------


class FakeClient:
    """Answers every call it is asked; remembers which buckets were looked up."""

    def __init__(self, endpoint: str, asked: dict[str, list[str]]) -> None:
        self.endpoint = endpoint
        self.asked = asked

    def head_bucket(self, Bucket: str) -> dict[str, Any]:  # noqa: N803 - boto3's own argument name
        self.asked.setdefault(self.endpoint, []).append(Bucket)
        return {}

    def get_queue_url(self, QueueName: str) -> dict[str, Any]:  # noqa: N803 - boto3's own argument name
        return {"QueueUrl": QueueName}

    def describe_table(self, **_: Any) -> dict[str, Any]:
        return {"Table": {"KeySchema": [{"AttributeName": n, "KeyType": t} for n, t in config.TABLE_KEYS]}}

    def put_item(self, **_: Any) -> None:
        return None

    def get_item(self, **kwargs: Any) -> dict[str, Any]:
        return {"Item": kwargs["Key"]}

    def delete_item(self, **_: Any) -> None:
        return None


def test_ma148_stack_check_looks_up_the_four_buckets_in_versitygw(monkeypatch: pytest.MonkeyPatch) -> None:
    asked: dict[str, list[str]] = {}
    clients: dict[str, str] = {}

    def client(service: str, endpoint: str) -> FakeClient:
        clients[service] = endpoint
        return FakeClient(endpoint, asked)

    monkeypatch.setattr(aws, "client", client)
    report = stack_check.Report()
    stack_check.check_aws(report, FakeClient("ddb", asked))  # pyright: ignore[reportUnknownMemberType]
    assert report.failures == []
    assert clients["s3"] == f"http://127.0.0.1:{config.S3_PORT}"
    assert asked == {f"http://127.0.0.1:{config.S3_PORT}": list(config.BUCKETS)}


# ---------- stack.sh, on fakes ----------


FAKE_DOCKER = """#!/bin/sh
printf 'docker %s\\n' "$*" >> "$FAKE_LOG"
case "$1" in
  ps)
    [ "$FAKE_PS" = fail ] && { echo "Cannot connect to the Docker daemon" >&2; exit 1; }
    case "$*" in
      *volume=mypaisa-local-ddb-owner*) [ "$FAKE_PS" = owner ] && echo "container 0123456789ab" ;;
      *volume=mypaisa-local-ddb-v5*) [ "$FAKE_V5" = up ] && echo "container 89abcdef0123" ;;
      *volume=mypaisa-local-s3-owner*) [ "$FAKE_OWNER_FILES" = up ] && echo "container 456789abcdef" ;;
      *volume=mypaisa-local-s3-v5*) [ "$FAKE_V5_FILES" = up ] && echo "container cdef01234567" ;;
    esac
    exit 0 ;;
  volume)
    case "$*" in
      *"$FAKE_VOLUME_RM_ON"*)
        [ -n "$FAKE_VOLUME_RM" ] && { echo "Error response from daemon: $FAKE_VOLUME_RM" >&2; exit 1; } ;;
    esac
    exit 0 ;;
  inspect)
    [ "$FAKE_API_MODE" = cognito ] && echo cognito
    exit 0 ;;
  compose)
    case "$*" in
      *" ps -q api"*) [ -n "$FAKE_API_ID" ] && echo "$FAKE_API_ID" ;;
      *" up "*)
        printf 'env db=%s files=%s auth=%s\\n' "${MYPAISA_DB_VOLUME-unset}" "${MYPAISA_S3_VOLUME-unset}" \\
          "${MYPAISA_LOCAL_AUTH-unset}" >> "$FAKE_LOG" ;;
    esac
    exit 0 ;;
esac
exit 0
"""
FAKE_UV = """#!/bin/sh
printf 'uv %s\\n' "$*" >> "$FAKE_LOG"
exit 0
"""
FAKE_AWS = """#!/bin/sh
printf 'aws %s\\n' "$*" >> "$FAKE_LOG"
printf 'AWS_ACCESS_KEY_ID=ASIAFAKEFAKEFAKE\\nAWS_SECRET_ACCESS_KEY=madeup/secret+value=\\n'
printf 'AWS_SESSION_TOKEN=madeup-token==\\n'
"""
# scripts/seed.sh as the copied stack.sh finds it: logs what it was handed, and the endpoints it was given.
FAKE_SEED = """#!/bin/sh
printf 'seed %s\\n' "$*" >> "$FAKE_LOG"
printf 'seedenv ddb=%s s3=%s bucket=%s\\n' "${MYPAISA_DYNAMODB_ENDPOINT-unset}" "${MYPAISA_S3_ENDPOINT-unset}" \\
  "${MYPAISA_DOCUMENTS_BUCKET_NAME-unset}" >> "$FAKE_LOG"
exit 0
"""
V5_UP = {"FAKE_V5": "up", "FAKE_V5_FILES": "up"}
OWNER_UP = {"FAKE_OWNER_FILES": "up"}  # with ps="owner"


@pytest.fixture
def fakes(tmp_path: Path) -> Fakes:
    fake_bin = tmp_path / "bin"
    fake_bin.mkdir()
    for name, body in (("docker", FAKE_DOCKER), ("uv", FAKE_UV), ("aws", FAKE_AWS)):
        path = fake_bin / name
        path.write_text(body, encoding="utf-8")
        path.chmod(0o755)
    path = f"{fake_bin}:/usr/bin:/bin"
    for name in ("docker", "uv", "aws"):
        assert shutil.which(name, path=path) == str(fake_bin / name), f"the real {name} must be out of reach"
    return Fakes(bin=fake_bin, log=tmp_path / "calls.log")


@pytest.fixture
def copied(tmp_path: Path) -> Path:
    """A copy of stack.sh in a repo of its own, beside a fake scripts/seed.sh."""
    scripts = tmp_path / "repo/scripts"
    (scripts / "local").mkdir(parents=True)
    stack = scripts / "local/stack.sh"
    shutil.copy2(STACK, stack)
    seed = scripts / "seed.sh"
    seed.write_text(FAKE_SEED, encoding="utf-8")
    seed.chmod(0o755)
    return stack


@pytest.fixture
def slip(tmp_path: Path) -> Path:
    path = tmp_path / "files" / HIDDEN_NAME
    path.parent.mkdir()
    path.write_bytes(made_up_png("a test's own"))
    return path


def seeded(fakes: Fakes) -> list[str]:
    return [c for c in fakes.calls() if c.startswith(("seed ", "seedenv "))]


def ups(fakes: Fakes) -> list[str]:
    return [c for c in fakes.calls() if c.startswith("env ")]


# up and auth: the files volume goes with the database's


def test_ma148_plain_up_serves_household_v5s_files_beside_its_database(fakes: Fakes) -> None:
    done = fakes.run(STACK, "up")
    assert done.returncode == 0, done.stderr
    assert ups(fakes) == [f"env db={V5_DB} files={V5_FILES} auth=stub"]


def test_ma148_up_owner_serves_his_files_beside_his_database(fakes: Fakes) -> None:
    ran = fakes.run_on_a_terminal(STACK, "up", "--owner")
    assert ran.returncode == 0, ran.stderr
    assert ups(fakes) == [f"env db={OWNER_DB} files={OWNER_FILES} auth=cognito"]


@pytest.mark.parametrize(("ps", "db", "files"), [("owner", OWNER_DB, OWNER_FILES), ("none", V5_DB, V5_FILES)])
def test_ma148_auth_restarts_on_the_files_beside_the_database_that_is_up(
    fakes: Fakes, ps: str, db: str, files: str
) -> None:
    ran = fakes.run_on_a_terminal(STACK, "auth", ps=ps, FAKE_API_ID="api1", FAKE_API_MODE="cognito")
    assert ran.returncode == 0, ran.stderr
    assert ups(fakes) == [f"env db={db} files={files} auth=cognito"]


# keep: household-v5's, by anyone


def test_ma148_keep_hands_household_v5s_file_to_the_seed_at_the_laptops_addresses(
    fakes: Fakes, copied: Path, slip: Path
) -> None:
    done = fakes.run(copied, "keep", "fixed_deposit_1", str(slip), "--caption", "a made-up slip", **V5_UP)
    assert done.returncode == 0, done.stderr
    assert seeded(fakes) == [
        f"seed keep local fixed_deposit_1 {slip} --caption a made-up slip",
        "seedenv ddb=http://127.0.0.1:8000 s3=http://127.0.0.1:7070 bucket=mypaisa-local-documents",
    ]
    assert HIDDEN_NAME not in done.stdout + done.stderr


def test_ma148_keep_makes_a_relative_path_whole_and_passes_the_member(fakes: Fakes, copied: Path, slip: Path) -> None:
    """The seed runs from backend/, so the path it is handed is whole; flags may come in any order."""
    env = fakes.environ("none", "", V5_UP)
    fakes.log.write_text("", encoding="utf-8")
    done = subprocess.run(  # noqa: S603 - the repo's own script, copied, fixed arguments
        [BASH, str(copied), "keep", "--member", "mashu", "fixed_deposit_1", slip.name],
        env=env,
        cwd=slip.parent,
        capture_output=True,
        text=True,
        timeout=60,
        check=False,
        stdin=subprocess.DEVNULL,
    )
    assert done.returncode == 0, done.stderr
    whole = slip.resolve()
    assert seeded(fakes)[0] in {
        f"seed keep local fixed_deposit_1 {whole} --member mashu",
        f"seed keep local fixed_deposit_1 {slip} --member mashu",
    }
    assert seeded(fakes)[0].split()[4].startswith("/")


KEEP_REFUSALS = {
    "the owner's database is up": ({"FAKE_PS": "owner", **V5_UP}, "the owner's own database is up"),
    "household-v5's database is down": ({"FAKE_V5_FILES": "up"}, "household-v5's database is not up"),
    "its files are down": ({"FAKE_V5": "up"}, "household-v5's files store is not up"),
    "docker cannot say": ({"FAKE_PS": "fail", **V5_UP}, "docker ps failed"),
}


@pytest.mark.parametrize(("state", "says"), KEEP_REFUSALS.values(), ids=KEEP_REFUSALS.keys())
def test_ma148_keep_on_household_v5_needs_its_database_and_files_up_and_the_owners_down(
    fakes: Fakes, copied: Path, slip: Path, state: dict[str, str], says: str
) -> None:
    extra = {k: v for k, v in state.items() if k != "FAKE_PS"}
    done = fakes.run(copied, "keep", "fixed_deposit_1", str(slip), ps=state.get("FAKE_PS", "none"), **extra)
    assert done.returncode != 0
    assert says in done.stderr, done.stderr
    assert seeded(fakes) == []
    assert HIDDEN_NAME not in done.stdout + done.stderr


ARG_REFUSALS = {
    "no file": (("keep", "fixed_deposit_1"), "keep takes [--owner] <record-id> <file>"),
    "nothing": (("keep",), "keep takes [--owner] <record-id> <file>"),
    "two files": (("keep", "fixed_deposit_1", "{slip}", "{slip}"), "one record id and one file"),
    "an unknown flag": (("keep", "fixed_deposit_1", "{slip}", "--captoin", "x"), "keep takes [--owner]"),
    "a caption with no text": (("keep", "fixed_deposit_1", "{slip}", "--caption"), "--caption takes a text"),
    "a member with no id": (("keep", "fixed_deposit_1", "{slip}", "--member"), "--member takes a member id"),
    "an empty member": (("keep", "fixed_deposit_1", "{slip}", "--member", ""), "--member takes a member id"),
    "a file that is not there": (("keep", "fixed_deposit_1", "{gone}"), "not a file this shell can read"),
    "a folder": (("keep", "fixed_deposit_1", "{folder}"), "not a file this shell can read"),
}


@pytest.mark.parametrize(("args", "says"), ARG_REFUSALS.values(), ids=ARG_REFUSALS.keys())
def test_ma148_keep_refuses_what_it_cannot_read_without_naming_the_file(
    fakes: Fakes, copied: Path, slip: Path, args: tuple[str, ...], says: str
) -> None:
    gone = slip.parent / ("gone-" + HIDDEN_NAME)
    filled = [a.format(slip=slip, gone=gone, folder=slip.parent) for a in args]
    done = fakes.run(copied, *filled, **V5_UP)
    assert done.returncode == 2, done.stderr
    assert says in done.stderr, done.stderr
    assert seeded(fakes) == []
    assert fakes.calls() == [], "refused before docker is asked anything"
    assert HIDDEN_NAME not in done.stdout + done.stderr


def test_ma148_keep_says_when_the_seed_is_missing(fakes: Fakes, copied: Path, slip: Path) -> None:
    (copied.parents[1] / "seed.sh").unlink()
    done = fakes.run(copied, "keep", "fixed_deposit_1", str(slip), **V5_UP)
    assert done.returncode == 3
    assert "scripts/seed.sh is missing or not executable; nothing written" in done.stderr


def test_ma148_the_real_stack_sh_hands_keep_to_the_repos_own_seed_sh() -> None:
    """The copy above proves the handover; this holds that the repo's own stack.sh names the repo's own seed.sh."""
    text = STACK.read_text(encoding="utf-8")
    assert '"$repo/scripts/seed.sh" "${kept[@]}"' in text
    assert 'kept=("$cmd" local ' in text


# keep --owner: his alone


def test_ma148_keep_owner_is_refused_under_claude_code_before_docker(fakes: Fakes, copied: Path, slip: Path) -> None:
    done = fakes.run(copied, "keep", "--owner", "fixed_deposit_1", str(slip), ps="owner", **OWNER_UP)
    assert done.returncode == 2
    assert "keep --owner is the owner's alone: it is refused inside Claude Code" in done.stderr
    assert fakes.calls() == []


@pytest.mark.parametrize("mark", ["CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT"])
def test_ma148_keep_owner_is_refused_under_either_mark(fakes: Fakes, copied: Path, slip: Path, mark: str) -> None:
    done = fakes.run(copied, "keep", "--owner", "fixed_deposit_1", str(slip), ps="owner", **{mark: "1"}, **OWNER_UP)
    assert done.returncode == 2
    assert "refused inside Claude Code" in done.stderr
    assert fakes.calls() == []


def test_ma148_keep_owner_is_refused_with_no_terminal(fakes: Fakes, copied: Path, slip: Path) -> None:
    done = fakes.run(copied, "keep", "--owner", "fixed_deposit_1", str(slip), ps="owner", CLAUDECODE="", **OWNER_UP)
    assert done.returncode == 2
    assert "keep --owner runs only from the owner's own interactive terminal" in done.stderr
    assert fakes.calls() == []


@pytest.mark.parametrize(
    ("state", "says"),
    [
        ({"FAKE_PS": "none", **OWNER_UP}, "the owner's database is not up"),
        ({"FAKE_PS": "owner"}, "the owner's files store is not up"),
        ({"FAKE_PS": "fail", **OWNER_UP}, "docker ps failed"),
    ],
    ids=["his database down", "his files down", "docker cannot say"],
)
def test_ma148_keep_owner_needs_his_database_and_files_up(
    fakes: Fakes, copied: Path, slip: Path, state: dict[str, str], says: str
) -> None:
    extra = {k: v for k, v in state.items() if k != "FAKE_PS"}
    ran = fakes.run_on_a_terminal(copied, "keep", "--owner", "fixed_deposit_1", str(slip), ps=state["FAKE_PS"], **extra)
    assert ran.returncode != 0
    assert says in ran.stderr, ran.stderr
    assert seeded(fakes) == []
    assert HIDDEN_NAME not in ran.stderr


def test_ma148_keep_owner_from_his_terminal_reaches_the_seed(fakes: Fakes, copied: Path, slip: Path) -> None:
    ran = fakes.run_on_a_terminal(
        copied, "keep", "fixed_deposit_1", "--owner", str(slip), "--caption", "the slip", ps="owner", **OWNER_UP
    )
    assert ran.returncode == 0, ran.stderr
    assert seeded(fakes) == [
        f"seed keep local fixed_deposit_1 {slip} --caption the slip",
        "seedenv ddb=http://127.0.0.1:8000 s3=http://127.0.0.1:7070 bucket=mypaisa-local-documents",
    ]
    assert HIDDEN_NAME not in ran.stderr


# link (MA-463): which figures the kept files gave, under keep's own guards


def test_ma463_link_hands_the_sources_to_the_seed_and_takes_nothing_else(
    fakes: Fakes, copied: Path, slip: Path
) -> None:
    done = fakes.run(copied, "link", "fixed_deposit_1", str(slip), **V5_UP)
    assert done.returncode == 0, done.stderr
    assert seeded(fakes)[0] == f"seed link local fixed_deposit_1 {slip}"
    assert HIDDEN_NAME not in done.stdout + done.stderr
    for extra in (("--caption", "x"), ("--member", "mashu"), (str(slip),)):
        refused = fakes.run(copied, "link", "fixed_deposit_1", str(slip), *extra, **V5_UP)
        assert refused.returncode == 2
        assert "link takes [--owner] <record-id> <sources.json>" in refused.stderr


def test_ma463_link_owner_is_his_alone(fakes: Fakes, copied: Path, slip: Path) -> None:
    under = fakes.run(copied, "link", "--owner", "fixed_deposit_1", str(slip), ps="owner", **OWNER_UP)
    assert under.returncode == 2
    assert "link --owner is the owner's alone: it is refused inside Claude Code" in under.stderr
    assert fakes.calls() == []
    plain = fakes.run(copied, "link", "fixed_deposit_1", str(slip), ps="owner", **V5_UP)
    assert "link without --owner is for household-v5's" in plain.stderr
    ran = fakes.run_on_a_terminal(copied, "link", "--owner", "fixed_deposit_1", str(slip), ps="owner", **OWNER_UP)
    assert ran.returncode == 0, ran.stderr
    assert seeded(fakes)[0] == f"seed link local fixed_deposit_1 {slip}"


# reset: household-v5's both; the owner's database alone, his files only with --files


def removed(fakes: Fakes) -> list[str]:
    return [c.removeprefix("docker volume rm ") for c in fakes.calls() if c.startswith("docker volume rm ")]


def test_ma148_reset_empties_household_v5s_database_and_its_files(fakes: Fakes) -> None:
    done = fakes.run(STACK, "reset")
    assert done.returncode == 0, done.stderr
    assert removed(fakes) == [V5_DB, V5_FILES]
    assert any(c.endswith("--profile images down") for c in fakes.composed())
    assert f"emptied {V5_DB} {V5_FILES}" in done.stdout


def test_ma148_reset_owner_empties_his_database_and_keeps_his_files(fakes: Fakes) -> None:
    done = fakes.run(STACK, "reset", "--owner", CLAUDECODE="")
    assert done.returncode == 0, done.stderr
    assert removed(fakes) == [OWNER_DB]
    assert f"kept {OWNER_FILES}" in done.stdout


@pytest.mark.parametrize("args", [("--owner", "--files"), ("--files", "--owner")])
def test_ma148_reset_owner_files_from_his_terminal_empties_both(fakes: Fakes, args: tuple[str, ...]) -> None:
    ran = fakes.run_on_a_terminal(STACK, "reset", *args)
    assert ran.returncode == 0, ran.stderr
    assert removed(fakes) == [OWNER_DB, OWNER_FILES]


def test_ma148_reset_owner_files_is_refused_with_no_terminal(fakes: Fakes) -> None:
    done = fakes.run(STACK, "reset", "--owner", "--files", CLAUDECODE="")
    assert done.returncode == 2
    assert "reset --owner --files runs only from the owner's own interactive terminal" in done.stderr
    assert fakes.calls() == []


def test_ma148_reset_owner_files_is_refused_under_claude_code(fakes: Fakes) -> None:
    done = fakes.run(STACK, "reset", "--owner", "--files")
    assert done.returncode == 2
    assert "reset --owner is the owner's alone: it is refused inside Claude Code" in done.stderr
    assert fakes.calls() == []


@pytest.mark.parametrize(
    ("args", "says"),
    [
        (("--files",), "--files goes with --owner"),
        (("--owner", "--owner"), "reset takes --owner once"),
        (("--owner", "--files", "--files"), "reset takes --files once"),
        (("--owner", "--file"), "reset takes --owner, --owner --files or nothing"),
    ],
)
def test_ma148_reset_refuses_any_other_form(fakes: Fakes, args: tuple[str, ...], says: str) -> None:
    done = fakes.run(STACK, "reset", *args)
    assert done.returncode == 2
    assert says in done.stderr, done.stderr
    assert fakes.calls() == []


def test_ma148_reset_says_when_the_files_volume_could_not_be_removed(fakes: Fakes) -> None:
    done = fakes.run(STACK, "reset", FAKE_VOLUME_RM_ON=V5_FILES, FAKE_VOLUME_RM=f"remove {V5_FILES}: volume is in use")
    assert done.returncode != 0
    assert f"could not empty {V5_FILES}" in done.stderr
    assert removed(fakes) == [V5_DB, V5_FILES]


def test_ma148_reset_of_files_never_made_is_no_fault(fakes: Fakes) -> None:
    done = fakes.run(STACK, "reset", FAKE_VOLUME_RM="get mypaisa-local-s3-v5: no such volume")
    assert done.returncode == 0, done.stderr
    assert removed(fakes) == [V5_DB, V5_FILES]


def test_ma148_the_usage_names_keep_and_both_resets() -> None:
    done = subprocess.run(  # noqa: S603 - the repo's own script, no command
        [BASH, str(STACK)], capture_output=True, text=True, timeout=30, check=False, stdin=subprocess.DEVNULL
    )
    assert done.returncode == 2
    usage = done.stdout
    assert "stack.sh keep [--owner] <record-id> <file> [--caption <text>] [--member <id>]" in usage
    assert "stack.sh reset             stop it and empty household-v5's database and its files" in usage
    assert "stack.sh reset --owner [--files]" in usage
    assert "stack.sh ps | logs [service]" in usage, "the usage still ends on its last command"


# ---------- the Docker proof: run by the lead, with MYPAISA_DOCKER_PROOF=1 ----------


def png_chunk(kind: bytes, data: bytes) -> bytes:
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)


def made_up_png(note: str) -> bytes:
    """A real 1x1 PNG whose text chunk carries `note`, so each run's file (and its document id) is its own."""
    header = struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + png_chunk(b"IHDR", header)
        + png_chunk(b"tEXt", b"Comment\x00" + note.encode())
        + png_chunk(b"IDAT", zlib.compress(b"\x00\x10\x80\x40"))
        + png_chunk(b"IEND", b"")
    )


def test_the_made_up_png_is_a_png() -> None:
    data = made_up_png("x")
    assert data.startswith(b"\x89PNG\r\n\x1a\n")
    assert data.endswith(png_chunk(b"IEND", b""))
    assert made_up_png("x") != made_up_png("y")


PROOF = os.environ.get("MYPAISA_DOCKER_PROOF") == "1"
RECORD = "fixed_deposit_1"  # household-v5's first fixed deposit (docs/design/figures/household-v5.json)


def documents_keys(s3: S3Client) -> set[str]:
    pages = s3.get_paginator("list_objects_v2").paginate(Bucket=config.BUCKET)
    return {item.get("Key", "") for page in pages for item in page.get("Contents", [])} - {""}


@pytest.mark.skipif(not PROOF, reason="the Docker proof runs on the real stack: MYPAISA_DOCKER_PROOF=1, owner's down")
def test_ma148_a_file_kept_on_household_v5_still_opens_after_down_and_up(tmp_path: Path) -> None:  # pragma: no cover
    """household-v5's stack is brought up, seeded, given a made-up PNG on a fixed deposit, then stopped and brought up
    again; the file is still in versitygw, byte for byte, and the api's Open answers a link that serves it. It stops
    the stack it started. stack.sh refuses it while the owner's database is up, or beside any AWS credential."""
    env = {k: v for k, v in os.environ.items() if k not in config.AWS_CREDENTIAL_VARIABLES}

    def stack(*args: str) -> None:
        subprocess.run([BASH, str(STACK), *args], env=env, check=True, timeout=600, stdin=subprocess.DEVNULL)  # noqa: S603

    data = made_up_png(f"made up for MA-148's proof {uuid.uuid4()}")
    png = tmp_path / "made-up-slip.png"
    png.write_bytes(data)
    s3 = cast("S3Client", aws.client("s3", f"http://{config.HOST}:{config.S3_PORT}"))
    stack("up")
    try:
        stack("seed")
        before = documents_keys(s3)
        stack("keep", RECORD, str(png), "--caption", "a made-up slip", "--member", "akash")
        new = documents_keys(s3) - before
        assert len(new) == 1, f"one new object, not {len(new)}"
        key = new.pop()
        stack("down")
        stack("up")
        assert s3.get_object(Bucket=config.BUCKET, Key=key)["Body"].read() == data
        document_id = key.rsplit("/", 1)[1]
        api = f"http://{config.HOST}:{config.API_PORT}"
        with httpx.Client(base_url=api, headers={"Origin": config.STUB_ORIGIN}, timeout=10) as http:
            http.post("/v1/auth/local", json={"member": "akash"}).raise_for_status()
            opened = http.post(f"/v1/documents/{document_id}/open", json={"from": "sheet"}).raise_for_status()
            url = str(opened.json()["url"])
        assert url.startswith(f"http://{config.HOST}:{config.S3_PORT}/")
        assert httpx.get(url, timeout=10).raise_for_status().content == data
    finally:
        stack("down")
