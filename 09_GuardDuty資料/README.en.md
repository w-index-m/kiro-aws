# Amazon GuardDuty Materials (Sample)

[日本語](README.md) | **English**

Materials for adding Amazon GuardDuty to the environment in `02_AWSネットワーク設計書サンプル` (shop-prd-*, VPC `10.20.0.0/16`).
The research is based on search results from 2026-11 (AWS docs, blogs and pricing information); the official pages could not be opened directly. Pricing, protection plans and finding types change, so check the official sources before adopting. All values are samples. The design workbook is in Japanese.

| Path | Contents |
|---|---|
| `docs/AWS_GuardDutyとKiro調査.pptx` / `.pdf` | Research deck (26 slides, v1.0): overview, positioning, setup, findings and response, operations and pricing, working with Kiro |
| `design/AWS_GuardDuty_方式設計書_サンプル.xlsx` / `.md` | Architecture design (20 design items, protection plan decisions, finding examples, security service comparison, exam-viewpoint check, reference repos, parameter sheets, tests, references, open items) |
| `design/AWS_GuardDuty_画面一覧_入力サンプル.xlsx` | Input samples for the GuardDuty console screens (enablement, protection plans, export, notification, suppression rules, IP lists, sample findings) |
| `terraform/` | Terraform for detector, protection plans, S3 export and EventBridge → SNS (`validate` passed; offline `plan` shows 12 resources) |
| `tools/` | Deck generator `make_deck.js`, design workbook generator `build_guardduty_design.py`, console sample generator `build_guardduty_console_sample.py` |

`make_deck.js` needs pptxgenjs and the pptx skill (point `PPTX_SKILL` at it); `DECK_OUT` changes the output path. The deck uses no images.

## Key points

- **What it does**: continuously analyzes CloudTrail, VPC Flow Logs, DNS logs and more, and raises findings for suspicious activity. It **does not block** (blocking is the job of WAF, Network Firewall and security groups).
- **Protection plans**: besides foundational threat detection, S3 Protection, Malware Protection (EC2 EBS / S3 uploads), RDS Protection, EKS Protection, Lambda Protection, and Runtime Monitoring (OS level on EKS, EC2, ECS). On first enablement **everything except Runtime Monitoring is enabled automatically**.
- **Extended Threat Detection**: correlates suspicious activity across data sources into attack-sequence findings rated **Critical**. On for every account at no extra cost; EC2/ECS coverage was added in 2025-12.
- **Pricing**: by analyzed log volume (VPC Flow Logs and DNS logs in tiered per-GB pricing; CloudTrail per event) plus per-plan charges. **Filtering your own logs does not reduce what GuardDuty processes or charges.** New accounts get a 30-day free trial (foundational, S3, EKS; not Malware Protection for S3).
- **Severity**: four levels — Low, Medium, High, Critical. Critical is an attack sequence (Extended Threat Detection).
- **IP lists**: one trusted IP list per region (up to 2,000 entries) and six threat lists (up to 250,000 entries each); neither limit can be raised.
- **Testing detections**: sample findings (to check notification and storage) and detection tests in a dedicated account (the official script or awslabs/amazon-guardduty-tester).
- **Notification**: findings go to EventBridge by default; S3 export is optional (create the destination first). Update frequency: FIFTEEN_MINUTES / ONE_HOUR / SIX_HOURS.
- **Multi-account**: aggregate through an Organizations delegated administrator.

## Relation to `02`

| `02` defense (prevention) | What GuardDuty adds (detection) |
|---|---|
| WAF: L7 in front of the ALB | Trends of suspicious external access, post-compromise behavior |
| Network Firewall: internet/on-prem in and out, egress domain allowlist | Signs such as resolving disallowed domains or C&C traffic; once a malicious IP is confirmed, add a drop rule to the NFW via IaC |
| Security groups, route tables | SSH brute force, port scans — gaps between design and reality |
| DX | Analyzes traffic that appears in VPC Flow Logs |

## Rules when using Kiro

- Give Kiro **read-only** permissions (`guardduty:Get*` / `List*`). Disabling the detector, archiving findings and adding suppression rules go through IaC: PR → CI → human approval.
- Findings contain IPs and instance IDs; check company rules before sending them to an external AI.
- Suppression rules hide findings, so keep conditions minimal and record the reason and a review date.

## References (AWS pages, summits, etc.)

See the "参考資料" sheet of the design workbook.

- Official: [What is Amazon GuardDuty?](https://docs.aws.amazon.com/guardduty/latest/ug/what-is-guardduty.html), [Protection plans](https://docs.aws.amazon.com/guardduty/latest/ug/protection-plans-overview.html), [Extended Threat Detection](https://docs.aws.amazon.com/guardduty/latest/ug/guardduty-extended-threat-detection.html), [Estimating usage cost](https://docs.aws.amazon.com/guardduty/latest/ug/monitoring_costs.html), [Exporting findings to S3](https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_exportfindings.html), [GuardDuty product page](https://aws.amazon.com/guardduty/)
- AWS blogs: [Japanese GuardDuty tag](https://aws.amazon.com/jp/blogs/news/tag/amazon-guardduty), [Protection plans and Extended Threat Detection](https://aws.amazon.com/blogs/security/navigating-amazon-guardduty-protection-plans-and-extended-threat-detection), [Extended Threat Detection for EC2 and ECS (2025-12)](https://aws.amazon.com/blogs/aws/amazon-guardduty-adds-extended-threat-detection-for-amazon-ec2-and-amazon-ecs)
- AWS Summit: [AWS Summit Japan 2024 "Realizing cyber hygiene with GuardDuty" (report)](https://dev.classmethod.jp/articles/saichan-awssummit2024-ap06/); 2019 and 2018 reports exist. **No GuardDuty session materials from AWS Summit Japan 2025 or 2026 turned up in search** (check the Summit site's material pages)
- GitHub: [awslabs/amazon-guardduty-tester](https://github.com/awslabs/amazon-guardduty-tester) (detection testing), [aws-samples/amazon-guardduty-automated-response-sample](https://github.com/aws-samples/amazon-guardduty-automated-response-sample) (automated response sample)
- Black Belt: [2018-05-09 deck](https://pages.awscloud.com/rs/112-TZM-766/images/20180509_AWS-BlackBelt_Amazon-GuardDuty.pdf) (no newer version found; features and pricing are outdated)
