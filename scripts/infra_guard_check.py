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

It takes the policies exactly as the plans would write them. The guard and the read-only denies are paired with an
allow-everything policy (those roles carry AdministratorAccess or ReadOnlyAccess); the owner's user is simulated on its
own policy alone; the local api's role and the broker triggers on their inline policies inside dev's permissions
boundary, as IAM would evaluate them. Every case must come out as listed, or it exits 1: a guard that lets the
developer read a prod secret, or refuses Arun's put, fails here; so does a ci-plan or agent role that can read a
parameter's value, an object but its two plan states, or a record; a local api role that can reach dev's pool, a table
or prod; or a trigger that can read another pool's key. It needs AWS credentials for iam:SimulateCustomPolicy, which
reads nothing in the account.

Before dev's first apply the laptop's pool has no ARN yet, so the local api's policy is unknown in the plan. It is then
rebuilt from its policy document's planned arguments, and the one unknown value, which the plan's configuration must
show refers to the laptop's pool and nothing else, stands in as that pool's ARN. Any other unknown is refused. The
broker triggers' and the owner's documents are written out in full, so the plan always shows them whole.

Besides the simulator it checks what the plans say outright: no password or access key for the owner in Terraform, the
owner-only MFA trust of the agents' and the admin roles, their session limits and policies, the local api's trust in
the developer role alone, and dev's boundary on every sign-in role.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from collections.abc import Iterator
from pathlib import Path
from typing import Any

ALLOW_ALL = {"Version": "2012-10-17", "Statement": [{"Effect": "Allow", "Action": "*", "Resource": "*"}]}
ALLOWED, EXPLICIT, IMPLICIT = "allowed", "explicitDeny", "implicitDeny"

OWNER_USER = "mypaisa-owner"
LOCAL_API_ROLE = "mypaisa-dev-local-api"
TRIGGER_ROLES = {"dev": "mypaisa-dev-auth", "local": "mypaisa-dev-auth-local"}
POOL_REFERENCE = 'aws_cognito_user_pool.users["{key}"].arn'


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


def trust_is(policy: str, principal: str, mfa: bool) -> bool:
    doc = json.loads(policy)
    stmts = doc["Statement"] if isinstance(doc["Statement"], list) else [doc["Statement"]]
    if len(stmts) != 1:
        return False
    st = stmts[0]
    actions = st.get("Action") if isinstance(st.get("Action"), list) else [st.get("Action")]
    want_condition = {"Bool": {"aws:MultiFactorAuthPresent": "true"}} if mfa else None
    return (
        st.get("Effect") == "Allow"
        and actions == ["sts:AssumeRole"]
        and st.get("Principal") == {"AWS": principal}
        and st.get("Condition") == want_condition
    )


def secret_resources(plan: dict) -> list[str]:
    """A user's password or access key made by Terraform, which would put it in state (MA-415: none)."""
    return [r["address"] for r in planned(plan) if r["type"] in ("aws_iam_user_login_profile", "aws_iam_access_key")]


def static_checks(bootstrap: dict, dev: dict, acct: str) -> list[tuple[bool, str]]:
    owner = f"arn:aws:iam::{acct}:user/{OWNER_USER}"
    developer = f"arn:aws:iam::{acct}:role/mypaisa-dev-developer"
    boundary = f"arn:aws:iam::{acct}:policy/mypaisa-dev-boundary"
    out: list[tuple[bool, str]] = []
    secrets = secret_resources(bootstrap)
    out.append((not secrets, f"no password or access key for any user in Terraform {secrets or ''}".rstrip()))
    one(bootstrap, "aws_iam_user", name=OWNER_USER)
    for name, session, managed in (
        ("mypaisa-admin", 3600, "arn:aws:iam::aws:policy/AdministratorAccess"),
        ("mypaisa-dev-agent-readonly", 14400, "arn:aws:iam::aws:policy/ReadOnlyAccess"),
    ):
        role = one(bootstrap, "aws_iam_role", name=name)["values"]
        trusted = trust_is(role["assume_role_policy"], owner, mfa=True)
        out.append((trusted, f"{name} trusts {OWNER_USER} alone, with MFA"))
        out.append((role.get("max_session_duration") == session, f"{name} sessions last {session} s at most"))
        attached = {
            r["values"].get("policy_arn")
            for r in planned(bootstrap)
            if r["type"] == "aws_iam_role_policy_attachment" and r["values"].get("role") == name
        }
        out.append((attached == {managed}, f"{name} carries {managed.rsplit('/', 1)[1]} and no other managed policy"))
    dev_role = one(bootstrap, "aws_iam_role", name="mypaisa-dev-developer")["values"]
    out.append((dev_role.get("max_session_duration") == 14400, "mypaisa-dev-developer sessions last 14400 s at most"))
    local = one(dev, "aws_iam_role", name=LOCAL_API_ROLE)["values"]
    trusted = trust_is(local["assume_role_policy"], developer, mfa=False)
    out.append((trusted, f"{LOCAL_API_ROLE} trusts the developer role alone"))
    for name in (LOCAL_API_ROLE, *TRIGGER_ROLES.values()):
        role = one(dev, "aws_iam_role", name=name)["values"]
        out.append((role.get("permissions_boundary") == boundary, f"{name} carries dev's boundary"))
    return out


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
        # The image repository prod runs from (MA-237): dev's principals pull, and never remove, replace or re-keep.
        ("developer", "ecr:BatchDeleteImage", f"arn:aws:ecr:us-east-1:{acct}:repository/mypaisa", {}, denied),
        ("developer", "ecr:SetRepositoryPolicy", f"arn:aws:ecr:us-east-1:{acct}:repository/mypaisa", {}, denied),
        ("developer", "ecr:PutLifecyclePolicy", f"arn:aws:ecr:us-east-1:{acct}:repository/mypaisa", {}, denied),
        ("developer", "ecr:BatchGetImage", f"arn:aws:ecr:us-east-1:{acct}:repository/mypaisa", {}, allowed),
        ("ci-dev-deploy", "ecr:PutImage", f"arn:aws:ecr:us-east-1:{acct}:repository/mypaisa", {}, denied),
        ("ci-dev-deploy", "ecr:DeleteRepository", f"arn:aws:ecr:us-east-1:{acct}:repository/mypaisa", {}, denied),
        ("ci-dev-deploy", "ecr:BatchGetImage", f"arn:aws:ecr:us-east-1:{acct}:repository/mypaisa", {}, allowed),
        ("ci-dev-deploy", "ecr:GetDownloadUrlForLayer", f"arn:aws:ecr:us-east-1:{acct}:repository/mypaisa", {}, allowed),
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
    return guard + read_only + agents


def owner_cases(acct: str) -> list[Case]:
    """mypaisa-owner on its own policy: sign the CLI in here, keep its own password and MFA, assume three roles."""
    me = f"arn:aws:iam::{acct}:user/{OWNER_USER}"
    signin = f"arn:aws:signin:us-east-1:{acct}:oauth2/public-client"
    return [
        ("owner", "sts:AssumeRole", f"arn:aws:iam::{acct}:role/mypaisa-dev-developer", {}, ALLOWED),
        ("owner", "sts:AssumeRole", f"arn:aws:iam::{acct}:role/mypaisa-dev-agent-readonly", {}, ALLOWED),
        ("owner", "sts:AssumeRole", f"arn:aws:iam::{acct}:role/mypaisa-admin", {}, ALLOWED),
        ("owner", "sts:AssumeRole", f"arn:aws:iam::{acct}:role/mypaisa-ci-dev-deploy", {}, IMPLICIT),
        ("owner", "sts:AssumeRole", f"arn:aws:iam::{acct}:role/mypaisa-dev-local-api", {}, IMPLICIT),
        ("owner", "signin:CreateOAuth2Token", f"{signin}/localhost", {}, ALLOWED),
        ("owner", "signin:AuthorizeOAuth2Access", f"{signin}/localhost", {}, ALLOWED),
        ("owner", "signin:CreateOAuth2Token", f"{signin}/remote", {}, IMPLICIT),
        ("owner", "iam:ChangePassword", me, {}, ALLOWED),
        ("owner", "iam:EnableMFADevice", me, {}, ALLOWED),
        ("owner", "iam:CreateVirtualMFADevice", f"arn:aws:iam::{acct}:mfa/{OWNER_USER}-phone", {}, ALLOWED),
        ("owner", "iam:CreateVirtualMFADevice", f"arn:aws:iam::{acct}:mfa/someone-else", {}, IMPLICIT),
        ("owner", "iam:ChangePassword", f"arn:aws:iam::{acct}:user/someone-else", {}, IMPLICIT),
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
    local_key, dev_key = f"{param}/dev/auth/local_broker_key", f"{param}/dev/auth/broker_key"
    prod_pool = f"arn:aws:cognito-idp:us-east-1:{acct}:userpool/us-east-1_ProdPool0"
    logs = f"arn:aws:logs:us-east-1:{acct}:log-group:/aws/lambda"
    dev_tag = {"aws:ResourceTag/env": ("string", "dev")}
    prod_tag = {"aws:ResourceTag/env": ("string", "prod")}
    api, auth, auth_local = "local-api", "trigger-dev", "trigger-local"
    return [
        # The local api: the claim's three calls on the laptop's pool, while it is tagged dev, and its key.
        (api, "cognito-idp:AdminCreateUser", local_pool, dev_tag, ALLOWED),
        (api, "cognito-idp:AdminGetUser", local_pool, dev_tag, ALLOWED),
        (api, "cognito-idp:AdminSetUserPassword", local_pool, dev_tag, ALLOWED),
        (api, "cognito-idp:AdminCreateUser", local_pool, {}, IMPLICIT),
        (api, "cognito-idp:AdminCreateUser", local_pool, prod_tag, EXPLICIT),
        (api, "cognito-idp:AdminDeleteUser", local_pool, dev_tag, IMPLICIT),
        (api, "cognito-idp:AdminInitiateAuth", local_pool, dev_tag, IMPLICIT),
        (api, "cognito-idp:ListUsers", local_pool, dev_tag, IMPLICIT),
        # Never another pool, never prod.
        (api, "cognito-idp:AdminCreateUser", dev_pool, dev_tag, IMPLICIT),
        (api, "cognito-idp:AdminGetUser", dev_pool, dev_tag, IMPLICIT),
        (api, "cognito-idp:AdminCreateUser", prod_pool, prod_tag, EXPLICIT),
        (api, "ssm:GetParameter", local_key, {}, ALLOWED),
        (api, "ssm:GetParameter", dev_key, {}, IMPLICIT),
        (api, "ssm:GetParameter", f"{param}/prod/auth/broker_key", {}, EXPLICIT),
        (api, "ssm:GetParameters", local_key, {}, IMPLICIT),
        (api, "ssm:PutParameter", local_key, {}, IMPLICIT),
        # No DynamoDB, S3, SQS, Lambda or Logs.
        (api, "dynamodb:GetItem", f"arn:aws:dynamodb:us-east-1:{acct}:table/mypaisa-dev-core", dev_tag, IMPLICIT),
        (api, "dynamodb:PutItem", f"arn:aws:dynamodb:us-east-1:{acct}:table/mypaisa-prod-core", {}, EXPLICIT),
        (api, "s3:GetObject", "arn:aws:s3:::mypaisa-dev-documents/a/b.pdf", {}, IMPLICIT),
        (api, "sqs:SendMessage", f"arn:aws:sqs:us-east-1:{acct}:mypaisa-dev-work", {}, IMPLICIT),
        (api, "lambda:InvokeFunction", f"arn:aws:lambda:us-east-1:{acct}:function:mypaisa-dev-auth-local", {}, IMPLICIT),
        (api, "logs:PutLogEvents", f"{logs}/mypaisa-dev-auth-local:log-stream:x", {}, IMPLICIT),
        # Each trigger: its own log group and its own pool's key, nothing else.
        (auth, "ssm:GetParameter", dev_key, {}, ALLOWED),
        (auth, "ssm:GetParameter", local_key, {}, IMPLICIT),
        (auth, "ssm:GetParameter", f"{param}/dev/anthropic/api_key", {}, IMPLICIT),
        (auth, "ssm:GetParameter", f"{param}/prod/auth/broker_key", {}, EXPLICIT),
        (auth, "ssm:GetParametersByPath", f"{param}/dev/auth", {}, IMPLICIT),
        (auth, "logs:PutLogEvents", f"{logs}/mypaisa-dev-auth:log-stream:x", {}, ALLOWED),
        (auth, "logs:PutLogEvents", f"{logs}/mypaisa-dev-api:log-stream:x", {}, IMPLICIT),
        (auth, "dynamodb:GetItem", f"arn:aws:dynamodb:us-east-1:{acct}:table/mypaisa-dev-core", dev_tag, IMPLICIT),
        (auth, "cognito-idp:AdminGetUser", dev_pool, dev_tag, IMPLICIT),
        (auth_local, "ssm:GetParameter", local_key, {}, ALLOWED),
        (auth_local, "ssm:GetParameter", dev_key, {}, IMPLICIT),
        (auth_local, "logs:PutLogEvents", f"{logs}/mypaisa-dev-auth-local:log-stream:x", {}, ALLOWED),
        (auth_local, "logs:PutLogEvents", f"{logs}/mypaisa-dev-auth:log-stream:x", {}, IMPLICIT),
        (auth_local, "cognito-idp:AdminGetUser", local_pool, dev_tag, IMPLICIT),
    ]


# --- The simulator ----------------------------------------------------------------------------------------------------


def simulate(
    policies: list[str], action: str, resource: str, context: dict[str, tuple[str, str]], boundary: str | None = None
) -> str:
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
    run = subprocess.run(cmd, check=False, capture_output=True, text=True, timeout=60)
    if run.returncode != 0:
        raise Refused(f"the simulator refused {action} on {resource}: {run.stderr.strip()}")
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

    wrong = 0
    statics = static_checks(bootstrap, dev, acct)
    for ok, what in statics:
        wrong += not ok
        print(f"{'ok  ' if ok else 'WRONG'} {what}")
    all_cases = cases(acct) + owner_cases(acct) + dev_cases(acct, local_pool, dev_pool)
    for role, action, resource, context, want in all_cases:
        policies, limit = principals[role]
        got = simulate(policies, action, resource, context, limit)
        ok = got == want
        wrong += not ok
        ctx = ", ".join(f"{k}={v}" for k, (_, v) in context.items()) or "no context"
        short = resource.replace(acct, "<acct>")
        print(f"{'ok  ' if ok else 'WRONG'} {role:14} {action:32} {short} [{ctx}] -> {got} (want {want})")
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
    expect("an access key in Terraform is found", lambda: secret_resources(keyed) == ["aws_iam_access_key.k"])
    keyed["planned_values"]["root_module"]["resources"][0]["type"] = "aws_iam_user_login_profile"
    expect("a login profile in Terraform is found", lambda: secret_resources(keyed) == ["aws_iam_access_key.k"])
    expect("a plan with neither is clean", lambda: secret_resources(bootstrap) == [])
    wholly = _dev_plan([], local_refs)
    wholly["resource_changes"][0]["change"]["after_unknown"]["statement"][0]["resources"] = True
    expect("a wholly unknown resource set stands in once", lambda: rebuilt(wholly)["Statement"][0]["Resource"] == [local])
    print(f"guard check selftest: {failures} failure(s)")
    return 1 if failures else 0


def main() -> int:
    if sys.argv[1:] == ["selftest"]:
        return selftest()
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    try:
        return check(json.loads(Path(sys.argv[1]).read_text()), json.loads(Path(sys.argv[2]).read_text()))
    except Refused as exc:
        sys.exit(f"guard check: {exc}")


if __name__ == "__main__":
    sys.exit(main())
