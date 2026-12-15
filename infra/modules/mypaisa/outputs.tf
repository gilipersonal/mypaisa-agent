output "table_name" {
  description = "The single table."
  value       = aws_dynamodb_table.core.name
}

output "bucket_names" {
  description = "Each bucket by its part."
  value       = { for k, b in aws_s3_bucket.this : k => b.bucket }
}

# --- The watch tower (MA-231): what the Lambda stories and the code take from here -----------------------------------

output "metric_namespace" {
  description = "The custom metrics' namespace (§9.5)."
  value       = local.metric_namespace
}

output "metric_names" {
  description = "The sixteen fixed custom metric names (§9.5), by key."
  value       = var.metric_names
}

output "alerts_topic_arn" {
  description = "mypaisa-<env>-admin-alerts: every alarm's first route (§9.6)."
  value       = aws_sns_topic.alerts.arn
}

output "log_group_names" {
  description = "Each function's log group, and the api's access log."
  value = merge(
    { for p, g in aws_cloudwatch_log_group.function : p => g.name },
    { api_access = aws_cloudwatch_log_group.api_access.name },
  )
}

output "lambda_otel_environment" {
  description = "Each function's OpenTelemetry environment (§9.3); the release adds build and version."
  value       = local.otel_environment
}

output "lambda_role_policy_arns" {
  description = "The managed policies every function's role carries (§9.3)."
  value       = local.lambda_role_policy_arns
}

output "dashboard_name" {
  description = "The environment's dashboard (§9.5)."
  value       = aws_cloudwatch_dashboard.main.dashboard_name
}

output "probe_function_name" {
  description = "Dev's probe Lambda, while it stands (MA-231); null where there is none."
  value       = var.probe ? aws_lambda_function.probe[0].function_name : null
}

# --- Sign-in (MA-109): the public ids the api and the laptop are configured with (OQ-5: in reviewed code) -----------

output "cognito_pools" {
  description = "Each pool by its key: its id, ARN and web client id (all public), its trigger and its broker key's SSM name."
  value = { for p, pool in aws_cognito_user_pool.users : p => {
    name           = pool.name
    id             = pool.id
    arn            = pool.arn
    web_client_id  = aws_cognito_user_pool_client.web[p].id
    trigger        = aws_lambda_function.auth[p].function_name
    broker_key_ssm = local.pools[p].broker_key
  } }
}

output "local_api_role_arn" {
  description = "mypaisa-dev-local-api, which the laptop's api assumes in Cognito mode (auth-design.md §6.2); null where there is no local pool."
  value       = local.local_api ? aws_iam_role.local_api[0].arn : null
}

# --- Dev serves the web app (MA-266, MA-144, MA-73): what the release's web step and the smoke take from here --------
#
# Each is null where web_hosting is off (prod, until OQ-12).

output "site_bucket" {
  description = "The bucket the release syncs the built web app into."
  value       = var.web_hosting ? aws_s3_bucket.this["site"].bucket : null
}

output "site_distribution_id" {
  description = "The dashboard's CloudFront distribution, which the release invalidates (/ and /index.html) after a sync."
  value       = one(aws_cloudfront_distribution.site[*].id)
}

output "dashboard_url" {
  description = "The web app, and /v1/* through CloudFront: what the smoke checks the headers and the api against."
  value       = var.web_hosting ? "https://${var.dashboard_host}" : null
}

output "api_url" {
  description = "The api's own domain (the execute-api endpoint is off): what the iOS app and the smoke call directly."
  value       = var.web_hosting ? "https://${aws_api_gateway_domain_name.api[0].domain_name}" : null
}

output "api_function_name" {
  description = "The api Lambda, whose live alias the release publishes and moves."
  value       = one(aws_lambda_function.api[*].function_name)
}
