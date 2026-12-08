# History and Status (summary of the work so far)

[日本語](00_経緯と現状.md) | **English**

Last updated: 2026-12-03. What was built in this repository (`w-index-m/kiro-aws`), in what order and why, and where things stand. See `README.en.md` for the list of materials.

## 1. Goal

Collect the materials on AWS Kiro and AWS builds (VPC, Direct Connect, ALB, NLB, WAF, Network Firewall, GuardDuty) in one place and bring them to the point where **Terraform can actually apply the settings to AWS**.

## 2. Timeline

| Date | What happened |
|---|---|
| 2026-11-25 | Imported the Kiro/AWS materials from another repository (nirvana-lab) into the empty repo, then two more bundles ("AWS WAF & Kiro research", "AWS materials"), and **sorted out the duplicate research**. |
| 2026-11-25 | **Unified conflicting values on `02` (Sample A: `10.20.0.0/16`, `shop-prd-*`).** Rebuilt the WAF design, console input sample, Terraform and deck. Added Japanese/English READMEs, fixed dead links, imported referenced files. |
| 2026-11-25 | Verified Terraform with `validate` and an offline `plan`; found and fixed a Network Firewall logging issue (ALERT cannot go to two destinations). |
| 2026-11-28–29 | Added the **GuardDuty materials** (`09`) at the same level as WAF; added the **notification guide** (`10`: EventBridge, SNS, Chatbot, CloudWatch alarms/Logs) and WAF alarms in Terraform. |
| 2026-12-02 | Wrote the **Terraform deployment guide** (`11`: order, prerequisites, commands, CI/CD sample, checks, rollback) as a guide and a deck. |
| 2026-12-03 | Added 12 Terraform slides to the Kiro deck (`01`: where to run → how to use → deploy). **Adapted login steps to IAM user access keys (no MFA), a local Windows PC and `ap-northeast-1`.** Added a **single-file Terraform for a 10.0.0.0/25 VPC** (`12`). |

| 2026-12-08 | Installed **AWS Emulator** (AWS's official local emulator) in the sandbox and ran the `07`, `09`, `12` and `14` Terraform through `apply`, a second `plan` and `destroy` (`15`). It exposed **two bugs that `validate` and the offline `plan` missed** (Japanese in SG rule descriptions; `allowed_prefixes` on a DX VGW association), now fixed. |

## 3. Current layout

| Folder | Contents |
|---|---|
| `01_Kiro資料` | Kiro deck (46 slides) and text version |
| `02_AWSネットワーク設計書サンプル` | Design docs for VPC, DX, ALB, NAT, WAF, NFW (**the baseline Sample A**) |
| `03`–`06` | Firewall migration, ALB design generation, DX BGP, lab ALB mock |
| `07_AWS_WAFとKiro調査` | WAF design, Terraform (`02` layout), deck (43 slides) |
| `08_補助資料` | AI agent sandbox comparison |
| `09_GuardDuty資料` | GuardDuty deck (26 slides), design, Terraform |
| `10_検知の通知(GuardDutyとWAF)` | Notification methods |
| `11_Terraform投入手順` | How to deploy the Terraform (guide + 17 slides) |
| `12_VPC入門` | Beginner Terraform for a 10.0.0.0/25 VPC |
| `13`–`15` | Read-only AWS state check, Palo Alto VM-Series Terraform, verification with AWS Emulator |

## 4. Decisions and assumptions

- **Baseline is `02` (Sample A)**: naming `shop-prd-*`, VPC `10.20.0.0/16`, Network Firewall adopted.
- **Environment**: a Windows PC with VS Code (PowerShell); AWS via an **IAM user access key (MFA not required)**; region **`ap-northeast-1`**. Work **outside OneDrive** (e.g. `C:\work`).
- **Rollout**: first a sandbox account, read the `plan` before `apply`; production via PR → CI → approval → CI/CD.
- Materials are **Japanese and English** (READMEs). Code is pushed straight to `main` (no PRs).
- All values are samples. Secrets (access keys, BGP keys, real account IDs) are never kept in the repository.

## 5. Verified vs. not verified

| Verified | Not verified |
|---|---|
| `validate` and offline `plan` with Terraform 1.9.8 + AWS provider 5.82.2 for `07` (83 resources), `09` (15), `12` and `14`; **`apply`, a second plan and `destroy` against AWS Emulator also succeeded** (`15`) | **`apply` has never been run against real AWS**; company policies, permissions, Marketplace AMIs and real traffic cannot be checked with the emulator |
| AWS CLI 2.43.1 and Terraform 1.17.2 are installed on the user's PC (confirmed by the user) | `init`/`plan` on Terraform 1.17 (verification used 1.9.8) |
| Decks checked visually as PDF | Kiro itself in a real environment; GuardDuty/CloudShell pricing and specs (official pages could not be opened; based on search results) |

## 6. Open items / next steps

1. **On the PC: download the ZIP, extract to `C:\work`, and run `terraform init` → `plan` (creates nothing) for `12_VPC入門`.**
2. Create the IAM user's access key, then `aws configure` → `aws sts get-caller-identity`.
3. Confirm the IAM user's permissions (admin or restricted); if restricted, list the required permissions.
4. To `apply` `09`, first create the S3 bucket and KMS key (procedure not yet written).
5. Insert screen captures into the Kiro deck (slides 34 and 36; mask keys, account IDs, emails).
6. Fix `02`'s "ALERT also to CloudWatch Logs" (Network Firewall allows one destination per log type).
7. Check the company PC's restrictions (software installation, AWS access); use CloudShell if blocked.
8. Design open items: RDS Protection, Runtime Monitoring, notification channel (Slack or Teams), who takes night alerts (see "未決事項" in `09`'s design workbook).

## 7. About this document

This is a summary based on the conversation, not a transcript. The detailed history is also in the Git commit history (`git log`).
