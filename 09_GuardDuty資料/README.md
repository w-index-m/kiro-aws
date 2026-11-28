# Amazon GuardDuty 資料(サンプル)

**日本語** | [English](README.en.md)

Amazon GuardDuty を `02_AWSネットワーク設計書サンプル`(shop-prd-*、VPC `10.20.0.0/16`)の環境に入れる場合の資料です。
調査は 2026-11 時点の検索結果(AWS のドキュメント・ブログ・料金情報の検索)によるもので、公式ページを直接は開けていません。料金・保護プラン・検出タイプは変わるので、導入前に公式で確認してください。値はすべてサンプルです。

| パス | 内容 |
|---|---|
| `design/AWS_GuardDuty_方式設計書_サンプル.xlsx` / `.md` | 方式設計書(方式設計 17 項目、保護プランの採否、検出例、パラメータシート、試験項目、未決事項、参考資料) |
| `terraform/` | Detector・保護プラン・S3 エクスポート・EventBridge → SNS の Terraform(validate 成功、オフライン plan で 12 リソース) |
| `tools/build_guardduty_design.py` | 方式設計書(xlsx / md)を作るスクリプト |

## GuardDuty の要点

- **何をするか**: CloudTrail・VPC フローログ・DNS ログなどを継続的に分析し、不審な動きを検出結果(Finding)として出す脅威検知サービス。**ブロックはしない**(ブロックは WAF・Network Firewall・SG の役割)。
- **保護プラン**: 基本の脅威検出に加えて、S3 Protection、Malware Protection(EC2 の EBS / S3 へのアップロード)、RDS Protection、EKS Protection、Lambda Protection、Runtime Monitoring(EKS・EC2・ECS の OS レベル)。初めて有効化すると、**Runtime Monitoring 以外は自動で有効**になる。
- **Extended Threat Detection**: 複数のデータソースにまたがる不審な動きを関連づけ、攻撃の連なり(Attack Sequence)として **Critical** の検出結果にまとめる。すべてのアカウントで有効、追加料金なし。EC2・ECS 向けは 2025-12 に追加。
- **料金**: 分析するログの量(VPC フローログ・DNS ログは GB 単位の段階料金、CloudTrail はイベント数)と保護プランごと。**ログのフィルタ設定は GuardDuty の処理量・課金を減らさない**。初めて有効化するアカウントには 30 日の無料トライアル(基本・S3・EKS が対象。Malware Protection for S3 は対象外)。
- **通知**: 検出結果は既定で EventBridge に送られる。S3 へのエクスポートは任意(送り先を先に作っておく)。更新間隔は FIFTEEN_MINUTES / ONE_HOUR / SIX_HOURS。
- **複数アカウント**: Organizations の委任管理者で集約できる。

## 02 の構成との関係

| 02 の防御(予防) | GuardDuty が補う(検知) |
|---|---|
| WAF: ALB 手前の L7 | 不審な外部からのアクセスの傾向、侵害後の動き |
| Network Firewall: インターネット・オンプレの出入り、外向きのドメイン許可リスト | 許可外ドメインへの名前解決・C&C への通信などの兆候。悪性 IP が確定したら NFW の drop ルールに IaC で反映 |
| SG・ルートテーブル | SSH 総当たり・ポートスキャンなど、設計とのずれ |
| DX | VPC フローログに出る範囲で通信を分析 |

## Kiro で扱うときの決まり

- Kiro に渡す権限は**参照系だけ**(`guardduty:Get*` / `List*`)。detector の無効化・検出結果のアーカイブ・抑制ルールの追加は、IaC を直して PR → CI → 人の承認で行う。
- 検出結果には IP・インスタンス ID などが含まれる。外部の AI に渡してよいか社内ルールで確認する。
- 抑制ルールは検出結果を見えなくするので、条件を最小限にして理由と見直し日を記録する。

## 参考資料(AWS の公式ページ・サミットなど)

詳細は方式設計書の『参考資料』シート。

- 公式: [What is Amazon GuardDuty?](https://docs.aws.amazon.com/guardduty/latest/ug/what-is-guardduty.html)、[Protection plans](https://docs.aws.amazon.com/guardduty/latest/ug/protection-plans-overview.html)、[Extended Threat Detection](https://docs.aws.amazon.com/guardduty/latest/ug/guardduty-extended-threat-detection.html)、[Estimating usage cost](https://docs.aws.amazon.com/guardduty/latest/ug/monitoring_costs.html)、[S3 へのエクスポート](https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_exportfindings.html)、[GuardDuty の製品ページ](https://aws.amazon.com/guardduty/)
- AWS ブログ: [日本語 GuardDuty タグ](https://aws.amazon.com/jp/blogs/news/tag/amazon-guardduty)、[保護プランと Extended Threat Detection](https://aws.amazon.com/blogs/security/navigating-amazon-guardduty-protection-plans-and-extended-threat-detection)、[EC2・ECS 向け Extended Threat Detection(2025-12)](https://aws.amazon.com/blogs/aws/amazon-guardduty-adds-extended-threat-detection-for-amazon-ec2-and-amazon-ecs)
- AWS サミット: [AWS Summit Japan 2024「GuardDuty によるサイバーハイジーンの実現」(レポート)](https://dev.classmethod.jp/articles/saichan-awssummit2024-ap06/)、2019・2018 のレポートあり。**2025・2026 年の Summit Japan の GuardDuty セッション資料は、検索では見つからなかった**(Summit 公式の資料公開ページで確認)
- Black Belt: [2018-05-09 版](https://pages.awscloud.com/rs/112-TZM-766/images/20180509_AWS-BlackBelt_Amazon-GuardDuty.pdf)(最新版は見つからず、機能・料金は古い)
