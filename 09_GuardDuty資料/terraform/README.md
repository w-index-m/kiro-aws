# GuardDuty Terraform(サンプル)

`02_AWSネットワーク設計書サンプル`(shop-prd-*)の環境に GuardDuty を入れる Terraform です。方式設計書は `../design/` を参照。
Terraform 1.9.8 + AWS provider 5.82.2 で `validate` 成功、ダミー認証情報のオフライン `plan` で 15 リソースを確認済み(本物の AWS では未適用。AWS Emulator に対する apply・2 回目の plan・destroy は成功。`15_AWS_Emulator/` を参照)。

| ファイル | 内容 |
|---|---|
| versions.tf | Terraform / Provider バージョン、default タグ |
| variables.tf / terraform.tfvars | 入力変数 / サンプル値 |
| guardduty.tf | Detector、保護プラン(feature)、S3 エクスポート、重大度の高い検出結果 → EventBridge(入力トランスフォーマーで 1 行の文面に整形)→ SNS |
| outputs.tf | 出力値 |

## 投入方法

順番・事前準備・CI/CD・確認・切り戻しは `11_Terraform投入手順/` を参照。

## 事前準備・注意

- エクスポート先の S3 バケットと KMS キーは既存のものを使う(`findings_bucket_arn`、`findings_kms_key_arn`)。GuardDuty が書き込める・使えるポリシーを付けておくこと。
- 保護プランの既定: S3 / EC2 マルウェア = 有効、RDS / EKS / Lambda / ランタイム監視 = 無効。RDS を使うか(02 の DB は未確認)とランタイム監視は要決定。
- 通知の方法の全体(チャット連携・重大度別の振り分け・WAF との集約)は `10_検知の通知(GuardDutyとWAF)/`。出力 `alerts_topic_arn` を `07` の `waf_alert_topic_arn` に渡すと、WAF のアラームも同じトピックに集められる。
- 通知先メール(`alert_emails`)は購読の確認メールが届く。空なら購読は作らない。
- 複数アカウントなら、委任管理者アカウントで有効化・集約する構成を別途設計する(本サンプルは単一アカウント)。
- **Kiro に任せるとき**: 渡す権限は参照系(`guardduty:Get*` / `List*`)だけにする。detector の無効化・検出結果のアーカイブ・抑制ルールの追加は、IaC を直して PR → CI → 人の承認で行う。
