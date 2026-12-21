# --- S3: documents, exports, imports and the dashboard's site (ARCHITECTURE §17.1) ----------------------------------
#
# Private, owner-enforced, encrypted with S3's own key (free), TLS only; versioned where the data is kept (prod).
# Where web_hosting is on (dev, MA-73), the dashboard's CloudFront distribution reads the site bucket through its
# origin access control, and the site's policy admits that distribution alone (site.tf); elsewhere the bucket only
# exists. There too the documents bucket answers CORS for the web app's own origin, for the file viewer (MA-148,
# below).

locals {
  buckets = toset([
    "documents", # every file a member sends, kept for good (ARCHITECTURE §4.6)
    "exports",   # the nightly Parquet exports of the events and views (§11.1)
    "imports",   # workbooks waiting for their dry run and the owner's confirm (§17.5)
    "site",      # the dashboard's web app and the iOS app's association file (§17.2)
  ])
}

resource "aws_s3_bucket" "this" {
  for_each = local.buckets

  bucket = "${local.prefix}-${each.key}"

  # In both environments, as the table: a bucket is emptied by its own job, never dropped with the stack.
  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_s3_bucket_ownership_controls" "this" {
  for_each = aws_s3_bucket.this

  bucket = each.value.id
  rule {
    object_ownership = "BucketOwnerEnforced"
  }
}

resource "aws_s3_bucket_public_access_block" "this" {
  for_each = aws_s3_bucket.this

  bucket                  = each.value.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "this" {
  for_each = aws_s3_bucket.this

  bucket = each.value.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket_versioning" "this" {
  for_each = aws_s3_bucket.this

  bucket = each.value.id
  versioning_configuration {
    # "Disabled" is valid only on a bucket that never had versioning, which is what dev's are.
    status = local.protected ? "Enabled" : "Disabled"
  }
}

data "aws_iam_policy_document" "tls_only" {
  for_each = aws_s3_bucket.this

  statement {
    sid       = "TlsOnly"
    effect    = "Deny"
    actions   = ["s3:*"]
    resources = [each.value.arn, "${each.value.arn}/*"]
    principals {
      type        = "*"
      identifiers = ["*"]
    }
    condition {
      test     = "Bool"
      variable = "aws:SecureTransport"
      values   = ["false"]
    }
  }
}

resource "aws_s3_bucket_policy" "tls_only" {
  for_each = aws_s3_bucket.this

  bucket = each.value.id
  # The site's own document holds TLS only too, and adds the dashboard's read (site.tf). Chosen per bucket, so the
  # other buckets' policies never wait on the distribution.
  policy = each.key == "site" && var.web_hosting ? one(data.aws_iam_policy_document.site_bucket[*].json) : data.aws_iam_policy_document.tls_only[each.key].json

  depends_on = [aws_s3_bucket_public_access_block.this]
}

# The in-app viewer draws a kept PDF's pages with pdf.js, which fetches the file from its five-minute link in ranges
# (docs/design/reviews/MA-148/decision.md, "The pick"; docs/backend/files-design.md decision 7): a cross-origin fetch
# from the web app's own origin, so the documents bucket answers CORS for that origin alone, GET and HEAD alone, takes
# a Range header and shows the headers a ranged read needs. It grants nothing: the link's signature still decides
# what is read. Where web_hosting is on (dev), the one place the web app's host is set; prod's comes with its hosting
# (MA-418). No other bucket answers CORS. scripts/infra_guard_check.py alarms pins this rule, offline.
resource "aws_s3_bucket_cors_configuration" "documents" {
  count = var.web_hosting ? 1 : 0

  bucket = aws_s3_bucket.this["documents"].id

  cors_rule {
    allowed_methods = ["GET", "HEAD"]
    allowed_origins = ["https://${var.dashboard_host}"]
    allowed_headers = ["Range"]
    expose_headers  = ["Accept-Ranges", "Content-Disposition", "Content-Length", "Content-Range", "Content-Type"]
    max_age_seconds = 300
  }
}
