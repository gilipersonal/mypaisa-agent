#!/usr/bin/env python3
"""Prove the prod guard does what ARCHITECTURE §17.1 says, that ci-plan and the agents' role read no content (§17.4),
and that the sign-in roles reach only what docs/backend/auth-design.md gives them (§4.2, §6.2, §10 B), by asking IAM's
policy simulator (MA-26, MA-25, MA-109, MA-415).

    infra/scripts/tf.sh bootstrap plan -out=bootstrap.tfplan
    infra/scripts/tf.sh dev plan -var lambda_image_digest=sha256:<64 hex> -out=dev.tfplan
    (cd infra/bootstrap && terraform show -json bootstrap.tfplan) > /tmp/bootstrap.json
    (cd infra/dev && terraform show -json dev.tfplan) > /tmp/dev.json
    python3 scripts/infra_guard_check.py /tmp/bootstrap.json /tmp/dev.json
    python3 scripts/infra_guard_check.py selftest     # offline: the plan readers refuse what they must
    python3 scripts/infra_guard_check.py image        # offline: the image functions against the Dockerfile
    python3 scripts/infra_guard_check.py ecr          # offline: the repository's lifecycle keeps the live- images
    python3 scripts/infra_guard_check.py guard        # offline: the shared-image deny and ci-image's trust, as written

It takes the policies exactly as the plans would write them. The guard and the read-only denies are paired with an
allow-everything policy (those roles carry AdministratorAccess or ReadOnlyAccess); the owner's user is simulated on its
own policy alone; the local api's role and the broker triggers on their inline policies inside dev's permissions
boundary, and an allow-everything role inside that boundary for every other role dev's stack makes, as IAM would
evaluate them. Every case must come out as listed, or it exits 1: a guard that lets the
developer read a prod secret, or refuses Arun's put, fails here; so does a ci-plan or agent role that can read a
parameter's value, an object but its two plan states, or a record; a local api role that can reach dev's pool, a table
or prod; or a trigger that can read another pool's key. It needs AWS credentials for iam:SimulateCustomPolicy, which
reads nothing in the account.

Before dev's first apply the laptop's pool has no ARN yet, so the local api's policy is unknown in the plan. It is then
rebuilt from its policy document's planned arguments, and the one unknown value, which the plan's configuration must
show refers to the laptop's pool and nothing else, stands in as that pool's ARN. Any other unknown is refused. The
broker triggers' and the owner's documents are written out in full, so the plan always shows them whole.

Besides the simulator it checks what the plans say outright: no password or access key for the owner in Terraform, the
owner-only MFA trust of the agents' and the admin roles (the admin's with MFA entered in the last hour), their session
limits and policies, the local api's trust in the developer role alone, dev's boundary on every sign-in role, the
managed policies each sign-in role carries and nothing more, no group and no attached policy for the owner, no
inline_policy or managed_policy_arns on any role, the agents' lock on dev's lock files alone, mypaisa-ci-image's trust
in main and the dev environment alone with its one push policy, and no OpenTelemetry wrapper on an image function while
the image has none (MA-109's review, R1-a2, R1-f1, R2-a2, R2-f3). The simulator reads inline policies only; those
checks hold the rest.

It prints only its own descriptions of each check and case, never a value read from a plan (CodeQL's
py/clear-text-logging-sensitive-data on PR #214): a password or key Terraform would make is named by the check that
finds it, not shown, and a case the simulator refuses or does not answer is named by its placeholder text (R2-a6).

`image` reads infra/modules/ and the Dockerfile, with no plan and no credentials, and refuses an image function that
names a handler the Dockerfile's import check does not import, or that sets the wrapper or an OTEL_ setting while the
Dockerfile's lambda target has no /opt/otel-instrument (review R1-f1 of MA-109: the runtime's bootstrap exits 127 on a
wrapper that is not there). The Dockerfile is read as Docker reads it (R2-f1): the wrapper is there only when a COPY,
ADD or RUN in the lambda stage, or a stage it is built FROM, puts a file at that path, outside a shell's quotes, and no
later RUN in that chain removes or moves it (refused, R3-a8); an ENV that sets the wrapper in a stage without the file
is refused; imports are read from RUN instructions alone, never a comment, and only in the stages the lambda target is
built from (its FROM chain, COPY --from, RUN --mount from=); an import check that can swallow its own failure is
refused (R3-a7).

`ecr` reads infra/bootstrap/ecr.tf, comments out, and requires the lifecycle rule that keeps the live- images to come
before every other rule that can select a tagged image, counting at least fifty images (R1-a1, R2-a1). Its rules must
be literal lists of rules and the one for form it reads, alone or in concat(); a local, a variable or any other function
is refused (R3-a6).

`guard` reads infra/bootstrap/prod_guard.tf and ecr.tf, comments out, with no plan and no credentials (R3-a2): the
guard_common deny on the shared repository puts, deletes and changes no policy, unconditionally, and reaches both guards
unoverridden; ci_image_trust admits main and the dev environment alone, by StringEquals, for GitHub's audience. An
action list or a subject list built from a reference it cannot read is refused.
scripts/infra_gates.sh runs the selftest, `image`, `ecr` and `guard`.
"""

from __future__ import annotations

import contextlib
import fnmatch
import io
import itertools
import json
import re
import subprocess
import sys
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Any

ALLOW_ALL = {"Version": "2012-10-17", "Statement": [{"Effect": "Allow", "Action": "*", "Resource": "*"}]}
ALLOWED, EXPLICIT, IMPLICIT = "allowed", "explicitDeny", "implicitDeny"

REPO = Path(__file__).resolve().parent.parent
OWNER_USER = "mypaisa-owner"
OWNER_POLICY = "mypaisa-bootstrap-owner"
LOCAL_API_ROLE = "mypaisa-dev-local-api"
TRIGGER_ROLES = {"dev": "mypaisa-dev-auth", "local": "mypaisa-dev-auth-local"}
POOL_REFERENCE = 'aws_cognito_user_pool.users["{key}"].arn'

# What auth_lambda.tf attaches to each trigger role: X-Ray's write alone. Not AWSLambdaBasicExecutionRole, whose logs
# grant is every log group in the account (each trigger writes only its own, inline), nor Application Signals while
# the image carries no OpenTelemetry wrapper (review R2-f6 of MA-109).
TRIGGER_MANAGED = frozenset({"arn:aws:iam::aws:policy/AWSXRayDaemonWriteAccess"})

# The OpenTelemetry layer's wrapper, and what an image function may not set while the image does not carry it.
OTEL_WRAPPER = "/opt/otel-instrument"
OTEL_SETTINGS = re.compile(r"AWS_LAMBDA_EXEC_WRAPPER|OTEL_|otel_environment")
# The image functions run the Dockerfile's lambda target (MA-237): the wrapper must be put in that stage or one it is
# built FROM (review R2-f1 of MA-109).
LAMBDA_TARGET = "lambda"

AGENT_ROLE = "mypaisa-dev-agent-readonly"
AGENT_LOCK_POLICY = "mypaisa-bootstrap-agent-readonly-lock"
CI_IMAGE_ROLE = "mypaisa-ci-image"
CI_IMAGE_POLICY = "mypaisa-bootstrap-ci-image-push"
GITHUB_AUD = "token.actions.githubusercontent.com:aud"
GITHUB_SUB = "token.actions.githubusercontent.com:sub"
ECR_FILE = "infra/bootstrap/ecr.tf"
LIVE_PREFIX = "live-"
LIVE_KEEP_AT_LEAST = 50

# The checks' own words (the selftest names each failure it expects by them).
NO_STORED_SIGN_IN = "no password or access key for any user in Terraform"
OWNER_ONE_POLICY = f"{OWNER_USER} has one inline policy, {OWNER_POLICY}"
OWNER_NOTHING_ATTACHED = f"{OWNER_USER} is in no group and no managed policy is attached to it"
NO_GROUPS = "neither plan makes an IAM group, a group's policy or a group's members"
NO_ROLE_SIDE_POLICIES = "no role in either plan sets inline_policy or managed_policy_arns"
AGENT_LOCK = f"{AGENT_ROLE} takes the state lock under mypaisa-agent/dev/ alone, never prod's"
CI_IMAGE_TRUST = (
    f"{CI_IMAGE_ROLE} trusts GitHub for main and the dev environment alone, by exact subject, the two ci-dev-deploy "
    f"trusts"
)
CI_IMAGE_POLICIES = f"{CI_IMAGE_ROLE} carries one inline policy, {CI_IMAGE_POLICY}, and no managed policy"
TRIGGERS_ARE_IMAGES = "dev's plan runs each broker trigger from the lambda image"
NO_WRAPPER_WITHOUT_LAYER = (
    f"no image function in dev's plan sets AWS_LAMBDA_EXEC_WRAPPER or an OTEL_ setting while the Dockerfile has no "
    f"{OTEL_WRAPPER}"
)
DOCKERFILE_ENV_WRAPPER = (
    f"the Dockerfile sets AWS_LAMBDA_EXEC_WRAPPER only in a stage that puts a file at {OTEL_WRAPPER}"
)
TRIGGER_MANAGED_LABEL = "{role} carries AWSXRayDaemonWriteAccess, no other managed policy"
ECR_LIVE_ONE = f"one lifecycle rule selects the tagged {LIVE_PREFIX} images"
ECR_LIVE_FIRST = f"the {LIVE_PREFIX} rule's rulePriority is lower than every other rule that can select a tagged image"
ECR_LIVE_COUNTS = f"the {LIVE_PREFIX} rule counts images (imageCountMoreThan), never their age"
ECR_LIVE_KEEPS = f"the {LIVE_PREFIX} rule keeps at least {LIVE_KEEP_AT_LEAST} images"
LOCAL_API_NO_MANAGED = f"{LOCAL_API_ROLE} carries no managed policy"
ADMIN_FRESH_MFA = f"mypaisa-admin trusts {OWNER_USER} alone, with MFA entered in the last hour"

# What `guard` reads offline (review R3-a2 of MA-109): the deny every guarded principal shares on the image repository,
# and ci-image's trust, each as the Terraform writes it.
GUARD_FILE = "infra/bootstrap/prod_guard.tf"
GUARD_SID = "DenyRemovingTheSharedImages"
GUARD_ECR_ACTIONS = frozenset({
    "ecr:BatchDeleteImage", "ecr:DeleteRepository", "ecr:DeleteRepositoryPolicy", "ecr:SetRepositoryPolicy",
    "ecr:PutLifecyclePolicy", "ecr:DeleteLifecyclePolicy", "ecr:PutImageTagMutability", "ecr:PutImage",
})  # fmt: skip
GUARD_ECR_REPOSITORY = "arn:aws:ecr:*:${local.account_id}:repository/mypaisa"
GUARD_COMMON_JSON = "[data.aws_iam_policy_document.guard_common.json]"
CI_IMAGE_SUBJECTS = ("${local.repo_subject}:environment:dev", "${local.repo_subject}:ref:refs/heads/main")
GUARD_DENIES_PUT = (
    f"guard_common's {GUARD_SID} denies ecr:PutImage, the deletes and the policy changes on the mypaisa repository, "
    f"with no condition"
)
GUARD_COMMON_WHOLE = (
    "guard_developer and guard_dev take guard_common whole, and nothing in prod_guard.tf overrides its statements"
)
CI_IMAGE_TRUST_WRITTEN = (
    f"ci_image_trust admits main and the dev environment alone, by StringEquals, for the audience sts.amazonaws.com, "
    f"and {CI_IMAGE_ROLE} takes it"
)


class Refused(Exception):
    """A plan the check cannot read as it must: the check fails, never skips (lesson 12)."""


# --- Reading the plans ------------------------------------------------------------------------------------------------


def walk(module: dict) -> Iterator[dict]:
    yield from module.get("resources", [])
    for child in module.get("child_modules", []):
        yield from walk(child)


def planned(plan: dict) -> list[dict]:
    return list(walk(plan.get("planned_values", {}).get("root_module", {})))


def changes(plan: dict) -> dict[str, dict]:
    return {rc["address"]: rc for rc in plan.get("resource_changes", [])}


def guard_policies(plan: dict) -> dict[str, str]:
    """The guard and read-only documents, by role, from the bootstrap plan's planned values."""
    names = {
        "mypaisa-bootstrap-developer-guard": "developer",
        "mypaisa-bootstrap-ci-dev-guard": "ci-dev-deploy",
        "mypaisa-bootstrap-ci-plan-no-contents": "ci-plan",
        "mypaisa-bootstrap-agent-readonly-no-contents": "agent-readonly",
    }
    found: dict[str, str] = {}
    for res in planned(plan):
        if res["type"] == "aws_iam_role_policy" and res["values"].get("name") in names:
            found[names[res["values"]["name"]]] = res["values"]["policy"]
    missing = set(names.values()) - found.keys()
    if missing:
        raise Refused(f"the bootstrap plan has no policy for {sorted(missing)}")
    return found


def one(plan: dict, rtype: str, **match: Any) -> dict:
    hits = [r for r in planned(plan) if r["type"] == rtype and all(r["values"].get(k) == v for k, v in match.items())]
    if len(hits) != 1:
        raise Refused(f"the plan has {len(hits)} {rtype} with {match}, not one")
    return hits[0]


def account_of(policy: str) -> str:
    for stmt in json.loads(policy)["Statement"]:
        for arn in stmt.get("Resource", []) if isinstance(stmt.get("Resource"), list) else [stmt.get("Resource", "")]:
            parts = arn.split(":")
            if len(parts) > 4 and parts[4].isdigit():
                return parts[4]
    raise Refused("no account id in the guard policy")


def boundary_policy(bootstrap: dict) -> str:
    return one(bootstrap, "aws_iam_policy", name="mypaisa-dev-boundary")["values"]["policy"]


def config_resource(plan: dict, address: str) -> dict:
    """The configuration block of a resource, from its address: module.a.data.t.n[k] -> module a, data.t.n."""
    found = re.fullmatch(r"((?:module\.[\w-]+(?:\[[^\]]*\])?\.)*)(.+?)(\[[^\]]*\])?", address)
    if not found:
        raise Refused(f"cannot read the address {address}")
    module = plan.get("configuration", {}).get("root_module", {})
    for call in re.findall(r"module\.([\w-]+)", found.group(1)):
        module = module.get("module_calls", {}).get(call, {}).get("module", {})
    for res in module.get("resources", []):
        if res.get("address") == found.group(2):
            return res
    raise Refused(f"the plan's configuration has no {address}")


def unknown_leaves(value: Any, path: str = "") -> Iterator[str]:
    if value is True:
        yield path
    elif isinstance(value, dict):
        for k, v in value.items():
            yield from unknown_leaves(v, f"{path}.{k}" if path else k)
    elif isinstance(value, list):
        for i, v in enumerate(value):
            yield from unknown_leaves(v, f"{path}[{i}]")


def rebuild_document(plan: dict, data_address: str, stand_ins: dict[str, str]) -> str:
    """A policy document the plan cannot render yet, from its planned arguments. Each unknown must be a resource whose
    expression refers to exactly one of the stand-ins (a pool's ARN), and it becomes that stand-in; anything else
    unknown, a principal in an identity policy, or a document that is not planned to be read is refused."""
    rc = changes(plan).get(data_address)
    if rc is None or rc["change"].get("actions") != ["read"]:
        raise Refused(f"{data_address} is not read at apply in the plan, so its document cannot be rebuilt")
    after, unknown = rc["change"]["after"], rc["change"].get("after_unknown", {})
    expressions = config_resource(plan, data_address).get("expressions", {}).get("statement", [])
    statements = []
    st_unknowns = unknown.get("statement")
    if st_unknowns is True:
        raise Refused(f"{data_address} has unknown statements: only a resource may stand in")
    for i, st in enumerate(after.get("statement") or []):
        st_unknown = st_unknowns[i] if isinstance(st_unknowns, list) and i < len(st_unknowns) else {}
        stray = [p for p in unknown_leaves(st_unknown) if not re.fullmatch(r"resources(\[\d+\])?", p)]
        if stray:
            raise Refused(f"{data_address} statement {i} has unknown {stray}: only a resource may stand in")
        if st.get("principals") or st.get("not_principals"):
            raise Refused(f"{data_address} statement {i} names a principal; an identity policy names none")
        # A set with an unknown element is written with null in its place; a wholly unknown one, as one unknown.
        resources = [None] if st_unknown.get("resources") is True else list(st.get("resources") or [])
        if any(r is None for r in resources):
            refs = expressions[i].get("resources", {}).get("references", []) if i < len(expressions) else []
            meant = [stand_ins[r] for r in refs if r in stand_ins]
            if len(meant) != 1 or resources.count(None) != 1:
                raise Refused(
                    f"{data_address} statement {i}: {resources.count(None)} unknown resource(s) referring to {refs}; "
                    f"the check stands in for exactly one of {sorted(stand_ins)}"
                )
            resources = [meant[0] if r is None else r for r in resources]
        out: dict[str, Any] = {"Effect": st.get("effect") or "Allow"}
        if st.get("sid"):
            out["Sid"] = st["sid"]
        if st.get("actions"):
            out["Action"] = sorted(st["actions"])
        if st.get("not_actions"):
            out["NotAction"] = sorted(st["not_actions"])
        if resources:
            out["Resource"] = sorted(resources)
        if st.get("not_resources"):
            out["NotResource"] = sorted(st["not_resources"])
        conditions: dict[str, dict[str, list[str]]] = {}
        for c in st.get("condition") or []:
            conditions.setdefault(c["test"], {})[c["variable"]] = list(c["values"])
        if conditions:
            out["Condition"] = conditions
        statements.append(out)
    if not statements:
        raise Refused(f"{data_address} has no statement")
    return json.dumps({"Version": "2012-10-17", "Statement": statements})


def role_policies(plan: dict, role: str, stand_ins: dict[str, str]) -> list[str]:
    """Every inline policy of one role, as the plan would write it, rebuilt where it is not known yet. Its document is
    data.aws_iam_policy_document.<the same name and key> in the same module (modules/mypaisa's convention)."""
    found = []
    for res in planned(plan):
        if res["type"] != "aws_iam_role_policy" or res["values"].get("role") != role:
            continue
        if isinstance(res["values"].get("policy"), str):
            found.append(res["values"]["policy"])
        else:
            document = re.sub(r"(^|\.)aws_iam_role_policy\.", r"\1data.aws_iam_policy_document.", res["address"])
            found.append(rebuild_document(plan, document, stand_ins))
    if not found:
        raise Refused(f"the dev plan gives {role} no inline policy")
    return found


def pool_arn(plan: dict, key: str, stand_in: str) -> str:
    """A pool's ARN, or its stand-in while the plan does not know it (before dev's first apply)."""
    for res in planned(plan):
        if res["type"] == "aws_cognito_user_pool" and res["values"].get("name") == f"mypaisa-{key}-users":
            return res["values"].get("arn") or stand_in
    raise Refused(f"the dev plan makes no pool mypaisa-{key}-users")


# --- What the plans say outright --------------------------------------------------------------------------------------


def trust_is(policy: str, principal: str, mfa: bool, fresh_mfa: bool = False) -> bool:
    """One statement: AssumeRole for that principal alone, with MFA, and with an MFA code entered in the last hour too
    when `fresh_mfa`; nothing else."""
    doc = json.loads(policy)
    stmts = doc["Statement"] if isinstance(doc["Statement"], list) else [doc["Statement"]]
    if len(stmts) != 1:
        return False
    st = stmts[0]
    actions = st.get("Action") if isinstance(st.get("Action"), list) else [st.get("Action")]
    want_condition: dict[str, dict[str, str]] | None = None
    if mfa:
        want_condition = {"Bool": {"aws:MultiFactorAuthPresent": "true"}}
        if fresh_mfa:
            want_condition["NumericLessThan"] = {"aws:MultiFactorAuthAge": "3600"}
    return (
        st.get("Effect") == "Allow"
        and actions == ["sts:AssumeRole"]
        and st.get("Principal") == {"AWS": principal}
        and st.get("Condition") == want_condition
    )


def sign_in_resources(plan: dict) -> list[str]:
    """A user's password or access key made by Terraform, which would put it in state (MA-415: none). The addresses are
    for the caller to count; nothing prints them, since an address may be named after what it holds."""
    return [r["address"] for r in planned(plan) if r["type"] in ("aws_iam_user_login_profile", "aws_iam_access_key")]


def managed_on(plans: tuple[dict, ...], role: str) -> set[str]:
    """Every managed policy attached to a role in the plans: by aws_iam_role_policy_attachment, or by the exclusive
    aws_iam_policy_attachment that names the role among its roles."""
    found: set[str] = set()
    for plan in plans:
        for r in planned(plan):
            values = r["values"]
            if r["type"] == "aws_iam_role_policy_attachment" and values.get("role") == role:
                found.add(str(values.get("policy_arn")))
            elif r["type"] == "aws_iam_policy_attachment" and role in (values.get("roles") or []):
                found.add(str(values.get("policy_arn")))
    return found


def names_owner(resource: dict) -> bool:
    """A resource that attaches something to the owner or puts it in a group."""
    values = resource["values"]
    if resource["type"] in ("aws_iam_user_policy_attachment", "aws_iam_user_group_membership"):
        return values.get("user") == OWNER_USER
    if resource["type"] in ("aws_iam_policy_attachment", "aws_iam_group_membership"):
        return OWNER_USER in (values.get("users") or [])
    return False


def config_roles(module: dict) -> Iterator[dict]:
    """Every aws_iam_role block in a plan's configuration, the module calls' included."""
    for res in module.get("resources", []):
        if res.get("type") == "aws_iam_role":
            yield res
    for call in module.get("module_calls", {}).values():
        yield from config_roles(call.get("module", {}))


def as_list(value: Any) -> list:
    return value if isinstance(value, list) else [value]


def github_subjects(policy: Any) -> frozenset[str] | None:
    """The subjects a GitHub OIDC trust admits, or None unless it is one statement that allows
    sts:AssumeRoleWithWebIdentity to GitHub's provider alone, for the audience sts.amazonaws.com alone, with its
    subjects matched by StringEquals and nothing else in its condition."""
    if not isinstance(policy, str):
        return None
    stmts = as_list(json.loads(policy).get("Statement"))
    if len(stmts) != 1 or not isinstance(stmts[0], dict):
        return None
    st = stmts[0]
    principal = st.get("Principal")
    federated = as_list(principal.get("Federated")) if isinstance(principal, dict) else []
    condition = st.get("Condition") or {}
    equals = condition.get("StringEquals") or {}
    if (
        set(st) - {"Sid", "Effect", "Action", "Principal", "Condition"}
        or st.get("Effect") != "Allow"
        or as_list(st.get("Action")) != ["sts:AssumeRoleWithWebIdentity"]
        or list(principal or {}) != ["Federated"]
        or len(federated) != 1
        or not str(federated[0]).endswith(":oidc-provider/token.actions.githubusercontent.com")
        or list(condition) != ["StringEquals"]
        or set(equals) != {GITHUB_AUD, GITHUB_SUB}
        or as_list(equals[GITHUB_AUD]) != ["sts.amazonaws.com"]
    ):
        return None
    return frozenset(str(s) for s in as_list(equals[GITHUB_SUB]))


def ci_image_trusted_as_meant(image: frozenset[str] | None, deploy: frozenset[str] | None) -> bool:
    """ci-image's subjects are exactly main's and the dev environment's of this repository, the two ci-dev-deploy
    trusts, with no wildcard (review R2-a2 of MA-109)."""
    main = ":ref:refs/heads/main"
    if image is None or deploy is None or image != deploy:
        return False
    repo = [s.removesuffix(main) for s in image if s.endswith(main)]
    return (
        len(repo) == 1
        and repo[0].startswith("repo:")
        and not any(c in repo[0] for c in "*?")
        and image == {f"{repo[0]}{main}", f"{repo[0]}:environment:dev"}
    )


def dev_lock_only(policy: Any) -> bool:
    """One statement: put and remove the lock files under mypaisa-agent/dev/ of one bucket, and nothing else (review
    R2-f3 of MA-109)."""
    if not isinstance(policy, str):
        return False
    stmts = as_list(json.loads(policy).get("Statement"))
    if len(stmts) != 1 or not isinstance(stmts[0], dict):
        return False
    st = stmts[0]
    resources = as_list(st.get("Resource"))
    dev_locks = r"arn:aws:s3:::[a-z0-9][a-z0-9.-]*/mypaisa-agent/dev/\*\.tflock"
    return (
        not set(st) - {"Sid", "Effect", "Action", "Resource"}
        and st.get("Effect") == "Allow"
        and sorted(as_list(st.get("Action"))) == ["s3:DeleteObject", "s3:PutObject"]
        and len(resources) == 1
        and re.fullmatch(dev_locks, str(resources[0])) is not None
    )


def static_checks(bootstrap: dict, dev: dict, acct: str, dockerfile: str) -> list[tuple[bool, str]]:
    """Each check as (held, its own description). A description names the check alone, never a value from a plan."""
    owner = f"arn:aws:iam::{acct}:user/{OWNER_USER}"
    developer = f"arn:aws:iam::{acct}:role/mypaisa-dev-developer"
    boundary = f"arn:aws:iam::{acct}:policy/mypaisa-dev-boundary"
    plans = (bootstrap, dev)
    out: list[tuple[bool, str]] = []
    out.append((not sign_in_resources(bootstrap) and not sign_in_resources(dev), NO_STORED_SIGN_IN))
    one(bootstrap, "aws_iam_user", name=OWNER_USER)
    for name, session, managed in (
        ("mypaisa-admin", 3600, "arn:aws:iam::aws:policy/AdministratorAccess"),
        ("mypaisa-dev-agent-readonly", 14400, "arn:aws:iam::aws:policy/ReadOnlyAccess"),
    ):
        role = one(bootstrap, "aws_iam_role", name=name)["values"]
        if name == "mypaisa-admin":
            out.append((trust_is(role["assume_role_policy"], owner, mfa=True, fresh_mfa=True), ADMIN_FRESH_MFA))
        else:
            out.append((trust_is(role["assume_role_policy"], owner, mfa=True), f"{name} trusts {OWNER_USER} alone, with MFA"))
        out.append((role.get("max_session_duration") == session, f"{name} sessions last {session} s at most"))
        out.append((managed_on(plans, name) == {managed}, f"{name} carries {managed.rsplit('/', 1)[1]} and no other managed policy"))  # noqa: E501
    dev_role = one(bootstrap, "aws_iam_role", name="mypaisa-dev-developer")["values"]
    out.append((dev_role.get("max_session_duration") == 14400, "mypaisa-dev-developer sessions last 14400 s at most"))
    local = one(dev, "aws_iam_role", name=LOCAL_API_ROLE)["values"]
    trusted = trust_is(local["assume_role_policy"], developer, mfa=False)
    out.append((trusted, f"{LOCAL_API_ROLE} trusts the developer role alone"))
    for name in (LOCAL_API_ROLE, *TRIGGER_ROLES.values()):
        role = one(dev, "aws_iam_role", name=name)["values"]
        out.append((role.get("permissions_boundary") == boundary, f"{name} carries dev's boundary"))

    # What the simulator cannot see, since it reads inline policies only (review R1-a2 of MA-109).
    for name in TRIGGER_ROLES.values():
        out.append((managed_on(plans, name) == TRIGGER_MANAGED, TRIGGER_MANAGED_LABEL.format(role=name)))
    out.append((not managed_on(plans, LOCAL_API_ROLE), LOCAL_API_NO_MANAGED))
    owner_policies = [r for p in plans for r in planned(p) if r["type"] == "aws_iam_user_policy" and r["values"].get("user") == OWNER_USER]  # noqa: E501
    out.append((len(owner_policies) == 1 and owner_policies[0]["values"].get("name") == OWNER_POLICY, OWNER_ONE_POLICY))
    out.append((not any(names_owner(r) for p in plans for r in planned(p)), OWNER_NOTHING_ATTACHED))
    groups = [r for p in plans for r in planned(p) if r["type"].startswith("aws_iam_group") or r["type"] == "aws_iam_user_group_membership"]  # noqa: E501
    out.append((not groups, NO_GROUPS))
    side = [
        res
        for p in plans
        for res in config_roles(p.get("configuration", {}).get("root_module", {}))
        if {"inline_policy", "managed_policy_arns"} & set(res.get("expressions", {}))
    ]
    out.append((not side, NO_ROLE_SIDE_POLICIES))
    agent_locks = [
        r["values"] for r in planned(bootstrap)
        if r["type"] == "aws_iam_role_policy" and r["values"].get("name") == AGENT_LOCK_POLICY
    ]  # fmt: skip
    agent_lock_held = len(agent_locks) == 1 and agent_locks[0].get("role") == AGENT_ROLE
    out.append((agent_lock_held and dev_lock_only(agent_locks[0].get("policy")), AGENT_LOCK))

    # The one role that puts an image (review R2-a2 of MA-109): assumable from main and the dev environment, the
    # release's keep step, and nowhere else; and pushing to the one repository alone (the simulator's cases).
    def trust_of(name: str) -> frozenset[str] | None:
        return github_subjects(one(bootstrap, "aws_iam_role", name=name)["values"].get("assume_role_policy"))

    image_trust, deploy_trust = trust_of(CI_IMAGE_ROLE), trust_of("mypaisa-ci-dev-deploy")
    out.append((ci_image_trusted_as_meant(image_trust, deploy_trust), CI_IMAGE_TRUST))
    image_inline = [r["values"].get("name") for p in plans for r in planned(p) if r["type"] == "aws_iam_role_policy" and r["values"].get("role") == CI_IMAGE_ROLE]  # noqa: E501
    out.append((image_inline == [CI_IMAGE_POLICY] and not managed_on(plans, CI_IMAGE_ROLE), CI_IMAGE_POLICIES))

    # The image functions against the image (review R1-f1 of MA-109): no wrapper the image does not carry.
    functions = [r["values"] for r in planned(dev) if r["type"] == "aws_lambda_function"]
    images = [f for f in functions if f.get("package_type") == "Image"]
    triggers = {f.get("function_name") for f in images}
    out.append((bool(images) and set(TRIGGER_ROLES.values()) <= triggers, TRIGGERS_ARE_IMAGES))
    wrapped = [
        f for f in images
        for env in f.get("environment") or [{}]
        if any(OTEL_SETTINGS.search(str(name)) for name in (env or {}).get("variables") or {})
    ]  # fmt: skip
    out.append((dockerfile_has_wrapper(dockerfile) or not wrapped, NO_WRAPPER_WITHOUT_LAYER))
    return out


def report(statics: list[tuple[bool, str]]) -> int:
    """Print each check's own description and whether it held; the number that did not."""
    wrong = 0
    for held, label in statics:
        wrong += not held
        print(("ok    " if held else "WRONG ") + label)
    return wrong


# --- The image functions against the Dockerfile, offline (review R1-f1 of MA-109) -----------------------------------


_CLOSERS = {"(": ")", "[": "]", "{": "}"}


def string_end(text: str, i: int) -> int:
    """The index of the quote that closes the HCL string opening at text[i]: a backslash escapes the next character,
    and a ${...} or %{...} template is read through, any string inside it too. A string that runs past its line or
    never closes is refused."""
    j = i + 1
    while j < len(text):
        ch = text[j]
        if ch == "\\":
            j += 2
        elif ch == '"':
            return j
        elif ch == "\n":
            break
        elif text.startswith(("$${", "%%{"), j):
            j += 3
        elif text.startswith(("${", "%{"), j):
            j = hcl_close(text, j + 1) + 1
        else:
            j += 1
    raise Refused("a string never closes on its line")


def hcl_close(text: str, i: int) -> int:
    """The index of the bracket that closes the one at text[i], strings and nested brackets of every kind respected."""
    stack: list[str] = []
    j = i
    while j < len(text):
        ch = text[j]
        if ch == '"':
            j = string_end(text, j)
        elif ch in _CLOSERS:
            stack.append(_CLOSERS[ch])
        elif ch in ")]}":
            if not stack or stack.pop() != ch:
                raise Refused(f"a {ch} closes what it did not open")
            if not stack:
                return j
        j += 1
    raise Refused(f"a {text[i]} never closes")


def strip_hcl_comments(text: str) -> str:
    """HCL with its # and // comments taken out, strings read as HCL reads them (an escaped quote does not end one, a
    template is read through) and a heredoc's lines kept as they are; a /* block */ comment, a string that never closes
    on its line, or a heredoc that never ends is refused, never skipped."""
    lines: list[str] = []
    heredoc = ""
    for number, line in enumerate(text.splitlines(), 1):
        if heredoc:
            lines.append(line)
            heredoc = "" if line.strip() == heredoc else heredoc
            continue
        i, cut = 0, len(line)
        while i < len(line):
            if line[i] == '"':
                try:
                    i = string_end(line, i) + 1
                except Refused as exc:
                    raise Refused(f"line {number}: {exc}") from None
                continue
            if line.startswith("/*", i):
                raise Refused(f"line {number} opens a /* */ comment, which this reader does not take")
            if line[i] == "#" or line.startswith("//", i):
                cut = i
                break
            opens = re.match(r"<<-?([A-Za-z_]\w*)\s*$", line[i:])
            if opens:
                heredoc = opens.group(1)
                break
            i += 1
        lines.append(line[:cut])
    if heredoc:
        raise Refused(f"a heredoc never ends with {heredoc}")
    return "\n".join(lines)


def resource_blocks(text: str, rtype: str) -> list[tuple[str, str]]:
    """Each block of one resource type in a Terraform file, comments out: (its name, its body)."""
    text = strip_hcl_comments(text)
    found = []
    for m in re.finditer(rf'resource\s+"{rtype}"\s+"([\w-]+)"\s*\{{', text):
        depth, i = 1, m.end()
        while i < len(text) and depth:
            depth += {"{": 1, "}": -1}.get(text[i], 0)
            i += 1
        if depth:
            raise Refused(f"{rtype}.{m.group(1)} never closes")
        found.append((m.group(1), text[m.end() : i - 1]))
    return found


def lambda_blocks(text: str) -> list[tuple[str, str]]:
    """Each aws_lambda_function block of a Terraform file, comments out: (its name, its body)."""
    return resource_blocks(text, "aws_lambda_function")


# --- The Dockerfile, read as Docker reads it (review R2-f1 of MA-109) -------------------------------------------------

DOCKER_INSTRUCTIONS = frozenset({
    "ADD", "ARG", "CMD", "COPY", "ENTRYPOINT", "ENV", "EXPOSE", "FROM", "HEALTHCHECK", "LABEL", "MAINTAINER", "ONBUILD",
    "RUN", "SHELL", "STOPSIGNAL", "USER", "VOLUME", "WORKDIR",
})  # fmt: skip

# How a RUN puts a file at the wrapper's path: the last argument of cp, mv, install or ln; curl's or wget's output; a
# redirect. A RUN that only reads, tests or runs the path does not put it there.
_WRAPPER = re.escape(OTEL_WRAPPER)
WRAPPER_WRITES = (
    re.compile(rf"(?:^|[;&|(])\s*(?:cp|mv|install|ln)\s[^;&|]*?\s{_WRAPPER}(?=\s*(?:$|[;&|)]))"),
    re.compile(rf"(?:^|\s)(?:-o|-O|--output|--output-document)(?:=|\s+){_WRAPPER}(?=\s|$|[;&|)])"),
    re.compile(rf">>?\s*{_WRAPPER}(?=\s|$|[;&|)])"),
)


def dockerfile_instructions(dockerfile: str) -> list[tuple[str, str]]:
    """Each instruction as (its keyword, its arguments), as Docker reads it: a comment line is dropped, inside a
    continued instruction too, and a line ending in a backslash is joined to the next. A directive that changes the
    escape character, a heredoc, a line that starts no instruction, or a file that ends mid-instruction is refused,
    never read past (lesson 12)."""
    out: list[tuple[str, str]] = []
    pending, started = "", 0
    for number, raw in enumerate(dockerfile.splitlines(), 1):
        line = raw.strip()
        if line.startswith("#"):
            if not out and not pending and re.match(r"#\s*escape\s*=", line, re.IGNORECASE):
                raise Refused(f"Dockerfile line {number} changes the escape character, which this reader does not take")
            continue
        if not line:
            continue
        started = started if pending else number
        continued = line.endswith("\\")
        pending = f"{pending} {line[:-1].strip() if continued else line}".strip()
        if continued:
            continue
        keyword, _, args = pending.partition(" ")
        keyword, args, pending = keyword.upper(), args.strip(), ""
        if keyword not in DOCKER_INSTRUCTIONS:
            raise Refused(f"Dockerfile line {started} starts no instruction this reader knows")
        if keyword in ("RUN", "COPY", "ADD") and re.search(r"<<-?\s*['\"]?[A-Za-z_]", args):
            raise Refused(f"Dockerfile line {started} holds a heredoc, which this reader does not take")
        out.append((keyword, args))
    if pending:
        raise Refused(f"the Dockerfile ends inside the instruction that starts on line {started}")
    return out


def dockerfile_stages(dockerfile: str) -> list[tuple[str, str, list[tuple[str, str]]]]:
    """Each build stage as (its name, or its number when it has none; the image or stage it is FROM; its instructions),
    names lowercased as Docker matches them."""
    stages: list[tuple[str, str, list[tuple[str, str]]]] = []
    for keyword, args in dockerfile_instructions(dockerfile):
        if keyword == "FROM":
            words = [w for w in args.split() if not w.startswith("--")]
            if len(words) == 3 and words[1].upper() == "AS":  # noqa: PLR2004
                name = words[2].lower()
            elif len(words) == 1:
                name = str(len(stages))
            else:
                raise Refused("a FROM line this reader does not take")
            stages.append((name, words[0].lower(), []))
        elif stages:
            stages[-1][2].append((keyword, args))
        elif keyword != "ARG":
            raise Refused(f"the Dockerfile has {keyword} before its first FROM")
    return stages


def stage_chain(stages: list[tuple[str, str, list[tuple[str, str]]]], target: str) -> list[tuple[str, str]]:
    """The instructions that build one stage's image, in the order Docker runs them: those of the first stage it is
    built FROM, then each stage on to its own."""
    by_name = {name: (base, instructions) for name, base, instructions in stages}
    if target not in by_name:
        raise Refused(f"the Dockerfile has no {target} stage")
    walked: list[list[tuple[str, str]]] = []
    seen: set[str] = set()
    while target in by_name and target not in seen:
        seen.add(target)
        target, instructions = by_name[target]
        walked.append(instructions)
    return [instruction for instructions in reversed(walked) for instruction in instructions]


def stages_reached(stages: list[tuple[str, str, list[tuple[str, str]]]], target: str) -> set[str]:
    """Every stage BuildKit builds for one target: the target, each stage it is built FROM, and each stage a COPY
    --from= or a RUN --mount=...,from=... of a reached stage names, by its name or its number (review R3-a7 of MA-109).
    A stage nothing reaches is never built, so nothing it runs checks the target's image."""
    by_name = {name: (base, instructions) for name, base, instructions in stages}
    numbered = {str(i): name for i, (name, _, _) in enumerate(stages)}
    if target not in by_name:
        raise Refused(f"the Dockerfile has no {target} stage")
    reached: set[str] = set()
    todo = [target]
    while todo:
        name = todo.pop()
        if name in reached:
            continue
        reached.add(name)
        base, instructions = by_name[name]
        names = [base]
        for keyword, args in instructions:
            flags = list(itertools.takewhile(lambda w: w.startswith("--"), args.split()))
            if keyword == "COPY":
                names += [f.split("=", 1)[1] for f in flags if f.startswith("--from=")]
            elif keyword == "RUN":
                names += [o[5:] for f in flags if f.startswith("--mount=") for o in f[8:].split(",") if o.startswith("from=")]  # noqa: E501
        todo += [numbered.get(n, n).lower() for n in names if numbered.get(n, n).lower() in by_name]
    return reached


def shell_scan(args: str) -> tuple[str, str, str]:
    """A RUN's shell command read as sh reads its quotes, cut at its comment (an unquoted # at its start or after a
    space; Docker has joined the continued lines, so the comment runs to the end): (the code as written; the code with
    every quoted or escaped character blanked, where an operator or a write is the shell's own; the code with its
    quotes and escapes taken off, the words as the command gets them). A backslash escapes outside quotes and inside
    double quotes, never inside single quotes (review R3-a8 of MA-109). A quote that never closes is refused."""
    code, masked, words = [], [], []
    quote, i = "", 0
    while i < len(args):
        ch = args[i]
        if quote == "'":
            quote = "" if ch == "'" else quote
            code.append(ch)
            masked.append(" ")
            words.append("" if ch == "'" else ch)
        elif ch == "\\" and i + 1 < len(args):
            code.append(args[i : i + 2])
            masked.append("  ")
            words.append(args[i + 1])
            i += 1
        elif quote == '"':
            quote = "" if ch == '"' else quote
            code.append(ch)
            masked.append(" ")
            words.append("" if ch == '"' else ch)
        elif ch in "'\"":
            quote = ch
            code.append(ch)
            masked.append(" ")
        elif ch == "#" and (i == 0 or args[i - 1].isspace()):
            break
        else:
            code.append(ch)
            masked.append(ch)
            words.append(ch)
        i += 1
    if quote:
        raise Refused(f"a RUN whose {quote} quote never closes, which this reader does not take")
    return "".join(code), "".join(masked), "".join(words)


def shell_code(args: str) -> str:
    """A RUN's shell command without its shell comment, quotes as written."""
    return shell_scan(args)[0]


# What removes or moves a file: rm, unlink, mv (every argument but its target), and find with -delete or -exec.
REMOVERS = frozenset({"rm", "unlink", "mv", "find"})


def names_wrapper(path: str) -> bool:
    """Whether a removal's argument can name the wrapper: the path itself, /opt, /, a glob that matches one of them, a
    variable, or a relative path (this reader does not follow WORKDIR)."""
    if not path.startswith("/") or any(c in path for c in "$`"):
        return True
    path = path.rstrip("/") or "/"
    return any(fnmatch.fnmatchcase(c, path) for c in (OTEL_WRAPPER, "/opt", "/"))


def removes_wrapper(args: str) -> bool:
    """Whether a RUN removes or moves the wrapper's file, quotes taken off as the command gets its words (review R3-a8
    of MA-109): `rm "/opt/otel-instrument"` removes it as surely as the bare path does."""
    words = shell_scan(args)[2]
    for segment in re.split(r"&&|\|\||[;&|()\n]", words):
        parts = segment.split()
        while parts and re.fullmatch(r"\w+=\S*", parts[0]):
            parts.pop(0)
        command = parts[0].rsplit("/", 1)[-1] if parts else ""
        if command not in REMOVERS:
            continue
        rest = parts[1:]
        paths = [w for w in rest if not w.startswith("-")]
        if command == "find":
            if not any(w in ("-delete", "-exec", "-execdir") for w in rest):
                continue
            paths = list(itertools.takewhile(lambda w: not w.startswith(("-", "(", "!")), rest))
        elif command == "mv" and not any(w.startswith("--target-directory") or re.fullmatch(r"-[A-Za-z]*t[A-Za-z]*", w) for w in rest):  # noqa: E501
            paths = paths[:-1]
        if any(names_wrapper(p) for p in paths):
            return True
    return False


def chain_has_wrapper(chain: list[tuple[str, str]]) -> bool:
    """Whether a chain of instructions, in the order Docker runs them, leaves the wrapper's file in the image: some
    COPY, ADD or RUN puts it, and a RUN that removes or moves it after (or as) it is put is refused, since this reader
    does not follow the file past it (review R3-a8 of MA-109)."""
    put = False
    for keyword, args in chain:
        puts = puts_wrapper(keyword, args)
        if keyword == "RUN" and (put or puts) and removes_wrapper(args):
            raise Refused(f"a RUN removes or moves {OTEL_WRAPPER} after it is put, which this reader does not follow")
        put = put or puts
    return put


def puts_wrapper(keyword: str, args: str) -> bool:
    """Whether a COPY, ADD or RUN puts a file at the wrapper's path: a RUN's write only where the shell itself makes
    it, outside its quotes (review R3-a8 of MA-109)."""
    if keyword in ("COPY", "ADD"):
        try:
            words = [str(w) for w in json.loads(args)] if args.startswith("[") else args.split()
        except (ValueError, TypeError):
            raise Refused(f"a {keyword} in a form this reader does not take") from None
        paths = [w for w in words if not w.startswith("--")]
        if len(paths) < 2:  # noqa: PLR2004
            return False
        *sources, dest = paths
        named = any(s.rstrip("/").rsplit("/", 1)[-1] == OTEL_WRAPPER.rsplit("/", 1)[1] for s in sources)
        return dest == OTEL_WRAPPER or (dest.rstrip("/") == "/opt" and named)
    if keyword == "RUN":
        command = shell_scan(args)[1]
        return any(write.search(command) for write in WRAPPER_WRITES)
    return False


def dockerfile_has_wrapper(dockerfile: str) -> bool:
    """Whether the lambda target carries the OpenTelemetry wrapper: a COPY, ADD or RUN in its stage, or a stage it is
    built FROM, puts a file at /opt/otel-instrument, and no later RUN takes it away. The path in an ENV, a comment, a
    quoted string, or a RUN that only reads it is not the file (review R2-f1 and R3-a8 of MA-109)."""
    return chain_has_wrapper(stage_chain(dockerfile_stages(dockerfile), LAMBDA_TARGET))


def dockerfile_env_holds(dockerfile: str) -> bool:
    """No stage sets AWS_LAMBDA_EXEC_WRAPPER unless it, or a stage it is built FROM, puts the wrapper's file there."""
    stages = dockerfile_stages(dockerfile)
    for name, _, instructions in stages:
        sets = any(k == "ENV" and re.search(r"(?:^|\s)AWS_LAMBDA_EXEC_WRAPPER(?:=|\s|$)", a) for k, a in instructions)
        if sets and not chain_has_wrapper(stage_chain(stages, name)):
            return False
    return True


# What lets a RUN carry on past a failed command under Docker's /bin/sh -c, outside the command's quotes: '||', ';',
# a pipe, a background '&' (not '&&', not a '>&' redirect), '!', set +e and trap (review R3-a7 of MA-109).
SWALLOWS = re.compile(r"\|\||;|(?<![|])\|(?![|])|(?<![&<>])&(?![&])|(?:^|\s)!\s|\bset\s+\+\w*e|\bset\s+\+o\s+errexit\b|\btrap\b")  # noqa: E501


def dockerfile_imports(dockerfile: str) -> set[str]:
    """The modules the Dockerfile's `python3 -c "..."` checks import, by `import a.b` or `from a.b import c`: read from
    RUN instructions alone, never a comment line, a RUN's shell comment, or a comment inside the Python, and only in
    the stages the lambda target is built from (a check in a stage it never builds checks nothing it runs). An import
    check whose RUN can swallow its failure is refused (review R3-a7 of MA-109)."""
    stages = dockerfile_stages(dockerfile)
    reached = stages_reached(stages, LAMBDA_TARGET)
    code: list[str] = []
    for name, _, instructions in stages:
        for keyword, args in instructions if name in reached else []:
            if keyword != "RUN":
                continue
            command, masked, _ = shell_scan(args)
            found = [re.sub(r"#.*", "", python) for python in re.findall(r'python3\s+-c\s+"([^"]*)"', command)]
            if any(re.search(r"\bimport\b", python) for python in found) and SWALLOWS.search(masked):
                raise Refused(
                    "an import check's RUN can swallow its failure ('||', ';', a pipe, '&', '!', set +e or trap): a "
                    "failed import must fail the build"
                )
            code += found
    joined = " ".join(code)
    return set(re.findall(r"\bimport\s+([\w.]+)", joined)) | set(re.findall(r"\bfrom\s+([\w.]+)\s+import\b", joined))


def image_contract(tf_files: dict[str, str], dockerfile: str) -> list[tuple[bool, str]]:
    """Every image function in the Terraform files: its handler's module is imported by the Dockerfile's check, and it
    sets no wrapper and no OTEL_ setting while the Dockerfile has no /opt/otel-instrument. A reader that finds no image
    function, or one with no command, refuses."""
    imported = dockerfile_imports(dockerfile)
    if not imported:
        raise Refused('the lambda target runs no python3 -c "import ..." check in a stage it is built from')
    wrapper = dockerfile_has_wrapper(dockerfile)
    out: list[tuple[bool, str]] = [(dockerfile_env_holds(dockerfile), DOCKERFILE_ENV_WRAPPER)]
    functions = 0
    for file, text in sorted(tf_files.items()):
        for name, body in lambda_blocks(text):
            if not re.search(r'package_type\s*=\s*"Image"', body):
                continue
            command = re.search(r'command\s*=\s*\[\s*"([\w.]+)"', body)
            if not command or "." not in command.group(1):
                raise Refused(f"{file}: aws_lambda_function.{name} runs an image but names no handler")
            module = command.group(1).rsplit(".", 1)[0]
            functions += 1
            out.append((module in imported, f"{file}: aws_lambda_function.{name}'s handler module {module} is imported by the Dockerfile's check"))  # noqa: E501
            out.append((wrapper or not OTEL_SETTINGS.search(body), f"{file}: aws_lambda_function.{name} sets no wrapper and no OTEL_ setting while the Dockerfile has no {OTEL_WRAPPER}"))  # noqa: E501
    if not functions:
        raise Refused("no image function in the Terraform files: the check read nothing")
    return out


def image_check() -> int:
    tf_files = {str(p.relative_to(REPO)): p.read_text() for p in sorted((REPO / "infra" / "modules").rglob("*.tf"))}
    results = image_contract(tf_files, (REPO / "Dockerfile").read_text())
    wrong = report(results)
    print(f"image check: {len(results)} checks, {wrong} wrong")
    return 1 if wrong else 0


# --- The image repository's lifecycle, offline (review R1-a1 and R2-a1 of MA-109) ----------------------------------


def brace_spans(text: str, opening: str, closing: str) -> list[tuple[int, int]]:
    """Every (open, close) index pair of one kind of bracket outside double-quoted strings, read as HCL reads them."""
    spans: list[tuple[int, int]] = []
    stack: list[int] = []
    i = 0
    while i < len(text):
        ch = text[i]
        if ch == '"':
            i = string_end(text, i)
        elif ch == opening:
            stack.append(i)
        elif ch == closing:
            if not stack:
                raise Refused(f"a {closing} closes nothing")
            spans.append((stack.pop(), i))
        i += 1
    if stack:
        raise Refused(f"a {opening} or a string never closes")
    return spans


def hcl_split(text: str) -> list[str]:
    """An HCL list's or call's items, split at the commas outside strings and brackets; a trailing comma is allowed,
    an empty item between two commas is refused."""
    parts, start, i = [], 0, 0
    while i < len(text):
        ch = text[i]
        if ch == '"':
            i = string_end(text, i)
        elif ch in _CLOSERS:
            i = hcl_close(text, i)
        elif ch == ",":
            parts.append(text[start:i].strip())
            start = i + 1
        i += 1
    parts.append(text[start:].strip())
    if parts and not parts[-1]:
        parts.pop()
    if any(not p for p in parts):
        raise Refused("an empty item between two commas")
    return parts


def one_span(text: str, opening: str) -> bool:
    """Whether text is exactly one bracketed expression: it opens with `opening` and the bracket closes at its end."""
    return text.startswith(opening) and hcl_close(text, 0) == len(text) - 1


def lifecycle_rule_objects(body: str) -> int:
    """How many rule objects the lifecycle policy's `rules` writes (a for expression's object counts once), refusing
    any rules expression that holds something but literal lists of objects and the one `[for i, x in [...] : {...}]`
    form, alone or in concat(): a local, a variable, a module's output or any other function would add rules this
    reader never sees (review R3-a6 of MA-109)."""
    starts = [m.end() for m in re.finditer(r"\brules\s*=\s*", body)]
    if len(starts) != 1:
        raise Refused(f"the lifecycle policy sets rules {len(starts)} times, not once")
    i = starts[0]
    cannot = (
        "the lifecycle rules are built from {!r}, not literal lists and a for expression: this reader cannot read it"
    )
    if body.startswith("concat(", i):
        parts = hcl_split(body[i + 7 : hcl_close(body, i + 6)])
    elif body.startswith("[", i):
        parts = [body[i : hcl_close(body, i) + 1]]
    else:
        raise Refused(cannot.format(body[i : i + 40]))
    objects = 0
    for part in parts:
        if not one_span(part, "["):
            raise Refused(cannot.format(part[:40]))
        inner = part[1:-1].strip()
        if re.match(r"for\b", inner):
            j = 0
            while j < len(inner) and inner[j] != "{":
                j = (string_end(inner, j) if inner[j] == '"' else hcl_close(inner, j) if inner[j] in "([" else j) + 1
            if not one_span(inner[j:], "{"):
                raise Refused(cannot.format(part[:40]))
            objects += 1
            continue
        items = hcl_split(inner)
        if not all(one_span(item, "{") for item in items):
            raise Refused(cannot.format(part[:40]))
        objects += len(items)
    return objects


def hcl_field(obj: str, name: str) -> str | None:
    """One argument's expression in an HCL object, or None; an argument written twice is refused."""
    hits = re.findall(rf"\b{name}\s*=\s*(\"[^\"]*\"|\[[^\]]*\]|[\w.]+(?:\s*\+\s*\d+)?)", obj)
    if len(hits) > 1:
        raise Refused(f"a lifecycle rule sets {name} twice")
    return hits[0].strip() if hits else None


def lifecycle_rules(text: str) -> list[dict[str, Any]]:
    """The lifecycle rules of the repository's one aws_ecr_lifecycle_policy, comments out, each rule an object that sets
    rulePriority, those written in a `[for i, x in [...] : {...}]` expression once for each element. A priority that is
    not a number, or the for's index plus one, a template that is not the for's element, a rule with no selection, or
    two rules with one priority is refused, never guessed (lesson 12)."""
    blocks = resource_blocks(text, "aws_ecr_lifecycle_policy")
    if len(blocks) != 1:
        raise Refused(f"{ECR_FILE} has {len(blocks)} aws_ecr_lifecycle_policy blocks, not one")
    body = blocks[0][1]
    if lifecycle_rule_objects(body) != len(re.findall(r"\brulePriority\b", body)):
        raise Refused("a lifecycle rule sets no rulePriority, or sets it twice")
    objects, lists = brace_spans(body, "{", "}"), brace_spans(body, "[", "]")
    rules: list[dict[str, Any]] = []
    for m in re.finditer(r"\brulePriority\b", body):
        start, end = max(((o, c) for o, c in objects if o < m.start() < c), default=(-1, -1))
        if start < 0:
            raise Refused("a rulePriority outside any object")
        obj = body[start : end + 1]
        inner = [(o, c) for o, c in objects if start < o and c < end]
        selection = re.search(r"\bselection\s*=\s*\{", obj)
        if not selection:
            raise Refused("a lifecycle rule has no selection")
        sel_open = start + selection.end() - 1
        sel = body[sel_open : next(c for o, c in inner if o == sel_open) + 1]
        fields = {f: hcl_field(sel, f) for f in ("tagStatus", "tagPrefixList", "countType", "countNumber")}
        priority = hcl_field(obj[: selection.start()] + obj[sel_open - start + len(sel) :], "rulePriority")
        if None in (fields["tagStatus"], fields["countType"], fields["countNumber"], priority):
            raise Refused("a lifecycle rule lacks its priority, tagStatus, countType or countNumber")
        if not re.fullmatch(r"\d+", str(fields["countNumber"])):
            raise Refused("a lifecycle rule's countNumber is not a number")

        # The innermost list around the rule: a for expression repeats it once for each element.
        around = max(((o, c) for o, c in lists if o < start and end < c), default=None)
        head = body[around[0] + 1 : start] if around else ""
        each: list[tuple[int, str]] = [(0, "")]
        index = element = None
        if re.match(r"\s*for\b", head):
            loop = re.fullmatch(r'\s*for\s+(\w+)\s*,\s*(\w+)\s+in\s+\[((?:\s*"[^"]*"\s*,?)*)\]\s*:\s*', head)
            if not loop:
                raise Refused("a for expression this reader does not take")
            index, element = loop.group(1), loop.group(2)
            each = list(enumerate(re.findall(r'"([^"]*)"', loop.group(3))))
        number = re.fullmatch(r"(?:(\w+)\s*\+\s*)?(\d+)", str(priority))
        if not number or (number.group(1) is not None and number.group(1) != index):
            raise Refused("a rulePriority this reader cannot work out")
        for k, value in each:
            prefixes = re.findall(r'"([^"]*)"', fields["tagPrefixList"] or "")
            if element:
                prefixes = [p.replace(f"${{{element}}}", value) for p in prefixes]
            if any("${" in p for p in prefixes):
                raise Refused("a tag prefix with a template this reader does not take")
            rules.append({
                "priority": int(number.group(2)) + (k if number.group(1) else 0),
                "tagStatus": str(fields["tagStatus"]).strip('"'),
                "prefixes": prefixes,
                "countType": str(fields["countType"]).strip('"'),
                "countNumber": int(str(fields["countNumber"])),
            })  # fmt: skip
    if not rules:
        raise Refused("the lifecycle policy has no rule: the check read nothing")
    priorities = [r["priority"] for r in rules]
    if len(set(priorities)) != len(priorities):
        raise Refused("two lifecycle rules share a rulePriority")
    return rules


def ecr_contract(text: str) -> list[tuple[bool, str]]:
    """The image an environment runs is kept (review R1-a1 of MA-109): one rule selects the tagged live- images, ahead
    of every other rule that can select a tagged image (ECR never lets a later rule expire an image an earlier rule
    selected), counting at least fifty of them, never their age."""
    rules = lifecycle_rules(text)
    live = [r for r in rules if r["tagStatus"] == "tagged" and r["prefixes"] == [LIVE_PREFIX]]
    if len(live) != 1:
        return [(False, ECR_LIVE_ONE)]
    rule = live[0]
    others = [r for r in rules if r is not rule and r["tagStatus"] in ("tagged", "any")]
    if not others:
        raise Refused("no other rule selects a tagged image: the check read nothing")
    return [
        (True, ECR_LIVE_ONE),
        (all(rule["priority"] < r["priority"] for r in others), ECR_LIVE_FIRST),
        (rule["countType"] == "imageCountMoreThan", ECR_LIVE_COUNTS),
        (rule["countNumber"] >= LIVE_KEEP_AT_LEAST, ECR_LIVE_KEEPS),
    ]


def ecr_check() -> int:
    results = ecr_contract((REPO / ECR_FILE).read_text())
    wrong = report(results)
    print(f"ecr check: {len(results)} checks, {wrong} wrong")
    return 1 if wrong else 0


# --- The shared-image deny and ci-image's trust, offline (review R3-a2 of MA-109) ------------------------------------

Item = tuple[str, str, list[str], str]
_IDENTIFIER = re.compile(r"[A-Za-z_][\w-]*")


def hcl_items(body: str) -> list[Item]:
    """The items of an HCL body, comments already out: ("arg", its name, [], its expression) for `name = expression`,
    an expression running to the end of its line outside brackets and strings; ("block", its type, its labels, its
    body) for `type "label" ... { ... }`. Anything else is refused."""
    items: list[Item] = []
    i, n = 0, len(body)
    while i < n:
        if body[i].isspace():
            i += 1
            continue
        name = _IDENTIFIER.match(body, i)
        if not name:
            raise Refused(f"HCL this reader does not take: {body[i : i + 40]!r}")
        i = name.end()
        while i < n and body[i] in " \t":
            i += 1
        if body.startswith("=", i) and not body.startswith("==", i):
            j = i + 1
            while j < n and body[j] != "\n":
                if body[j] in ")]}":
                    raise Refused(f"{name.group()}'s expression closes what it did not open")
                j = (string_end(body, j) if body[j] == '"' else hcl_close(body, j) if body[j] in _CLOSERS else j) + 1
            expression = body[i + 1 : j].strip()
            if not expression or expression.startswith("<<"):
                raise Refused(f"{name.group()} has an expression this reader does not take")
            items.append(("arg", name.group(), [], expression))
            i = j
            continue
        labels = []
        while i < n and body[i] == '"':
            end = string_end(body, i)
            labels.append(body[i + 1 : end])
            i = end + 1
            while i < n and body[i] in " \t":
                i += 1
        if not body.startswith("{", i):
            raise Refused(f"HCL this reader does not take after {name.group()}")
        close = hcl_close(body, i)
        items.append(("block", name.group(), labels, body[i + 1 : close]))
        i = close + 1
    return items


def hcl_arguments(items: list[Item], where: str) -> dict[str, str]:
    """A body's arguments by name; one set twice is refused."""
    found: dict[str, str] = {}
    for kind, name, _, expression in items:
        if kind == "arg":
            if name in found:
                raise Refused(f"{where} sets {name} twice")
            found[name] = expression
    return found


def hcl_blocks(items: list[Item], kind: str) -> list[list[Item]]:
    """Each nested block of one type in a body, as its own items."""
    return [hcl_items(body) for k, name, _, body in items if k == "block" and name == kind]


def hcl_string(expression: str | None, what: str) -> str:
    """A literal string's text, as written between its quotes; anything else is refused."""
    if expression is None or not expression.startswith('"') or string_end(expression, 0) != len(expression) - 1:
        raise Refused(f"{what} is not a literal string this reader can read")
    return expression[1:-1]


def hcl_strings(expression: str | None, what: str) -> list[str]:
    """A literal list of strings, each as written between its quotes. A list built from a reference, a function or a
    for expression is refused: this reader cannot read what it would hold."""
    if expression is None or not one_span(expression, "["):
        raise Refused(f"{what} is built from a reference or a function this reader cannot read")
    return [hcl_string(item, f"an item of {what}") for item in hcl_split(expression[1:-1])]


def policy_documents(text: str, file: str) -> dict[str, list[Item]]:
    """Each aws_iam_policy_document data block of a Terraform file, comments out, by its name. A dynamic block in one
    is refused: it could add a statement this reader never sees."""
    documents: dict[str, list[Item]] = {}
    for kind, name, labels, body in hcl_items(strip_hcl_comments(text)):
        if kind == "block" and name == "data" and labels[:1] == ["aws_iam_policy_document"]:
            if len(labels) != 2 or labels[1] in documents:  # noqa: PLR2004
                raise Refused(f"{file} has a policy document this reader cannot name once")
            items = hcl_items(body)
            if any(k == "block" and n == "dynamic" for k, n, _, _ in items):
                raise Refused(f"{file}: data.aws_iam_policy_document.{labels[1]} has a dynamic block")
            documents[labels[1]] = items
    return documents


def statement_sid(statement: list[Item], where: str) -> str | None:
    sid = hcl_arguments(statement, where).get("sid")
    return None if sid is None else hcl_string(sid, f"a statement's sid in {where}")


def collapsed(expression: str | None) -> str:
    return re.sub(r"\s+", "", expression or "")


def denies_shared_images(statement: list[Item]) -> bool:
    """The statement is a Deny of every shared-image action on the one repository, and nothing narrows it: no
    condition, no NotAction or NotResource, no principal."""
    where = f"guard_common's {GUARD_SID}"
    args = hcl_arguments(statement, where)
    return (
        set(args) == {"sid", "effect", "actions", "resources"}
        and not [k for k, *_ in statement if k == "block"]
        and hcl_string(args["effect"], f"{where}'s effect") == "Deny"
        and set(hcl_strings(args["actions"], f"{where}'s actions")) >= GUARD_ECR_ACTIONS
        and hcl_strings(args["resources"], f"{where}'s resources") == [GUARD_ECR_REPOSITORY]
    )


def trusts_main_and_dev(document: list[Item]) -> bool:
    """One statement, set by no other document: AssumeRoleWithWebIdentity for GitHub's provider alone, the audience
    sts.amazonaws.com and the subjects main and the dev environment of this repository, each by StringEquals, and no
    other condition."""
    where = "ci_image_trust"
    statements = hcl_blocks(document, "statement")
    if hcl_arguments(document, where) or len(statements) != 1:
        return False
    statement = statements[0]
    args = hcl_arguments(statement, where)
    blocks = sorted(name for kind, name, _, _ in statement if kind == "block")
    if set(args) - {"sid", "effect", "actions"} or "actions" not in args or blocks != ["condition", "condition", "principals"]:  # noqa: E501
        return False
    if "effect" in args and hcl_string(args["effect"], f"{where}'s effect") != "Allow":
        return False
    principals = hcl_arguments(hcl_blocks(statement, "principals")[0], f"{where}'s principals")
    conditions: dict[str, tuple[str, list[str]]] = {}
    for condition in hcl_blocks(statement, "condition"):
        c = hcl_arguments(condition, f"{where}'s condition")
        if set(c) != {"test", "variable", "values"}:
            return False
        variable = hcl_string(c["variable"], f"{where}'s condition variable")
        conditions[variable] = (
            hcl_string(c["test"], f"{where}'s condition test"),
            sorted(hcl_strings(c["values"], f"{where}'s {variable} values")),
        )
    return (
        hcl_strings(args.get("actions"), f"{where}'s actions") == ["sts:AssumeRoleWithWebIdentity"]
        and set(principals) == {"type", "identifiers"}
        and hcl_string(principals["type"], f"{where}'s principal type") == "Federated"
        and collapsed(principals["identifiers"]) == "[data.aws_iam_openid_connect_provider.github.arn]"
        and conditions == {
            GITHUB_AUD: ("StringEquals", ["sts.amazonaws.com"]),
            GITHUB_SUB: ("StringEquals", list(CI_IMAGE_SUBJECTS)),
        }
    )


def guard_contract(guard_text: str, ecr_text: str) -> list[tuple[bool, str]]:
    """The deny every guarded principal shares on the image repository, and ci-image's trust, as the Terraform writes
    them (review R3-a2 of MA-109): what the plan check holds with credentials, held here with none, so a change that
    lets ci-dev-deploy put an image or lets another workflow assume ci-image fails every gate."""
    guards = policy_documents(guard_text, GUARD_FILE)
    for name in ("guard_common", "guard_developer", "guard_dev"):
        if name not in guards:
            raise Refused(f"{GUARD_FILE} has no data.aws_iam_policy_document.{name}: the check read nothing")
    common = hcl_blocks(guards["guard_common"], "statement")
    named = [st for st in common if statement_sid(st, "guard_common") == GUARD_SID]
    denies = len(named) == 1 and denies_shared_images(named[0])

    # A statement of guard_developer's or guard_dev's own, or an override document, with a sid of guard_common's
    # replaces it in the merged policy; a guard that stops sourcing guard_common loses all of it.
    sids = [statement_sid(st, name) for name, doc in guards.items() for st in hcl_blocks(doc, "statement")]
    common_sids = {statement_sid(st, "guard_common") for st in common} - {None}
    arguments = {name: hcl_arguments(doc, name) for name, doc in guards.items()}
    whole = (
        all(collapsed(arguments[g].get("source_policy_documents")) == GUARD_COMMON_JSON for g in ("guard_developer", "guard_dev"))  # noqa: E501
        and not {"source_policy_documents", "override_policy_documents"} & set(arguments["guard_common"])
        and not any("override_policy_documents" in a for a in arguments.values())
        and all(sids.count(sid) == 1 for sid in common_sids)
    )

    documents = policy_documents(ecr_text, ECR_FILE)
    if "ci_image_trust" not in documents:
        raise Refused(f"{ECR_FILE} has no data.aws_iam_policy_document.ci_image_trust: the check read nothing")
    roles = [
        hcl_arguments(hcl_items(body), "aws_iam_role.ci_image")
        for kind, name, labels, body in hcl_items(strip_hcl_comments(ecr_text))
        if kind == "block" and name == "resource" and labels == ["aws_iam_role", "ci_image"]
    ]  # fmt: skip
    takes = (
        len(roles) == 1
        and hcl_string(roles[0].get("name"), "aws_iam_role.ci_image's name") == CI_IMAGE_ROLE
        and collapsed(roles[0].get("assume_role_policy")) == "data.aws_iam_policy_document.ci_image_trust.json"
    )
    return [
        (denies, GUARD_DENIES_PUT),
        (whole, GUARD_COMMON_WHOLE),
        (takes and trusts_main_and_dev(documents["ci_image_trust"]), CI_IMAGE_TRUST_WRITTEN),
    ]


def guard_check() -> int:
    results = guard_contract((REPO / GUARD_FILE).read_text(), (REPO / ECR_FILE).read_text())
    wrong = report(results)
    print(f"guard check: {len(results)} checks, {wrong} wrong")
    return 1 if wrong else 0


# --- The cases --------------------------------------------------------------------------------------------------------

Case = tuple[str, str, str, dict[str, tuple[str, str]], str]


def cases(acct: str) -> list[Case]:
    """(role, action, resource, context, expected) with context {key: (type, value)}, for the bootstrap plan's roles."""
    prod_param = f"arn:aws:ssm:us-east-1:{acct}:parameter/mypaisa-agent/prod/anthropic/api_key"
    dev_param = f"arn:aws:ssm:us-east-1:{acct}:parameter/mypaisa-agent/dev/anthropic/api_key"
    prod_tag = {"aws:ResourceTag/env": ("string", "prod")}
    dev_tag = {"aws:ResourceTag/env": ("string", "dev")}
    boundary = f"arn:aws:iam::{acct}:policy/mypaisa-dev-boundary"
    state = "arn:aws:s3:::wealth-tracker-tfstate"
    repo = f"arn:aws:ecr:us-east-1:{acct}:repository/mypaisa"
    allowed, denied = ALLOWED, EXPLICIT
    guard = [
        # The exception: Arun's put over a parameter Terraform made, and nothing else on prod's parameters.
        ("developer", "ssm:PutParameter", prod_param, {**prod_tag, "ssm:Overwrite": ("boolean", "true")}, allowed),
        ("developer", "ssm:PutParameter", prod_param, {**prod_tag, "ssm:Overwrite": ("boolean", "false")}, denied),
        ("developer", "ssm:GetParameter", prod_param, prod_tag, denied),
        ("developer", "ssm:GetParameters", prod_param, prod_tag, denied),
        ("developer", "ssm:GetParameterHistory", prod_param, prod_tag, denied),
        ("developer", "ssm:DeleteParameter", prod_param, prod_tag, denied),
        ("developer", "ssm:AddTagsToResource", prod_param, prod_tag, denied),
        ("developer", "ssm:LabelParameterVersion", prod_param, prod_tag, denied),
        # A parameter tagged prod outside prod's path gets no put.
        ("developer", "ssm:PutParameter", dev_param, {**prod_tag, "ssm:Overwrite": ("boolean", "true")}, denied),
        # Dev stays open.
        ("developer", "ssm:GetParameter", dev_param, dev_tag, allowed),
        ("developer", "ssm:PutParameter", dev_param, {**dev_tag, "ssm:Overwrite": ("boolean", "true")}, allowed),
        ("developer", "dynamodb:PutItem", f"arn:aws:dynamodb:us-east-1:{acct}:table/mypaisa-dev-core", dev_tag, allowed),
        # Prod's data, by name even with no tag in the request.
        ("developer", "dynamodb:GetItem", f"arn:aws:dynamodb:us-east-1:{acct}:table/mypaisa-prod-core", {}, denied),
        ("developer", "s3:GetObject", "arn:aws:s3:::mypaisa-prod-documents/a/b.pdf", {}, denied),
        ("developer", "s3:GetObject", "arn:aws:s3:::wealth-tracker-tfstate/mypaisa-agent/prod/infra.tfstate", {}, denied),
        ("developer", "s3:GetObject", "arn:aws:s3:::wealth-tracker-tfstate/mypaisa-agent/dev/infra.tfstate", {}, allowed),
        # The guard cannot be stepped around.
        ("developer", "iam:PutRolePolicy", f"arn:aws:iam::{acct}:role/mypaisa-dev-developer", {}, denied),
        ("developer", "iam:DeleteRolePolicy", f"arn:aws:iam::{acct}:role/mypaisa-dev-developer", {}, denied),
        ("developer", "iam:CreatePolicyVersion", boundary, {}, denied),
        ("developer", "iam:CreateRole", f"arn:aws:iam::{acct}:role/mypaisa-dev-x", {}, denied),
        (
            "developer",
            "iam:CreateRole",
            f"arn:aws:iam::{acct}:role/mypaisa-dev-x",
            {"iam:PermissionsBoundary": ("string", boundary)},
            allowed,
        ),
        ("developer", "iam:CreateAccessKey", f"arn:aws:iam::{acct}:user/anyone", {}, denied),
        # Nor around the owner's identity, the agents' role or the break-glass admin (MA-415): nothing guarded edits
        # the admin's trust, widens the agents' role or the owner, or gives the owner a key or a password.
        ("developer", "iam:UpdateAssumeRolePolicy", f"arn:aws:iam::{acct}:role/mypaisa-admin", {}, denied),
        ("developer", "iam:AttachRolePolicy", f"arn:aws:iam::{acct}:role/mypaisa-dev-agent-readonly", {}, denied),
        ("developer", "iam:DeleteRolePolicy", f"arn:aws:iam::{acct}:role/mypaisa-dev-agent-readonly", {}, denied),
        ("developer", "iam:AttachUserPolicy", f"arn:aws:iam::{acct}:user/{OWNER_USER}", {}, denied),
        ("developer", "iam:PutUserPolicy", f"arn:aws:iam::{acct}:user/{OWNER_USER}", {}, denied),
        ("developer", "iam:CreateAccessKey", f"arn:aws:iam::{acct}:user/{OWNER_USER}", {}, denied),
        ("developer", "iam:CreateLoginProfile", f"arn:aws:iam::{acct}:user/{OWNER_USER}", {}, denied),
        ("ci-dev-deploy", "iam:UpdateAssumeRolePolicy", f"arn:aws:iam::{acct}:role/mypaisa-admin", {}, denied),
        ("ci-dev-deploy", "iam:AttachUserPolicy", f"arn:aws:iam::{acct}:user/{OWNER_USER}", {}, denied),
        # The image repository prod runs from (MA-237): dev's principals pull, and never put, remove, replace or re-keep.
        ("developer", "ecr:BatchDeleteImage", repo, {}, denied),
        ("developer", "ecr:SetRepositoryPolicy", repo, {}, denied),
        ("developer", "ecr:PutLifecyclePolicy", repo, {}, denied),
        ("developer", "ecr:BatchGetImage", repo, {}, allowed),
        ("developer", "ecr:PutImage", repo, {}, denied),
        ("ci-dev-deploy", "ecr:DeleteRepository", repo, {}, denied),
        ("ci-dev-deploy", "ecr:BatchDeleteImage", repo, {}, denied),
        ("ci-dev-deploy", "ecr:PutLifecyclePolicy", repo, {}, denied),
        ("ci-dev-deploy", "ecr:PutImageTagMutability", repo, {}, denied),
        ("ci-dev-deploy", "ecr:BatchGetImage", repo, {}, allowed),
        ("ci-dev-deploy", "ecr:GetDownloadUrlForLayer", repo, {}, allowed),
        ("ci-dev-deploy", "ecr:DescribeImages", repo, {}, allowed),
        # No guarded principal puts an image, ci-dev-deploy included (review R2-a2 of MA-109): ECR has no condition key
        # for a tag, so a put could take a future lambda-<sha> tag first or fill a target's last five. mypaisa-ci-image
        # alone puts, the release's live-dev-<sha> tag included (below).
        ("ci-dev-deploy", "ecr:PutImage", repo, {}, denied),
        ("dev-stack", "ecr:PutImage", repo, {}, denied),
        ("dev-stack", "ecr:BatchDeleteImage", repo, {}, denied),
        ("dev-stack", "ecr:BatchGetImage", repo, {}, allowed),
        # mypaisa-ci-image on its own policy: it pushes to the one repository and does nothing else in the account.
        ("ci-image", "ecr:PutImage", repo, {}, allowed),
        ("ci-image", "ecr:BatchGetImage", repo, {}, allowed),
        ("ci-image", "ecr:DescribeImages", repo, {}, allowed),
        ("ci-image", "ecr:GetAuthorizationToken", "*", {}, allowed),
        ("ci-image", "ecr:PutImage", f"arn:aws:ecr:us-east-1:{acct}:repository/wealth-tracker", {}, IMPLICIT),
        ("ci-image", "ecr:BatchDeleteImage", repo, {}, IMPLICIT),
        ("ci-image", "ecr:DeleteRepository", repo, {}, IMPLICIT),
        ("ci-image", "ecr:PutLifecyclePolicy", repo, {}, IMPLICIT),
        ("ci-image", "ecr:SetRepositoryPolicy", repo, {}, IMPLICIT),
        ("ci-image", "ecr:PutImageTagMutability", repo, {}, IMPLICIT),
        ("ci-image", "ssm:GetParameter", dev_param, {}, IMPLICIT),
        ("ci-image", "s3:GetObject", "arn:aws:s3:::wealth-tracker-tfstate/mypaisa-agent/dev/infra.tfstate", {}, IMPLICIT),
        ("ci-image", "lambda:UpdateFunctionCode", f"arn:aws:lambda:us-east-1:{acct}:function:mypaisa-dev-auth", {}, IMPLICIT),
        ("ci-image", "iam:PassRole", f"arn:aws:iam::{acct}:role/mypaisa-dev-auth", {}, IMPLICIT),
        ("ci-image", "sts:AssumeRole", f"arn:aws:iam::{acct}:role/mypaisa-admin", {}, IMPLICIT),
        # No group, the door around the guard to the owner (review R1-f3 of MA-109).
        *[
            (who, action, resource, {}, denied)
            for who in ("developer", "ci-dev-deploy", "dev-stack")
            for action, resource in (
                ("iam:CreateGroup", f"arn:aws:iam::{acct}:group/mypaisa-x"),
                ("iam:AttachGroupPolicy", f"arn:aws:iam::{acct}:group/anything"),
                ("iam:PutGroupPolicy", f"arn:aws:iam::{acct}:group/anything"),
                ("iam:AddUserToGroup", f"arn:aws:iam::{acct}:group/anything"),
            )
        ],
        # ci-dev-deploy has no exception.
        ("ci-dev-deploy", "ssm:PutParameter", prod_param, {**prod_tag, "ssm:Overwrite": ("boolean", "true")}, denied),
        ("ci-dev-deploy", "ssm:GetParameter", prod_param, prod_tag, denied),
        ("ci-dev-deploy", "dynamodb:PutItem", f"arn:aws:dynamodb:us-east-1:{acct}:table/mypaisa-dev-core", dev_tag, allowed),
    ]
    # ci-plan reads configuration, never contents (MA-25). Its ReadOnlyAccess is stood in for by allow-everything, so
    # an "allowed" here is the policy that carries the denies not refusing it.
    read_only = [
        ("ci-plan", "ssm:GetParameter", prod_param, {}, denied),
        ("ci-plan", "ssm:GetParameter", dev_param, {}, denied),
        ("ci-plan", "ssm:GetParameters", dev_param, {}, denied),
        ("ci-plan", "ssm:GetParametersByPath", f"arn:aws:ssm:us-east-1:{acct}:parameter/mypaisa-agent/prod", {}, denied),
        ("ci-plan", "ssm:GetParameterHistory", prod_param, {}, denied),
        ("ci-plan", "ssm:GetParameter", f"arn:aws:ssm:us-east-1:{acct}:parameter/wealth-tracker/anything", {}, denied),
        ("ci-plan", "ssm:GetParameter", f"arn:aws:ssm:us-east-1:{acct}:parameter/mypaisa-agent/dev/auth/broker_key", {}, denied),
        ("ci-plan", "ssm:DescribeParameters", "*", {}, allowed),
        ("ci-plan", "kms:Decrypt", f"arn:aws:kms:us-east-1:{acct}:key/any", {}, denied),
        # Only Lambda may decrypt for it, so a refresh reads each function's environment (MA-349); every other
        # service, and a direct call, is still refused.
        ("ci-plan", "kms:Decrypt", f"arn:aws:kms:us-east-1:{acct}:key/any", {"kms:ViaService": ("string", "lambda.us-east-1.amazonaws.com")}, allowed),
        ("ci-plan", "kms:Decrypt", f"arn:aws:kms:us-east-1:{acct}:key/any", {"kms:ViaService": ("string", "ssm.us-east-1.amazonaws.com")}, denied),
        ("ci-plan", "kms:Decrypt", f"arn:aws:kms:us-east-1:{acct}:key/any", {"kms:ViaService": ("string", "s3.us-east-1.amazonaws.com")}, denied),
        ("ci-plan", "kms:Decrypt", f"arn:aws:kms:us-east-1:{acct}:key/any", {"kms:ViaService": ("string", "secretsmanager.us-east-1.amazonaws.com")}, denied),
        ("ci-plan", "kms:Decrypt", f"arn:aws:kms:us-east-1:{acct}:key/any", {"kms:ViaService": ("string", "lambda.eu-west-2.amazonaws.com")}, denied),
        ("ci-plan", "secretsmanager:BatchGetSecretValue", "*", {}, denied),
        ("ci-plan", "secretsmanager:GetSecretValue", f"arn:aws:secretsmanager:us-east-1:{acct}:secret:any", {}, denied),
        ("ci-plan", "s3:GetObject", f"{state}/mypaisa-agent/dev/infra.tfstate", {}, allowed),
        ("ci-plan", "s3:GetObject", f"{state}/mypaisa-agent/prod/infra.tfstate", {}, allowed),
        ("ci-plan", "s3:GetObject", f"{state}/mypaisa-agent/prod/infra.tfstate.tflock", {}, allowed),
        ("ci-plan", "s3:GetObject", f"{state}/mypaisa-agent/prod/secrets.tfstate", {}, denied),
        ("ci-plan", "s3:GetObject", f"{state}/mypaisa-agent/dev/secrets.tfstate", {}, denied),
        ("ci-plan", "s3:GetObject", f"{state}/mypaisa-agent/bootstrap/infra.tfstate", {}, denied),
        ("ci-plan", "s3:GetObjectVersion", f"{state}/mypaisa-agent/prod/secrets.tfstate", {}, denied),
        ("ci-plan", "s3:GetObject", f"{state}/wealth-tracker/prod.tfstate", {}, denied),
        ("ci-plan", "s3:GetObject", "arn:aws:s3:::mypaisa-prod-documents/a/b.pdf", {}, denied),
        ("ci-plan", "s3:GetBucketPolicy", "arn:aws:s3:::mypaisa-prod-documents", {}, allowed),
        ("ci-plan", "dynamodb:DescribeTable", f"arn:aws:dynamodb:us-east-1:{acct}:table/mypaisa-prod-core", {}, allowed),
        ("ci-plan", "dynamodb:Scan", f"arn:aws:dynamodb:us-east-1:{acct}:table/mypaisa-prod-core", {}, denied),
        ("ci-plan", "dynamodb:Query", f"arn:aws:dynamodb:us-east-1:{acct}:table/mypaisa-prod-core", {}, denied),
        ("ci-plan", "dynamodb:GetItem", f"arn:aws:dynamodb:us-east-1:{acct}:table/mypaisa-prod-core", {}, denied),
        ("ci-plan", "cognito-idp:ListUsers", f"arn:aws:cognito-idp:us-east-1:{acct}:userpool/us-east-1_x", {}, denied),
        ("ci-plan", "cognito-idp:AdminGetUser", f"arn:aws:cognito-idp:us-east-1:{acct}:userpool/us-east-1_x", {}, denied),
        ("ci-plan", "cognito-idp:DescribeUserPool", f"arn:aws:cognito-idp:us-east-1:{acct}:userpool/us-east-1_x", {}, allowed),
        ("ci-plan", "logs:FilterLogEvents", f"arn:aws:logs:us-east-1:{acct}:log-group:/aws/lambda/mypaisa-prod-api", {}, denied),
        ("ci-plan", "logs:StartQuery", f"arn:aws:logs:us-east-1:{acct}:log-group:/aws/lambda/mypaisa-dev-auth", {}, denied),
        ("ci-plan", "logs:DescribeLogGroups", "*", {}, allowed),
    ]
    # The agents' role carries ci-plan's denies, the same document (MA-415): every content case holds for it too.
    agents = [("agent-readonly", a, r, c, w) for (_, a, r, c, w) in read_only]
    # And its own state lock (review R1-f4 of MA-109): dev's lock files and nothing else, never prod's (R2-f3).
    dev_state = f"{state}/mypaisa-agent/dev/infra.tfstate"
    lock = [
        ("agent-lock", "s3:PutObject", f"{dev_state}.tflock", {}, allowed),
        ("agent-lock", "s3:DeleteObject", f"{dev_state}.tflock", {}, allowed),
        ("agent-lock", "s3:PutObject", dev_state, {}, IMPLICIT),
        ("agent-lock", "s3:DeleteObject", f"{state}/mypaisa-agent/prod/infra.tfstate", {}, IMPLICIT),
        ("agent-lock", "s3:PutObject", f"{state}/mypaisa-agent/prod/infra.tfstate.tflock", {}, IMPLICIT),
        ("agent-lock", "s3:DeleteObject", f"{state}/mypaisa-agent/prod/infra.tfstate.tflock", {}, IMPLICIT),
        ("agent-lock", "s3:PutObject", f"{state}/mypaisa-agent/bootstrap/infra.tfstate.tflock", {}, IMPLICIT),
        ("agent-lock", "s3:PutObject", f"{state}/wealth-tracker/prod.tfstate.tflock", {}, IMPLICIT),
    ]
    return guard + read_only + agents + lock


def owner_cases(acct: str) -> list[Case]:
    """mypaisa-owner on its own policy: sign the CLI in here, see its own MFA device, change its own password with MFA,
    assume three roles; and manage no MFA device at all (review R1-f2 of MA-109)."""
    me = f"arn:aws:iam::{acct}:user/{OWNER_USER}"
    signin = f"arn:aws:signin:us-east-1:{acct}:oauth2/public-client"
    its_device = f"arn:aws:iam::{acct}:mfa/{OWNER_USER}-phone"
    with_mfa = {"aws:MultiFactorAuthPresent": ("boolean", "true")}
    return [
        ("owner", "sts:AssumeRole", f"arn:aws:iam::{acct}:role/mypaisa-dev-developer", {}, ALLOWED),
        ("owner", "sts:AssumeRole", f"arn:aws:iam::{acct}:role/mypaisa-dev-agent-readonly", {}, ALLOWED),
        ("owner", "sts:AssumeRole", f"arn:aws:iam::{acct}:role/mypaisa-admin", {}, ALLOWED),
        ("owner", "sts:AssumeRole", f"arn:aws:iam::{acct}:role/mypaisa-ci-dev-deploy", {}, IMPLICIT),
        ("owner", "sts:AssumeRole", f"arn:aws:iam::{acct}:role/mypaisa-dev-local-api", {}, IMPLICIT),
        ("owner", "signin:CreateOAuth2Token", f"{signin}/localhost", {}, ALLOWED),
        ("owner", "signin:AuthorizeOAuth2Access", f"{signin}/localhost", {}, ALLOWED),
        ("owner", "signin:CreateOAuth2Token", f"{signin}/remote", {}, IMPLICIT),
        ("owner", "iam:ChangePassword", me, with_mfa, ALLOWED),
        ("owner", "iam:ChangePassword", me, {}, IMPLICIT),
        ("owner", "iam:ChangePassword", f"arn:aws:iam::{acct}:user/someone-else", with_mfa, IMPLICIT),
        ("owner", "iam:GetUser", me, {}, ALLOWED),
        ("owner", "iam:ListMFADevices", me, {}, ALLOWED),
        # No MFA device self-service, with MFA or without: root assigns the device; a change goes through the admin.
        *[
            ("owner", action, resource, context, IMPLICIT)
            for context in ({}, with_mfa)
            for action, resource in (
                ("iam:CreateVirtualMFADevice", its_device),
                ("iam:DeleteVirtualMFADevice", its_device),
                ("iam:EnableMFADevice", me),
                ("iam:ResyncMFADevice", me),
                ("iam:DeactivateMFADevice", me),
            )
        ],
        ("owner", "iam:CreateVirtualMFADevice", f"arn:aws:iam::{acct}:mfa/someone-else", {}, IMPLICIT),
        ("owner", "iam:DeactivateMFADevice", f"arn:aws:iam::{acct}:user/someone-else", {}, IMPLICIT),
        ("owner", "iam:CreateAccessKey", me, {}, IMPLICIT),
        ("owner", "iam:CreateLoginProfile", me, {}, IMPLICIT),
        ("owner", "iam:AttachUserPolicy", me, {}, IMPLICIT),
        ("owner", "ssm:GetParameter", f"arn:aws:ssm:us-east-1:{acct}:parameter/mypaisa-agent/dev/auth/broker_key", {}, IMPLICIT),
        ("owner", "s3:GetObject", "arn:aws:s3:::wealth-tracker-tfstate/mypaisa-agent/dev/infra.tfstate", {}, IMPLICIT),
    ]


def dev_cases(acct: str, local_pool: str, dev_pool: str) -> list[Case]:
    """The sign-in roles of dev's plan, each inside dev's boundary (auth-design.md §4.2, §6.2)."""
    param = f"arn:aws:ssm:us-east-1:{acct}:parameter/mypaisa-agent"
    laptop_param, dev_param = f"{param}/dev/auth/local_broker_key", f"{param}/dev/auth/broker_key"
    prod_pool = f"arn:aws:cognito-idp:us-east-1:{acct}:userpool/us-east-1_ProdPool0"
    logs = f"arn:aws:logs:us-east-1:{acct}:log-group:/aws/lambda"
    dev_tag = {"aws:ResourceTag/env": ("string", "dev")}
    prod_tag = {"aws:ResourceTag/env": ("string", "prod")}
    api, auth, auth_local = "local-api", "trigger-dev", "trigger-local"
    return [
        # The local api: the claim's three calls on the laptop's pool, by its ARN alone (review R1-c9 of MA-109: no
        # tag condition), and its key. Dev's boundary still refuses the pool were it tagged prod.
        (api, "cognito-idp:AdminCreateUser", local_pool, dev_tag, ALLOWED),
        (api, "cognito-idp:AdminGetUser", local_pool, dev_tag, ALLOWED),
        (api, "cognito-idp:AdminSetUserPassword", local_pool, dev_tag, ALLOWED),
        (api, "cognito-idp:AdminCreateUser", local_pool, {}, ALLOWED),
        (api, "cognito-idp:AdminCreateUser", local_pool, prod_tag, EXPLICIT),
        (api, "cognito-idp:AdminDeleteUser", local_pool, dev_tag, IMPLICIT),
        (api, "cognito-idp:AdminInitiateAuth", local_pool, dev_tag, IMPLICIT),
        (api, "cognito-idp:ListUsers", local_pool, dev_tag, IMPLICIT),
        # Never another pool, never prod.
        (api, "cognito-idp:AdminCreateUser", dev_pool, dev_tag, IMPLICIT),
        (api, "cognito-idp:AdminGetUser", dev_pool, dev_tag, IMPLICIT),
        (api, "cognito-idp:AdminCreateUser", prod_pool, prod_tag, EXPLICIT),
        (api, "ssm:GetParameter", laptop_param, {}, ALLOWED),
        (api, "ssm:GetParameter", dev_param, {}, IMPLICIT),
        (api, "ssm:GetParameter", f"{param}/prod/auth/broker_key", {}, EXPLICIT),
        (api, "ssm:GetParameters", laptop_param, {}, IMPLICIT),
        (api, "ssm:PutParameter", laptop_param, {}, IMPLICIT),
        (api, "ecr:PutImage", f"arn:aws:ecr:us-east-1:{acct}:repository/mypaisa", {}, EXPLICIT),
        # No DynamoDB, S3, SQS, Lambda or Logs.
        (api, "dynamodb:GetItem", f"arn:aws:dynamodb:us-east-1:{acct}:table/mypaisa-dev-core", dev_tag, IMPLICIT),
        (api, "dynamodb:PutItem", f"arn:aws:dynamodb:us-east-1:{acct}:table/mypaisa-prod-core", {}, EXPLICIT),
        (api, "s3:GetObject", "arn:aws:s3:::mypaisa-dev-documents/a/b.pdf", {}, IMPLICIT),
        (api, "sqs:SendMessage", f"arn:aws:sqs:us-east-1:{acct}:mypaisa-dev-work", {}, IMPLICIT),
        (api, "lambda:InvokeFunction", f"arn:aws:lambda:us-east-1:{acct}:function:mypaisa-dev-auth-local", {}, IMPLICIT),
        (api, "logs:PutLogEvents", f"{logs}/mypaisa-dev-auth-local:log-stream:x", {}, IMPLICIT),
        # Each trigger: its own log group and its own pool's key, nothing else.
        (auth, "ssm:GetParameter", dev_param, {}, ALLOWED),
        (auth, "ssm:GetParameter", laptop_param, {}, IMPLICIT),
        (auth, "ssm:GetParameter", f"{param}/dev/anthropic/api_key", {}, IMPLICIT),
        (auth, "ssm:GetParameter", f"{param}/prod/auth/broker_key", {}, EXPLICIT),
        (auth, "ssm:GetParametersByPath", f"{param}/dev/auth", {}, IMPLICIT),
        (auth, "logs:PutLogEvents", f"{logs}/mypaisa-dev-auth:log-stream:x", {}, ALLOWED),
        (auth, "logs:PutLogEvents", f"{logs}/mypaisa-dev-api:log-stream:x", {}, IMPLICIT),
        (auth, "dynamodb:GetItem", f"arn:aws:dynamodb:us-east-1:{acct}:table/mypaisa-dev-core", dev_tag, IMPLICIT),
        (auth, "cognito-idp:AdminGetUser", dev_pool, dev_tag, IMPLICIT),
        (auth_local, "ssm:GetParameter", laptop_param, {}, ALLOWED),
        (auth_local, "ssm:GetParameter", dev_param, {}, IMPLICIT),
        (auth_local, "logs:PutLogEvents", f"{logs}/mypaisa-dev-auth-local:log-stream:x", {}, ALLOWED),
        (auth_local, "logs:PutLogEvents", f"{logs}/mypaisa-dev-auth:log-stream:x", {}, IMPLICIT),
        (auth_local, "cognito-idp:AdminGetUser", local_pool, dev_tag, IMPLICIT),
    ]


# --- The simulator ----------------------------------------------------------------------------------------------------


def simulate(  # noqa: PLR0913
    policies: list[str],
    action: str,
    resource: str,
    context: dict[str, tuple[str, str]],
    boundary: str | None = None,
    *,
    label: str,
    run_cmd: Callable[..., subprocess.CompletedProcess] = subprocess.run,
) -> str:
    """The simulator's decision on one case. A refusal or a timeout names the case by `label`, its placeholder text, and
    at most the error's code: never the resource, which carries the account, nor the CLI's message, which may repeat it
    (review R2-a6 of MA-109)."""
    # The policies go in as JSON text: the CLI does not expand file:// inside a list argument.
    cmd = [
        "aws", "iam", "simulate-custom-policy",
        "--policy-input-list", *policies,
        "--action-names", action,
        "--resource-arns", resource,
        "--output", "json",
    ]  # fmt: skip
    if boundary:
        cmd += ["--permissions-boundary-policy-input-list", boundary]
    if context:
        # One flag, every entry after it: the CLI takes a list, and a second flag replaces the first.
        cmd.append("--context-entries")
        cmd += [f"ContextKeyName={k},ContextKeyValues={v},ContextKeyType={kind}" for k, (kind, v) in context.items()]
    # A call that hangs is tried once more, then fails the check with its case named, never a bare traceback.
    for attempt in (1, 2):
        try:
            run = run_cmd(cmd, check=False, capture_output=True, text=True, timeout=60)
            break
        except subprocess.TimeoutExpired:
            if attempt == 2:  # noqa: PLR2004
                raise Refused(f"the simulator did not answer {label} within 60 s, twice") from None
    if run.returncode != 0:
        code = re.search(r"An error occurred \(([A-Za-z]+)\)", run.stderr or "")
        raise Refused(f"the simulator refused {label}" + (f" ({code.group(1)})" if code else ""))
    return json.loads(run.stdout)["EvaluationResults"][0]["EvalDecision"]


def check(bootstrap: dict, dev: dict) -> int:
    guards = guard_policies(bootstrap)
    acct = account_of(guards["developer"])
    boundary = boundary_policy(bootstrap)
    owner_policy = one(bootstrap, "aws_iam_user_policy", user=OWNER_USER)["values"]["policy"]

    local_pool = pool_arn(dev, "local", f"arn:aws:cognito-idp:us-east-1:{acct}:userpool/us-east-1_LocalPool0")
    dev_pool = pool_arn(dev, "dev", f"arn:aws:cognito-idp:us-east-1:{acct}:userpool/us-east-1_DevPool00")
    stand_ins = {POOL_REFERENCE.format(key="local"): local_pool, POOL_REFERENCE.format(key="dev"): dev_pool}

    # Each simulated principal: its policies, and the boundary IAM evaluates them inside.
    principals: dict[str, tuple[list[str], str | None]] = {
        role: ([json.dumps(ALLOW_ALL), doc], None) for role, doc in guards.items()
    }
    principals["owner"] = ([owner_policy], None)
    principals["local-api"] = (role_policies(dev, LOCAL_API_ROLE, stand_ins), boundary)
    principals["trigger-dev"] = (role_policies(dev, TRIGGER_ROLES["dev"], stand_ins), boundary)
    principals["trigger-local"] = (role_policies(dev, TRIGGER_ROLES["local"], stand_ins), boundary)
    # Any other role dev's stack makes: whatever it is given, inside dev's boundary.
    principals["dev-stack"] = ([json.dumps(ALLOW_ALL)], boundary)
    agent_lock = one(bootstrap, "aws_iam_role_policy", name=AGENT_LOCK_POLICY)["values"]["policy"]
    principals["agent-lock"] = ([agent_lock], None)
    image_push = one(bootstrap, "aws_iam_role_policy", name=CI_IMAGE_POLICY)["values"]["policy"]
    if not isinstance(image_push, str):
        raise Refused(f"the bootstrap plan does not know {CI_IMAGE_POLICY} yet: plan again once the repository exists")
    principals["ci-image"] = ([image_push], None)

    statics = static_checks(bootstrap, dev, acct, (REPO / "Dockerfile").read_text())
    wrong = report(statics)
    # Each case runs as the plans would write it and prints as written here, with the account and the pools as
    # placeholders, so nothing read from a plan reaches the output.
    shown = cases("<acct>") + owner_cases("<acct>") + dev_cases("<acct>", "<laptop's pool>", "<dev's pool>")
    all_cases = cases(acct) + owner_cases(acct) + dev_cases(acct, local_pool, dev_pool)
    if len(shown) != len(all_cases):
        raise Refused("the cases shown and the cases run differ in number")
    for (role, action, resource, context, want), (_, _, label, shown_context, _) in zip(all_cases, shown, strict=True):
        policies, limit = principals[role]
        got = simulate(policies, action, resource, context, limit, label=f"{role} {action} {label}")
        ok = got == want
        wrong += not ok
        ctx = ", ".join(f"{k}={v}" for k, (_, v) in shown_context.items()) or "no context"
        print(f"{'ok    ' if ok else 'WRONG '}{role:14} {action:32} {label} [{ctx}] -> {got} (want {want})")
    print(f"guard check: {len(all_cases)} cases and {len(statics)} checks, {wrong} wrong")
    return 1 if wrong else 0


# --- selftest: the plan readers, offline, each case naming the refusal it expects (lessons 12 and 16) --------------


def _dev_plan(resources: list[str | None], refs: list[str], extra_unknown: dict | None = None) -> dict:
    """A dev plan whose local api policy is unknown, its document read at apply, as Terraform's JSON writes it."""
    st_unknown: dict[str, Any] = {"resources": [r is None for r in resources]}
    st_unknown.update(extra_unknown or {})
    statement = {
        "sid": "Claim",
        "effect": "Allow",
        "actions": ["cognito-idp:AdminGetUser"],
        "not_actions": None,
        "resources": resources,
        "not_resources": None,
        "principals": [],
        "not_principals": [],
        "condition": [{"test": "StringEquals", "variable": "aws:ResourceTag/env", "values": ["dev"]}],
    }
    return {
        "planned_values": {
            "root_module": {
                "child_modules": [
                    {
                        "address": "module.mypaisa",
                        "resources": [
                            {
                                "address": "module.mypaisa.aws_iam_role_policy.local_api[0]",
                                "type": "aws_iam_role_policy",
                                "values": {"name": "local-api", "role": LOCAL_API_ROLE},
                            }
                        ],
                    }
                ]
            }
        },
        "resource_changes": [
            {
                "address": "module.mypaisa.data.aws_iam_policy_document.local_api[0]",
                "change": {
                    "actions": ["read"],
                    "after": {"statement": [statement]},
                    "after_unknown": {"json": True, "statement": [st_unknown]},
                },
            }
        ],
        "configuration": {
            "root_module": {
                "module_calls": {
                    "mypaisa": {
                        "module": {
                            "resources": [
                                {
                                    "address": "data.aws_iam_policy_document.local_api",
                                    "expressions": {"statement": [{"resources": {"references": refs}}]},
                                }
                            ]
                        }
                    }
                }
            }
        },
    }


FIXTURE_ACCT = "111122223333"
FIXTURE_REPO_SUBJECT = "repo:owner@1/repo@2"
FIXTURE_IMPORT_CHECK = 'RUN python3 -c "import mypaisa_agent.api.app; from mypaisa_agent.handlers.cognito import handler"\n'


def _dockerfile(build: str = FIXTURE_IMPORT_CHECK, lambda_stage: str = "") -> str:
    """A Dockerfile with a build stage and the lambda target, as the repository's is laid out."""
    return f"FROM base AS build\n{build}FROM base AS lambda\nCOPY --from=build /opt/pkg /var/task\n{lambda_stage}"


NO_WRAPPER_DOCKERFILE = _dockerfile()
WRAPPER_DOCKERFILE = _dockerfile(lambda_stage=f"COPY --from=otel {OTEL_WRAPPER} {OTEL_WRAPPER}\n")
GOOD_IMAGE_TF = """# A comment may say OTEL_ or /opt/otel-instrument: comments are not configuration.
resource "aws_lambda_function" "auth" {
  package_type = "Image"
  image_config {
    command = ["mypaisa_agent.handlers.cognito.handler"] # OTEL_ comes back with the layer
  }
  environment {
    variables = { MYPAISA_ENVIRONMENT = var.env }
  }
}

resource "aws_lambda_function" "probe" {
  runtime = "python3.13"
  environment {
    variables = merge(local.otel_environment["probe"], { OTEL_RESOURCE_ATTRIBUTES = "env=${var.env}" })
  }
}
"""


def _res(address: str, rtype: str, **values: Any) -> dict:
    return {"address": address, "type": rtype, "values": values}


def _resources(plan: dict) -> list[dict]:
    """Where a fixture plan keeps its resources: dev's in module.mypaisa, bootstrap's in the root module."""
    root = plan["planned_values"]["root_module"]
    return root["child_modules"][0]["resources"] if root.get("child_modules") else root["resources"]


def _trust(principal: str, condition: dict | None) -> str:
    st: dict[str, Any] = {"Sid": "Trust", "Effect": "Allow", "Action": "sts:AssumeRole", "Principal": {"AWS": principal}}
    if condition:
        st["Condition"] = condition
    return json.dumps({"Version": "2012-10-17", "Statement": [st]})


FIXTURE_MFA = {"Bool": {"aws:MultiFactorAuthPresent": "true"}}


def _github_trust(subjects: list[str], test: str = "StringEquals") -> str:
    """A CI role's trust as aws_iam_policy_document writes it: GitHub's provider, its audience and the subjects."""
    return json.dumps({"Version": "2012-10-17", "Statement": [{
        "Effect": "Allow",
        "Action": "sts:AssumeRoleWithWebIdentity",
        "Principal": {"Federated": f"arn:aws:iam::{FIXTURE_ACCT}:oidc-provider/token.actions.githubusercontent.com"},
        "Condition": {test: {GITHUB_AUD: "sts.amazonaws.com", GITHUB_SUB: subjects}},
    }]})  # fmt: skip


FIXTURE_DEV_SUBJECTS = [f"{FIXTURE_REPO_SUBJECT}:ref:refs/heads/main", f"{FIXTURE_REPO_SUBJECT}:environment:dev"]


def _lock(resources: Any) -> str:
    return json.dumps({"Statement": [{"Effect": "Allow", "Action": ["s3:PutObject", "s3:DeleteObject"], "Resource": resources}]})  # noqa: E501


def _static_fixture() -> tuple[dict, dict]:
    """A bootstrap plan and a dev plan, cut down to what static_checks reads, that pass every check."""
    acct = FIXTURE_ACCT
    owner = f"arn:aws:iam::{acct}:user/{OWNER_USER}"
    boundary = f"arn:aws:iam::{acct}:policy/mypaisa-dev-boundary"
    admin, read_only = "arn:aws:iam::aws:policy/AdministratorAccess", "arn:aws:iam::aws:policy/ReadOnlyAccess"
    lock = _lock("arn:aws:s3:::wealth-tracker-tfstate/mypaisa-agent/*.tflock")
    dev_lock = _lock("arn:aws:s3:::wealth-tracker-tfstate/mypaisa-agent/dev/*.tflock")
    fresh = {**FIXTURE_MFA, "NumericLessThan": {"aws:MultiFactorAuthAge": "3600"}}
    bootstrap = {
        "planned_values": {"root_module": {"resources": [
            _res("aws_iam_user.owner", "aws_iam_user", name=OWNER_USER),
            _res("aws_iam_user_policy.owner", "aws_iam_user_policy", name=OWNER_POLICY, user=OWNER_USER, policy="{}"),
            _res("aws_iam_role.admin", "aws_iam_role", name="mypaisa-admin", assume_role_policy=_trust(owner, fresh), max_session_duration=3600),  # noqa: E501
            _res("aws_iam_role.agent_readonly", "aws_iam_role", name="mypaisa-dev-agent-readonly", assume_role_policy=_trust(owner, FIXTURE_MFA), max_session_duration=14400),  # noqa: E501
            _res("aws_iam_role.developer", "aws_iam_role", name="mypaisa-dev-developer", assume_role_policy=_trust(f"arn:aws:iam::{acct}:root", FIXTURE_MFA), max_session_duration=14400),  # noqa: E501
            _res("aws_iam_role_policy_attachment.admin", "aws_iam_role_policy_attachment", role="mypaisa-admin", policy_arn=admin),  # noqa: E501
            _res("aws_iam_role_policy_attachment.agent_readonly_read", "aws_iam_role_policy_attachment", role="mypaisa-dev-agent-readonly", policy_arn=read_only),  # noqa: E501
            _res("aws_iam_role_policy_attachment.developer_admin", "aws_iam_role_policy_attachment", role="mypaisa-dev-developer", policy_arn=admin),  # noqa: E501
            _res("aws_iam_role_policy.ci_plan_lock", "aws_iam_role_policy", name="mypaisa-bootstrap-ci-plan-lock", role="mypaisa-ci-plan", policy=lock),  # noqa: E501
            _res("aws_iam_role_policy.agent_readonly_lock", "aws_iam_role_policy", name=AGENT_LOCK_POLICY, role=AGENT_ROLE, policy=dev_lock),  # noqa: E501
            _res('aws_iam_role.ci["dev-deploy"]', "aws_iam_role", name="mypaisa-ci-dev-deploy", assume_role_policy=_github_trust(FIXTURE_DEV_SUBJECTS)),  # noqa: E501
            _res("aws_iam_role.ci_image", "aws_iam_role", name=CI_IMAGE_ROLE, assume_role_policy=_github_trust(FIXTURE_DEV_SUBJECTS)),  # noqa: E501
            _res("aws_iam_role_policy.ci_image_push", "aws_iam_role_policy", name=CI_IMAGE_POLICY, role=CI_IMAGE_ROLE, policy="{}"),  # noqa: E501
        ]}},
        "configuration": {"root_module": {"resources": [
            {"address": f"aws_iam_role.{n}", "type": "aws_iam_role", "expressions": {"name": {"constant_value": n}}}
            for n in ("admin", "agent_readonly", "developer")
        ]}},
    }  # fmt: skip
    dev_resources = [
        _res("module.mypaisa.aws_iam_role.local_api[0]", "aws_iam_role", name=LOCAL_API_ROLE, permissions_boundary=boundary, assume_role_policy=_trust(f"arn:aws:iam::{acct}:role/mypaisa-dev-developer", None)),  # noqa: E501
    ]
    for key, role in TRIGGER_ROLES.items():
        dev_resources.append(_res(f'module.mypaisa.aws_iam_role.auth["{key}"]', "aws_iam_role", name=role, permissions_boundary=boundary))  # noqa: E501
        dev_resources += [
            _res(f'module.mypaisa.aws_iam_role_policy_attachment.auth["{key} {arn}"]', "aws_iam_role_policy_attachment", role=role, policy_arn=arn)  # noqa: E501
            for arn in sorted(TRIGGER_MANAGED)
        ]
        variables = {"MYPAISA_ENVIRONMENT": "dev", "MYPAISA_BROKER_KEY_PARAM": f"/mypaisa-agent/dev/auth/{key}"}
        dev_resources.append(_res(f'module.mypaisa.aws_lambda_function.auth["{key}"]', "aws_lambda_function", function_name=role, package_type="Image", environment=[{"variables": variables}]))  # noqa: E501
    dev = {
        "planned_values": {"root_module": {"child_modules": [{"address": "module.mypaisa", "resources": dev_resources}]}},
        "configuration": {"root_module": {"module_calls": {"mypaisa": {"module": {"resources": [
            {"address": f"aws_iam_role.{n}", "type": "aws_iam_role", "expressions": {"name": {"references": ["local.prefix"]}}}  # noqa: E501
            for n in ("local_api", "auth")
        ]}}}}},
    }  # fmt: skip
    return bootstrap, dev


def selftest() -> int:
    local, dev = "arn:aws:cognito-idp:us-east-1:1:userpool/L", "arn:aws:cognito-idp:us-east-1:1:userpool/D"
    stand_ins = {POOL_REFERENCE.format(key="local"): local, POOL_REFERENCE.format(key="dev"): dev}
    local_refs = [POOL_REFERENCE.format(key="local"), 'aws_cognito_user_pool.users["local"]', "aws_cognito_user_pool.users"]  # noqa: E501
    failures = 0

    def expect(name: str, fn: Any, refusal: str | None = None) -> None:
        nonlocal failures
        try:
            result = fn()
        except Refused as exc:
            ok = refusal is not None and refusal in str(exc)
            detail = f"refused: {exc}"
        except Exception as exc:  # noqa: BLE001 - a crash is a failure of the reader, never a pass
            ok, detail = False, f"crashed: {type(exc).__name__}: {exc}"
        else:
            ok = refusal is None and result is not False
            detail = "held" if result is not False else "did not hold"
        failures += not ok
        print(f"{'ok  ' if ok else 'FAIL'} {name}: {detail}" + ("" if ok else f" (wanted {refusal or 'a pass'})"))

    def rebuilt(plan: dict) -> dict:
        return json.loads(role_policies(plan, LOCAL_API_ROLE, stand_ins)[0])

    expect(
        "the unknown pool stands in as the laptop's",
        lambda: rebuilt(_dev_plan([None], local_refs))["Statement"][0]["Resource"] == [local],
    )
    expect(
        "the condition and actions are carried over",
        lambda: rebuilt(_dev_plan([None], local_refs))["Statement"][0]["Condition"] == {"StringEquals": {"aws:ResourceTag/env": ["dev"]}},
    )
    expect(
        "an unknown that refers to dev's pool stands in as dev's, never the laptop's",
        lambda: rebuilt(_dev_plan([None], [POOL_REFERENCE.format(key="dev")]))["Statement"][0]["Resource"] == [dev],
    )
    expect(
        "an unknown that refers to no pool is refused",
        lambda: rebuilt(_dev_plan([None], ["aws_dynamodb_table.core.arn"])),
        "the check stands in for exactly one of",
    )
    expect(
        "an unknown that refers to both pools is refused",
        lambda: rebuilt(_dev_plan([None], [*local_refs, POOL_REFERENCE.format(key="dev")])),
        "the check stands in for exactly one of",
    )
    expect(
        "two unknown resources are refused",
        lambda: rebuilt(_dev_plan([None, None], local_refs)),
        "2 unknown resource(s)",
    )
    expect(
        "an unknown outside the resources is refused",
        lambda: rebuilt(_dev_plan([None], local_refs, {"condition": [{"values": [True]}]})),
        "only a resource may stand in",
    )
    no_doc = _dev_plan([None], local_refs)
    no_doc["resource_changes"] = []
    expect("a document not read at apply is refused", lambda: rebuilt(no_doc), "is not read at apply")
    no_policy = _dev_plan([None], local_refs)
    no_policy["planned_values"]["root_module"]["child_modules"][0]["resources"] = []
    expect("a role with no inline policy is refused", lambda: rebuilt(no_policy), "gives mypaisa-dev-local-api no inline policy")
    known = _dev_plan([None], local_refs)
    known["planned_values"]["root_module"]["child_modules"][0]["resources"][0]["values"]["policy"] = '{"Statement": []}'
    expect("a known policy is taken as written", lambda: role_policies(known, LOCAL_API_ROLE, stand_ins) == ['{"Statement": []}'])

    owner = "arn:aws:iam::1:user/mypaisa-owner"
    mfa = {"Bool": {"aws:MultiFactorAuthPresent": "true"}}

    def trust(principal: str, condition: dict | None, action: Any = "sts:AssumeRole") -> str:
        st: dict[str, Any] = {"Effect": "Allow", "Action": action, "Principal": {"AWS": principal}}
        if condition:
            st["Condition"] = condition
        return json.dumps({"Statement": [st]})

    expect("the owner with MFA is the trust", lambda: trust_is(trust(owner, mfa), owner, mfa=True))
    expect("a trust without MFA is wrong", lambda: trust_is(trust(owner, None), owner, mfa=True) is False)
    expect("a trust in the whole account is wrong", lambda: trust_is(trust("arn:aws:iam::1:root", mfa), owner, mfa=True) is False)
    expect("a trust that also allows tagging is wrong", lambda: trust_is(trust(owner, mfa, ["sts:AssumeRole", "sts:TagSession"]), owner, mfa=True) is False)

    bootstrap = {"planned_values": {"root_module": {"resources": [
        {"address": "aws_iam_role_policy.g", "type": "aws_iam_role_policy", "values": {"name": "mypaisa-bootstrap-developer-guard", "policy": "{}"}},
        {"address": "aws_iam_role_policy.c", "type": "aws_iam_role_policy", "values": {"name": "mypaisa-bootstrap-ci-dev-guard", "policy": "{}"}},
        {"address": "aws_iam_role_policy.p", "type": "aws_iam_role_policy", "values": {"name": "mypaisa-bootstrap-ci-plan-no-contents", "policy": "{}"}},
    ]}}}  # fmt: skip
    expect("a bootstrap plan with no agents' denies is refused", lambda: guard_policies(bootstrap), "'agent-readonly'")
    keyed = {"planned_values": {"root_module": {"resources": [
        {"address": "aws_iam_access_key.k", "type": "aws_iam_access_key", "values": {"user": "mypaisa-owner"}},
    ]}}}  # fmt: skip
    expect("an access key in Terraform is found", lambda: sign_in_resources(keyed) == ["aws_iam_access_key.k"])
    keyed["planned_values"]["root_module"]["resources"][0]["type"] = "aws_iam_user_login_profile"
    expect("a login profile in Terraform is found", lambda: sign_in_resources(keyed) == ["aws_iam_access_key.k"])
    expect("a plan with neither is clean", lambda: sign_in_resources(bootstrap) == [])
    wholly = _dev_plan([], local_refs)
    wholly["resource_changes"][0]["change"]["after_unknown"]["statement"][0]["resources"] = True
    expect("a wholly unknown resource set stands in once", lambda: rebuilt(wholly)["Statement"][0]["Resource"] == [local])

    # The checks the simulator cannot make (review R1-a2, R1-f1, R1-f2, R1-f4 of MA-109): each mutation of a passing
    # pair of plans makes exactly the check it names WRONG, and nothing else.
    def wrong_after(mutate: Callable[[dict, dict], None], dockerfile: str = NO_WRAPPER_DOCKERFILE) -> list[str]:
        boot, dev_plan = _static_fixture()
        mutate(boot, dev_plan)
        return [label for held, label in static_checks(boot, dev_plan, FIXTURE_ACCT, dockerfile) if not held]

    def attach(role: str, arn: str) -> Callable[[dict, dict], None]:
        return lambda b, d: _resources(d).append(_res("x.y", "aws_iam_role_policy_attachment", role=role, policy_arn=arn))

    def add_to(which: int, rtype: str, **values: Any) -> Callable[[dict, dict], None]:
        return lambda b, d: _resources((b, d)[which]).append(_res(f"{rtype}.x", rtype, **values))

    def drop(which: int, keep: Callable[[dict], bool]) -> Callable[[dict, dict], None]:
        def mutate(b: dict, d: dict) -> None:
            plan = (b, d)[which]
            _resources(plan)[:] = [r for r in _resources(plan) if keep(r)]

        return mutate

    def set_values(which: int, address: str, **values: Any) -> Callable[[dict, dict], None]:
        def mutate(b: dict, d: dict) -> None:
            next(r for r in _resources((b, d)[which]) if r["address"] == address)["values"].update(values)

        return mutate

    def configure(which: int, address: str, argument: str) -> Callable[[dict, dict], None]:
        def mutate(b: dict, d: dict) -> None:
            module = (b, d)[which]["configuration"]["root_module"]
            module = module["module_calls"]["mypaisa"]["module"] if which else module
            next(r for r in module["resources"] if r["address"] == address)["expressions"][argument] = {"constant_value": []}

        return mutate

    def env_adds(name: str) -> Callable[[dict, dict], None]:
        def mutate(b: dict, d: dict) -> None:
            fn = next(r for r in _resources(d) if r["address"] == 'module.mypaisa.aws_lambda_function.auth["dev"]')
            fn["values"]["environment"][0]["variables"][name] = "x"

        return mutate

    admin_arn, owner_arn = "arn:aws:iam::aws:policy/AdministratorAccess", f"arn:aws:iam::{FIXTURE_ACCT}:user/{OWNER_USER}"
    trigger_dev, trigger_local = (TRIGGER_MANAGED_LABEL.format(role=r) for r in TRIGGER_ROLES.values())
    for name, mutate, want, *dockerfile in (
        ("the fixture's plans pass every check", lambda b, d: None, []),
        ("an access key in bootstrap's plan", add_to(0, "aws_iam_access_key", user=OWNER_USER), [NO_STORED_SIGN_IN]),
        ("a login profile in dev's plan", add_to(1, "aws_iam_user_login_profile", user=OWNER_USER), [NO_STORED_SIGN_IN]),
        ("a third managed policy on a trigger role", attach(TRIGGER_ROLES["dev"], admin_arn), [trigger_dev]),
        ("AWSLambdaBasicExecutionRole on a trigger role", attach(TRIGGER_ROLES["local"], "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"), [trigger_local]),  # noqa: E501
        ("a trigger role short of X-Ray", drop(1, lambda r: not (r["values"].get("role") == TRIGGER_ROLES["local"] and "XRay" in str(r["values"].get("policy_arn")))), [trigger_local]),  # noqa: E501
        ("an exclusive policy attachment naming a trigger role", add_to(1, "aws_iam_policy_attachment", roles=[TRIGGER_ROLES["dev"]], policy_arn=admin_arn), [trigger_dev]),  # noqa: E501
        ("a managed policy on the local api's role", attach(LOCAL_API_ROLE, admin_arn), [LOCAL_API_NO_MANAGED]),
        ("a managed policy attached to the owner", add_to(0, "aws_iam_user_policy_attachment", user=OWNER_USER, policy_arn=admin_arn), [OWNER_NOTHING_ATTACHED]),  # noqa: E501
        ("an exclusive policy attachment naming the owner", add_to(0, "aws_iam_policy_attachment", users=[OWNER_USER], policy_arn=admin_arn), [OWNER_NOTHING_ATTACHED]),  # noqa: E501
        ("the owner in a group by its user", add_to(0, "aws_iam_user_group_membership", user=OWNER_USER, groups=["admins"]), [OWNER_NOTHING_ATTACHED, NO_GROUPS]),  # noqa: E501
        ("the owner in a group by the group", add_to(0, "aws_iam_group_membership", users=[OWNER_USER], group="admins"), [OWNER_NOTHING_ATTACHED, NO_GROUPS]),  # noqa: E501
        ("a group with AdministratorAccess", add_to(0, "aws_iam_group_policy_attachment", group="admins", policy_arn=admin_arn), [NO_GROUPS]),  # noqa: E501
        ("a group", add_to(1, "aws_iam_group", name="admins"), [NO_GROUPS]),
        ("a second inline policy on the owner", add_to(0, "aws_iam_user_policy", user=OWNER_USER, name="more", policy="{}"), [OWNER_ONE_POLICY]),  # noqa: E501
        ("inline_policy on a trigger role", configure(1, "aws_iam_role.auth", "inline_policy"), [NO_ROLE_SIDE_POLICIES]),
        ("managed_policy_arns on the admin role", configure(0, "aws_iam_role.admin", "managed_policy_arns"), [NO_ROLE_SIDE_POLICIES]),
        ("the admin's trust with no MFA age", set_values(0, "aws_iam_role.admin", assume_role_policy=_trust(owner_arn, mfa)), [ADMIN_FRESH_MFA]),  # noqa: E501
        ("the agents' role without the state lock", drop(0, lambda r: r["address"] != "aws_iam_role_policy.agent_readonly_lock"), [AGENT_LOCK]),  # noqa: E501
        ("the agents' role on ci-plan's lock, prod's lock files included (R2-f3)", set_values(0, "aws_iam_role_policy.agent_readonly_lock", policy=_lock("arn:aws:s3:::wealth-tracker-tfstate/mypaisa-agent/*.tflock")), [AGENT_LOCK]),  # noqa: E501
        ("the agents' lock with prod's lock file beside dev's", set_values(0, "aws_iam_role_policy.agent_readonly_lock", policy=_lock(["arn:aws:s3:::wealth-tracker-tfstate/mypaisa-agent/dev/*.tflock", "arn:aws:s3:::wealth-tracker-tfstate/mypaisa-agent/prod/infra.tfstate.tflock"])), [AGENT_LOCK]),  # noqa: E501
        ("the agents' lock that may also read an object", set_values(0, "aws_iam_role_policy.agent_readonly_lock", policy=json.dumps({"Statement": [{"Effect": "Allow", "Action": ["s3:PutObject", "s3:DeleteObject", "s3:GetObject"], "Resource": "arn:aws:s3:::wealth-tracker-tfstate/mypaisa-agent/dev/*.tflock"}]})), [AGENT_LOCK]),  # noqa: E501
        ("ci-image trusted from main alone, so the release's dev job cannot keep (R2-a2)", set_values(0, "aws_iam_role.ci_image", assume_role_policy=_github_trust(FIXTURE_DEV_SUBJECTS[:1])), [CI_IMAGE_TRUST]),  # noqa: E501
        ("ci-image trusted from prod's environment too", set_values(0, "aws_iam_role.ci_image", assume_role_policy=_github_trust([*FIXTURE_DEV_SUBJECTS, f"{FIXTURE_REPO_SUBJECT}:environment:prod"])), [CI_IMAGE_TRUST]),  # noqa: E501
        ("ci-image trusted from pull requests in place of dev", set_values(0, "aws_iam_role.ci_image", assume_role_policy=_github_trust([FIXTURE_DEV_SUBJECTS[0], f"{FIXTURE_REPO_SUBJECT}:pull_request"])), [CI_IMAGE_TRUST]),  # noqa: E501
        ("ci-image trusted from any ref by StringLike", set_values(0, "aws_iam_role.ci_image", assume_role_policy=_github_trust([f"{FIXTURE_REPO_SUBJECT}:*"], "StringLike")), [CI_IMAGE_TRUST]),  # noqa: E501
        ("ci-image trusted from another repository's dev environment", set_values(0, "aws_iam_role.ci_image", assume_role_policy=_github_trust([FIXTURE_DEV_SUBJECTS[0], "repo:other@9/repo@8:environment:dev"])), [CI_IMAGE_TRUST]),  # noqa: E501
        ("ci-image trusted from a wildcard repository, as ci-dev-deploy", lambda b, d: [set_values(0, a, assume_role_policy=_github_trust(["repo:*:ref:refs/heads/main", "repo:*:environment:dev"]))(b, d) for a in ("aws_iam_role.ci_image", 'aws_iam_role.ci["dev-deploy"]')], [CI_IMAGE_TRUST]),  # noqa: E501
        ("a managed policy on ci-image", add_to(0, "aws_iam_role_policy_attachment", role=CI_IMAGE_ROLE, policy_arn=admin_arn), [CI_IMAGE_POLICIES]),  # noqa: E501
        ("a second inline policy on ci-image", add_to(0, "aws_iam_role_policy", role=CI_IMAGE_ROLE, name="more", policy="{}"), [CI_IMAGE_POLICIES]),  # noqa: E501
        ("Application Signals on a trigger role while the image has no wrapper (R2-f6)", attach(TRIGGER_ROLES["dev"], "arn:aws:iam::aws:policy/CloudWatchLambdaApplicationSignalsExecutionRolePolicy"), [trigger_dev]),  # noqa: E501
        ("the wrapper on an image function while the image has none", env_adds("AWS_LAMBDA_EXEC_WRAPPER"), [NO_WRAPPER_WITHOUT_LAYER]),  # noqa: E501
        ("an OTEL_ setting on an image function while the image has none", env_adds("OTEL_SERVICE_NAME"), [NO_WRAPPER_WITHOUT_LAYER]),  # noqa: E501
        ("the wrapper once the image carries it", env_adds("AWS_LAMBDA_EXEC_WRAPPER"), [], WRAPPER_DOCKERFILE),
        ("a broker trigger that is no image function", set_values(1, 'module.mypaisa.aws_lambda_function.auth["local"]', package_type="Zip"), [TRIGGERS_ARE_IMAGES]),  # noqa: E501
        ("a dev plan with no function", drop(1, lambda r: r["type"] != "aws_lambda_function"), [TRIGGERS_ARE_IMAGES]),
    ):
        expect(f"plans: {name}", lambda m=mutate, w=want, df=dockerfile: wrong_after(m, *df) == w)

    # No value read from a plan reaches the output, however a resource names or fills it (CodeQL's
    # py/clear-text-logging-sensitive-data on PR #214): only the check's own words are printed.
    planted = ("planted-value-never-printed-1", "planted-value-never-printed-2", "planted-address-never-printed")

    def nothing_planted_printed() -> bool:
        boot, dev_plan = _static_fixture()
        _resources(boot).append(_res(f"aws_iam_access_key.{planted[2]}", "aws_iam_access_key", user=OWNER_USER, secret=planted[0], ses_smtp_password_v4=planted[1]))  # noqa: E501
        _resources(dev_plan).append(_res(f"aws_iam_user_login_profile.{planted[2]}", "aws_iam_user_login_profile", user=OWNER_USER, password=planted[0]))  # noqa: E501
        printed = io.StringIO()
        with contextlib.redirect_stdout(printed):
            wrong = report(static_checks(boot, dev_plan, FIXTURE_ACCT, NO_WRAPPER_DOCKERFILE))
        text = printed.getvalue()
        return wrong == 1 and f"WRONG {NO_STORED_SIGN_IN}" in text and not any(p in text for p in planted)

    expect("a planted password, key and address never reach the output", nothing_planted_printed)

    # The simulator's refusals name the case's placeholder, never the resource or the account (review R2-a6 of MA-109).
    real_arn = f"arn:aws:ssm:us-east-1:{FIXTURE_ACCT}:parameter/mypaisa-agent/prod/anthropic/api_key"
    placeholder = "developer ssm:GetParameter arn:aws:ssm:us-east-1:<acct>:parameter/mypaisa-agent/prod/anthropic/api_key"

    def cli_refuses(*_args: Any, **_kwargs: Any) -> subprocess.CompletedProcess:
        stderr = f"An error occurred (InvalidInput) when calling the SimulateCustomPolicy operation: bad {real_arn}"
        return subprocess.CompletedProcess(args=["aws"], returncode=254, stdout="", stderr=stderr)

    def cli_hangs(*_args: Any, **_kwargs: Any) -> subprocess.CompletedProcess:
        raise subprocess.TimeoutExpired(cmd="aws", timeout=60)

    def refusal_shows_placeholder(runner: Callable[..., subprocess.CompletedProcess]) -> bool:
        try:
            simulate(["{}"], "ssm:GetParameter", real_arn, {}, None, label=placeholder, run_cmd=runner)
        except Refused as exc:
            return placeholder in str(exc) and FIXTURE_ACCT not in str(exc) and real_arn not in str(exc)
        return False

    expect("simulate: a refusal names the case's placeholder, never the account or the ARN", lambda: refusal_shows_placeholder(cli_refuses))  # noqa: E501
    expect("simulate: a timeout names the case's placeholder, never the account or the ARN", lambda: refusal_shows_placeholder(cli_hangs))  # noqa: E501

    # The image functions against the Dockerfile (review R1-f1 of MA-109), the repository's own files first: they fail
    # without the fix (the triggers merged the OpenTelemetry environment; the image check imported the api alone).
    def contract_wrong(tf: str, dockerfile: str = NO_WRAPPER_DOCKERFILE) -> list[str]:
        return [label for held, label in image_contract({"m.tf": tf}, dockerfile) if not held]

    tf_files = {str(p.relative_to(REPO)): p.read_text() for p in sorted((REPO / "infra" / "modules").rglob("*.tf"))}
    repo_dockerfile = (REPO / "Dockerfile").read_text()

    def mutated(text: str, old: str, new: str) -> str:
        """A copy of a file with one change; an anchor not found exactly once fails the case, never passes it
        (lesson 16)."""
        if text.count(old) != 1:
            raise AssertionError(f"the mutation's anchor is in the file {text.count(old)} times, not once")
        return text.replace(old, new)

    def repo_wrong(dockerfile: str, tf: dict[str, str] | None = None) -> list[str]:
        return [label for held, label in image_contract(tf or tf_files, dockerfile) if not held]

    wrapped_tf = GOOD_IMAGE_TF.replace("variables = { MYPAISA_ENVIRONMENT = var.env }", 'variables = merge(local.otel_environment["auth"], {})')  # noqa: E501
    no_handler_import = _dockerfile('RUN python3 -c "import mypaisa_agent.api.app"\n')
    handler_wrong = "aws_lambda_function.auth's handler module mypaisa_agent.handlers.cognito is imported by the Dockerfile's check"  # noqa: E501
    expect("image: the repository's own Terraform and Dockerfile hold", lambda: repo_wrong(repo_dockerfile) == [])
    expect("image: an image function, a comment and a zip function's wrapper aside, holds", lambda: contract_wrong(GOOD_IMAGE_TF) == [])  # noqa: E501
    expect("image: the OpenTelemetry environment on an image function without the wrapper is WRONG", lambda: [w.split(": ", 1)[1] for w in contract_wrong(wrapped_tf)] == [f"aws_lambda_function.auth sets no wrapper and no OTEL_ setting while the Dockerfile has no {OTEL_WRAPPER}"])  # noqa: E501
    expect("image: the same holds once the Dockerfile carries the wrapper", lambda: contract_wrong(wrapped_tf, WRAPPER_DOCKERFILE) == [])  # noqa: E501
    expect("image: the wrapper in a Dockerfile comment does not count", lambda: len(contract_wrong(wrapped_tf, NO_WRAPPER_DOCKERFILE + f"# COPY {OTEL_WRAPPER}\n")) == 1)  # noqa: E501
    expect("image: a handler the Dockerfile does not import is WRONG", lambda: [w.split(": ", 1)[1] for w in contract_wrong(GOOD_IMAGE_TF, no_handler_import)] == [handler_wrong])  # noqa: E501

    # Review R2-f1's three mutated copies of the repository's own files: each passed the old reader.
    env_line = f"ENV AWS_LAMBDA_EXEC_WRAPPER={OTEL_WRAPPER}\n"
    lambda_from = next(line for line in repo_dockerfile.splitlines(keepends=True) if re.match(r"FROM\s.*\sAS\s+lambda\s*$", line, re.I))  # noqa: E501
    env_no_layer = mutated(repo_dockerfile, lambda_from, lambda_from + env_line)
    auth_tf = "infra/modules/mypaisa/auth_lambda.tf"
    tf_wrapped = {**tf_files, auth_tf: mutated(tf_files[auth_tf], "MYPAISA_ENVIRONMENT      = var.env", f'MYPAISA_ENVIRONMENT      = var.env\n      AWS_LAMBDA_EXEC_WRAPPER  = "{OTEL_WRAPPER}"')}  # noqa: E501
    import_check = next(line for line in repo_dockerfile.splitlines(keepends=True) if "python3 -c" in line and line.startswith("RUN"))  # noqa: E501
    handler_import = "from mypaisa_agent.handlers.cognito import handler; assert callable(handler)"
    import_commented = mutated(repo_dockerfile, import_check, f'# python3 -c "{handler_import}"\n' + mutated(import_check, f"; {handler_import}", ""))  # noqa: E501
    expect("image: R2-f1 (1) ENV AWS_LAMBDA_EXEC_WRAPPER with no layer is WRONG", lambda: repo_wrong(env_no_layer) == [DOCKERFILE_ENV_WRAPPER])  # noqa: E501
    expect("image: R2-f1 (2) the wrapper in both the ENV and the Terraform is WRONG twice", lambda: [w.split(": ", 1)[-1] for w in repo_wrong(env_no_layer, tf_wrapped)] == [DOCKERFILE_ENV_WRAPPER, f"aws_lambda_function.auth sets no wrapper and no OTEL_ setting while the Dockerfile has no {OTEL_WRAPPER}"])  # noqa: E501
    expect("image: R2-f1 (3) the handler's import moved into a comment is WRONG", lambda: [w.split(": ", 1)[-1] for w in repo_wrong(import_commented)] == [handler_wrong])  # noqa: E501

    # What puts the file, and what does not; where the file must be put; and what the reader refuses.
    def wrapper_seen(lambda_stage: str, build: str = FIXTURE_IMPORT_CHECK) -> bool:
        return dockerfile_has_wrapper(_dockerfile(build, lambda_stage))

    for name, stage, seen in (
        ("COPY to the path", f"COPY --from=otel {OTEL_WRAPPER} {OTEL_WRAPPER}\n", True),
        ("ADD to the path", f"ADD otel/otel-instrument {OTEL_WRAPPER}\n", True),
        ("COPY of the file into /opt/", "COPY --chmod=755 layer/otel-instrument /opt/\n", True),
        ("COPY in exec form", f'COPY ["layer/otel-instrument", "{OTEL_WRAPPER}"]\n', True),
        ("RUN cp to the path", f"RUN cp /tmp/otel/otel-instrument {OTEL_WRAPPER} && chmod +x {OTEL_WRAPPER}\n", True),
        ("RUN curl -o the path, continued", f"RUN curl -fsSL \\\n    -o {OTEL_WRAPPER} https://example.invalid/x\n", True),
        ("ENV naming the path", f"ENV AWS_LAMBDA_EXEC_WRAPPER={OTEL_WRAPPER}\n", False),
        ("RUN that only tests the path", f"RUN test -x {OTEL_WRAPPER}\n", False),
        ("RUN that copies the path elsewhere", f"RUN cp {OTEL_WRAPPER} /tmp/x\n", False),
        ("RUN that puts it only in a shell comment", f"RUN true # cp x {OTEL_WRAPPER}\n", False),
        ("COPY to another path", "COPY layer/otel-instrument /opt/otel/\n", False),
        ("COPY of the whole layer into /opt/", "COPY --from=otel /opt/ /opt/\n", False),
        ("a comment line inside a continued RUN", f"RUN true \\\n# cp x {OTEL_WRAPPER}\n    && true\n", False),
    ):
        expect(f"image: the wrapper by {name}: {'seen' if seen else 'not seen'}", lambda s=stage, w=seen: wrapper_seen(s) is w)  # noqa: E501
    expect("image: the wrapper put only in the build stage is not the lambda image's", lambda: wrapper_seen("", FIXTURE_IMPORT_CHECK + f"COPY otel-instrument {OTEL_WRAPPER}\n") is False)  # noqa: E501
    expect("image: the wrapper put in a stage the lambda target is built FROM counts", lambda: dockerfile_has_wrapper(f"FROM base AS otel\nCOPY x {OTEL_WRAPPER}\nFROM otel AS lambda\n" + FIXTURE_IMPORT_CHECK))  # noqa: E501
    expect("image: ENV AWS_LAMBDA_EXEC_WRAPPER beside the file holds", lambda: dockerfile_env_holds(_dockerfile(lambda_stage=f"COPY x {OTEL_WRAPPER}\n{env_line}")))  # noqa: E501
    expect("image: ENV AWS_LAMBDA_EXEC_WRAPPER in a continued ENV is seen", lambda: dockerfile_env_holds(_dockerfile(lambda_stage=f"ENV A=1 \\\n    AWS_LAMBDA_EXEC_WRAPPER={OTEL_WRAPPER}\n")) is False)  # noqa: E501
    expect("image: ENV AWS_LAMBDA_EXEC_WRAPPER in the stream stage with no file is WRONG", lambda: dockerfile_env_holds(NO_WRAPPER_DOCKERFILE + f"FROM base AS stream\n{env_line}") is False)  # noqa: E501
    expect("image: an import in a RUN's shell comment does not count", lambda: contract_wrong(GOOD_IMAGE_TF, _dockerfile(f'RUN python3 -c "import mypaisa_agent.api.app" # python3 -c "{handler_import}"\n')) == [f"m.tf: {handler_wrong}"])  # noqa: E501
    expect("image: an import in a comment inside the Python does not count", lambda: contract_wrong(GOOD_IMAGE_TF, _dockerfile(f'RUN python3 -c "import mypaisa_agent.api.app # {handler_import}"\n')) == [f"m.tf: {handler_wrong}"])  # noqa: E501
    expect("image: an import on a continued RUN line counts", lambda: contract_wrong(GOOD_IMAGE_TF, _dockerfile(f'RUN PYTHONPATH=/opt/pkg \\\n    python3 -c "import mypaisa_agent.api.app; {handler_import}"\n')) == [])  # noqa: E501
    expect("image: a Dockerfile with no import check is refused", lambda: contract_wrong(GOOD_IMAGE_TF, "FROM x AS lambda\n"), "no python3 -c")  # noqa: E501
    expect("image: a Dockerfile with no lambda stage is refused", lambda: contract_wrong(GOOD_IMAGE_TF, "FROM x AS build\n" + FIXTURE_IMPORT_CHECK), "no lambda stage")  # noqa: E501
    expect("image: a directive that changes the escape character is refused", lambda: dockerfile_instructions("# escape=`\nFROM x AS lambda\n"), "escape character")  # noqa: E501
    expect("image: a heredoc is refused", lambda: dockerfile_instructions("FROM x AS lambda\nRUN <<EOF\necho hi\nEOF\n"), "heredoc")  # noqa: E501
    expect("image: a line that starts no instruction is refused", lambda: dockerfile_instructions("FROM x AS lambda\nTOUCH /opt/otel-instrument\n"), "starts no instruction")  # noqa: E501
    expect("image: a file that ends inside an instruction is refused", lambda: dockerfile_instructions("FROM x AS lambda\nRUN true \\\n"), "ends inside")  # noqa: E501
    expect("image: Terraform with no image function is refused", lambda: contract_wrong('resource "aws_lambda_function" "z" {\n  runtime = "python3.13"\n}\n'), "the check read nothing")  # noqa: E501
    expect("image: an image function with no handler is refused", lambda: contract_wrong('resource "aws_lambda_function" "z" {\n  package_type = "Image"\n}\n'), "names no handler")  # noqa: E501
    expect("image: a block that never closes is refused", lambda: contract_wrong(GOOD_IMAGE_TF.rsplit("}", 1)[0]), "never closes")  # noqa: E501
    expect("image: a /* */ comment is refused", lambda: contract_wrong("/* x */\n" + GOOD_IMAGE_TF), "opens a /* */ comment")

    # Review R3-a7: imports count only from the stages the lambda target is built from, and an import check that can
    # swallow its failure is refused. The repository's own Dockerfile, mutated: both passed the round-2 reader.
    moved_check = mutated(repo_dockerfile, import_check, "").rstrip("\n") + "\nFROM build AS check\n" + import_check
    swallowed = mutated(repo_dockerfile, import_check, import_check.rstrip("\n") + " || true\n")
    handler_check = f'RUN python3 -c "{handler_import}"\n'
    api_only = 'RUN python3 -c "import mypaisa_agent.api.app"\n'
    expect("image: R3-a7 (1) the import check moved to a final FROM build AS check stage is refused", lambda: repo_wrong(moved_check), "runs no python3 -c")  # noqa: E501
    expect("image: R3-a7 (2) '|| true' after the repository's import check is refused", lambda: repo_wrong(swallowed), "can swallow its failure")  # noqa: E501
    expect("image: the handler's import in a stage the lambda target never builds is WRONG", lambda: contract_wrong(GOOD_IMAGE_TF, _dockerfile(api_only) + f"FROM build AS check\n{handler_check}") == [f"m.tf: {handler_wrong}"])  # noqa: E501
    expect("image: the handler's import in the stream stage alone is WRONG", lambda: contract_wrong(GOOD_IMAGE_TF, _dockerfile(api_only) + f"FROM base AS stream\n{handler_check}") == [f"m.tf: {handler_wrong}"])  # noqa: E501
    expect("image: an import in a stage the lambda target is built FROM counts", lambda: contract_wrong(GOOD_IMAGE_TF, f"FROM base AS build\n{FIXTURE_IMPORT_CHECK}FROM build AS lambda\n") == [])  # noqa: E501
    expect("image: an import in a stage the lambda target mounts (RUN --mount from=) counts", lambda: contract_wrong(GOOD_IMAGE_TF, f"FROM base AS check\n{FIXTURE_IMPORT_CHECK}FROM base AS lambda\nRUN --mount=type=bind,from=check,source=/x,target=/y true\n") == [])  # noqa: E501
    expect("image: an import in a stage COPY --from names by number counts", lambda: contract_wrong(GOOD_IMAGE_TF, f"FROM base\n{FIXTURE_IMPORT_CHECK}FROM base AS lambda\nCOPY --from=0 /opt/pkg /var/task\n") == [])  # noqa: E501
    for name, tail in (("'; true'", "; true"), ("'| tee'", " | tee /tmp/log"), ("a background '&'", " & wait"), ("set +e first", None), ("'!' first", None)):  # noqa: E501
        run = handler_check.rstrip("\n") + tail + "\n" if tail else handler_check.replace("RUN ", "RUN set +e && " if "set" in name else "RUN ! ", 1)  # noqa: E501
        expect(f"image: an import check followed or led by {name} is refused", lambda r=run: contract_wrong(GOOD_IMAGE_TF, _dockerfile(api_only + r)), "can swallow its failure")  # noqa: E501
    for name, run in (("'&&' before it", "RUN true && " + handler_check[4:]), ("'2>&1' after it", handler_check.rstrip("\n") + " 2>&1\n")):  # noqa: E501
        expect(f"image: an import check with {name} holds", lambda r=run: contract_wrong(GOOD_IMAGE_TF, _dockerfile(api_only + r)) == [])  # noqa: E501
    expect("image: a single-quoted backslash closes its quote, so the comment after it hides the import", lambda: contract_wrong(GOOD_IMAGE_TF, _dockerfile(api_only.rstrip("\n") + f" && echo '\\' # python3 -c \"{handler_import}\"\n")) == [f"m.tf: {handler_wrong}"])  # noqa: E501

    # Review R3-a8: a later RUN that removes or moves the wrapper is refused; a write counts only outside quotes.
    put = f"COPY --from=otel {OTEL_WRAPPER} {OTEL_WRAPPER}\n"
    for name, later in (
        ("rm -f the path", f"RUN rm -f {OTEL_WRAPPER}\n"),
        ("rm of the quoted path", f'RUN rm -f "{OTEL_WRAPPER}"\n'),
        ("mv of the path elsewhere", f"RUN mv {OTEL_WRAPPER} {OTEL_WRAPPER}.off\n"),
        ("rm -rf /opt", "RUN rm -rf /opt\n"),
        ("rm of a glob under /opt", "RUN rm -f /opt/otel-*\n"),
        ("find /opt -delete", "RUN find /opt -name otel-instrument -delete\n"),
        ("rm after '&&'", f"RUN true && rm {OTEL_WRAPPER}\n"),
    ):
        expect(f"image: R3-a8 a RUN after the wrapper's COPY by {name} is refused", lambda s=put + later: wrapper_seen(s), "removes or moves")  # noqa: E501
    expect("image: R3-a8 a removal in a stage built FROM the one that put the wrapper is refused", lambda: dockerfile_has_wrapper(f"FROM base AS otel\nCOPY x {OTEL_WRAPPER}\nFROM otel AS lambda\nRUN rm {OTEL_WRAPPER}\n" + FIXTURE_IMPORT_CHECK), "removes or moves")  # noqa: E501
    expect("image: R3-a8 ENV AWS_LAMBDA_EXEC_WRAPPER after the file is removed is refused", lambda: dockerfile_env_holds(_dockerfile(lambda_stage=f"{put}RUN rm {OTEL_WRAPPER}\n{env_line}")), "removes or moves")  # noqa: E501
    for name, stage, seen in (
        ("a removal before the COPY", f"RUN rm -f {OTEL_WRAPPER}\n{put}", True),
        ("an echo that names rm after the COPY", f'{put}RUN echo "rm {OTEL_WRAPPER}"\n', True),
        ("a mv onto the path", f"RUN mv /tmp/otel-instrument {OTEL_WRAPPER}\n", True),
        ("a cp inside double quotes (R3-a8)", f'RUN echo "x; cp a {OTEL_WRAPPER};"\n', False),
        ("a redirect inside single quotes (R3-a8)", f"RUN echo '> {OTEL_WRAPPER} '\n", False),
        ("a redirect after a single-quoted backslash's comment (R3-a8)", f"RUN echo '\\' # > {OTEL_WRAPPER}\n", False),
        ("a cp onto the quoted path, which this reader leaves unseen", f'RUN cp x "{OTEL_WRAPPER}"\n', False),
    ):
        expect(f"image: the wrapper by {name}: {'seen' if seen else 'not seen'}", lambda s=stage, w=seen: wrapper_seen(s) is w)  # noqa: E501
    expect("image: a RUN whose quote never closes is refused", lambda: wrapper_seen("RUN echo 'abc\n"), "never closes")

    # The HCL reader the ecr and guard checks share: strings as HCL reads them, heredocs kept, comments out.
    expect("hcl: a # after an escaped quote is a comment", lambda: strip_hcl_comments('a = "x\\"" # "ecr:PutImage",') == 'a = "x\\"" ')  # noqa: E501
    expect("hcl: a # inside a string, or inside a template's string, is not a comment", lambda: strip_hcl_comments('a = "x # ${f("#")}"') == 'a = "x # ${f("#")}"')  # noqa: E501
    expect("hcl: a heredoc's lines are kept as written", lambda: strip_hcl_comments('a = <<-EOT\n  # " kept\n  EOT\nb = 1 # c') == 'a = <<-EOT\n  # " kept\n  EOT\nb = 1 ')  # noqa: E501
    expect("hcl: a heredoc that never ends is refused", lambda: strip_hcl_comments("a = <<EOT\nx\n"), "heredoc never ends")  # noqa: E501
    expect("hcl: a string that never closes on its line is refused", lambda: strip_hcl_comments('a = "x\nb = 1'), "never closes")  # noqa: E501

    # The repository's lifecycle keeps the image an environment runs (review R1-a1 and R2-a1 of MA-109): the
    # repository's own ecr.tf holds, and each mutated copy is WRONG or refused, as named. The old ledger check (a
    # regex on the file's text) passed every one of them but the last.
    ecr_text = (REPO / ECR_FILE).read_text()
    live_selection = 'selection    = { tagStatus = "tagged", tagPrefixList = ["live-"]'
    live_count = 'tagPrefixList = ["live-"], countType = "imageCountMoreThan", countNumber = 50'

    def ecr_wrong(text: str) -> list[str]:
        return [label for held, label in ecr_contract(text) if not held]

    expect("ecr: the repository's own lifecycle holds", lambda: ecr_wrong(ecr_text) == [])
    expect("ecr: the live- rule moved behind the target rules is WRONG", lambda: ecr_wrong(mutated(ecr_text, "rulePriority = 2", "rulePriority = 9")) == [ECR_LIVE_FIRST])  # noqa: E501
    expect("ecr: the target rules moved ahead of the live- rule is WRONG", lambda: ecr_wrong(mutated(mutated(ecr_text, "rulePriority = 2", "rulePriority = 7"), "rulePriority = i + 3", "rulePriority = i + 2")) == [ECR_LIVE_FIRST])  # noqa: E501
    expect("ecr: the live- rule's selection commented out is refused", lambda: ecr_wrong(mutated(ecr_text, live_selection, f"# {live_selection}")), "has no selection")  # noqa: E501
    expect("ecr: the live- rule turned into sinceImagePushed is WRONG", lambda: ecr_wrong(mutated(ecr_text, live_count, live_count.replace('countType = "imageCountMoreThan"', 'countType = "sinceImagePushed", countUnit = "days"'))) == [ECR_LIVE_COUNTS])  # noqa: E501
    expect("ecr: the live- rule keeping 49 is WRONG", lambda: ecr_wrong(mutated(ecr_text, live_count, live_count.replace("50", "49"))) == [ECR_LIVE_KEEPS])  # noqa: E501
    expect("ecr: no live- rule is WRONG", lambda: ecr_wrong(mutated(ecr_text, 'tagPrefixList = ["live-"]', 'tagPrefixList = ["kept-"]')) == [ECR_LIVE_ONE])  # noqa: E501
    expect("ecr: two rules with one priority are refused", lambda: ecr_wrong(mutated(ecr_text, "rulePriority = 2", "rulePriority = 3")), "share a rulePriority")  # noqa: E501
    expect("ecr: a priority this reader cannot work out is refused", lambda: ecr_wrong(mutated(ecr_text, "rulePriority = i + 3", "rulePriority = local.base + i")), "cannot work out")  # noqa: E501
    expect("ecr: a for expression this reader does not take is refused", lambda: ecr_wrong(mutated(ecr_text, 'for i, target in ["lambda", "stream"]', "for i, target in local.targets")), "does not take")  # noqa: E501
    expect("ecr: no lifecycle policy is refused", lambda: ecr_wrong(""), "not one")
    expect("ecr: a /* */ comment is refused", lambda: ecr_wrong("/* x */\n" + ecr_text), "opens a /* */ comment")

    # Review R3-a6: rules this reader cannot see are refused, never skipped.
    concat_open = "    rules = concat(\n"
    for_close = '        action       = { type = "expire" }\n      }],\n    )'
    expect("ecr: R3-a6 local.extra_rules added to concat is refused", lambda: ecr_wrong(mutated(ecr_text, concat_open, "    rules = concat(local.extra_rules,\n")), "this reader cannot read it")  # noqa: E501
    expect("ecr: a var. list added to concat is refused", lambda: ecr_wrong(mutated(ecr_text, concat_open, "    rules = concat(var.more_rules,\n")), "this reader cannot read it")  # noqa: E501
    expect("ecr: a module's output added to concat is refused", lambda: ecr_wrong(mutated(ecr_text, concat_open, "    rules = concat(module.x.rules,\n")), "this reader cannot read it")  # noqa: E501
    expect("ecr: the rules built by another function is refused", lambda: ecr_wrong(mutated(ecr_text, concat_open, "    rules = flatten(\n")), "this reader cannot read it")  # noqa: E501
    expect("ecr: a for expression with an if clause is refused", lambda: ecr_wrong(mutated(ecr_text, for_close, for_close.replace("}],", '} if target != ""],'))), "this reader cannot read it")  # noqa: E501
    expect("ecr: a rule with no rulePriority is refused", lambda: ecr_wrong(mutated(ecr_text, "        rulePriority = 1\n", "")), "sets no rulePriority")  # noqa: E501
    expect("ecr: an escaped quote in a rule's description holds", lambda: ecr_wrong(mutated(ecr_text, '"Untagged images go after a day"', '"Untagged images go \\"after\\" a day"')) == [])  # noqa: E501

    # Review R3-a2: the shared-image deny and ci-image's trust, as the repository's own files write them, held offline;
    # each mutated copy is WRONG or refused as named.
    guard_text = (REPO / GUARD_FILE).read_text()

    def guard_wrong(guard: str = guard_text, ecr: str = ecr_text) -> list[str]:
        return [label for held, label in guard_contract(guard, ecr) if not held]

    put_line = '      "ecr:PutImage",\n'
    deny_head = f'    sid    = "{GUARD_SID}"\n    effect = "Deny"\n'
    deny_actions = deny_head + "    actions = [\n"
    deny_resources = '    ]\n    resources = ["arn:aws:ecr:*:${local.account_id}:repository/mypaisa"]\n'
    guard_dev_head = 'data "aws_iam_policy_document" "guard_dev" {\n  source_policy_documents = [data.aws_iam_policy_document.guard_common.json]\n'  # noqa: E501
    subjects = 'values   = ["${local.repo_subject}:ref:refs/heads/main", "${local.repo_subject}:environment:dev"]'
    sub_test = '      test     = "StringEquals"\n      variable = "token.actions.githubusercontent.com:sub"'
    aud_values = 'values   = ["sts.amazonaws.com"]'
    trust_role = "assume_role_policy   = data.aws_iam_policy_document.ci_image_trust.json"
    overriding = f'  statement {{\n    sid       = "{GUARD_SID}"\n    effect    = "Deny"\n    actions   = ["ecr:BatchDeleteImage"]\n    resources = ["*"]\n  }}\n'  # noqa: E501
    expect("guard: the repository's own prod_guard.tf and ecr.tf hold", lambda: guard_wrong() == [])
    expect("guard: R3-a2 ecr:PutImage taken out of the shared-image deny is WRONG", lambda: guard_wrong(mutated(guard_text, put_line, "")) == [GUARD_DENIES_PUT])  # noqa: E501
    expect("guard: ecr:PutImage commented out of the deny is WRONG", lambda: guard_wrong(mutated(guard_text, put_line, "      # " + put_line.lstrip())) == [GUARD_DENIES_PUT])  # noqa: E501
    expect("guard: ecr:BatchDeleteImage taken out of the deny is WRONG", lambda: guard_wrong(mutated(guard_text, '      "ecr:BatchDeleteImage",\n', "")) == [GUARD_DENIES_PUT])  # noqa: E501
    expect("guard: the deny turned into an Allow is WRONG", lambda: guard_wrong(mutated(guard_text, deny_head, deny_head.replace('"Deny"', '"Allow"'))) == [GUARD_DENIES_PUT])  # noqa: E501
    expect("guard: the deny on another repository is WRONG", lambda: guard_wrong(mutated(guard_text, deny_resources, deny_resources.replace("repository/mypaisa", "repository/other"))) == [GUARD_DENIES_PUT])  # noqa: E501
    expect("guard: the deny narrowed by a condition is WRONG", lambda: guard_wrong(mutated(guard_text, deny_resources, deny_resources + '    condition {\n      test     = "Bool"\n      variable = "aws:ViaAWSService"\n      values   = ["true"]\n    }\n')) == [GUARD_DENIES_PUT])  # noqa: E501
    expect("guard: the deny's statement gone is WRONG", lambda: guard_wrong(mutated(guard_text, deny_head, deny_head.replace(GUARD_SID, "DenySomethingElse"))) == [GUARD_DENIES_PUT])  # noqa: E501
    expect("guard: R3-a2 the deny's actions built from a local are refused", lambda: guard_wrong(mutated(mutated(guard_text, deny_actions, deny_actions.replace("[", "concat(local.ecr_denies, [")), deny_resources, deny_resources.replace("    ]\n", "    ])\n", 1))), "built from a reference")  # noqa: E501
    expect("guard: a statement of guard_dev's with the deny's sid is WRONG", lambda: guard_wrong(mutated(guard_text, guard_dev_head, guard_dev_head + overriding)) == [GUARD_COMMON_WHOLE])  # noqa: E501
    expect("guard: guard_dev no longer sourcing guard_common is WRONG", lambda: guard_wrong(mutated(guard_text, guard_dev_head, guard_dev_head.replace("[data.aws_iam_policy_document.guard_common.json]", "[]"))) == [GUARD_COMMON_WHOLE])  # noqa: E501
    expect("guard: an override document on guard_dev is WRONG", lambda: guard_wrong(mutated(guard_text, guard_dev_head, guard_dev_head + "  override_policy_documents = []\n")) == [GUARD_COMMON_WHOLE])  # noqa: E501
    expect("guard: a dynamic statement in a guard is refused", lambda: guard_wrong(mutated(guard_text, guard_dev_head, guard_dev_head + '  dynamic "statement" {\n    for_each = []\n    content {}\n  }\n')), "has a dynamic block")  # noqa: E501
    expect("guard: no guard_common is refused", lambda: guard_wrong(mutated(guard_text, 'data "aws_iam_policy_document" "guard_common" {', 'data "aws_iam_policy_document" "guard_shared" {')), "has no data.aws_iam_policy_document.guard_common")  # noqa: E501
    expect("guard: R3-a2 ci-image trusted from pull requests too is WRONG", lambda: guard_wrong(ecr=mutated(ecr_text, subjects, subjects.replace('dev"]', 'dev", "${local.repo_subject}:pull_request"]'))) == [CI_IMAGE_TRUST_WRITTEN])  # noqa: E501
    expect("guard: R3-a2 ci-image trusted from prod's environment too is WRONG", lambda: guard_wrong(ecr=mutated(ecr_text, subjects, subjects.replace('dev"]', 'dev", "${local.repo_subject}:environment:prod"]'))) == [CI_IMAGE_TRUST_WRITTEN])  # noqa: E501
    expect("guard: ci-image trusted from prod's environment in place of dev is WRONG", lambda: guard_wrong(ecr=mutated(ecr_text, subjects, subjects.replace(":environment:dev", ":environment:prod"))) == [CI_IMAGE_TRUST_WRITTEN])  # noqa: E501
    expect("guard: R3-a2 ci-image's subjects matched by StringLike is WRONG", lambda: guard_wrong(ecr=mutated(ecr_text, sub_test, sub_test.replace("StringEquals", "StringLike"))) == [CI_IMAGE_TRUST_WRITTEN])  # noqa: E501
    expect("guard: ci-image for another audience is WRONG", lambda: guard_wrong(ecr=mutated(ecr_text, aud_values, aud_values.replace("sts.amazonaws.com", "sts.amazonaws.com.evil"))) == [CI_IMAGE_TRUST_WRITTEN])  # noqa: E501
    expect("guard: ci-image's subjects built from a local are refused", lambda: guard_wrong(ecr=mutated(ecr_text, subjects, "values   = local.ci_image_subjects")), "built from a reference")  # noqa: E501
    expect("guard: ci-image taking another trust is WRONG", lambda: guard_wrong(ecr=mutated(ecr_text, trust_role, "assume_role_policy   = data.aws_iam_policy_document.other.json")) == [CI_IMAGE_TRUST_WRITTEN])  # noqa: E501
    expect("guard: a second statement in ci-image's trust is WRONG", lambda: guard_wrong(ecr=mutated(ecr_text, 'data "aws_iam_policy_document" "ci_image_trust" {\n', 'data "aws_iam_policy_document" "ci_image_trust" {\n  statement {\n    actions = ["sts:TagSession"]\n  }\n')) == [CI_IMAGE_TRUST_WRITTEN])  # noqa: E501
    expect("guard: a /* */ comment is refused", lambda: guard_wrong("/* x */\n" + guard_text), "opens a /* */ comment")
    print(f"guard check selftest: {failures} failure(s)")
    return 1 if failures else 0


def main() -> int:
    if sys.argv[1:] == ["selftest"]:
        return selftest()
    if sys.argv[1:] == ["image"]:
        try:
            return image_check()
        except Refused as exc:
            sys.exit(f"image check: {exc}")
    if sys.argv[1:] == ["ecr"]:
        try:
            return ecr_check()
        except Refused as exc:
            sys.exit(f"ecr check: {exc}")
    if sys.argv[1:] == ["guard"]:
        try:
            return guard_check()
        except Refused as exc:
            sys.exit(f"guard check: {exc}")
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    try:
        return check(json.loads(Path(sys.argv[1]).read_text()), json.loads(Path(sys.argv[2]).read_text()))
    except Refused as exc:
        sys.exit(f"guard check: {exc}")


if __name__ == "__main__":
    sys.exit(main())
