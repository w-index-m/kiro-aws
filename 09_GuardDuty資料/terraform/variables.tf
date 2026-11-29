variable "region" {
  description = "デプロイ先リージョン(02 と同じ)"
  type        = string
  default     = "ap-northeast-1"
}

variable "system" {
  description = "システム名(命名規則・Systemタグ)"
  type        = string
}

variable "env" {
  description = "環境名 prd / stg / dev"
  type        = string
}

variable "owner" {
  description = "Ownerタグ"
  type        = string
}

variable "cost_center" {
  description = "CostCenterタグ"
  type        = string
}

variable "finding_publishing_frequency" {
  description = "検出結果の更新を EventBridge / S3 へ出す間隔(FIFTEEN_MINUTES / ONE_HOUR / SIX_HOURS)"
  type        = string
  default     = "FIFTEEN_MINUTES"

  validation {
    condition     = contains(["FIFTEEN_MINUTES", "ONE_HOUR", "SIX_HOURS"], var.finding_publishing_frequency)
    error_message = "finding_publishing_frequency は FIFTEEN_MINUTES / ONE_HOUR / SIX_HOURS のいずれか。"
  }
}

variable "features" {
  description = "保護プラン(機能)ごとの有効/無効。基本の脅威検出(CloudTrail・VPC フローログ・DNS ログ)は常に有効。"
  type        = map(string)
  default = {
    S3_DATA_EVENTS         = "ENABLED"  # S3 Protection
    EBS_MALWARE_PROTECTION = "ENABLED"  # EC2(EBS)のマルウェア検査
    RDS_LOGIN_EVENTS       = "DISABLED" # RDS を使うか未決(02 の DB は要確認)
    EKS_AUDIT_LOGS         = "DISABLED" # EKS を使わない
    LAMBDA_NETWORK_LOGS    = "DISABLED" # Lambda を使わない
    RUNTIME_MONITORING     = "DISABLED" # エージェントが要る。要件次第
  }

  validation {
    condition     = alltrue([for v in values(var.features) : contains(["ENABLED", "DISABLED"], v)])
    error_message = "features の値は ENABLED / DISABLED のいずれか。"
  }
}

variable "findings_bucket_arn" {
  description = "検出結果のエクスポート先 S3 バケットの ARN(既存。GuardDuty が書き込める権限を付けておく)"
  type        = string
}

variable "findings_kms_key_arn" {
  description = "エクスポートの暗号化に使う KMS キーの ARN(既存。GuardDuty が使える権限を付けておく)"
  type        = string
}

variable "alert_min_severity" {
  description = "この重大度以上の検出結果を SNS へ通知する(7 = High 以上)"
  type        = number
  default     = 7
}

variable "alert_emails" {
  description = "SNS の通知先メールアドレス(購読の確認メールが届く)。空なら購読を作らない"
  type        = list(string)
  default     = []
}

variable "findings_log_retention_days" {
  description = "CloudWatch Logs に残す検出結果の保持日数(サンプル値。要決定)"
  type        = number
  default     = 90
}
