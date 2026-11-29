locals {
  prefix = "${var.system}-${var.env}"
}

# ---------------------------------------------------------------- Detector
# 基本の脅威検出(CloudTrail 管理イベント・VPC フローログ・DNS ログ)は detector を作れば有効になる。
resource "aws_guardduty_detector" "this" {
  enable                       = true
  finding_publishing_frequency = var.finding_publishing_frequency

  tags = { Name = "${local.prefix}-guardduty" }
}

# ---------------------------------------------------------------- 保護プラン
resource "aws_guardduty_detector_feature" "this" {
  for_each = var.features

  detector_id = aws_guardduty_detector.this.id
  name        = each.key
  status      = each.value
}

# ---------------------------------------------------------------- 検出結果の S3 エクスポート(KMS で暗号化)
resource "aws_guardduty_publishing_destination" "s3" {
  detector_id      = aws_guardduty_detector.this.id
  destination_arn  = var.findings_bucket_arn
  kms_key_arn      = var.findings_kms_key_arn
  destination_type = "S3"
}

# ---------------------------------------------------------------- 通知: 重大度が高い検出結果 -> EventBridge -> SNS
resource "aws_sns_topic" "alerts" {
  name = "${local.prefix}-guardduty-alerts"

  tags = { Name = "${local.prefix}-guardduty-alerts" }
}

data "aws_iam_policy_document" "alerts" {
  statement {
    sid       = "AllowEventBridgePublish"
    actions   = ["sns:Publish"]
    resources = [aws_sns_topic.alerts.arn]

    principals {
      type        = "Service"
      identifiers = ["events.amazonaws.com"]
    }
  }
}

resource "aws_sns_topic_policy" "alerts" {
  arn    = aws_sns_topic.alerts.arn
  policy = data.aws_iam_policy_document.alerts.json
}

resource "aws_sns_topic_subscription" "email" {
  for_each = toset(var.alert_emails)

  topic_arn = aws_sns_topic.alerts.arn
  protocol  = "email"
  endpoint  = each.value
}

resource "aws_cloudwatch_event_rule" "findings" {
  name        = "${local.prefix}-guardduty-findings"
  description = "GuardDuty の重大度 ${var.alert_min_severity} 以上の検出結果を SNS へ通知する"

  event_pattern = jsonencode({
    source        = ["aws.guardduty"]
    "detail-type" = ["GuardDuty Finding"]
    detail = {
      severity = [{ numeric = [">=", var.alert_min_severity] }]
    }
  })
}

# 通知文を読みやすく整える(JSON をそのまま送らない)。Chatbot(Slack・Teams)にもメールにも同じ文面で届く。
resource "aws_cloudwatch_event_target" "sns" {
  rule      = aws_cloudwatch_event_rule.findings.name
  target_id = "sns"
  arn       = aws_sns_topic.alerts.arn

  input_transformer {
    input_paths = {
      severity = "$.detail.severity"
      type     = "$.detail.type"
      title    = "$.detail.title"
      account  = "$.detail.accountId"
      region   = "$.region"
      time     = "$.time"
      id       = "$.detail.id"
    }
    input_template = "\"[GuardDuty] 重大度 <severity> / <title> / 種類 <type> / アカウント <account> / リージョン <region> / 時刻 <time> / ID <id>\""
  }
}

# ---------------------------------------------------------------- CloudWatch Logs にも残す(検索・メトリクスフィルター・Logs Insights 用)
# EventBridge から CloudWatch Logs のロググループへ、検出結果をそのまま書き込む。
resource "aws_cloudwatch_log_group" "findings" {
  name              = "/aws/events/${local.prefix}-guardduty-findings"
  retention_in_days = var.findings_log_retention_days

  tags = { Name = "${local.prefix}-guardduty-findings-log" }
}

data "aws_iam_policy_document" "findings_log" {
  statement {
    sid       = "AllowEventBridgeToWriteLogs"
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.findings.arn}:*"]

    principals {
      type        = "Service"
      identifiers = ["events.amazonaws.com", "delivery.logs.amazonaws.com"]
    }
  }
}

resource "aws_cloudwatch_log_resource_policy" "findings" {
  policy_name     = "${local.prefix}-guardduty-findings-events"
  policy_document = data.aws_iam_policy_document.findings_log.json
}

resource "aws_cloudwatch_event_target" "logs" {
  rule      = aws_cloudwatch_event_rule.findings.name
  target_id = "cwlogs"
  arn       = aws_cloudwatch_log_group.findings.arn
}
