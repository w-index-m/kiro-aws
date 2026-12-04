# 10.0.0.0/25 の VPC を 1 つ作るだけの Terraform(入門用・1 ファイル)
# 使い方は README.md を参照。値を変えたいときは、下の variable の default を直す。

terraform {
  required_version = ">= 1.5.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.region
}

# ---------------------------------------------------------------- 値
variable "region" {
  description = "作成するリージョン"
  type        = string
  default     = "ap-northeast-1"
}

variable "vpc_cidr" {
  description = "VPC の IPv4 CIDR(AWS の VPC は /16 〜 /28 の範囲)"
  type        = string
  default     = "10.0.0.0/25"
}

variable "vpc_name" {
  description = "VPC の名前(Name タグ)"
  type        = string
  default     = "sample-vpc-25"
}

variable "extra_tags" {
  description = "追加のタグ。会社のポリシーが、作成時に特定のタグ(例: CreatedBy)を要求する場合に指定する"
  type        = map(string)
  default     = {}
}

# ---------------------------------------------------------------- VPC
resource "aws_vpc" "main" {
  cidr_block           = var.vpc_cidr
  instance_tenancy     = "default"
  enable_dns_support   = true
  enable_dns_hostnames = true

  # Name タグ + 追加タグ(extra_tags)。タグは VPC の作成と同時に付く。
  tags = merge({ Name = var.vpc_name }, var.extra_tags)
}

# ---------------------------------------------------------------- 出力
output "vpc_id" {
  description = "作成した VPC の ID"
  value       = aws_vpc.main.id
}

output "vpc_cidr" {
  description = "作成した VPC の CIDR"
  value       = aws_vpc.main.cidr_block
}
