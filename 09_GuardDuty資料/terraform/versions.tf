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

  default_tags {
    tags = {
      System     = var.system
      Env        = var.env
      Owner      = var.owner
      CostCenter = var.cost_center
    }
  }
}
