#!/usr/bin/env python3
"""The release's checks and its Lambda steps (MA-107, ARCHITECTURE §17.4).

.github/workflows/release.yml calls each subcommand; none of them reads a parameter's value. They drive the AWS CLI
and the GitHub CLI the runner already has, so the release adds no dependency.

  release.py ci-green --sha SHA --repo OWNER/REPO       CI passed on a push of SHA to main, or refuse
  release.py should-ship --sha SHA --repo OWNER/REPO    does SHA change anything prod does not run yet?
  release.py image-digest --sha SHA --repo OWNER/REPO [--target lambda] [--run-id ID]
                                                        the digest CI's Images job pushed for SHA, for dev's plan
  release.py image-keep --env dev --sha SHA --digest DIGEST
                                                        that image is still in ECR; tag it live-dev-SHA, which no
                                                        lifecycle rule expires
  release.py plan-digest PLAN.json [--expect DIGEST]    a digest of a plan's changes; refuse one that differs
  release.py secrets-safe PLAN.json                     a secrets root may create a parameter or change its tags
  release.py values-ready PLAN.json --env prod          a release that ships a Lambda waits for prod's values
  release.py lambdas snapshot|publish|rollback --env E [--snapshot FILE]
  release.py selftest                                   every refusal above, against canned answers

Exit 0 passes, 1 refuses (with the reason on stderr), 2 is a usage error.
"""

from __future__ import annotations

import argparse
import fnmatch
import hashlib
import io
import json
import os
import re
import subprocess
import sys
import zipfile
from collections.abc import Callable
from pathlib import Path
from typing import Any

REGION = "us-east-1"
SSM_PATH = "/mypaisa-agent/{env}/"
ALIAS = "live"

# What a release ships. A commit that changes none of these since the last commit prod ran asks nothing of Arun.
# The iOS app joins with its TestFlight stage (MA-167).
RELEASE_PATHS = [
    "infra/**",
    "backend/**",
    "web/**",
    "scripts/release.py",
    "scripts/smoke.py",
    ".github/workflows/release.yml",
]

# A secrets root may change a parameter's tags in place; any other change to one that exists would send an empty
# value or the placeholder over the value Arun put by hand (.claude/rules/aws-changes.md).
TAG_ATTRIBUTES = {"tags", "tags_all"}

# The images CI's Images job pushes on main (MA-237): one ECR repository, shared by dev and prod
# (infra/bootstrap/ecr.tf). Its image-digest-<target> artifact holds <registry>/<repository>@<digest>; the release
# takes the digest from the CI run of the very commit it ships and gives it to dev's plan as lambda_image_digest
# (MA-347, docs/backend/auth-design.md §4.5). Prod takes none until it has a pool (OQ-12).
IMAGE_REGISTRY = "545595341442.dkr.ecr.us-east-1.amazonaws.com"
IMAGE_REPOSITORY = "mypaisa"
IMAGE_VARIABLE = "lambda_image_digest"
# The repository keeps only the last five lambda-<sha> images, so the one an environment runs could expire under it.
# Before dev's plan the release tags that image live-<env>-<sha>, and a lifecycle rule keeps every live- image
# (infra/bootstrap/ecr.tf; review R1-a1 of MA-109). The tags are immutable, so the tag is added by putting the image's
# own manifest again under it. Prod keeps none until it takes a digest (OQ-12).
KEEP_TAG = "live-{env}-{sha}"
KEEP_ENVS = ("dev",)
MANIFEST_TYPES = ("application/vnd.docker.distribution.manifest.v2+json", "application/vnd.oci.image.manifest.v1+json")
RELEASE_WORKFLOW = Path(__file__).resolve().parent.parent / ".github" / "workflows" / "release.yml"

Runner = Callable[[list[str]], Any]
Fetcher = Callable[[str], bytes]


class Refused(Exception):
    """A check said no: the release stops here, with this reason."""


# --- The CLIs --------------------------------------------------------------------------------------------------------


def run_json(cmd: list[str]) -> Any:
    """Run a CLI that answers in JSON; any failure is a refusal (fail closed), never an empty answer."""
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=120, check=False)
    if proc.returncode != 0:
        raise Refused(f"{' '.join(cmd[:3])} failed: {proc.stderr.strip()[:500]}")
    out = proc.stdout.strip()
    return json.loads(out) if out else {}


def aws_cli(args: list[str]) -> Any:
    return run_json(["aws", *args, "--region", REGION, "--output", "json"])


def gh_cli(args: list[str]) -> Any:
    return run_json(["gh", "api", *args])


def gh_bytes(path: str) -> bytes:
    """A GitHub API answer that is not JSON (an artifact's zip); any failure is a refusal."""
    proc = subprocess.run(["gh", "api", path], capture_output=True, timeout=120, check=False)
    if proc.returncode != 0:
        raise Refused(f"gh api {path} failed: {proc.stderr.decode(errors='replace').strip()[:500]}")
    return proc.stdout


# --- CI is green ------------------------------------------------------------------------------------------------------


def ci_green(sha: str, repo: str, gh: Runner = gh_cli) -> str:
    """A run of CI on a push of exactly this commit to main concluded success."""
    runs = gh([f"repos/{repo}/actions/workflows/ci.yml/runs?head_sha={sha}&event=push&branch=main&per_page=50"])
    found = [r for r in runs.get("workflow_runs", []) if r.get("head_sha") == sha]
    if not found:
        raise Refused(f"no CI run on a push of {sha[:12]} to main: the gates have not run")
    if not any(r.get("conclusion") == "success" for r in found):
        states = ", ".join(sorted({str(r.get("conclusion") or r.get("status")) for r in found}))
        raise Refused(f"CI on {sha[:12]} has not passed ({states}): nothing is deployed")
    return f"CI passed on {sha[:12]}"


# --- Should this commit ship? -----------------------------------------------------------------------------------------


def last_prod_sha(repo: str, gh: Runner = gh_cli) -> str | None:
    """The commit of the latest deployment to the prod environment whose newest status is success."""
    deployments = gh(["--paginate", "--slurp", f"repos/{repo}/deployments?environment=prod&per_page=100"])
    flat = [d for page in deployments for d in page] if deployments and isinstance(deployments[0], list) else deployments
    for dep in sorted(flat or [], key=lambda d: d.get("created_at", ""), reverse=True):
        statuses = gh([f"repos/{repo}/deployments/{dep['id']}/statuses?per_page=1"])
        if statuses and statuses[0].get("state") == "success":
            return dep.get("sha")
    return None


def changed_files(base: str, sha: str) -> list[str] | None:
    """The files that differ between two commits, or None when base is not in this history."""
    known = subprocess.run(["git", "cat-file", "-e", f"{base}^{{commit}}"], capture_output=True, check=False)
    if known.returncode != 0:
        return None
    out = subprocess.run(["git", "diff", "--name-only", base, sha], capture_output=True, text=True, check=True)
    return [line for line in out.stdout.splitlines() if line]


def matches_release_paths(path: str) -> bool:
    for pattern in RELEASE_PATHS:
        if pattern.endswith("/**"):
            if path.startswith(pattern[:-2]):
                return True
        elif fnmatch.fnmatchcase(path, pattern):
            return True
    return False


def should_ship(sha: str, base: str | None, diff: Callable[[str, str], list[str] | None] = changed_files) -> tuple[bool, str]:
    if base is None:
        return True, "prod has never been deployed: this release ships"
    if base == sha:
        return False, f"prod already runs {sha[:12]}"
    files = diff(base, sha)
    if files is None:
        return True, f"prod's commit {base[:12]} is not in this history: this release ships"
    hits = [f for f in files if matches_release_paths(f)]
    if hits:
        shown = ", ".join(hits[:8]) + (f" and {len(hits) - 8} more" if len(hits) > 8 else "")
        return True, f"{len(hits)} released file(s) changed since prod's {base[:12]}: {shown}"
    return False, f"nothing a release ships changed since prod's {base[:12]} ({len(files)} file(s), none released)"


# --- The image this commit built --------------------------------------------------------------------------------------


def ci_run(sha: str, repo: str, run_id: str | None, gh: Runner = gh_cli) -> dict[str, Any]:
    """The CI run that passed on a push of exactly this commit to main in this repository: the one named (the run
    that started this release), else the newest such run (a release started by hand)."""
    def why_not(run: dict[str, Any]) -> str | None:
        if run.get("head_sha") != sha:
            return f"it ran on {str(run.get('head_sha'))[:12]}, not {sha[:12]}"
        if run.get("path") != ".github/workflows/ci.yml":
            return f"it is a run of {run.get('path')}, not CI"
        if run.get("event") != "push" or run.get("head_branch") != "main":
            return f"it ran on a {run.get('event')} to {run.get('head_branch')}, not a push to main"
        if (run.get("head_repository") or {}).get("full_name") != repo:
            return f"it ran on {(run.get('head_repository') or {}).get('full_name')}, not {repo}"
        if run.get("conclusion") != "success":
            return f"it has not passed ({run.get('conclusion') or run.get('status')})"
        return None

    if run_id is not None:
        if not run_id.isdigit():
            raise Refused(f"not a run id: {run_id!r}")
        run = gh([f"repos/{repo}/actions/runs/{run_id}"])
        reason = why_not(run)
        if reason:
            raise Refused(f"CI run {run_id} cannot give {sha[:12]} its image: {reason}")
        return run
    runs = gh([f"repos/{repo}/actions/workflows/ci.yml/runs?head_sha={sha}&event=push&branch=main&per_page=50"])
    passed = [r for r in runs.get("workflow_runs", []) if why_not(r) is None]
    if not passed:
        raise Refused(f"no CI run passed on a push of {sha[:12]} to main: no image was pushed for it")
    return max(passed, key=lambda r: str(r.get("created_at", "")))


def read_digest(blob: bytes, target: str) -> str:
    """The digest in an image-digest-<target> artifact: one file, <target>.txt, naming an image in MyPaisa's own
    repository by its sha256 digest. Anything else refuses."""
    want = f"{target}.txt"
    try:
        with zipfile.ZipFile(io.BytesIO(blob)) as zf:
            names = zf.namelist()
            if names != [want]:
                raise Refused(f"the image-digest-{target} artifact holds {names}, not just {want}")
            if zf.getinfo(want).file_size > 1024:
                raise Refused(f"{want} in the image-digest-{target} artifact is too big to be one image reference")
            text = zf.read(want).decode("ascii").strip()
    except (zipfile.BadZipFile, UnicodeDecodeError) as exc:
        raise Refused(f"the image-digest-{target} artifact cannot be read: {exc}") from exc
    found = re.fullmatch(rf"{re.escape(IMAGE_REGISTRY)}/{re.escape(IMAGE_REPOSITORY)}@(sha256:[0-9a-f]{{64}})", text)
    if not found:
        raise Refused(
            f"{want} does not name an image in {IMAGE_REGISTRY}/{IMAGE_REPOSITORY} by its sha256 digest: {text[:160]!r}"
        )
    return found.group(1)


def image_digest(
    sha: str,
    repo: str,
    target: str = "lambda",
    run_id: str | None = None,
    gh: Runner = gh_cli,
    fetch: Fetcher = gh_bytes,
) -> str:
    """The digest CI's Images job pushed for exactly this commit, read from that run's image-digest-<target>
    artifact. No run, no artifact, an expired one, one made from another commit, or two that disagree: refused, so
    dev's plan never runs on a guessed or stale image."""
    if not re.fullmatch(r"[0-9a-f]{40}", sha):
        raise Refused(f"not a commit: {sha!r}")
    run = ci_run(sha, repo, run_id, gh)
    name = f"image-digest-{target}"
    listing = gh([f"repos/{repo}/actions/runs/{run['id']}/artifacts?name={name}&per_page=100"])
    found = [a for a in listing.get("artifacts", []) if a.get("name") == name]
    if not found:
        raise Refused(
            f"CI run {run['id']} on {sha[:12]} left no {name} artifact: no {target} image was recorded for it"
        )
    live = [a for a in found if not a.get("expired")]
    if not live:
        raise Refused(f"the {name} artifact of CI run {run['id']} has expired (kept 90 days): rerun CI on {sha[:12]}")
    digests = set()
    for artifact in live:
        made_from = (artifact.get("workflow_run") or {}).get("head_sha")
        if made_from != sha:
            raise Refused(
                f"the {name} artifact {artifact.get('id')} was made from {str(made_from)[:12]}, not {sha[:12]}"
            )
        digests.add(read_digest(fetch(f"repos/{repo}/actions/artifacts/{artifact['id']}/zip"), target))
    if len(digests) != 1:
        raise Refused(
            f"CI run {run['id']} recorded {len(digests)} different {target} digests for {sha[:12]}: {sorted(digests)}"
        )
    return digests.pop()


def ecr_digest_of(answer: Any, what: str) -> str:
    details = (answer or {}).get("imageDetails") or []
    if len(details) != 1:
        raise Refused(f"ECR answered {len(details)} images for {what}, not one")
    return str(details[0].get("imageDigest"))


def keep_image(env: str, sha: str, digest: str, aws: Runner = aws_cli) -> str:
    """The image an environment is about to run is still in the repository, and carries live-<env>-<sha> once this
    returns, so the lifecycle never expires it while that environment runs it. Gone, unreadable, or the tag already on
    another image: refused, before any plan."""
    if env not in KEEP_ENVS:
        raise Refused(f"only {', '.join(KEEP_ENVS)} keeps its image yet; {env} takes no digest (OQ-12)")
    if not re.fullmatch(r"[0-9a-f]{40}", sha):
        raise Refused(f"not a commit: {sha!r}")
    if not re.fullmatch(r"sha256:[0-9a-f]{64}", digest):
        raise Refused(f"not an image digest: {digest!r}")
    repo = ["--repository-name", IMAGE_REPOSITORY]
    by_digest = ["--image-ids", f"imageDigest={digest}"]
    try:
        found = aws(["ecr", "describe-images", *repo, *by_digest])
    except Refused as exc:
        if "ImageNotFoundException" in str(exc):
            raise Refused(
                f"{IMAGE_REPOSITORY}@{digest} is no longer in ECR (expired by the lifecycle?): {env} cannot be planned "
                "on an image that is gone"
            ) from exc
        raise
    if ecr_digest_of(found, digest) != digest:
        raise Refused(f"ECR answered another image for {digest}")

    got = aws(["ecr", "batch-get-image", *repo, *by_digest, "--accepted-media-types", *MANIFEST_TYPES])
    if got.get("failures"):
        raise Refused(f"ECR could not give the manifest of {digest}: {got['failures']}")
    images = got.get("images") or []
    if len(images) != 1 or (images[0].get("imageId") or {}).get("imageDigest") != digest:
        raise Refused(f"ECR answered {len(images)} manifests for {digest}, not its own one")
    manifest = images[0].get("imageManifest")
    media_type = images[0].get("imageManifestMediaType")
    if not manifest or media_type not in MANIFEST_TYPES:
        raise Refused(f"the manifest of {digest} is empty or of a type a Lambda cannot run ({media_type})")

    tag = KEEP_TAG.format(env=env, sha=sha)
    try:
        aws(["ecr", "put-image", *repo, "--image-tag", tag, "--image-digest", digest,
             "--image-manifest", manifest, "--image-manifest-media-type", media_type])
    except Refused as exc:
        # The same image under the same tag (a rerun of this release) is what we want; anything else is not.
        if "(ImageAlreadyExistsException)" not in str(exc):
            raise
    # Whatever put-image said, the tag must now name this very digest.
    try:
        tagged = ecr_digest_of(aws(["ecr", "describe-images", *repo, "--image-ids", f"imageTag={tag}"]), tag)
    except Refused as exc:
        raise Refused(f"{tag} cannot be read back after tagging {digest}: {exc}") from exc
    if tagged != digest:
        raise Refused(f"{tag} names {tagged}, not {digest}: another image already holds the tag")
    return f"{IMAGE_REPOSITORY}@{digest} is in ECR and kept as {tag}"


def strip_comments(text: str) -> str:
    return "\n".join(line for line in text.splitlines() if not line.lstrip().startswith("#"))


def workflow_jobs(text: str) -> tuple[str, dict[str, str]]:
    """release.yml cut at its jobs: the text before 'jobs:', and each job's own lines by its id."""
    lines = strip_comments(text).splitlines()
    try:
        start = lines.index("jobs:")
    except ValueError as exc:
        raise Refused("release.yml has no 'jobs:' block") from exc
    jobs: dict[str, list[str]] = {}
    current = None
    for line in lines[start + 1 :]:
        header = re.fullmatch(r"  ([A-Za-z0-9_-]+):\s*", line)
        if header:
            current = header.group(1)
            jobs[current] = []
        elif current is not None:
            jobs[current].append(line)
    return "\n".join(lines[:start]), {k: "\n".join(v) for k, v in jobs.items()}


def job_steps(body: str) -> list[str]:
    """A job's steps, each its own lines, cut where release.yml starts a step ('      - ')."""
    steps: list[list[str]] = []
    for line in body.splitlines():
        if line.startswith("      - "):
            steps.append([line])
        elif steps and (line.startswith("        ") or not line.strip()):
            steps[-1].append(line)
        elif steps:
            break  # the steps: block ended; nothing after it is a step
    return ["\n".join(s) for s in steps]


DIGEST_FROM_IMAGE = "${{ steps.image.outputs.digest }}"


def workflow_wiring(text: str) -> str:
    """release.yml gives this commit's lambda digest to dev's plan, and nothing of it to any other job or to the
    workflow's own env: prod has no pool yet (OQ-12), so a digest that reached its plan would be a change Arun did not
    ask for. The digest is the one the image-digest step read, and dev keeps that image (live-dev-<sha>) after its
    credentials and before its plan."""
    preamble, jobs = workflow_jobs(text)
    for job in ("dev", "prod-plan", "prod"):
        if job not in jobs:
            raise Refused(f"release.yml has no '{job}' job")
    dev = jobs["dev"]
    if "scripts/release.py image-digest" not in dev:
        raise Refused("the dev job reads no image digest (release.py image-digest)")
    if not re.search(rf'-var[= ]"?{IMAGE_VARIABLE}=\$', dev):
        raise Refused(f"the dev job's plan is not given {IMAGE_VARIABLE}")

    steps = job_steps(dev)

    def index(what: str, test: Callable[[str], bool]) -> int:
        found = [i for i, s in enumerate(steps) if test(s)]
        if len(found) != 1:
            raise Refused(f"the dev job has {len(found)} steps that {what}, not one")
        return found[0]

    image = index("carry 'id: image'", lambda s: re.search(r"^\s+(- )?id: image\s*$", s, re.MULTILINE) is not None)
    if "scripts/release.py image-digest" not in steps[image]:
        raise Refused("the dev step with 'id: image' does not run release.py image-digest")
    creds = index("assume a role", lambda s: "aws-actions/configure-aws-credentials@" in s)
    keep = index("keep the image (release.py image-keep)", lambda s: "scripts/release.py image-keep" in s)
    passes_digest = re.compile(rf'-var[= ]"?{IMAGE_VARIABLE}=\$')
    plan = index(f"pass {IMAGE_VARIABLE} to a plan", lambda s: passes_digest.search(s) is not None)
    if "--env dev" not in steps[keep]:
        raise Refused("the dev job keeps its image under another environment's tag, not live-dev-")
    for name, i in (("keeps the image", keep), ("plans", plan)):
        values = re.findall(r"^\s+LAMBDA_IMAGE_DIGEST:\s*(.*?)\s*$", steps[i], re.MULTILINE)
        if values != [DIGEST_FROM_IMAGE]:
            raise Refused(
                f"the dev step that {name} sets LAMBDA_IMAGE_DIGEST to {values or 'nothing'}, not {DIGEST_FROM_IMAGE}"
            )
    if not image < keep:
        raise Refused("the dev job keeps its image before the image-digest step has read it")
    if not creds < keep < plan:
        raise Refused("the dev job must keep its image after its credentials and before its plan")

    marks = (IMAGE_VARIABLE, "image-digest", "image-keep", "live-")
    if any(m in preamble for m in marks):
        raise Refused(f"release.yml sets {IMAGE_VARIABLE} for every job, prod's included; prod has no pool yet (OQ-12)")
    leaks = sorted(job for job, body in jobs.items() if job != "dev" and any(m in body for m in marks))
    if leaks:
        raise Refused(
            f"{', '.join(leaks)} passes an image digest, but only dev takes one; prod has no pool yet (OQ-12)"
        )
    return f"release.yml gives {IMAGE_VARIABLE} to dev's plan only"


# --- Plans ------------------------------------------------------------------------------------------------------------


def load_plan(path: str) -> dict[str, Any]:
    try:
        plan = json.loads(Path(path).read_text())
    except (OSError, ValueError) as exc:
        raise Refused(f"cannot read the plan {path}: {exc}") from exc
    if not isinstance(plan, dict) or "format_version" not in plan:
        raise Refused(f"{path} is not a plan from 'terraform show -json'")
    return plan


def plan_digest(plan: dict[str, Any]) -> str:
    """What the plan would change: every resource change but the no-ops, and the outputs. Two plans of the same
    configuration against the same state and the same account digest alike; anything that moved in between does not."""
    changes = []
    for rc in plan.get("resource_changes") or []:
        change = rc.get("change") or {}
        if change.get("actions") == ["no-op"]:
            continue
        changes.append(
            {
                "address": rc.get("address"),
                "actions": change.get("actions"),
                "before": change.get("before"),
                "after": change.get("after"),
                "after_unknown": change.get("after_unknown"),
            }
        )
    body = {
        "resource_changes": sorted(changes, key=lambda c: str(c["address"])),
        "output_changes": plan.get("output_changes") or {},
    }
    return hashlib.sha256(json.dumps(body, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def resources(module: dict[str, Any] | None) -> list[dict[str, Any]]:
    if not module:
        return []
    found = list(module.get("resources") or [])
    for child in module.get("child_modules") or []:
        found.extend(resources(child))
    return found


def ships_lambda(plan: dict[str, Any]) -> bool:
    """The configuration prod would run after this plan holds a Lambda function."""
    planned = (plan.get("planned_values") or {}).get("root_module")
    return any(r.get("type") == "aws_lambda_function" for r in resources(planned))


def changed_attributes(change: dict[str, Any]) -> set[str]:
    before = change.get("before") or {}
    after = change.get("after") or {}
    unknown = change.get("after_unknown") or {}
    keys = set(before) | set(after) | set(unknown)
    return {k for k in keys if before.get(k) != after.get(k) or unknown.get(k)}


def parameter_changes_allowed(plan: dict[str, Any]) -> list[str]:
    """Each change a secrets root may make: create a parameter, or change an existing one's tags. Anything else
    refuses, with every offending change named."""
    allowed, refused = [], []
    for rc in plan.get("resource_changes") or []:
        address = rc.get("address", "?")
        change = rc.get("change") or {}
        actions = change.get("actions") or []
        if actions in (["no-op"], ["read"]):
            continue
        if actions == ["create"]:
            allowed.append(f"create {address}")
        elif actions == ["update"]:
            attrs = changed_attributes(change)
            if attrs and attrs <= TAG_ATTRIBUTES:
                allowed.append(f"retag {address}")
            else:
                refused.append(f"{address} changes {', '.join(sorted(attrs)) or 'nothing it names'}")
        else:
            refused.append(f"{address} would be {' then '.join(actions)}")
    if refused:
        raise Refused(
            "a secrets root may only create a parameter or change its tags; a change to an existing parameter sends "
            "an empty value or the placeholder over the value put by hand (.claude/rules/aws-changes.md): "
            + "; ".join(refused)
        )
    return allowed


# --- Prod's values ----------------------------------------------------------------------------------------------------


def parameter_versions(env: str, aws: Runner = aws_cli) -> dict[str, int]:
    """Every parameter under the environment's path, by name, with its version. DescribeParameters returns the
    metadata only, never a value."""
    answer = aws(
        [
            "ssm",
            "describe-parameters",
            "--parameter-filters",
            f"Key=Path,Option=Recursive,Values={SSM_PATH.format(env=env)}",
        ]
    )
    return {p["Name"]: int(p.get("Version", 0)) for p in answer.get("Parameters", [])}


def values_ready(plan: dict[str, Any], env: str, aws: Runner = aws_cli) -> str:
    """A release that ships a Lambda refuses the environment while any of its parameters is still at version 1, the
    placeholder Terraform wrote (Arun, 24 Nov 2026, MA-107). One that ships none runs against the placeholders."""
    if not ships_lambda(plan):
        return "ships no Lambda: the read-only smoke runs against the placeholders"
    versions = parameter_versions(env, aws)
    if not versions:
        raise Refused(f"ships a Lambda, but no parameter exists under {SSM_PATH.format(env=env)}")
    waiting = sorted(name for name, version in versions.items() if version <= 1)
    if waiting:
        raise Refused(
            f"ships a Lambda while {len(waiting)} {env} parameter(s) still hold Terraform's placeholder (version 1); "
            f"Arun puts their values first: {', '.join(waiting)}"
        )
    return f"ships a Lambda, and all {len(versions)} {env} parameters hold a value put by hand"


# --- The Lambdas' live aliases ----------------------------------------------------------------------------------------


def functions(env: str, aws: Runner = aws_cli) -> list[str]:
    """MyPaisa's Lambda functions in one environment, found by their tags."""
    answer = aws(
        [
            "resourcegroupstaggingapi",
            "get-resources",
            "--resource-type-filters",
            "lambda:function",
            "--tag-filters",
            "Key=app,Values=mypaisa",
            f"Key=env,Values={env}",
        ]
    )
    arns = [m["ResourceARN"] for m in answer.get("ResourceTagMappingList", [])]
    names = sorted(arn.split(":function:", 1)[1].split(":", 1)[0] for arn in arns)
    wrong = [n for n in names if not n.startswith(f"mypaisa-{env}-")]
    if wrong:
        raise Refused(f"functions tagged env={env} carry another environment's name: {', '.join(wrong)}")
    return names


def snapshot(env: str, aws: Runner = aws_cli) -> dict[str, str]:
    """The version each function's live alias points to now: what a rollback goes back to."""
    taken = {}
    for name in functions(env, aws):
        try:
            alias = aws(["lambda", "get-alias", "--function-name", name, "--name", ALIAS])
        except Refused as exc:
            raise Refused(f"{name} has no '{ALIAS}' alias to deploy behind: {exc}") from exc
        taken[name] = str(alias["FunctionVersion"])
    return taken


def publish(env: str, aws: Runner = aws_cli) -> dict[str, str]:
    """Publish each function's code as a new version and move its live alias to it."""
    moved = {}
    for name in functions(env, aws):
        aws(["lambda", "wait", "function-updated-v2", "--function-name", name])
        version = str(aws(["lambda", "publish-version", "--function-name", name])["Version"])
        aws(["lambda", "update-alias", "--function-name", name, "--name", ALIAS, "--function-version", version])
        moved[name] = version
    return moved


def rollback(taken: dict[str, str], aws: Runner = aws_cli) -> dict[str, str]:
    """Every live alias back to the version the snapshot holds. A failure on one does not stop the others."""
    failed = []
    for name, version in sorted(taken.items()):
        try:
            aws(["lambda", "update-alias", "--function-name", name, "--name", ALIAS, "--function-version", version])
        except Refused as exc:
            failed.append(f"{name}: {exc}")
    if failed:
        raise Refused("rollback left some aliases where they were: " + "; ".join(failed))
    return taken


# --- The commands -----------------------------------------------------------------------------------------------------


def summary(line: str) -> None:
    """Say it in the log, and in the run's summary when there is one."""
    print(line)
    path = os.environ.get("GITHUB_STEP_SUMMARY")
    if path:
        with open(path, "a", encoding="utf-8") as fh:
            fh.write(line + "\n\n")


def output(name: str, value: str) -> None:
    path = os.environ.get("GITHUB_OUTPUT")
    if path:
        with open(path, "a", encoding="utf-8") as fh:
            fh.write(f"{name}={value}\n")


def cmd_lambdas(args: argparse.Namespace) -> None:
    if args.action == "snapshot":
        taken = snapshot(args.env)
        Path(args.snapshot).write_text(json.dumps(taken, indent=2, sort_keys=True))
        summary(f"**{args.env}**: {len(taken)} live alias(es) recorded for a rollback" if taken else f"**{args.env}**: no Lambda yet: nothing to roll back to")
    elif args.action == "publish":
        moved = publish(args.env)
        if moved:
            summary(f"**{args.env}**: live moved to " + ", ".join(f"{n} v{v}" for n, v in moved.items()))
        else:
            summary(f"**{args.env}**: no Lambda yet: no version to publish, no alias to move")
    else:
        try:
            taken = json.loads(Path(args.snapshot).read_text())
        except (OSError, ValueError) as exc:
            raise Refused(f"cannot read the snapshot {args.snapshot}: {exc}") from exc
        rollback(taken)
        summary(
            f"**{args.env}**: rolled back: " + ", ".join(f"{n} to v{v}" for n, v in sorted(taken.items()))
            if taken
            else f"**{args.env}**: no Lambda: nothing to roll back"
        )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    sub = parser.add_subparsers(dest="cmd", required=True)

    p = sub.add_parser("ci-green")
    p.add_argument("--sha", required=True)
    p.add_argument("--repo", required=True)

    p = sub.add_parser("should-ship")
    p.add_argument("--sha", required=True)
    p.add_argument("--repo", required=True)

    p = sub.add_parser("image-digest")
    p.add_argument("--sha", required=True)
    p.add_argument("--repo", required=True)
    p.add_argument("--target", default="lambda", choices=["lambda", "stream"])
    p.add_argument("--run-id", help="the CI run that started this release; without it, the newest that passed")

    p = sub.add_parser("image-keep")
    p.add_argument("--env", required=True, choices=list(KEEP_ENVS))
    p.add_argument("--sha", required=True)
    p.add_argument("--digest", required=True)

    p = sub.add_parser("plan-digest")
    p.add_argument("plan")
    p.add_argument("--expect")

    p = sub.add_parser("secrets-safe")
    p.add_argument("plan")

    p = sub.add_parser("values-ready")
    p.add_argument("plan")
    p.add_argument("--env", required=True, choices=["dev", "prod"])

    p = sub.add_parser("lambdas")
    p.add_argument("action", choices=["snapshot", "publish", "rollback"])
    p.add_argument("--env", required=True, choices=["dev", "prod"])
    p.add_argument("--snapshot", help="the snapshot file: written by snapshot, read by rollback")

    sub.add_parser("selftest")

    args = parser.parse_args(argv)
    if args.cmd == "lambdas" and args.action in ("snapshot", "rollback") and not args.snapshot:
        parser.error(f"lambdas {args.action} needs --snapshot FILE")

    try:
        if args.cmd == "ci-green":
            summary(ci_green(args.sha, args.repo))
        elif args.cmd == "should-ship":
            ship, why = should_ship(args.sha, last_prod_sha(args.repo))
            output("ship", "true" if ship else "false")
            summary(why)
        elif args.cmd == "image-digest":
            digest = image_digest(args.sha, args.repo, args.target, args.run_id)
            output("digest", digest)
            summary(f"{args.target} image for `{args.sha[:12]}`: `{IMAGE_REGISTRY}/{IMAGE_REPOSITORY}@{digest}`")
        elif args.cmd == "image-keep":
            summary(keep_image(args.env, args.sha, args.digest))
        elif args.cmd == "plan-digest":
            digest = plan_digest(load_plan(args.plan))
            output("digest", digest)
            if args.expect is not None and digest != args.expect:
                raise Refused(
                    f"this plan ({digest[:12]}) is not the one Arun reviewed ({args.expect[:12]}): something changed "
                    "in prod or in its state since; run the release again and read its new plan"
                )
            summary(f"plan digest {digest[:12]}" + (" matches the plan Arun reviewed" if args.expect else ""))
        elif args.cmd == "secrets-safe":
            allowed = parameter_changes_allowed(load_plan(args.plan))
            summary(f"secrets root: {len(allowed)} change(s), each a create or a retag" + (": " + "; ".join(allowed) if allowed else ""))
        elif args.cmd == "values-ready":
            plan = load_plan(args.plan)
            output("ships_lambda", "true" if ships_lambda(plan) else "false")
            summary(values_ready(plan, args.env))
        elif args.cmd == "lambdas":
            cmd_lambdas(args)
        else:
            return selftest()
    except Refused as exc:
        print(f"release: refused: {exc}", file=sys.stderr)
        summary(f"**Refused:** {exc}")
        return 1
    return 0


# --- The selftest -----------------------------------------------------------------------------------------------------


def _plan(changes: list[tuple[str, list[str], dict, dict]], lambdas: int = 0) -> dict[str, Any]:
    return {
        "format_version": "1.2",
        "resource_changes": [
            {"address": a, "change": {"actions": acts, "before": b, "after": af, "after_unknown": {}}}
            for a, acts, b, af in changes
        ],
        "planned_values": {
            "root_module": {
                "child_modules": [
                    {"resources": [{"type": "aws_lambda_function", "name": f"f{i}"} for i in range(lambdas)]}
                ]
            }
        },
    }


class FakeAws:
    """Canned answers by the CLI's service and operation; every call is recorded."""

    def __init__(self, answers: dict[str, Any]) -> None:
        self.answers = answers
        self.calls: list[list[str]] = []

    def __call__(self, args: list[str]) -> Any:
        self.calls.append(args)
        key = " ".join(args[:2])
        if key == "lambda get-alias" or key == "lambda update-alias":
            key = f"{key} {args[args.index('--function-name') + 1]}"
        answer = self.answers.get(key, self.answers.get(" ".join(args[:2])))
        if isinstance(answer, Exception):
            raise answer
        if answer is None:
            raise Refused(f"unexpected call: {' '.join(args)}")
        return answer


def selftest() -> int:
    cases: list[tuple[str, Callable[[], Any], str | None]] = []

    def expect(name: str, fn: Callable[[], Any], refusal: str | None = None) -> None:
        cases.append((name, fn, refusal))

    # ci-green
    def gh_runs(*runs: tuple[str, str]) -> Runner:
        return lambda _args: {"workflow_runs": [{"head_sha": s, "conclusion": c, "status": "completed"} for s, c in runs]}

    expect("ci-green: a passing run on the commit", lambda: ci_green("a" * 40, "o/r", gh_runs(("a" * 40, "success"))))
    expect("ci-green: no run", lambda: ci_green("a" * 40, "o/r", gh_runs()), "no CI run")
    expect("ci-green: a failed run", lambda: ci_green("a" * 40, "o/r", gh_runs(("a" * 40, "failure"))), "has not passed")
    expect("ci-green: a run still going", lambda: ci_green("a" * 40, "o/r", lambda _a: {"workflow_runs": [{"head_sha": "a" * 40, "conclusion": None, "status": "in_progress"}]}), "has not passed")
    expect("ci-green: another commit's pass", lambda: ci_green("a" * 40, "o/r", gh_runs(("b" * 40, "success"))), "no CI run")

    # should-ship
    def ship(sha: str, base: str | None, files: list[str] | None) -> bool:
        return should_ship(sha, base, lambda _b, _s: files)[0]

    expect("should-ship: never deployed", lambda: _true(ship("s", None, [])))
    expect("should-ship: prod already runs it", lambda: _true(not ship("s", "s", ["infra/x.tf"])))
    expect("should-ship: an infra change", lambda: _true(ship("s", "b", ["docs/a.md", "infra/dev/main.tf"])))
    expect("should-ship: the workflow itself", lambda: _true(ship("s", "b", [".github/workflows/release.yml"])))
    expect("should-ship: the smoke runner", lambda: _true(ship("s", "b", ["scripts/smoke.py"])))
    expect("should-ship: docs only", lambda: _true(not ship("s", "b", ["docs/a.md", "PLAN.md", "scripts/plan_sync.py"])))
    expect("should-ship: prod's commit unknown", lambda: _true(ship("s", "b", None)))
    expect("should-ship: a lookalike path", lambda: _true(not ship("s", "b", ["infrastructure.md", "webhooks.md"])))

    # plan-digest
    base = _plan([("module.m.aws_s3_bucket.this[\"site\"]", ["create"], {}, {"bucket": "x"})])
    same = _plan([("module.m.aws_s3_bucket.this[\"site\"]", ["create"], {}, {"bucket": "x"})])
    moved = _plan([("module.m.aws_s3_bucket.this[\"site\"]", ["create"], {}, {"bucket": "y"})])
    noop = _plan(
        [
            ("module.m.aws_s3_bucket.this[\"site\"]", ["create"], {}, {"bucket": "x"}),
            ("module.m.aws_dynamodb_table.core", ["no-op"], {"a": 1}, {"a": 1}),
        ]
    )
    expect("plan-digest: the same plan twice", lambda: _true(plan_digest(base) == plan_digest(same)))
    expect("plan-digest: a value moved", lambda: _true(plan_digest(base) != plan_digest(moved)))
    expect("plan-digest: no-ops do not count", lambda: _true(plan_digest(base) == plan_digest(noop)))
    expect("plan-digest: an output changed", lambda: _true(plan_digest(base) != plan_digest({**base, "output_changes": {"x": {"after": 1}}})))

    # secrets-safe
    p = "module.secrets.aws_ssm_parameter.this[\"anthropic/api_key\"]"
    old = {"name": "/mypaisa-agent/prod/anthropic/api_key", "value_wo_version": 1, "description": "d", "tags": {}}
    expect("secrets-safe: a new parameter", lambda: parameter_changes_allowed(_plan([(p, ["create"], {}, old)])))
    expect("secrets-safe: nothing to do", lambda: parameter_changes_allowed(_plan([(p, ["no-op"], old, old)])))
    expect("secrets-safe: a new tag", lambda: parameter_changes_allowed(_plan([(p, ["update"], old, {**old, "tags": {"x": "1"}, "tags_all": {"x": "1"}})])))
    expect("secrets-safe: the placeholder bumped", lambda: parameter_changes_allowed(_plan([(p, ["update"], old, {**old, "value_wo_version": 2})])), "value_wo_version")
    expect("secrets-safe: a description changed", lambda: parameter_changes_allowed(_plan([(p, ["update"], old, {**old, "description": "e"})])), "description")
    expect("secrets-safe: a tag and the description", lambda: parameter_changes_allowed(_plan([(p, ["update"], old, {**old, "tags": {"x": "1"}, "description": "e"})])), "description")
    expect("secrets-safe: replaced", lambda: parameter_changes_allowed(_plan([(p, ["delete", "create"], old, old)])), "delete then create")
    expect("secrets-safe: created before destroyed", lambda: parameter_changes_allowed(_plan([(p, ["create", "delete"], old, old)])), "create then delete")
    expect("secrets-safe: deleted", lambda: parameter_changes_allowed(_plan([(p, ["delete"], old, None)])), "would be delete")
    expect("secrets-safe: an update that names nothing", lambda: parameter_changes_allowed(_plan([(p, ["update"], old, old)])), "nothing it names")

    # values-ready
    def params(**versions: int) -> FakeAws:
        return FakeAws({"ssm describe-parameters": {"Parameters": [{"Name": f"/mypaisa-agent/prod/{k}", "Version": v} for k, v in versions.items()]}})

    expect("values-ready: no Lambda, placeholders", lambda: values_ready(_plan([], lambdas=0), "prod", params(a=1, b=1)))
    expect("values-ready: a Lambda, every value put", lambda: values_ready(_plan([], lambdas=1), "prod", params(a=2, b=5)))
    expect("values-ready: a Lambda, one placeholder", lambda: values_ready(_plan([], lambdas=1), "prod", params(a=2, b=1)), "/mypaisa-agent/prod/b")
    expect("values-ready: a Lambda, no parameters", lambda: values_ready(_plan([], lambdas=1), "prod", params()), "no parameter exists")
    expect("values-ready: the SSM call fails", lambda: values_ready(_plan([], lambdas=1), "prod", FakeAws({"ssm describe-parameters": Refused("AccessDenied")})), "AccessDenied")
    no_values = FakeAws({"ssm describe-parameters": {"Parameters": [{"Name": "/mypaisa-agent/prod/a", "Version": 2}]}})
    values_ready(_plan([], lambdas=1), "prod", no_values)
    expect("values-ready: never asks for a value", lambda: _true(all("get-parameter" not in " ".join(c) and "--with-decryption" not in c for c in no_values.calls)))

    # lambdas
    none = FakeAws({"resourcegroupstaggingapi get-resources": {"ResourceTagMappingList": []}})
    expect("lambdas: none to snapshot", lambda: _true(snapshot("prod", none) == {}))
    expect("lambdas: none to publish", lambda: _true(publish("prod", none) == {}))
    expect("lambdas: an empty rollback", lambda: _true(rollback({}, none) == {}))

    arn = "arn:aws:lambda:us-east-1:1:function:mypaisa-prod-api"
    two = {
        "resourcegroupstaggingapi get-resources": {"ResourceTagMappingList": [{"ResourceARN": arn}, {"ResourceARN": arn.replace("api", "agent")}]},
        "lambda get-alias mypaisa-prod-api": {"FunctionVersion": "7"},
        "lambda get-alias mypaisa-prod-agent": {"FunctionVersion": "3"},
        "lambda wait": {},
        "lambda publish-version": {"Version": "8"},
        "lambda update-alias mypaisa-prod-api": {},
        "lambda update-alias mypaisa-prod-agent": {},
    }
    expect("lambdas: snapshot reads every live alias", lambda: _true(snapshot("prod", FakeAws(two)) == {"mypaisa-prod-agent": "3", "mypaisa-prod-api": "7"}))
    published = FakeAws(two)
    publish("prod", published)
    expect("lambdas: publish moves live to the new version", lambda: _true([c for c in published.calls if c[1] == "update-alias"] == [
        ["lambda", "update-alias", "--function-name", "mypaisa-prod-agent", "--name", "live", "--function-version", "8"],
        ["lambda", "update-alias", "--function-name", "mypaisa-prod-api", "--name", "live", "--function-version", "8"],
    ]))
    expect("lambdas: publish waits for the code before it publishes", lambda: _true(
        [c[1] for c in published.calls if c[0] == "lambda"][:3] == ["wait", "publish-version", "update-alias"]))
    rolled = FakeAws(two)
    rollback({"mypaisa-prod-api": "7", "mypaisa-prod-agent": "3"}, rolled)
    expect("lambdas: rollback restores every alias", lambda: _true(sorted(c[3] + "@" + c[7] for c in rolled.calls) == ["mypaisa-prod-agent@3", "mypaisa-prod-api@7"]))
    expect("lambdas: rollback goes on past a failure, then says so", lambda: rollback(
        {"mypaisa-prod-api": "7", "mypaisa-prod-agent": "3"},
        FakeAws({**two, "lambda update-alias mypaisa-prod-agent": Refused("throttled")})), "mypaisa-prod-agent")
    expect("lambdas: a function with no live alias", lambda: snapshot("prod", FakeAws({**two, "lambda get-alias mypaisa-prod-api": Refused("ResourceNotFound")})), "no 'live' alias")
    expect("lambdas: a dev function tagged prod", lambda: functions("prod", FakeAws({"resourcegroupstaggingapi get-resources": {"ResourceTagMappingList": [{"ResourceARN": arn.replace("prod", "dev")}]}})), "another environment's name")

    # image-digest: the lambda digest dev's plan takes, from the CI run of this very commit (MA-347)
    sha, other = "a" * 40, "b" * 40
    good = "sha256:" + "c" * 64
    ref = f"{IMAGE_REGISTRY}/{IMAGE_REPOSITORY}@{good}"

    def ci(run_sha: str = sha, **over: Any) -> dict[str, Any]:
        return {"id": 7, "head_sha": run_sha, "path": ".github/workflows/ci.yml", "event": "push", "head_branch": "main",
                "head_repository": {"full_name": "o/r"}, "conclusion": "success", "status": "completed",
                "created_at": "2026-12-13T10:00:00Z", **over}

    def art(i: int = 1, made_from: str = sha, expired: bool = False, name: str = "image-digest-lambda") -> dict[str, Any]:
        return {"id": i, "name": name, "expired": expired, "workflow_run": {"id": 7, "head_sha": made_from}}

    def zipped(files: dict[str, str]) -> bytes:
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w") as zf:
            for fname, body in files.items():
                zf.writestr(fname, body)
        return buf.getvalue()

    class FakeGh:
        """Canned GitHub answers: the run by id, the runs by commit, the run's artifacts, and each artifact's zip."""

        def __init__(self, run: dict[str, Any] | Exception | None = None, runs: list[dict[str, Any]] | None = None,
                     artifacts: list[dict[str, Any]] | None = None, zips: dict[int, bytes] | None = None) -> None:
            self.run, self.runs = run if run is not None else ci(), runs if runs is not None else [ci()]
            self.artifacts = artifacts if artifacts is not None else [art()]
            self.zips = zips if zips is not None else {1: zipped({"lambda.txt": ref + "\n"})}
            self.calls: list[str] = []

        def __call__(self, args: list[str]) -> Any:
            path = args[-1]
            self.calls.append(path)
            if "/artifacts?" in path:
                return {"artifacts": self.artifacts}
            if "/workflows/ci.yml/runs?" in path:
                return {"workflow_runs": self.runs}
            if isinstance(self.run, Exception):
                raise self.run
            return self.run

        def fetch(self, path: str) -> bytes:
            self.calls.append(path)
            return self.zips[int(path.split("/artifacts/")[1].split("/")[0])]

    def digest_of(fake: FakeGh, run_id: str | None = "7", at: str = sha) -> str:
        return image_digest(at, "o/r", "lambda", run_id, fake, fake.fetch)

    right = FakeGh()
    expect("image-digest: the run that started the release, this commit", lambda: _true(digest_of(right) == good))
    expect("image-digest: read from that run's own artifact, for this commit", lambda: _true(
        right.calls == ["repos/o/r/actions/runs/7", "repos/o/r/actions/runs/7/artifacts?name=image-digest-lambda&per_page=100",
                        "repos/o/r/actions/artifacts/1/zip"]))
    by_hand = FakeGh(runs=[ci(id=5, created_at="2026-12-12T10:00:00Z"), ci(id=7), ci(other, id=9, created_at="2026-12-14T10:00:00Z")])
    expect("image-digest: by hand, the newest run that passed on this commit", lambda: _true(
        digest_of(by_hand, None) == good and "repos/o/r/actions/runs/7/artifacts?name=image-digest-lambda&per_page=100" in by_hand.calls))
    expect("image-digest: by hand, no run on this commit", lambda: digest_of(FakeGh(runs=[ci(other)]), None), "no CI run passed")
    expect("image-digest: by hand, only a failed run", lambda: digest_of(FakeGh(runs=[ci(conclusion="failure")]), None), "no CI run passed")
    expect("image-digest: the run is another commit's", lambda: digest_of(FakeGh(run=ci(other))), "not aaaaaaaaaaaa")
    expect("image-digest: the run failed", lambda: digest_of(FakeGh(run=ci(conclusion="failure"))), "has not passed")
    expect("image-digest: the run is a pull request's", lambda: digest_of(FakeGh(run=ci(event="pull_request"))), "not a push to main")
    expect("image-digest: the run is on another branch", lambda: digest_of(FakeGh(run=ci(head_branch="x"))), "not a push to main")
    expect("image-digest: the run is from a fork", lambda: digest_of(FakeGh(run=ci(head_repository={"full_name": "f/r"}))), "not o/r")
    expect("image-digest: the run is another workflow's", lambda: digest_of(FakeGh(run=ci(path=".github/workflows/qa-web.yml"))), "not CI")
    expect("image-digest: GitHub cannot be read", lambda: digest_of(FakeGh(run=Refused("gh api failed: 403"))), "403")
    expect("image-digest: not a commit", lambda: digest_of(FakeGh(), at="main"), "not a commit")
    expect("image-digest: not a run id", lambda: digest_of(FakeGh(), run_id="7; rm"), "not a run id")
    expect("image-digest: no artifact (dev fails closed)", lambda: digest_of(FakeGh(artifacts=[])), "left no image-digest-lambda")
    expect("image-digest: only the stream image's artifact", lambda: digest_of(FakeGh(artifacts=[art(name="image-digest-stream")])), "left no image-digest-lambda")
    expect("image-digest: the artifact expired", lambda: digest_of(FakeGh(artifacts=[art(expired=True)])), "expired")
    expect("image-digest: the artifact was made from another commit", lambda: digest_of(FakeGh(artifacts=[art(made_from=other)])), "made from bbbbbbbbbbbb")
    expect("image-digest: an empty file", lambda: digest_of(FakeGh(zips={1: zipped({"lambda.txt": ""})})), "does not name an image")
    expect("image-digest: a tag, not a digest", lambda: digest_of(FakeGh(zips={1: zipped({"lambda.txt": f"{IMAGE_REGISTRY}/{IMAGE_REPOSITORY}:lambda-{sha}"})})), "does not name an image")
    expect("image-digest: a short digest", lambda: digest_of(FakeGh(zips={1: zipped({"lambda.txt": ref[:-1]})})), "does not name an image")
    expect("image-digest: another account's repository", lambda: digest_of(FakeGh(zips={1: zipped({"lambda.txt": ref.replace("545595341442", "111111111111")})})), "does not name an image")
    expect("image-digest: another repository", lambda: digest_of(FakeGh(zips={1: zipped({"lambda.txt": ref.replace("/mypaisa@", "/other@")})})), "does not name an image")
    expect("image-digest: the stream file in the lambda artifact", lambda: digest_of(FakeGh(zips={1: zipped({"stream.txt": ref})})), "not just lambda.txt")
    expect("image-digest: a second file beside it", lambda: digest_of(FakeGh(zips={1: zipped({"lambda.txt": ref, "x.txt": "y"})})), "not just lambda.txt")
    expect("image-digest: not a zip", lambda: digest_of(FakeGh(zips={1: b"<html>"})), "cannot be read")
    expect("image-digest: two artifacts that disagree", lambda: digest_of(FakeGh(
        artifacts=[art(1), art(2)], zips={1: zipped({"lambda.txt": ref}), 2: zipped({"lambda.txt": ref.replace("c" * 64, "d" * 64)})})), "2 different")
    expect("image-digest: two artifacts that agree", lambda: _true(digest_of(FakeGh(
        artifacts=[art(1), art(2), art(3, expired=True)], zips={1: zipped({"lambda.txt": ref}), 2: zipped({"lambda.txt": ref})})) == good))

    # image-keep: the image dev runs stays in ECR while dev runs it (R1-a1 of MA-109)
    kept_sha, kept, elsewhere = "e" * 40, "sha256:" + "f" * 64, "sha256:" + "9" * 64
    kept_tag = f"live-dev-{kept_sha}"
    manifest = '{"schemaVersion": 2, "layers": []}'

    def aws_error(code: str) -> Refused:
        return Refused(f"aws ecr x failed: An error occurred ({code}) when calling the operation: canned")

    class FakeEcr:
        """The repository: the digests it holds and the tags on them; put-image answers as ECR does for immutable
        tags. Every call is recorded."""

        def __init__(self, held: tuple[str, ...] = (kept, elsewhere), tags: dict[str, str] | None = None,
                     put_error: Refused | None = None, media: str = MANIFEST_TYPES[1],
                     failures: list[Any] | None = None, writes: bool = True,
                     describe_error: Refused | None = None) -> None:
            self.held, self.tags, self.put_error = set(held), dict(tags or {}), put_error
            self.describe_error = describe_error
            self.media, self.failures, self.writes = media, failures, writes
            self.calls: list[list[str]] = []

        def __call__(self, args: list[str]) -> Any:
            self.calls.append(args)
            if args[:2] == ["ecr", "describe-images"]:
                if self.describe_error:
                    raise self.describe_error
                kind, value = args[args.index("--image-ids") + 1].split("=", 1)
                found = value if kind == "imageDigest" else self.tags.get(value)
                if found is None or found not in self.held:
                    raise aws_error("ImageNotFoundException")
                return {"imageDetails": [{"imageDigest": found}]}
            if args[:2] == ["ecr", "batch-get-image"]:
                if self.failures:
                    return {"images": [], "failures": self.failures}
                wanted = args[args.index("--image-ids") + 1].split("=", 1)[1]
                return {"images": [{"imageId": {"imageDigest": wanted}, "imageManifest": manifest,
                                    "imageManifestMediaType": self.media}], "failures": []}
            if args[:2] == ["ecr", "put-image"]:
                if self.put_error:
                    raise self.put_error
                tag, wanted = args[args.index("--image-tag") + 1], args[args.index("--image-digest") + 1]
                if tag in self.tags:
                    raise aws_error("ImageAlreadyExistsException" if self.tags[tag] == wanted else "ImageTagAlreadyExistsException")
                if self.writes:
                    self.tags[tag] = wanted
                return {"image": {"imageId": {"imageDigest": wanted, "imageTag": tag}}}
            raise Refused(f"unexpected call: {' '.join(args)}")

    def keep_with(fake: FakeEcr, env: str = "dev", at: str = kept_sha, digest: str = kept) -> str:
        return keep_image(env, at, digest, fake)

    fresh = FakeEcr()
    expect("image-keep: the image is there, and is tagged live-dev-<sha>", lambda: _true(
        bool(keep_with(fresh)) and fresh.tags == {kept_tag: kept}))
    expect("image-keep: checks the image is there before it tags it, and reads the tag back", lambda: _true(
        [c[1] for c in fresh.calls] == ["describe-images", "batch-get-image", "put-image", "describe-images"]
        and fresh.calls[0][-1] == f"imageDigest={kept}" and fresh.calls[-1][-1] == f"imageTag={kept_tag}"))
    def flag(call: list[str], name: str) -> str | None:
        return call[call.index(name) + 1] if name in call[:-1] else None

    def put_as_expected() -> bool:
        put = next((c for c in fresh.calls if c[1:2] == ["put-image"]), [])
        return (flag(put, "--image-tag") == kept_tag and flag(put, "--image-manifest") == manifest
                and flag(put, "--image-manifest-media-type") == MANIFEST_TYPES[1] and flag(put, "--image-digest") == kept)

    expect("image-keep: puts the image's own manifest, its type and its digest under the tag",
           lambda: _true(put_as_expected()))
    expect("image-keep: a rerun, the tag already on this image", lambda: keep_with(FakeEcr(tags={kept_tag: kept})))
    gone = FakeEcr(held=(elsewhere,))
    expect("image-keep: the image expired (dev stops before its plan)", lambda: keep_with(gone), "no longer in ECR")
    expect("image-keep: an expired image is never tagged", lambda: _true(
        _refuses(lambda: keep_with(gone)) and all(c[1] != "put-image" for c in gone.calls)))
    expect("image-keep: the tag already on another image", lambda: keep_with(FakeEcr(tags={kept_tag: elsewhere})), "ImageTagAlreadyExistsException")
    expect("image-keep: the role may not tag", lambda: keep_with(FakeEcr(put_error=aws_error("AccessDeniedException"))), "AccessDeniedException")
    expect("image-keep: ECR cannot be read", lambda: keep_with(FakeEcr(describe_error=aws_error("AccessDeniedException"))), "AccessDeniedException")
    expect("image-keep: no manifest for the digest", lambda: keep_with(FakeEcr(failures=[{"failureCode": "ImageNotFound"}])), "could not give the manifest")
    expect("image-keep: an index, not a manifest", lambda: keep_with(FakeEcr(media="application/vnd.oci.image.index.v1+json")), "cannot run")
    expect("image-keep: put-image said yes but the tag is not there", lambda: keep_with(FakeEcr(writes=False)), "cannot be read back")
    expect("image-keep: prod keeps nothing yet", lambda: keep_with(FakeEcr(), env="prod"), "takes no digest")
    expect("image-keep: not a digest", lambda: keep_with(FakeEcr(), digest="sha256:" + "f" * 63), "not an image digest")
    expect("image-keep: not a commit", lambda: keep_with(FakeEcr(), at="main"), "not a commit")

    # The workflow: dev's plan takes the digest, and prod passes none (no prod pool yet, OQ-12). Run on release.yml
    # itself, then on copies, each with one fault planted.
    try:
        workflow = RELEASE_WORKFLOW.read_text()
    except OSError as exc:
        print(f"FAIL wiring: cannot read {RELEASE_WORKFLOW}: {exc}", file=sys.stderr)
        return 1
    dev_var = f'-var "{IMAGE_VARIABLE}=$LAMBDA_IMAGE_DIGEST"'
    prod_plan_line = "infra/scripts/tf.sh prod plan -input=false"
    expect("wiring: release.yml as it is", lambda: workflow_wiring(workflow))
    expect("wiring: the planted copies start from the real dev step", lambda: _true(dev_var in workflow and workflow.count(prod_plan_line) == 2))
    expect("wiring: prod's plan given the digest", lambda: workflow_wiring(
        workflow.replace(prod_plan_line, f"infra/scripts/tf.sh prod plan {dev_var} -input=false")), "prod, prod-plan passes")
    expect("wiring: prod reads an image digest", lambda: workflow_wiring(
        workflow.replace("  prod:\n", "  prod:\n    env:\n      X: $(python3 scripts/release.py image-digest)\n", 1)), "prod passes")
    expect("wiring: the digest set for every job", lambda: workflow_wiring(
        workflow.replace("env:\n  AWS_REGION:", f"env:\n  TF_VAR_{IMAGE_VARIABLE}: x\n  AWS_REGION:", 1)), "for every job")
    expect("wiring: dev's plan not given the digest", lambda: workflow_wiring(workflow.replace(dev_var, "")), f"not given {IMAGE_VARIABLE}")
    expect("wiring: dev reads no digest", lambda: workflow_wiring(workflow.replace("scripts/release.py image-digest", "true")), "reads no image digest")
    expect("wiring: a comment naming the digest is not a pass", lambda: workflow_wiring(
        workflow.replace(dev_var, "").replace("  dev:\n", f"  dev:\n    # {dev_var}\n", 1)), f"not given {IMAGE_VARIABLE}")
    expect("wiring: no prod job", lambda: workflow_wiring(workflow.replace("  prod:\n", "  prod_x:\n", 1)), "no 'prod' job")

    # R1-a3: the digest dev plans with is exactly the image step's output, and that step is the one that reads it.
    plan_env = "MYPAISA_ALERT_EMAIL }}\n          LAMBDA_IMAGE_DIGEST: " + DIGEST_FROM_IMAGE + "\n"
    dev_steps = job_steps(workflow_jobs(workflow)[1].get("dev", ""))
    keep_step = next((s for s in dev_steps if "scripts/release.py image-keep" in s), "")
    creds_line = "      - uses: aws-actions/configure-aws-credentials@"
    image_line = "      - name: The lambda image this commit built\n        id: image\n"
    secrets_line = "      - name: The secrets plan touches no value put by hand\n"
    no_keep = workflow.replace(keep_step + "\n", "", 1)
    expect("wiring: the planted copies start from the real steps", lambda: _true(
        workflow.count(plan_env) == 1 and bool(keep_step) and workflow.count(keep_step) == 1
        and workflow.count(image_line) == 1 and workflow.count(secrets_line) == 1 and creds_line in workflow))
    expect("wiring: dev plans on a digest from another step", lambda: workflow_wiring(
        workflow.replace(plan_env, plan_env.replace("steps.image.", "steps.other."))), "plans sets LAMBDA_IMAGE_DIGEST")
    expect("wiring: dev plans on a digest written in", lambda: workflow_wiring(
        workflow.replace(plan_env, plan_env.replace(DIGEST_FROM_IMAGE, "sha256:" + "0" * 64))), "plans sets LAMBDA_IMAGE_DIGEST")
    expect("wiring: 'id: image' on a step that reads no digest", lambda: workflow_wiring(
        workflow.replace(image_line, image_line.replace("        id: image\n", ""))
        .replace("      - uses: hashicorp/setup-terraform", "      - id: image\n        uses: hashicorp/setup-terraform", 1)),
        "does not run release.py image-digest")
    expect("wiring: two steps carry 'id: image'", lambda: workflow_wiring(
        workflow.replace("      - uses: hashicorp/setup-terraform", "      - id: image\n        uses: hashicorp/setup-terraform", 1)),
        "2 steps that carry 'id: image'")

    # R1-a1: dev keeps the image it runs, after its credentials and before its plan; no other job keeps one.
    expect("wiring: dev keeps no image", lambda: workflow_wiring(no_keep), "0 steps that keep the image")
    expect("wiring: dev keeps its image after the plan", lambda: workflow_wiring(
        no_keep.replace(secrets_line, keep_step + "\n" + secrets_line, 1)), "before its plan")
    expect("wiring: dev keeps its image before its credentials", lambda: workflow_wiring(
        no_keep.replace(creds_line, keep_step + "\n" + creds_line, 1)), "after its credentials")
    expect("wiring: dev keeps its image before reading it", lambda: workflow_wiring(
        no_keep.replace(image_line, keep_step + "\n" + image_line, 1)), "before the image-digest step")
    expect("wiring: dev keeps its image under prod's tag", lambda: workflow_wiring(
        workflow.replace(keep_step, keep_step.replace("--env dev", "--env prod"))), "not live-dev-")
    expect("wiring: dev keeps an image from another step", lambda: workflow_wiring(
        workflow.replace(keep_step, keep_step.replace("steps.image.", "steps.other."))), "keeps the image sets LAMBDA_IMAGE_DIGEST")
    expect("wiring: prod keeps an image", lambda: workflow_wiring(
        workflow.replace("      - name: Plan prod again", keep_step + "\n      - name: Plan prod again", 1)), "prod passes")

    # The plan file itself.
    expect("load-plan: not a plan", lambda: _load_text('{"a": 1}'), "is not a plan")
    expect("load-plan: not JSON", lambda: _load_text("terraform [prod] show"), "cannot read the plan")

    failed = 0
    for name, fn, refusal in cases:
        try:
            fn()
            ok = refusal is None
            got = "passed"
        except Refused as exc:
            ok = refusal is not None and refusal in str(exc)
            got = f"refused: {exc}"
        except AssertionError:
            ok, got = False, "the expectation did not hold"
        if not ok:
            failed += 1
            want = f"a refusal naming '{refusal}'" if refusal else "a pass"
            print(f"FAIL {name}: wanted {want}, got {got}", file=sys.stderr)
    refusals = sum(1 for _, _, r in cases if r)
    if failed:
        print(f"release selftest: {failed} of {len(cases)} cases failed", file=sys.stderr)
        return 1
    print(f"release selftest: {len(cases)} cases, {refusals} of them refusals, all as expected")
    return 0


def _refuses(fn: Callable[[], Any]) -> bool:
    try:
        fn()
    except Refused:
        return True
    return False


def _true(value: bool) -> bool:
    if not value:
        raise AssertionError
    return value


def _load_text(text: str) -> dict[str, Any]:
    import tempfile

    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as fh:
        fh.write(text)
    try:
        return load_plan(fh.name)
    finally:
        os.unlink(fh.name)


if __name__ == "__main__":
    sys.exit(main())
