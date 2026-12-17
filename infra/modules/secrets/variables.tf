variable "env" {
  description = "dev or prod: the `<env>` in every parameter's path."
  type        = string

  validation {
    condition     = contains(["dev", "prod"], var.env)
    error_message = "env is dev or prod."
  }
}

variable "evals_key" {
  description = "Whether this environment holds the evals workspace's key (dev only; MA-21, MA-250)."
  type        = bool
  default     = false
}

variable "cognito_pools" {
  description = <<-EOT
    The Cognito pools whose broker keys this environment holds, as the stack's root names them (modules/mypaisa
    cognito_pools): the environment's own (auth/broker_key) and, in dev alone, the laptop's (auth/local_broker_key).
    Prod's comes with its pool (docs/backend/auth-design.md OQ-12).
  EOT
  type        = set(string)
  default     = []

  validation {
    condition     = alltrue([for p in var.cognito_pools : p == var.env || (p == "local" && var.env == "dev")])
    error_message = "cognito_pools holds the environment's own pool (its env) and, in dev alone, local."
  }
}
