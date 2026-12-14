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
