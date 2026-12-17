variable "env" {
  description = "dev or prod: the `<env>` in every name, path and tag."
  type        = string

  validation {
    condition     = contains(["dev", "prod"], var.env)
    error_message = "env is dev or prod."
  }
}

variable "protect_data" {
  description = "Deletion protection, point-in-time recovery and object versioning on the data stores (prod)."
  type        = bool
}

# --- The watch tower (ARCHITECTURE §9.3 to §9.9, MA-231) -----------------------------------------------------------

variable "alert_email" {
  description = <<-EOT
    The admin's address, which the mypaisa-<env>-admin-alerts topic emails. The repository is public, so it is never
    written in it: TF_VAR_alert_email on the laptop, the MYPAISA_ALERT_EMAIL secret in CI. Sensitive, so a plan posted
    on a pull request shows it as (sensitive value).
  EOT
  type        = string
  sensitive   = true

  validation {
    condition     = can(regex("^[^@[:space:]]+@[^@[:space:]]+\\.[^@[:space:]]+$", var.alert_email))
    error_message = "alert_email is the admin's address: set TF_VAR_alert_email (laptop) or the MYPAISA_ALERT_EMAIL secret (CI)."
  }
}

variable "functions" {
  description = "The Lambda functions, by their part of mypaisa-<env>-<part> (§9.3): each gets its log group and its alarms."
  type        = list(string)
  default     = ["api", "agent", "sender", "worker", "stream"]
}

variable "queues" {
  description = "Each SQS queue and its dead-letter queue, by part of mypaisa-<env>-<name> (§19.2, §19.3)."
  type = map(object({
    queue = string
    dlq   = string
  }))
  default = {
    updates = { queue = "updates.fifo", dlq = "updates-dlq.fifo" }
    outbox  = { queue = "outbox.fifo", dlq = "outbox-dlq.fifo" }
    work    = { queue = "work", dlq = "work-dlq" }
  }
}

variable "metric_namespace_prefix" {
  description = "The custom metrics' namespace is <prefix>/<env> (§9.5): MyPaisa/dev, MyPaisa/prod."
  type        = string
  default     = "MyPaisa"
}

variable "metric_names" {
  description = "The fixed custom metric names of §9.5, sixteen with no dimensions. Code reads them from the module's outputs, so each is named once."
  type        = map(string)
  default = {
    schedule_lateness    = "ScheduleLateness"
    model_cost_usd       = "ModelCostUSD"
    tokens               = "Tokens"
    cache_read_tokens    = "CacheReadTokens"
    time_to_first_token  = "TimeToFirstToken"
    refusals             = "Refusals"
    template_fallbacks   = "TemplateFallbacks"
    tool_errors          = "ToolErrors"
    proposals_cancelled  = "ProposalsCancelled"
    stream_resyncs       = "StreamResyncs"
    push_failures        = "PushFailures"
    price_freshness_days = "PriceFreshnessDays"
    audit_chain_ok       = "AuditChainOk"
    client_first_word    = "ClientFirstWord"
    client_errors        = "ClientErrors"
    client_crashes       = "ClientCrashes"
  }

  validation {
    condition     = length(var.metric_names) == 16
    error_message = "§9.5 fixes sixteen custom metrics; a new one is a change to ARCHITECTURE first."
  }
}

variable "owns_account_observability" {
  description = <<-EOT
    Transaction Search (the X-Ray destination, its indexing rule and the logs policy for aws/spans), Application
    Signals' discovery and the aws/spans ingestion alarm are one setting per account and region, and dev and prod
    share the account. One root owns them: dev's (Arun, 24 Nov 2026, MA-231). Prod's spans ride on it.
  EOT
  type        = bool
  default     = false
}

variable "probe" {
  description = "Dev's throwaway probe Lambda (Arun, 24 Nov 2026, MA-231): proves the tower live until the real images land (MA-237)."
  type        = bool
  default     = false
}

variable "retired_alarms" {
  description = "Functions gone this release whose errors alarm stays one more, out of the composite (MA-423)."
  type        = list(string)
  default     = []
}

variable "otel_layer_arn" {
  description = "The AWS Distro for OpenTelemetry Python layer, Application Signals build, for the probe (zip). The images unzip the same layer into /opt (§9.3)."
  type        = string
  default     = "arn:aws:lambda:us-east-1:615299751070:layer:AWSOpenTelemetryDistroPython:35"
}

# --- Sign-in: Cognito and its broker (docs/backend/auth-design.md §4, MA-109) ----------------------------------------

variable "cognito_pools" {
  description = <<-EOT
    The Cognito user pools this environment makes (auth-design.md §4.1), each mypaisa-<key>-users with its web client,
    its broker trigger mypaisa-<env>-auth[-local] and its broker key under /mypaisa-agent/<env>/auth/. The key is the
    environment's own name for its own pool, or `local` for the laptop's pool, which only dev holds (OQ-1). Dev wants
    both; prod none until the first release that ships the web app to prod (OQ-12).
  EOT
  type        = set(string)
  default     = []

  validation {
    condition     = alltrue([for p in var.cognito_pools : p == var.env || (p == "local" && var.env == "dev")])
    error_message = "cognito_pools holds the environment's own pool (its env) and, in dev alone, local."
  }

  # Each trigger's log group and alarms stand before it (observability.tf), so its part must be in var.functions.
  validation {
    condition     = alltrue([for p in var.cognito_pools : contains(var.functions, p == "local" ? "auth-local" : "auth")])
    error_message = "Each pool's broker trigger is in functions (auth for the environment's pool, auth-local for the laptop's), so its 14-day log group and its alarms are made before it."
  }
}

variable "lambda_image_digest" {
  description = <<-EOT
    The lambda image CI's Images job pushed for the commit being released, by its digest alone (sha256:<64 hex>), from
    the mypaisa ECR repository (infra/bootstrap/ecr.tf; MA-237, MA-347). Every broker trigger runs it, as
    <account>.dkr.ecr.<region>.amazonaws.com/mypaisa@<digest>. Null where there is no pool (prod, OQ-12).
  EOT
  type        = string
  default     = null

  validation {
    condition     = var.lambda_image_digest == null || can(regex("^sha256:[0-9a-f]{64}$", var.lambda_image_digest))
    error_message = "lambda_image_digest is the image's digest alone: sha256: and 64 lowercase hex digits, never a tag or a URI."
  }

  # Fails closed: a pool is never planned without the image its trigger runs.
  validation {
    condition     = length(var.cognito_pools) == 0 || var.lambda_image_digest != null
    error_message = "A Cognito pool's broker trigger runs the lambda image: pass lambda_image_digest (the release passes the digest CI pushed for its commit, MA-347)."
  }
}

# --- Dev serves the web app (docs/backend/auth-design.md §7 step 4; MA-266, MA-144, MA-73) ----------------------------

variable "web_hosting" {
  description = <<-EOT
    The api Lambda, its REST API on api_host, and CloudFront on dashboard_host serving the site bucket with /v1/* to the
    api (auth-design.md §7 step 4). Dev's root sets it; prod's does not until the release that ships the web app to
    prod (OQ-12). Everything in api.tf, site.tf and dns.tf, and the api's two alarms and widgets, stand only when it is
    true.
  EOT
  type        = bool
  default     = false

  # The api runs the lambda image, signs members in through this environment's own pool, and writes the log group the
  # watch tower made for it (observability.tf), so none of the three may be missing.
  validation {
    condition = !var.web_hosting || (
      contains(var.cognito_pools, var.env) && var.lambda_image_digest != null && contains(var.functions, "api")
    )
    error_message = "web_hosting needs this environment's own Cognito pool in cognito_pools, lambda_image_digest, and api in functions."
  }
}

variable "zone_name" {
  description = "The Route 53 zone the api and dashboard records go in, mypaisapp.com: the wealth tracker's, looked up by name and never managed here (ARCHITECTURE §17.2). Read only when web_hosting."
  type        = string
  default     = null

  validation {
    condition     = !var.web_hosting || try(can(regex("^[a-z0-9-]+(\\.[a-z0-9-]+)+$", var.zone_name)), false)
    error_message = "With web_hosting, zone_name is the zone's name, such as mypaisapp.com, with no trailing dot."
  }
}

variable "dashboard_host" {
  description = "The web app's host, dashboard-dev.mypaisapp.com in dev: CloudFront's alias, the api's web origin and the passkeys' relying party. Read only when web_hosting."
  type        = string
  default     = null

  validation {
    condition     = !var.web_hosting || try(endswith(var.dashboard_host, ".${var.zone_name}"), false)
    error_message = "With web_hosting, dashboard_host is a name in zone_name, such as dashboard-dev.mypaisapp.com."
  }
}

variable "api_host" {
  description = "The api's regional custom domain, api-dev.mypaisapp.com in dev: CloudFront's /v1/* origin and the iOS app's address. Read only when web_hosting."
  type        = string
  default     = null

  validation {
    condition     = !var.web_hosting || try(endswith(var.api_host, ".${var.zone_name}") && var.api_host != var.dashboard_host, false)
    error_message = "With web_hosting, api_host is a name in zone_name, such as api-dev.mypaisapp.com, and not dashboard_host."
  }
}

variable "google_web_client_id" {
  description = "The environment's Google web client id (MA-143): public, so it lives in reviewed code (auth-design.md OQ-5), never in SSM. Read only when web_hosting."
  type        = string
  default     = null

  validation {
    condition     = !var.web_hosting || try(can(regex("^[0-9]+-[a-z0-9]+\\.apps\\.googleusercontent\\.com$", var.google_web_client_id)), false)
    error_message = "With web_hosting, google_web_client_id is a Google web client id: <digits>-<id>.apps.googleusercontent.com."
  }
}
