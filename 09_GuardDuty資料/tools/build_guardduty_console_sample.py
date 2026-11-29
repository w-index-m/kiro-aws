"""GuardDuty の設定で使う画面と入力サンプル(Excel)を作る。値は 02_AWSネットワーク設計書サンプルに合わせてある。"""
import os
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "design", "AWS_GuardDuty_画面一覧_入力サンプル.xlsx")
FONT = "Meiryo UI"
LEGEND = "凡例: 青字=入力サンプル(例) / 黄色セル=実案件の値を記入。コンソールの表記は更新されることがあるため、実画面の項目名と照合してください。"

SHEETS = []


def sheet(name, title, headers, widths, rows, sample_col=None, fill_col=None):
    SHEETS.append(dict(name=name, title=title, headers=headers, widths=widths, rows=rows, sample_col=sample_col, fill_col=fill_col))


sheet("画面一覧", "GuardDuty 設定で使う画面一覧", ["No.", "画面", "目的", "主な入力項目", "備考"], [8, 46, 44, 52, 56], [
    [1, "GuardDuty コンソール > Get started / Summary", "有効化の入口。リージョンの選択", "リージョン、『All features』の選択、Enable GuardDuty", "リージョンごとの有効化。→ シート『有効化入力』"],
    [2, "Settings > Protection plans(または各プランのページ)", "保護プランのオン・オフ", "S3 Protection、Malware Protection、RDS、EKS、Lambda、Runtime Monitoring", "→ シート『保護プラン入力』"],
    [3, "Settings > Findings export options", "検出結果のS3エクスポートと更新間隔", "更新の出力間隔、S3バケット、KMSキー", "宛先は事前に作成。→ シート『エクスポート入力』"],
    [4, "Amazon EventBridge > Rules", "重大度の高い検出結果の振り分け", "イベントパターン、ターゲット(SNS)", "→ シート『通知入力』"],
    [5, "Amazon SNS > Topics", "通知先(メール・チャット連携)", "トピック名、サブスクリプション", "購読の確認メールが届く。→ シート『通知入力』"],
    [6, "Findings > Suppression rules", "誤検知の自動アーカイブ", "フィルター条件、ルール名、説明", "→ シート『抑制ルール入力』"],
    [7, "Lists(Trusted IP list / Threat list)", "信頼IP・脅威IPのリスト", "リスト名、S3上のファイルの場所、形式、Activate", "→ シート『IPリスト入力』"],
    [8, "Findings(一覧・詳細)", "検出結果の確認", "重大度、検出タイプ、リソース、詳細、アーカイブ", "重大度の高い順に確認"],
    [9, "Settings > Generate sample findings", "動作確認用のサンプル検出結果", "(ボタン)", "本物とは区別される。→ シート『サンプル検出結果』"],
    [10, "Accounts / Settings(Organizations)", "複数アカウントの集約(将来)", "委任管理者、メンバーアカウントの自動有効化", "本構成は単一アカウント想定"],
])
sheet("有効化入力", "GuardDuty 有効化の入力サンプル", ["No.", "画面/ステップ", "項目", "入力サンプル", "記入欄", "備考"], [6, 22, 36, 50, 26, 56], [
    [1, "Get started", "リージョン", "Asia Pacific (Tokyo) ap-northeast-1", "", "使わないリージョンも見る場合は他リージョンでも有効化(要決定)"],
    [2, "Get started", "有効化のしかた", "Amazon GuardDuty - All features", "", "基本の検出+保護プランが対象"],
    [3, "Welcome", "利用規約", "確認して Enable GuardDuty", "", "有効化すると基本の検出が始まる。初回は30日の無料トライアル"],
    [4, "Settings", "更新の出力間隔", "15 minutes(FIFTEEN_MINUTES)", "", "選択肢: 15 minutes / 1 hour / 6 hours"],
    [5, "Tags", "System", "shop", "", "全リソース共通タグ(02と同じ)"],
    [6, "Tags", "Env", "prd", "", ""],
    [7, "Tags", "Owner", "security-team", "", "要置換"],
    [8, "Tags", "CostCenter", "CC0000", "", "要置換"],
], sample_col=3, fill_col=4)
sheet("保護プラン入力", "保護プランの入力サンプル", ["No.", "保護プラン", "入力サンプル(02の構成)", "記入欄", "Terraform の feature 名", "備考"], [6, 34, 36, 26, 30, 62], [
    [1, "S3 Protection", "有効", "", "S3_DATA_EVENTS", "ALB・NFW・フローログの保存先S3が対象"],
    [2, "Malware Protection for EC2", "有効", "", "EBS_MALWARE_PROTECTION", "検出時にEBSのスナップショットを作って検査"],
    [3, "Malware Protection for S3", "要決定(02の構成にはアップロード用S3がない)", "", "(別機能)", "単独で使える。無料トライアル対象外"],
    [4, "RDS Protection", "要決定(DBがRDSなら有効)", "", "RDS_LOGIN_EVENTS", "02のDBがRDSかで変わる"],
    [5, "EKS Protection", "無効", "", "EKS_AUDIT_LOGS", "EKSを使わない"],
    [6, "Lambda Protection", "無効", "", "LAMBDA_NETWORK_LOGS", "Lambdaを使わない"],
    [7, "Runtime Monitoring", "無効(要件次第)", "", "RUNTIME_MONITORING", "エージェントが必要。初回の有効化では自動で有効にならない"],
], sample_col=2, fill_col=3)
sheet("エクスポート入力", "検出結果のエクスポートの入力サンプル", ["No.", "項目", "入力サンプル", "記入欄", "備考"], [6, 36, 56, 26, 66], [
    [1, "Publishing destination type", "Amazon S3 bucket", "", "検出結果の長期保存・監査用"],
    [2, "S3 bucket", "shop-prd-guardduty-findings", "", "要置換。事前に作成。GuardDutyが書き込める権限(バケットポリシー)を付ける"],
    [3, "KMS key", "既存のKMSキー(ARN)", "", "要置換。GuardDutyが使える権限(キーポリシー)を付ける"],
    [4, "更新の出力間隔", "15 minutes", "", "更新された検出結果の出力間隔"],
    [5, "保管期間", "要決定(S3のライフサイクル)", "", "GuardDuty内の保持期間は要確認"],
], sample_col=3, fill_col=4)
sheet("通知入力", "通知(EventBridge・SNS)の入力サンプル", ["No.", "画面", "項目", "入力サンプル", "記入欄", "備考"], [6, 22, 32, 62, 26, 56], [
    [1, "SNS > Create topic", "Type / Name", "Standard / shop-prd-guardduty-alerts", "", ""],
    [2, "SNS > Subscriptions", "Protocol / Endpoint", "Email / security@example.com", "", "要置換。確認メールの『Confirm subscription』が必要"],
    [3, "SNS > Access policy", "EventBridge からの発行を許可", "Principal: events.amazonaws.com / Action: sns:Publish", "", "許可しないと通知されない"],
    [4, "EventBridge > Create rule", "Name", "shop-prd-guardduty-findings", "", ""],
    [5, "EventBridge > Event pattern", "Source / Detail type", "aws.guardduty / GuardDuty Finding", "", ""],
    [6, "EventBridge > Event pattern", "severity", "numeric >= 7(High・Critical)", "", "Mediumも通知するなら >= 4"],
    [7, "EventBridge > Target", "Target", "SNS topic: shop-prd-guardduty-alerts", "", "チャット連携・Lambdaは別途"],
    [8, "EventBridge > Target > Additional settings", "Configure target input", "Input transformer(severity・type・title・account・region・time・id を 1 行の文面に)", "", "JSON ではなく読みやすい文面で届く。テンプレートの引用符に注意"],
    [9, "Amazon Q Developer in chat applications(AWS Chatbot)", "Slack / Teams / Chime のチャンネル設定", "SNS topic: shop-prd-guardduty-alerts を結びつける", "", "要決定。Slack 側の承認が要る"],
    [10, "CloudWatch > Alarms(WAF)", "通知先", "SNS topic: shop-prd-guardduty-alerts(GuardDuty と共通)", "", "WAF の BlockedRequests のアラームのアクション。OK の通知も付ける"],
], sample_col=4, fill_col=5)
sheet("抑制ルール入力", "抑制ルール(Suppression rules)の入力サンプル", ["No.", "項目", "入力サンプル", "記入欄", "備考"], [6, 32, 70, 26, 66], [
    [1, "Rule name", "shop-prd-suppress-ops-ssh", "", "命名規則 {system}-{env}-{内容}"],
    [2, "Description", "運用端末(192.168.100.0/24)からのSSH接続は想定された運用", "", "理由を必ず書く"],
    [3, "Filter: Finding type", "UnauthorizedAccess:EC2/SSHBruteForce", "", "検出タイプを指定"],
    [4, "Filter: Remote IPv4 address", "192.168.100.0/24", "", "条件は最小限に。広いと検知漏れの元"],
    [5, "見直し日", "(例)3か月後", "", "記録として残す(GuardDutyの項目ではない)"],
    [6, "作成後の挙動", "条件に合う検出結果は自動でアーカイブされ、通知されない", "", "作成前に、条件で絞った検出結果を確認する"],
], sample_col=3, fill_col=4)
sheet("IPリスト入力", "信頼IPリスト・脅威IPリストの入力サンプル", ["No.", "項目", "入力サンプル", "記入欄", "備考"], [6, 34, 66, 26, 66], [
    [1, "List type", "Trusted IP list", "", "リージョンごとに1つ(増やせない)、最大2,000件、IPv4"],
    [2, "List name", "shop-prd-trusted-ips", "", ""],
    [3, "Location", "s3://shop-prd-guardduty-lists/trusted-ips.txt", "", "要置換。S3上のファイル。GuardDutyが読める権限を付ける"],
    [4, "Format", "TXT(1行に1つのIP・CIDR)", "", "他の形式もある(要確認)"],
    [5, "Activate", "チェック", "", "Activeにしてから使われる。反映に最大5分"],
    [6, "List type", "Threat list", "", "リージョンごとに6つ(増やせない)、1つあたり最大25万件"],
    [7, "List name / Location", "shop-prd-threat-ips / s3://shop-prd-guardduty-lists/threat-ips.txt", "", "要置換。信頼と脅威の両方にあれば信頼が優先される"],
], sample_col=3, fill_col=4)
sheet("サンプル検出結果", "サンプル検出結果で動作確認", ["No.", "操作", "手順", "期待結果", "記入欄"], [6, 34, 70, 56, 26], [
    [1, "サンプルを作る", "Settings > Generate sample findings(または CLI: aws guardduty create-sample-findings --detector-id <ID>)", "サンプルの検出結果が一覧に出る(名前にサンプルと分かる印が付く)", ""],
    [2, "通知の確認", "重大度7以上のサンプルが出たとき、SNSのメールを確認する", "メールが届く", ""],
    [3, "エクスポートの確認", "S3バケットを確認する", "暗号化されたオブジェクトが出力される", ""],
    [4, "抑制ルールの確認", "条件に合うサンプルが自動アーカイブされるか確認する", "アーカイブされ、通知されない", ""],
    [5, "本物に近い検出(任意)", "公式の『専用アカウントでの検出結果のテスト』のスクリプト、または awslabs/amazon-guardduty-tester を、本番と別の専用アカウントで実行", "多数の検出結果が出る", ""],
    [6, "後片付け", "テスト用のリソース・サンプルの検出結果をアーカイブ・削除する", "", ""],
], fill_col=5)
sheet("注意事項", "設定時の注意事項", ["No.", "項目", "内容", "備考"], [6, 36, 90, 56], [
    [1, "ブロックはしない", "GuardDutyは検出するだけ。遮断はWAF・Network Firewall・SG、または自動対応で行う", ""],
    [2, "リージョン", "リージョンごとの有効化。コンソールのリージョンを確認する", "使わないリージョンも検討"],
    [3, "宛先の事前作成", "S3バケット・KMSキー・SNSトピックは先に作り、権限を付ける。宛先が無いとエクスポート・通知されない", ""],
    [4, "抑制ルール", "検出結果が見えなくなる。条件を最小限にし、理由と見直し日を記録する", ""],
    [5, "IPリスト", "信頼IPリストは1つ・2,000件、脅威IPリストは6つ・25万件(増やせない)。Activeにしてから使われる", "ファイルサイズの上限は未確認"],
    [6, "料金", "ログ量と保護プランで課金。自分のログにフィルタを掛けても減らない。導入前に見積もる", "単価は公式の料金ページで確認"],
    [7, "権限", "設定変更と参照を分ける。AIに渡すのは参照系(guardduty:Get* / List*)のみ", ""],
    [8, "データの扱い", "検出結果にはIP・インスタンスIDなどが含まれる。外部のAIに渡す前に社内ルールを確認する", ""],
])

thin = Side(style="thin", color="999999")
border = Border(left=thin, right=thin, top=thin, bottom=thin)
hfill = PatternFill("solid", fgColor="1F3864")
tfill = PatternFill("solid", fgColor="D9E2F3")
yfill = PatternFill("solid", fgColor="FFFF99")
wb = Workbook()
wb.remove(wb.active)
for sh in SHEETS:
    ws = wb.create_sheet(sh["name"])
    n = len(sh["headers"])
    ws["A1"] = sh["title"]
    ws["A1"].font = Font(name=FONT, size=14, bold=True)
    for c in range(1, n + 1):
        ws.cell(1, c).fill = tfill
    ws["A2"] = LEGEND
    ws["A2"].font = Font(name=FONT, size=9, italic=True)
    for i, h in enumerate(sh["headers"], 1):
        c = ws.cell(3, i, h)
        c.font = Font(name=FONT, bold=True, color="FFFFFF", size=10)
        c.fill, c.border = hfill, border
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    for r, row in enumerate(sh["rows"], 4):
        for i, v in enumerate(row, 1):
            c = ws.cell(r, i, v)
            is_sample = sh["sample_col"] == i
            c.font = Font(name=FONT, size=10, color="0000FF" if is_sample else "000000")
            c.border = border
            c.alignment = Alignment(vertical="top", wrap_text=True, horizontal="center" if i == 1 else None)
            if sh["fill_col"] == i:
                c.fill = yfill
    for i, w in enumerate(sh["widths"], 1):
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.freeze_panes = "A4"
    ws.sheet_view.showGridLines = False
wb.save(OUT)
print("ok", [s["name"] for s in SHEETS])
