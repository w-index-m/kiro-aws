const pptxgen = require("pptxgenjs");
const fs = require("fs");
const path = require("path");
// pptx スキルのディレクトリ(環境変数 PPTX_SKILL で指定。無ければ ~/.claude/skills/synced/*/pptx を探す)
function findSkill() {
  if (process.env.PPTX_SKILL) return process.env.PPTX_SKILL;
  const base = path.join(process.env.HOME || "/root", ".claude/skills/synced");
  for (const d of fs.existsSync(base) ? fs.readdirSync(base) : []) {
    const p = path.join(base, d, "pptx");
    if (fs.existsSync(path.join(p, "scripts/apply_theme.js"))) return p;
  }
  throw new Error("pptx skill が見つかりません。PPTX_SKILL にそのディレクトリを指定してください");
}
const SKILL = findSkill();
const { applyTheme } = require(SKILL + "/scripts/apply_theme.js");

const THEME = {
  name: "Terraform Deploy",
  headFontFace: "Meiryo",
  bodyFontFace: "Meiryo",
  colors: {
    dk1: "1B2A41", lt1: "FFFFFF", dk2: "324A5F", lt2: "F2F4F7",
    accent1: "F28C28", accent2: "2E7D5B", accent3: "C0392B",
    accent4: "5B7C99", accent5: "8A9BAE", accent6: "E8B04A",
    hlink: "F28C28", folHlink: "5B7C99",
  },
};
const OUT = process.env.DECK_OUT || path.join(__dirname, "..", "docs", "Terraform投入手順.pptx");

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.33 x 7.5
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = "Terraform投入手順";
pres.author = "Claude";
const C = pres.SchemeColor;
const S = pres.ShapeType;
const FOOT = "Terraform投入手順 v1.0";

// ---------------------------------------------------------------- layouts
pres.defineSlideMaster({
  title: "TITLE",
  background: { color: C.text1 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.8, y: 2.0, w: 11.7, h: 1.7, fontSize: 44, bold: true, color: C.background1, align: "left", valign: "bottom" }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: 0.8, y: 3.95, w: 11.7, h: 1.2, fontSize: 20, color: C.accent6, align: "left", valign: "top" }, text: "" } },
  ],
});
pres.defineSlideMaster({
  title: "CONTENT",
  background: { color: C.background1 },
  slideNumber: { x: 12.2, y: 7.0, w: 0.6, h: 0.3, fontSize: 10, color: C.text2 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.35, w: 12.13, h: 0.9, fontSize: 36, bold: true, color: C.text1, align: "left", valign: "middle" }, text: "" } },
    { text: { text: FOOT, options: { x: 0.6, y: 7.0, w: 8, h: 0.3, fontSize: 10, color: C.text2, margin: 0 } } },
  ],
});
pres.defineSlideMaster({
  title: "CLOSING",
  background: { color: C.text1 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.35, w: 12.13, h: 0.9, fontSize: 36, bold: true, color: C.background1, align: "left", valign: "middle" }, text: "" } },
  ],
});

// ---------------------------------------------------------------- helpers
function card(s, x, y, w, h, name, fill) {
  s.addShape(S.roundRect, { x, y, w, h, fill: { color: fill || C.background2 }, line: { color: fill || C.background2, width: 0 }, rectRadius: 0.1, objectName: name });
}
function num(s, n, x, y, name) {
  s.addShape(S.ellipse, { x, y, w: 0.5, h: 0.5, fill: { color: C.accent1 }, line: { color: C.accent1, width: 0 }, objectName: name + " circle" });
  s.addText(String(n), { x, y, w: 0.5, h: 0.5, align: "center", valign: "middle", fontSize: 16, bold: true, color: C.text1, margin: 0, isTextBox: true, objectName: name + " no" });
}
function arrow(s, x, y, name) {
  s.addShape(S.rightArrow, { x, y, w: 0.4, h: 0.4, fill: { color: C.accent1 }, line: { color: C.accent1, width: 0 }, objectName: name });
}
function cardText(s, title, body, x, y, w, h, name, opt) {
  const o = opt || {};
  s.addText(
    [
      { text: title, options: { bold: true, fontSize: o.tsize || 18, breakLine: true, color: o.color || C.text1 } },
      { text: body, options: { fontSize: o.bsize || 16, color: o.color || C.text1 } },
    ],
    { x, y, w, h, valign: "top", margin: 8, paraSpaceAfter: 8, isTextBox: true, objectName: name }
  );
}
function tcard(s, x, y, w, h, name, title, body, opt) {
  card(s, x, y, w, h, name + " bg", opt && opt.fill);
  cardText(s, title, body, x, y, w, h, name, opt);
}
function stat(s, big, label, x, y, w, h, name) {
  card(s, x, y, w, h, name + " card", C.text1);
  s.addText(big, { x, y: y + 0.1, w, h: h * 0.5, align: "center", valign: "middle", fontSize: 40, bold: true, color: C.accent6, margin: 0, isTextBox: true, objectName: name + " value" });
  s.addText(label, { x: x + 0.15, y: y + h * 0.55, w: w - 0.3, h: h * 0.42, align: "center", valign: "top", fontSize: 14, color: C.background1, margin: 0, isTextBox: true, objectName: name + " label" });
}
function note(s, text, y) {
  s.addText(text, { x: 0.6, y, w: 12.13, h: 0.3, fontSize: 11, color: C.text2, margin: 0, isTextBox: true, objectName: "Source note" });
}
function content(title, sec) {
  const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: sec });
  s.addText(title, { placeholder: "title" });
  return s;
}

// 表の補助(ヘッダー行 + 縞模様)
function tbl(s, headers, rows, colW, y, rowH, fs, name) {
  const H = (t, al) => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.text1 }, align: al || "left" } });
  const body = rows.map((r, i) => r.map((t, j) => ({ text: String(t), options: { bold: j === 0, fill: { color: i % 2 ? C.background2 : C.background1 } } })));
  s.addTable([headers.map((h) => H(h))].concat(body), { x: 0.6, y, w: colW.reduce((a, b) => a + b, 0), colW, rowH, fontSize: fs || 14, color: C.text1, valign: "middle", border: { type: "solid", pt: 0.5, color: "D0D6DD" }, objectName: name || "Table" });
}
function banner(s, text, y, h, name) {
  card(s, 0.6, y, 12.13, h, name + " bg", C.text1);
  s.addText(text, { x: 0.6, y, w: 12.13, h, fontSize: 16, color: C.background1, margin: 14, valign: "middle", isTextBox: true, objectName: name });
}
function steps(s, st, x0, y0, w, h, cols, name) {
  const gap = 0.2, cw = (w - gap * (cols - 1)) / cols;
  st.forEach((t, i) => {
    const x = x0 + (i % cols) * (cw + gap), y = y0 + Math.floor(i / cols) * (h + gap);
    card(s, x, y, cw, h, name + " card " + (i + 1));
    num(s, i + 1, x + 0.12, y + 0.12, name + " " + (i + 1));
    s.addText([{ text: t[0], options: { bold: true, fontSize: 16, breakLine: true } }, { text: t[1], options: { fontSize: 13 } }], { x: x + 0.7, y: y + 0.05, w: cw - 0.8, h: h - 0.1, valign: "top", margin: 4, paraSpaceAfter: 4, color: C.text1, isTextBox: true, objectName: name + " text " + (i + 1) });
  });
}

// ================================================================ 1 title
pres.addSection({ title: "概要" });
{
  const s = pres.addSlide({ masterName: "TITLE", sectionTitle: "概要" });
  s.addText("Terraformの投入方法", { placeholder: "title" });
  s.addText("07 ネットワーク・WAF と 09 GuardDuty を AWS に入れる手順\nv1.0  2026-12-02", { placeholder: "body" });
  s.addNotes("本資料はサンプル値を含みます。Terraformは validate とオフラインplanまで確認済みで、本物のAWSには未適用。最初は検証用アカウントで試す。");
}

// ---------------------------------------------------------------- 2 flow
{
  const s = content("全体像:投入の順番", "概要");
  const names = ["0 事前準備\n(人)", "1 09\nGuardDuty・通知", "2 07\nネットワーク・WAF", "3 ALBを作り\nWAFを関連付け", "4 確認"];
  const x0 = 0.6, bw = 2.0, gap = 0.53, y = 1.6, h = 1.3;
  names.forEach((t, i) => {
    const x = x0 + i * (bw + gap);
    card(s, x, y, bw, h, "Flow box " + (i + 1), i === 1 || i === 2 ? C.accent1 : C.background2);
    s.addText(t, { x, y, w: bw, h, align: "center", valign: "middle", fontSize: 15, bold: true, color: C.text1, margin: 4, isTextBox: true, objectName: "Flow label " + (i + 1) });
    if (i < names.length - 1) arrow(s, x + bw + 0.065, y + h / 2 - 0.2, "Flow arrow " + (i + 1));
  });
  tcard(s, 0.6, 3.25, 3.9, 3.2, "Card why1", "なぜ09が先か", "09で作るSNSトピックの出力(alerts_topic_arn)を、07のWAFアラームの通知先(waf_alert_topic_arn)に渡すため。", { tsize: 20, bsize: 17 });
  tcard(s, 4.715, 3.25, 3.9, 3.2, "Card why2", "stateは別々", "07と09は別のディレクトリ・別のstate。値は出力→変数で受け渡す(自動では連携しない)。", { tsize: 20, bsize: 17 });
  tcard(s, 8.83, 3.25, 3.9, 3.2, "Card why3", "ALBは対象外", "ALBはTerraformの対象外。作ったらalb_arnを入れて07をもう一度plan→applyし、Web ACLを関連付ける。", { tsize: 20, bsize: 17 });
}

// ---------------------------------------------------------------- 3 status
{
  const s = content("確認済みの範囲:本物のAWSには未適用", "概要");
  stat(s, "83", "07のplan(オフライン)で作成予定のリソース数", 0.6, 1.55, 3.9, 2.0, "Stat 07");
  stat(s, "15", "09のplan(オフライン)で作成予定のリソース数", 4.715, 1.55, 3.9, 2.0, "Stat 09");
  stat(s, "未適用", "本物のAWSには一度もapplyしていない", 8.83, 1.55, 3.9, 2.0, "Stat none");
  tcard(s, 0.6, 3.8, 5.96, 2.8, "Card ok", "確認できたこと", "Terraform 1.9.8 + AWS provider 5.82.2で fmt と validate が成功。ダミー認証情報のオフラインplanが通る(plan中に見つけた問題は修正済み)。", { tsize: 20, bsize: 16 });
  tcard(s, 6.77, 3.8, 5.96, 2.8, "Card ng", "確認できていないこと", "実際のapply、既存リソースとの衝突、権限不足、DX・BGPの疎通、費用。最初は必ず検証用アカウントで試し、planを読んでからapplyする。", { tsize: 20, bsize: 16 });
}

// ================================================================ 事前準備
pres.addSection({ title: "事前準備" });
{
  const s = content("事前準備:人がやること", "事前準備");
  tbl(s, ["項目", "内容", "使う変数"], [
    ["AWSアカウント・認証", "検証用アカウントから。IAMユーザーのアクセスキー(最小権限・MFA・検証後は削除)", "AWS_PROFILE"],
    ["stateの置き場", "S3(バージョニング・暗号化)+DynamoDBのロック", "backend.hcl"],
    ["フローログのS3", "既存。保存1年。ログ配信を許可", "flow_log_bucket_arn"],
    ["NFWログのS3", "既存(ALERT・FLOW)", "nfw_log_bucket_name"],
    ["GuardDutyのS3とKMS", "既存。書き込み・キー利用を許可", "findings_bucket_arn ほか"],
    ["Direct Connect", "開通済みの接続ID。未開通ならdx_vifs = {}", "dx_vifs"],
    ["BGP認証キー", "tfvarsに書かず環境変数で渡す", "TF_VAR_bgp_auth_keys"],
    ["通知先メール", "購読の確認メールを承認できる宛先", "alert_emails"],
  ], [2.9, 6.2, 3.03], 1.45, 0.55, 13, "Prep table");
  note(s, "同じリージョンにGuardDutyのdetectorが既にあるとapplyが失敗する。その場合はterraform importする。", 6.7);
}
{
  const s = content("認証:IAMユーザーのアクセスキー", "事前準備");
  tcard(s, 0.6, 1.5, 6.6, 3.2, "Card auth", "コマンド", "aws configure --profile shop-prd-sandbox(初回)\nexport AWS_PROFILE=shop-prd-sandbox\naws sts get-caller-identity\n(意図したアカウント・ユーザーか必ず確認する)", { tsize: 20, bsize: 17 });
  tcard(s, 7.4, 1.5, 5.33, 3.2, "Card perm", "権限の考え方", "最初の投入だけ強めの権限。運用はplan用(読み取り+stateの読み書き)とapply用でロールを分ける。MFAが必須ならaws sts get-session-tokenで一時的な認証情報を取る。", { tsize: 20, bsize: 17 });
  banner(s, "アクセスキーは長期の鍵: 最小権限・MFA・チャットやリポジトリに貼らない・検証後は無効化して削除。SSOが使えるならSSOのほうが安全。", 5.0, 1.0, "Auth note");
}

// ================================================================ 手元から投入
pres.addSection({ title: "手元から投入" });
{
  const s = content("09 GuardDuty・通知を投入する", "手元から投入");
  steps(s, [
    ["tfvarsを編集", "要置換の値(バケット・KMS・owner・alert_emailsなど)を実環境に"],
    ["init・検査", "terraform init / fmt -check / validate"],
    ["plan", "terraform plan -out=tfplan。15リソース。削除・作り直しが無いか読む"],
    ["apply", "terraform apply tfplan。output alerts_topic_arn を控える"],
  ], 0.6, 1.5, 12.13, 2.3, 4, "Step09");
  tcard(s, 0.6, 4.1, 5.96, 2.5, "Card c09a", "メール購読", "alert_emailsを指定したら、確認メールの『Confirm subscription』を承認する。承認しないと通知が届かない。", { tsize: 18, bsize: 15 });
  tcard(s, 6.77, 4.1, 5.96, 2.5, "Card c09b", "detectorが既にあるとき", "terraform import aws_guardduty_detector.this <ID> を実行してからplan(IDはaws guardduty list-detectorsで取得)。", { tsize: 18, bsize: 15 });
}
{
  const s = content("07 ネットワーク・WAFを投入する", "手元から投入");
  steps(s, [
    ["tfvarsを編集", "バケット・dx_vifs(接続ID)・owner。waf_alert_topic_arnに09の出力"],
    ["BGPキー", "export TF_VAR_bgp_auth_keys='{...}'(コミットしない)"],
    ["plan", "terraform plan -out=tfplan。83リソース(NFW・NAT・DXを含む)"],
    ["apply", "terraform apply tfplan。NFW・NATの作成に数分かかる"],
  ], 0.6, 1.5, 12.13, 2.3, 4, "Step07");
  tcard(s, 0.6, 4.1, 3.9, 2.5, "Card c07a", "費用", "Network Firewall・NATゲートウェイ(AZごと)・GuardDutyは時間課金。検証後は止める。", { tsize: 18, bsize: 15 });
  tcard(s, 4.715, 4.1, 3.9, 2.5, "Card c07b", "ALBのあと", "alb_arnをtfvarsに入れて、もう一度plan→apply。Web ACLが関連付けられる。", { tsize: 18, bsize: 15 });
  tcard(s, 8.83, 4.1, 3.9, 2.5, "Card c07c", "DXの注意", "VIFは専用接続の開通とオンプレ側BGPの設定後に使える。AWS側のTerraformだけでは通信は流れない。", { tsize: 18, bsize: 15 });
}
{
  const s = content("stateをS3に置く", "手元から投入");
  tcard(s, 0.6, 1.5, 5.96, 3.6, "Card be1", "versions.tf", "terraform {\n  backend \"s3\" {}\n}\n\nコメントを外し、中身は空にする。", { tsize: 20, bsize: 16 });
  tcard(s, 6.77, 1.5, 5.96, 3.6, "Card be2", "backend.hcl(コミットしない)", "bucket = \"shop-tfstate-bucket\"\nkey = \"07-network/terraform.tfstate\"\nregion = \"ap-northeast-1\"\ndynamodb_table = \"shop-tfstate-lock\"\nencrypt = true", { tsize: 20, bsize: 16 });
  banner(s, "terraform init -backend-config=backend.hcl。stateには機密(BGPキーなど)が含まれうる。バケットのアクセス権を絞り、暗号化・バージョニングを有効に。", 5.3, 1.3, "Backend note");
}

// ================================================================ 本番
pres.addSection({ title: "本番(CI/CD)" });
{
  const s = content("本番:PR → CI → 承認 → CI/CD", "本番(CI/CD)");
  steps(s, [
    ["PRを出す", "CIがfmt -check・validate・planを実行し、planの要約をPRに載せる"],
    ["レビュー", "人がplanの差分を読む。削除・作り直し・0.0.0.0/0の許可が無いか"],
    ["承認・マージ", "保護された環境(Environment)の承認を得る"],
    ["反映", "CI/CDが、保存したplanをapplyする"],
  ], 0.6, 1.5, 12.13, 2.4, 4, "CI");
  banner(s, "手元からのapplyは最初の1回だけ。以降はすべてこの流れで行い、コンソールで直接変えない。", 4.2, 1.0, "CI note");
  note(s, "サンプル: ci/terraform.yml.sample(GitHub Actions)。使うときは .github/workflows/ に置く(このリポジトリでは有効化していない)。", 5.5);
}
{
  const s = content("CIの構成:ロールを分ける", "本番(CI/CD)");
  tcard(s, 0.6, 1.5, 3.9, 3.8, "Card ci1", "OIDCで一時的な権限", "GitHub ActionsからAWSへ、OIDCで一時的な権限を取得する。長期のアクセスキーは置かない。", { tsize: 20, bsize: 16 });
  tcard(s, 4.715, 1.5, 3.9, 3.8, "Card ci2", "plan用ロール", "読み取り+stateの読み書きだけ。PRで動く。Kiroや開発者に渡してよいのはこちら。", { tsize: 20, bsize: 16 });
  tcard(s, 8.83, 1.5, 3.9, 3.8, "Card ci3", "apply用ロール", "作成・変更の権限。保護された環境の承認後だけ、CI/CDが使う。人もKiroも手では使わない。", { tsize: 20, bsize: 16 });
  banner(s, "applyは09 → 07の順に1つずつ(max-parallel: 1)。backend.hclはCIで生成する。", 5.5, 0.9, "CI roles note");
}

// ================================================================ 確認・運用
pres.addSection({ title: "確認と運用" });
{
  const s = content("投入後の確認", "確認と運用");
  tbl(s, ["対象", "コマンド(例)", "良い状態"], [
    ["GuardDuty", "aws guardduty get-detector --detector-id <ID>", "ENABLED、featuresが設計どおり"],
    ["通知", "aws guardduty create-sample-findings ...", "メールにサンプルの通知が届く"],
    ["購読", "aws sns list-subscriptions-by-topic ...", "メール購読がConfirmed"],
    ["WAF・アラーム", "aws cloudwatch describe-alarms --alarm-name-prefix shop-prd-waf", "OK(データなしはINSUFFICIENT_DATA)"],
    ["Firewall", "aws network-firewall describe-firewall ...", "READY"],
    ["Direct Connect", "aws directconnect describe-virtual-interfaces", "available(BGP確立後)"],
  ], [2.4, 6.0, 3.73], 1.45, 0.55, 13, "Check table");
  banner(s, "投入後は、設計書・パラメータシートの値とdescribeの結果を突き合わせる。", 5.95, 0.7, "Check note");
}
{
  const s = content("変更・ずれ・切り戻し", "確認と運用");
  tcard(s, 0.6, 1.5, 3.9, 4.6, "Card chg1", "変更", "必ずTerraformから(コンソールで直接変えない)。直接直したら、あとでコードに反映する。ずれは terraform plan -refresh-only で検出。", { tsize: 20, bsize: 15 });
  tcard(s, 4.715, 1.5, 3.9, 4.6, "Card chg2", "作り直しは止める", "planに『forces replacement』が出たら止める。VPC・サブネット・Firewall・VIFは作り直しで通信が止まる。CIDRは後から変えにくい。", { tsize: 20, bsize: 15 });
  tcard(s, 8.83, 1.5, 3.9, 4.6, "Card chg3", "切り戻し", "前のコミットに戻してplan→apply(PR→承認の流れで)。作り直しは戻せないことがある。DXの物理・BGPはTerraformでは戻せない。", { tsize: 20, bsize: 15 });
}
{
  const s = content("片付けと費用", "確認と運用");
  tcard(s, 0.6, 1.5, 5.96, 2.7, "Card cl1", "検証用アカウント", "検証が終わったらterraform destroy(07 → 09の順)。Network Firewall・NATの時間課金を止める。事前準備のS3・KMSは別に片付ける。", { tsize: 20, bsize: 16 });
  tcard(s, 6.77, 1.5, 5.96, 2.7, "Card cl2", "本番ではdestroyしない", "Firewall・VPC・DX・GuardDutyにprevent_destroyを付ける、またはapply用ロールに削除権限を渡さない。GuardDutyを無効にすると検知が止まる。", { tsize: 20, bsize: 16 });
  banner(s, "時間課金: Network Firewall・NATゲートウェイ(AZごと)・GuardDuty。使わない間は止める。", 4.5, 1.0, "Cost note");
}
{
  const s = content("初回の投入で起きやすいこと(未検証の注意)", "確認と運用");
  tbl(s, ["事象", "原因・対処"], [
    ["detectorが既にある", "同一リージョンに既存。terraform import"],
    ["S3・KMSの権限エラー", "宛先のポリシー不足。GuardDuty・NFW・フローログが書き込めるポリシーを付ける"],
    ["NFWのログ設定", "ログの種類(ALERT・FLOW)ごとに送り先は1つ"],
    ["CloudWatch Logsのリソースポリシー", "リージョンごとの数に上限(要確認)"],
    ["メール購読が届かない", "確認メールの承認忘れ。迷惑メールを確認"],
    ["WAFアラームがINSUFFICIENT_DATA", "ALBに通信が無い、またはWeb ACLが未関連付け"],
    ["DXのVIFが作れない", "専用接続が未開通、またはVLAN・BGPの値の不一致"],
  ], [4.2, 7.93], 1.5, 0.6, 14, "Trouble table");
  note(s, "経験に基づく注意で、実機では確認できていない。", 6.4);
}

// ================================================================ Kiro・まとめ
pres.addSection({ title: "Kiroとまとめ" });
{
  const s = content("Kiroで扱うとき", "Kiroとまとめ");
  tcard(s, 0.6, 1.5, 5.96, 4.5, "Card k1", "頼むこと", "「Terraformを直してplanまで出し、PRにして」まで。planの差分(削除・作り直し)を要約させ、人が読んで承認する。", { tsize: 22, bsize: 17 });
  tcard(s, 6.77, 1.5, 5.96, 4.5, "Card k2", "頼まないこと", "applyは頼まない(Steeringと権限で禁止)。Kiroに渡すのはplan用の読み取りロールだけ。applyはCI/CDの別のロールだけが持つ。", { tsize: 22, bsize: 17 });
}
{
  const s = pres.addSlide({ masterName: "CLOSING", sectionTitle: "Kiroとまとめ" });
  s.addText("まとめと次のステップ", { placeholder: "title" });
  tcard(s, 0.6, 1.6, 5.96, 4.9, "Summary", "まとめ", "順番は 事前準備 → 09 → 07 → ALB → 確認。\n最初は検証用アカウントで、planを読んでからapply。\n本番はPR → CI → 承認 → CI/CDで、手元のapplyは最初の1回だけ。\n作り直しが出たら止める。時間課金のリソースは使わない間止める。", { tsize: 22, bsize: 17, fill: C.background1 });
  tcard(s, 6.77, 1.6, 5.96, 4.9, "Next", "次のステップ", "AWSアカウントとstateの置き場(S3・DynamoDB)を決める。\n事前準備のS3・KMS・DXの接続IDを用意する。\n検証用アカウントで09 → 07を実際にapplyし、確認する。\nCIのサンプルを実環境に合わせて有効にする。", { tsize: 22, bsize: 17, fill: C.background1 });
}
{
  const s = content("出典と、確かめていないこと", "Kiroとまとめ");
  tcard(s, 0.6, 1.5, 6.6, 4.8, "Card src", "出典", "07・09のTerraform(このリポジトリ)と、その検証結果(Terraform 1.9.8、AWS provider 5.82.2)\nHashiCorp: Terraform CLI、S3 backend\nGitHub Docs: Configuring OpenID Connect in AWS\n11_Terraform投入手順/README.md(文章版)", { tsize: 18, bsize: 15 });
  tcard(s, 7.4, 1.5, 5.33, 4.8, "Card unk", "確かめていないこと", "本物のAWSへのapply\nバージョン・画面・上限(導入前に公式で確認)\nTerraform 1.10以降のS3ロックファイル\n『初回に起きやすいこと』の実機での再現", { tsize: 18, bsize: 15 });
}

(async () => {
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("done", OUT);
})();
