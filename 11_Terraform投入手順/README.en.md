# How to Deploy the Terraform (07 Network & WAF / 09 GuardDuty)

[日本語](README.md) | **English**

Slide version (17 slides, Japanese): `docs/Terraform投入手順.pptx` / `.pdf` (built by `tools/make_deck.js`; needs pptxgenjs and the pptx skill, point `PPTX_SKILL` at it)

Steps to deploy `07_AWS_WAFとKiro調査/terraform` (VPC, Network Firewall, routes, SG, DX, WAF) and `09_GuardDuty資料/terraform` (GuardDuty, notifications) to AWS.

> **What has been verified**: Terraform 1.9.8 + AWS provider 5.82.2, `fmt` / `validate`, and an offline `plan` with dummy credentials (07 = 83 resources, 09 = 15 resources). **It has never been applied to real AWS.** Start in a **sandbox AWS account**, read the `plan`, then `apply`.
> All values in `terraform.tfvars` are samples. Replace those marked `要置換` ("replace") with real values.

## 1. Order of deployment

```
[0] Preparation (human) → [1] 09 GuardDuty & notifications → [2] 07 network & WAF → [3] Create the ALB and associate WAF → [4] Verify
```

| # | What | Why in this order |
|---|---|---|
| 0 | Prerequisites (chapter 2) | Terraform assumes some things already exist (S3, KMS, DX connections) |
| 1 | `09_GuardDuty資料/terraform` | Creates the SNS topic first; its output `alerts_topic_arn` is passed to 07's WAF alarms |
| 2 | `07_AWS_WAFとKiro調査/terraform` | VPC, Firewall, routes, SG, DX, WAF. Set `waf_alert_topic_arn` to step 1's output |
| 3 | ALB (outside Terraform) | After creating it, set `alb_arn` and run `plan` → `apply` on 07 again (associates the Web ACL) |
| 4 | Post-deployment checks (chapter 5) | Verify notifications, storage and routing |

07 and 09 have **separate state (separate directories)**. Pass values by output → variable; they are not linked automatically.

## 2. Prerequisites (done by a human)

| Item | Details | Variable |
|---|---|---|
| AWS account and auth | Start with a **sandbox account**. An **IAM user access key** (least privilege, MFA recommended; the secret is shown only at creation; disable and delete it after testing). SSO (IAM Identity Center) is safer if available | `AWS_PROFILE` |
| Permissions | Minimal IAM permissions for what is created. Strong for the first deployment only; later split a read-only plan role from an apply role | — |
| State location | S3 bucket (versioning, encryption) + DynamoDB lock table (Terraform 1.9.x). From 1.10 an S3 lock file can be used (to be confirmed) | `backend.hcl` |
| S3 for VPC flow logs | Existing bucket, 1-year lifecycle, a bucket policy allowing log delivery | 07: `flow_log_bucket_arn` |
| S3 for Network Firewall logs | Existing bucket (ALERT, FLOW) | 07: `nfw_log_bucket_name` |
| S3 and KMS key for GuardDuty findings | Existing; policies that let GuardDuty write and use the key | 09: `findings_bucket_arn`, `findings_kms_key_arn` |
| Direct Connect dedicated connection | An already-active connection ID (ordering the circuit is outside Terraform). If not ready, proceed with `dx_vifs = {}` | 07: `dx_vifs` |
| BGP auth keys | Never in tfvars; pass by environment variable | `TF_VAR_bgp_auth_keys` |
| Notification email | An address that can confirm the subscription | 09: `alert_emails` |
| Existing GuardDuty | If a detector **already exists** in the region, `apply` fails; use `terraform import` (below) | — |
| Tags | Real `owner` and `cost_center` | both |

## 3. Deploying from your machine (first time, sandbox account)

```bash
# Auth (IAM user access key; first time only)
aws configure --profile shop-prd-sandbox     # access key ID, secret, region (ap-northeast-1), output (json)
export AWS_PROFILE=shop-prd-sandbox
aws sts get-caller-identity     # always confirm it is the intended account and user
# (If MFA is required: aws sts get-session-token --serial-number <MFA ARN> --token-code <6 digits> returns temporary credentials)
# (If SSO is available: aws configure sso → aws sso login --profile ...)
```

### 3-1. 09 GuardDuty & notifications

```bash
cd 09_GuardDuty資料/terraform
# Edit the 要置換 values in terraform.tfvars (findings_bucket_arn, findings_kms_key_arn, owner, alert_emails, ...)

terraform init                       # set up the backend (3-3) first if state goes to S3
terraform fmt -check -recursive
terraform validate
terraform plan -out=tfplan           # read the 15 planned resources
terraform show tfplan | less         # confirm there is no deletion / forced replacement
terraform apply tfplan
terraform output alerts_topic_arn    # ← pass to 07
```

- If you set `alert_emails`, **accept the "Confirm subscription" email** or no notification arrives.
- If a detector already exists: run `terraform import aws_guardduty_detector.this $(aws guardduty list-detectors --query 'DetectorIds[0]' --output text)`, then `plan`.

### 3-2. 07 network & WAF

```bash
cd ../../07_AWS_WAFとKiro調査/terraform
# Edit terraform.tfvars:
#   flow_log_bucket_arn / nfw_log_bucket_name / dx_vifs (connection_id) / owner / cost_center
#   waf_alert_topic_arn = 09's output alerts_topic_arn
export TF_VAR_bgp_auth_keys='{"a":"<key-a>","b":"<key-b>"}'   # DX BGP auth keys (never commit)

terraform init
terraform fmt -check -recursive
terraform validate
terraform plan -out=tfplan           # 83 resources, including Network Firewall, NAT and DX
terraform show tfplan | less
terraform apply tfplan
```

- **Duration**: Network Firewall and NAT gateways take several minutes to create.
- **Cost**: Network Firewall, NAT gateways (per AZ) and GuardDuty are **billed by time**. Stop them when testing ends (chapter 8).
- **After creating the ALB**: put `alb_arn = "arn:aws:elasticloadbalancing:..."` in `terraform.tfvars` and run `plan` → `apply` again (associates the Web ACL).
- DX VIFs work only after the dedicated connection is active and the on-prem BGP is configured. The AWS-side Terraform alone does not pass traffic.

### 3-3. Keeping state in S3

In each directory's `versions.tf`, uncomment `backend "s3"`, leave its body empty and pass settings by file.

```hcl
# versions.tf
terraform {
  backend "s3" {}
}
```

```hcl
# backend.hcl (do not commit; see backend.hcl.sample)
bucket         = "shop-tfstate-bucket"
key            = "07-network/terraform.tfstate"   # 09: "09-guardduty/terraform.tfstate"
region         = "ap-northeast-1"
dynamodb_table = "shop-tfstate-lock"
encrypt        = true
```

```bash
terraform init -backend-config=backend.hcl
```

State **may contain secrets (BGP keys, etc.)**. Restrict bucket access and enable encryption and versioning.

## 4. Production: from CI/CD (recommended)

Use a manual `apply` only for the very first time; afterwards use **PR → CI (plan) → human approval → CI/CD (apply)** (same policy as 02 and 07).

| Stage | What happens |
|---|---|
| Open a PR | CI runs `fmt -check` / `validate` / `plan` and posts a plan summary |
| Review | A human reads the diff, checking for **deletions, replacements and 0.0.0.0/0 allowances** |
| Approve and merge | Approval of a protected Environment |
| Apply | CI/CD applies the saved plan |

A sample workflow is in `ci/terraform.yml.sample` (GitHub Actions, OIDC temporary credentials, separate plan and apply roles). **To use it, place it under `.github/workflows/` and adjust role ARNs, region and directories** (it is not enabled in this repository).

## 5. Post-deployment checks

```bash
# GuardDuty
aws guardduty list-detectors
aws guardduty get-detector --detector-id <ID>              # status=ENABLED, feature states
aws guardduty create-sample-findings --detector-id <ID> \
  --finding-types UnauthorizedAccess:EC2/SSHBruteForce      # to check notification/logs/S3 (distinguishable from real findings)

# Notification
aws sns list-subscriptions-by-topic --topic-arn <alerts_topic_arn>   # is the email subscription Confirmed?
aws events list-rules --name-prefix shop-prd-guardduty

# WAF and alarms
aws wafv2 list-web-acls --scope REGIONAL
aws cloudwatch describe-alarms --alarm-name-prefix shop-prd-waf --query 'MetricAlarms[].[AlarmName,StateValue]'

# Network and Network Firewall
aws network-firewall describe-firewall --firewall-name shop-prd-nfw --query 'FirewallStatus.Status'
aws ec2 describe-route-tables --filters Name=vpc-id,Values=<vpc_id> --query 'RouteTables[].Tags[?Key==`Name`].Value'

# Direct Connect (after activation)
aws directconnect describe-virtual-interfaces
```

What good looks like: the sample finding arrives by email / WAF alarms are `OK` (`INSUFFICIENT_DATA` when there is no data) / Firewall status `READY` / VIF `available` (after BGP is established). Afterwards compare the design docs and parameter sheets with the `describe` results.

## 6. Changes and drift

- Make changes **only through Terraform** (not directly in the console). If you fix something by hand, reflect it in code afterwards.
- Detect drift with `terraform plan -refresh-only` or a scheduled plan.
- **Stop when `plan` shows "forces replacement"** (replacing a VPC, subnet, Firewall or VIF stops traffic).
- Changing the CIDRs in 07's `subnets` later forces recreation, so the initial design matters (see 02).

## 7. Rollback

- Roll back by **reverting to the previous commit, then `plan` → `apply`** (through PR → approval).
- Changes that force recreation may not be reversible; decide beforehand whether you can go back.
- Direct Connect's physical parts, contracts and the on-prem BGP cannot be reverted by Terraform (follow the carrier's and your own procedures).

## 8. Cleanup (sandbox account)

- When testing is done, `terraform destroy` (each directory, **07 first, then 09**) to stop the time-based charges of Network Firewall and NAT gateways.
- **Do not use `destroy` in production.** Consider `prevent_destroy` on Firewall, VPC, DX and GuardDuty, or an apply role without delete permissions.
- S3 and KMS created in the preparation step are outside Terraform; clean them up separately.
- Disabling GuardDuty stops detection; do not do it in production.

## 9. Things likely to happen on the first deployment (unverified)

| Symptom | Cause / action |
|---|---|
| A detector already exists | One exists in the region. `terraform import` (3-1) |
| S3 / KMS permission errors | The destination policies lack permissions. Let GuardDuty, Network Firewall and flow logs write |
| Network Firewall logging | One destination per log type (ALERT, FLOW); the same type cannot go to two places |
| CloudWatch Logs resource policy | There is a per-region quota (to be confirmed); many existing policies can cause failure |
| No subscription email | The confirmation was not accepted; check spam |
| WAF alarms `INSUFFICIENT_DATA` | No traffic to the ALB, or the Web ACL is not associated. Set `alb_arn` |
| DX VIF cannot be created | The dedicated connection is not active, or VLAN / BGP values do not match |

## 10. Working with Kiro

- Ask it to "fix the Terraform, produce a `plan`, and open a PR." **Do not ask it to `apply`** (forbid it in Steering and permissions).
- Give Kiro read-only permissions (the plan role). Only a separate CI/CD role holds `apply`.
- Have Kiro summarize the `plan` diff (deletions, replacements); a human reads and approves.

## References

- [HashiCorp: Terraform CLI basics](https://developer.hashicorp.com/terraform/cli) (init, plan, apply)
- [HashiCorp: S3 backend](https://developer.hashicorp.com/terraform/language/backend/s3)
- [GitHub Docs: Configuring OpenID Connect in AWS](https://docs.github.com/en/actions/security-for-github-actions/security-hardening-your-deployments/configuring-openid-connect-in-amazon-web-services)
- This is a general procedure; the official pages were not re-researched for this guide. Check versions, screens and quotas before adopting.
