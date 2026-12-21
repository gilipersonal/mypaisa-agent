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
                                                        lifecycle rule expires (run as mypaisa-ci-image)
  release.py image-reuse --target T --sha SHA --repo OWNER/REPO --run-id ID --attempt N [--existing DIGEST]
                                                        CI's Images job: build, or reuse an image already pushed
                                                        under T-SHA only on a rerun that recorded that same digest
  release.py plan-digest PLAN.json [--expect DIGEST]    a digest of a plan's changes; refuse one that differs
  release.py secrets-safe PLAN.json                     a secrets root may create a parameter or change its tags
  release.py values-ready PLAN.json --env prod          a release that ships a Lambda waits for prod's values
  release.py lambdas snapshot|publish|rollback --env E [--snapshot FILE]
  release.py web-fetch --sha SHA --repo OWNER/REPO --out DIR [--run-id ID]
                                                        the web-build artifact CI's Web job kept for SHA, from the
                                                        same CI run image-digest reads, unpacked into DIR
  release.py web-check --build DIR                      the web build holds what dev serves, each file with its
                                                        cache headers and type (the web job, before its upload)
  release.py web-publish --env dev --outputs OUT.json --build DIR
                                                        the web app to dev's site bucket, cache headers by file, then
                                                        / and /index.html invalidated; nothing while hosting is off
  release.py selftest                                   every refusal above, against canned answers

Exit 0 passes, 1 refuses (with the reason on stderr), 2 is a usage error.
"""

from __future__ import annotations

import argparse
import fnmatch
import hashlib
import io
import itertools
import json
import os
import re
import shutil
import stat
import subprocess
import sys
import tempfile
import warnings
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
CI_WORKFLOW = RELEASE_WORKFLOW.parent / "ci.yml"
# mypaisa-ci-image is the CI role that pushes to the repository, so dev's keep step (a put-image) runs under it, and
# dev's plan and apply under mypaisa-ci-dev-deploy, which pushes nothing (review R2-a2 of MA-109).
CI_IMAGE_ROLE = "arn:aws:iam::545595341442:role/mypaisa-ci-image"
DEV_DEPLOY_ROLE = "arn:aws:iam::545595341442:role/mypaisa-ci-dev-deploy"
CREDENTIALS_ACTION = "aws-actions/configure-aws-credentials@"

# The web app (MA-73; docs/backend/auth-design.md §7 step 4): dev serves it from its site bucket through CloudFront.
# Dev's outputs name the site when infra/dev turns web_hosting on, and are all null while it is off. Prod's hosting
# comes later (MA-418): nothing here publishes to prod.
WEB_ENVS = ("dev",)
# CI's Web job builds the web app on a push to main, from the lockfile, and keeps it as this artifact; the release
# takes it from the same CI run it takes the lambda image's digest from, and never installs or builds anything itself
# (CodeQL's actions/cache-poisoning/poisonable-step on PR #226: a package manager run on the checked-out commit in a
# workflow_run or workflow_dispatch workflow). Kept 14 days: once expired, CI's Web job is rerun on that commit.
WEB_ARTIFACT = "web-build"
WEB_ARTIFACT_DAYS = 14
WEB_ARCHIVE_MAX_BYTES = 256 * 1024 * 1024
WEB_ARCHIVE_MAX_FILES = 10000
WEB_OUTPUTS = ("site_bucket", "site_distribution_id", "dashboard_url", "api_url", "api_function_name")
DEV_ROOT = RELEASE_WORKFLOW.parent.parent.parent / "infra" / "dev" / "main.tf"
SITE_BUCKET = "mypaisa-{env}-site"
DISTRIBUTION_ID = re.compile(r"E[A-Z0-9]{7,20}")
# Hashed by the build, so a name never holds other bytes: cached for a year. Every other file may change under its
# name at the next release, so it is revalidated on every use: the page, the service worker, the version file the app
# polls, the association file, the manifest, the fonts and the icons.
IMMUTABLE_DIR = "_app/immutable/"
IMMUTABLE = "public, max-age=31536000, immutable"
NO_CACHE = "no-cache"
ASSOCIATION = ".well-known/apple-app-site-association"
REQUIRED_FILES = ("index.html", "service-worker.js", ASSOCIATION)
# Uploaded last, in this order, so a browser that loads the new page finds every file it names already there.
ENTRY_POINTS = ("_app/version.json", "service-worker.js", "index.html")
INVALIDATE = ("/", "/index.html")
# Each kind of file the build may hold, with the type it is served as (X-Content-Type-Options: nosniff, so a guessed
# type would break a script or a font). A kind not named here is refused: it is added, with its type, before it ships.
CONTENT_TYPES = {
    "html": "text/html; charset=utf-8",
    "js": "text/javascript; charset=utf-8",
    "mjs": "text/javascript; charset=utf-8",
    "css": "text/css; charset=utf-8",
    "json": "application/json",
    "webmanifest": "application/manifest+json",
    "svg": "image/svg+xml",
    "png": "image/png",
    "jpg": "image/jpeg",
    "jpeg": "image/jpeg",
    "webp": "image/webp",
    "woff2": "font/woff2",
    "txt": "text/plain; charset=utf-8",
    "pdf": "application/pdf",
    "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
}
# A key the upload's --include patterns would read as a pattern or an option, or a control character.
UNSAFE_KEY = re.compile(r"[*?\[\]\\\x00-\x1f\x7f]|^-")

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
    return run_artifact_digest(sha, repo, target, str(run["id"]), gh, fetch)


def run_artifact_digest(sha: str, repo: str, target: str, run_id: str, gh: Runner = gh_cli,
                        fetch: Fetcher = gh_bytes) -> str:
    """The one digest a CI run's image-digest-<target> artifacts record for this commit. None, expired, made from
    another commit, unreadable, or two that disagree: refused."""
    name = f"image-digest-{target}"
    listing = gh([f"repos/{repo}/actions/runs/{run_id}/artifacts?name={name}&per_page=100"])
    found = [a for a in listing.get("artifacts", []) if a.get("name") == name]
    if not found:
        raise Refused(
            f"CI run {run_id} on {sha[:12]} left no {name} artifact: no {target} image was recorded for it"
        )
    live = [a for a in found if not a.get("expired")]
    if not live:
        raise Refused(
            f"the {name} artifact of CI run {run_id} has expired (kept 90 days), and rerunning CI cannot record "
            f"{sha[:12]}'s image again: a rerun reuses the tag in ECR only with the digest this record held, and a run "
            "started by hand pushes nothing. The way back is a new commit on main, whose push builds, pushes and "
            "records its own image"
        )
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
            f"CI run {run_id} recorded {len(digests)} different {target} digests for {sha[:12]}: {sorted(digests)}"
        )
    return digests.pop()


def image_reuse(target: str, sha: str, repo: str, run_id: str, attempt: str, existing: str,
                gh: Runner = gh_cli, fetch: Fetcher = gh_bytes) -> str:
    """CI's Images job, before it builds: the digest to reuse, or "" to build and push. The first attempt of a run
    refuses an image already under <target>-<sha>, since this run did not push it (MA-109 review R2-a2). A rerun reuses
    it only when its digest is the one an earlier attempt of this run recorded in image-digest-<target>; no record, or
    another digest, refuses."""
    if not re.fullmatch(r"[0-9a-f]{40}", sha):
        raise Refused(f"not a commit: {sha!r}")
    if not run_id.isdigit():
        raise Refused(f"not a run id: {run_id!r}")
    if not attempt.isdigit() or int(attempt) < 1:
        raise Refused(f"not a run attempt: {attempt!r}")
    if not existing:
        return ""
    tag = f"{target}-{sha}"
    if not re.fullmatch(r"sha256:[0-9a-f]{64}", existing):
        raise Refused(f"{tag} is in ECR, but its digest cannot be read: {existing[:80]!r}")
    if int(attempt) == 1:
        raise Refused(
            f"{tag} is already in ECR ({existing}) before this run built it: the first attempt of a run never reuses an "
            "image it did not push"
        )
    try:
        recorded = run_artifact_digest(sha, repo, target, run_id, gh, fetch)
    except Refused as exc:
        raise Refused(f"{tag} is in ECR, but no earlier attempt of run {run_id} recorded its digest: {exc}") from exc
    if recorded != existing:
        raise Refused(f"{tag} in ECR is {existing}, not {recorded}, the digest an earlier attempt of run {run_id} recorded")
    return existing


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
    # ECR answers one entry per tag on the image: an image released before (an infra-only change reuses it) carries
    # several (MA-423's release). Each must be this digest, with one manifest and one type between them.
    images = got.get("images") or []
    if not images:
        raise Refused(f"ECR answered no manifest for {digest}")
    if any((i.get("imageId") or {}).get("imageDigest") != digest for i in images):
        raise Refused(f"ECR answered a manifest of another image for {digest}")
    if len({(i.get("imageManifest"), i.get("imageManifestMediaType")) for i in images}) != 1:
        raise Refused(f"ECR answered {len(images)} entries for {digest} with different manifests")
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


STEP_KEY = re.compile(r"""['"]?([A-Za-z0-9_-]+)['"]?\s*:(?:\s+(.*?))?\s*""")


def step_keys(step: str) -> dict[str, tuple[str, list[str]]]:
    """A step's own keys (not those nested under with: or env:): each key's inline value and the lines under it."""
    keys: dict[str, tuple[str, list[str]]] = {}
    current = None
    for i, line in enumerate(step.splitlines()):
        # The step's first line ('      - key:') or a key of its own, indented exactly 8.
        own = (i == 0 and line.startswith("      - ")) or (line.startswith("        ") and line[8:9] != " ")
        found = STEP_KEY.fullmatch(line[8:]) if own else None
        if found:
            current = found.group(1)
            keys[current] = ((found.group(2) or "").strip(), [])
        elif current is not None:
            keys[current][1].append(line)
    return keys


def step_run(step: str) -> str:
    """A step's run: script, inline or as a block, with its indent taken off. An inline value takes its continuation
    lines as YAML folds them, each line break a space and each blank line a newline, before any test reads it (review
    R3-a5 of MA-109): `run: cmd` with `|| true` on the line under it is `cmd || true`. A quoted value must close, and a
    double-quoted one may hold no escape, which this reader does not decode."""
    inline, block = step_keys(step).get("run", ("", []))
    if inline and inline[0] not in "|>":
        lines = [line.strip() for line in block]
        while lines and not lines[-1]:
            lines.pop()
        value, blanks = inline, 0
        for line in lines:
            if not line:
                blanks += 1
                continue
            value += ("\n" * blanks if blanks else " ") + line
            blanks = 0
        if value[0] in "'\"":
            quote = value[0]
            if len(value) < 2 or value[-1] != quote:  # noqa: PLR2004
                raise Refused(f"a step's quoted run: does not close where this reader can see: {value[:80]!r}")
            if quote == '"' and "\\" in value:
                raise Refused(f"a step's double-quoted run: holds an escape this reader does not decode: {value[:80]!r}")  # noqa: E501
            value = value[1:-1].replace("''", "'") if quote == "'" else value[1:-1]
        return value
    body = [line for line in block if line.strip()]
    indent = min((len(line) - len(line.lstrip()) for line in body), default=0)
    return "\n".join(line[indent:] for line in block).strip()


def step_with(step: str) -> dict[str, str]:
    """A step's with: inputs, each value as written, quotes taken off."""
    _, block = step_keys(step).get("with", ("", []))
    found = {}
    for line in block:
        pair = re.fullmatch(r"          ([A-Za-z0-9_-]+):\s*(.*?)\s*", line)
        if pair:
            found[pair.group(1)] = pair.group(2).strip("'\"")
    return found


DIGEST_FROM_IMAGE = "${{ steps.image.outputs.digest }}"
KEEP_COMMAND = "python3 scripts/release.py image-keep"


def workflow_wiring(text: str) -> str:
    """release.yml gives this commit's lambda digest to dev's plan, and nothing of it to any other job or to the
    workflow's own env: prod has no pool yet (OQ-12), so a digest that reached its plan would be a change Arun did not
    ask for. The digest is the one the image-digest step read, and dev keeps that image (live-dev-<sha>) before its
    plan. The keep runs as mypaisa-ci-image, the CI role that pushes, and the plan and everything after it as
    mypaisa-ci-dev-deploy (review R2-a2 of MA-109); none of those steps can be skipped or let fail (R2-a3)."""
    preamble, jobs = workflow_jobs(text)
    for job in ("dev", "prod-plan", "prod"):
        if job not in jobs:
            raise Refused(f"release.yml has no '{job}' job")
    dev = jobs["dev"]
    if "scripts/release.py image-digest" not in dev:
        raise Refused("the dev job reads no image digest (release.py image-digest)")
    if not re.search(rf'-var[= ]"?{IMAGE_VARIABLE}=\$', dev):
        raise Refused(f"the dev job's plan is not given {IMAGE_VARIABLE}")
    # A failure the job carries on past would let dev, then prod, run on an image never checked or kept (R2-a3).
    if re.search(r"""^\s+(- )?['"]?continue-on-error['"]?\s*:""", dev, re.MULTILINE):
        raise Refused("the dev job carries continue-on-error: a failed image, keep or plan step must stop the release")

    steps = job_steps(dev)

    def index(what: str, test: Callable[[str], bool]) -> int:
        found = [i for i, s in enumerate(steps) if test(s)]
        if len(found) != 1:
            raise Refused(f"the dev job has {len(found)} steps that {what}, not one")
        return found[0]

    image = index("carry 'id: image'", lambda s: re.search(r"^\s+(- )?id: image\s*$", s, re.MULTILINE) is not None)
    if "scripts/release.py image-digest" not in steps[image]:
        raise Refused("the dev step with 'id: image' does not run release.py image-digest")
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
    if not keep < plan:
        raise Refused("the dev job must keep its image before its plan")

    # The keep's exit is the step's exit: one command, no '||', no pipe, no second line, no shell of its own (R2-a3).
    run = step_run(steps[keep])
    if not run.startswith(KEEP_COMMAND + " "):
        raise Refused(f"the dev step that keeps the image does not start with '{KEEP_COMMAND}': {run[:80]!r}")
    if "||" in run:
        raise Refused("the dev step that keeps the image has '||' in its run: a refused keep must stop the release")
    one = run.replace("\\\n", " ")
    if "\n" in one or re.search(r"[;&|`]", one):
        raise Refused(f"the dev step that keeps the image runs more than '{KEEP_COMMAND}': {run[:120]!r}")
    if "shell" in step_keys(steps[keep]):
        raise Refused("the dev step that keeps the image picks its own shell")

    # Who each step runs as: the role of the last credentials step before it.
    creds = [i for i, s in enumerate(steps) if CREDENTIALS_ACTION in (step_keys(s).get("uses") or ("", []))[0]]
    for i in creds:
        uses = step_keys(steps[i])["uses"][0].split("#", 1)[0].strip()
        inputs = step_with(steps[i])
        role = inputs.get("role-to-assume", "")
        if not re.fullmatch(re.escape(CREDENTIALS_ACTION) + r"[0-9a-f]{40}", uses):
            raise Refused(f"the dev job's credentials step is not pinned to a commit: {uses}")
        if role not in (CI_IMAGE_ROLE, DEV_DEPLOY_ROLE):
            raise Refused(f"the dev job assumes {role or 'no role'}, not {CI_IMAGE_ROLE} or {DEV_DEPLOY_ROLE}")
        if "${{ github.run_id }}" not in inputs.get("role-session-name", ""):
            raise Refused(f"the dev job's session as {role} does not name the run (github.run_id)")
        for chained in ("role-chaining", "use-existing-credentials"):
            if chained in inputs:
                raise Refused(f"the dev job's credentials step as {role} sets {chained}: each role is its own session")

    def runs_as(i: int) -> str:
        before = [c for c in creds if c < i]
        return step_with(steps[before[-1]]).get("role-to-assume", "") if before else ""

    if runs_as(keep) != CI_IMAGE_ROLE:
        raise Refused(
            f"the dev job keeps its image as {runs_as(keep) or 'no role'}, not {CI_IMAGE_ROLE}, the CI role that pushes"
        )
    if runs_as(plan) != DEV_DEPLOY_ROLE:
        raise Refused(f"the dev job plans as {runs_as(plan) or 'no role'}, not {DEV_DEPLOY_ROLE}")
    deploy = max(c for c in creds if c < plan)
    image_creds = max((c for c in creds if c < keep), default=deploy)
    if step_with(steps[deploy]).get("unset-current-credentials") != "true":
        raise Refused("the dev job takes ci-dev-deploy's credentials without unset-current-credentials: true")
    if any(c > plan for c in creds):
        raise Refused("the dev job assumes another role after its plan: the apply and the aliases run as ci-dev-deploy")

    # Nothing that reads, keeps or plans on the image may be skipped (R2-a3).
    for name, i in (("reads the image", image), ("keeps the image", keep), ("plans", plan),
                    ("takes ci-image's credentials", image_creds),
                    ("takes ci-dev-deploy's credentials", deploy)):
        if "if" in step_keys(steps[i]):
            raise Refused(f"the dev step that {name} carries an 'if:': it must run on every release")

    marks = (IMAGE_VARIABLE, "image-digest", "image-keep", "live-", "mypaisa-ci-image")
    if any(m in preamble for m in marks):
        raise Refused(f"release.yml sets {IMAGE_VARIABLE} for every job, prod's included; prod has no pool yet (OQ-12)")
    leaks = sorted(job for job, body in jobs.items() if job != "dev" and any(m in body for m in marks))
    if leaks:
        raise Refused(
            f"{', '.join(leaks)} passes an image digest, but only dev takes one; prod has no pool yet (OQ-12)"
        )
    return f"release.yml gives {IMAGE_VARIABLE} to dev's plan only, keeps its image as ci-image, plans as ci-dev-deploy"


EXISTING_IF = "steps.plan.outputs.push == 'true'"
REUSE_COMMAND = "python3 scripts/release.py image-reuse "
# The build and the upload, each gated exactly: compared whole, so `|| always()` or a dropped clause is refused (R3-a4).
BUILD_IF = "steps.plan.outputs.build == 'true' && steps.existing.outputs.digest == ''"
UPLOAD_IF = "steps.plan.outputs.push == 'true' && steps.existing.outputs.digest == ''"
# The Images job pushes on a push to main and on nothing else: a run started by hand on main builds without pushing,
# as a pull request does (review R3-a9 of MA-109).
PLAN_PUSH_IF = 'if [ "$EVENT" = "push" ] && [ "$REF" = "refs/heads/main" ]; then'
PLAN_PUSH_TRUE = 'echo "push=true" >> "$GITHUB_OUTPUT"'
# What lets a script carry on past a failed command, or exit 0 after one, under GitHub's bash -e (R3-a4).
ERREXIT_OFF = re.compile(r"\bset\s+\+\w*e|\bset\s+\+o\s+errexit\b|\btrap\b|(?:^|[\s;&|(])!\s")
# ci-image's credentials and the registry's sign-in are taken exactly when the job pushes, and the build pushes exactly
# then, each compared whole (review R4-a9 of MA-109): a gate on build == 'true', or push: true, would push from a pull
# request's build or a run started by hand.
ECR_LOGIN_ACTION = "aws-actions/amazon-ecr-login@"
BUILD_PUSH = "${{ steps.plan.outputs.push == 'true' }}"


def ci_images_wiring(text: str) -> str:
    """ci.yml's Images job pushes only on a push to main (review R3-a9 of MA-109), and asks release.py image-reuse
    before it builds: the first attempt of a run refuses a <target>-<sha> image already in ECR, and a rerun reuses one
    only with the digest an earlier attempt recorded (R2-a2). The reuse's exit is the step's exit and release.py alone
    writes its digest, as the release's keep step is held (R3-a4); the build and the upload run exactly when that step
    gave no digest to reuse. ci-image's credentials and the ECR sign-in are taken, and the build's push: is true,
    exactly when the plan step set push=true (R4-a9)."""
    _, jobs = workflow_jobs(text)
    body = jobs.get("images")
    if body is None:
        raise Refused("ci.yml has no 'images' job")
    if re.search(r"""^\s+(- )?['"]?continue-on-error['"]?\s*:""", body, re.MULTILINE):
        raise Refused("the images job carries continue-on-error: a refused reuse must fail the job")
    if not re.search(r"^      actions:\s*read\s*$", body, re.MULTILINE):
        raise Refused("the images job cannot read its run's artifacts (permissions: actions: read)")
    steps = job_steps(body)
    plan_push_only(steps)
    existing = [s for s in steps if re.search(r"^\s+(- )?id: existing\s*$", s, re.MULTILINE)]
    if len(existing) != 1:
        raise Refused(f"the images job has {len(existing)} steps with 'id: existing', not one")
    step = existing[0]
    run = reuse_is_the_exit(step)
    if not re.search(r'--attempt "\$ATTEMPT"', run) or not re.search(
        r"^\s+ATTEMPT:\s*\$\{\{ github\.run_attempt \}\}\s*$", step, re.MULTILINE
    ):
        raise Refused("the images job's 'existing' step does not pass github.run_attempt as --attempt")
    if not re.search(r'--run-id "\$RUN_ID"', run) or not re.search(
        r"^\s+RUN_ID:\s*\$\{\{ github\.run_id \}\}\s*$", step, re.MULTILINE
    ):
        raise Refused("the images job's 'existing' step does not pass github.run_id as --run-id")
    if step_keys(step).get("if", ("", []))[0] != EXISTING_IF:
        raise Refused(f"the images job's 'existing' step must run exactly when the job pushes ({EXISTING_IF})")
    for what, needle, gate in (("builds", "docker/build-push-action@", BUILD_IF),
                               ("uploads the digest", "actions/upload-artifact@", UPLOAD_IF)):
        found = [s for s in steps if needle in (step_keys(s).get("uses") or ("", []))[0]]
        if len(found) != 1:
            raise Refused(f"the images job has {len(found)} steps that {what}, not one")
        if step_keys(found[0]).get("if", ("", []))[0] != gate:
            raise Refused(
                f"the images job's step that {what} runs when an earlier attempt's image is reused, or is not gated "
                f"exactly by {gate}"
            )
    push_gates(steps)
    return ("ci.yml's Images job pushes only on a push to main, signs in and pushes exactly then, refuses an image it "
            "did not push, and reuses only the digest an earlier attempt recorded")


def push_gates(steps: list[str]) -> None:
    """The Images job takes ci-image's credentials and signs in to ECR exactly when its plan step set push=true, and
    its build's push: is true exactly then, each compared whole (review R4-a9 of MA-109)."""
    for what, needle in (("takes ci-image's credentials", CREDENTIALS_ACTION), ("signs in to ECR", ECR_LOGIN_ACTION)):
        found = [s for s in steps if needle in (step_keys(s).get("uses") or ("", []))[0]]
        if len(found) != 1:
            raise Refused(f"the images job has {len(found)} steps that {what}, not one")
        if step_keys(found[0]).get("if", ("", []))[0] != EXISTING_IF:
            raise Refused(f"the images job's step that {what} must run exactly when the job pushes ({EXISTING_IF})")
    builds = [s for s in steps if "docker/build-push-action@" in (step_keys(s).get("uses") or ("", []))[0]]
    if len(builds) != 1 or step_with(builds[0]).get("push") != BUILD_PUSH:
        raise Refused(f"the images job's build pushes other than exactly when the job pushes (push: {BUILD_PUSH})")


def reuse_is_the_exit(step: str) -> str:
    """The Images job's 'existing' step's run, refused unless release.py image-reuse is its last command, joined to
    nothing, under no shell of the step's own and nothing that turns errexit off, and unless release.py alone writes the
    step's output (review R3-a4 of MA-109): a refused reuse fails the step, and no digest is forged after it."""
    run = step_run(step)
    what = "the images job's 'existing' step"
    if REUSE_COMMAND not in run:
        raise Refused(f"{what} does not ask release.py image-reuse")
    if "||" in run:
        raise Refused(f"{what} has '||' in its run: a refused reuse must fail the step")
    if ERREXIT_OFF.search(run):
        raise Refused(
            f"{what} turns errexit off, traps an exit or negates a command (set +e, trap, '!'): a refused reuse must "
            "fail the step"
        )
    if "GITHUB_OUTPUT" in step:
        raise Refused(f"{what} writes GITHUB_OUTPUT itself: release.py image-reuse alone sets its digest")
    if "shell" in step_keys(step):
        raise Refused(f"{what} picks its own shell")
    commands = [line.strip() for line in run.replace("\\\n", " ").splitlines() if line.strip()]
    last = commands[-1] if commands else ""
    if not last.startswith(REUSE_COMMAND):
        raise Refused(f"{what} does not end with '{REUSE_COMMAND.strip()}': its exit must be the step's")
    if re.search(r"[;&|`]", last):
        raise Refused(f"{what} runs more than '{REUSE_COMMAND.strip()}' on its last line: {last[:120]!r}")
    return run


def plan_push_only(steps: list[str]) -> None:
    """The Images job's plan step sets push=true once, in its first branch, which is taken on a push to main alone:
    every other push= it writes is false (review R3-a9 of MA-109). ci-image trusts any run on main, so a run started by
    hand there (workflow_dispatch) must build without pushing, as a pull request does."""
    found = [s for s in steps if re.search(r"^\s+(- )?id: plan\s*$", s, re.MULTILINE)]
    if len(found) != 1:
        raise Refused(f"the images job has {len(found)} steps with 'id: plan', not one")
    step = found[0]
    for name, value in (("EVENT", "${{ github.event_name }}"), ("REF", "${{ github.ref }}")):
        if not re.search(rf"^\s+{name}:\s*{re.escape(value)}\s*$", step, re.MULTILINE):
            raise Refused(f"the images job's plan step does not take {name} from {value}")
    lines = [line.strip() for line in step_run(step).replace("\\\n", " ").splitlines() if line.strip()]
    if not lines or lines[0] != PLAN_PUSH_IF:
        raise Refused(f"the images job's plan step does not open with {PLAN_PUSH_IF!r}: only a push to main pushes")
    first = list(itertools.takewhile(lambda line: not re.match(r"(elif|else|fi)\b", line), lines[1:]))
    values = re.findall(r"\bpush=([^\s\"']*)", "\n".join(lines))
    if (
        any(re.match(r"(if|case)\b", line) for line in first)
        or first.count(PLAN_PUSH_TRUE) != 1
        or values.count("true") != 1
        or set(values) - {"true", "false"}
    ):
        raise Refused("the images job's plan step sets push=true other than once, on a push to main")


WEB_JOB = "web"
WEB_BUILD = "--dir web build"
UPLOAD_ACTION = "actions/upload-artifact@"
CHECKOUT_ACTION = "actions/checkout@"
DOWNLOAD_ACTION = "actions/download-artifact@"
PUBLISH_COMMAND = "python3 scripts/release.py web-publish --env dev "
FETCH_COMMAND = "python3 scripts/release.py web-fetch"
FETCH_ENV = {"SHA": "${{ needs.ready.outputs.sha }}", "RUN_ID": "${{ github.event.workflow_run.id }}",
             "REPO": "${{ github.repository }}", "GH_TOKEN": "${{ github.token }}"}
WEB_FETCHED_ENV = "$RUNNER_TEMP/web-build"
WEB_FETCHED = f'"{WEB_FETCHED_ENV}"'
STUB_CHECK = "scripts/web_gates.sh --check-stub"
CSP_CHECK = "scripts/web_gates.sh --check-csp"
SHAPE_CHECK = "python3 scripts/release.py web-check "
# A package manager, a JavaScript build or setup-node: none may run in the release workflow, on the checked-out commit
# or anything else (CodeQL's poisonable-step). A word, not a part of one: "npm" in "pnpm" counts as pnpm.
PACKAGE_STEP = re.compile(
    r"(?<![\w.-])(pnpm|npm|npx|yarn|corepack|bun|bunx|deno|vite|svelte-kit|turbo|lerna)(?![\w-])"
    r"|actions/setup-node@|--frozen-lockfile|\bpip3? install\b|\buv (sync|pip|run|tool)\b|\bmake\b"
)
PUBLISH_ARGS = ('--outputs "$RUNNER_TEMP/dev-outputs.json"', '--build "$RUNNER_TEMP/web-build"')
WEB_DOWNLOAD_PATH = "${{ runner.temp }}/web-build"
# What publishes or fetches the web app: no job but the web job and dev may hold any of it.
WEB_MARKS = ("web-publish", WEB_ARTIFACT, "create-invalidation", "s3 cp", "s3 sync", WEB_BUILD)


def job_block(body: str, key: str) -> dict[str, str] | str | None:
    """A job's own key (indented 4): its inline value, or the pairs under it (indented 6); None when it has none."""
    lines = body.splitlines()
    for i, line in enumerate(lines):
        found = re.fullmatch(rf"    {re.escape(key)}:\s*(.*?)\s*", line)
        if not found:
            continue
        if found.group(1):
            return found.group(1)
        pairs: dict[str, str] = {}
        for under in lines[i + 1 :]:
            if not under.strip():
                continue
            if not under.startswith("      "):
                break
            pair = re.fullmatch(r"      ([A-Za-z0-9_-]+):\s*(.*?)\s*", under)
            pairs[pair.group(1) if pair else under.strip()] = pair.group(2) if pair else ""
        return pairs
    return None


def single_command(run: str, command: str, what: str) -> None:
    """The step's run is that one command: its exit is the step's (as the keep step is held, R2-a3 of MA-109)."""
    if not run.startswith(command):
        raise Refused(f"{what} does not start with '{command.strip()}': {run[:80]!r}")
    if "||" in run:
        raise Refused(f"{what} has '||' in its run: a refusal must stop the release")
    one = run.replace("\\\n", " ")
    if "\n" in one or re.search(r"[;&|`]", one):
        raise Refused(f"{what} runs more than '{command.strip()}': {run[:120]!r}")


def web_wiring(text: str) -> str:
    """release.yml installs and builds nothing: no step runs a package manager, a JavaScript build or setup-node
    (CodeQL's actions/cache-poisoning/poisonable-step on PR #226). The web job takes the web-build artifact CI's Web
    job kept, from the CI run image-digest reads (release.py web-fetch, its exit the step's), holding contents and
    actions read and nothing else (no environment, no secret, no credentials, no token); it checks those very files
    (the stub sign-in, the CSP, their shape) and passes them on with .well-known/ kept. The dev job needs it, downloads
    that artifact, and publishes it with release.py web-publish after its apply and before its smoke, a step never
    skipped whose exit is the step's; dev's smoke runs up to phase 1, prod's up to phase 0; and no other job publishes
    or fetches the web app (prod's hosting comes with MA-418)."""
    preamble, jobs = workflow_jobs(text)
    for job in (WEB_JOB, "dev", "prod"):
        if job not in jobs:
            raise Refused(f"release.yml has no '{job}' job")
    for where, body in (("the workflow's own settings", preamble), *((f"the {job} job", b) for job, b in sorted(jobs.items()))):
        found = PACKAGE_STEP.search(body)
        if found:
            raise Refused(
                f"{where} runs a package manager or a build ({found.group(0)!r}): the release installs and builds "
                "nothing, it takes the web app CI's Web job built (CodeQL's poisonable-step)"
            )
    web = jobs[WEB_JOB]
    permissions = job_block(web, "permissions")
    if permissions != {"contents": "read", "actions": "read"}:
        raise Refused(
            f"the {WEB_JOB} job's permissions are {permissions!r}, not contents: read and actions: read alone: it "
            "reads CI's artifact, and must reach no role and mint no token"
        )
    if job_block(web, "environment") is not None:
        raise Refused(f"the {WEB_JOB} job runs in an environment: an environment's roles trust any job in it")
    if "secrets." in web or CREDENTIALS_ACTION in web:
        raise Refused(f"the {WEB_JOB} job reads a secret or takes AWS credentials")
    steps = job_steps(web)
    checkouts = [st for st in steps if CHECKOUT_ACTION in (step_keys(st).get("uses") or ("", []))[0]]
    if len(checkouts) != 1 or "ref" in step_with(checkouts[0]):
        raise Refused(
            f"the {WEB_JOB} job checks out {len(checkouts)} times or names a ref: it runs the default branch's own "
            "scripts on the artifact, never the released commit's code (CodeQL's cache-poisoning rule, PR #226)"
        )

    def web_index(what: str, test: Callable[[str], bool]) -> int:
        found = [i for i, s in enumerate(steps) if test(s)]
        if len(found) != 1:
            raise Refused(f"the {WEB_JOB} job has {len(found)} steps that {what}, not one")
        return found[0]

    def uses(step: str) -> str:
        return (step_keys(step).get("uses") or ("", []))[0]

    fetch = web_index("fetch CI's web build (release.py web-fetch)", lambda s: FETCH_COMMAND in step_run(s))
    stub = web_index("check the build for the stub sign-in", lambda s: f"{STUB_CHECK} {WEB_FETCHED}" in step_run(s))
    csp = web_index("check the build's CSP", lambda s: f"{CSP_CHECK} {WEB_FETCHED}" in step_run(s))
    shape = web_index("check the build's shape (release.py web-check)", lambda s: SHAPE_CHECK in step_run(s))
    upload = web_index("upload it", lambda s: UPLOAD_ACTION in uses(s))
    if not all(fetch < i < upload for i in (stub, csp, shape)):
        raise Refused(f"the {WEB_JOB} job checks its build before it fetches it, or passes it on before it checks it")
    fetch_step = steps[fetch]
    run = step_run(fetch_step)
    if "||" in run or ERREXIT_OFF.search(run) or "GITHUB_OUTPUT" in fetch_step:
        raise Refused(f"the {WEB_JOB} job's fetch lets a refusal pass ('||', set +e, trap, '!' or its own output)")
    last = [line.strip() for line in run.replace("\\\n", " ").splitlines() if line.strip()][-1:]
    if not last or not last[0].startswith(FETCH_COMMAND) or re.search(r"[;&|`]", last[0]):
        raise Refused(f"the {WEB_JOB} job's fetch does not end with '{FETCH_COMMAND}' alone: its exit must be the step's")
    if f'--out "{WEB_FETCHED_ENV}"' not in run:
        raise Refused(f"the {WEB_JOB} job's fetch does not unpack into {WEB_FETCHED_ENV}, the folder it checks and passes on")
    for name, value in FETCH_ENV.items():
        if not re.search(rf"^\s+{name}:\s*{re.escape(value)}\s*$", fetch_step, re.MULTILINE):
            raise Refused(f"the {WEB_JOB} job's fetch does not take {name} from {value}")
    inputs = step_with(steps[upload])
    want = {"name": WEB_ARTIFACT, "path": WEB_DOWNLOAD_PATH, "include-hidden-files": "true", "if-no-files-found": "error"}
    if any(inputs.get(k) != v for k, v in want.items()):
        raise Refused(
            f"the {WEB_JOB} job's upload is not {want}: .well-known/ is a hidden folder, and an empty upload must fail"
        )
    if f'--build "{WEB_FETCHED_ENV}"' not in step_run(steps[shape]):
        raise Refused(f"the {WEB_JOB} job checks the shape of another folder than {WEB_FETCHED_ENV}")
    for i in (fetch, stub, csp, shape, upload):
        if "if" in step_keys(steps[i]) or "shell" in step_keys(steps[i]):
            raise Refused(f"the {WEB_JOB} job's step {i + 1} carries an 'if:' or picks its own shell: its build is "
                          "always fetched, checked and kept, and a failed check fails it")
    for i in (stub, csp, shape):
        if "||" in step_run(steps[i]) or ERREXIT_OFF.search(step_run(steps[i])):
            raise Refused(f"the {WEB_JOB} job's step {i + 1} lets a failure pass ('||', set +e, trap or '!')")

    dev = jobs["dev"]
    needs = job_block(dev, "needs")
    if not isinstance(needs, str) or WEB_JOB not in [n.strip() for n in needs.strip("[]").split(",")]:
        raise Refused(f"the dev job does not need the {WEB_JOB} job")
    dev_steps = job_steps(dev)

    def dev_index(what: str, test: Callable[[str], bool]) -> int:
        found = [i for i, s in enumerate(dev_steps) if test(s)]
        if len(found) != 1:
            raise Refused(f"the dev job has {len(found)} steps that {what}, not one")
        return found[0]

    download = dev_index("download the web build", lambda s: DOWNLOAD_ACTION in uses(s))
    got = step_with(dev_steps[download])
    if got.get("name") != WEB_ARTIFACT or got.get("path") != WEB_DOWNLOAD_PATH or set(got) - {"name", "path"}:
        raise Refused(f"the dev job's download is not this run's {WEB_ARTIFACT} into {WEB_DOWNLOAD_PATH}: {got}")
    publish = dev_index("publish the web app", lambda s: "scripts/release.py web-publish" in s)
    apply = dev_index("apply dev", lambda s: "tf.sh dev apply" in step_run(s))
    smoke = dev_index("run the smoke", lambda s: "scripts/smoke.py --env dev " in step_run(s))
    if not download < publish:
        raise Refused("the dev job publishes the web app before it downloads it")
    if not apply < publish < smoke:
        raise Refused("the dev job publishes the web app other than after its apply and before its smoke")
    run = step_run(dev_steps[publish])
    single_command(run, PUBLISH_COMMAND, "the dev step that publishes the web app")
    if not all(arg in run for arg in PUBLISH_ARGS):
        raise Refused(f"the dev step that publishes the web app does not pass {' '.join(PUBLISH_ARGS)}")
    for what, i in (("downloads the web build", download), ("publishes the web app", publish), ("runs the smoke", smoke)):
        keys = step_keys(dev_steps[i])
        if "if" in keys or "shell" in keys:
            raise Refused(f"the dev step that {what} carries an 'if:' or picks its own shell: it runs on every release")
    if "--up-to-phase 1 " not in step_run(dev_steps[smoke]):
        raise Refused("dev's smoke does not run up to phase 1: what dev serves would go unchecked")
    prod_smoke = [step_run(s) for s in job_steps(jobs["prod"]) if "scripts/smoke.py --env prod " in step_run(s)]
    if len(prod_smoke) != 1 or "--up-to-phase 0 " not in prod_smoke[0]:
        raise Refused("prod's smoke does not run up to phase 0 alone: prod serves no web app yet (MA-418)")
    leaks = sorted(job for job, body in jobs.items() if job not in (WEB_JOB, "dev") and any(m in body for m in WEB_MARKS))
    if leaks:
        raise Refused(f"{', '.join(leaks)} publishes or fetches the web app, but only dev serves it yet (MA-418)")
    return (f"release.yml installs and builds nothing; its {WEB_JOB} job fetches and checks CI's web build with no role, "
            "dev publishes it between its apply and its smoke, and no other job touches it")


CI_WEB_JOB = "web"
PUSH_MAIN_IF = "github.event_name == 'push' && github.ref == 'refs/heads/main'"
# The build CI's Web job keeps for the release, line by line: from the lockfile, with no figures flag, checked for the
# stub sign-in, Google and its shape. Compared whole, so a '|| true', a flag or a dropped check is refused.
CI_WEB_BUILD = (
    "corepack pnpm@12.16.1 --dir web install --frozen-lockfile",
    "corepack pnpm@12.16.1 --dir web build",
    'scripts/web_gates.sh --check-stub "$GITHUB_WORKSPACE/web/build"',
    'scripts/web_gates.sh --check-csp "$GITHUB_WORKSPACE/web/build"',
    "python3 scripts/release.py web-check --build web/build",
)


def ci_web_wiring(text: str) -> str:
    """ci.yml's Web job keeps the web app the release ships: on a push to main and no other event, it builds it again
    from the lockfile with no figures flag, checks it, and uploads web/build as web-build with .well-known/ kept and an
    empty upload failing. The job holds the workflow's contents: read and nothing more (no token, no role, no secret, no
    environment), and no other job uploads web-build."""
    preamble, jobs = workflow_jobs(text)
    body = jobs.get(CI_WEB_JOB)
    if body is None:
        raise Refused(f"ci.yml has no '{CI_WEB_JOB}' job")
    top = re.search(r"^permissions:\n((?:  .*\n)+)", preamble + "\n", re.MULTILINE)
    if not top or [line.strip() for line in top.group(1).splitlines()] != ["contents: read"]:
        raise Refused("ci.yml's workflow permissions are not contents: read alone")
    if job_block(body, "permissions") not in (None, {"contents": "read"}):
        raise Refused(f"ci.yml's {CI_WEB_JOB} job holds more than contents: read: it builds the web app, and must reach no role")
    if (job_block(body, "environment") is not None or job_block(body, "defaults") is not None
            or "secrets." in body or CREDENTIALS_ACTION in body or "id-token" in body):
        raise Refused(f"ci.yml's {CI_WEB_JOB} job takes an environment, a shell default, a secret, credentials or a token")
    steps = job_steps(body)

    def uses(step: str) -> str:
        return (step_keys(step).get("uses") or ("", []))[0]

    builds = [i for i, s in enumerate(steps) if "--dir web build" in step_run(s)]
    uploads = [i for i, s in enumerate(steps) if UPLOAD_ACTION in uses(s)]
    if len(builds) != 1 or len(uploads) != 1:
        raise Refused(f"ci.yml's {CI_WEB_JOB} job has {len(builds)} builds and {len(uploads)} uploads, not one of each")
    build, upload = steps[builds[0]], steps[uploads[0]]
    for what, step in (("builds the web app dev serves", build), ("keeps it", upload)):
        keys = step_keys(step)
        if keys.get("if", ("", []))[0] != PUSH_MAIN_IF:
            raise Refused(f"ci.yml's step that {what} runs other than exactly on a push to main ({PUSH_MAIN_IF})")
        if "shell" in keys or "env" in keys or "continue-on-error" in keys:
            raise Refused(f"ci.yml's step that {what} picks its own shell, sets its own env or may fail")
    lines = [line.strip() for line in step_run(build).splitlines() if line.strip()]
    if tuple(lines) != CI_WEB_BUILD:
        raise Refused(f"ci.yml's build of the web app dev serves is not, line by line, {list(CI_WEB_BUILD)}: {lines}")
    inputs = step_with(upload)
    want = {"name": WEB_ARTIFACT, "path": "web/build", "include-hidden-files": "true", "if-no-files-found": "error"}
    if any(inputs.get(k) != v for k, v in want.items()):
        raise Refused(f"ci.yml's upload of the web app is not {want}: .well-known/ is hidden, and an empty upload must fail")
    if not builds[0] < uploads[0]:
        raise Refused("ci.yml keeps the web app before it builds and checks it")
    others = sorted(job for job, b in jobs.items() if job != CI_WEB_JOB and WEB_ARTIFACT in b)
    if others:
        raise Refused(f"{', '.join(others)} in ci.yml names {WEB_ARTIFACT}: only the {CI_WEB_JOB} job keeps the web app")
    return f"ci.yml's {CI_WEB_JOB} job builds, checks and keeps {WEB_ARTIFACT} on a push to main alone, with no role"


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


# --- The web app ------------------------------------------------------------------------------------------------------


def load_outputs(path: str) -> dict[str, Any]:
    """`terraform output -json`, each output by its value. Terraform leaves a null output out altogether."""
    try:
        raw = json.loads(Path(path).read_text())
    except (OSError, ValueError) as exc:
        raise Refused(f"cannot read the outputs {path}: {exc}") from exc
    if not isinstance(raw, dict):
        raise Refused(f"{path} is not 'terraform output -json'")
    return {k: v.get("value") if isinstance(v, dict) else v for k, v in raw.items()}


def hosting_on(text: str) -> bool:
    """Whether a root's main.tf turns web hosting on: any web_hosting setting that is not plainly false counts as on
    (a variable, an expression), so the publish never skips while the code may say the site exists."""
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.DOTALL)
    text = "\n".join(re.sub(r"(#|//).*$", "", line) for line in text.splitlines())
    values = re.findall(r"^\s*web_hosting\s*=\s*(.*?)\s*$", text, re.MULTILINE)
    return any(v != "false" for v in values)


def web_site(env: str, outs: dict[str, Any], hosting: bool) -> tuple[str, str] | None:
    """The site bucket and the distribution the web app goes to, or None while web hosting is off: every web output
    null, and the root's code not turning it on. The outputs come all together or not at all; a bucket that is not
    this environment's site, or a distribution id that is not one, refuses."""
    if env not in WEB_ENVS:
        raise Refused(f"only {', '.join(WEB_ENVS)} serves the web app yet; {env}'s hosting comes later (MA-418)")
    given = {k: outs[k] for k in WEB_OUTPUTS if outs.get(k) not in (None, "")}
    if not given:
        if hosting:
            raise Refused(
                f"infra/{env}/main.tf turns web_hosting on, but {env}'s outputs name none of {', '.join(WEB_OUTPUTS)}: "
                "nothing would be published to a site the code says exists"
            )
        return None
    missing = [k for k in WEB_OUTPUTS if k not in given]
    if missing:
        raise Refused(
            f"{env}'s outputs name {', '.join(sorted(given))} but not {', '.join(missing)}: the web outputs come all "
            "together, or not at all"
        )
    bucket, distribution = str(given["site_bucket"]), str(given["site_distribution_id"])
    if bucket != SITE_BUCKET.format(env=env):
        raise Refused(f"site_bucket is {bucket[:80]!r}, not {SITE_BUCKET.format(env=env)}")
    if not DISTRIBUTION_ID.fullmatch(distribution):
        raise Refused(f"site_distribution_id is {distribution[:40]!r}, not a CloudFront distribution id")
    return bucket, distribution


def unpack_web(blob: bytes, out: Path, max_bytes: int = WEB_ARCHIVE_MAX_BYTES,
               max_files: int = WEB_ARCHIVE_MAX_FILES) -> int:
    """The web-build artifact's zip, unpacked into an empty or absent folder: every entry read before any is written.
    Refused: not a zip; an entry with an absolute path, a backslash, '..', '.' or an empty part; a link; a name twice;
    more files or more bytes than a web build holds; an entry whose bytes do not match its CRC."""
    try:
        archive = zipfile.ZipFile(io.BytesIO(blob))
    except zipfile.BadZipFile as exc:
        raise Refused(f"the {WEB_ARTIFACT} artifact is not a zip: {exc}") from exc
    with archive:
        entries = [info for info in archive.infolist() if not info.is_dir()]
        names: set[str] = set()
        total = 0
        for info in entries:
            name = info.filename
            parts = name.split("/")
            if name.startswith("/") or "\\" in name or any(part in ("", ".", "..") for part in parts):
                raise Refused(f"the {WEB_ARTIFACT} artifact holds {name[:120]!r}, a path outside the build")
            if stat.S_ISLNK(info.external_attr >> 16):
                raise Refused(f"the {WEB_ARTIFACT} artifact holds a link, {name[:120]!r}: a build is files alone")
            if name in names:
                raise Refused(f"the {WEB_ARTIFACT} artifact holds {name[:120]!r} twice")
            names.add(name)
            total += info.file_size
        if len(entries) > max_files or total > max_bytes:
            raise Refused(
                f"the {WEB_ARTIFACT} artifact holds {len(entries)} files and {total} bytes, more than a web build "
                f"({max_files} files, {max_bytes} bytes)"
            )
        if not entries:
            raise Refused(f"the {WEB_ARTIFACT} artifact is empty")
        if out.exists() and (not out.is_dir() or any(out.iterdir())):
            raise Refused(f"{out} is not an empty folder to unpack the web build into")
        try:
            files = {info.filename: archive.read(info) for info in entries}
        except (zipfile.BadZipFile, OSError) as exc:  # a CRC that does not match, a truncated entry
            raise Refused(f"the {WEB_ARTIFACT} artifact cannot be read: {exc}") from exc
    for name, body in files.items():
        target = out / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(body)
    return len(files)


def web_fetch(sha: str, repo: str, out: Path, run_id: str | None = None, gh: Runner = gh_cli,
              fetch: Fetcher = gh_bytes) -> str:
    """The web build CI's Web job kept for exactly this commit, from the CI run image-digest reads (the one that started
    this release, else the newest that passed on a push of this commit to main), unpacked into out. No such run, no
    artifact, an expired one, one made from another commit or run, two, or a malformed zip: refused, before any
    credentials, so dev never publishes a guessed or stale build."""
    if not re.fullmatch(r"[0-9a-f]{40}", sha):
        raise Refused(f"not a commit: {sha!r}")
    run = ci_run(sha, repo, run_id, gh)
    rid = str(run["id"])
    listing = gh([f"repos/{repo}/actions/runs/{rid}/artifacts?name={WEB_ARTIFACT}&per_page=100"])
    found = [a for a in listing.get("artifacts", []) if a.get("name") == WEB_ARTIFACT]
    if not found:
        raise Refused(
            f"CI run {rid} on {sha[:12]} left no {WEB_ARTIFACT} artifact: CI's Web job keeps the web app on a push to "
            "main alone"
        )
    live = [a for a in found if not a.get("expired")]
    if not live:
        raise Refused(
            f"the {WEB_ARTIFACT} artifact of CI run {rid} has expired (kept {WEB_ARTIFACT_DAYS} days): rerun CI's Web "
            f"job on {sha[:12]}, which builds and keeps it again, then the release"
        )
    if len(live) != 1:
        raise Refused(f"CI run {rid} kept {len(live)} {WEB_ARTIFACT} artifacts for {sha[:12]}: which one ships is unclear")
    artifact = live[0]
    made = artifact.get("workflow_run") or {}
    if made.get("head_sha") != sha:
        raise Refused(f"the {WEB_ARTIFACT} artifact {artifact.get('id')} was made from {str(made.get('head_sha'))[:12]}, not {sha[:12]}")
    if str(made.get("id")) != rid:
        raise Refused(f"the {WEB_ARTIFACT} artifact {artifact.get('id')} was made by run {made.get('id')}, not {rid}")
    if not str(artifact.get("id", "")).isdigit():
        raise Refused(f"the {WEB_ARTIFACT} artifact has no id: {str(artifact)[:120]}")
    count = unpack_web(fetch(f"repos/{repo}/actions/artifacts/{artifact['id']}/zip"), out)
    return f"web build of `{sha[:12]}` from CI run {rid} (artifact {artifact['id']}): {count} files in {out}"


def content_type(key: str) -> str:
    if key == ASSOCIATION:
        return "application/json"
    name = key.rsplit("/", 1)[-1]
    ext = name.rsplit(".", 1)[1].lower() if "." in name[1:] else ""
    if ext not in CONTENT_TYPES:
        raise Refused(
            f"{key}: the release names no Content-Type for {'.' + ext if ext else 'a file with no extension'}; add it "
            "to CONTENT_TYPES in scripts/release.py, with the type it must be served as, before it ships"
        )
    return CONTENT_TYPES[ext]


def web_files(build: Path) -> list[tuple[str, str, str]]:
    """Each file of the build as (key, Cache-Control, Content-Type), the hashed assets immutable and every other file
    no-cache. Refused: no build; no index.html, service worker or association file (or one that is not a JSON object);
    no hashed asset; a link; a name the upload cannot carry; a kind of file with no type here."""
    if not build.is_dir():
        raise Refused(f"no web build at {build}")
    found = []
    for path in sorted(build.rglob("*")):
        key = path.relative_to(build).as_posix()
        if path.is_symlink():
            raise Refused(f"the build holds a link, {key}: the release uploads files alone")
        if path.is_dir():
            continue
        if not path.is_file():
            raise Refused(f"the build holds {key}, which is not a file")
        if UNSAFE_KEY.search(key):
            raise Refused(f"the build holds {key!r}, a name the upload would read as a pattern or an option")
        found.append((key, IMMUTABLE if key.startswith(IMMUTABLE_DIR) else NO_CACHE, content_type(key)))
    keys = {key for key, _, _ in found}
    for need in REQUIRED_FILES:
        if need not in keys:
            raise Refused(f"the build has no {need}")
    if not any(key.startswith(IMMUTABLE_DIR) for key in keys):
        raise Refused(f"the build has no hashed asset under {IMMUTABLE_DIR}")
    try:
        association = json.loads((build / ASSOCIATION).read_text())
    except (OSError, ValueError) as exc:
        raise Refused(f"{ASSOCIATION} is not JSON: {exc}") from exc
    if not isinstance(association, dict):
        raise Refused(f"{ASSOCIATION} is JSON, but not an object")
    return found


def upload_batches(files: list[tuple[str, str, str]]) -> list[tuple[str, str, list[str]]]:
    """The uploads in order, each one Cache-Control and one Content-Type: the hashed assets first, then every other
    file, then the entry points one at a time, the page last."""
    groups: dict[tuple[int, str, str], list[str]] = {}
    for key, cache, ctype in files:
        if key not in ENTRY_POINTS:
            groups.setdefault((0 if cache == IMMUTABLE else 1, cache, ctype), []).append(key)
    batches = [(cache, ctype, keys) for (_, cache, ctype), keys in sorted(groups.items())]
    by_key = {key: (cache, ctype) for key, cache, ctype in files}
    batches += [(by_key[key][0], by_key[key][1], [key]) for key in ENTRY_POINTS if key in by_key]
    return batches


def publish_web(env: str, outs: dict[str, Any], build: Path, hosting: bool, aws: Runner = aws_cli) -> str:
    """The web app to the environment's site bucket, each file with its cache headers and type, nothing deleted (a
    page still open asks for the hashed files it loaded with); then / and /index.html invalidated. While hosting is
    off, nothing: no call is made."""
    site = web_site(env, outs, hosting)
    files = web_files(build)
    if site is None:
        return f"web hosting is off in infra/{env} (its outputs name no site): the web app is not published"
    bucket, distribution = site
    for cache, ctype, keys in upload_batches(files):
        includes = [arg for key in keys for arg in ("--include", key)]
        aws(["s3", "cp", str(build), f"s3://{bucket}/", "--recursive", "--exclude", "*", *includes,
             "--cache-control", cache, "--content-type", ctype, "--only-show-errors"])
    answer = aws(["cloudfront", "create-invalidation", "--distribution-id", distribution, "--paths", *INVALIDATE])
    invalidation = (answer.get("Invalidation") or {}).get("Id")
    if not invalidation:
        raise Refused(f"CloudFront answered no invalidation for {distribution}: {str(answer)[:200]}")
    hashed = sum(1 for _, cache, _ in files if cache == IMMUTABLE)
    return (f"**{env}**: web app published to s3://{bucket}/: {len(files)} files ({hashed} hashed, immutable; the rest "
            f"no-cache); {' and '.join(INVALIDATE)} invalidated on {distribution} ({invalidation})")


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

    p = sub.add_parser("image-reuse")
    p.add_argument("--target", required=True, choices=["lambda", "stream"])
    p.add_argument("--sha", required=True)
    p.add_argument("--repo", required=True)
    p.add_argument("--run-id", required=True, help="this CI run")
    p.add_argument("--attempt", required=True, help="this run's attempt (github.run_attempt)")
    p.add_argument("--existing", default="", help="the digest ECR holds under <target>-<sha>; empty when none")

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

    p = sub.add_parser("web-fetch")
    p.add_argument("--sha", required=True)
    p.add_argument("--repo", required=True)
    p.add_argument("--out", required=True, help="an empty folder to unpack the web build into")
    p.add_argument("--run-id", help="the CI run that started this release; without it, the newest that passed")

    p = sub.add_parser("web-check")
    p.add_argument("--build", required=True, help="the web build CI made, as web-fetch unpacked it")

    p = sub.add_parser("web-publish")
    p.add_argument("--env", required=True, choices=list(WEB_ENVS))
    p.add_argument("--outputs", required=True, help="terraform output -json of infra/<env>")
    p.add_argument("--build", required=True, help="the web build the web job checked")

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
        elif args.cmd == "image-reuse":
            reuse = image_reuse(args.target, args.sha, args.repo, args.run_id, args.attempt, args.existing)
            output("digest", reuse)
            summary(
                f"{args.target}-{args.sha}: reusing `{reuse}`, the digest an earlier attempt of this run recorded"
                if reuse
                else f"{args.target}-{args.sha}: not in ECR yet: this attempt builds and pushes it"
            )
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
        elif args.cmd == "web-fetch":
            summary(web_fetch(args.sha, args.repo, Path(args.out), args.run_id))
        elif args.cmd == "web-check":
            files = web_files(Path(args.build))
            hashed = sum(1 for _, cache, _ in files if cache == IMMUTABLE)
            summary(f"web build: {len(files)} files, {hashed} hashed under {IMMUTABLE_DIR}; index.html, the service worker "
                    "and the association file present, every file's type known")
        elif args.cmd == "web-publish":
            try:
                root = DEV_ROOT.read_text()
            except OSError as exc:
                raise Refused(f"cannot read {DEV_ROOT} to tell whether web hosting is on: {exc}") from exc
            summary(publish_web(args.env, load_outputs(args.outputs), Path(args.build), hosting_on(root)))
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
                     describe_error: Refused | None = None, answer: list[Any] | None = None) -> None:
            self.held, self.tags, self.put_error = set(held), dict(tags or {}), put_error
            self.answer = answer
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
                if self.answer is not None:
                    return {"images": self.answer, "failures": []}
                # As ECR does: one entry per tag on the image, or one untagged entry.
                tags = [t for t, d in self.tags.items() if d == wanted] or [None]
                return {"images": [{"imageId": {"imageDigest": wanted, **({"imageTag": t} if t else {})},
                                    "imageManifest": manifest, "imageManifestMediaType": self.media} for t in tags],
                        "failures": []}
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
    # MA-423: an image released before carries several tags, and ECR answers one entry for each.
    released = {f"lambda-{'a' * 40}": kept, f"live-dev-{'a' * 40}": kept, f"lambda-{'b' * 40}": kept}
    reused = FakeEcr(tags=released)
    expect("image-keep: an image already released (three tags, three entries) is kept again", lambda: _true(
        bool(keep_with(reused)) and reused.tags[kept_tag] == kept and len(reused.tags) == 4))

    def entry(digest: str, body: str = manifest, media: str = MANIFEST_TYPES[1]) -> dict[str, Any]:
        return {"imageId": {"imageDigest": digest}, "imageManifest": body, "imageManifestMediaType": media}

    expect("image-keep: no entry at all", lambda: keep_with(FakeEcr(answer=[])), "no manifest for")
    expect("image-keep: an entry of another image beside this one's", lambda: keep_with(FakeEcr(answer=[entry(kept), entry(elsewhere)])), "of another image")  # noqa: E501
    expect("image-keep: two entries with different manifests", lambda: keep_with(FakeEcr(answer=[entry(kept), entry(kept, manifest + " ")])), "different manifests")  # noqa: E501
    expect("image-keep: two entries with different types", lambda: keep_with(FakeEcr(answer=[entry(kept), entry(kept, media=MANIFEST_TYPES[0])])), "different manifests")  # noqa: E501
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

    # R1-a1: dev keeps the image it runs before its plan; no other job keeps one.
    expect("wiring: dev keeps no image", lambda: workflow_wiring(no_keep), "0 steps that keep the image")
    expect("wiring: dev keeps its image after the plan", lambda: workflow_wiring(
        no_keep.replace(secrets_line, keep_step + "\n" + secrets_line, 1)), "before its plan")
    expect("wiring: dev keeps its image before reading it", lambda: workflow_wiring(
        no_keep.replace(image_line, keep_step + "\n" + image_line, 1)), "before the image-digest step")
    expect("wiring: dev keeps its image under prod's tag", lambda: workflow_wiring(
        workflow.replace(keep_step, keep_step.replace("--env dev", "--env prod"))), "not live-dev-")
    expect("wiring: dev keeps an image from another step", lambda: workflow_wiring(
        workflow.replace(keep_step, keep_step.replace("steps.image.", "steps.other."))), "keeps the image sets LAMBDA_IMAGE_DIGEST")
    expect("wiring: prod keeps an image", lambda: workflow_wiring(
        workflow.replace("      - name: Plan prod again", keep_step + "\n      - name: Plan prod again", 1)), "prod passes")

    # R2-a2: the keep runs as mypaisa-ci-image, the CI role that pushes; the plan and all after it as ci-dev-deploy.
    def dev_creds(role: str) -> str:
        return next((s for s in dev_steps if CREDENTIALS_ACTION in s and f"role-to-assume: {role}\n" in s + "\n"), "")

    image_creds, deploy_creds = dev_creds(CI_IMAGE_ROLE), dev_creds(DEV_DEPLOY_ROLE)
    plan_line = "      - name: Plan dev-secrets and dev\n"
    keep_name = "      - name: Keep the image dev will run\n"
    keep_run = 'run: python3 scripts/release.py image-keep --env dev --sha "$SHA" --digest "$LAMBDA_IMAGE_DIGEST"'
    pinned = "configure-aws-credentials@dc15517bef6b1d2dbba9c6871a971c61ecfbc08e"
    expect("wiring: the planted R2 copies start from the real steps", lambda: _true(
        bool(image_creds) and bool(deploy_creds) and workflow.count(image_creds) == 1 and workflow.count(deploy_creds) == 1
        and workflow.count(plan_line) == 1 and keep_step.count(keep_name) == 1 and keep_step.count(keep_run) == 1
        and pinned in image_creds and "unset-current-credentials: true" in deploy_creds
        and "${{ github.run_id }}" in image_creds))
    expect("wiring: dev keeps its image before any credentials", lambda: workflow_wiring(
        no_keep.replace(image_creds, keep_step + "\n" + image_creds, 1)), "keeps its image as no role")
    expect("wiring: dev keeps its image as ci-dev-deploy (round 1's shape)", lambda: workflow_wiring(
        workflow.replace(image_creds + "\n", "", 1).replace(deploy_creds + "\n", "", 1)
        .replace(keep_step, deploy_creds + "\n" + keep_step, 1)), f"keeps its image as {DEV_DEPLOY_ROLE}")
    expect("wiring: dev's first credentials step assumes ci-dev-deploy", lambda: workflow_wiring(
        workflow.replace(image_creds, image_creds.replace(CI_IMAGE_ROLE, DEV_DEPLOY_ROLE))), f"keeps its image as {DEV_DEPLOY_ROLE}")
    expect("wiring: dev plans as ci-image (no ci-dev-deploy step)", lambda: workflow_wiring(
        workflow.replace(deploy_creds + "\n", "", 1)), f"plans as {CI_IMAGE_ROLE}")
    expect("wiring: dev's second credentials step assumes ci-image", lambda: workflow_wiring(
        workflow.replace(deploy_creds, deploy_creds.replace(DEV_DEPLOY_ROLE, CI_IMAGE_ROLE))), f"plans as {CI_IMAGE_ROLE}")
    expect("wiring: ci-dev-deploy taken over ci-image's session", lambda: workflow_wiring(
        workflow.replace(deploy_creds, deploy_creds.replace("\n          unset-current-credentials: true", ""))),
        "without unset-current-credentials")
    expect("wiring: a role assumed after the plan", lambda: workflow_wiring(
        workflow.replace(secrets_line, image_creds + "\n" + secrets_line, 1)), "another role after its plan")
    expect("wiring: dev assumes a third role", lambda: workflow_wiring(
        workflow.replace(image_creds, image_creds.replace(CI_IMAGE_ROLE, CI_IMAGE_ROLE.replace("ci-image", "ci-prod-deploy")))),
        "mypaisa-ci-prod-deploy, not")
    expect("wiring: ci-image's credentials action not pinned", lambda: workflow_wiring(
        workflow.replace(image_creds, image_creds.replace(pinned, "configure-aws-credentials@v6"))), "not pinned to a commit")
    expect("wiring: ci-image's session does not name the run", lambda: workflow_wiring(
        workflow.replace(image_creds, image_creds.replace("-${{ github.run_id }}", ""))), "does not name the run")
    expect("wiring: ci-dev-deploy chained from ci-image", lambda: workflow_wiring(
        workflow.replace(deploy_creds, deploy_creds + "\n          role-chaining: true")), "sets role-chaining")
    expect("wiring: ci-dev-deploy reuses ci-image's credentials", lambda: workflow_wiring(
        workflow.replace(deploy_creds, deploy_creds + "\n          use-existing-credentials: true")), "sets use-existing-credentials")
    expect("wiring: prod-plan assumes ci-image", lambda: workflow_wiring(
        workflow.replace("role/mypaisa-ci-plan\n", "role/mypaisa-ci-image\n", 1)), "prod-plan passes")

    # R2-a3: the image, keep and plan steps are never skipped or let fail; the keep's exit is the step's exit.
    coe = "        continue-on-error: true\n"
    expect("wiring: the image step may fail", lambda: workflow_wiring(
        workflow.replace(image_line, image_line + coe, 1)), "carries continue-on-error")
    expect("wiring: the keep step may fail", lambda: workflow_wiring(
        workflow.replace(keep_step, keep_step.replace(keep_name, keep_name + coe), 1)), "carries continue-on-error")
    expect("wiring: the plan step may fail", lambda: workflow_wiring(
        workflow.replace(plan_line, plan_line + coe, 1)), "carries continue-on-error")
    expect("wiring: the dev job may fail", lambda: workflow_wiring(
        workflow.replace("    environment: dev\n", "    environment: dev\n    continue-on-error: true\n", 1)),
        "carries continue-on-error")
    skip = "        if: github.event_name == 'workflow_run'\n"
    expect("wiring: the image step may be skipped", lambda: workflow_wiring(
        workflow.replace(image_line, image_line + skip, 1)), "reads the image carries an 'if:'")
    expect("wiring: the keep step may be skipped", lambda: workflow_wiring(
        workflow.replace(keep_step, keep_step.replace(keep_name, keep_name + skip), 1)), "keeps the image carries an 'if:'")
    expect("wiring: the keep step skipped by a quoted key", lambda: workflow_wiring(
        workflow.replace(keep_step, keep_step.replace(keep_name, keep_name + "        \"if\": false\n"), 1)),
        "keeps the image carries an 'if:'")
    expect("wiring: the plan step may be skipped", lambda: workflow_wiring(
        workflow.replace(plan_line, plan_line + skip, 1)), "plans carries an 'if:'")
    expect("wiring: ci-image's credentials may be skipped", lambda: workflow_wiring(
        workflow.replace(image_creds, image_creds.replace("        uses: aws-actions", skip + "        uses: aws-actions", 1))),
        "takes ci-image's credentials carries an 'if:'")
    expect("wiring: ci-dev-deploy's credentials may be skipped", lambda: workflow_wiring(
        workflow.replace(deploy_creds, deploy_creds.replace("        uses: aws-actions", skip + "        uses: aws-actions", 1))),
        "takes ci-dev-deploy's credentials carries an 'if:'")
    expect("wiring: the keep's failure swallowed by '||'", lambda: workflow_wiring(
        workflow.replace(keep_run, keep_run + " || true", 1)), "has '||' in its run")
    expect("wiring: the keep's failure swallowed by '||' in a block", lambda: workflow_wiring(
        workflow.replace(keep_run, "run: |\n          " + keep_run[5:] + " \\\n            || echo kept anyway", 1)),
        "has '||' in its run")
    expect("wiring: the keep does not start with release.py image-keep", lambda: workflow_wiring(
        workflow.replace(keep_run, "run: echo keeping; " + keep_run[5:], 1)), "does not start with")
    expect("wiring: the keep piped into another command", lambda: workflow_wiring(
        workflow.replace(keep_run, keep_run + " | tee keep.log", 1)), "runs more than")
    expect("wiring: the keep followed by '; true'", lambda: workflow_wiring(
        workflow.replace(keep_run, keep_run + "; true", 1)), "runs more than")
    expect("wiring: the keep followed by a second line", lambda: workflow_wiring(
        workflow.replace(keep_run, "run: |\n          " + keep_run[5:] + "\n          true", 1)), "runs more than")
    expect("wiring: the keep in a shell without -e", lambda: workflow_wiring(
        workflow.replace(keep_run, "shell: bash {0}\n        " + keep_run, 1)), "picks its own shell")
    expect("wiring: the keep as a block over two lines is one command", lambda: workflow_wiring(
        workflow.replace(keep_run, "run: |\n          python3 scripts/release.py image-keep --env dev --sha \"$SHA\" \\\n"
                         "            --digest \"$LAMBDA_IMAGE_DIGEST\"", 1)))

    # R3-a5: an inline run: takes its continuation lines as YAML folds them, before the '||' and ';&|' tests.
    expect("wiring: R3-a5 the keep's --digest continued on the next line with '|| true'", lambda: workflow_wiring(
        workflow.replace(keep_run, keep_run + "\n          || true", 1)), "has '||' in its run")
    expect("wiring: the keep continued on the next line with '; true'", lambda: workflow_wiring(
        workflow.replace(keep_run, keep_run + "\n          ; true", 1)), "runs more than")
    expect("wiring: the keep continued on the next line, plain, is one command", lambda: workflow_wiring(
        workflow.replace(keep_run, keep_run.replace(" --digest", "\n          --digest"), 1)))
    expect("step-run: a plain run folds its continuation lines", lambda: _true(
        step_run('      - run: a --digest "$X"\n          || true\n\n') == 'a --digest "$X" || true'))
    expect("step-run: a blank line inside a plain run is a newline", lambda: _true(
        step_run("      - run: a\n\n          b\n") == "a\nb"))
    expect("step-run: a single-quoted run folds, and '' is a quote", lambda: _true(
        step_run("      - run: 'a ''b''\n          || c'\n") == "a 'b' || c"))
    expect("step-run: a quoted run that does not close is refused",
           lambda: step_run("      - run: 'a\n        id: x\n"), "does not close")
    expect("step-run: a double-quoted run with an escape is refused", lambda: step_run('      - run: "a\\n|| true"\n'),
           "holds an escape")

    # R2-a2: CI's Images job never takes an image it did not push on trust.
    reuse_sha, pushed, foreign = "a" * 40, good, "sha256:" + "d" * 64

    def reuse(attempt: str, existing: str, fake: FakeGh | None = None, run_id: str = "7") -> str:
        fake = fake if fake is not None else FakeGh()
        return image_reuse("lambda", reuse_sha, "o/r", run_id, attempt, existing, fake, fake.fetch)

    expect("image-reuse: not in ECR, first attempt: build", lambda: _true(reuse("1", "") == ""))
    expect("image-reuse: not in ECR, a rerun: build", lambda: _true(reuse("2", "") == ""))
    first = FakeGh()
    expect("image-reuse: in ECR on the first attempt", lambda: reuse("1", pushed, first), "first attempt of a run never reuses")
    expect("image-reuse: the first attempt refuses without asking GitHub", lambda: _true(
        _refuses(lambda: reuse("1", pushed, first)) and first.calls == []))
    expect("image-reuse: a rerun, the digest the earlier attempt recorded", lambda: _true(reuse("2", pushed) == pushed))
    expect("image-reuse: a rerun, another digest in ECR", lambda: reuse("2", foreign), f"not {pushed}")
    expect("image-reuse: a rerun, no recorded digest (fails closed)", lambda: reuse("2", pushed, FakeGh(artifacts=[])),
           "no earlier attempt of run 7 recorded")
    expect("image-reuse: a rerun, the record expired", lambda: reuse("2", pushed, FakeGh(artifacts=[art(expired=True)])), "expired")
    expect("image-reuse: a rerun, records that disagree", lambda: reuse("2", pushed, FakeGh(
        artifacts=[art(1), art(2)], zips={1: zipped({"lambda.txt": ref}), 2: zipped({"lambda.txt": ref.replace("c" * 64, "d" * 64)})})),
        "2 different")
    expect("image-reuse: a rerun, a record from another commit", lambda: reuse("2", pushed, FakeGh(artifacts=[art(made_from=other)])),
           "made from bbbbbbbbbbbb")
    def gh_down(_args: list[str]) -> Any:
        raise Refused("gh api repos/o/r/actions/runs/7/artifacts failed: HTTP 403")

    expect("image-reuse: a rerun, GitHub cannot be read", lambda: image_reuse(
        "lambda", reuse_sha, "o/r", "7", "2", pushed, gh_down, FakeGh().fetch), "HTTP 403")
    expect("image-reuse: ECR's digest unreadable", lambda: reuse("2", "null"), "cannot be read")
    expect("image-reuse: not an attempt", lambda: reuse("0", ""), "not a run attempt")
    expect("image-reuse: not a number", lambda: reuse("x", ""), "not a run attempt")
    expect("image-reuse: not a run id", lambda: reuse("2", pushed, run_id="7; rm"), "not a run id")

    try:
        ci_text = CI_WORKFLOW.read_text()
    except OSError as exc:
        print(f"FAIL wiring: cannot read {CI_WORKFLOW}: {exc}", file=sys.stderr)
        return 1
    reuse_call = '--run-id "$RUN_ID" --attempt "$ATTEMPT" --existing "$existing"'
    attempt_env = "          ATTEMPT: ${{ github.run_attempt }}\n"
    upload_if = "      - if: steps.plan.outputs.push == 'true' && steps.existing.outputs.digest == ''\n        uses: actions/upload-artifact@"
    build_if = "        if: steps.plan.outputs.build == 'true' && steps.existing.outputs.digest == ''\n        id: build\n"
    existing_if = "        if: steps.plan.outputs.push == 'true'\n        id: existing\n"
    reuse_head = "python3 scripts/release.py image-reuse"
    dispatch = ('elif [ "$EVENT" = "workflow_dispatch" ] && [ "$REF" = "refs/heads/main" ]; then\n'
                '            echo "build=true" >> "$GITHUB_OUTPUT"\n'
                '            echo "push=false" >> "$GITHUB_OUTPUT"\n')
    event_env = "          EVENT: ${{ github.event_name }}\n"
    expect("ci-wiring: ci.yml as it is", lambda: ci_images_wiring(ci_text))
    expect("ci-wiring: the planted copies start from the real Images job", lambda: _true(
        all(ci_text.count(x) == 1 for x in (reuse_call, attempt_env, upload_if, build_if, existing_if, reuse_head,
                                             PLAN_PUSH_IF, dispatch, event_env))
        and ci_text.count("      actions: read\n") >= 1))
    expect("ci-wiring: the old reuse that trusts any image", lambda: ci_images_wiring(
        ci_text.replace("python3 scripts/release.py image-reuse", 'echo "digest=$existing" >> "$GITHUB_OUTPUT" #', 1)),
        "does not ask release.py image-reuse")
    expect("ci-wiring: a refused reuse swallowed", lambda: ci_images_wiring(
        ci_text.replace(reuse_call, reuse_call + " || true", 1)), "has '||'")
    expect("ci-wiring: the attempt not passed", lambda: ci_images_wiring(ci_text.replace(attempt_env, "", 1)),
           "does not pass github.run_attempt")
    expect("ci-wiring: a fixed attempt", lambda: ci_images_wiring(
        ci_text.replace(attempt_env, attempt_env.replace("${{ github.run_attempt }}", "2"), 1)), "does not pass github.run_attempt")
    expect("ci-wiring: the check may be skipped", lambda: ci_images_wiring(
        ci_text.replace(existing_if, existing_if.replace("== 'true'", "== 'true' && github.run_attempt == '1'"), 1)),
        "must run exactly when the job pushes")
    expect("ci-wiring: the check may fail", lambda: ci_images_wiring(
        ci_text.replace(existing_if, existing_if + "        continue-on-error: true\n", 1)), "carries continue-on-error")
    expect("ci-wiring: a reused image built again", lambda: ci_images_wiring(
        ci_text.replace(build_if, build_if.replace(" && steps.existing.outputs.digest == ''", ""), 1)),
        "step that builds runs when")
    expect("ci-wiring: a reused image's record uploaded again", lambda: ci_images_wiring(
        ci_text.replace(upload_if, upload_if.replace(" && steps.existing.outputs.digest == ''", ""), 1)),
        "step that uploads the digest runs when")
    expect("ci-wiring: no right to read the run's artifacts", lambda: ci_images_wiring(
        ci_text.replace("      id-token: write\n      # To read the image-digest-<target> artifact an earlier attempt of this run recorded.\n      actions: read\n",
                        "      id-token: write\n", 1)), "cannot read its run's artifacts")

    # R3-a4: the reuse's exit is the step's exit and release.py alone writes its digest, as the keep step is held. The
    # reviewer's five copies first, then one for each check alone.
    forged = '          echo "digest=sha256:' + "f" * 64 + '" >> "$GITHUB_OUTPUT"'
    expect("ci-wiring: R3-a4 the reuse joined by '&& true', then a forged digest written", lambda: ci_images_wiring(
        ci_text.replace(reuse_call, reuse_call + " && true\n" + forged, 1)), "writes GITHUB_OUTPUT itself")
    expect("ci-wiring: R3-a4 set +e before the reuse", lambda: ci_images_wiring(
        ci_text.replace(reuse_head, "set +e\n          " + reuse_head, 1)), "turns errexit off")
    expect("ci-wiring: R3-a4 the reuse inside 'if ! ...; then echo; fi'", lambda: ci_images_wiring(
        ci_text.replace(reuse_head, "if ! " + reuse_head, 1)
        .replace(reuse_call, reuse_call + "; then echo refused; fi", 1)), "turns errexit off")
    expect("ci-wiring: R3-a4 the existing step in 'shell: bash {0}'", lambda: ci_images_wiring(
        ci_text.replace(existing_if, existing_if + "        shell: bash {0}\n", 1)), "picks its own shell")
    expect("ci-wiring: R3-a4 '|| always()' on the build's if", lambda: ci_images_wiring(
        ci_text.replace(build_if, build_if.replace("== ''\n", "== '' || always()\n", 1), 1)),
        "step that builds runs when")
    expect("ci-wiring: the reuse joined by '&& true'", lambda: ci_images_wiring(
        ci_text.replace(reuse_call, reuse_call + " && true", 1)), "runs more than")
    expect("ci-wiring: the reuse followed by '; true'", lambda: ci_images_wiring(
        ci_text.replace(reuse_call, reuse_call + "; true", 1)), "runs more than")
    expect("ci-wiring: the reuse inside 'if ...; then echo; fi', which exits 0 on a refusal", lambda: ci_images_wiring(
        ci_text.replace(reuse_head, "if " + reuse_head, 1)
        .replace(reuse_call, reuse_call + "; then echo reused; fi", 1)), "does not end with")
    expect("ci-wiring: a second line after the reuse", lambda: ci_images_wiring(
        ci_text.replace(reuse_call, reuse_call + "\n          true", 1)), "does not end with")
    expect("ci-wiring: a trap that exits 0", lambda: ci_images_wiring(
        ci_text.replace(reuse_head, "trap 'exit 0' EXIT\n          " + reuse_head, 1)), "turns errexit off")
    expect("ci-wiring: the digest written before the reuse", lambda: ci_images_wiring(
        ci_text.replace(reuse_head, forged.strip() + "\n          " + reuse_head, 1)), "writes GITHUB_OUTPUT itself")
    expect("ci-wiring: '|| always()' on the upload's if", lambda: ci_images_wiring(
        ci_text.replace(upload_if, upload_if.replace("== ''\n", "== '' || always()\n", 1), 1)),
        "step that uploads the digest runs when")
    expect("ci-wiring: the build's if with a clause in front of it", lambda: ci_images_wiring(
        ci_text.replace(build_if, build_if.replace("if: steps.plan", "if: always() || steps.plan", 1), 1)),
        "step that builds runs when")

    # R3-a9: only a push to main pushes; a run started by hand on main builds without pushing.
    expect("ci-wiring: R3-a9 the plan pushes on any event on main but a pull request (round 2's shape)",
           lambda: ci_images_wiring(ci_text.replace(PLAN_PUSH_IF, PLAN_PUSH_IF.replace('= "push"', '!= "pull_request"'), 1)),
           "only a push to main pushes")
    expect("ci-wiring: a run started by hand that pushes", lambda: ci_images_wiring(
        ci_text.replace(dispatch, dispatch.replace("push=false", "push=true"), 1)), "sets push=true other than once")
    expect("ci-wiring: push written from a variable", lambda: ci_images_wiring(
        ci_text.replace(dispatch, dispatch.replace("push=false", "push=$PUSH"), 1)), "sets push=true other than once")
    expect("ci-wiring: the plan's EVENT not github.event_name", lambda: ci_images_wiring(
        ci_text.replace(event_env, "          EVENT: push\n", 1)), "does not take EVENT")

    # R4-a9: ci-image's credentials and the ECR sign-in are taken, and the build pushes, exactly when the job pushes.
    creds_if = "      - if: steps.plan.outputs.push == 'true'\n        uses: aws-actions/configure-aws-credentials@"
    login_if = ("      - if: steps.plan.outputs.push == 'true'\n        id: ecr\n"
                "        uses: aws-actions/amazon-ecr-login@")
    build_push = "          push: ${{ steps.plan.outputs.push == 'true' }}\n"
    on_build = "steps.plan.outputs.build == 'true'"
    expect("ci-wiring: R4-a9 the planted copies start from the real Images job", lambda: _true(
        all(ci_text.count(x) == 1 for x in (creds_if, login_if, build_push))))
    expect("ci-wiring: R4-a9 ci-image's credentials taken on build == 'true'", lambda: ci_images_wiring(
        ci_text.replace(creds_if, creds_if.replace(EXISTING_IF, on_build), 1)),
        "takes ci-image's credentials must run exactly when the job pushes")
    expect("ci-wiring: R4-a9 the build's push: true", lambda: ci_images_wiring(
        ci_text.replace(build_push, "          push: true\n", 1)), "build pushes other than exactly when")
    expect("ci-wiring: the ECR sign-in on build == 'true'", lambda: ci_images_wiring(
        ci_text.replace(login_if, login_if.replace(EXISTING_IF, on_build), 1)),
        "signs in to ECR must run exactly when the job pushes")
    expect("ci-wiring: ci-image's credentials with no if", lambda: ci_images_wiring(
        ci_text.replace(creds_if, "      - uses: aws-actions/configure-aws-credentials@", 1)),
        "takes ci-image's credentials must run exactly when the job pushes")
    expect("ci-wiring: the ECR sign-in with '|| always()'", lambda: ci_images_wiring(
        ci_text.replace(login_if, login_if.replace("== 'true'\n", "== 'true' || always()\n", 1), 1)),
        "signs in to ECR must run exactly when the job pushes")
    expect("ci-wiring: a second credentials step", lambda: ci_images_wiring(
        ci_text.replace(login_if, creds_if + "x\n" + login_if, 1)), "2 steps that takes ci-image's credentials")
    expect("ci-wiring: the build's push on build == 'true'", lambda: ci_images_wiring(
        ci_text.replace(build_push, build_push.replace(EXISTING_IF, on_build), 1)),
        "build pushes other than exactly when")
    expect("ci-wiring: the build's push: left out", lambda: ci_images_wiring(ci_text.replace(build_push, "", 1)),
           "build pushes other than exactly when")

    # The plan file itself.
    expect("load-plan: not a plan", lambda: _load_text('{"a": 1}'), "is not a plan")
    expect("load-plan: not JSON", lambda: _load_text("terraform [prod] show"), "cannot read the plan")

    # The web app (MA-73): what the build must hold, how each file is served, and where it goes.
    scratch = Path(tempfile.mkdtemp(prefix="release-selftest-"))
    _web_cases(expect, scratch, workflow, ci_text)

    # web-fetch: the web build CI kept for this very commit, from the run image-digest reads, unpacked safely.
    web_zip = zipped(GOOD_BUILD)
    folders = itertools.count()

    def web_art(i: int = 1, made_from: str = sha, expired: bool = False, run: int = 7) -> dict[str, Any]:
        return {"id": i, "name": WEB_ARTIFACT, "expired": expired, "workflow_run": {"id": run, "head_sha": made_from}}

    def new_folder() -> Path:
        return scratch / f"fetched-{next(folders)}"

    def web_of(fake: FakeGh, run_id: str | None = "7", at: str = sha, out: Path | None = None) -> str:
        return web_fetch(at, "o/r", out or new_folder(), run_id, fake, fake.fetch)

    def web_gh(**over: Any) -> FakeGh:
        return FakeGh(**{"artifacts": [web_art()], "zips": {1: web_zip}, **over})

    fetched, fetched_gh = new_folder(), web_gh()
    expect("web-fetch: the run that started the release, this commit's build", lambda: web_of(fetched_gh, out=fetched))
    expect("web-fetch: every file unpacked as CI built it, the hidden folder included", lambda: _true(
        {p.relative_to(fetched).as_posix(): p.read_text() for p in fetched.rglob("*") if p.is_file()} == GOOD_BUILD
        and bool(web_files(fetched))))
    expect("web-fetch: read from that run's own artifact, for this commit", lambda: _true(fetched_gh.calls == [
        "repos/o/r/actions/runs/7", f"repos/o/r/actions/runs/7/artifacts?name={WEB_ARTIFACT}&per_page=100",
        "repos/o/r/actions/artifacts/1/zip"]))
    by_hand_web = web_gh(runs=[ci(id=5, created_at="2026-12-12T10:00:00Z"), ci(id=7), ci(other, id=9, created_at="2026-12-14T10:00:00Z")])
    expect("web-fetch: by hand, the newest run that passed on this commit", lambda: _true(
        bool(web_of(by_hand_web, None)) and f"repos/o/r/actions/runs/7/artifacts?name={WEB_ARTIFACT}&per_page=100" in by_hand_web.calls))
    for name, fake, run_id, at, refusal in (
        ("by hand, no run on this commit", web_gh(runs=[ci(other)]), None, sha, "no CI run passed"),
        ("the run is a pull request's", web_gh(run=ci(event="pull_request")), "7", sha, "not a push to main"),
        ("the run failed", web_gh(run=ci(conclusion="failure")), "7", sha, "has not passed"),
        ("the run is from a fork", web_gh(run=ci(head_repository={"full_name": "f/r"})), "7", sha, "not o/r"),
        ("GitHub cannot be read", web_gh(run=Refused("gh api failed: 403")), "7", sha, "403"),
        ("not a commit", web_gh(), "7", "main", "not a commit"),
        ("not a run id", web_gh(), "7; rm", sha, "not a run id"),
        ("no web build kept (a pull request's run, or the job skipped)", web_gh(artifacts=[]), "7", sha, "left no web-build"),
        ("only the image's artifact", web_gh(artifacts=[art(name="image-digest-lambda")]), "7", sha, "left no web-build"),
        ("the build expired", web_gh(artifacts=[web_art(expired=True)]), "7", sha, "has expired"),
        ("two builds kept", web_gh(artifacts=[web_art(1), web_art(2)], zips={1: web_zip, 2: web_zip}), "7", sha, "2 web-build artifacts"),
        ("a build made from another commit", web_gh(artifacts=[web_art(made_from=other)]), "7", sha, "made from bbbbbbbbbbbb"),
        ("a build made by another run", web_gh(artifacts=[web_art(run=9)]), "7", sha, "made by run 9"),
        ("not a zip", web_gh(zips={1: b"<html>"}), "7", sha, "is not a zip"),
        ("a malformed build (a path outside it)", web_gh(zips={1: zipped({**GOOD_BUILD, "../escape.js": "x"})}), "7", sha,
         "a path outside the build"),
    ):
        expect(f"web-fetch: {name}", lambda fake=fake, run_id=run_id, at=at: web_of(fake, run_id, at), refusal)
    expect("web-fetch: one expired build beside the live one is no second build", lambda: web_of(
        web_gh(artifacts=[web_art(1), web_art(2, expired=True)])))

    def zip_with(entries: list[tuple[zipfile.ZipInfo | str, bytes]]) -> bytes:
        buf = io.BytesIO()
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")  # a name twice is what one case plants
            with zipfile.ZipFile(buf, "w") as zf:
                for info, body in entries:
                    zf.writestr(info, body)
        return buf.getvalue()

    link = zipfile.ZipInfo("icons/passwd.svg")
    link.external_attr = (stat.S_IFLNK | 0o777) << 16
    crc_blob = zipped({"index.html": "A" * 64})
    planted = new_folder()
    for name, blob, refusal in (
        ("an absolute path", zip_with([("/etc/cron.d/x", b"x")]), "a path outside the build"),
        ("a parent folder", zip_with([("_app/../../x.js", b"x")]), "a path outside the build"),
        ("a backslash", zip_with([("_app\\..\\x.js", b"x")]), "a path outside the build"),
        ("a '.' part", zip_with([("./index.html", b"x")]), "a path outside the build"),
        ("an empty part", zip_with([("_app//x.js", b"x")]), "a path outside the build"),
        ("a link", zip_with([("index.html", b"x"), (link, b"/etc/passwd")]), "holds a link"),
        ("a name twice", zip_with([("index.html", b"a"), ("index.html", b"b")]), "twice"),
        ("an empty build", zip_with([]), "is empty"),
        ("a byte changed after the zip was made (its CRC)", crc_blob.replace(b"A" * 64, b"A" * 63 + b"B"), "cannot be read"),
    ):
        expect(f"web-unpack: {name}", lambda blob=blob: unpack_web(blob, new_folder()), refusal)
    expect("web-unpack: more files than a web build holds", lambda: unpack_web(web_zip, new_folder(), max_files=3), "more than a web build")
    expect("web-unpack: more bytes than a web build holds", lambda: unpack_web(web_zip, new_folder(), max_bytes=10), "more than a web build")
    expect("web-unpack: nothing is written when an entry is refused", lambda: _true(
        _refuses(lambda: unpack_web(zip_with([("index.html", b"x"), ("../x", b"y")]), planted)) and not planted.exists()))
    full = new_folder()
    full.mkdir(parents=True)
    (full / "stale.js").write_text("x")
    expect("web-unpack: into a folder that already holds files", lambda: unpack_web(web_zip, full), "not an empty folder")

    failed = 0
    try:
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
    finally:
        shutil.rmtree(scratch, ignore_errors=True)
    refusals = sum(1 for _, _, r in cases if r)
    if failed:
        print(f"release selftest: {failed} of {len(cases)} cases failed", file=sys.stderr)
        return 1
    print(f"release selftest: {len(cases)} cases, {refusals} of them refusals, all as expected")
    return 0


GOOD_BUILD = {
    "index.html": "<!doctype html>",
    "service-worker.js": "self.addEventListener('fetch', () => {});",
    "_app/version.json": '{"version":"1"}',
    "_app/immutable/entry/start.Ab12.js": "export {};",
    "_app/immutable/assets/app.Cd34.css": "body{}",
    "_app/immutable/assets/pdf.worker.min.Ef56.mjs": "export {};",
    ASSOCIATION: '{"applinks":{"details":[]},"webcredentials":{"apps":[]}}',
    "manifest.webmanifest": "{}",
    "fonts/inter.woff2": "w",
    "icons/icon.svg": "<svg/>",
}


def _web_cases(expect: Callable[..., None], scratch: Path, workflow: str, ci_text: str) -> None:  # noqa: PLR0915
    """The web app's cases: the build's shape, the uploads, the publish's refusals, and release.yml's wiring, each
    fault planted in a copy (lessons 12, 16)."""
    counter = itertools.count()

    def tree(changes: dict[str, Any] | None = None, links: dict[str, str] | None = None) -> Path:
        root = scratch / f"build-{next(counter)}"
        for key, body in {**GOOD_BUILD, **(changes or {})}.items():
            if body is None:
                continue
            path = root / key
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(body)
        for key, target in (links or {}).items():
            (root / key).parent.mkdir(parents=True, exist_ok=True)
            (root / key).symlink_to(target)
        root.mkdir(parents=True, exist_ok=True)
        return root

    good = tree()
    files = web_files(good)
    by_key = {key: (cache, ctype) for key, cache, ctype in files}
    expect("web-files: a whole build", lambda: _true(set(by_key) == set(GOOD_BUILD)))
    expect("web-files: the page, the service worker and the version file no-cache", lambda: _true(
        all(by_key[k][0] == NO_CACHE for k in ("index.html", "service-worker.js", "_app/version.json"))))
    expect("web-files: the hashed assets immutable for a year", lambda: _true(
        by_key["_app/immutable/entry/start.Ab12.js"] == (IMMUTABLE, "text/javascript; charset=utf-8")
        and by_key["_app/immutable/assets/app.Cd34.css"] == (IMMUTABLE, "text/css; charset=utf-8")
        and IMMUTABLE == "public, max-age=31536000, immutable"))
    expect("web-files: the PDF viewer's worker, an .mjs, as JavaScript (MA-461)", lambda: _true(
        by_key["_app/immutable/assets/pdf.worker.min.Ef56.mjs"] == (IMMUTABLE, "text/javascript; charset=utf-8")))
    expect("web-files: the association file as application/json, no-cache", lambda: _true(
        by_key[ASSOCIATION] == (NO_CACHE, "application/json")))
    expect("web-files: the page as HTML, the fonts and the manifest by their own types", lambda: _true(
        by_key["index.html"][1] == "text/html; charset=utf-8" and by_key["fonts/inter.woff2"][1] == "font/woff2"
        and by_key["manifest.webmanifest"][1] == "application/manifest+json"))
    for name, changes, refusal in (
        ("no page", {"index.html": None}, "has no index.html"),
        ("no service worker", {"service-worker.js": None}, "has no service-worker.js"),
        ("no association file (a hidden folder dropped)", {ASSOCIATION: None}, f"has no {ASSOCIATION}"),
        ("the association file not JSON", {ASSOCIATION: "<html>"}, "is not JSON"),
        ("the association file a JSON list", {ASSOCIATION: "[]"}, "not an object"),
        ("no hashed asset", {"_app/immutable/entry/start.Ab12.js": None, "_app/immutable/assets/app.Cd34.css": None,
                             "_app/immutable/assets/pdf.worker.min.Ef56.mjs": None}, "no hashed asset"),
        ("a source map, a kind with no type", {"_app/immutable/entry/start.Ab12.js.map": "{}"}, "no Content-Type for .map"),
        ("a file with no extension", {"LICENSE": "x"}, "a file with no extension"),
        ("a .DS_Store", {"icons/.DS_Store": "x"}, "a file with no extension"),
        ("a name the upload would read as a pattern", {"icons/a*.svg": "x"}, "as a pattern or an option"),
        ("a name the upload would read as an option", {"-x.svg": "x"}, "as a pattern or an option"),
    ):
        built = tree(changes)
        expect(f"web-files: {name}", lambda built=built: web_files(built), refusal)
    linked = tree(links={"icons/passwd.svg": "/etc/passwd"})
    expect("web-files: a link in the build", lambda: web_files(linked), "holds a link")
    expect("web-files: no build", lambda: web_files(scratch / "nowhere"), "no web build at")

    batches = upload_batches(files)
    flat = [key for _, _, keys in batches for key in keys]
    expect("web-upload: every file once", lambda: _true(sorted(flat) == sorted(GOOD_BUILD)))
    expect("web-upload: the hashed assets first", lambda: _true(
        [cache for cache, _, _ in batches][:2] == [IMMUTABLE, IMMUTABLE] and IMMUTABLE not in [c for c, _, _ in batches[2:]]))
    expect("web-upload: the version file, the service worker, then the page, last and alone", lambda: _true(
        [keys for _, _, keys in batches[-3:]] == [["_app/version.json"], ["service-worker.js"], ["index.html"]]))

    dev_outs = {"site_bucket": "mypaisa-dev-site", "site_distribution_id": "E2ABCDEFGHIJKL",
                "dashboard_url": "https://dashboard-dev.mypaisapp.com", "api_url": "https://api-dev.mypaisapp.com",
                "api_function_name": "mypaisa-dev-api", "table_name": "mypaisa-dev-core"}
    cloud = {"s3 cp": {}, "cloudfront create-invalidation": {"Invalidation": {"Id": "I2ABC", "Status": "InProgress"}}}

    def flag_of(call: list[str], name: str) -> str | None:
        return call[call.index(name) + 1] if name in call[:-1] else None

    def includes(call: list[str]) -> list[str]:
        return [call[i + 1] for i, arg in enumerate(call[:-1]) if arg == "--include"]

    expect("web-publish: dev, hosting on", lambda: publish_web("dev", dev_outs, good, True, FakeAws(cloud)))
    sent = FakeAws(cloud)
    publish_web("dev", dev_outs, good, True, sent)
    copies = [c for c in sent.calls if c[:2] == ["s3", "cp"]]
    expect("web-publish: each upload copies the build into the site bucket, all of it excluded but its own files",
           lambda: _true(bool(copies) and all(
               c[2] == str(good) and c[3] == "s3://mypaisa-dev-site/" and "--recursive" in c and flag_of(c, "--exclude") == "*"
               for c in copies)))
    expect("web-publish: every file uploaded once, in the order of the batches", lambda: _true(
        [k for c in copies for k in includes(c)] == flat))
    expect("web-publish: each upload sets its Cache-Control and its Content-Type", lambda: _true(
        [(flag_of(c, "--cache-control"), flag_of(c, "--content-type")) for c in copies] == [(b[0], b[1]) for b in batches]))
    expect("web-publish: the page uploaded last, no-cache, as HTML", lambda: _true(
        includes(copies[-1]) == ["index.html"] and flag_of(copies[-1], "--cache-control") == NO_CACHE
        and flag_of(copies[-1], "--content-type") == "text/html; charset=utf-8"))
    expect("web-publish: then / and /index.html invalidated, and nothing else", lambda: _true(
        sent.calls[-1] == ["cloudfront", "create-invalidation", "--distribution-id", "E2ABCDEFGHIJKL", "--paths", "/", "/index.html"]
        and [c[:2] for c in sent.calls].count(["cloudfront", "create-invalidation"]) == 1))
    expect("web-publish: nothing deleted, nothing synced", lambda: _true(all(
        "--delete" not in c and c[1] in ("cp", "create-invalidation") for c in sent.calls)))
    quiet = FakeAws(cloud)
    expect("web-publish: hosting off (outputs null, code silent) publishes nothing", lambda: _true(
        "is not published" in publish_web("dev", {"table_name": "mypaisa-dev-core"}, good, False, quiet) and quiet.calls == []))
    expect("web-publish: outputs null while infra/dev/main.tf turns web_hosting on",
           lambda: publish_web("dev", {"table_name": "mypaisa-dev-core"}, good, True, FakeAws(cloud)), "turns web_hosting on")
    expect("web-publish: the outputs only partly there", lambda: publish_web(
        "dev", {k: v for k, v in dev_outs.items() if k != "api_function_name"}, good, True, FakeAws(cloud)),
        "but not api_function_name")
    expect("web-publish: prod's bucket in dev's outputs", lambda: publish_web(
        "dev", {**dev_outs, "site_bucket": "mypaisa-prod-site"}, good, True, FakeAws(cloud)), "not mypaisa-dev-site")
    expect("web-publish: not a distribution id", lambda: publish_web(
        "dev", {**dev_outs, "site_distribution_id": "d111.cloudfront.net"}, good, True, FakeAws(cloud)),
        "not a CloudFront distribution id")
    expect("web-publish: prod (its hosting comes with MA-418)", lambda: publish_web(
        "prod", {**dev_outs, "site_bucket": "mypaisa-prod-site"}, good, True, FakeAws(cloud)), "only dev serves")
    bad_build = tree({"index.html": None})
    untouched = FakeAws(cloud)
    expect("web-publish: a bad build refused before any upload", lambda: _true(
        _refuses(lambda: publish_web("dev", dev_outs, bad_build, True, untouched)) and untouched.calls == []))
    denied = FakeAws({**cloud, "s3 cp": Refused("aws s3 cp failed: AccessDenied")})
    expect("web-publish: an upload refused stops the publish", lambda: publish_web("dev", dev_outs, good, True, denied), "AccessDenied")
    expect("web-publish: no invalidation after a refused upload", lambda: _true(
        _refuses(lambda: publish_web("dev", dev_outs, good, True, denied))
        and all(c[0] != "cloudfront" for c in denied.calls)))
    expect("web-publish: CloudFront answers no invalidation", lambda: publish_web(
        "dev", dev_outs, good, True, FakeAws({**cloud, "cloudfront create-invalidation": {}})), "no invalidation")
    expect("web-publish: --env prod is a usage error", lambda: _true(_usage_error(
        ["web-publish", "--env", "prod", "--outputs", "x", "--build", "y"])))

    for name, text, on in (
        ("on", 'module "m" {\n  web_hosting = true\n}\n', True),
        ("on, with a comment after it", "  web_hosting   = true # dev serves it\n", True),
        ("on through a variable", "  web_hosting = var.web_hosting\n", True),
        ("off", "  web_hosting = false\n", False),
        ("not set (the module's default, off)", 'module "m" {\n  env = "dev"\n}\n', False),
        ("commented out with #", "  # web_hosting = true\n", False),
        ("commented out with //", "  // web_hosting = true\n", False),
        ("in a block comment", "/*\n  web_hosting = true\n*/\n", False),
    ):
        expect(f"hosting-on: {name}", lambda text=text, on=on: _true(hosting_on(text) is on))
    outs_file = scratch / "outputs.json"
    outs_file.write_text(json.dumps({"site_bucket": {"value": "mypaisa-dev-site", "type": "string", "sensitive": False}}))
    expect("load-outputs: each output by its value", lambda: _true(load_outputs(str(outs_file)) == {"site_bucket": "mypaisa-dev-site"}))
    expect("load-outputs: no file", lambda: load_outputs(str(scratch / "none.json")), "cannot read the outputs")

    # release.yml's web wiring: as it is, then a copy with each fault planted.
    def in_job(job: str, old: str, new: str, text: str | None = None) -> str:
        text = workflow if text is None else text
        start = text.index(f"\n  {job}:\n")
        after = re.search(r"\n  [A-Za-z0-9_-]+:\n", text[start + 1 :])
        end = start + 1 + after.start() if after else len(text)
        body = text[start:end]
        if body.count(old) != 1:
            raise AssertionError(f"the planted copy's text is not once in the {job} job: {old[:60]!r}")
        return text[:start] + body.replace(old, new) + text[end:]

    def once_in(job: str, part: str, text: str | None = None) -> bool:
        try:
            in_job(job, part, part, text)
        except (AssertionError, ValueError):
            return False
        return True

    perms = ("    permissions:\n      contents: read\n      # To read the web-build artifact of the CI run on this commit.\n"
             "      actions: read\n    steps:\n")
    fetch_name = "      - name: The web app CI built for this commit\n"
    fetch_last = '          python3 scripts/release.py web-fetch "${args[@]}"\n'
    fetch_out = '--out "$RUNNER_TEMP/web-build"'
    run_id_env = "          RUN_ID: ${{ github.event.workflow_run.id }}\n"
    sha_env = "          SHA: ${{ needs.ready.outputs.sha }}\n"
    stub = '          scripts/web_gates.sh --check-stub "$RUNNER_TEMP/web-build"\n'
    csp = '          scripts/web_gates.sh --check-csp "$RUNNER_TEMP/web-build"\n'
    shape_step = ('      - name: The build holds what dev serves\n'
                  '        run: python3 scripts/release.py web-check --build "$RUNNER_TEMP/web-build"\n')
    upload = "      - uses: actions/upload-artifact@"
    upload_step = workflow[workflow.index(upload):workflow.index("\n\n", workflow.index(upload)) + 1] if upload in workflow else ""
    hidden = "          include-hidden-files: true\n"
    upload_path = "          path: ${{ runner.temp }}/web-build\n"
    fetch_step = workflow[workflow.index(fetch_name):workflow.index("      - name: No stub sign-in", workflow.index(fetch_name))] \
        if fetch_name in workflow and "      - name: No stub sign-in" in workflow else ""
    old_build = ("      - name: Install and build the web app (pnpm-lock.yaml as committed)\n        run: |\n"
                 "          corepack pnpm@12.16.1 --dir web install --frozen-lockfile\n"
                 "          corepack pnpm@12.16.1 --dir web build\n")
    publish_run = 'run: python3 scripts/release.py web-publish --env dev --outputs "$RUNNER_TEMP/dev-outputs.json" --build "$RUNNER_TEMP/web-build"'
    publish_step = "      - name: Publish the web app\n        " + publish_run + "\n"
    apply_line = "      - name: Apply dev-secrets, then dev\n"
    smoke_line = "      - name: Smoke\n"
    download_with = "          name: web-build\n          path: ${{ runner.temp }}/web-build\n"
    dev_smoke = "python3 scripts/smoke.py --env dev --up-to-phase 1 "
    prod_smoke = "python3 scripts/smoke.py --env prod --up-to-phase 0 "
    prod_apply = "      - name: Apply prod-secrets, then prod\n"
    ready_sha = "      - name: The commit this release ships\n"
    skip = "        if: github.event_name == 'workflow_run'\n"
    expect("web-wiring: release.yml as it is", lambda: web_wiring(workflow))
    expect("web-wiring: the planted copies start from the real steps", lambda: _true(
        all(once_in("web", x) for x in (perms, fetch_name, fetch_last, run_id_env, sha_env, stub, csp, shape_step, hidden,
                                        upload_path))
        and all(once_in("dev", x) for x in (publish_step, apply_line, download_with, dev_smoke, smoke_line))
        and once_in("prod", prod_smoke) and once_in("prod", prod_apply) and once_in("ready", ready_sha)
        and upload_step.startswith(upload) and fetch_step.startswith(fetch_name) and fetch_out in fetch_step))
    expect("web-wiring: a word that holds a package manager's name inside it is not one", lambda: web_wiring(
        in_job("dev", apply_line, "      - name: Remake the npmrc-free Unbundled summary\n        run: echo ok\n" + apply_line)))
    for name, copy, refusal in (
        # The old shape, and every other way of installing or building in the release (CodeQL's poisonable-step).
        ("the old shape: the web job installs and builds", lambda: in_job("web", fetch_step, old_build), "the web job runs a package manager"),
        ("the web job checks out the released commit", lambda: in_job("web", "          persist-credentials: false\n      - name: The web app CI built",
            "          ref: ${{ needs.ready.outputs.sha }}\n          persist-credentials: false\n      - name: The web app CI built"),
         "names a ref"),
        ("the old shape beside the fetch", lambda: in_job("web", fetch_step, fetch_step + old_build), "the web job runs a package manager"),
        ("the web job sets up node", lambda: in_job("web", fetch_name, "      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0\n" + fetch_name),
         "the web job runs a package manager"),
        ("the web app built in the dev job", lambda: in_job("dev", apply_line,
            "      - run: corepack pnpm@12.16.1 --dir web build\n" + apply_line), "the dev job runs a package manager"),
        ("npm ci in the dev job", lambda: in_job("dev", apply_line, "      - run: npm ci --prefix web\n" + apply_line),
         "the dev job runs a package manager"),
        ("a vite build in prod", lambda: in_job("prod", prod_apply, "      - run: npx vite build\n" + prod_apply),
         "the prod job runs a package manager"),
        ("yarn in the ready job", lambda: in_job("ready", ready_sha, "      - run: yarn install\n" + ready_sha),
         "the ready job runs a package manager"),
        ("a pip install in dev", lambda: in_job("dev", apply_line, "      - run: pip install -e backend\n" + apply_line),
         "the dev job runs a package manager"),
        ("a make in prod-plan", lambda: in_job("prod-plan", "      - name: Its digest\n", "      - run: make web\n      - name: Its digest\n"),
         "the prod-plan job runs a package manager"),
        ("pnpm in the workflow's own env", lambda: workflow.replace("env:\n  AWS_REGION:", "env:\n  PNPM_HOME: /opt/pnpm\n  X: pnpm\n  AWS_REGION:", 1),
         "the workflow's own settings runs a package manager"),
        # The web job's role, token and secrets.
        ("the web job may mint a token", lambda: in_job("web", perms, perms.replace("actions: read\n", "actions: read\n      id-token: write\n")),
         "not contents: read and actions: read alone"),
        ("the web job may write to the repository", lambda: in_job("web", perms, perms.replace("contents: read", "contents: write")),
         "not contents: read and actions: read alone"),
        ("the web job cannot read CI's artifacts", lambda: in_job("web", perms, perms.replace("      actions: read\n", "")),
         "not contents: read and actions: read alone"),
        ("the web job in the dev environment", lambda: in_job("web", perms, "    environment: dev\n" + perms), "runs in an environment"),
        ("the web job reads a secret", lambda: in_job("web", shape_step, shape_step.replace(
            "        run:", "        env:\n          X: ${{ secrets.MYPAISA_ALERT_EMAIL }}\n        run:")), "reads a secret"),
        ("the web job takes AWS credentials", lambda: in_job("web", shape_step, shape_step +
            "      - uses: aws-actions/configure-aws-credentials@dc15517bef6b1d2dbba9c6871a971c61ecfbc08e # v6.3.2\n"),
         "takes AWS credentials"),
        # The fetch: one step, its exit the step's, from the run and the commit the release ships.
        ("no fetch", lambda: in_job("web", fetch_step, ""), "0 steps that fetch CI's web build"),
        ("the fetch let fail", lambda: in_job("web", fetch_last, fetch_last.replace('"\n', '" || true\n')), "lets a refusal pass"),
        ("the fetch after set +e", lambda: in_job("web", fetch_last, "          set +e\n" + fetch_last), "lets a refusal pass"),
        ("the fetch writes its own output", lambda: in_job("web", fetch_last, fetch_last + '          echo "ok=true" >> "$GITHUB_OUTPUT"\n'),
         "lets a refusal pass"),
        ("the fetch followed by '; true'", lambda: in_job("web", fetch_last, fetch_last.replace('"\n', '"; true\n')), "does not end with"),
        ("the fetch followed by a second line", lambda: in_job("web", fetch_last, fetch_last + "          echo fetched\n"), "does not end with"),
        ("the fetch skipped", lambda: in_job("web", fetch_name, fetch_name + skip), "carries an 'if:'"),
        ("the fetch in a shell without -e", lambda: in_job("web", fetch_name, fetch_name + "        shell: bash {0}\n"), "picks its own shell"),
        ("the fetch from a fixed run", lambda: in_job("web", run_id_env, '          RUN_ID: "123"\n'), "does not take RUN_ID"),
        ("the fetch of the commit that ran the workflow", lambda: in_job("web", sha_env, "          SHA: ${{ github.sha }}\n"),
         "does not take SHA"),
        ("the fetch into another folder", lambda: in_job("web", fetch_out, '--out "web/build"'), "does not unpack into"),
        # The checks run on the very files fetched, before they are passed on.
        ("no stub check on the build", lambda: in_job("web", stub, ""), "0 steps that check the build for the stub"),
        ("the stub check on another folder", lambda: in_job("web", stub, stub.replace("$RUNNER_TEMP/web-build", "web/build")),
         "0 steps that check the build for the stub"),
        ("the stub check let fail", lambda: in_job("web", stub, stub.replace('build"\n', 'build" || true\n')), "lets a failure pass"),
        ("no CSP check on the build", lambda: in_job("web", csp, ""), "0 steps that check the build's CSP"),
        ("no shape check on the build", lambda: in_job("web", shape_step, ""), "0 steps that check the build's shape"),
        ("the shape check on another folder", lambda: in_job("web", shape_step, shape_step.replace('"$RUNNER_TEMP/web-build"', "web/build")),
         "checks the shape of another folder"),
        ("the checks before the fetch", lambda: in_job("web", fetch_step + "      - name: No stub sign-in",
            "      - name: No stub sign-in").replace(shape_step, shape_step + fetch_step, 1), "checks its build before it fetches it"),
        ("the upload without the hidden folder", lambda: in_job("web", hidden, ""), "upload is not"),
        ("the upload of another folder", lambda: in_job("web", upload_path, "          path: web/build\n"), "upload is not"),
        ("the upload before the checks", lambda: in_job("web", shape_step + upload_step, upload_step + shape_step),
         "passes it on before it checks it"),
        # The dev job and prod, as before.
        ("dev does not need the web job", lambda: in_job("dev", "    needs: [ready, web]\n", "    needs: ready\n"),
         "does not need the web job"),
        ("dev downloads nothing", lambda: in_job("dev", "      - name: The web app the web job built\n        uses: actions/download-artifact@",
                                                 "      - name: The web app the web job built\n        uses: actions/cache@"),
         "0 steps that download the web build"),
        ("dev downloads another run's build", lambda: in_job("dev", download_with,
            download_with + "          run-id: ${{ github.event.workflow_run.id }}\n"), "is not this run's web-build"),
        ("dev downloads the build with an if", lambda: in_job("dev", "      - name: The web app the web job built\n",
            "      - name: The web app the web job built\n" + skip), "downloads the web build carries an 'if:'"),
        ("dev publishes nothing", lambda: in_job("dev", publish_step, ""), "0 steps that publish the web app"),
        ("dev publishes before its apply", lambda: in_job("dev", publish_step, "").replace(apply_line, publish_step + apply_line, 1),
         "other than after its apply"),
        ("dev publishes after its smoke", lambda: in_job("dev", publish_step, "").replace(
            "      - name: Roll the aliases back\n        if: failure() && steps.snapshot.outcome == 'success'\n        run: python3 scripts/release.py lambdas rollback --env dev",
            publish_step + "      - name: Roll the aliases back\n        if: failure() && steps.snapshot.outcome == 'success'\n        run: python3 scripts/release.py lambdas rollback --env dev", 1),
         "before its smoke"),
        ("dev's publish skipped", lambda: in_job("dev", publish_step, publish_step.replace("        run:", skip + "        run:")),
         "publishes the web app carries an 'if:'"),
        ("dev's publish let fail", lambda: in_job("dev", publish_run, publish_run + " || true"), "has '||'"),
        ("dev's publish piped", lambda: in_job("dev", publish_run, publish_run + " | tee web.log"), "runs more than"),
        ("dev's publish of prod's outputs", lambda: in_job("dev", publish_run, publish_run.replace("dev-outputs", "prod-outputs")),
         "does not pass"),
        ("dev's publish to prod", lambda: in_job("dev", publish_run, publish_run.replace("--env dev", "--env prod")),
         "does not start with"),
        ("dev's smoke at phase 0", lambda: in_job("dev", dev_smoke, dev_smoke.replace("phase 1", "phase 0")),
         "does not run up to phase 1"),
        ("prod's smoke at phase 1", lambda: in_job("prod", prod_smoke, prod_smoke.replace("phase 0", "phase 1")),
         "prod's smoke does not run up to phase 0"),
        ("prod publishes the web app", lambda: in_job("prod", prod_apply, publish_step.replace("--env dev", "--env prod") + prod_apply),
         "prod publishes or fetches the web app"),
        ("prod downloads the web build", lambda: in_job("prod", prod_apply,
            "      - uses: actions/download-artifact@9000827ccba6bdab643e8b6fd33ac0654aef8333 # v8.0.2\n        with:\n"
            "          name: web-build\n" + prod_apply), "prod publishes or fetches the web app"),
        ("prod-plan invalidates CloudFront", lambda: in_job("prod-plan", "      - name: Its digest\n",
            "      - run: aws cloudfront create-invalidation --distribution-id E1 --paths /\n      - name: Its digest\n"),
         "prod-plan publishes or fetches the web app"),
    ):
        expect(f"web-wiring: {name}", lambda copy=copy: web_wiring(copy()), refusal)

    # ci.yml's Web job keeps the web app on a push to main alone, built from the lockfile and checked, with no role.
    ci_build_if = ("      - name: Build the web app dev serves\n"
                   "        if: github.event_name == 'push' && github.ref == 'refs/heads/main'\n")
    ci_upload_if = ("      - if: github.event_name == 'push' && github.ref == 'refs/heads/main'\n"
                    "        uses: actions/upload-artifact@")
    ci_lines = {k: f"          {line}\n" for k, line in zip(("install", "build", "stub", "csp", "shape"), CI_WEB_BUILD, strict=True)}
    ci_header = "  web:\n    name: Web\n    runs-on: ubuntu-latest\n"
    ci_top = "permissions:\n  contents: read\n\nconcurrency:"
    ci_hidden = "          include-hidden-files: true\n"
    ci_no_files = "          if-no-files-found: error\n"
    ci_build_step = ci_text[ci_text.index(ci_build_if):ci_text.index(ci_upload_if)] if ci_build_if in ci_text and ci_upload_if in ci_text else ""
    on_push = "github.event_name == 'push' && github.ref == 'refs/heads/main'"
    expect("ci-web: ci.yml as it is", lambda: ci_web_wiring(ci_text))
    expect("ci-web: the planted copies start from the real Web job", lambda: _true(
        all(once_in("web", x, ci_text) for x in (ci_build_if, ci_upload_if, ci_hidden, ci_no_files, *ci_lines.values()))
        and ci_text.count(ci_header) == 1 and ci_text.count(ci_top) == 1 and ci_build_step.startswith(ci_build_if)))
    for name, copy, refusal in (
        ("kept on every event", lambda: in_job("web", ci_upload_if, ci_upload_if.replace(f"      - if: {on_push}\n        uses", "      - uses"), ci_text),
         "runs other than exactly on a push to main"),
        ("kept for a pull request too", lambda: in_job("web", ci_upload_if, ci_upload_if.replace(
            "refs/heads/main'\n", "refs/heads/main' || github.event_name == 'pull_request'\n"), ci_text), "runs other than exactly on a push to main"),
        ("built on every event", lambda: in_job("web", ci_build_if, "      - name: Build the web app dev serves\n", ci_text),
         "runs other than exactly on a push to main"),
        ("built on a run by hand too", lambda: in_job("web", ci_build_if, ci_build_if.replace(
            "github.event_name == 'push'", "github.event_name != 'pull_request'"), ci_text), "runs other than exactly on a push to main"),
        ("installed without the lockfile", lambda: in_job("web", ci_lines["install"], ci_lines["install"].replace(" --frozen-lockfile", ""), ci_text),
         "line by line"),
        ("built with the owner's figures flag", lambda: in_job("web", ci_lines["build"], "          MYPAISA_FIGURES=local " + ci_lines["build"].lstrip(), ci_text),
         "line by line"),
        ("the figures flag in the step's env", lambda: in_job("web", ci_build_if, ci_build_if + "        env:\n          MYPAISA_FIGURES: local\n", ci_text),
         "sets its own env"),
        ("no stub check", lambda: in_job("web", ci_lines["stub"], "", ci_text), "line by line"),
        ("no CSP check", lambda: in_job("web", ci_lines["csp"], "", ci_text), "line by line"),
        ("no shape check", lambda: in_job("web", ci_lines["shape"], "", ci_text), "line by line"),
        ("the stub check let fail", lambda: in_job("web", ci_lines["stub"], ci_lines["stub"].replace('build"\n', 'build" || true\n'), ci_text),
         "line by line"),
        ("the build may fail", lambda: in_job("web", ci_build_if, ci_build_if + "        continue-on-error: true\n", ci_text), "may fail"),
        ("the build in its own shell", lambda: in_job("web", ci_build_if, ci_build_if + "        shell: bash {0}\n", ci_text), "picks its own shell"),
        ("kept without the hidden folder", lambda: in_job("web", ci_hidden, "", ci_text), "upload of the web app is not"),
        ("an empty upload let pass", lambda: in_job("web", ci_no_files, "          if-no-files-found: warn\n", ci_text), "upload of the web app is not"),
        ("the Web job may mint a token", lambda: in_job("web", ci_header, ci_header + "    permissions:\n      contents: read\n      id-token: write\n", ci_text),
         "holds more than contents: read"),
        ("the workflow may write", lambda: ci_text.replace(ci_top, ci_top.replace("contents: read", "contents: write"), 1),
         "workflow permissions are not contents: read alone"),
        ("the Web job takes AWS credentials", lambda: in_job("web", ci_build_if,
            "      - uses: aws-actions/configure-aws-credentials@dc15517bef6b1d2dbba9c6871a971c61ecfbc08e # v6.3.2\n" + ci_build_if, ci_text),
         "credentials or a token"),
        ("the Web job in an environment", lambda: in_job("web", ci_header, ci_header + "    environment: dev\n", ci_text),
         "takes an environment"),
        ("kept before it is built", lambda: in_job("web", ci_build_step, "", ci_text).replace(
            "          retention-days: 14\n", "          retention-days: 14\n" + ci_build_step, 1), "keeps the web app before"),
        ("a second build", lambda: in_job("web", ci_build_step, ci_build_step + ci_build_step.replace(ci_build_if, "      - name: Again\n" + f"        if: {on_push}\n"), ci_text),
         "2 builds"),
        ("another job keeps web-build", lambda: in_job("images", "          name: image-digest-${{ matrix.target }}\n",
            "          name: web-build\n", ci_text), "only the web job keeps the web app"),
    ):
        expect(f"ci-web: {name}", lambda copy=copy: ci_web_wiring(copy()), refusal)


def _usage_error(argv: list[str]) -> bool:
    """main() exits 2 on argv, saying nothing to the selftest's own output."""
    saved = sys.stderr
    try:
        with open(os.devnull, "w") as quiet:
            sys.stderr = quiet
            main(argv)
    except SystemExit as exc:
        return exc.code == 2  # noqa: PLR2004
    finally:
        sys.stderr = saved
    return False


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
