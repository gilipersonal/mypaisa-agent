# MyPaisa's dev environment: the module with dev's settings, in its own state (ARCHITECTURE §17.4).
# Run it through infra/scripts/tf.sh dev, never bare terraform.
terraform {
  required_version = ">= 1.11"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = ">= 5.87, < 7.0"
    }
  }

  backend "s3" {
    bucket       = "wealth-tracker-tfstate"
    key          = "mypaisa-agent/dev/infra.tfstate"
    region       = "us-east-1"
    encrypt      = true
    use_lockfile = true
  }
}

provider "aws" {
  region = "us-east-1"

  default_tags {
    tags = {
      app   = "mypaisa"
      env   = "dev"
      owner = "arun"
    }
  }
}

variable "alert_email" {
  description = "The admin's address for mypaisa-dev-admin-alerts; never written in the repository (MA-231)."
  type        = string
  sensitive   = true
}

# The lambda image the broker triggers run (MA-347): the digest alone, sha256:<64 hex>, which the release's dev job
# reads from the image-digest-lambda artifact of the CI run on the commit it ships and passes as
# -var lambda_image_digest=<digest>. No default: a plan of dev without it fails, so no pool is ever planned without
# its trigger's image. On the laptop, give the digest dev runs now or the one CI pushed for your commit.
variable "lambda_image_digest" {
  description = "The lambda image's digest in the mypaisa ECR repository, sha256:<64 hex> (MA-237, MA-347)."
  type        = string

  validation {
    condition     = can(regex("^sha256:[0-9a-f]{64}$", var.lambda_image_digest))
    error_message = "lambda_image_digest is the image's digest alone: sha256: and 64 lowercase hex digits."
  }
}

module "mypaisa" {
  source = "../modules/mypaisa"

  env          = "dev"
  protect_data = false

  # The watch tower (MA-231). The admin's address never sits in this public repository: TF_VAR_alert_email on the
  # laptop, the MYPAISA_ALERT_EMAIL secret in CI.
  alert_email = var.alert_email

  # Transaction Search and Application Signals are one setting per account; dev's root owns them, and prod's spans
  # ride on them (Arun, 24 Nov 2026, MA-231). The probe proved the tower live until the first real function; it goes
  # with the broker triggers (MA-231, MA-347).
  owns_account_observability = true
  probe                      = false
  # The probe's errors alarm stays one release, out of the composite, so the composite drops it before it goes
  # (MA-423); MA-424 removes this line.
  retired_alarms = ["probe"]

  # Sign-in (auth-design.md §4, MA-109): dev's own pool, mypaisa-dev-users, and the laptop's, mypaisa-local-users
  # (Arun, 13 Dec 2026, OQ-1). Each pool's broker trigger joins the functions, for its log group and its alarms.
  cognito_pools       = ["dev", "local"]
  lambda_image_digest = var.lambda_image_digest
  functions           = ["api", "agent", "sender", "worker", "stream", "auth", "auth-local"]

  # Dev serves the web app (auth-design.md §7 step 4; MA-266, MA-144, MA-73): the api Lambda behind its REST API on
  # api-dev, and CloudFront on dashboard-dev with /v1/* to the api, so the web app and the api share one origin
  # (OQ-2). The zone and the certificate are the wealth tracker's, looked up by name (ARCHITECTURE §17.2). The Google
  # web client's id is public and lives in reviewed code (OQ-5): dev's "MyPaisa dev web" (MA-143), the same id as
  # scripts/local/config.py's GOOGLE_WEB_CLIENT_ID.
  web_hosting          = true
  zone_name            = "mypaisapp.com"
  dashboard_host       = "dashboard-dev.mypaisapp.com"
  api_host             = "api-dev.mypaisapp.com"
  google_web_client_id = "568205030327-6qcsauvfdarl0v2ia1a1n6169cv2ktql.apps.googleusercontent.com"
}

# X-Ray made aws/spans on dev's first span (24 Nov 2026, MA-231); the module holds its 30 days from here on.
import {
  to = module.mypaisa.aws_cloudwatch_log_group.spans[0]
  id = "aws/spans"
}

output "table_name" {
  value = module.mypaisa.table_name
}

output "bucket_names" {
  value = module.mypaisa.bucket_names
}

output "dashboard_name" {
  value = module.mypaisa.dashboard_name
}

output "alerts_topic_arn" {
  value = module.mypaisa.alerts_topic_arn
}

output "probe_function_name" {
  value = module.mypaisa.probe_function_name
}

output "cognito_pools" {
  value = module.mypaisa.cognito_pools
}

output "local_api_role_arn" {
  value = module.mypaisa.local_api_role_arn
}

output "site_bucket" {
  value = module.mypaisa.site_bucket
}

output "site_distribution_id" {
  value = module.mypaisa.site_distribution_id
}

output "dashboard_url" {
  value = module.mypaisa.dashboard_url
}

output "api_url" {
  value = module.mypaisa.api_url
}

output "api_function_name" {
  value = module.mypaisa.api_function_name
}
