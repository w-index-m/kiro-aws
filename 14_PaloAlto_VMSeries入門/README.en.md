# Terraform for Palo Alto VM-Series on AWS (Beginner)

[日本語](README.md) | **English**

A single-file (`main.tf`) Terraform that launches one **Palo Alto VM-Series** (a virtual firewall running on EC2) from AWS Marketplace.
`validate` passes with Terraform 1.9.8 + AWS provider 5.82.2 and an offline `plan` with dummy credentials shows "**14 to add**" (with a dummy AMI ID and key pair name). **It has not been applied to real AWS; the Marketplace AMI and PAN-OS behaviour are unverified.**

> **Read first**
> - VM-Series costs **EC2 hourly charges plus license fees**. Do not create it in a shared account without permission.
> - **Subscribe in AWS Marketplace first** (accepting the terms cannot be done with Terraform); permissions or approval may be needed.
> - Stop at **`plan`** first, read it, then `apply`. Remove it with `terraform destroy` when done.

## What it creates

| Resource | Details |
|---|---|
| VPC | Dedicated (default `10.100.0.0/24`); must not overlap existing VPCs or on-prem |
| 2 subnets | Management (`10.100.0.0/26`, internet-facing) and data (`10.100.0.64/26`) |
| Internet gateway and route | Only the management subnet reaches the internet |
| 2 security groups | Management: **443 and 22 only from your IP**; data: traffic from inside the VPC |
| 2 network interfaces | eth0 = management, eth1 = data (source/dest check disabled) |
| EIP | One, for the management GUI/SSH |
| EC2 instance | One VM-Series (default `m5.xlarge`; check the official requirements) |

Inspection rules (zones, NAT, policies) are configured after boot in **PAN-OS (GUI/CLI)**; this code does not create them.

## Prerequisites

| Item | Details |
|---|---|
| **Marketplace subscription** | AWS Marketplace → "Palo Alto Networks VM-Series" (BYOL or pay-as-you-go) → subscribe; company approval may be required |
| **AMI ID** (`ami_id`) | The Tokyo-region AMI ID. Find it under EC2 → AMI Catalog → AWS Marketplace AMIs, or on the launch screen after subscribing (differs by version) |
| **Key pair** (`key_name`) | An **existing** key pair in the Tokyo region |
| **Your public IP** (`admin_cidr`) | As a `/32`. **`0.0.0.0/0` is rejected** |
| **License** | BYOL needs a Palo Alto auth code; pay-as-you-go is billed through AWS |
| **Permissions** | Rights to create EC2/VPC/EIP; pass `extra_tags` if the account requires tags such as `CreatedBy` |

## How to use (Windows PowerShell)

```powershell
mkdir C:\log\vmseries
cd C:\log\vmseries
# put main.tf and terraform.tfvars.example here (from the repository)
Copy-Item terraform.tfvars.example terraform.tfvars
notepad terraform.tfvars                      # edit the 要置換 ("replace") values and save

$env:AWS_PROFILE = "shop-prd-sandbox"
terraform init
terraform validate
terraform plan -out=tfplan                    # confirm "Plan: 14 to add"; stop here
terraform apply tfplan                        # only after reading it (billing starts)
terraform output                              # management_ip, management_url
```

## After boot (PAN-OS side; a general, unverified flow)

1. Wait a few minutes (the first boot can take 5–10 minutes).
2. `ssh -i <key .pem> admin@<management_ip>`.
3. `configure` → `set mgt-config users admin password` → `commit`.
4. Open `https://<management_ip>` and log in as admin.
5. Activate the license (BYOL: auth code; pay-as-you-go: automatic), configure interfaces, zones, rules and NAT, then `commit`.

## "Can't it be changed?"

| What | Can it be changed? |
|---|---|
| The AMI (image) contents | No. Upgrade by launching a new AMI |
| Firewall configuration (rules, NAT, zones) | **Yes** — PAN-OS GUI/CLI/API, Panorama, or the Terraform `panos` provider |
| The EC2 part (instance type, networking, security groups) | Yes via Terraform; some changes force replacement |

## Next steps

Bootstrap (S3/user data initial config; modules on pan.dev), more interfaces, multiple AZs, Gateway Load Balancer integration, rules as code with the `panos` provider, or the managed **Cloud NGFW for AWS** (no instance; the `cloudngfwaws` provider).

## Cleanup

`terraform destroy` removes only what this code created. **VM-Series is billed by the hour; always remove it when not in use.** Do not delete `terraform.tfstate`.
