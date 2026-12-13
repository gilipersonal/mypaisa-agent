# The local api's own role, mypaisa-dev-local-api (docs/backend/auth-design.md §6.2, [S10]; N3). Made only where the
# laptop's pool is, so only in dev. InitiateAuth, RespondToAuthChallenge and RevokeToken are Cognito's public calls and
# need no IAM; the api needs IAM only to read the laptop's broker key at start-up and to make a user when a claim is
# redeemed. So that is all this role may do: on the laptop's pool alone, never dev's, and nothing in DynamoDB, S3,
# SQS, Lambda or Logs. The api refuses to start in Cognito mode unless sts:GetCallerIdentity says it runs as this role.
#
# The owner's stack.sh up --cognito or --owner reaches it through his mypaisa-dev profile (the developer role,
# assumed with MFA), then `aws configure export-credentials --profile mypaisa-local-api`; role chaining caps the
# credentials at one hour. The trust names the developer role alone and carries no MFA condition of its own: the
# credentials AssumeRole returns hold no MFA context, so a second hop could never meet one (IAM, "Secure API access
# with MFA"). The MFA is the developer role's, required where that role is assumed (infra/bootstrap/roles.tf).

locals {
  local_api = contains(keys(local.pools), "local")
}

data "aws_iam_policy_document" "local_api_trust" {
  count = local.local_api ? 1 : 0

  statement {
    effect  = "Allow"
    actions = ["sts:AssumeRole"]
    principals {
      type        = "AWS"
      identifiers = ["arn:aws:iam::${local.account_id}:role/mypaisa-dev-developer"]
    }
  }
}

resource "aws_iam_role" "local_api" {
  count = local.local_api ? 1 : 0

  name                 = "${local.prefix}-local-api"
  description          = "The laptop's api in Cognito mode: the laptop's pool and its broker key, nothing else (MA-109, N3)"
  assume_role_policy   = data.aws_iam_policy_document.local_api_trust[0].json
  permissions_boundary = local.role_boundary
  max_session_duration = 3600
}

data "aws_iam_policy_document" "local_api" {
  count = local.local_api ? 1 : 0

  # The claim's calls (auth-design.md §3.2), on the laptop's pool by its ARN alone. No aws:ResourceTag/env condition
  # (review R1-c9 of MA-109): AWS's Service Authorization Reference lists the key for these three actions, but IAM's
  # policy simulator evaluates whatever context it is handed, for an action that takes the key or one that does not
  # (sts:GetCallerIdentity came out allowed under the same condition), so it cannot prove Cognito sends it. The pool's
  # own ARN scopes the grant, and dev's boundary still refuses anything tagged env=prod.
  statement {
    sid    = "ClaimOnTheLaptopsPoolOnly"
    effect = "Allow"
    actions = [
      "cognito-idp:AdminCreateUser",
      "cognito-idp:AdminGetUser",
      "cognito-idp:AdminSetUserPassword",
    ]
    resources = [aws_cognito_user_pool.users["local"].arn]
  }

  statement {
    sid       = "ReadTheLaptopsBrokerKey"
    effect    = "Allow"
    actions   = ["ssm:GetParameter"]
    resources = ["arn:aws:ssm:${local.region}:${local.account_id}:parameter${local.pools["local"].broker_key}"]
  }
}

resource "aws_iam_role_policy" "local_api" {
  count = local.local_api ? 1 : 0

  name   = "local-api"
  role   = aws_iam_role.local_api[0].name
  policy = data.aws_iam_policy_document.local_api[0].json
}
