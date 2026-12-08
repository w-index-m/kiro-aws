# Trying the Terraform with AWS Emulator (no real AWS)

[日本語](README.md) | **English**

Notes and steps from applying this repository's Terraform to **AWS Emulator** (a local mock of the AWS APIs, released by AWS on 2026-11-11). No AWS account and no cost.
Based on the official [announcement](https://aws.amazon.com/jp/about-aws/whats-new/2026/11/aws-emulator-now-available/), the user guide (`docs.aws.amazon.com/emulator`) and GitHub (`aws/aws-emulator`), and on a real run in the sandbox (Ubuntu 24.04). **Nothing has been applied to real AWS.**

## 1. What it is (from the official description)

- Point your existing AWS SDK / CLI / **Terraform** at the local emulator; no account or deployment, millisecond responses.
- Generated from AWS API models; supported operations return the same results/errors as AWS; **unsupported operations return `501 Not Implemented`**.
- State is **in memory only** (gone when stopped); not tied to a Region; **no extra charge**; source is CC0.
- Official caveat: for local development and testing, **not for production, and not for IAM or security testing**.

## 2. Installation

### Ubuntu / Debian (also Ubuntu on WSL)
```bash
P=https://downloads.aws.com/aws-emulator/packages/aws-emulator/LTS/latest
curl -fsSLo aws-emulator.deb $P/aws-emulator_amd64.deb
curl -fsSLo aws-emulator.deb.sig $P/aws-emulator_amd64.deb.sig        # optional signature check
curl -fsSLo aws-publishing.asc https://downloads.aws.com/keys/gpg/current.asc
gpg --import aws-publishing.asc
gpg --fingerprint ssm-publishing@amazon.com     # must be 98BC F336 A3BE 53B7 34E9 67C5 2E5B F49B D940 F624
gpg --verify aws-emulator.deb.sig aws-emulator.deb    # expect "Good signature"
sudo apt-get install -y ./aws-emulator.deb
aws-emulator -v
```
About 290 MB; on arm64 replace `amd64` with `arm64`. Start it (**telemetry is on by default**, so turn it off):
```bash
EMULATOR_TELEMETRY=off aws-emulator -p 9297
```
It listens on `https://127.0.0.1:9297`; Ctrl+C stops it (and discards the state).

### Windows (Docker Desktop)
No prebuilt image is published; build one from the official Dockerfile (an Amazon Linux 2023 image that installs the RPM) — see [Getting started with Docker](https://docs.aws.amazon.com/emulator/latest/userguide/getting-started-docker.html). **This was not tested here (Docker was not run in the sandbox).** On a company PC, also check Docker Desktop licensing and access to `downloads.aws.com`. If WSL (Ubuntu) is available, the Ubuntu steps above are simpler.

## 3. Using it from Terraform

```bash
E=~/.aws/emulator/9297
export AWS_ENDPOINT_URL=https://127.0.0.1:9297
export AWS_CA_BUNDLE=$E/ca.pem
export AWS_SHARED_CREDENTIALS_FILE=$E/emulator_credentials
export AWS_DEFAULT_REGION=ap-northeast-1
unset AWS_PROFILE AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY
terraform init && terraform apply
```
- The credentials are the emulator's own (not real AWS keys); the account ID is fixed at `000000000000`.
- To go back to real AWS, `unset` these variables. **If you forget, you will create things in the emulator instead of AWS**, so use a separate terminal.
- In PowerShell use `$env:AWS_ENDPOINT_URL = "..."` etc.

## 4. Results with this repository's Terraform (2026-12-08, AWS Emulator 1.0.1111)

`test-terraform.sh` ran four stacks through **apply → second plan (No changes) → destroy**.

| Stack | Created | Second plan | Destroy | Notes |
|---|---|---|---|---|
| `12_VPC入門` (with internet gateway) | 8 | No changes | OK | VPC, subnets, route table, etc. |
| `09_GuardDuty資料` | 15 | No changes | OK | detector, protection plans, EventBridge, SNS, S3 export, etc. |
| `14_PaloAlto_VMSeries入門` | 14 | No changes | OK | includes EC2 instance, ENIs, EIP (dummy AMI ID) |
| `07_AWS_WAFとKiro調査` | **83** | No changes | OK | Network Firewall, WAF, NAT, VGW, DX gateway and VIFs, alarms |

Like real AWS, the emulator **rejected missing prerequisites** (e.g. GuardDuty publishing failed without the S3 bucket; EC2 failed without the key pair). These are already listed as prerequisites in the guides.

### Bugs found by this run (fixed)

Neither `validate` nor an offline `plan` caught these; **only applying to the emulator revealed them**.

| Bug | Details | Fix |
|---|---|---|
| Japanese in security group rule descriptions | AWS restricts that field to a limited ASCII set; it would fail on real AWS too | English descriptions in `07`'s `security.tf` |
| `allowed_prefixes` on a DX gateway association | Not allowed for a VGW association (the advertised prefixes are the VPC CIDRs); only for TGW | Removed from `07`'s `directconnect.tf` (and the variable) |

## 5. Limits (what the emulator cannot tell you)

- **Company policies** (e.g. "no VPC without a `CreatedBy` tag") are not reproduced; some errors appear only on real AWS.
- **IAM, permissions and security** cannot be validated (official caveat).
- **Marketplace AMIs, PAN-OS, real GuardDuty findings, WAF blocking, actual traffic** are not testable. Created ≠ working.
- Response details may differ from AWS (AWS says fidelity is being improved continuously).
- Unsupported operations return `501`; none appeared in these four stacks.
- State is memory-only; after stopping the emulator, discard the Terraform `tfstate` too.

## 6. Where it helps

1. Practising `apply` before touching real AWS (no stray resources in a shared account).
2. Fast checks after editing Terraform (tens of seconds).
3. Practising the commands in `11_Terraform投入手順`.

On real AWS the flow is unchanged: read the `plan`, get approval, then `apply`.

## 7. Automated check script

`test-terraform.sh` (bash for Ubuntu/WSL). Start the emulator first; needs `pip install boto3` and `terraform`.

```bash
EMULATOR_TELEMETRY=off aws-emulator -p 9297 &
./test-terraform.sh          # all four
./test-terraform.sh 12 09    # some
```
It creates the prerequisites (S3 buckets, KMS key, key pair, Direct Connect connections) in the emulator and reports `OK` (apply, second plan "No changes" and destroy all succeeded) or `CHECK`.

## References

- Announcement (Japanese): [AWS Emulator now available](https://aws.amazon.com/jp/about-aws/whats-new/2026/11/aws-emulator-now-available/)
- User guide: [Getting started on Linux](https://docs.aws.amazon.com/emulator/latest/userguide/getting-started-linux.html), [Getting started with Docker](https://docs.aws.amazon.com/emulator/latest/userguide/getting-started-docker.html), [Fidelity](https://docs.aws.amazon.com/emulator/latest/userguide/fidelity.html)
- Source: [aws/aws-emulator](https://github.com/aws/aws-emulator)
- Hands-on article: [The AWS Emulator Has Been Released, So I Tried It Out (Classmethod)](https://dev.classmethod.jp/en/articles/aws-emulator-local-try/)
