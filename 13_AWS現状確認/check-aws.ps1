<#
  Read-only check of the current AWS configuration (PowerShell).
  Uses only describe / list / get commands. It never creates, changes or deletes anything.
  This file is ASCII only on purpose, so Windows PowerShell 5.1 reads it correctly.

  Examples:
    .\check-aws.ps1                                 # everything in ap-northeast-1
    .\check-aws.ps1 -Profile shop-prd-sandbox       # choose the AWS profile
    .\check-aws.ps1 -Only who                       # only the given items
    .\check-aws.ps1 -Only vpc,subnet,guardduty,waf
    .\check-aws.ps1 | Tee-Object -FilePath C:\log\aws-check.txt   # also save to a file

  Items for -Only:
    who vpc subnet igw nat sg flowlog dx vif nfw waf guardduty alarm sns events s3 kms

  Note: the output contains account IDs and ARNs. Mask them before sharing.
        Items you lack permission for print "could not be retrieved" and the script goes on.
#>
param(
  [string]$Profile = $env:AWS_PROFILE,
  [string]$Region = "ap-northeast-1",
  [string[]]$Only = @()
)

if ($Profile) { $env:AWS_PROFILE = $Profile }

function Show-Check {
  param([string]$Key, [string]$Title, [string[]]$CliArgs)
  if ($Only.Count -gt 0 -and ($Only -notcontains $Key)) { return }
  Write-Host ""
  Write-Host "=== $Title [$Key] ===" -ForegroundColor Cyan
  $out = & aws @CliArgs --region $Region 2>&1
  if ($LASTEXITCODE -ne 0) {
    Write-Host "(could not be retrieved: no permission, or the service is not used)" -ForegroundColor Yellow
    $out | Select-Object -First 2 | ForEach-Object { Write-Host $_ }
  } else {
    if (-not $out) { Write-Host "(none)" } else { $out | ForEach-Object { Write-Host $_ } }
  }
}

Write-Host "Region: $Region / Profile: $env:AWS_PROFILE" -ForegroundColor Green

# ---- who am I
Show-Check "who" "Current identity (account and user)" @("sts", "get-caller-identity", "--output", "table")

# ---- network
Show-Check "vpc" "VPCs (id, cidr, default, Name tag)" @("ec2", "describe-vpcs", "--query", "Vpcs[].[VpcId,CidrBlock,IsDefault,Tags[?Key=='Name']|[0].Value]", "--output", "table")
Show-Check "subnet" "Subnets" @("ec2", "describe-subnets", "--query", "Subnets[].[SubnetId,VpcId,CidrBlock,AvailabilityZone]", "--output", "table")
Show-Check "igw" "Internet gateways" @("ec2", "describe-internet-gateways", "--query", "InternetGateways[].[InternetGatewayId,Attachments[0].VpcId]", "--output", "table")
Show-Check "nat" "NAT gateways (billed by the hour)" @("ec2", "describe-nat-gateways", "--query", "NatGateways[].[NatGatewayId,State,VpcId]", "--output", "table")
Show-Check "sg" "Security groups" @("ec2", "describe-security-groups", "--query", "SecurityGroups[].[GroupId,GroupName,VpcId]", "--output", "table")
Show-Check "flowlog" "VPC flow logs" @("ec2", "describe-flow-logs", "--query", "FlowLogs[].[FlowLogId,ResourceId,LogDestinationType]", "--output", "table")
Show-Check "dx" "Direct Connect connections" @("directconnect", "describe-connections", "--query", "connections[].[connectionId,connectionName,connectionState]", "--output", "table")
Show-Check "vif" "Direct Connect virtual interfaces" @("directconnect", "describe-virtual-interfaces", "--query", "virtualInterfaces[].[virtualInterfaceId,virtualInterfaceName,virtualInterfaceState,vlan]", "--output", "table")

# ---- security
Show-Check "nfw" "Network Firewall (billed by the hour)" @("network-firewall", "list-firewalls", "--output", "table")
Show-Check "waf" "WAF web ACLs (regional)" @("wafv2", "list-web-acls", "--scope", "REGIONAL", "--query", "WebACLs[].[Name,Id]", "--output", "table")
Show-Check "guardduty" "GuardDuty detectors" @("guardduty", "list-detectors", "--output", "table")

# ---- notification and monitoring
Show-Check "alarm" "CloudWatch alarms (name, state)" @("cloudwatch", "describe-alarms", "--query", "MetricAlarms[].[AlarmName,StateValue]", "--output", "table")
Show-Check "sns" "SNS topics" @("sns", "list-topics", "--output", "table")
Show-Check "events" "EventBridge rules" @("events", "list-rules", "--query", "Rules[].[Name,State]", "--output", "table")

# ---- storage and encryption
Show-Check "s3" "S3 buckets (all regions)" @("s3api", "list-buckets", "--query", "Buckets[].Name", "--output", "table")
Show-Check "kms" "KMS key aliases" @("kms", "list-aliases", "--query", "Aliases[].AliasName", "--output", "table")

Write-Host ""
Write-Host "Done. Read-only: nothing in AWS was changed." -ForegroundColor Green
