# Terraform for a 10.0.0.0/25 VPC (Beginner)

[日本語](README.md) | **English**

`main.tf` (a single file) creates **a VPC with CIDR 10.0.0.0/25** in `ap-northeast-1`, plus **two subnets (one /26 in each of two AZs) and a route table**. An internet gateway is created only when a variable is set to `true` (off by default).
`validate` passes with Terraform 1.9.8 + AWS provider 5.82.2 and an offline `plan` with dummy credentials shows "1 to add". **It has not been applied to real AWS.**

## What it creates

| Item | Value |
|---|---|
| Region | `ap-northeast-1` (variable `region`) |
| CIDR | `10.0.0.0/25` (variable `vpc_cidr`) = 128 addresses |
| Name tag | `sample-vpc-25` (variable `vpc_name`) |
| DNS resolution / hostnames | enabled |
| Tenancy | default |

A VPC itself is free (subnets, NAT gateways etc. cost extra).

## The version with subnets

| Created | Details |
|---|---|
| 2 subnets | `sample-vpc-25-a` (`10.0.0.0/26`, `ap-northeast-1a`) and `sample-vpc-25-c` (`10.0.0.64/26`, `ap-northeast-1c`); they split the /25 exactly |
| 1 route table | `sample-vpc-25-rt`, local routes only, associated with both subnets |
| Internet gateway (optional) | Only when `enable_internet_gateway = true`; adds a `0.0.0.0/0` route |

- **The VPC definition is unchanged**, so an already-created VPC is not recreated. If the VPC already exists, `plan` shows "**5 to add, 0 to change, 0 to destroy**" (2 subnets + 1 route table + 2 associations). If the VPC says "will be replaced", **stop**.
- `extra_tags` (e.g. `CreatedBy`) is applied to every resource.
- To reach the internet, add `enable_internet_gateway = true` to `terraform.tfvars` and re-plan (2 more resources).

## Notes

- An AWS VPC CIDR must be between **/16 and /28**; `/25` is in range.
- **/25 has 128 addresses**, and AWS reserves 5 per subnet. Split into /26 (64) or /27 (32) subnets.
- Check that it **does not overlap other VPCs or on-prem ranges** (overlaps break connectivity later). `10.0.0.0/25` is a commonly used range.
- Changing the CIDR later forces replacement.

## How to use (Windows PowerShell / VS Code terminal)

Prerequisites: AWS CLI and Terraform installed, authentication set with `aws configure --profile ...` (check with `aws sts get-caller-identity`). Work in a folder **outside OneDrive** (e.g. `C:\work\vpc25`).

```powershell
cd C:\work\vpc25                            # the folder containing main.tf
$env:AWS_PROFILE = "shop-prd-sandbox"       # your profile name
aws sts get-caller-identity                 # confirm the intended account

terraform init
terraform validate
terraform plan -out=tfplan                  # confirm "Plan: 1 to add" (creates nothing yet)
terraform apply tfplan                      # create it
terraform output                            # vpc_id and vpc_cidr
aws ec2 describe-vpcs --filters Name=cidr,Values=10.0.0.0/25 --query "Vpcs[].[VpcId,CidrBlock,State]" --output table
```

**If a company account returns "UnauthorizedOperation ... explicit deny"**: an administrator may require a specific tag at creation (e.g. policy `DenyCreateVpcWithoutCreatedByTag`). An explicit deny overrides any allow, so create the VPC with the tag the policy requires. Find the tag key/value in the policy JSON (IAM → Policies) or ask the administrator (the key is case-sensitive), then create `terraform.tfvars` next to `main.tf`:
```hcl
extra_tags = {
  CreatedBy = "<the value the policy requires>"
}
```
Re-run `terraform plan -out=tfplan` (an old plan file is stale) and `terraform apply tfplan`. Other resources (subnets, etc.) may need the same tag.

To change values, edit the `default` of the variables in `main.tf`, or pass `-var "vpc_cidr=10.0.0.0/24" -var "vpc_name=my-vpc"`. To clean up in a sandbox account: `terraform destroy`.

Next steps: subnets (2 AZs), an internet gateway, route tables, security groups. A fuller example is in `07_AWS_WAFとKiro調査/terraform`.
