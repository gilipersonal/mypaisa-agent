# The developer role for the laptop, the owner's identity, the agents' read-only role, the break-glass admin role, and
# the three CI roles (ARCHITECTURE §17.4; docs/backend/auth-design.md §10 B, N3, MA-415).

# --- The developer role -------------------------------------------------------------------------------------------
#
# Works in dev; the guard keeps it out of prod but for the put-only exception (prod_guard.tf). Assumed with MFA by
# the owner's own identity, mypaisa-owner (below; never the root user, which cannot assume a role), through his
# mypaisa-dev profile (infra/README.md). Four hours at most (MA-415): a laptop session ends the same working day.

data "aws_iam_policy_document" "developer_trust" {
  statement {
    effect  = "Allow"
    actions = ["sts:AssumeRole", "sts:SetSourceIdentity"]
    principals {
      type        = "AWS"
      identifiers = ["arn:aws:iam::${local.account_id}:root"]
    }
    condition {
      test     = "Bool"
      variable = "aws:MultiFactorAuthPresent"
      values   = ["true"]
    }
  }
}

resource "aws_iam_role" "developer" {
  name                 = "mypaisa-dev-developer"
  description          = "The laptop's role: works in dev, kept out of prod but for putting prod's secret values (MA-26)"
  assume_role_policy   = data.aws_iam_policy_document.developer_trust.json
  max_session_duration = 14400
}

resource "aws_iam_role_policy_attachment" "developer_admin" {
  role       = aws_iam_role.developer.name
  policy_arn = "arn:aws:iam::aws:policy/AdministratorAccess"
}

resource "aws_iam_role_policy" "developer_guard" {
  name   = "mypaisa-bootstrap-developer-guard"
  role   = aws_iam_role.developer.name
  policy = data.aws_iam_policy_document.guard_developer.json
}

# --- Retiring root from daily use: the owner's identity, the agents' role, the break-glass admin (N3, MA-415) ---------
#
# Arun, 13 Dec 2026 (auth-design.md OQ-14: "Accept all"; Arun: retire root first, before any apply of the sign-in work). mypaisa-owner is the one human
# identity. Terraform makes the user and its rights, never a password or an access key: Arun sets the console password
# and assigns the MFA device himself, from the root console, once, so neither reaches state; the CLI signs in as the
# user with `aws login` (CLI 2.32 or later), which mints short-lived credentials from the console sign-in, so no
# long-lived key exists anywhere. The user's only rights are to sign the CLI in on this device, see its own MFA device,
# change its own password with MFA, and assume three roles, each with MFA:
#   - mypaisa-dev-developer (above), for work in dev;
#   - mypaisa-dev-agent-readonly, the role agents and the AWS MCP work through: configuration, never contents;
#   - mypaisa-admin, break-glass, AdministratorAccess for an hour, used only to apply this root, with an MFA code
#     entered in the last hour.
# It manages no MFA device (review R1-f2 of MA-109): a stolen `aws login` session that could create, enable or
# deactivate one would add its own device and assume mypaisa-admin with it. Root assigns the device (infra/README.md,
# "The first time", step 3); a later change goes through mypaisa-admin.
# All four are guard holders (prod_guard.tf): nothing the guard binds may change them.

# The ARNs are written out, not read from the resources, so every document below is whole in the plan before any of
# them exists (scripts/infra_guard_check.py reads them there).
locals {
  owner_user_arn          = "arn:aws:iam::${local.account_id}:user/mypaisa-owner"
  developer_role_arn      = "arn:aws:iam::${local.account_id}:role/mypaisa-dev-developer"
  agent_readonly_role_arn = "arn:aws:iam::${local.account_id}:role/mypaisa-dev-agent-readonly"
  admin_role_arn          = "arn:aws:iam::${local.account_id}:role/mypaisa-admin"
}

resource "aws_iam_user" "owner" {
  name = "mypaisa-owner"
}

data "aws_iam_policy_document" "owner" {
  # Each role's own trust requires MFA (developer_trust, owner_with_mfa, owner_with_fresh_mfa).
  statement {
    sid       = "AssumeItsThreeRoles"
    effect    = "Allow"
    actions   = ["sts:AssumeRole"]
    resources = [local.developer_role_arn, local.agent_readonly_role_arn, local.admin_role_arn]
  }

  # `aws login` on this laptop: the same-device client only, never `aws login --remote` (AWS Sign-In's
  # SignInLocalDevelopmentAccess, narrowed).
  statement {
    sid       = "SignTheCliInOnThisDevice"
    effect    = "Allow"
    actions   = ["signin:AuthorizeOAuth2Access", "signin:CreateOAuth2Token"]
    resources = ["arn:aws:signin:*:${local.account_id}:oauth2/public-client/localhost"]
  }

  statement {
    sid       = "SeeThePasswordRules"
    effect    = "Allow"
    actions   = ["iam:GetAccountPasswordPolicy"]
    resources = ["*"]
  }

  # Read only: itself and its MFA device's serial, for the profiles' mfa_serial. No MFA device is created, enabled,
  # resynced, deactivated or deleted from this identity.
  statement {
    sid       = "SeeItselfAndItsMfaDevice"
    effect    = "Allow"
    actions   = ["iam:GetUser", "iam:GetMFADevice", "iam:ListMFADevices"]
    resources = [local.owner_user_arn]
  }

  # Its own password, only from a session signed in with MFA.
  statement {
    sid       = "ChangeItsOwnPasswordWithMfa"
    effect    = "Allow"
    actions   = ["iam:ChangePassword"]
    resources = [local.owner_user_arn]
    condition {
      test     = "Bool"
      variable = "aws:MultiFactorAuthPresent"
      values   = ["true"]
    }
  }
}

resource "aws_iam_user_policy" "owner" {
  name   = "mypaisa-bootstrap-owner"
  user   = aws_iam_user.owner.name
  policy = data.aws_iam_policy_document.owner.json
}

# The roles only the owner assumes, and only with MFA: AssumeRole carrying his device's serial and code.
data "aws_iam_policy_document" "owner_with_mfa" {
  statement {
    sid     = "TheOwnerWithMfa"
    effect  = "Allow"
    actions = ["sts:AssumeRole"]
    principals {
      type        = "AWS"
      identifiers = [local.owner_user_arn]
    }
    condition {
      test     = "Bool"
      variable = "aws:MultiFactorAuthPresent"
      values   = ["true"]
    }
  }
}

# The agents' role (and the AWS MCP's): ReadOnlyAccess with ci-plan's own denies, the same document, so it reads
# configuration and never a parameter's value, a decrypt but Lambda's, an object but the two plan states, a record, a
# Cognito user, a log line or a secret (below), and writes nothing but dev's plan lock files.
resource "aws_iam_role" "agent_readonly" {
  name                 = "mypaisa-dev-agent-readonly"
  description          = "Agents and the AWS MCP: reads configuration, never contents, as ci-plan does (MA-415, N3)"
  assume_role_policy   = data.aws_iam_policy_document.owner_with_mfa.json
  max_session_duration = 14400

  # IAM refuses a trust policy whose principal does not exist yet.
  depends_on = [aws_iam_user.owner]
}

resource "aws_iam_role_policy_attachment" "agent_readonly_read" {
  role       = aws_iam_role.agent_readonly.name
  policy_arn = "arn:aws:iam::aws:policy/ReadOnlyAccess"
}

resource "aws_iam_role_policy" "agent_readonly_no_contents" {
  name   = "mypaisa-bootstrap-agent-readonly-no-contents"
  role   = aws_iam_role.agent_readonly.name
  policy = data.aws_iam_policy_document.ci_plan_no_contents.json
}

# Dev's state lock and nothing more, so `tf.sh dev plan` works as agent-toolkit: S3's lock file is written and removed
# beside dev's state key (review R1-f4 of MA-109). Its own document, under mypaisa-agent/dev/ alone: ci-plan's lock
# covers every MyPaisa key, prod's too, and an agent that could write or remove prod's lock file could hold up or
# break a prod release's plan (review R2-f3).
data "aws_iam_policy_document" "agent_readonly_lock" {
  statement {
    sid       = "DevStateLockOnly"
    effect    = "Allow"
    actions   = ["s3:PutObject", "s3:DeleteObject"]
    resources = ["arn:aws:s3:::${var.state_bucket}/mypaisa-agent/dev/*.tflock"]
  }
}

resource "aws_iam_role_policy" "agent_readonly_lock" {
  name   = "mypaisa-bootstrap-agent-readonly-lock"
  role   = aws_iam_role.agent_readonly.name
  policy = data.aws_iam_policy_document.agent_readonly_lock.json
}

# Break-glass: the one identity outside the guard, for applying this root alone (infra/README.md), an hour at a time.
# Its trust also wants the MFA code entered in the last hour (review R1-f2 of MA-109): a session whose MFA is older,
# such as a long-lived sign-in reused, cannot assume it; AssumeRole with a fresh code from the device can.
data "aws_iam_policy_document" "owner_with_fresh_mfa" {
  statement {
    sid     = "TheOwnerWithMfaInTheLastHour"
    effect  = "Allow"
    actions = ["sts:AssumeRole"]
    principals {
      type        = "AWS"
      identifiers = [local.owner_user_arn]
    }
    condition {
      test     = "Bool"
      variable = "aws:MultiFactorAuthPresent"
      values   = ["true"]
    }
    condition {
      test     = "NumericLessThan"
      variable = "aws:MultiFactorAuthAge"
      values   = ["3600"]
    }
  }
}

resource "aws_iam_role" "admin" {
  name                 = "mypaisa-admin"
  description          = "Break-glass: AdministratorAccess, used only to apply infra/bootstrap"
  assume_role_policy   = data.aws_iam_policy_document.owner_with_fresh_mfa.json
  max_session_duration = 3600

  depends_on = [aws_iam_user.owner]
}

resource "aws_iam_role_policy_attachment" "admin" {
  role       = aws_iam_role.admin.name
  policy_arn = "arn:aws:iam::aws:policy/AdministratorAccess"
}

# --- The CI roles, through the account's existing GitHub OIDC provider ----------------------------------------------
#
# Trusted by GitHub's immutable subject, which carries the owner's and the repository's permanent numeric ids, so no
# other repository (a rename or a fork included) can assume them. StringEquals, never a wildcard. The fourth CI role,
# mypaisa-ci-image, is in ecr.tf: it is the CI role that puts an image, and trusts the same two subjects as
# ci-dev-deploy, so the release's dev job assumes it to tag live-dev-<sha> while ci-dev-deploy puts none (review R2-a2 of
# MA-109); any step of that job can assume it (Planned: MA-421; threat model F-N).

data "aws_iam_openid_connect_provider" "github" {
  url = "https://token.actions.githubusercontent.com"
}

locals {
  repo_subject = "repo:${var.github_owner}@${var.github_owner_id}/${var.github_repo}@${var.github_repo_id}"

  ci_roles = {
    # Read only, any branch and pull request: the plan on a PR and the nightly drift check (MA-108).
    plan = {
      subjects = ["${local.repo_subject}:*"]
      test     = "StringLike"
    }
    # main only, or the dev environment (which allows only main).
    dev-deploy = {
      subjects = ["${local.repo_subject}:ref:refs/heads/main", "${local.repo_subject}:environment:dev"]
      test     = "StringEquals"
    }
    # Only the prod environment, which waits for Arun's approval and allows only main.
    prod-deploy = {
      subjects = ["${local.repo_subject}:environment:prod"]
      test     = "StringEquals"
    }
  }
}

data "aws_iam_policy_document" "ci_trust" {
  for_each = local.ci_roles

  statement {
    effect  = "Allow"
    actions = ["sts:AssumeRoleWithWebIdentity"]
    principals {
      type        = "Federated"
      identifiers = [data.aws_iam_openid_connect_provider.github.arn]
    }
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }
    # The repository part is matched exactly even where the rest is a wildcard (ci-plan): `repo:owner@id/repo@id:`
    # ends in a colon, so no other repository's subject can match it.
    condition {
      test     = each.value.test
      variable = "token.actions.githubusercontent.com:sub"
      values   = each.value.subjects
    }
  }
}

resource "aws_iam_role" "ci" {
  for_each = local.ci_roles

  name                 = "mypaisa-ci-${each.key}"
  description          = "GitHub CI for ${var.github_owner}/${var.github_repo}: ${each.key} (MA-26)"
  assume_role_policy   = data.aws_iam_policy_document.ci_trust[each.key].json
  max_session_duration = 3600
}

# ci-plan reads the configuration Terraform refreshes, and takes the state lock for MyPaisa's keys only; the denies
# below keep every content out of its reach (MA-25).
resource "aws_iam_role_policy_attachment" "ci_plan_read" {
  role       = aws_iam_role.ci["plan"].name
  policy_arn = "arn:aws:iam::aws:policy/ReadOnlyAccess"
}

data "aws_iam_policy_document" "ci_plan_lock" {
  statement {
    sid       = "StateLockOnly"
    effect    = "Allow"
    actions   = ["s3:PutObject", "s3:DeleteObject"]
    resources = ["arn:aws:s3:::${var.state_bucket}/mypaisa-agent/*.tflock"]
  }
}

resource "aws_iam_role_policy" "ci_plan_lock" {
  name   = "mypaisa-bootstrap-ci-plan-lock"
  role   = aws_iam_role.ci["plan"].name
  policy = data.aws_iam_policy_document.ci_plan_lock.json
}

# ci-plan reads configuration, never contents (Arun, 24 Nov 2026, MA-25: a separate secrets root). ReadOnlyAccess
# would let it read every secret and record in the account, and any job in this repository that holds id-token can
# assume it, so explicit denies take the contents back out. Terraform's plan of infra/dev and infra/prod needs none
# of them: every SSM parameter lives in infra/dev-secrets and infra/prod-secrets, which ci-plan never plans, and the
# backend reads only its own state and lock files. With the aws/ssm key, ssm:GetParameter alone decrypts a
# SecureString (the key policy grants the decrypt through SSM), so the deny is on the SSM actions themselves.
locals {
  ci_plan_states = [
    "arn:aws:s3:::${var.state_bucket}/mypaisa-agent/dev/infra.tfstate",
    "arn:aws:s3:::${var.state_bucket}/mypaisa-agent/prod/infra.tfstate",
    "arn:aws:s3:::${var.state_bucket}/mypaisa-agent/*.tflock",
  ]
}

data "aws_iam_policy_document" "ci_plan_no_contents" {
  statement {
    sid    = "DenyParameterValues"
    effect = "Deny"
    # GetParameter, GetParameters, GetParametersByPath and GetParameterHistory, which returns old values.
    actions   = ["ssm:GetParameter*"]
    resources = ["arn:aws:ssm:*:${local.account_id}:parameter/*"]
  }

  statement {
    sid    = "DenySecretValues"
    effect = "Deny"
    actions = [
      "secretsmanager:GetSecretValue",
      "secretsmanager:BatchGetSecretValue",
    ]
    resources = ["*"]
  }

  # Every decrypt but Lambda's own, for a function's environment variables (Arun, 24 Nov 2026, MA-349, option 1).
  # Lambda returns a function's environment only to a caller that may decrypt it through Lambda; without this, every
  # plan by ci-plan showed each function's environment as added, and the release's digest check would refuse the plan
  # Arun read. Environment variables hold no secret (§17.4: secrets live in SSM, denied above), so this reads only
  # configuration. A call made directly to KMS carries no kms:ViaService, so it is still refused.
  statement {
    sid       = "DenyDecryptButLambdaEnvironments"
    effect    = "Deny"
    actions   = ["kms:Decrypt"]
    resources = ["*"]

    condition {
      test     = "StringNotEquals"
      variable = "kms:ViaService"
      values   = ["lambda.us-east-1.amazonaws.com"]
    }
  }

  # Every object in the account but the two states the plan job reads and the lock files: the household's documents
  # and exports, every other state (prod-secrets', bootstrap's, the wealth tracker's), and anything to come.
  statement {
    sid           = "DenyObjectsButThePlanStates"
    effect        = "Deny"
    actions       = ["s3:GetObject", "s3:GetObjectVersion", "s3:GetObjectAttributes", "s3:GetObjectTorrent"]
    not_resources = local.ci_plan_states
  }

  statement {
    sid    = "DenyRecords"
    effect = "Deny"
    actions = [
      "dynamodb:GetItem",
      "dynamodb:BatchGetItem",
      "dynamodb:Query",
      "dynamodb:Scan",
      "dynamodb:PartiQLSelect",
      "dynamodb:GetRecords",
      "dynamodb:GetShardIterator",
      "cognito-idp:ListUsers",
      "cognito-idp:ListUsersInGroup",
      "cognito-idp:AdminGetUser",
      "cognito-idp:AdminListDevices",
      "logs:GetLogEvents",
      "logs:FilterLogEvents",
      "logs:GetLogRecord",
      "logs:StartQuery",
      "logs:GetQueryResults",
      "logs:StartLiveTail",
      "sqs:ReceiveMessage",
    ]
    resources = ["*"]
  }
}

resource "aws_iam_role_policy" "ci_plan_no_contents" {
  name   = "mypaisa-bootstrap-ci-plan-no-contents"
  role   = aws_iam_role.ci["plan"].name
  policy = data.aws_iam_policy_document.ci_plan_no_contents.json
}

# ci-dev-deploy applies dev: anything, inside the guard with no exception, and no image put (the release's keep step
# assumes mypaisa-ci-image instead).
resource "aws_iam_role_policy_attachment" "ci_dev_admin" {
  role       = aws_iam_role.ci["dev-deploy"].name
  policy_arn = "arn:aws:iam::aws:policy/AdministratorAccess"
}

resource "aws_iam_role_policy" "ci_dev_guard" {
  name   = "mypaisa-bootstrap-ci-dev-guard"
  role   = aws_iam_role.ci["dev-deploy"].name
  policy = data.aws_iam_policy_document.guard_dev.json
}

# ci-prod-deploy applies prod after Arun approves; prod's data resources carry prevent_destroy and deletion
# protection, and it may not change the roles that hold the guard.
resource "aws_iam_role_policy_attachment" "ci_prod_admin" {
  role       = aws_iam_role.ci["prod-deploy"].name
  policy_arn = "arn:aws:iam::aws:policy/AdministratorAccess"
}

data "aws_iam_policy_document" "ci_prod_limits" {
  statement {
    sid       = "DenyChangingTheGuard"
    effect    = "Deny"
    actions   = ["iam:*"]
    resources = local.guard_holders
  }
}

resource "aws_iam_role_policy" "ci_prod_limits" {
  name   = "mypaisa-bootstrap-ci-prod-limits"
  role   = aws_iam_role.ci["prod-deploy"].name
  policy = data.aws_iam_policy_document.ci_prod_limits.json
}
