# The api (docs/backend/auth-design.md §7 step 4; MA-266, MA-144): FastAPI behind a REST API, through Mangum
# (backend/src/mypaisa_agent/handlers/api.py), on the shared lambda image by the digest the release passes (MA-347). A
# REST API, not an HTTP API, because only a REST API streams (MA-229); the stream itself is MA-30's.
#
# Two ways in: the web app calls /v1/* on its own origin, which CloudFront forwards here (site.tf), and the iOS app
# will call api_host directly (MA-168). The execute-api endpoint is off, so the custom domain is the only door. API
# Gateway authorises nothing: the api checks the session on every call itself (auth-design §3.5). It throttles the
# sign-in routes apart from the rest, in the stage's method settings (OQ-13: throttling now, WAF looked at before
# prod).
#
# Three proxy resources, not two: a static resource's siblings are cut out of a greedy one (API Gateway, "Set up a
# method request", proxy resources), so /{proxy+} beside v1 never sees /v1/..., and /v1/{proxy+} beside auth never
# sees /v1/auth/.... /v1/auth/{proxy+} takes the sign-in routes, /v1/{proxy+} the rest of /v1, and /{proxy+} anything
# else, which the api answers 404 (/docs among them).

locals {
  api_name  = "${local.prefix}-api"
  api_stage = var.env

  # The environment's own pool and its broker key (cognito.tf); web_hosting's validation holds that it is made.
  api_pool = lookup(local.pools, var.env, null)

  # X-Ray's write alone, as each broker trigger carries (auth_lambda.tf): the image has no OpenTelemetry wrapper yet,
  # so no Application Signals, and its own log group by an inline grant, never AWSLambdaBasicExecutionRole's every
  # log group. scripts/infra_guard_check.py pins this set.
  api_role_policy_arns = local.auth_role_policy_arns

  # Each proxy resource by its route, under its parent.
  api_routes = var.web_hosting ? {
    auth = one(aws_api_gateway_resource.v1_auth[*].id)
    v1   = one(aws_api_gateway_resource.v1[*].id)
    rest = one(aws_api_gateway_rest_api.api[*].root_resource_id)
  } : {}
}

# --- The function and its role ----------------------------------------------------------------------------------------

resource "aws_iam_role" "api" {
  count = var.web_hosting ? 1 : 0

  name                 = local.api_name
  description          = "The api Lambda: the core table by item without Scan, the claim's three calls on its own pool, its broker key, its own log group and reading its documents bucket's objects (MA-266, MA-148)"
  assume_role_policy   = data.aws_iam_policy_document.lambda_trust.json
  permissions_boundary = local.role_boundary
}

# Exactly auth-design §7 step 4's grants, and the read of its documents (docs/backend/files-design.md decision 7, MA-148).
# Every ARN but the pool's is written out, so the plan shows the document whole (scripts/infra_guard_check.py). The
# broker key is a SecureString under the account's aws/ssm key, whose key policy decrypts it for a GetParameter, so no
# kms grant is needed.
data "aws_iam_policy_document" "api" {
  count = var.web_hosting ? 1 : 0

  statement {
    sid       = "WriteItsOwnLogGroup"
    effect    = "Allow"
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["arn:aws:logs:${local.region}:${local.account_id}:log-group:/aws/lambda/${local.api_name}:*"]
  }

  # The single table (ARCHITECTURE §4.1), item by item: no Scan, no batch, no PartiQL, nothing on the table itself.
  # TransactWriteItems is not an IAM action: DynamoDB authorises each item of a transaction as ConditionCheckItem,
  # PutItem, UpdateItem or DeleteItem, and TransactGetItems as GetItem (the Service Authorization Reference).
  statement {
    sid    = "TheCoreTableByItemWithoutScan"
    effect = "Allow"
    actions = [
      "dynamodb:ConditionCheckItem",
      "dynamodb:DeleteItem",
      "dynamodb:GetItem",
      "dynamodb:PutItem",
      "dynamodb:Query",
      "dynamodb:UpdateItem",
    ]
    resources = ["arn:aws:dynamodb:${local.region}:${local.account_id}:table/${local.prefix}-core"]
  }

  # A claim makes the member's Cognito user (auth-design §3.2), on this environment's pool alone, as the api's own
  # role on AWS (the laptop's api keeps its caller check). InitiateAuth, RespondToAuthChallenge and RevokeToken are
  # Cognito's public calls and need no grant.
  statement {
    sid    = "ClaimOnItsOwnPoolOnly"
    effect = "Allow"
    actions = [
      "cognito-idp:AdminCreateUser",
      "cognito-idp:AdminGetUser",
      "cognito-idp:AdminSetUserPassword",
    ]
    resources = [aws_cognito_user_pool.users[var.env].arn]
  }

  statement {
    sid       = "ReadItsOwnBrokerKey"
    effect    = "Allow"
    actions   = ["ssm:GetParameter"]
    resources = ["arn:aws:ssm:${local.region}:${local.account_id}:parameter${local.api_pool.broker_key}"]
  }

  # Open on a record's sheet answers a five-minute link to a kept file, signed by this role, so the role reads the
  # objects of its own documents bucket (files-design.md §1 and decision 7; Arun, 21 Dec 2026: "Accept all"). GetObject
  # alone, on the objects alone: no put (the seed's keep runs as the developer role; the chat's upload brings its own
  # grant with MA-37), no delete or version call (a file is kept for good, ARCHITECTURE §4.6), no list (a file the
  # reader may not open is a 404 from the api itself), and no other bucket. The bucket is encrypted with S3's own key,
  # so no kms grant. Where web_hosting is on, as the role itself: dev today, prod with its hosting (MA-418).
  # scripts/infra_guard_check.py alarms pins this statement, offline.
  statement {
    sid       = "ReadItsOwnDocuments"
    effect    = "Allow"
    actions   = ["s3:GetObject"]
    resources = ["arn:aws:s3:::${local.prefix}-documents/*"]
  }
}

resource "aws_iam_role_policy" "api" {
  count = var.web_hosting ? 1 : 0

  name   = "api"
  role   = aws_iam_role.api[0].name
  policy = data.aws_iam_policy_document.api[0].json
}

resource "aws_iam_role_policy_attachment" "api" {
  for_each = var.web_hosting ? toset(local.api_role_policy_arns) : toset([])

  role       = aws_iam_role.api[0].name
  policy_arn = each.value
}

resource "aws_lambda_function" "api" {
  count = var.web_hosting ? 1 : 0

  function_name = local.api_name
  description   = "The api: FastAPI through Mangum, behind the REST API on ${var.api_host} and CloudFront's /v1/* (MA-266)"
  role          = aws_iam_role.api[0].arn
  package_type  = "Image"
  image_uri     = local.lambda_image_uri
  architectures = ["arm64"]

  # 29 s is API Gateway's own integration limit: the function never runs on after its caller has been answered.
  memory_size = 1024
  timeout     = 29

  image_config {
    command = ["mypaisa_agent.handlers.api.handler"]
  }

  tracing_config {
    mode = "Active"
  }

  # Public ids and names alone (OQ-5): the broker key is read from SSM at start, by its name. No wrapper and no
  # OpenTelemetry setting while the image carries none (auth_lambda.tf; scripts/infra_guard_check.py image). The
  # documents bucket's name turns Open on (MA-148): with none, the api answers 503 files_unavailable.
  environment {
    variables = {
      MYPAISA_ENVIRONMENT           = var.env
      MYPAISA_WEB_ORIGIN            = "https://${var.dashboard_host}"
      MYPAISA_PASSKEY_RP_ID         = var.dashboard_host
      MYPAISA_GOOGLE_WEB_CLIENT_ID  = var.google_web_client_id
      MYPAISA_COGNITO_POOL_ID       = aws_cognito_user_pool.users[var.env].id
      MYPAISA_COGNITO_WEB_CLIENT_ID = aws_cognito_user_pool_client.web[var.env].id
      MYPAISA_BROKER_KEY_PARAM      = local.api_pool.broker_key
      MYPAISA_DOCUMENTS_BUCKET_NAME = aws_s3_bucket.this["documents"].bucket
    }
  }

  # The log group first, so it keeps its 14 days (observability.tf); the role's grants before the first invoke.
  depends_on = [aws_cloudwatch_log_group.function, aws_iam_role_policy.api, aws_iam_role_policy_attachment.api]
}

# The release publishes a version and moves this alias on every run (scripts/release.py), and moves it back on a
# failed smoke; Terraform makes it once. API Gateway calls the alias, never $LATEST.
resource "aws_lambda_alias" "api_live" {
  count = var.web_hosting ? 1 : 0

  name             = "live"
  function_name    = aws_lambda_function.api[0].function_name
  function_version = "$LATEST"

  lifecycle {
    ignore_changes = [function_version]
  }
}

# Only this REST API, through its own stage, may invoke the live alias.
resource "aws_lambda_permission" "api_gateway" {
  count = var.web_hosting ? 1 : 0

  statement_id  = "TheRestApiInvokesTheLiveAlias"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.api[0].function_name
  qualifier     = aws_lambda_alias.api_live[0].name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_api_gateway_rest_api.api[0].execution_arn}/${local.api_stage}/*"
}

# --- The REST API -----------------------------------------------------------------------------------------------------

# Every media type is binary (MA-478), so an answer the function sends as base64 (a larger read, gzipped by
# api/middleware.py) reaches the caller as its bytes; a text answer goes on as text. It is */* because API Gateway picks
# by the first media type of the caller's Accept header, which we do not choose ("Return binary media from a Lambda proxy
# integration"). Without it a browser is told gzip and handed base64, so to take it away, first release an api that does
# not compress: the release applies this before it moves the live alias.
#
# No minimum_compression_size: it is one setting for every route, /v1/auth/* included, and the api leaves out the
# sign-in routes and any answer that sets a cookie (the BREACH attack).
resource "aws_api_gateway_rest_api" "api" {
  count = var.web_hosting ? 1 : 0

  name                         = local.api_name
  description                  = "The api: /v1/auth/{proxy+}, /v1/{proxy+} and /{proxy+}, each ANY through a Lambda proxy to ${local.api_name}:live (MA-144)"
  disable_execute_api_endpoint = true
  binary_media_types           = ["*/*"]

  endpoint_configuration {
    types = ["REGIONAL"]
  }
}

resource "aws_api_gateway_resource" "v1" {
  count = var.web_hosting ? 1 : 0

  rest_api_id = aws_api_gateway_rest_api.api[0].id
  parent_id   = aws_api_gateway_rest_api.api[0].root_resource_id
  path_part   = "v1"
}

resource "aws_api_gateway_resource" "v1_auth" {
  count = var.web_hosting ? 1 : 0

  rest_api_id = aws_api_gateway_rest_api.api[0].id
  parent_id   = aws_api_gateway_resource.v1[0].id
  path_part   = "auth"
}

resource "aws_api_gateway_resource" "proxy" {
  for_each = local.api_routes

  rest_api_id = aws_api_gateway_rest_api.api[0].id
  parent_id   = each.value
  path_part   = "{proxy+}"
}

resource "aws_api_gateway_method" "proxy" {
  for_each = aws_api_gateway_resource.proxy

  rest_api_id   = aws_api_gateway_rest_api.api[0].id
  resource_id   = each.value.id
  http_method   = "ANY"
  authorization = "NONE"
}

resource "aws_api_gateway_integration" "proxy" {
  for_each = aws_api_gateway_method.proxy

  rest_api_id             = aws_api_gateway_rest_api.api[0].id
  resource_id             = each.value.resource_id
  http_method             = each.value.http_method
  type                    = "AWS_PROXY"
  integration_http_method = "POST"
  uri                     = aws_lambda_alias.api_live[0].invoke_arn
}

# A new deployment whenever a route, its method, its integration or the API's binary media types change (a change to the
# REST API itself reaches the stage only by a deployment); the stage moves to it before the old one goes.
resource "aws_api_gateway_deployment" "api" {
  count = var.web_hosting ? 1 : 0

  rest_api_id = aws_api_gateway_rest_api.api[0].id

  triggers = {
    routes = sha1(jsonencode([
      for k in sort(keys(local.api_routes)) : [
        aws_api_gateway_resource.proxy[k].id,
        aws_api_gateway_method.proxy[k].id,
        aws_api_gateway_integration.proxy[k].id,
        aws_api_gateway_integration.proxy[k].uri,
      ]
    ]))
    binary_media_types = join(",", aws_api_gateway_rest_api.api[0].binary_media_types)
  }

  lifecycle {
    create_before_destroy = true
  }
}

# The access log in JSON (ARCHITECTURE §9.7): the request and trace ids, the route and path, the status and the
# latencies; never a body, a query string, a header, an address or a user agent. There is no authorizer, so no member.
resource "aws_api_gateway_stage" "api" {
  count = var.web_hosting ? 1 : 0

  rest_api_id          = aws_api_gateway_rest_api.api[0].id
  deployment_id        = aws_api_gateway_deployment.api[0].id
  stage_name           = local.api_stage
  xray_tracing_enabled = true

  access_log_settings {
    destination_arn = aws_cloudwatch_log_group.api_access.arn
    format = jsonencode({
      request_id             = "$context.requestId"
      extended_request_id    = "$context.extendedRequestId"
      trace_id               = "$context.xrayTraceId"
      time_epoch_ms          = "$context.requestTimeEpoch"
      method                 = "$context.httpMethod"
      route                  = "$context.resourcePath"
      path                   = "$context.path"
      protocol               = "$context.protocol"
      status                 = "$context.status"
      latency_ms             = "$context.responseLatency"
      integration_status     = "$context.integrationStatus"
      integration_latency_ms = "$context.integrationLatency"
      response_length        = "$context.responseLength"
      error                  = "$context.error.message"
    })
  }

  # API Gateway refuses a stage's access log until the account names its logging role (below).
  depends_on = [aws_api_gateway_account.logs]
}

# OQ-13: every method of the stage at 20 a second with a burst of 40; the sign-in routes' own 5 and 10 waits for
# MA-430 (below). Detailed per-method metrics stay off (they are paid custom metrics; the stage's own are free), and so do
# execution logs and the cache.
resource "aws_api_gateway_method_settings" "all" {
  count = var.web_hosting ? 1 : 0

  rest_api_id = aws_api_gateway_rest_api.api[0].id
  stage_name  = aws_api_gateway_stage.api[0].stage_name
  method_path = "*/*"

  settings {
    throttling_rate_limit  = 20
    throttling_burst_limit = 40
    metrics_enabled        = false
    logging_level          = "OFF"
    data_trace_enabled     = false
    caching_enabled        = false
  }
}

# The sign-in routes' own throttle (OQ-13: 5 a second with a burst of 10 on v1/auth/{proxy+}) is not on dev:
# UpdateStage refused its method setting as v1/auth/{proxy+}/ANY and as ~1v1~1auth~1{proxy+}/ANY ("Invalid method
# setting path", release runs 49537102467 and 49548742806), and Arun chose dev up first (15 Dec 2026: "Yes remove
# throttle, I want dev up"). The sign-in routes share the stage's 20 and 40 above until MA-430 brings theirs back in a
# form proved on dev. The method-path check in infra_guard_check.py alarms still holds any method setting to */* or
# its resource path escaped with ~1.

# --- The custom domain ------------------------------------------------------------------------------------------------

resource "aws_api_gateway_domain_name" "api" {
  count = var.web_hosting ? 1 : 0

  domain_name              = var.api_host
  regional_certificate_arn = local.certificate_arn
  security_policy          = "TLS_1_2"

  endpoint_configuration {
    types = ["REGIONAL"]
  }
}

# The domain's root is the stage: https://<api_host>/v1/health is the stage's /v1/health.
resource "aws_api_gateway_base_path_mapping" "api" {
  count = var.web_hosting ? 1 : 0

  api_id      = aws_api_gateway_rest_api.api[0].id
  stage_name  = aws_api_gateway_stage.api[0].stage_name
  domain_name = aws_api_gateway_domain_name.api[0].domain_name
}

# --- API Gateway's logging role: one per account and region ---------------------------------------------------------
#
# A REST API writes its access log through the role the account's API Gateway settings name, set once per region; a
# stage with an access log is refused until it is. Dev and prod share the account, so, like Transaction Search
# (observability.tf), dev's root owns it (owns_account_observability).
#
# The role carries AWS's AmazonAPIGatewayPushToCloudWatchLogs, exactly, and nothing else. API Gateway's UpdateAccount
# refuses a role without that policy's permissions: the first dev release of PR 3 stopped here on a narrower inline
# policy ("The role ARN does not have required permissions configured", MA-428). What holds the role in instead:
#   - it is trusted by API Gateway alone, so no person, function or other service can act as it;
#   - it carries dev's boundary, as every role dev's stack makes must (infra/bootstrap/prod_guard.tf), so the policy's
#     logs actions reach every log group but prod's, which the boundary denies by name and by tag; prod's own web
#     hosting (MA-418) brings a logging role the boundary does not hold;
#   - API Gateway writes with it only what a stage asks: here, dev's access log, with execution logs off.
# scripts/infra_guard_check.py holds the role to exactly this one managed policy, no inline policy, and that trust.

data "aws_iam_policy_document" "api_gateway_trust" {
  statement {
    effect  = "Allow"
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["apigateway.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "api_gateway_logs" {
  count = var.web_hosting && var.owns_account_observability ? 1 : 0

  name                 = "${local.prefix}-api-gateway-logs"
  description          = "API Gateway's logging role, named in the account's settings: AWS's AmazonAPIGatewayPushToCloudWatchLogs, any non-prod log group, through API Gateway alone (MA-144, MA-428)"
  assume_role_policy   = data.aws_iam_policy_document.api_gateway_trust.json
  permissions_boundary = local.role_boundary
}

resource "aws_iam_role_policy_attachment" "api_gateway_logs" {
  count = var.web_hosting && var.owns_account_observability ? 1 : 0

  role       = aws_iam_role.api_gateway_logs[0].name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonAPIGatewayPushToCloudWatchLogs"
}

resource "aws_api_gateway_account" "logs" {
  count = var.web_hosting && var.owns_account_observability ? 1 : 0

  cloudwatch_role_arn = aws_iam_role.api_gateway_logs[0].arn

  depends_on = [aws_iam_role_policy_attachment.api_gateway_logs]
}
