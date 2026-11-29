# GuardDuty と WAF の検知を通知する方法

**日本語** | [English](README.en.md)

GuardDuty(脅威の検知)と AWS WAF(L7 の遮断)で検知したものを、メール・チャットなどで通知する方法のまとめです。`02_AWSネットワーク設計書サンプル`(shop-prd-*)の構成に合わせたサンプルで、Terraform は `09_GuardDuty資料/terraform`(GuardDuty)と `07_AWS_WAFとKiro調査/terraform`(WAF)にあります(どちらも validate 成功・オフライン plan 確認済み。本物の AWS には未適用)。
調べた内容は 2026-11 時点の検索結果によるもので、公式ページを直接は開けていません。画面・名称・料金は導入前に確認してください。

## 1. 全体像:通知の経路が、2 つのサービスで違う

| | GuardDuty | AWS WAF |
|---|---|---|
| 通知のもと | **検出結果(Finding)** が EventBridge に自動で送られる | **CloudWatch メトリクス**(BlockedRequests など)と **ログ**。Block 1 件ごとのイベントは EventBridge に出ない |
| 振り分け | EventBridge ルール(重大度などで絞る) | CloudWatch アラーム(しきい値・状態変化) |
| 送り先 | SNS(メール・SMS・HTTPS)、チャット(Chatbot)、Lambda、API destination など | アラームのアクション = SNS |
| 絞り込み | 重大度・検出タイプ・リソースで EventBridge のパターンに書く | ルール別・Web ACL 全体のメトリクスでアラームを分ける |

```
GuardDuty --(Finding)--> EventBridge ルール --+
                                                +--> SNS トピック --> メール / チャット(Chatbot) / Lambda → Webhook
WAF --(メトリクス)--> CloudWatch アラーム -----+
WAF --(ログ)--> CloudWatch Logs(メトリクスフィルター)/ S3 → 調査(Athena など)
```

**SNS トピックを 1 つの集約点にする**のがおすすめです。GuardDuty も WAF も同じトピックに流せば、通知先(メール・チャット)の設定を 1 回で済ませられます(`07` の `waf_alert_topic_arn` に、`09` の出力 `alerts_topic_arn` を指定)。

## 2. GuardDuty の検出結果を通知する

| 方法 | 内容 | 向く場面 |
|---|---|---|
| EventBridge → SNS → メール | 検出結果は既定で EventBridge に送られる。ルールで重大度 7 以上(High・Critical)を拾い、SNS トピックへ。メールを購読(確認メールの承認が要る) | まず最初にやる基本。`09` の Terraform にある |
| SNS → チャット(Chatbot) | SNS トピックを AWS Chatbot(現在は Amazon Q Developer in chat applications)のチャンネル設定に結びつけ、Slack・Microsoft Teams・Chime に通知 | 担当チームがチャットで見る運用。コンソールで Slack 側の承認が要る |
| EventBridge → Lambda → Webhook | Lambda で文面を整形・情報を補強し、チケット(Jira など)・PagerDuty・独自の Webhook へ | 夜間の呼び出し、チケット起票、重複の整理 |
| EventBridge → API destination | EventBridge から HTTPS エンドポイントへ直接送る(Lambda なし) | 受け側が HTTP で受けられるとき |
| Security Hub で集約 | 検出結果を Security Hub に集め、そこから EventBridge で通知。複数リージョン・複数アカウントをまとめやすい | 全リージョン・全アカウントを 1 か所に |
| S3 エクスポート | 長期保存・監査・分析用(通知ではない) | 記録の保管(`09` の Terraform にある) |

**通知文を読みやすくする**: EventBridge のターゲットに入力トランスフォーマーを付けると、JSON ではなく 1 行の文面で届く。`09` の Terraform の例:

```
[GuardDuty] 重大度 8 / <title> / 種類 UnauthorizedAccess:EC2/SSHBruteForce / アカウント 111122223333 / リージョン ap-northeast-1 / 時刻 ... / ID ...
```

**重大度で振り分ける(おすすめ)**

| 重大度 | 通知先 | 受け手 |
|---|---|---|
| Critical(攻撃の連なり) | メール + チャット + 呼び出し(夜間も) | 当番。最優先 |
| High(7.0〜8.9) | メール + チャット | 当番。当日中に確認 |
| Medium(4.0〜6.9) | チャット(または日次のまとめ) | 担当チーム。日次で確認 |
| Low(1.0〜3.9) | 通知しない(S3・Security Hub に蓄積) | 週次で確認 |

EventBridge ルールを重大度ごとに分け、ターゲットを変える。`09` の `alert_min_severity`(既定 7)を変えると、通知する範囲を調整できる。

**注意**
- 同じ検出結果の**更新でも EventBridge にイベントが出る**(更新間隔: 15 分 / 1 時間 / 6 時間)。通知が重なるときは、Lambda で ID ごとに整理するか、間隔を長くする。
- 新しい検出結果は、EventBridge へ届くまで数分かかることがある。
- 全リージョンで有効にした場合は、リージョンごとに通知の仕組みが要る(または Security Hub・カスタムイベントバスで集約)。

## 3. WAF で検知(Block・Count)したものを通知する

WAF は GuardDuty と違い、**Block した 1 件ごとのイベントを EventBridge へ出しません**。次の 3 つで通知・調査します。

| 方法 | 内容 | 向く場面 |
|---|---|---|
| **CloudWatch メトリクスのアラーム**(基本) | 名前空間 `AWS/WAFV2`、メトリクス `BlockedRequests` / `CountedRequests` / `AllowedRequests`、ディメンション `WebACL`・`Region`・`Rule`(`Rule=ALL` は Web ACL 全体)。しきい値を超えたらアラーム → SNS。1 分ごとに報告される | 急増の検知、特定ルールの一致の検知。`07` の Terraform にある |
| ログ → メトリクスフィルター | WAF ログを CloudWatch Logs(`aws-waf-logs-shop-prd`)へ出し、メトリクスフィルターで条件(例: `action = "BLOCK"` かつ特定のルール)を数えてアラーム化 | メトリクスだけでは足りない細かい条件(特定の URI・国など) |
| ログの分析 | S3 / CloudWatch Logs のログを Athena・Logs Insights で集計。上位の IP・URI・ルールを確認 | 通知を受けたあとの調査 |

`07` の Terraform が作るアラーム(shop-prd-*):

| アラーム | 条件 | 意味 |
|---|---|---|
| `shop-prd-waf-blocked-spike` | `Rule=ALL` の BlockedRequests が 5 分間に 100 件以上 | Block の急増(サンプル値。実トラフィックで調整) |
| `shop-prd-waf-rate-limit-hit` | 回数制限ルールの BlockedRequests が 1 件以上 | 特定 IP から過剰アクセス |
| `shop-prd-waf-sqli-match` | SQL database ルールの一致が 1 件以上(Count 運用中は CountedRequests、Block 化後は BlockedRequests) | SQL インジェクションの試み |

**注意**
- アラームは**状態が変わったとき**(OK → ALARM)に通知する。ALARM のままの間は、毎回は通知されない。復旧(OK)の通知も付けるとよい。
- ルールの**メトリクス名**(`Rule` ディメンションの値)は、Web ACL に設定したメトリクス名と同じ。ルールを追加・改名したらアラームの `Rule` も直す。
- ルールが 1 つも無い(または有効な設定が無い)ALB の Web ACL は、メトリクスを出さない。
- Block した 1 件ごとの詳細(IP・URI)は、通知ではなくログで確認する。通知にはメトリクスの数と、ログへの調べ方(Logs Insights のクエリのリンクなど)を添える。
- Shield Advanced を契約している場合は、DDoS の検知イベントを別に通知できる(本構成は未契約)。

## 3.5 メールと CloudWatch Logs の使い方

| 送り先 | GuardDuty | WAF |
|---|---|---|
| **メール** | EventBridge → SNS トピック → メール購読(`09` の Terraform にある)。入力トランスフォーマーで 1 行の文面にする。購読の確認メールの承認が要る。SMS も SNS から送れる | CloudWatch アラーム → SNS トピック → メール(`07` の Terraform にある)。OK(復旧)の通知も付ける |
| **メールを整形したい** | Lambda で本文を作り、SES または SNS で送る(HTML・複数の宛先・件名の工夫) | 同左 |
| **CloudWatch Logs** | EventBridge のターゲットに CloudWatch Logs のロググループを指定して、検出結果の JSON をそのまま残す(`09` の Terraform にある。ロググループに EventBridge の書き込みを許可するリソースポリシーが要る) | **WAF ログの出力先**として CloudWatch Logs を選ぶ(ロググループ名は `aws-waf-logs-` で始める。`07` の Terraform にある) |
| **Logs に残してから** | Logs Insights で検索・集計。メトリクスフィルターで件数を数えてアラームにもできる | 同左(特定の URI・国・ルールで数える) |
| **S3 に残す** | 検出結果のエクスポート(長期保存・監査) | WAF ログの出力先に S3(または Firehose)を選ぶ。Athena で分析 |

- **メールとログは用途が違う**: メールは「気づく」ため、CloudWatch Logs は「調べる」ため。両方に流すのが基本。
- CloudWatch Logs は保持日数を決める(ロググループの `retention_in_days`。サンプルは 90 日で、要決定)。
- WAF のログの出力先は 1 つのログ設定につき 1 つ(CloudWatch Logs・S3・Firehose のどれか)。
- Network Firewall のログも同様に、ログの種類(ALERT・FLOW)ごとに送り先は 1 つ(`07` の README を参照)。

Logs Insights のクエリ例(WAF ログ、`aws-waf-logs-shop-prd`):

```
fields @timestamp, action, terminatingRuleId, httpRequest.clientIp, httpRequest.uri
| filter action = "BLOCK"
| stats count() as blocks by terminatingRuleId, httpRequest.clientIp
| sort blocks desc
| limit 20
```

## 4. 02 の構成での推奨

1. SNS トピック `shop-prd-guardduty-alerts` を**共通の集約点**にする(`09` で作成)。
2. GuardDuty: 重大度 7 以上を EventBridge → このトピック(`09`)。Medium 以下は S3 に蓄積。
3. WAF: 3 つのアラーム(上の表)のアクションを同じトピックに(`07` の `waf_alert_topic_arn`)。
4. トピックの購読: メール(必須)+ チャット(Chatbot)。夜間・休日の受け手と、呼び出しの要否を決める。
5. 通知を受けたあとの動き: GuardDuty は `09` の対応フロー、WAF は Sampled requests とログで確認(Count の誤検知か、本物の攻撃か)。悪性 IP が確定したら、NFW の drop ルール・WAF の IP ルールとして IaC で反映する。
6. 動作確認: GuardDuty は「サンプル検出結果」で、WAF はテスト環境から SQLi を模した文字列を送って(事前に関係者の承認を得て)通知を確認する。

## 5. Kiro・権限

- 通知の設定(EventBridge ルール・アラーム・SNS)も IaC で管理し、変更は PR → CI → 人の承認で行う。
- Kiro に渡す権限は参照系(`guardduty:Get*` / `List*`、`cloudwatch:Describe*` / `Get*`、`sns:List*` / `Get*`)だけ。SNS の購読の追加・削除や、アラームの無効化は人が承認する。
- 通知文には IP・アカウント ID が含まれる。チャット(外部のサービス)に流してよいか社内ルールで確認する。

## 参考

- GuardDuty: [Processing GuardDuty findings with Amazon EventBridge](https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_findings_eventbridge.html)、[re:Post: GuardDuty の通知を EventBridge で SNS に送る](https://www.repost.aws/knowledge-center/guardduty-eventbridge-sns-rule)
- Chatbot・Slack: [GuardDuty の通知を Slack に通知してみた(Classmethod)](https://dev.classmethod.jp/articles/customizing-amazon-guardduty-notifications-for-slack)、[全リージョン対応: EventBridge + SNS + Chatbot(Classmethod)](https://dev.classmethod.jp/articles/guardduty-finding-chatbot-all-region/)、[AWS Security Blog: Security Hub と AWS Chatbot の連携](https://aws.amazon.com/blogs/security/enabling-aws-security-hub-integration-with-aws-chatbot)
- WAF: [AWS WAF のメトリクスとディメンション](https://docs.aws.amazon.com/waf/latest/developerguide/waf-metrics.html)
- 確認できなかったもの: 公式ページの全文(検索結果の要約による)、Chatbot の最新の画面・料金、Lambda・API destination の具体的な設定例(本書では考え方のみ)
