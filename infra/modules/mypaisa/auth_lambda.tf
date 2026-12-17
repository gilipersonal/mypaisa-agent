# The broker trigger: one function per pool, serving Define, Create and Verify (docs/backend/auth-design.md §4.2,
# MA-109). mypaisa-<env>-auth for the environment's pool and mypaisa-<env>-auth-local for the laptop's. One per pool
# because a function's environment cannot name its own pool's id without a Terraform cycle; each reads only its own
# pool's broker key.
#
# The shared lambda image (MA-237), by the digest the release passes (MA-347): no digest, no pool (variables.tf
# fails the plan closed). The pool calls the live alias, which scripts/release.py publishes and moves, and moves back
# on a failed smoke. The code is backend/src/mypaisa_agent/handlers/cognito.py; until its keys are put by hand
# (auth-design.md §10, step D) the trigger refuses every answer.

locals {
  lambda_image_uri = var.lambda_image_digest == null ? null : "${local.account_id}.dkr.ecr.${local.region}.amazonaws.com/mypaisa@${var.lambda_image_digest}"

  # Of the role policies every function carries (§9.3), X-Ray's write alone, for the active tracing below. Not
  # AWSLambdaBasicExecutionRole, whose logs grant is every log group in the account: each trigger writes only its own
  # (below). Nor CloudWatchLambdaApplicationSignalsExecutionRolePolicy while the image carries no OpenTelemetry wrapper
  # (review R2-f6 of MA-109): nothing in the function writes Application Signals, so the grant would be unused. It
  # comes back with the wrapper; scripts/infra_guard_check.py pins this set.
  auth_role_policy_arns = [for a in local.lambda_role_policy_arns : a if endswith(a, "/AWSXRayDaemonWriteAccess")]

  auth_role_attachments = merge([
    for p in keys(local.pools) : { for a in local.auth_role_policy_arns : "${p} ${a}" => { pool = p, arn = a } }
  ]...)
}

resource "aws_iam_role" "auth" {
  for_each = local.pools

  name                 = "${local.prefix}-${each.value.function}"
  description          = "The broker trigger for ${each.value.name}: its own log group and its own broker key, nothing else (MA-109)"
  assume_role_policy   = data.aws_iam_policy_document.lambda_trust.json
  permissions_boundary = local.role_boundary
}

# Least privilege: no DynamoDB, no Cognito admin, nothing on the network beyond SSM. The broker key is a SecureString
# under the account's aws/ssm key, whose key policy decrypts it for a GetParameter, so no kms grant is needed. Both
# ARNs are written out, so the plan shows the whole document before anything exists (scripts/infra_guard_check.py).
data "aws_iam_policy_document" "auth" {
  for_each = local.pools

  statement {
    sid       = "WriteItsOwnLogGroup"
    effect    = "Allow"
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["arn:aws:logs:${local.region}:${local.account_id}:log-group:/aws/lambda/${local.prefix}-${each.value.function}:*"]
  }

  statement {
    sid       = "ReadItsOwnBrokerKey"
    effect    = "Allow"
    actions   = ["ssm:GetParameter"]
    resources = ["arn:aws:ssm:${local.region}:${local.account_id}:parameter${each.value.broker_key}"]
  }
}

resource "aws_iam_role_policy" "auth" {
  for_each = local.pools

  name   = "broker-trigger"
  role   = aws_iam_role.auth[each.key].name
  policy = data.aws_iam_policy_document.auth[each.key].json
}

resource "aws_iam_role_policy_attachment" "auth" {
  for_each = local.auth_role_attachments

  role       = aws_iam_role.auth[each.value.pool].name
  policy_arn = each.value.arn
}

resource "aws_lambda_function" "auth" {
  for_each = local.pools

  function_name = "${local.prefix}-${each.value.function}"
  description   = "Cognito broker trigger for ${each.value.name}: Define, Create and Verify (MA-109)"
  role          = aws_iam_role.auth[each.key].arn
  package_type  = "Image"
  image_uri     = local.lambda_image_uri
  architectures = ["arm64"]

  # More memory buys more CPU for a fast cold start; Cognito's trigger limit is a fixed 5 seconds.
  memory_size = 1024
  timeout     = 5

  image_config {
    command = ["mypaisa_agent.handlers.cognito.handler"]
  }

  # Lambda's own active tracing: each call's segment reaches X-Ray with no layer in the image.
  tracing_config {
    mode = "Active"
  }

  # No OpenTelemetry wrapper and no OTEL_ setting (review R1-f1 of MA-109): the lambda image carries no
  # /opt/otel-instrument (Dockerfile), and the runtime's bootstrap exits 127 on a wrapper that is not there, so neither
  # trigger could start. Nor is the layer added: it lengthens every cold start inside Cognito's fixed 5 seconds. They
  # come back together, the image first; scripts/infra_guard_check.py image refuses an image function with either
  # while the Dockerfile has no /opt/otel-instrument.
  environment {
    variables = {
      MYPAISA_ENVIRONMENT      = var.env
      MYPAISA_BROKER_KEY_PARAM = each.value.broker_key
    }
  }

  # The log group first, so it keeps its 14 days (observability.tf); the role's grants before the first invoke.
  depends_on = [aws_cloudwatch_log_group.function, aws_iam_role_policy.auth, aws_iam_role_policy_attachment.auth]
}

# The release publishes a version and moves this alias on every run (scripts/release.py); Terraform makes it once.
resource "aws_lambda_alias" "auth_live" {
  for_each = local.pools

  name             = "live"
  function_name    = aws_lambda_function.auth[each.key].function_name
  function_version = "$LATEST"

  lifecycle {
    ignore_changes = [function_version]
  }
}

# Only this pool, in this account, may invoke its trigger ([S10]).
resource "aws_lambda_permission" "auth_cognito" {
  for_each = local.pools

  statement_id   = "CognitoInvokesForItsOwnPool"
  action         = "lambda:InvokeFunction"
  function_name  = aws_lambda_function.auth[each.key].function_name
  qualifier      = aws_lambda_alias.auth_live[each.key].name
  principal      = "cognito-idp.amazonaws.com"
  source_arn     = aws_cognito_user_pool.users[each.key].arn
  source_account = local.account_id
}
