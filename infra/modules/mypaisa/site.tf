# The dashboard (docs/backend/auth-design.md §7 step 4; MA-73): CloudFront on dashboard_host, serving the site bucket
# (s3.tf) through an origin access control, and forwarding /v1/* to the api on api_host (api.tf), so the web app and
# the api share one origin: the session cookie travels on one host and the web needs no CORS (OQ-2).
#
# The release's dev job syncs the built web app into the bucket and invalidates / and /index.html on this
# distribution (site_bucket and site_distribution_id, outputs.tf). There is no S3 error-page fallback: the
# viewer-request function sends page paths to the shell and leaves every real file alone (site/viewer_request.js).
#
# No WAF (OQ-13: the REST API's throttling now, WAF looked at again before prod), and no access log (paid, and §9.7
# watches CloudFront through its function's metrics).

# AWS's own policies, by name: the lookups fail the plan closed if AWS ever renames one.
data "aws_cloudfront_cache_policy" "caching_optimized" {
  count = var.web_hosting ? 1 : 0

  name = "Managed-CachingOptimized"
}

data "aws_cloudfront_cache_policy" "caching_disabled" {
  count = var.web_hosting ? 1 : 0

  name = "Managed-CachingDisabled"
}

data "aws_cloudfront_origin_request_policy" "all_viewer_except_host" {
  count = var.web_hosting ? 1 : 0

  name = "Managed-AllViewerExceptHostHeader"
}

resource "aws_cloudfront_origin_access_control" "site" {
  count = var.web_hosting ? 1 : 0

  name                              = "${local.prefix}-site"
  description                       = "The dashboard reads ${local.prefix}-site, signing every request (MA-73)"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

resource "aws_cloudfront_function" "site_paths" {
  count = var.web_hosting ? 1 : 0

  name    = "${local.prefix}-site-paths"
  comment = "Page paths to the shell, real files and the well-known files as themselves (MA-229)"
  runtime = "cloudfront-js-2.0"
  code    = file("${path.module}/site/viewer_request.js")
  publish = true
}

# The security headers ([S8]), on every answer, the api's through /v1/* included. frame-ancestors is sent here because
# a meta tag cannot carry it; the page's own CSP, with SvelteKit's script hashes, is in index.html (web/vite.config.ts).
# Cross-Origin-Opener-Policy is same-origin: Google's sign-in is a redirect since MA-426, so no popup needs the opener.
# The Permissions-Policy keeps passkeys for the page itself and turns off what the app never uses (no camera,
# microphone, place, payment or USB); the clipboard and the share sheet the app does use stay as browsers give them.
resource "aws_cloudfront_response_headers_policy" "site" {
  count = var.web_hosting ? 1 : 0

  name    = "${local.prefix}-site-headers"
  comment = "The dashboard's security headers (MA-73)"

  security_headers_config {
    strict_transport_security {
      access_control_max_age_sec = 63072000
      include_subdomains         = false
      preload                    = false
      override                   = true
    }

    content_security_policy {
      content_security_policy = "frame-ancestors 'none'"
      override                = true
    }

    content_type_options {
      override = true
    }

    referrer_policy {
      referrer_policy = "strict-origin-when-cross-origin"
      override        = true
    }
  }

  custom_headers_config {
    items {
      header   = "Cross-Origin-Opener-Policy"
      value    = "same-origin"
      override = true
    }

    items {
      header   = "Permissions-Policy"
      value    = "camera=(), microphone=(), geolocation=(), payment=(), usb=(), publickey-credentials-get=(self), publickey-credentials-create=(self)"
      override = true
    }
  }
}

resource "aws_cloudfront_distribution" "site" {
  count = var.web_hosting ? 1 : 0

  enabled             = true
  comment             = "${var.dashboard_host}: the web app from ${local.prefix}-site, and /v1/* to ${var.api_host} (MA-73)"
  aliases             = [var.dashboard_host]
  default_root_object = "index.html"
  http_version        = "http2and3"
  is_ipv6_enabled     = true
  price_class         = "PriceClass_100"

  origin {
    origin_id                = "site"
    domain_name              = aws_s3_bucket.this["site"].bucket_regional_domain_name
    origin_access_control_id = aws_cloudfront_origin_access_control.site[0].id
  }

  origin {
    origin_id   = "api"
    domain_name = aws_api_gateway_domain_name.api[0].domain_name

    custom_origin_config {
      http_port              = 80
      https_port             = 443
      origin_protocol_policy = "https-only"
      origin_ssl_protocols   = ["TLSv1.2"]
    }
  }

  # The web app: cached as its files say (index.html and the service worker no-cache, the hashed assets immutable;
  # the release sets each), with page paths sent to the shell.
  default_cache_behavior {
    target_origin_id           = "site"
    viewer_protocol_policy     = "redirect-to-https"
    allowed_methods            = ["GET", "HEAD"]
    cached_methods             = ["GET", "HEAD"]
    compress                   = true
    cache_policy_id            = data.aws_cloudfront_cache_policy.caching_optimized[0].id
    response_headers_policy_id = aws_cloudfront_response_headers_policy.site[0].id

    function_association {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.site_paths[0].arn
    }
  }

  # The api, never cached: a cached answer carrying a Set-Cookie would sign one member in as another (auth-design §12),
  # and the api marks every /v1 answer no-store as well. Every viewer header, cookie and query string goes on but Host,
  # which CloudFront sets to the api's own domain. HTTPS only, never a redirect: a redirected POST loses its body.
  # CloudFront compresses nothing here: it does so only with a cache policy that has gzip or brotli on, which
  # CachingDisabled has not, and a policy that caches does not belong on the api.
  # The api gzips its larger reads itself (MA-478, api/middleware.py): Accept-Encoding goes on as every viewer header
  # does, and CloudFront passes the answer's Content-Encoding back.
  ordered_cache_behavior {
    path_pattern               = "/v1/*"
    target_origin_id           = "api"
    viewer_protocol_policy     = "https-only"
    allowed_methods            = ["DELETE", "GET", "HEAD", "OPTIONS", "PATCH", "POST", "PUT"]
    cached_methods             = ["GET", "HEAD"]
    compress                   = false
    cache_policy_id            = data.aws_cloudfront_cache_policy.caching_disabled[0].id
    origin_request_policy_id   = data.aws_cloudfront_origin_request_policy.all_viewer_except_host[0].id
    response_headers_policy_id = aws_cloudfront_response_headers_policy.site[0].id
  }

  viewer_certificate {
    acm_certificate_arn      = local.certificate_arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  # The api answers on its domain before CloudFront sends it anything.
  depends_on = [aws_api_gateway_base_path_mapping.api, aws_route53_record.api]
}

# The site bucket's policy once the dashboard serves it (s3.tf): TLS only, as every bucket, and the read of its objects
# by this distribution alone, through the origin access control. Nothing else may read it, CloudFront's other
# distributions included. A missing object answers 403, not 404: no list grant is given.
data "aws_iam_policy_document" "site_bucket" {
  count = var.web_hosting ? 1 : 0

  source_policy_documents = [data.aws_iam_policy_document.tls_only["site"].json]

  statement {
    sid       = "TheDashboardAloneReads"
    effect    = "Allow"
    actions   = ["s3:GetObject"]
    resources = ["${aws_s3_bucket.this["site"].arn}/*"]

    principals {
      type        = "Service"
      identifiers = ["cloudfront.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "AWS:SourceArn"
      values   = [aws_cloudfront_distribution.site[0].arn]
    }
  }
}
