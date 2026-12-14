# MyPaisa's prod environment: the module with prod's settings, in its own state (ARCHITECTURE §17.4).
# Run it through infra/scripts/tf.sh prod, never bare terraform.
# Applied only by CI, from the prod environment after Arun approves (MA-107); a local apply is refused.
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
    key          = "mypaisa-agent/prod/infra.tfstate"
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
      env   = "prod"
      owner = "arun"
    }
  }
}

variable "alert_email" {
  description = "The admin's address for mypaisa-prod-admin-alerts; never written in the repository (MA-231)."
  type        = string
  sensitive   = true
}

module "mypaisa" {
  source = "../modules/mypaisa"

  env          = "prod"
  protect_data = true

  # The watch tower (MA-231). The admin's address never sits in this public repository: TF_VAR_alert_email on the
  # laptop, the MYPAISA_ALERT_EMAIL secret in CI.
  alert_email = var.alert_email

  # No Cognito pool, no broker trigger and no lambda image yet: they come with the first release that ships the web
  # app to prod (docs/backend/auth-design.md OQ-12), as their own story.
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
