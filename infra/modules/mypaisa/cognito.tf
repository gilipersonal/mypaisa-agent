# Cognito, at sign-in only (docs/backend/auth-design.md §4.1, MA-109). The api checks Google's token or the passkey
# itself, then asks the pool to vouch for the member through a custom-auth broker challenge that only the api and the
# pool's trigger can answer (auth_lambda.tf); it revokes the refresh token at once and keeps its own session. No
# Cognito token reaches a browser, so the pool has no hosted UI, no domain, no OAuth and no password flow.
#
# Dev makes two pools: mypaisa-dev-users for hosted dev and mypaisa-local-users for the laptop (Arun, 13 Dec 2026,
# OQ-1: "Accept all"), so the laptop never holds dev's broker key. Prod makes none until OQ-12.
#
# Costly to undo (§12): a custom attribute can be added but never changed or removed, and a new pool strands every
# link, so both schema blocks are written once, with their constraints, and every pool carries prevent_destroy.

locals {
  # Each pool's names, fixed by auth-design.md §4: a renamed pool, function or key would strand every link.
  pools = { for p in var.cognito_pools : p => {
    name       = "mypaisa-${p}-users"
    part       = p == "local" ? "local-users" : "users"
    function   = p == "local" ? "auth-local" : "auth"
    broker_key = "/mypaisa-agent/${var.env}/auth/${p == "local" ? "local_broker_key" : "broker_key"}"
  } }
}

resource "aws_cognito_user_pool" "users" {
  for_each = local.pools

  name           = each.value.name
  user_pool_tier = "ESSENTIALS"

  # Deletion protection on every pool, dev's and the laptop's included (design §4.1, §12): a pool holds the members'
  # links, and replacing one strands every link. Each also carries prevent_destroy below.
  deletion_protection = "ACTIVE"

  # Google's own two-factor stands for a member (MA-72); passkeys are the api's, never Cognito's (§1.3, [S11]).
  mfa_configuration = "OFF"

  # No self sign-up: the api makes each user, at a claim (AdminCreateUser), with an opaque username and no email or
  # phone; nothing is ever sent to a user.
  admin_create_user_config {
    allow_admin_create_user_only = true
  }

  account_recovery_setting {
    recovery_mechanism {
      name     = "admin_only"
      priority = 1
    }
  }

  # Cognito gives every user a password; ours are 128 random characters nobody keeps, and no client can use one.
  password_policy {
    minimum_length                   = 99
    require_lowercase                = true
    require_uppercase                = true
    require_numbers                  = true
    require_symbols                  = true
    temporary_password_validity_days = 1
  }

  username_configuration {
    case_sensitive = true
  }

  # The anchor the trigger checks the broker's subject against: set once at AdminCreateUser, never changed ([S3]).
  schema {
    name                     = "google_sub"
    attribute_data_type      = "String"
    mutable                  = false
    developer_only_attribute = false
    required                 = false

    string_attribute_constraints {
      min_length = 1
      max_length = 255
    }
  }

  # Apple's anchor, unused until Apple (§9), written now so adding it later never plans a new pool.
  schema {
    name                     = "apple_sub"
    attribute_data_type      = "String"
    mutable                  = false
    developer_only_attribute = false
    required                 = false

    string_attribute_constraints {
      min_length = 1
      max_length = 255
    }
  }

  # One function serves all three challenge triggers, behind the live alias the release moves (MA-347).
  lambda_config {
    define_auth_challenge          = aws_lambda_alias.auth_live[each.key].arn
    create_auth_challenge          = aws_lambda_alias.auth_live[each.key].arn
    verify_auth_challenge_response = aws_lambda_alias.auth_live[each.key].arn
  }

  tags = {
    part = each.value.part
  }

  lifecycle {
    prevent_destroy = true
  }
}

# The web client: public (no secret to reach state), custom auth alone, short tokens, no OAuth. The api calls
# InitiateAuth and RespondToAuthChallenge with it, then RevokeToken on the refresh token Cognito returns.
resource "aws_cognito_user_pool_client" "web" {
  for_each = aws_cognito_user_pool.users

  name         = "mypaisa-${each.key}-web"
  user_pool_id = each.value.id

  generate_secret = false

  # No USER_PASSWORD_AUTH, USER_SRP_AUTH, ADMIN_USER_PASSWORD_AUTH or USER_AUTH, and no refresh: the api never
  # refreshes on the web client (auth-design.md §4.1, §15 unsure 2: the apply settles whether Cognito insists on
  # ALLOW_REFRESH_TOKEN_AUTH).
  explicit_auth_flows = ["ALLOW_CUSTOM_AUTH"]

  prevent_user_existence_errors        = "ENABLED"
  enable_token_revocation              = true
  allowed_oauth_flows_user_pool_client = false
  supported_identity_providers         = ["COGNITO"]

  # Minutes: the broker's window, and tokens the api drops at once.
  auth_session_validity  = 3
  access_token_validity  = 5
  id_token_validity      = 5
  refresh_token_validity = 60

  token_validity_units {
    access_token  = "minutes"
    id_token      = "minutes"
    refresh_token = "minutes"
  }

  # Explicit both ways. An unset write list lets the client write every attribute; a harmless standard one keeps it
  # from writing any custom attribute (the anchors are immutable as well).
  read_attributes  = ["custom:google_sub", "custom:apple_sub"]
  write_attributes = ["locale"]
}
