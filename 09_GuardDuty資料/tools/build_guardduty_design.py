"""GuardDuty 方式設計書(サンプル)を Markdown と Excel で作る。値は 02_AWSネットワーク設計書サンプルに合わせてある。"""
import os
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(HERE, "..", "design", "AWS_GuardDuty_方式設計書_サンプル")
TITLE = "Amazon GuardDuty 方式設計書(サンプル)"
FONT = "Meiryo UI"

S = []
S.append(dict(name="改版履歴", title="改版履歴・文書情報", headers=["項目", "内容"], widths=[22, 100], rows=[
    ["文書名", "Amazon GuardDuty 方式設計書"],
    ["システム名", "サンプル商事 EC サイト 本番環境(02_AWSネットワーク設計書サンプルと同一の構成)"],
    ["版数", "1.0"],
    ["作成日", "2026-11-28"],
    ["対象範囲", "GuardDuty の有効化範囲(保護プラン)、検出結果の保存・通知、運用、試験項目。02 の VPC・ALB・NAT・Network Firewall・WAF・DX の防御を『検知』の面で補う"],
    ["関連文書", "02_AWSネットワーク設計書サンプル(出力/basic-design.md)、07_AWS_WAFとKiro調査(WAF 設計)"],
    ["注記", "本書の値はすべてサンプルです。料金・保護プラン・検出タイプは変わるため、導入前に公式ドキュメントと料金ページで確認してください。調査は 2026-11 時点の検索結果による(公式ページを直接は開けていない)。"],
]))
S.append(dict(name="方式設計", title="方式設計", headers=["No.", "区分", "項目", "設計方針", "設計内容", "根拠・備考"], widths=[6, 12, 20, 36, 74, 40], rows=[
    [1, "全体", "目的", "予防の防御(WAF・Network Firewall・SG)をすり抜けた不審な動きを検知する", "GuardDuty は、CloudTrail・VPC フローログ・DNS ログなどを継続的に分析して脅威を検出するマネージドサービス。ブロックはせず、検出結果(Finding)を出す。", "予防: WAF / NFW / SG、検知: GuardDuty、の役割分担"],
    [2, "全体", "対象", "本番アカウント・ap-northeast-1 を対象にする", "02 の shop-prd 環境(VPC 10.20.0.0/16)と、同じアカウントの IAM・S3 を対象にする。GuardDuty はリージョンごとの有効化なので、使わないリージョンの不正利用も見たい場合は他リージョンでも有効化を検討する(要決定)。", "リージョン単位のサービス"],
    [3, "有効化", "基本の検出", "Detector を作成して有効化する", "CloudTrail 管理イベント・VPC フローログ・DNS ログを GuardDuty が独自に取得・分析する(利用者側でフローログや DNS ログを有効にしておく必要はない)。02 のフローログ設定とは独立。", "ログのフィルタ設定は GuardDuty の処理対象・課金に影響しない"],
    [4, "有効化", "保護プラン", "使うサービスに合わせて保護プランを選ぶ", "S3 Protection: 有効(02 は S3 に ALB・NFW・フローログを保存)。Malware Protection for EC2: 有効(アプリサーバーが EC2)。RDS Protection: 要決定(02 の DB が RDS かで変わる)。EKS / Lambda: 使わないので無効。Runtime Monitoring: 要件次第(エージェントが要り、初期設定では自動で有効にならない)。詳細は『保護プラン』シート。", "初めて有効化すると、ランタイム監視以外は自動で有効になる"],
    [5, "保存", "検出結果の保存", "S3 へエクスポートする(KMS で暗号化)", "検出結果は GuardDuty の中に 90 日間保持される(要確認)。長期保存・監査用に S3 バケット shop-prd-guardduty-findings へエクスポートする。エクスポート先は事前に作成し、GuardDuty が書き込める権限と KMS キーの利用権限を付ける。", "エクスポート先が無いと出力されない"],
    [6, "通知", "通知経路", "重大度の高い検出結果を EventBridge → SNS で通知する", "検出結果は既定で EventBridge に送られる。重大度 7 以上(High)を EventBridge ルールで拾い、SNS トピック shop-prd-guardduty-alerts からメール(またはチャット連携)へ通知する。重大度の目安は Low 1.0〜3.9 / Medium 4.0〜6.9 / High 7.0〜8.9(攻撃の連なりの検出結果は Critical)。", "重大度の区分は公式で要確認"],
    [7, "通知", "更新間隔", "更新の通知間隔は 15 分とする", "検出結果が更新されたときの EventBridge・S3 への出力間隔は FIFTEEN_MINUTES / ONE_HOUR / SIX_HOURS から選べる。新規の検出結果はすぐ出る。", "コストは変わらない(要確認)"],
    [8, "運用", "対応フロー", "検出 → 内容の確認 → 影響の判断 → 対処 → 記録", "担当が検出結果を確認し、誤検知か実害かを判断する。実害なら該当リソースを隔離(SG の変更・インスタンスの停止・キーの失効など)する。隔離や変更は IaC の変更として PR → CI → 承認で行うのが基本だが、緊急時は手動対処を許し、後で IaC に反映する。", "02 の変更フローと同じ考え方"],
    [9, "運用", "抑制ルール", "誤検知は抑制ルールで自動アーカイブする", "既知の運用(例: 運用端末 192.168.100.0/24 からの SSH、社内のスキャナー)は、条件を絞った抑制ルールで自動アーカイブする。抑制ルールは検出結果を見えなくするため、条件を最小限にし、作成者・理由・見直し日を記録する。", "抑制の入れすぎは検知漏れの元"],
    [10, "運用", "信頼 IP・脅威 IP リスト", "必要に応じて IP リストを使う", "信頼 IP リスト(その IP を検出の対象から外す)は自社の固定 IP のみ。リージョンごとに 1 つ(増やせない)・最大 2,000 件・IPv4。脅威 IP リストは独自の悪性 IP を追加する。リージョンごとに 6 つ(増やせない)・1 つあたり最大 25 万件。信頼と脅威の両方にあれば信頼が優先される。いずれも S3 上のファイルで管理し、Active にしてから使われる(反映に最大 5 分)。ドメイン名・プライベート IP・IPv6 を信頼リストに入れても検出は止まらない。", "リストの更新は変更管理の対象。ファイルサイズの上限は未確認"],
    [11, "料金", "料金の考え方", "分析するログの量で課金される", "基本の検出は、VPC フローログ・DNS ログの分析量(GB 単位の段階料金)と CloudTrail イベント数に応じて課金される。保護プランごとに別料金。初めて有効化するアカウントには 30 日の無料トライアル(基本の検出・S3・EKS 保護が対象。Malware Protection for S3 は対象外)がある。ログの量は NAT・ALB の通信量に比例するため、導入前に Cost Explorer で見積もる。", "単価は公式の料金ページで確認(2020 年の価格改定の例: 米国東部で最初の 500GB が $1.00/GB)"],
    [12, "連携", "他サービスとの関係", "検知系は役割で分ける", "Security Hub: 検出結果の集約。Detective: 検出結果の調査。Inspector: 脆弱性スキャン。Macie: S3 の機密データ検出。Firewall Manager: 複数アカウントの一元管理。いずれも GuardDuty の代替ではない。本書は GuardDuty のみを対象とし、他は別途検討する。", "07 の『セキュリティサービス一覧』と同じ整理"],
    [13, "連携", "Network Firewall・WAF との関係", "予防のログと検知を突き合わせる", "NFW の ALERT・FLOW ログと GuardDuty の検出結果(例: 不審な外部 IP への通信)を、時刻と IP で突き合わせて調べる。GuardDuty はブロックしないので、悪性 IP が確定したら NFW のルール(drop)や WAF の IP ルールとして IaC で追加する。", "検知 → 予防への反映は人が判断"],
    [14, "権限", "権限の分離", "有効化・設定変更と、参照を分ける", "GuardDuty の設定変更(detector の無効化・抑制ルール・エクスポート先の変更)の権限と、検出結果の参照権限を分ける。Kiro など AI に渡すのは参照系(guardduty:Get* / List*)のみ。検出結果には IP・インスタンス ID などが含まれ、外部の AI に渡す場合は社内ルールで確認する。", "02 の『Kiro に渡す権限は読み取り用』と同じ"],
    [15, "構成管理", "Terraform", "Terraform で管理する", "../terraform/ に detector・保護プラン・S3 エクスポート・EventBridge ルール・SNS を定義。値は『パラメータシート』と一致させる。", "validate・オフライン plan 確認済み"],
    [16, "複数アカウント", "将来の拡張", "複数アカウントになったら委任管理者で集約する", "AWS Organizations で委任管理者アカウントを決め、メンバーアカウントの検出結果を集約する。検出結果のエクスポートは委任管理者から、ログ用アカウントの S3 へ集める構成が考えられる。", "本構成は単一アカウント想定"],
    [17, "検知", "Extended Threat Detection", "攻撃の連なり(Attack Sequence)の検出結果を最優先で扱う", "複数のサービス・データソースにまたがる不審な動きを関連づけ、攻撃の連なりとして 1 つの検出結果(重大度 Critical)にまとめる機能。すべての GuardDuty アカウントで有効で、追加料金は無い。検出の網羅性は、有効にした保護プランの範囲による(S3・EC2 マルウェアなどを有効にするほど広がる)。EC2・ECS 向けの検出(AttackSequence:EC2/CompromisedInstanceGroup など)は 2025-12 に追加された。Critical は通知の対象(『通知する重大度 7 以上』に含まれる)とし、受けたら最優先で対応する。", "AWS の発表・ドキュメント(2024-12、2025-12)。対象範囲・検出名は公式で要確認"],
    [18, "試験", "検出結果のテスト", "サンプル検出結果と、専用アカウントでの検出テストを使い分ける", "動作確認(通知・保存・抑制)にはサンプル検出結果(create-sample-findings)を使う。本物に近い検出を試すときは、公式の『専用アカウントでの検出結果のテスト』のスクリプト(100 件超の検出結果を生成)や GitHub の awslabs/amazon-guardduty-tester(CDK で構築)を、本番と別の専用アカウントで使う。テストは自社の環境で、事前に関係者の承認を得て行う。", "AWS GuardDuty Docs、AWS Security Blog(Testing and evaluating GuardDuty detections)"],
    [19, "自動対応", "自動対応の範囲", "通知・情報の補強は自動、遮断・隔離は人が承認する", "検出結果 → EventBridge → Lambda・Step Functions で、通知・チケット作成・情報の補強は自動にしてよい。遮断・隔離は、影響の小さい決まった型だけ自動にし、本番の通信を止めうるものは人が承認する。GuardDuty 自体は遮断しない。参考: GitHub の aws-samples/amazon-guardduty-automated-response-sample。", "AWS Well-Architected SEC04-BP03、AWS GuardDuty Docs(EventBridge)"],
    [20, "通知", "通知先の設計(GuardDuty と WAF の集約)", "SNS トピックを集約点にし、重大度で振り分ける", "SNS トピック shop-prd-guardduty-alerts を GuardDuty と WAF で共通にする(WAF のアラームの通知先 waf_alert_topic_arn に同じトピックを指定)。購読はメール(必須)とチャット(AWS Chatbot = 現 Amazon Q Developer in chat applications。Slack・Teams・Chime)。夜間の呼び出しが要るときは Lambda で PagerDuty などへ。重大度の振り分けの目安: Critical = メール + チャット + 呼び出し、High = メール + チャット、Medium = チャット(または日次)、Low = 通知しない(S3 に蓄積)。通知文は EventBridge の入力トランスフォーマーで 1 行に整形する。同じ検出結果の更新でもイベントが出るため、重なるときは Lambda で ID ごとに整理するか更新間隔を長くする。", "10_検知の通知(GuardDutyとWAF)。AWS GuardDuty Docs(EventBridge)、AWS Security Blog(Security Hub と AWS Chatbot)"],
]))
S.append(dict(name="保護プラン", title="保護プランの採否", headers=["保護プラン", "何を見るか", "02 の構成での採否", "Terraform の feature 名", "備考"], widths=[28, 60, 36, 28, 50], rows=[
    ["基本の脅威検出", "CloudTrail 管理イベント・VPC フローログ・DNS ログ", "採用(常に有効)", "(Detector)", "30 日の無料トライアルあり(初回のみ)"],
    ["S3 Protection", "S3 のデータイベント(CloudTrail)から、データの持ち出し・破壊の試みを検出", "採用", "S3_DATA_EVENTS", "ALB・NFW・フローログの保存先 S3 が対象"],
    ["Malware Protection for EC2", "EC2 にアタッチされた EBS ボリュームのマルウェア検査", "採用", "EBS_MALWARE_PROTECTION", "検出時に検査が走る(スナップショットを作って検査)"],
    ["Malware Protection for S3", "S3 に新しくアップロードされたオブジェクトの検査", "要決定", "(別機能)", "GuardDuty 本体を有効にしなくても単独で使える。無料トライアル対象外"],
    ["RDS Protection", "Aurora・RDS のログインの挙動から、不正アクセスを検出", "要決定", "RDS_LOGIN_EVENTS", "02 の DB が RDS かで変わる"],
    ["EKS Protection", "EKS の Kubernetes 監査ログを分析", "不採用", "EKS_AUDIT_LOGS", "EKS を使わない"],
    ["Lambda Protection", "Lambda 関数のネットワーク活動(マイニング・悪性サーバーへの接続など)", "不採用", "LAMBDA_NETWORK_LOGS", "Lambda を使わない"],
    ["Runtime Monitoring", "EKS・EC2・ECS(Fargate 含む)の OS レベルのイベント", "要件次第", "RUNTIME_MONITORING", "エージェントが要る。初回の有効化では自動で有効にならない唯一のプラン"],
]))
S.append(dict(name="検出例", title="検出タイプの例と、02 の構成での見どころ", headers=["見どころ", "検出タイプの例(要確認)", "02 の構成との関係", "初動の例"], widths=[28, 60, 56, 56], rows=[
    ["SSH の総当たり", "UnauthorizedAccess:EC2/SSHBruteForce", "アプリの 22 番は運用端末 192.168.100.0/24 のみ許可。想定外の送信元なら NFW・SG の穴を疑う", "NFW の ALERT・FLOW と SG を確認"],
    ["マイニング・不審な DNS", "CryptoCurrency:EC2/BitcoinTool.B!DNS、Trojan:EC2/DNSDataExfiltration", "アプリの外向き通信は NFW のドメイン許可リストで絞る。許可外ドメインの名前解決が出たら許可リストの漏れ・侵害を疑う", "該当インスタンスの隔離、NFW ログの確認"],
    ["C&C への通信", "Backdoor:EC2/C&CActivity.B!DNS", "NAT の EIP からの通信が出る。許可ドメインの一覧にない宛先は止まるはず", "宛先 IP を NFW の drop ルールに追加(IaC)"],
    ["ポートスキャン", "Recon:EC2/PortProbeUnprotectedPort", "アプリ・DB にパブリック IP は付けない設計。出たら設計と実態のずれ", "SG・ルートテーブルの確認"],
    ["認証情報の持ち出し", "UnauthorizedAccess:IAMUser/InstanceCredentialExfiltration.OutsideAWS", "EC2 のロールの一時認証情報が AWS の外で使われた", "ロールのセッション失効、CloudTrail の確認"],
    ["S3 の公開・設定変更", "Policy:S3/BucketBlockPublicAccessDisabled など", "ログ保存用 S3 が公開されていないか", "バケット設定の確認・IaC との差分確認"],
    ["オンプレ側の不審な通信", "(VPC フローログに出る範囲で検出)", "DX 経由の通信は VGW・NFW を通る。DX 上の通信も VPC のフローログに出る範囲で分析される", "NFW の FLOW と突き合わせる"],
]))
S.append(dict(name="セキュリティ機能比較", title="検知・予防サービスの比較(GuardDuty / Inspector / Macie / WAF / Network Firewall)", headers=["項目", "GuardDuty", "Inspector", "Macie", "AWS WAF", "Network Firewall"], widths=[22, 38, 34, 30, 30, 32], rows=[
    ["役割", "脅威の検知", "脆弱性の検出", "機密データの検出", "L7の予防(遮断)", "VPCの出入りの予防(遮断)"],
    ["見るもの", "CloudTrail・VPCフローログ・DNSログなどの挙動", "EC2・ECRイメージ・Lambdaの脆弱性(CVE)とネットワーク露出", "S3内の機密データ", "HTTP/HTTPSリクエスト", "IP・ポート・ドメイン・IPS"],
    ["動作", "検出結果を出す(ブロックしない)", "検出結果を出す", "検出結果を出す", "許可・ブロック・カウント・CAPTCHA・Challenge", "許可・破棄・アラート"],
    ["適用単位", "アカウント・リージョン", "アカウント・リージョン", "アカウント・リージョン", "ALB・CloudFrontなどに関連付け", "VPC(ルーティング経由)"],
    ["エージェント", "不要(Runtime Monitoringのみ必要)", "EC2はSSMエージェントなど(要確認)", "不要", "不要", "不要"],
    ["通知・連携", "EventBridge・S3・Security Hub", "EventBridge・Security Hub", "EventBridge・Security Hub", "CloudWatch・ログ", "CloudWatch Logs・S3・Firehose"],
    ["本構成での採否", "採用(本書)", "本書の対象外", "本書の対象外", "採用(07)", "採用(02)"],
]))
S.append(dict(name="試験観点チェック", title="試験で問われやすい観点と、本設計での反映状況", headers=["No.", "観点", "内容", "本設計での反映箇所", "状態", "根拠の種類"], widths=[6, 30, 62, 30, 28, 34], rows=[
    [1, "GuardDutyの役割", "脅威検知サービス。検出するだけで、ブロックはしない。遮断はWAF・NFW・SG、または自動対応で行う", "方式設計 No.1", "反映済み", "AWS GuardDuty Docs、AWS SCS対策資料"],
    [2, "データソース", "CloudTrail・VPCフローログ・DNSログ。利用者がログを有効にしておく必要はない", "方式設計 No.3", "反映済み", "AWS GuardDuty Docs"],
    [3, "保護プラン", "S3・EKS・Runtime・Malware・RDS・Lambda。初回はランタイム監視以外が自動で有効", "方式設計 No.4 / 保護プラン", "反映済み", "AWS GuardDuty Docs、AWS Security Blog"],
    [4, "通知と自動対応", "検出結果はEventBridgeへ。ルールでSNS・Lambdaへ振り分け、自動対応を組む", "方式設計 No.6, 19", "反映済み", "AWS GuardDuty Docs、AWS Well-Architected"],
    [5, "検出結果の保存", "GuardDuty内で一定期間保持。長期保存はS3へエクスポート(KMSで暗号化、宛先は事前に作成)", "方式設計 No.5", "反映済み(保持期間は要確認)", "AWS GuardDuty Docs"],
    [6, "抑制ルール・IPリスト", "誤検知は抑制ルールでアーカイブ。信頼IP(1つ)・脅威IP(6つ)のリスト", "方式設計 No.9, 10", "反映済み", "AWS GuardDuty Docs、AWS Knowledge Center"],
    [7, "複数アカウント", "Organizationsの委任管理者で集約", "方式設計 No.16", "記載のみ(単一アカウント想定)", "AWS GuardDuty Docs"],
    [8, "他サービスとの違い", "Inspector(脆弱性)、Macie(機密データ)、Detective(調査)、Security Hub(集約)、Firewall Manager(一元管理)", "方式設計 No.12 / セキュリティ機能比較", "反映済み", "AWS SCS対策資料"],
    [9, "Extended Threat Detection", "攻撃の連なりをCriticalで検出。全アカウントで有効、追加料金なし", "方式設計 No.17", "反映済み", "AWS GuardDuty Docs、AWS What's New"],
    [10, "料金", "ログ量と保護プランで課金。30日の無料トライアル。自分のログのフィルタでは減らない", "方式設計 No.11", "反映済み(単価は要確認)", "AWS GuardDuty Docs"],
    [11, "検出結果のテスト", "サンプル検出結果、専用アカウントでのテストスクリプト", "方式設計 No.18 / 試験項目", "反映済み", "AWS GuardDuty Docs"],
    [12, "権限の分離", "設定変更と参照の権限を分ける。AIには参照系のみ", "方式設計 No.14", "反映済み", "02・07と同じ方針"],
]))
S.append(dict(name="参考リポジトリ", title="GitHub上の参考リポジトリ(GuardDuty関連)", headers=["No.", "リポジトリ", "概要", "用途・注意"], widths=[6, 62, 66, 66], rows=[
    [1, "https://github.com/awslabs/amazon-guardduty-tester", "GuardDutyの検出結果を生成して評価するためのテスト環境(CDKで構築)。Apache-2.0", "検出のテスト。必ず本番と別の専用アカウントで使う。更新状況は要確認"],
    [2, "https://github.com/aws-samples/amazon-guardduty-automated-response-sample", "GuardDutyの検出結果に対する自動対応のサンプル", "自動対応の設計の参考。導入前に展開内容と権限を確認する"],
    ["注", "共通の注意", "検索結果で確認できたもののみ。同名の個人のフォークがあるが、保守状況は未確認。『hands-on workshop』のリポジトリは確認できなかった", "利用前にライセンスとコードを確認する"],
]))

S.append(dict(name="P_Detector", title="パラメータシート:Detector・保護プラン", headers=["No.", "項目", "設定値", "備考"], widths=[6, 40, 56, 52], rows=[
    [1, "Detector", "有効(ap-northeast-1)", "Terraform: aws_guardduty_detector"],
    [2, "finding_publishing_frequency", "FIFTEEN_MINUTES", "FIFTEEN_MINUTES / ONE_HOUR / SIX_HOURS"],
    [3, "S3_DATA_EVENTS", "ENABLED", "S3 Protection"],
    [4, "EBS_MALWARE_PROTECTION", "ENABLED", "EC2 のマルウェア検査"],
    [5, "RDS_LOGIN_EVENTS", "DISABLED(要決定)", "02 の DB が RDS なら ENABLED"],
    [6, "EKS_AUDIT_LOGS", "DISABLED", ""],
    [7, "LAMBDA_NETWORK_LOGS", "DISABLED", ""],
    [8, "RUNTIME_MONITORING", "DISABLED(要件次第)", "エージェントの導入が必要"],
    [9, "Tags", "System=shop / Env=prd / Owner=security-team / CostCenter=CC0000", "Owner、CostCenter は要置換"],
]))
S.append(dict(name="P_保存・通知", title="パラメータシート:検出結果の保存・通知", headers=["No.", "項目", "設定値", "備考"], widths=[6, 40, 56, 52], rows=[
    [1, "エクスポート先(S3)", "shop-prd-guardduty-findings", "要置換。既存バケット。GuardDuty の書き込みを許可"],
    [2, "暗号化(KMS)", "既存の KMS キー", "要置換。GuardDuty の利用を許可"],
    [3, "EventBridge ルール", "shop-prd-guardduty-findings", "source=aws.guardduty / detail-type=GuardDuty Finding / severity >= 7。ターゲットに入力トランスフォーマー(1 行の文面)"],
    [4, "SNS トピック", "shop-prd-guardduty-alerts", "メール購読(alert_emails)。チャット連携は別途"],
    [5, "通知する重大度", "7 以上(High・Critical)", "Medium も通知したい場合は 4"],
    [6, "チャット連携", "AWS Chatbot(Amazon Q Developer in chat applications)のチャンネル設定に SNS トピックを結びつける", "Slack・Teams・Chime。Slack 側の承認が必要。要決定"],
    [7, "WAF との集約", "WAF のアラームの通知先(07 の waf_alert_topic_arn)に同じ SNS トピックを指定", "GuardDuty と WAF の通知を 1 か所に集める"],
]))
S.append(dict(name="試験項目", title="動作確認(試験項目)", headers=["No.", "項目", "手順", "期待結果", "結果"], widths=[6, 30, 64, 52, 20], blank_last=True, rows=[
    [1, "有効化の確認", "コンソールまたは list-detectors で detector が有効か確認する", "detector が 1 つ、有効", ""],
    [2, "保護プランの確認", "各プランの状態を確認する(get-detector)", "『P_Detector』のとおり", ""],
    [3, "サンプル検出結果", "create-sample-findings で、サンプルの検出結果を作る", "サンプルが一覧に出る(本物の検出結果とは区別される)", ""],
    [4, "通知", "重大度 7 以上のサンプルが出たとき、SNS からメールが届くか確認する", "メールが届く", ""],
    [5, "S3 エクスポート", "エクスポート先 S3 に検出結果が出力されるか確認する", "暗号化されたオブジェクトが出力される", ""],
    [6, "抑制ルール", "抑制ルールの条件に合うサンプルが自動アーカイブされるか確認する", "アーカイブされ、通知されない", ""],
    [7, "権限", "参照専用の役割で、設定変更(detector の無効化など)ができないことを確認する", "AccessDenied", ""],
]))
S.append(dict(name="参考資料", title="参考資料(AWS の公式ページ・サミット等。2026-11 の検索結果)", headers=["区分", "資料", "URL", "メモ"], widths=[18, 52, 70, 56], rows=[
    ["公式ドキュメント", "What is Amazon GuardDuty?(ユーザーガイド)", "https://docs.aws.amazon.com/guardduty/latest/ug/what-is-guardduty.html", "日本語: docs.aws.amazon.com/ja_jp/guardduty/latest/ug/what-is-guardduty.html"],
    ["公式ドキュメント", "Protection plans overview(保護プラン)", "https://docs.aws.amazon.com/guardduty/latest/ug/protection-plans-overview.html", ""],
    ["公式ドキュメント", "Extended Threat Detection", "https://docs.aws.amazon.com/guardduty/latest/ug/guardduty-extended-threat-detection.html", "攻撃の連なりの検出。追加料金なし"],
    ["公式ドキュメント", "Pricing in GuardDuty / Estimating usage cost", "https://docs.aws.amazon.com/guardduty/latest/ug/monitoring_costs.html", "料金の見積もり。単価は料金ページで確認"],
    ["公式ドキュメント", "Exporting findings to Amazon S3", "https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_exportfindings.html", "エクスポート先・KMS の権限"],
    ["公式ページ", "Amazon GuardDuty(料金・FAQ・機能)", "https://aws.amazon.com/guardduty/", "pricing / faqs / features / resources の各ページがある"],
    ["AWS ブログ(日本語)", "GuardDuty タグの記事一覧", "https://aws.amazon.com/jp/blogs/news/tag/amazon-guardduty", "新機能・事例の最新はここが確実"],
    ["AWS Security Blog", "Navigating GuardDuty protection plans and extended threat detection", "https://aws.amazon.com/blogs/security/navigating-amazon-guardduty-protection-plans-and-extended-threat-detection", "ワークロード別の保護プランの組み合わせ"],
    ["AWS Security Blog", "GuardDuty Extended Threat Detection: five new indicators", "https://aws.amazon.com/blogs/security/guardduty-extended-threat-detection-has-added-five-new-indicators-to-surface-attack-sequences/", ""],
    ["AWS Security Blog", "Detecting multi-stage attacks on AWS: cross-service signal correlation", "https://aws.amazon.com/blogs/security/detecting-multi-stage-attacks-on-aws-a-guide-to-cross-service-signal-correlation/", ""],
    ["AWS News Blog", "GuardDuty adds Extended Threat Detection for Amazon EC2 and Amazon ECS", "https://aws.amazon.com/blogs/aws/amazon-guardduty-adds-extended-threat-detection-for-amazon-ec2-and-amazon-ecs", "2025-12。EC2 の攻撃の連なり"],
    ["AWS サミット", "AWS Summit Japan 2024「AWS GuardDuty によるサイバーハイジーンの実現」(日立システムズ)", "https://dev.classmethod.jp/articles/saichan-awssummit2024-ap06/", "Classmethod によるレポート記事。資料の原本は Summit の資料公開ページで確認"],
    ["AWS サミット", "AWS 環境における脅威検知と対応(AWS Summit Tokyo 2019)", "https://dev.classmethod.jp/articles/aws-summit-tokyo-201906121300-a", "レポート記事。古い"],
    ["AWS サミット", "Amazon GuardDuty の概説(AWS Summit Tokyo 2018)", "https://dev.classmethod.jp/articles/aws-summit-tokyo-2018-guard-duty/", "レポート記事。古い"],
    ["Black Belt", "AWS Black Belt Online Seminar: Amazon GuardDuty(2018-05-09)", "https://pages.awscloud.com/rs/112-TZM-766/images/20180509_AWS-BlackBelt_Amazon-GuardDuty.pdf", "最新版は検索では見つからなかった。2018 年時点の内容で、機能・料金は古い"],
    ["注記", "2025・2026 年の AWS Summit Japan の GuardDuty セッション資料", "(検索では見つからなかった)", "Summit 公式サイトのセッション一覧・資料公開ページと、AWS Japan ブログで確認する"],
]))

S.append(dict(name="未決事項", title="未決事項・要確認", headers=["No.", "項目", "内容"], widths=[6, 40, 100], rows=[
    [1, "RDS Protection", "02 の DB が RDS・Aurora かを決める。RDS なら有効にする"],
    [2, "Runtime Monitoring", "エージェントの導入・運用コストと得られる検知の範囲を見て決める"],
    [3, "Malware Protection for S3", "アップロードを受ける S3 があるか(02 の構成には無い)。必要なら別途検討"],
    [4, "他リージョン", "使わないリージョンでも有効化するか"],
    [5, "検出結果の保持・エクスポート", "GuardDuty 内の保持期間(90 日とされる)と S3 の保管期間を決める"],
    [6, "通知先", "メールのみか、チャット連携・インシデント管理ツールに流すか。夜間・休日の受け手"],
    [7, "料金", "VPC フローログ・DNS ログの量から月額を見積もる(公式の料金ページと Cost Explorer)"],
    [8, "複数アカウント", "将来 Organizations 配下になる場合の委任管理者・集約先"],
]))

thin = Side(style="thin", color="999999")
border = Border(left=thin, right=thin, top=thin, bottom=thin)
hfill = PatternFill("solid", fgColor="1F3864")
tfill = PatternFill("solid", fgColor="D9E2F3")
yfill = PatternFill("solid", fgColor="FFFF99")
wb = Workbook()
wb.remove(wb.active)
for s in S:
    ws = wb.create_sheet(s["name"])
    n = len(s["headers"])
    ws["A1"] = s["title"]
    ws["A1"].font = Font(name=FONT, size=14, bold=True)
    for c in range(1, n + 1):
        ws.cell(1, c).fill = tfill
    for i, h in enumerate(s["headers"], 1):
        c = ws.cell(3, i, h)
        c.font = Font(name=FONT, bold=True, color="FFFFFF", size=10)
        c.fill, c.border = hfill, border
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    for r, row in enumerate(s["rows"], 4):
        for i, v in enumerate(row, 1):
            c = ws.cell(r, i, v)
            c.font = Font(name=FONT, size=10)
            c.border = border
            c.alignment = Alignment(vertical="top", wrap_text=True, horizontal="center" if i == 1 and isinstance(v, int) else None)
            if s.get("blank_last") and i == n:
                c.fill = yfill
    for i, w in enumerate(s["widths"], 1):
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.freeze_panes = "A4"
    ws.sheet_view.showGridLines = False
wb.save(BASE + ".xlsx")


def esc(v):
    return str(v).replace("|", "\\|").replace("\n", "<br>")


md = [f"# {TITLE}", "", "> 本書の値はすべてサンプルです。実案件の値に置き換えてください。", ""]
for s in S:
    md += [f"## {s['title']}", "", "| " + " | ".join(s["headers"]) + " |", "|" + "|".join(["---"] * len(s["headers"])) + "|"]
    md += ["| " + " | ".join(esc(v) for v in r) + " |" for r in s["rows"]]
    md.append("")
open(BASE + ".md", "w", encoding="utf-8").write("\n".join(md))
print("ok", [s["name"] for s in S])
