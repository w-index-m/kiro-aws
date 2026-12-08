# Checking the Current AWS Configuration (Read-Only)

[日本語](README.md) | **English**

How to see what exists in AWS **without changing anything**. Useful before and after creating things with Terraform.

> `check-aws.ps1` is a PowerShell script that uses **only describe / list / get commands** (it never creates, changes or deletes). PowerShell is not available in this environment, so **the script has not been run**. Try it on a small part first, e.g. `-Only who` or `-Only vpc`.

## 1. Check everything (script)

```powershell
cd C:\log\vpc25                          # the folder containing the script
$env:AWS_PROFILE = "shop-prd-sandbox"
.\check-aws.ps1                          # everything in ap-northeast-1
.\check-aws.ps1 -Only vpc,subnet         # only selected items
.\check-aws.ps1 | Tee-Object -FilePath C:\log\aws-check.txt   # also save to a file
```

Items for `-Only`: `who`, `vpc`, `subnet`, `igw`, `nat`, `sg`, `flowlog`, `dx`, `vif`, `nfw`, `waf`, `guardduty`, `alarm`, `sns`, `events`, `s3`, `kms`.

- Items you lack permission for print "could not be retrieved" and the script continues.
- If PowerShell script execution is restricted, use `Set-ExecutionPolicy -Scope Process -ExecutionPolicy RemoteSigned` for that terminal only (to be confirmed; follow company rules).
- **The output contains account IDs and ARNs**; mask them before sharing.

## 1.5 Save the output to a file (`save-output.ps1`)

Runs a command, shows the output on screen **and** saves it to a timestamped text file (`C:\log\<name>-<time>.txt`). The script is ASCII-only and **has not been run**.

```powershell
.\save-output.ps1 -Name plan  -Command "terraform plan -no-color"
.\save-output.ps1 -Name who   -Command "aws sts get-caller-identity"
.\save-output.ps1 -Name check -Command ".\check-aws.ps1"
```
- If you save with `| Out-File ...` instead of `save-output.ps1`, **add `2>&1` so errors are saved too**; without it a failed run leaves only the one line "Planning failed" and the detailed `Error:` text is lost.
```powershell
terraform plan -no-color 2>&1 | Out-File -Encoding utf8 "C:\log\plan.txt"
```
- After reopening the terminal, `$env:AWS_PROFILE = "..."` is gone; set it again before saving (otherwise the run fails with an authentication error).
- If scripts are blocked: `Set-ExecutionPolicy -Scope Process -ExecutionPolicy RemoteSigned` (this terminal only; follow company rules).
- Save outside OneDrive. Output may contain account IDs and ARNs; mask them before sharing and never commit them to GitHub.
- Do not use it for `aws configure` (a typed secret key would be recorded). To record a whole session use `Start-Transcript` … `Stop-Transcript` (again, not during `aws configure`).

## 2. Check one at a time (AWS CLI)

```powershell
aws sts get-caller-identity
aws ec2 describe-vpcs --region ap-northeast-1 --query "Vpcs[].[VpcId,CidrBlock]" --output table
aws guardduty list-detectors --region ap-northeast-1
aws wafv2 list-web-acls --scope REGIONAL --region ap-northeast-1
aws network-firewall list-firewalls --region ap-northeast-1
aws cloudwatch describe-alarms --region ap-northeast-1 --query "MetricAlarms[].[AlarmName,StateValue]" --output table
```

## 3. Check what Terraform created

Terraform only knows what **it created (recorded in state)**. Use the AWS CLI above for the whole account.

```powershell
terraform output                     # IDs of what was created
terraform state list                 # what Terraform manages
terraform show                       # details
terraform plan -refresh-only         # drift between reality and state (changes nothing)
terraform plan                       # "No changes" means code and reality match
```

## 4. Compare with the design

Compare the values in `02`'s design docs and parameter sheets (CIDR, subnets, SGs) with the `describe` output. If they differ, fix the code and run `plan` → `apply` rather than editing in the console.

## 5. Permissions

Only read permissions are needed (e.g. the AWS managed policies `ViewOnlyAccess` or `SecurityAudit`). When letting an AI such as Kiro check, give it only read-only permissions.
