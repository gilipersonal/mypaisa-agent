# The zone and the certificate are the wealth tracker's (wealth-tracker/infra/terraform/dns/, its own state;
# ARCHITECTURE §17.2): looked up here by name, never created or changed. MyPaisa adds only its own records in the zone:
# the dashboard's A and AAAA aliases to CloudFront and the api's A alias to its regional custom domain (MA-73, MA-144).
#
# Both lookups fail the plan closed: no public zone of that name, or no issued certificate, and nothing is planned.
#
# The certificate is found by the name it was issued for. The tracker's is issued for the apex, mypaisapp.com, with
# *.mypaisapp.com as its second name (its dns/main.tf: domain_name and subject_alternative_names), and the tracker's
# own environments look it up by the apex. The provider matches `domain` against a certificate's first name alone,
# never its other names, so a lookup of *.mypaisapp.com finds nothing and would fail even though the certificate
# covers both hosts. A certificate that does not cover a host fails at apply: CloudFront refuses an alias its
# certificate does not name, and API Gateway a custom domain.

data "aws_route53_zone" "main" {
  count = var.web_hosting ? 1 : 0

  name         = var.zone_name
  private_zone = false
}

data "aws_acm_certificate" "main" {
  count = var.web_hosting ? 1 : 0

  domain   = var.zone_name
  statuses = ["ISSUED"]
  types    = ["AMAZON_ISSUED"]

  # At renewal ACM issues the new certificate beside the old, and for a while both are ISSUED.
  most_recent = true
}

locals {
  zone_id         = one(data.aws_route53_zone.main[*].zone_id)
  certificate_arn = one(data.aws_acm_certificate.main[*].arn)
}

# Aliases, not CNAMEs: an alias to CloudFront or API Gateway is answered free. A and AAAA for the dashboard, since the
# distribution takes IPv6; A alone for the api, whose regional domain takes IPv4 alone. No allow_overwrite: a record
# already at either name fails the apply rather than being taken over.
resource "aws_route53_record" "dashboard" {
  for_each = var.web_hosting ? toset(["A", "AAAA"]) : toset([])

  zone_id = local.zone_id
  name    = var.dashboard_host
  type    = each.key

  alias {
    name                   = aws_cloudfront_distribution.site[0].domain_name
    zone_id                = aws_cloudfront_distribution.site[0].hosted_zone_id
    evaluate_target_health = false
  }
}

resource "aws_route53_record" "api" {
  count = var.web_hosting ? 1 : 0

  zone_id = local.zone_id
  name    = aws_api_gateway_domain_name.api[0].domain_name
  type    = "A"

  alias {
    name                   = aws_api_gateway_domain_name.api[0].regional_domain_name
    zone_id                = aws_api_gateway_domain_name.api[0].regional_zone_id
    evaluate_target_health = false
  }
}
