# AWS の現状を確認する(読み取り専用)

**日本語** | [English](README.en.md)

いま AWS にどんなものがあるかを、**変更せずに**確認する方法です。Terraform で作る前・作ったあと、どちらにも使えます。

> `check-aws.ps1` は PowerShell 用で、**メッセージは英語のみ(ASCII)** にしてあります(Windows PowerShell で日本語が文字化けするのを避けるため)。**describe / list / get 系の読み取り命令だけ**を使います(設定の作成・変更・削除はしません)。この環境には PowerShell が無いため、**スクリプトの動作確認は未実施**です。使うときは、まず `-Only who` や `-Only vpc` のように一部だけ動かしてみてください。

## 1. 全体を確認する(スクリプト)

```powershell
cd C:\log\vpc25                          # スクリプトを置いたフォルダ
$env:AWS_PROFILE = "shop-prd-sandbox"
.\check-aws.ps1                          # ap-northeast-1 を全部確認
.\check-aws.ps1 -Only vpc,subnet         # 項目を絞る
.\check-aws.ps1 | Tee-Object -FilePath C:\log\aws-check.txt   # ファイルにも保存
```

| 項目名(`-Only`) | 確認するもの |
|---|---|
| `who` | いまの認証(アカウント・ユーザー) |
| `vpc` `subnet` `igw` `nat` `sg` `flowlog` | VPC・サブネット・IGW・NAT・SG・フローログ |
| `dx` `vif` | Direct Connect の接続・仮想インターフェイス |
| `nfw` `waf` `guardduty` | Network Firewall・WAF・GuardDuty |
| `alarm` `sns` `events` | CloudWatch アラーム・SNS・EventBridge |
| `s3` `kms` | S3 バケット・KMS エイリアス |

- 権限が無い項目は「could not be retrieved」と黄色で出て、次へ進みます(止まりません)。
- PowerShell のスクリプト実行が制限されている場合は、`Set-ExecutionPolicy -Scope Process -ExecutionPolicy RemoteSigned` を、その端末だけで実行します(要確認。会社のルールに従うこと)。
- **出力にはアカウント ID・ARN が含まれます。** 人に見せる・資料に貼るときは塗りつぶしてください。

## 1.5 結果をファイルに保存する(`save-output.ps1`)

コマンドを実行し、**画面に出しながら**、日時つきのテキストファイルにも保存します(`C:\log\<名前>-<日時>.txt`)。スクリプトは英語(ASCII)のみで、**未実行**です。

```powershell
.\save-output.ps1 -Name plan  -Command "terraform plan -no-color"
.\save-output.ps1 -Name who   -Command "aws sts get-caller-identity"
.\save-output.ps1 -Name check -Command ".\check-aws.ps1"
```
- `save-output.ps1` を使わず、コマンドに `| Out-File ...` を付けて保存する場合は、**エラーも保存するために `2>&1` を付ける**。付けないと、失敗したときに「Planning failed」の 1 行だけが残り、`Error:` の詳しい内容が保存されない。
```powershell
terraform plan -no-color 2>&1 | Out-File -Encoding utf8 "C:\log\plan.txt"
```
- ターミナルを開き直したら、`$env:AWS_PROFILE = "..."` が消えている。保存する前に、もう一度設定する(未設定だと認証エラーで失敗する)。
- スクリプトの実行が「無効」と言われたら: `Set-ExecutionPolicy -Scope Process -ExecutionPolicy RemoteSigned`(その端末だけ。会社のルールに従う)。
- 保存先は OneDrive の外。出力にはアカウント ID・ARN が含まれるので、人に見せる前に塗りつぶす。GitHub には載せない。
- `aws configure`(アクセスキーを入力する操作)には使わない。
- 作業全体を残すなら `Start-Transcript -Path C:\log\session.txt` … `Stop-Transcript`(同様に `aws configure` の間は使わない)。

## 2. 1 つずつ確認する(AWS CLI のコマンド)

```powershell
aws sts get-caller-identity                                   # いまの認証
aws ec2 describe-vpcs --region ap-northeast-1 --query "Vpcs[].[VpcId,CidrBlock]" --output table
aws ec2 describe-subnets --region ap-northeast-1 --query "Subnets[].[SubnetId,VpcId,CidrBlock]" --output table
aws guardduty list-detectors --region ap-northeast-1
aws wafv2 list-web-acls --scope REGIONAL --region ap-northeast-1
aws network-firewall list-firewalls --region ap-northeast-1
aws cloudwatch describe-alarms --region ap-northeast-1 --query "MetricAlarms[].[AlarmName,StateValue]" --output table
```

特定の VPC だけ、タグで探す:
```powershell
aws ec2 describe-vpcs --region ap-northeast-1 --filters "Name=tag:Name,Values=sample-vpc-25" --query "Vpcs[].[VpcId,CidrBlock]" --output table
```

## 3. Terraform で作ったものを確認する

Terraform が知っているのは、**自分で作ったもの(state に記録されたもの)だけ**です。アカウント全体の確認には、上の AWS CLI を使います。

```powershell
cd C:\log\vpc25                      # Terraform のフォルダ
terraform output                     # 作った VPC の ID など
terraform state list                 # Terraform が管理しているものの一覧
terraform show                       # その詳細
terraform plan -refresh-only         # 実物とコード(state)のずれを確認(何も変更しない)
terraform plan                       # 「No changes」なら、コードと実物が一致
```

- `plan` で `No changes. Your infrastructure matches the configuration.` と出れば、コードと実物は一致しています。
- 誰かがコンソールで手を加えていると、`plan` に差分(`~` など)が出ます(ドリフト)。

## 4. 設計書と突き合わせる

`02` の設計書・パラメータシートの値(CIDR・サブネット・SG など)と、`describe` の結果を並べて確認します。ずれがあれば、コンソールで直さず、コードを直して `plan` → `apply` します。

## 5. 権限について

確認に必要なのは、読み取り系の権限だけです(例: AWS 管理ポリシー `ViewOnlyAccess` や `SecurityAudit`)。Kiro など AI に確認させるときも、この読み取り専用の権限だけを渡し、書き込み権限は渡しません。
