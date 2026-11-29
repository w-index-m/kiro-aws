# Notifying on GuardDuty and WAF Detections

[日本語](README.md) | **English**

A summary of how to send detections from GuardDuty (threat detection) and AWS WAF (L7 blocking) to email, chat and other channels. It is a sample aligned with the `02_AWSネットワーク設計書サンプル` layout (shop-prd-*). The Terraform lives in `09_GuardDuty資料/terraform` (GuardDuty) and `07_AWS_WAFとKiro調査/terraform` (WAF); both pass `validate` and an offline `plan` but are not applied to real AWS.
The research is based on search results from 2026-11; the official pages could not be opened directly. Check screens, names and pricing before adopting.

## 1. Overview: the two services notify differently

| | GuardDuty | AWS WAF |
|---|---|---|
| Source of notification | **Findings** are sent to EventBridge automatically | **CloudWatch metrics** (BlockedRequests etc.) and **logs**. Per-block events are not sent to EventBridge |
| Routing | EventBridge rules (filter by severity, etc.) | CloudWatch alarms (thresholds, state changes) |
| Destinations | SNS (email, SMS, HTTPS), chat (Chatbot), Lambda, API destinations | Alarm action = SNS |
| Filtering | Severity / finding type / resource in the EventBridge pattern | Separate alarms per rule metric or for the whole Web ACL |

```
GuardDuty --(Finding)--> EventBridge rule --+
                                             +--> SNS topic --> email / chat (Chatbot) / Lambda → webhook
WAF --(metrics)--> CloudWatch alarm --------+
WAF --(logs)--> CloudWatch Logs (metric filters) / S3 → investigation (Athena etc.)
```

**Recommended: use one SNS topic as the hub.** Send both GuardDuty and WAF to the same topic so email/chat destinations are configured once (set `07`'s `waf_alert_topic_arn` to `09`'s output `alerts_topic_arn`).

## 2. Notifying on GuardDuty findings

| Method | Details | Fits |
|---|---|---|
| EventBridge → SNS → email | Findings go to EventBridge by default. A rule picks severity ≥ 7 (High/Critical) and targets an SNS topic; subscribe email (confirm the subscription) | The baseline; included in `09`'s Terraform |
| SNS → chat (Chatbot) | Link the SNS topic to an AWS Chatbot (now Amazon Q Developer in chat applications) channel configuration for Slack, Microsoft Teams or Chime | Teams that watch chat; Slack-side authorization needed in the console |
| EventBridge → Lambda → webhook | Lambda formats/enriches, then calls ticketing (Jira etc.), PagerDuty or a custom webhook | Paging at night, ticket creation, de-duplication |
| EventBridge → API destination | EventBridge calls an HTTPS endpoint directly (no Lambda) | When the receiver accepts HTTP |
| Aggregate in Security Hub | Collect findings in Security Hub and notify via EventBridge from there; easier across regions and accounts | All regions / accounts in one place |
| S3 export | Long-term storage, audit, analysis (not a notification) | Records; included in `09`'s Terraform |

**Make the message readable**: attach an input transformer to the EventBridge target so a one-line message arrives instead of JSON. Example from `09`'s Terraform:

```
[GuardDuty] severity 8 / <title> / type UnauthorizedAccess:EC2/SSHBruteForce / account 111122223333 / region ap-northeast-1 / time ... / id ...
```
(The actual template text is in Japanese.)

**Route by severity (recommended)**

| Severity | Where | Who |
|---|---|---|
| Critical (attack sequence) | email + chat + paging (also at night) | On-call; top priority |
| High (7.0–8.9) | email + chat | On-call; review the same day |
| Medium (4.0–6.9) | chat (or a daily digest) | Team; review daily |
| Low (1.0–3.9) | no notification (accumulate in S3 / Security Hub) | Review weekly |

Split the EventBridge rules by severity and vary the targets. Changing `09`'s `alert_min_severity` (default 7) adjusts the range.

**Cautions**
- **Updates to the same finding also produce EventBridge events** (update frequency: 15 min / 1 h / 6 h). If notifications pile up, de-duplicate by ID in Lambda or lengthen the interval.
- New findings can take a few minutes to reach EventBridge.
- With multiple regions enabled, each region needs its own notification setup (or aggregate via Security Hub or a custom event bus).

## 3. Notifying on what WAF detects (Block / Count)

Unlike GuardDuty, WAF **does not send per-block events to EventBridge**. Use these three:

| Method | Details | Fits |
|---|---|---|
| **CloudWatch metric alarms** (baseline) | Namespace `AWS/WAFV2`; metrics `BlockedRequests` / `CountedRequests` / `AllowedRequests`; dimensions `WebACL`, `Region`, `Rule` (`Rule=ALL` is the whole Web ACL). Alarm over a threshold → SNS. Reported once a minute | Spike detection and detection of a specific rule; included in `07`'s Terraform |
| Logs → metric filters | Send WAF logs to CloudWatch Logs (`aws-waf-logs-shop-prd`) and count conditions (e.g. `action = "BLOCK"` for a specific rule) with metric filters, then alarm | Finer conditions metrics can't express (a URI, a country) |
| Log analysis | Aggregate S3 / CloudWatch Logs with Athena or Logs Insights: top IPs, URIs, rules | Investigation after a notification |

Alarms created by `07`'s Terraform (shop-prd-*):

| Alarm | Condition | Meaning |
|---|---|---|
| `shop-prd-waf-blocked-spike` | `Rule=ALL` BlockedRequests ≥ 100 in 5 min | Block spike (sample value; tune on real traffic) |
| `shop-prd-waf-rate-limit-hit` | Rate-limit rule BlockedRequests ≥ 1 | Excessive access from one IP |
| `shop-prd-waf-sqli-match` | SQL database rule match ≥ 1 (CountedRequests while in Count, BlockedRequests after switching to Block) | SQL injection attempt |

**Cautions**
- Alarms notify on **state changes** (OK → ALARM); while it stays in ALARM you are not notified each period. Add OK notifications too.
- The `Rule` dimension value equals the metric name set on the rule. If you add or rename a rule, fix the alarm's `Rule`.
- A Web ACL on an ALB with no rules or active configuration publishes no metrics.
- Per-request detail (IP, URI) is for logs, not notifications. Add the count and a pointer to the log query (e.g. a Logs Insights link) in the message.
- With Shield Advanced, DDoS detection events can be notified separately (not contracted in this layout).

## 3.5 Using email and CloudWatch Logs

| Destination | GuardDuty | WAF |
|---|---|---|
| **Email** | EventBridge → SNS topic → email subscription (in `09`'s Terraform). An input transformer makes it a one-line message. The subscription confirmation must be accepted. SMS is also possible from SNS | CloudWatch alarm → SNS topic → email (in `07`'s Terraform). Add OK (recovery) notifications too |
| **Nicer email** | Build the body in Lambda and send via SES or SNS (HTML, several recipients, a better subject) | Same |
| **CloudWatch Logs** | Point an EventBridge target at a CloudWatch Logs log group to keep the finding JSON as-is (in `09`'s Terraform; the log group needs a resource policy that lets EventBridge write) | Choose CloudWatch Logs as the **WAF log destination** (the name must start with `aws-waf-logs-`; in `07`'s Terraform) |
| **After it is in Logs** | Search and aggregate with Logs Insights; count with metric filters and alarm on them | Same (count by URI, country, rule) |
| **Keep in S3** | Findings export (long-term storage, audit) | Choose S3 (or Firehose) as the WAF log destination; analyze with Athena |

- **Email and logs serve different purposes**: email is to *notice*, CloudWatch Logs is to *investigate*. Sending to both is the baseline.
- Decide the CloudWatch Logs retention (`retention_in_days`; the sample uses 90 days, to be decided).
- A WAF logging configuration has one destination (CloudWatch Logs, S3 or Firehose).
- Network Firewall logs likewise have one destination per log type (ALERT, FLOW); see `07`'s README.

Logs Insights query example (WAF logs, `aws-waf-logs-shop-prd`):

```
fields @timestamp, action, terminatingRuleId, httpRequest.clientIp, httpRequest.uri
| filter action = "BLOCK"
| stats count() as blocks by terminatingRuleId, httpRequest.clientIp
| sort blocks desc
| limit 20
```

## 4. Recommended layout for `02`

1. Make SNS topic `shop-prd-guardduty-alerts` the **shared hub** (created in `09`).
2. GuardDuty: severity ≥ 7 via EventBridge → this topic (`09`); Medium and below accumulate in S3.
3. WAF: point the three alarms' actions at the same topic (`07`'s `waf_alert_topic_arn`).
4. Subscribe email (required) and chat (Chatbot). Decide the night/holiday receiver and whether paging is needed.
5. After a notification: GuardDuty follows `09`'s response flow; for WAF check sampled requests and logs (Count false positive vs. a real attack). Once a malicious IP is confirmed, add an NFW drop rule or a WAF IP rule via IaC.
6. Test: GuardDuty with sample findings; WAF by sending an SQLi-like string from a test environment (with prior approval).

## 5. Kiro and permissions

- Manage notification settings (EventBridge rules, alarms, SNS) as IaC; changes go through PR → CI → human approval.
- Give Kiro read-only permissions (`guardduty:Get*` / `List*`, `cloudwatch:Describe*` / `Get*`, `sns:List*` / `Get*`). Adding/removing SNS subscriptions and disabling alarms need human approval.
- Notifications contain IPs and account IDs; check company rules before sending them to chat (an external service).

## References

- GuardDuty: [Processing GuardDuty findings with Amazon EventBridge](https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_findings_eventbridge.html), [re:Post: send GuardDuty findings to SNS via EventBridge](https://www.repost.aws/knowledge-center/guardduty-eventbridge-sns-rule)
- Chatbot / Slack: [Customizing GuardDuty notifications for Slack (Classmethod)](https://dev.classmethod.jp/articles/customizing-amazon-guardduty-notifications-for-slack), [All regions: EventBridge + SNS + Chatbot (Classmethod)](https://dev.classmethod.jp/articles/guardduty-finding-chatbot-all-region/), [AWS Security Blog: Security Hub integration with AWS Chatbot](https://aws.amazon.com/blogs/security/enabling-aws-security-hub-integration-with-aws-chatbot)
- WAF: [AWS WAF metrics and dimensions](https://docs.aws.amazon.com/waf/latest/developerguide/waf-metrics.html)
- Not confirmed: full text of the official pages (summaries from search), Chatbot's latest screens and pricing, concrete Lambda / API destination examples (concepts only)
