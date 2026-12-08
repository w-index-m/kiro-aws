# kiro-aws — AWS Kiro 資料まとめ(統合版)

**日本語** | [English](README.en.md)

> ここまでの経緯と現状のまとめ: [00_経緯と現状.md](00_経緯と現状.md)

AWS Kiro と AWS 構築まわりの資料を **1 か所に統合** したリポジトリです。
元は [w-index-m/nirvana-lab](https://github.com/w-index-m/nirvana-lab) の調査記録と、別途作成された 2 つの資料一式(「AWS資料まとめ」「AWS WAFとKiro調査」)で、
Kiro・AWS を **二重に調べていた** ため、重なりと食い違いを整理してここに束ねています。

> 値・会社名・IP・ASN はすべて架空(サンプル)。Kiro 自体は実際には動かしておらず、内容は 2026-11 時点の公式情報による整理です。版・機能・料金はよく変わるので、使う前に最新の公式 Docs で確認してください。

## どこに何があるか

| フォルダ | 中身 | まず開くもの |
|---|---|---|
| `01_Kiro資料/` | Kiro で AWS を作る資料(46 枚。Terraform を動かす場所・使い方・投入の 12 枚を追加)と文章版 | `ai-driven-dev-kiro.pptx` / `.pdf`、`ai-driven-aws.md` |
| `02_AWSネットワーク設計書サンプル/` | VPC・DX・ALB・NAT・WAF・Network Firewall の基本設計書・パラメータシート・矛盾チェック(**サンプル A**、VPC `10.20.0.0/16`) | `出力/basic-design.md`、`出力/parameter-sheet.xlsx` |
| `03_FirewallからNetworkFirewallへの移行/` | 模擬 IPCOM → Network Firewall の下書き・対応表・確認用通信 | `README.md`、`出力/report.md` |
| `04_ALB設計書の自動作成/` | ALB の describe から設計書・パラメータシートを作る | `出力/basic-design.md` |
| `05_DirectConnect_BGP/` | DX のオンプレ側 BGP 設計をラボで先に検証 | `README.md` |
| `06_ラボのALB模擬/` | aws-cli 構文で動く模擬 ALB | `README.md` |
| `07_AWS_WAFとKiro調査/` | WAF の方式設計(02 の値に統一)・Terraform サンプル(02 の構成)・Kiro の画面/料金調査スライド(43 枚) | `docs/AWS_WAFとKiro調査.pdf`、`design/` |
| `10_検知の通知(GuardDutyとWAF)/` | GuardDuty と WAF で検知したものを通知する方法(EventBridge・SNS・Chatbot・CloudWatch アラーム、重大度別の振り分け、02 向けの推奨構成)。Terraform は `09`(GuardDuty)と `07`(WAF)にある | `README.md` |
| `11_Terraform投入手順/` | 07・09 の Terraform の投入方法(スライド 17 枚 + 手順書。順番、事前準備、コマンド、state の置き方、CI/CD のサンプル、投入後の確認、切り戻し・片付け)。本物の AWS には未適用 | `README.md` |
| `12_VPC入門/` | 10.0.0.0/25 の VPC を 1 つ作るだけの、1 ファイルの Terraform(入門用。`main.tf` と手順)。validate・オフライン plan 確認済み、未適用 | `main.tf` |
| `13_AWS現状確認/` | AWS の現状を読み取り専用で確認する方法(PowerShell のスクリプト `check-aws.ps1`、AWS CLI のコマンド、Terraform での確認)。スクリプトは英語(ASCII)のみで作成。未実行 | `README.md` |
| `14_PaloAlto_VMSeries入門/` | AWS Marketplace の Palo Alto VM-Series を 1 台立てる 1 ファイルの Terraform(ネットワーク・管理用 EIP・インスタンス)と手順。validate・オフライン plan(14 to add)確認済み。Marketplace の AMI・PAN-OS の動作は未確認、未適用 | `main.tf` |
| `15_AWS_Emulator/` | AWS 公式のローカル用エミュレーター(AWS Emulator)の入れ方と、`07`・`09`・`12`・`14` の Terraform を `apply` して確かめた結果(4 つとも作成・2 回目の plan・削除に成功)。検証スクリプト `test-terraform.sh` と、見つかった不具合 2 件の修正 | `README.md` |
| `08_補助資料/` | AI エージェントのサンドボックス比較 | `ai-agent-sandboxes.md` |
| `09_GuardDuty資料/` | GuardDuty の調査スライド(26 枚)・方式設計書・画面入力サンプル・Terraform(02 の構成に合わせたサンプル。WAF の 07 と同じ構成)と、AWS の公式ページ・サミット等の参考資料 | `docs/AWS_GuardDutyとKiro調査.pdf`、`README.md` |

下の「1〜11 章」は Kiro と AWS 構築の要点まとめ(主に `01`)、「12 章」は `07` の要点です。

## 二重調査の整理(02 の構成に統一済み)

Kiro・AWS を二重に調べていたため、`01`〜`06`(AWS資料まとめ)と `07`(WAFとKiro調査)に重なりと食い違いがありました。
**`02` の構成(サンプル A: VPC `10.20.0.0/16`、`shop-prd-*`、Network Firewall 採用)を基準に統一**しました。

| テーマ | 正とする場所 | 統一の内容 |
|---|---|---|
| Kiro の使い方・AWS 構築 | `01`(46 枚 + 文章版) | `07` のスライドは Kiro の料金・画面・BYOK など `01` に無い部分を補う |
| VPC・DX の方式設計 | `02` | `07` にあった別サンプル(VPC `10.10.0.0/16`)の方式設計書・パラメータシートは**削除**(Git 履歴に残る) |
| WAF の設計 | `07/design`(詳細)+ `02`(値) | 値を `02` に統一: Web ACL `shop-prd-webacl`、ルール 5 本(優先度 10〜50、約 1,127 WCU)、ログは CloudWatch Logs `aws-waf-logs-shop-prd`、許可 IP ルール・IP set は廃止 |
| Network Firewall | `02`・`03` | `07` の WAF 設計書も「採用」に変更(IGW → Firewall → ALB の経路) |
| Terraform | `07/terraform` | `02` の構成に作り直し(`shop-prd-*`、`10.20.0.0/16`、firewall サブネット、エッジルート、Network Firewall、DX VLAN 101/102・ASN 65010、WAF)。`validate` 成功・オフライン `plan` で 83 リソース(本物の AWS では未適用) |
| WAF 画面入力サンプル(xlsx) | `07/design` | 名称・ルール・ログ・優先度を `02` に統一。IP set のシートは削除 |
| 設計書の自動生成ツール | `02`・`03`・`04` の Python、`07/tools/build_waf_design.py` | 対象が別。WAF 設計書は `build_waf_design.py` で再生成できる |

### 未確認・未決の点

- **スライド(`07/docs/AWS_WAFとKiro調査.pptx` / `.pdf`、43 枚)も `02` の値に作り直しました(v1.27)**。`07/tools/make_deck.js` と、同梱した Kiro 画面(`tools/kiroimg/`)から再生成しています。
- `07/terraform` は Terraform 1.9.8 + AWS provider 5.82.2 で `validate` 成功、ダミー認証情報のオフライン `plan` で 83 リソースを確認(本物の AWS では未適用)。この確認で、Network Firewall は「ALERT を S3 と CloudWatch Logs の両方へ」を 1 つのログ設定では作れないと分かった(`02` の記述の要見直し点。Terraform は ALERT・FLOW とも S3)。
- OS 更新の配布元ドメインなど、`02` で未決の項目は未決のままです。

## 注意

- `01`〜`06` の README・設計書内のリンクは nirvana-lab 内の場所を指しており、このリポジトリ内では切れていることがあります(元は上記リポジトリで確認できます)。
- `道具/` の Python は Python 3.10 以降。Excel 出力には openpyxl、API 形状の確認には botocore が必要(無ければその部分は飛ばされます)。
- `07/tools/make_deck.js` の画像(`tools/kiroimg/`、スライド 23〜30 の Kiro 画面 7 枚)は、既存の pptx から取り出して同梱しました。ただしテーマ読み込み先などが元の作業環境のパスのままのため、そのままでは動かないことがあります。スライド内の Kiro 画面は公式スクリーンショットなので、公開時は利用条件を確認してください。

---

# 要点まとめ

## 1. Kiro とは

AWS の AI 開発ツール。VS Code 系(Code OSS)のエディタのほか、CLI(`kiro-cli`、Amazon Q Developer CLI の後継)・Web がある。
特徴は **仕様(Specs)から入る** こと。

| 仕組み | 内容 | Claude Code での相当 |
|---|---|---|
| Specs | 依頼から `requirements.md` → `design.md` → `tasks.md` を作り、順に実装 (`.kiro/specs/<機能>/`) | 会話で決めて `docs/` に残す |
| Steering | プロジェクトの決まりを Markdown で毎回渡す (`.kiro/steering/`) | `CLAUDE.md` |
| Hooks | 保存・作成・削除などで決まった作業を実行 (`.kiro/hooks/`) | Claude Code の hooks |
| クラウドセッション / 自律エージェント | 管理されたクラウドの隔離環境で作業 (`kiro-cli --cloud`、自律エージェントはプレビュー) | クラウドのサンドボックス |
| MCP・Powers | 外部の道具をつなぐ。Powers に CDK/CloudFormation・SAM・Terraform 向けの手引き | MCP・skills |

モード: 既定は Autopilot。AWS を触るときは **Supervised**(ファイルを変えるたびに人が確認)を推奨。

## 2. 始める条件・必要なもの

- **サインイン**: GitHub / Google / AWS Builder ID / IAM Identity Center(会社利用は IAM Identity Center が前提)
- **プラン**: 無料枠は月 50 クレジットと少ない。本格利用は有料(会社なら AWS 請求の Enterprise)
- **AWS への変更**: その PC に有効な認証情報(SSO の一時的なもの推奨)と必要最小限の IAM 権限
- **道具**: AWS CLI、CDK 2.x か Terraform(SAM なら SAM CLI)、MCP 設定(`~/.kiro/settings/mcp.json` か Powers)
- AWS の変更は ① ターミナル(`aws`・`cdk deploy`・`terraform apply`) ② AWS MCP Server(SigV4 / OAuth)の 2 通り。認証は Kiro ではなく PC 側の AWS 設定を使う

## 3. 安全のための決まり(最重要)

1. 最初は**検証用の AWS アカウント**で試す
2. Kiro に渡すのは**読み取り権限だけ**(ViewOnlyAccess / SecurityAudit + SSO 一時資格情報)。書き込みを本当に防ぐのは権限であり、Steering の文言だけに頼らない
3. 本番への `apply` は **PR → CI → 人の承認 → CI/CD**。Kiro から直接 apply しない
4. `plan` に **削除・作り直し(forces replacement)・0.0.0.0/0 の許可** が出たら止めて報告
5. AWS Budgets で費用上限アラート
6. **Kiro のクラウド隔離環境は既定で外への通信に制限がない**(公式がプロンプトインジェクション・秘密の持ち出しの危険を明記)。強い鍵を置かない
7. 機密(VPN 事前共有鍵・パスワードハッシュ・SNMP コミュニティ等)を外部 AI に渡してよいか社内ルールで確認。Kiro のデータの扱い(学習利用設定)も確認

## 4. 標準の進め方(Kiro で AWS を作るまで)

1. **準備(人)**: Kiro を入れてサインインし、Git リポジトリを開く
2. **Steering(人)**: `product.md`・`tech.md`・`structure.md` と、会社の決まり・replace で止めるルールを書く
3. **AWS 設定(人)**: MCP・Powers、読み取り用 SSO プロファイル
4. **Spec 作成(Kiro)**: requirements → design → tasks。各段階を人が承認
5. **タスク実行(Kiro)**: Supervised で
6. **plan まで(Kiro)**: fmt・validate・plan。作り直しが出たら止める
7. **反映(人)**: PR → CI の検査 → 承認 → CI/CD から apply
8. **確認(Kiro)**: describe で確かめ、設計書・パラメータシートを再生成

依頼のコツ: 「反映して」とは頼まず「IaC を直して plan まで出し、PR にして」まで。環境・ファイル・目的を具体的に、やってほしくないことと確認方法も書く。

Steering の例(`.kiro/steering/aws-change.md`):

```
- apply、aws の書き込み系コマンド(authorize-*/revoke-*/delete-* など)は実行しない
- 変更するのは terraform/ の下だけ
- plan に削除・作り直し・0.0.0.0/0 の許可があれば、そこで止めて報告する
- PR の本文には、plan の要約・影響範囲・切り戻し手順・作業後の確認コマンドを書く
```

## 5. 何が楽になり、何が残るか

- **楽になる**: IaC を書く(CDK・CloudFormation・Terraform)、調べる(AWS MCP でドキュメント・現在のリソース)、出す(AWS MCP Server の Deployment SOP、プレビュー)
- **増える**: Specs を先に作る分、最初の工程は増える(作り直しは減る)
- **人に残る**: ネットワーク構成・権限・費用の判断、plan・出来上がりの確認、承認

## 6. VPC / Direct Connect / ALB / NLB

| 部品 | Kiro に任せる | 人が決める | 注意 |
|---|---|---|---|
| VPC | CIDR・サブネット・ルート・NAT・エンドポイント・フローログ | CIDR 設計(重複)、AZ 数、NAT 数(費用) | 後から変えると作り直し。最初の設計が最重要 |
| Direct Connect | DXGW、VGW/TGW 関連付け、VIF、ルート伝搬 | 回線申込・LOA・配線・BGP の ASN/VLAN/キー、オンプレ側 BGP | 物理・契約はコード化不可。経路ミスで本番通信停止 |
| ALB | リスナー・ルール・TG・ヘルスチェック・SG・WAF | ACM 証明書、公開範囲、ルール優先順位 | DNS 検証は DNS 側作業。ルール順の間違いに注意 |
| NLB | リスナー・TG・EIP・クロスゾーン・TLS | 固定 IP、送信元 IP 保持、ヘルスチェック方式 | サブネット/EIP 変更は作り直し。送信元 IP の扱いで SG が変わる |

**DX → DXGW → VPC** は 3 段階: ①物理回線(数日〜数週間・人/事業者) ②AWS 側論理(DXGW・VIF・VGW/TGW・関連付け・伝搬、1 回の apply で数分〜数十分) ③オンプレ BGP(人)。②は①と並行して先に作れる。

| 窓口 | VIF | 向く場面 | DXGW あたり上限(既定) |
|---|---|---|---|
| VGW | private | VPC が少ない | 20(引き上げ不可) |
| TGW | transit | VPC が多い・VPC 間通信も | 6 |
| Cloud WAN コアネットワーク | — | 複数リージョンを Cloud WAN で統合 | 要確認 |

進め方の決まり: replace で止める / DX の経路(広告・受信・優先度)を design に表で書かせ、人がオンプレ設定と突き合わせる / 本番は作業時間を決めて CI/CD から / CIDR・ASN・VLAN・EIP はパラメータシートを正とする。

ALB の HTTPS は ACM 証明書が必要(同一リージョン)。順番は VPC 土台 → ACM 申請・DNS 検証 → ALB → NLB → 名前解決。待ちになるのは DNS 検証(Route 53 なら同じ apply で完結)。

## 7. ドキュメント類を Kiro で作れるか

| 文書 | 結論 |
|---|---|
| 要件定義書 | 下書きは可。`requirements.md` は機能 1 つ分(EARS 形式)で範囲が狭い。非機能要件は IPA 非機能要求グレードを Steering に入れて補う。合意の書類なのでレビュー・承認は必須 |
| 基本設計書・詳細設計書 | 作れるが出るのは開発用メモ(Markdown)。表紙・改訂履歴・値の表は補う。**値は AI に考えさせず IaC と describe の結果から機械的に起こす**。Word は pandoc、Excel は変換スクリプト |
| 作業手順書・運用手順書 | 下書き可(事前確認・手順・確認方法・切り戻し・運用)。検証環境で一度通してから本番へ |

## 8. 変更・運用まわり

- **Kiro で作ったら変更も Kiro 必須?** → 不要。普通の IaC と Markdown が Git に入るので他の道具でも変更可。ただしコンソール直変更は避け、ドリフトを定期検出し、Kiro 外で変えたら Spec・設計書も直す
- **チャットで firewall も変えられるか** → API 経由で可能(SG・NACL・Network Firewall・WAF)。直接変更は検証環境まで、本番は「IaC を直させる → plan → PR → CI → 承認 → CI/CD」
- **反映方法** → IaC の道具(`terraform apply` / 変更セット / `cdk deploy`)を本番では CI/CD が実行。aws-cli は作業前後の `describe-*` 確認用
- **AWS の状態を見られるか** → 読み取り権限で可(describe 系、CloudWatch、CloudTrail、Config、`terraform plan -refresh-only`、ドリフト検出)。秘密(Lambda 環境変数など)は読ませない
- **Kiro で AWS を変える方法(種類別)**:

| 種類 | 方法 | PR → CI/CD → 人の承認に乗るか |
|---|---|---|
| 直接変える | AWS MCP サーバー経由の API / Cloud Control API / SDK(boto3 など)/ aws-cli | 乗らない(実行したその場で変わる)。本番は読み取り(describe)だけにする |
| IaC | Terraform(OpenTofu)/ CloudFormation / AWS CDK / AWS SAM / Pulumi | 乗る。反映は CI/CD が `terraform apply` / 変更セットの実行 / `cdk deploy` で行う |
| サーバーの中 | Systems Manager(Run Command・Automation・State Manager)/ Ansible | OS・ミドルウェアの設定向け |

  「aws-cli で IaC を書く」ではない。IaC はコードで、aws-cli は作業前後の確認(describe)に使う(CloudFormation の `aws cloudformation deploy` や変更セットの実行だけは aws-cli が反映の命令)。ブラウザ自動操作でのコンソール操作は記録が残りにくく壊れやすいので避ける。
  正しい流れ: Kiro が IaC を書き plan/変更セットを出して PR → CI が検査 → 人が差分を読んで承認 → CI/CD が反映 → aws-cli の describe で確認
- **FIC・富士通(MLC)など対向側がキャリアのサービスの場合**: 対向を先につなぐ必要はなく、順番は自由(通信が流れるのはすべてそろってから)。AWS 側の DXGW・VGW/TGW・関連付けは先に作れる。BGP は L3 型ならキャリア、L2 型なら自分の拠点のルーターが張る。FIC は「Port から AWS」(L2 型に近い)と「FIC-Router から AWS」(L3 型に近い)の 2 通り。「MLC」という名前のサービスは確認できず、富士通は「クラウドコネクト for AWS Direct Connect」が見つかった。BGP の担当・冗長の範囲は各社の資料で要確認
- **別の AI による確認** → 4 段: 機械検査(validate/tflint/checkov/cfn-lint/cfn-guard)→ 別 AI で要件と plan 差分を突き合わせ → 人の承認 → 反映後の実通信確認(Reachability Analyzer・Network Access Analyzer)。AI は承認の代わりではなく確認を 1 段増やすもの

## 9. 既存 firewall → AWS Network Firewall

下書きは可。**元ルール 1 本ずつの対応表(移さないものは理由付き)** を必ず作らせて人が突き合わせる。

- ゾーン(inside/outside/DMZ)は無い → VPC・サブネットとルートテーブルで通り道を作る
- 上から順評価 → strict order を選ぶ
- NAT・IPsec VPN は Network Firewall ではできない(別途用意)
- アプリ識別・AV・URL カテゴリは一部のみ置き換え可。単純な許可は SG で足りることも多い
- ラボ検証: 模擬 IPCOM のルール 6 本 → 新ルール 8 本。確認用通信 21 本のうち 1 本が不一致(LAN→外 22/tcp、インタフェース区別が消えたため WAN 側 deny が先に一致)

## 10. 他の AWS AI ツールとの使い分け

| ツール | 用途 |
|---|---|
| **Kiro**(エディタ/CLI/Web) | 仕様から入って新しく作る(要件・設計・IaC・plan・文書下書き) |
| Amazon Q Developer | IDE 補完・コンソールでの相談。Kiro CLI が Q Developer CLI の後継(2025-11) |
| AWS Transform | 今あるもの(VMware・メインフレーム・.NET)を AWS へ移行 |
| AWS DevOps Agent | 運用・障害対応(2026-03 一般提供) |
| Amazon Bedrock(AgentCore) | 自分で AI エージェントを作る基盤 |

どれを使っても「権限は最小限・本番は人の承認と CI/CD」は共通。Direct Connect の物理・契約はどの AI もコード化できない。

## 11. サンドボックス比較(Kiro の位置づけ)

Kiro のクラウドセッションは他社(Claude Code Web・Codex・Copilot cloud agent など)と同様の使い捨て隔離環境だが、**外への通信が既定で制限なし**(他は許可制/既定オフが多い)。詳細は `08_補助資料/ai-agent-sandboxes.md`。

## 12. AWS WAF と Kiro 調査(追加資料)

`07_AWS_WAFとKiro調査/` に、別途用意された「AWS WAF と Kiro 調査」一式(スライド・設計書・Terraform サンプル・生成スクリプト)を取り込み、**設計書・画面入力サンプル・Terraform・スライドは `02` の構成に統一**しました(設計書 v1.4、スライド v1.27)。

| パス | 内容 |
|---|---|
| `07_AWS_WAFとKiro調査/docs/AWS_WAFとKiro調査.pptx` / `.pdf` | 調査スライド(43 枚) |
| `07_AWS_WAFとKiro調査/design/AWS_WAF_方式設計書_サンプル.xlsx` / `.md` | WAF 方式設計書(v1.3) |
| `07_AWS_WAFとKiro調査/design/AWS_WAF_画面一覧_入力サンプル.xlsx` | WAF 設定画面の入力サンプル |
| `07_AWS_WAFとKiro調査/terraform/` | `02` の構成の Terraform(VPC・Network Firewall・エッジルート・SG・DX・WAF。`terraform.tfvars` が `02` のパラメータシートに対応。validate 成功・オフライン plan 確認済み) |
| `07_AWS_WAFとKiro調査/tools/` | スライド生成 `make_deck.js`、設計書生成 `build_waf_design.py` |

`make_deck.js` は pptxgenjs と pptx スキル(`PPTX_SKILL` で場所を指定)が必要です。画像は `tools/kiroimg/` に同梱(スライド 23〜30 の Kiro 公式スクリーンショット。公開時は利用条件を確認)。

### WAF 設計の要点(`AWS_WAF_方式設計書_サンプル`)

- **構成**: Internet → IGW → Network Firewall → ALB(+ リージョナル Web ACL `shop-prd-webacl`)→ App → DB。既定アクションは Allow(ブロックリスト方式)
- **ルール評価順**: 10 IP reputation → 20 Core rule set → 30 Known bad inputs → 40 SQL database → 50 レート制限(2,000 回/5 分で Block)。許可 IP ルールは置かない
- **導入**: 全ルールを Count で開始し、Sampled requests とログで誤検知を確認してから Block へ。ALB では本文検査が先頭 8KB 固定のため、アップロード系パスは Core rule set の `SizeRestrictions_BODY` から範囲を限定して除外
- **WCU・料金**: 合計 約 1,127 WCU(上限 5,000、基本料金に含まれるのは 1,500 まで)。有料マネージドルールは追加時に自動購読になる
- **ログ**: CloudWatch Logs の `aws-waf-logs-shop-prd` へ出力、authorization / cookie をマスク、保持期間は要決定
- **関連付け可能**: CloudFront・ALB・API Gateway(REST)・AppSync・App Runner・Verified Access など。NLB・GWLB は不可
- **他機能との分担**: NACL/SG = L3/L4、WAF = L7、Network Firewall = L3〜L7(採用)、Shield = DDoS、Firewall Manager = 複数アカウント一元管理
- **マネージドルールの更新**: 既定の版は新版公開で自動では変わらず、切替の 1 週間前と当日に SNS 通知。IP reputation は版が無く頻繁に更新され通知対象外

### Kiro に関する追加情報(スライド 19〜42)

- **概要**: 2025-07-14 に AWS が発表したエージェント型 IDE。Code OSS 製で VS Code の設定・Open VSX 拡張と互換。Google / GitHub ログインなら AWS アカウント不要。IDE・CLI・Web がある
- **料金(2026-11 時点、公式 kiro.dev/pricing)**:

| プラン | 月額 | クレジット |
|---|---|---|
| Free | $0 | 50 |
| Pro | $20 | 1,000 |
| Pro+ | $40 | 2,000 |
| Pro Max | $100 | 5,000 |
| Power | $200 | 10,000 |
| Enterprise | $20/席(2 席〜) | 500/席(共有) |

  追加は 1 クレジット $0.04。Free はオープンウェイトモデルと Claude Sonnet 4.5 のみ
- **注意点**: 仕様駆動の重い使い方では無料枠はすぐ尽きる / Open VSX のため Microsoft 製 C# 拡張は使えない / クラウド型のため NDA 案件では懸念の声あり
- **他ツールとの違い**: Cursor・Claude Code は「依頼するとすぐ編集」、Kiro は「先に計画と仕様を固める」流れ。設計書を書いてから実装するインフラ系と相性が良さそう
- **BYOK(自分の API キー)**: 公式対応は今回の調査では確認できず(GitHub に要望 #9367・#1409)
- **他エディタとの関係**: VS Code 内では ACP(`kiro-cli acp`)とコミュニティ拡張、Visual Studio / Eclipse は Kiro CLI を併用、JetBrains は AI Assistant にカスタムエージェントとして追加
- **WAF の設定変更を Kiro に頼む流れ**、**CLI(AWS CLI)の結果を Kiro で使う方法**、**Steering・Skills・Powers の違い**(誰が・いつ書くか)、**Power の守備範囲(Aurora DSQL の例)** はスライド 33〜41 を参照
