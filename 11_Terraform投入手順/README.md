# Terraform の投入方法(07 ネットワーク・WAF / 09 GuardDuty)

**日本語** | [English](README.en.md)

スライド版(17 枚): `docs/Terraform投入手順.pptx` / `.pdf`(生成: `tools/make_deck.js`。pptxgenjs と pptx スキルが必要。`PPTX_SKILL` で場所を指定)

`07_AWS_WAFとKiro調査/terraform`(VPC・Network Firewall・ルート・SG・DX・WAF)と `09_GuardDuty資料/terraform`(GuardDuty・通知)を AWS に投入する手順です。

> **現在の確認範囲**: Terraform 1.9.8 + AWS provider 5.82.2 で `fmt` / `validate` と、ダミー認証情報でのオフライン `plan`(07 = 83 リソース、09 = 15 リソース)まで。**本物の AWS には一度も適用していません。** 最初は必ず**検証用の AWS アカウント**で試し、`plan` の内容を読んでから `apply` してください。
> 値(`terraform.tfvars`)はすべてサンプルです。`要置換` の印の付いた値を実環境の値に直してください。

## 1. 投入の順番

```
[0] 事前準備(人) → [1] 09 GuardDuty・通知 → [2] 07 ネットワーク・WAF → [3] ALB を作って WAF を関連付け → [4] 確認
```

| 順 | 何を | なぜこの順か |
|---|---|---|
| 0 | 事前に作るもの(下の 2 章) | Terraform は「既存」を前提にしているものがある(S3・KMS・DX 接続) |
| 1 | `09_GuardDuty資料/terraform` | SNS トピックを先に作り、出力 `alerts_topic_arn` を 07 の WAF アラームに渡すため |
| 2 | `07_AWS_WAFとKiro調査/terraform` | VPC・Firewall・ルート・SG・DX・WAF。`waf_alert_topic_arn` に 1 の出力を指定 |
| 3 | ALB(Terraform の対象外) | 作ったら `alb_arn` に ARN を入れて 07 をもう一度 `plan` → `apply`(WAF を関連付ける) |
| 4 | 投入後の確認(5 章) | 通知・保存・経路の確認 |

07 と 09 は**別々の state(別ディレクトリ)** です。値は出力 → 変数で受け渡します(自動では連携しません)。

## 2. 事前準備(人がやること)

| 項目 | 内容 | 使う変数 |
|---|---|---|
| AWS アカウント・認証 | **検証用アカウント**から。**IAM ユーザーのアクセスキー**(最小権限・MFA 推奨。シークレットは作成時にしか見られない。検証後は無効化して削除)。SSO(IAM Identity Center)が使えるなら SSO のほうが安全 | `AWS_PROFILE` |
| 権限 | 作るリソースに足りる IAM 権限(最小限)。最初の投入だけ強め、運用は plan 用(読み取り)と apply 用に分ける | — |
| state の置き場 | S3 バケット(バージョニング・暗号化)+ ロック用 DynamoDB(Terraform 1.9.x)。1.10 以降は S3 のロックファイルも使える(要確認) | `backend.hcl` |
| VPC フローログの S3 | 既存バケット。保存 1 年のライフサイクル。ログ配信を許可するバケットポリシー | 07: `flow_log_bucket_arn` |
| Network Firewall のログの S3 | 既存バケット(ALERT・FLOW) | 07: `nfw_log_bucket_name` |
| GuardDuty の検出結果の S3 と KMS キー | 既存。GuardDuty が書き込める・キーを使えるポリシーを付ける | 09: `findings_bucket_arn`、`findings_kms_key_arn` |
| Direct Connect の専用接続 | 開通済みの接続 ID(回線の手配は Terraform の対象外)。まだなら `dx_vifs = {}`(空)で先に進められる | 07: `dx_vifs` |
| BGP 認証キー | tfvars に書かない。環境変数で渡す | `TF_VAR_bgp_auth_keys` |
| 通知先のメール | 購読の確認メールを承認できる宛先 | 09: `alert_emails` |
| 既存の GuardDuty | 同じリージョンに detector が**すでにある**と `apply` が失敗する。その場合は `terraform import`(下記) | — |
| 日付・タグ | `owner`・`cost_center` を実値に | 両方 |

## 3. 手元から投入する手順(最初の 1 回・検証用アカウント)

```bash
# 認証(IAM ユーザーのアクセスキー。初回だけ)
aws configure --profile shop-prd-sandbox     # アクセスキー ID・シークレット・リージョン(ap-northeast-1)・出力(json)
export AWS_PROFILE=shop-prd-sandbox
aws sts get-caller-identity     # 意図したアカウント・ユーザーか必ず確認
# (MFA が必須のアカウントでは、aws sts get-session-token --serial-number <MFA の ARN> --token-code <6 桁> で一時的な認証情報を取る)
# (SSO が使える場合: aws configure sso → aws sso login --profile ...)
```

### 3-1. 09 GuardDuty・通知

```bash
cd 09_GuardDuty資料/terraform
# terraform.tfvars の「要置換」を編集(findings_bucket_arn、findings_kms_key_arn、owner、alert_emails など)

terraform init                       # state をリモートに置くなら 3-3 の backend を先に設定
terraform fmt -check -recursive
terraform validate
terraform plan -out=tfplan           # 15 リソースの作成予定を読む
terraform show tfplan | less         # 削除・作り直し(forces replacement)が無いことを確認
terraform apply tfplan
terraform output alerts_topic_arn    # ← 07 に渡す
```

- `alert_emails` を指定した場合、**確認メールの「Confirm subscription」を承認**しないと通知が届かない。
- すでに detector がある場合: `terraform import aws_guardduty_detector.this $(aws guardduty list-detectors --query 'DetectorIds[0]' --output text)` を実行してから `plan`。

### 3-2. 07 ネットワーク・WAF

```bash
cd ../../07_AWS_WAFとKiro調査/terraform
# terraform.tfvars を編集:
#   flow_log_bucket_arn / nfw_log_bucket_name / dx_vifs(connection_id)/ owner / cost_center
#   waf_alert_topic_arn = 09 の出力 alerts_topic_arn
export TF_VAR_bgp_auth_keys='{"a":"<key-a>","b":"<key-b>"}'   # DX の BGP 認証キー(コミットしない)

terraform init
terraform fmt -check -recursive
terraform validate
terraform plan -out=tfplan           # 83 リソース。Network Firewall・NAT・DX が含まれる
terraform show tfplan | less
terraform apply tfplan
```

- **所要時間**: Network Firewall・NAT ゲートウェイは作成に数分かかる。
- **費用**: Network Firewall・NAT ゲートウェイ(AZ ごと)・GuardDuty は**時間課金**。検証が終わったら止める(8 章)。
- **ALB を作ったあと**: `alb_arn = "arn:aws:elasticloadbalancing:..."` を `terraform.tfvars` に入れて、もう一度 `plan` → `apply`(Web ACL が関連付けられる)。
- DX の VIF は、専用接続が開通済みで、オンプレ側の BGP を設定してはじめて使える。AWS 側の Terraform だけでは通信は流れない。

### 3-3. state をリモート(S3)に置く場合

各ディレクトリの `versions.tf` にある `backend "s3"` のコメントを外し、中身は空にして、設定をファイルで渡します。

```hcl
# versions.tf
terraform {
  backend "s3" {}
}
```

```hcl
# backend.hcl(コミットしない。例は backend.hcl.sample)
bucket         = "shop-tfstate-bucket"
key            = "07-network/terraform.tfstate"   # 09 は "09-guardduty/terraform.tfstate"
region         = "ap-northeast-1"
dynamodb_table = "shop-tfstate-lock"
encrypt        = true
```

```bash
terraform init -backend-config=backend.hcl
```

state には**機密(BGP キーなど)が含まれうる**。バケットのアクセス権を絞り、暗号化・バージョニングを有効にする。

## 4. 本番への投入:CI/CD から(推奨)

手元からの `apply` は最初の 1 回だけにして、以降は **PR → CI(plan)→ 人の承認 → CI/CD(apply)** にします(02・07 と同じ方針)。

| 段階 | 動き |
|---|---|
| PR を出す | CI が `fmt -check` / `validate` / `plan` を実行し、plan の要約を PR に載せる |
| レビュー | 人が plan の差分を読む。**削除・作り直し・0.0.0.0/0 の許可**が無いか確認 |
| 承認・マージ | 保護された環境(Environment)の承認を得る |
| 反映 | CI/CD が、保存した plan を `apply` |

サンプルのワークフローは `ci/terraform.yml.sample`(GitHub Actions、OIDC で一時的な権限を取得、plan 用と apply 用でロールを分ける)。**実際に使うときは `.github/workflows/` に置き、ロール ARN・リージョン・ディレクトリを実環境に合わせる**(このリポジトリには有効化していない)。

## 5. 投入後の確認

```bash
# GuardDuty
aws guardduty list-detectors
aws guardduty get-detector --detector-id <ID>              # status=ENABLED、features の状態
aws guardduty create-sample-findings --detector-id <ID> \
  --finding-types UnauthorizedAccess:EC2/SSHBruteForce      # 通知・ログ・S3 の確認用(本物とは区別される)

# 通知
aws sns list-subscriptions-by-topic --topic-arn <alerts_topic_arn>   # メール購読が Confirmed か
aws events list-rules --name-prefix shop-prd-guardduty

# WAF・アラーム
aws wafv2 list-web-acls --scope REGIONAL
aws cloudwatch describe-alarms --alarm-name-prefix shop-prd-waf --query 'MetricAlarms[].[AlarmName,StateValue]'

# ネットワーク・Network Firewall
aws network-firewall describe-firewall --firewall-name shop-prd-nfw --query 'FirewallStatus.Status'
aws ec2 describe-route-tables --filters Name=vpc-id,Values=<vpc_id> --query 'RouteTables[].Tags[?Key==`Name`].Value'

# Direct Connect(開通後)
aws directconnect describe-virtual-interfaces
```

確認の目安: メールにサンプル検出結果の通知が届く / WAF のアラームが `OK`(データなしは `INSUFFICIENT_DATA`)/ Firewall の状態が `READY` / VIF が `available`(BGP 確立後)。投入後は設計書・パラメータシートの値と `describe` の結果を突き合わせる。

## 6. 変更・ずれの扱い

- 変更は**必ず Terraform から**(コンソールで直接変えない)。直したら、あとでコードに反映する。
- ずれ(ドリフト)の検出: `terraform plan -refresh-only`、または定期実行の plan。
- **`plan` に「forces replacement」が出たら止める**(VPC・サブネット・Firewall・VIF は作り直しになると通信が止まる)。
- 07 の `subnets` の CIDR は後から変えると作り直し。最初の設計が重要(02 参照)。

## 7. 切り戻し

- 変更の切り戻しは、**前のコミットに戻して `plan` → `apply`**(PR → 承認の流れで)。
- 作り直しになる変更は戻せないことがある。事前に「戻せるか」を決めておく。
- Direct Connect の物理・契約・オンプレ側の BGP は Terraform では戻せない(事業者・社内の手順に従う)。

## 8. 片付け(検証用アカウント)

- 検証が終わったら `terraform destroy`(各ディレクトリ、**07 → 09 の順**)。Network Firewall・NAT ゲートウェイの時間課金を止める。
- **本番では `destroy` を使わない**。Firewall・VPC・DX・GuardDuty には `prevent_destroy` の付与や、`apply` 用ロールに削除権限を渡さない設計を検討する。
- S3・KMS(事前準備で作ったもの)は Terraform の対象外なので別に片付ける。
- GuardDuty を無効にすると検知が止まる。本番では行わない。

## 9. 初回の投入で起きやすいこと(未検証の注意)

| 事象 | 原因・対処 |
|---|---|
| detector が既にある | 同一リージョンに既存。`terraform import`(3-1) |
| S3 / KMS の権限エラー | エクスポート・ログ配信の宛先のポリシー不足。GuardDuty・Network Firewall・フローログが書き込めるポリシーを付ける |
| Network Firewall のログ設定 | ログの種類(ALERT・FLOW)ごとに送り先は 1 つ。同じ種類を 2 箇所へは送れない |
| CloudWatch Logs のリソースポリシー | リージョンごとの数に上限がある(要確認)。既存のポリシーが多いと失敗する |
| メール購読が届かない | 確認メールの承認忘れ。迷惑メールを確認 |
| WAF のアラームが `INSUFFICIENT_DATA` | ALB に通信が無い、または Web ACL が未関連付け。`alb_arn` を入れて関連付ける |
| DX の VIF が作れない | 専用接続が未開通、または VLAN・BGP の値の不一致 |

## 10. Kiro で扱うとき

- 依頼は「Terraform を直して `plan` まで出し、PR にして」まで。**`apply` は頼まない**(Steering・権限で禁止する)。
- Kiro に渡す権限は読み取り用(`plan` 用ロール)。`apply` は CI/CD の別のロールだけが持つ。
- `plan` の差分(削除・作り直し)を Kiro に要約させ、人が読んで承認する。

## 参考

- [HashiCorp: Terraform CLI の基本](https://developer.hashicorp.com/terraform/cli)(init・plan・apply)
- [HashiCorp: S3 backend](https://developer.hashicorp.com/terraform/language/backend/s3)
- [GitHub Docs: Configuring OpenID Connect in AWS](https://docs.github.com/en/actions/security-for-github-actions/security-hardening-your-deployments/configuring-openid-connect-in-amazon-web-services)
- 本書は一般的な手順の整理で、公式ページを今回新たに調べ直してはいません。バージョン・画面・上限は導入前に公式で確認してください。
