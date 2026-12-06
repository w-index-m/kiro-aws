# Palo Alto VM-Series(AWS Marketplace の AMI)を 1 台立てる Terraform(入門用・1 ファイル)
#
# 作るもの: 専用の VPC、管理用サブネット(インターネットあり)、データ用サブネット、
#           ネットワークインターフェース 2 つ(管理 = eth0、データ = eth1)、管理用 EIP、
#           セキュリティグループ、VM-Series の EC2 インスタンス 1 台
# 先に必要: AWS Marketplace で VM-Series をサブスクライブ済みであること(利用規約への同意)。
#           AMI ID(ami_id)とキーペア(key_name)、管理画面に入ってよい IP(admin_cidr)。
# 使い方と注意は README.md を参照。VM-Series は時間課金 + ライセンス費用がかかる。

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

variable "name" {
  description = "名前の接頭辞(Name タグ)"
  type        = string
  default     = "vmseries-lab"
}

variable "ami_id" {
  description = "VM-Series の AMI ID(Marketplace でサブスクライブしたもの。リージョンごとに違う)"
  type        = string

  validation {
    condition     = can(regex("^ami-", var.ami_id))
    error_message = "ami_id は ami- で始まる ID を指定してください。"
  }
}

variable "instance_type" {
  description = "インスタンスタイプ(VM-Series の要件は公式で確認。例: m5.xlarge)"
  type        = string
  default     = "m5.xlarge"
}

variable "key_name" {
  description = "SSH 用の既存のキーペアの名前(同じリージョンに作成済みのもの)"
  type        = string
}

variable "admin_cidr" {
  description = "管理画面(443)と SSH(22)に入ってよい IP の範囲。自分のグローバル IP の /32 を指定する"
  type        = string

  validation {
    condition     = var.admin_cidr != "0.0.0.0/0"
    error_message = "admin_cidr に 0.0.0.0/0 は指定できません。自分の IP(/32)にしてください。"
  }
}

variable "vpc_cidr" {
  description = "専用 VPC の CIDR(既存の VPC やオンプレと重ならない範囲)"
  type        = string
  default     = "10.100.0.0/24"
}

variable "mgmt_subnet_cidr" {
  description = "管理用サブネット(インターネットあり)"
  type        = string
  default     = "10.100.0.0/26"
}

variable "data_subnet_cidr" {
  description = "データ用サブネット(通信を検査する側)"
  type        = string
  default     = "10.100.0.64/26"
}

variable "availability_zone" {
  description = "サブネットを置く AZ"
  type        = string
  default     = "ap-northeast-1a"
}

variable "extra_tags" {
  description = "追加のタグ。会社のポリシーが作成時に特定のタグ(例: CreatedBy)を要求する場合に指定する"
  type        = map(string)
  default     = {}
}

# ---------------------------------------------------------------- ネットワーク
resource "aws_vpc" "this" {
  cidr_block           = var.vpc_cidr
  enable_dns_support   = true
  enable_dns_hostnames = true

  tags = merge({ Name = "${var.name}-vpc" }, var.extra_tags)
}

resource "aws_internet_gateway" "this" {
  vpc_id = aws_vpc.this.id

  tags = merge({ Name = "${var.name}-igw" }, var.extra_tags)
}

resource "aws_subnet" "mgmt" {
  vpc_id            = aws_vpc.this.id
  cidr_block        = var.mgmt_subnet_cidr
  availability_zone = var.availability_zone

  tags = merge({ Name = "${var.name}-mgmt" }, var.extra_tags)
}

resource "aws_subnet" "data" {
  vpc_id            = aws_vpc.this.id
  cidr_block        = var.data_subnet_cidr
  availability_zone = var.availability_zone

  tags = merge({ Name = "${var.name}-data" }, var.extra_tags)
}

# 管理用サブネットだけインターネットに出る(管理画面・ライセンス・更新のため)
resource "aws_route_table" "mgmt" {
  vpc_id = aws_vpc.this.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.this.id
  }

  tags = merge({ Name = "${var.name}-mgmt-rt" }, var.extra_tags)
}

resource "aws_route_table_association" "mgmt" {
  subnet_id      = aws_subnet.mgmt.id
  route_table_id = aws_route_table.mgmt.id
}

resource "aws_route_table" "data" {
  vpc_id = aws_vpc.this.id

  tags = merge({ Name = "${var.name}-data-rt" }, var.extra_tags)
}

resource "aws_route_table_association" "data" {
  subnet_id      = aws_subnet.data.id
  route_table_id = aws_route_table.data.id
}

# ---------------------------------------------------------------- セキュリティグループ
resource "aws_security_group" "mgmt" {
  name        = "${var.name}-mgmt-sg"
  description = "VM-Series management (HTTPS and SSH from the admin IP only)"
  vpc_id      = aws_vpc.this.id

  ingress {
    description = "Management GUI (HTTPS)"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = [var.admin_cidr]
  }

  ingress {
    description = "SSH"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = [var.admin_cidr]
  }

  egress {
    description = "To the internet (licensing, updates)"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = merge({ Name = "${var.name}-mgmt-sg" }, var.extra_tags)
}

# データ用: 検査はファイアウォールが行うので、VPC 内からの通信を受ける(広げすぎない)
resource "aws_security_group" "data" {
  name        = "${var.name}-data-sg"
  description = "VM-Series data interface (traffic from inside the VPC only)"
  vpc_id      = aws_vpc.this.id

  ingress {
    description = "From inside the VPC"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = [var.vpc_cidr]
  }

  egress {
    description = "All outbound"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = merge({ Name = "${var.name}-data-sg" }, var.extra_tags)
}

# ---------------------------------------------------------------- ネットワークインターフェース
resource "aws_network_interface" "mgmt" {
  subnet_id       = aws_subnet.mgmt.id
  security_groups = [aws_security_group.mgmt.id]
  description     = "VM-Series management (eth0)"

  tags = merge({ Name = "${var.name}-mgmt-eni" }, var.extra_tags)
}

resource "aws_network_interface" "data" {
  subnet_id         = aws_subnet.data.id
  security_groups   = [aws_security_group.data.id]
  source_dest_check = false # ファイアウォールとして通信を中継するため、送信元・宛先のチェックを無効にする
  description       = "VM-Series data (eth1)"

  tags = merge({ Name = "${var.name}-data-eni" }, var.extra_tags)
}

resource "aws_eip" "mgmt" {
  domain            = "vpc"
  network_interface = aws_network_interface.mgmt.id

  tags = merge({ Name = "${var.name}-mgmt-eip" }, var.extra_tags)

  depends_on = [aws_internet_gateway.this]
}

# ---------------------------------------------------------------- VM-Series
resource "aws_instance" "vmseries" {
  ami           = var.ami_id
  instance_type = var.instance_type
  key_name      = var.key_name

  network_interface {
    network_interface_id = aws_network_interface.mgmt.id
    device_index         = 0
  }

  network_interface {
    network_interface_id = aws_network_interface.data.id
    device_index         = 1
  }

  # 通信の検査は、起動後に PAN-OS の画面・CLI で設定する(このコードでは行わない)。
  # 初期設定を自動化するなら、user_data にブートストラップ(S3 など)の指定を入れる(README を参照)。

  tags = merge({ Name = "${var.name}" }, var.extra_tags)
}

# ---------------------------------------------------------------- 出力
output "management_ip" {
  description = "管理画面・SSH に入る IP(管理用の EIP)"
  value       = aws_eip.mgmt.public_ip
}

output "management_url" {
  description = "管理画面の URL(起動後しばらくしてから開ける)"
  value       = "https://${aws_eip.mgmt.public_ip}"
}

output "instance_id" {
  value = aws_instance.vmseries.id
}

output "vpc_id" {
  value = aws_vpc.this.id
}
