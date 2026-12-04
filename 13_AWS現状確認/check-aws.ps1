<#
  AWS の現状を「読み取りだけ」で確認するスクリプト(PowerShell 用)。
  使うのは describe / list / get 系の命令だけで、AWS の設定は一切変更しない。

  使い方(例):
    .\check-aws.ps1                                   # ap-northeast-1 を全部確認
    .\check-aws.ps1 -Profile shop-prd-sandbox         # プロファイルを指定
    .\check-aws.ps1 -Only vpc,guardduty,waf           # 確認する項目を絞る
    .\check-aws.ps1 | Tee-Object -FilePath C:\log\aws-check.txt   # 結果をファイルにも保存

  注意: 出力にはアカウント ID・ARN などが含まれる。ファイルや画面を人に見せるときは塗りつぶすこと。
        権限が無い項目は「取得できませんでした」と出て、次の項目へ進む(止まらない)。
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
  Write-Host "=== $Title ($Key) ===" -ForegroundColor Cyan
  $out = & aws @CliArgs --region $Region 2>&1
  if ($LASTEXITCODE -ne 0) {
    Write-Host "(取得できませんでした: 権限が無い、またはそのサービスを使っていない)" -ForegroundColor Yellow
    $out | Select-Object -First 2 | ForEach-Object { Write-Host $_ }
  } else {
    if (-not $out) { Write-Host "(なし)" } else { $out | ForEach-Object { Write-Host $_ } }
  }
}

Write-Host "リージョン: $Region / プロファイル: $env:AWS_PROFILE" -ForegroundColor Green

# ---- 自分は誰か
Show-Check "who" "いまの認証(アカウント・ユーザー)" @("sts", "get-caller-identity", "--output", "table")

# ---- ネットワーク
Show-Check "vpc" "VPC(ID・CIDR・既定か・Name タグ)" @("ec2", "describe-vpcs", "--query", "Vpcs[].[VpcId,CidrBlock,IsDefault,Tags[?Key=='Name']|[0].Value]", "--output", "table")
Show-Check "subnet" "サブネット" @("ec2", "describe-subnets", "--query", "Subnets[].[SubnetId,VpcId,CidrBlock,AvailabilityZone]", "--output", "table")
Show-Check "igw" "インターネットゲートウェイ" @("ec2", "describe-internet-gateways", "--query", "InternetGateways[].[InternetGatewayId,Attachments[0].VpcId]", "--output", "table")
Show-Check "nat" "NAT ゲートウェイ(時間課金)" @("ec2", "describe-nat-gateways", "--query", "NatGateways[].[NatGatewayId,State,VpcId]", "--output", "table")
Show-Check "sg" "セキュリティグループ" @("ec2", "describe-security-groups", "--query", "SecurityGroups[].[GroupId,GroupName,VpcId]", "--output", "table")
Show-Check "flowlog" "VPC フローログ" @("ec2", "describe-flow-logs", "--query", "FlowLogs[].[FlowLogId,ResourceId,LogDestinationType]", "--output", "table")
Show-Check "dx" "Direct Connect の接続" @("directconnect", "describe-connections", "--query", "connections[].[connectionId,connectionName,connectionState]", "--output", "table")
Show-Check "vif" "Direct Connect の仮想インターフェイス" @("directconnect", "describe-virtual-interfaces", "--query", "virtualInterfaces[].[virtualInterfaceId,virtualInterfaceName,virtualInterfaceState,vlan]", "--output", "table")

# ---- セキュリティ
Show-Check "nfw" "Network Firewall(時間課金)" @("network-firewall", "list-firewalls", "--output", "table")
Show-Check "waf" "WAF の Web ACL(リージョナル)" @("wafv2", "list-web-acls", "--scope", "REGIONAL", "--query", "WebACLs[].[Name,Id]", "--output", "table")
Show-Check "guardduty" "GuardDuty の detector" @("guardduty", "list-detectors", "--output", "table")

# ---- 通知・監視
Show-Check "alarm" "CloudWatch アラーム(名前・状態)" @("cloudwatch", "describe-alarms", "--query", "MetricAlarms[].[AlarmName,StateValue]", "--output", "table")
Show-Check "sns" "SNS トピック" @("sns", "list-topics", "--output", "table")
Show-Check "events" "EventBridge ルール" @("events", "list-rules", "--query", "Rules[].[Name,State]", "--output", "table")

# ---- 保存先・暗号化
Show-Check "s3" "S3 バケット(全リージョン分の一覧)" @("s3api", "list-buckets", "--query", "Buckets[].Name", "--output", "table")
Show-Check "kms" "KMS キーのエイリアス" @("kms", "list-aliases", "--query", "Aliases[].AliasName", "--output", "table")

Write-Host ""
Write-Host "確認は以上です(読み取りのみ。AWS の設定は変更していません)。" -ForegroundColor Green
