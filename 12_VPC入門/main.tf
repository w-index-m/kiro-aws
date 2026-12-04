# 10.0.0.0/25 の VPC と、サブネット 2 つ・ルートテーブルを作る Terraform(入門用・1 ファイル)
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

variable "subnets" {
  description = "サブネット(名前 => CIDR と AZ)。/25 の VPC を、/26 の 2 つに分ける例"
  type = map(object({
    cidr = string
    az   = string
  }))
  default = {
    "a" = { cidr = "10.0.0.0/26", az = "ap-northeast-1a" }
    "c" = { cidr = "10.0.0.64/26", az = "ap-northeast-1c" }
  }
}

variable "enable_internet_gateway" {
  description = "true にすると、インターネットゲートウェイを作り、ルートテーブルに 0.0.0.0/0 を向ける(サブネットがインターネットに出られるようになる)"
  type        = bool
  default     = false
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

# ---------------------------------------------------------------- サブネット(2 つの AZ に 1 つずつ)
resource "aws_subnet" "main" {
  for_each = var.subnets

  vpc_id                  = aws_vpc.main.id
  cidr_block              = each.value.cidr
  availability_zone       = each.value.az
  map_public_ip_on_launch = false

  tags = merge({ Name = "${var.vpc_name}-${each.key}" }, var.extra_tags)
}

# ---------------------------------------------------------------- ルートテーブル(VPC 内の通信だけ。local ルートは自動で付く)
resource "aws_route_table" "main" {
  vpc_id = aws_vpc.main.id

  tags = merge({ Name = "${var.vpc_name}-rt" }, var.extra_tags)
}

resource "aws_route_table_association" "main" {
  for_each = aws_subnet.main

  subnet_id      = each.value.id
  route_table_id = aws_route_table.main.id
}

# ---------------------------------------------------------------- インターネットゲートウェイ(enable_internet_gateway = true のときだけ)
resource "aws_internet_gateway" "main" {
  count = var.enable_internet_gateway ? 1 : 0

  vpc_id = aws_vpc.main.id

  tags = merge({ Name = "${var.vpc_name}-igw" }, var.extra_tags)
}

resource "aws_route" "internet" {
  count = var.enable_internet_gateway ? 1 : 0

  route_table_id         = aws_route_table.main.id
  destination_cidr_block = "0.0.0.0/0"
  gateway_id             = aws_internet_gateway.main[0].id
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

output "subnet_ids" {
  description = "作成したサブネットの ID"
  value       = { for k, v in aws_subnet.main : k => v.id }
}
