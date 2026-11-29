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
  name: "GuardDuty Design",
  headFontFace: "Meiryo",
  bodyFontFace: "Meiryo",
  colors: {
    dk1: "1B2A41", lt1: "FFFFFF", dk2: "324A5F", lt2: "F2F4F7",
    accent1: "F28C28", accent2: "2E7D5B", accent3: "C0392B",
    accent4: "5B7C99", accent5: "8A9BAE", accent6: "E8B04A",
    hlink: "F28C28", folHlink: "5B7C99",
  },
};
const OUT = process.env.DECK_OUT || path.join(__dirname, "..", "docs", "AWS_GuardDutyとKiro調査.pptx");

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.33 x 7.5
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = "AWS GuardDutyとKiro調査";
pres.author = "Claude";
const C = pres.SchemeColor;
const S = pres.ShapeType;
const FOOT = "AWS GuardDutyとKiro調査 v1.0";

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
  s.addText("AWS GuardDutyとKiro調査", { placeholder: "title" });
  s.addText("GuardDutyの方式設計(02_AWSネットワーク設計書サンプルの構成)と、Kiroでの扱い方\nv1.0  2026-11-29", { placeholder: "body" });
  s.addNotes("本資料はサンプル値を含みます。実案件の値に置き換えてください。調査は2026-11時点の検索結果によるもので、公式ページを直接は開けていません。料金・保護プラン・検出タイプは導入前に公式で確認する。");
}

// ---------------------------------------------------------------- 2 overview
{
  const s = content("全体像:予防をすり抜けた動きを検知する", "概要");
  const names = ["CloudTrail\nVPCフローログ\nDNSログ", "GuardDuty\n(分析)", "検出結果\n(Finding)", "EventBridge", "SNS・S3\nSecurity Hub"];
  const x0 = 0.6, bw = 2.0, gap = 0.53, y = 1.6, h = 1.3;
  names.forEach((t, i) => {
    const x = x0 + i * (bw + gap);
    card(s, x, y, bw, h, "Flow box " + (i + 1), i === 1 ? C.accent1 : C.background2);
    s.addText(t, { x, y, w: bw, h, align: "center", valign: "middle", fontSize: 15, bold: true, color: C.text1, margin: 4, isTextBox: true, objectName: "Flow label " + (i + 1) });
    if (i < names.length - 1) arrow(s, x + bw + 0.065, y + h / 2 - 0.2, "Flow arrow " + (i + 1));
  });
  const cw = 3.9, cg = 0.215, cy = 3.25, ch = 3.0;
  tcard(s, 0.6, cy, cw, ch, "Card purpose", "目的", "WAF・Network Firewall・SGで防ぎきれなかった不審な動き(侵害の兆候、設計とのずれ)を、継続的な分析で見つける。", { tsize: 20, bsize: 18 });
  tcard(s, 0.6 + cw + cg, cy, cw, ch, "Card scope", "対象", "02の本番環境(shop-prd、VPC 10.20.0.0/16、ap-northeast-1)と同じアカウントのIAM・S3。リージョンごとに有効化する。", { tsize: 20, bsize: 18 });
  tcard(s, 0.6 + 2 * (cw + cg), cy, cw, ch, "Card noblock", "ブロックはしない", "GuardDutyは検出結果を出すだけ。遮断はWAF・Network Firewall・SGの役割で、悪性IPが確定したらIaCでルールに反映する。", { tsize: 20, bsize: 18 });
  s.addNotes("基本の検出ではCloudTrail・VPCフローログ・DNSログをGuardDutyが独自に取得して分析する。利用者側でフローログやDNSログを有効にしておく必要はない。");
}

// ---------------------------------------------------------------- 3 position
{
  const s = content("GuardDutyの位置づけ:他の防御機能との違い", "概要");
  tbl(s, ["", "セキュリティグループ・NACL", "AWS WAF", "Network Firewall", "GuardDuty"], [
    ["役割", "通信の許可・拒否", "L7の攻撃を遮断", "出入りの検査・遮断", "脅威の検知"],
    ["動作", "予防(遮断)", "予防(遮断)", "予防(遮断・警告)", "検知(遮断しない)"],
    ["見るもの", "IP・ポート", "HTTPの中身", "IP・ドメイン・IPS", "ログの挙動(CloudTrail・フローログ・DNS)"],
    ["適用先", "ENI・サブネット", "ALBなど", "VPCの入口(ルーティング)", "アカウント・リージョン"],
    ["本構成", "採用(02)", "採用(07)", "採用(02)", "採用(本書)"],
  ], [1.7, 2.7, 2.6, 2.7, 2.43], 1.45, 0.62, 14, "Position table");
  banner(s, "予防(WAF・NFW・SG)と検知(GuardDuty)は役割が違う。検知した内容は、人が判断してから予防側のルールに反映する。", 5.55, 1.1, "Position note");
  note(s, "出典: AWS SCS対策資料(maruchin tech)、GuardDutyのドキュメントの整理。", 6.75);
}

// ---------------------------------------------------------------- 4 related services
{
  const s = content("関連するセキュリティサービス(検知・集約・調査)", "概要");
  const items = [
    ["GuardDuty", "ログの挙動から脅威を検出。エージェント不要のフルマネージド"],
    ["Inspector", "EC2・ECRイメージ・Lambdaの脆弱性(CVE)とネットワーク露出をスキャン"],
    ["Macie", "S3内の機密データを検出。GuardDutyの代わりではない"],
    ["Security Hub", "各サービスの検出結果を集約して見やすくする"],
    ["Detective", "検出された事象の調査(原因分析)に使う"],
    ["Firewall Manager", "複数アカウントのWAF・SG・NFWなどを一元管理。Organizations前提"],
  ];
  items.forEach((t, i) => tcard(s, 0.6 + (i % 3) * 4.115, 1.5 + Math.floor(i / 3) * 2.35, 3.9, 2.2, "Svc " + (i + 1), t[0], t[1], { tsize: 20, bsize: 16, fill: i === 0 ? C.accent6 : undefined }));
  banner(s, "本書はGuardDutyのみを対象にする。他のサービスは、必要になった時点で別に検討する。", 6.4, 0.38, "Svc note");
  note(s, "出典: AWS SCS対策資料(maruchin tech)。Detective・Macieの説明は一般的な機能理解による。", 6.8);
}

// ---------------------------------------------------------------- 5 data sources & plans
{
  const s = content("データソースと保護プラン", "概要");
  tbl(s, ["保護プラン", "何を見るか", "02での採否"], [
    ["基本の脅威検出", "CloudTrail管理イベント・VPCフローログ・DNSログ", "採用(常に有効)"],
    ["S3 Protection", "S3のデータイベントから、持ち出し・破壊の試みを検出", "採用"],
    ["Malware Protection for EC2", "EC2にアタッチされたEBSボリュームのマルウェア検査", "採用"],
    ["Malware Protection for S3", "S3にアップロードされたオブジェクトの検査(単独でも使える)", "要決定"],
    ["RDS Protection", "Aurora・RDSのログインの挙動から不正アクセスを検出", "要決定"],
    ["EKS / Lambda Protection", "Kubernetes監査ログ / Lambdaのネットワーク活動", "不採用"],
    ["Runtime Monitoring", "EKS・EC2・ECSのOSレベルのイベント(エージェントが必要)", "要件次第"],
  ], [3.4, 6.5, 2.23], 1.45, 0.5, 13, "Plan table");
  banner(s, "初めて有効化すると、Runtime Monitoring以外は自動で有効になる(30日の無料トライアルに含まれる)。", 5.95, 0.7, "Plan note");
  note(s, "出典: AWS GuardDuty Docs(Protection plans)、AWS Security Blog。採否は02の構成に合わせた当方の案。", 6.75);
}

// ---------------------------------------------------------------- 6 ETD
{
  const s = content("Extended Threat Detection:攻撃の連なり", "概要");
  tcard(s, 0.6, 1.5, 5.96, 3.0, "Card etd1", "何をするか", "複数のサービス・データソースにまたがる不審な動きを関連づけ、攻撃の連なり(Attack Sequence)として1つの検出結果にまとめる。重大度はCritical。", { tsize: 22, bsize: 18 });
  tcard(s, 6.77, 1.5, 5.96, 3.0, "Card etd2", "有効化と料金", "すべてのGuardDutyアカウントで有効。追加料金はない。検出の範囲は、有効にした保護プランの数で広がる。", { tsize: 22, bsize: 18 });
  tcard(s, 0.6, 4.7, 12.13, 1.9, "Card etd3", "対象の例", "認証情報の悪用、S3へのデータ持ち出しの試み、EKSのコンテナ侵害。EC2・ECS向け(AttackSequence:EC2/CompromisedInstanceGroupなど)は2025-12に追加された。", { tsize: 20, bsize: 17 });
  note(s, "出典: AWS GuardDuty Docs(Extended Threat Detection)、AWS What's New(2024-12、2025-12)、AWS Security Blog。検出名・対象は公式で確認する。", 6.75);
}

// ================================================================ 設定方法
pres.addSection({ title: "設定方法" });
{
  const s = content("設定の全体の流れ", "設定方法");
  steps(s, [
    ["事前準備", "エクスポート先のS3、KMSキー、SNSの通知先を用意する"],
    ["有効化", "リージョンを選んでGuardDutyを有効化(Detector作成)"],
    ["保護プラン", "使うサービスに合わせてオン・オフを決める"],
    ["エクスポート", "検出結果のS3への保存先を設定する"],
    ["通知", "重大度の高い検出結果をEventBridge→SNSへ"],
    ["抑制・IPリスト", "誤検知の抑制ルール、信頼IP・脅威IPのリスト"],
    ["動作確認", "サンプル検出結果を作り、通知・保存を確認"],
    ["運用開始", "対応フローと担当を決め、定期的に見直す"],
  ], 0.6, 1.5, 12.13, 2.45, 4, "Setup");
  note(s, "操作の詳細は次ページ以降。画面の名称や並びは更新されるため、実画面で確認する。", 6.55);
}
{
  const s = content("有効化の手順(コンソール)", "設定方法");
  steps(s, [
    ["開く", "GuardDutyのコンソールを、リージョン ap-northeast-1 で開く"],
    ["Get started", "『All features』を選んで Get started、利用規約を確認"],
    ["Enable GuardDuty", "有効化。基本の検出が始まり、ランタイム監視以外の保護プランも有効になる"],
    ["保護プランを確認", "各プランの状態を確認し、使わないものを無効にする"],
  ], 0.6, 1.5, 7.6, 2.45, 2, "Enable");
  card(s, 8.4, 1.5, 4.33, 5.1, "Sample values bg", C.text2);
  s.addText([
    { text: "入力サンプル(02の構成)", options: { bold: true, fontSize: 18, breakLine: true, color: C.background1 } },
    { text: "リージョン", options: { bold: true, fontSize: 13, color: C.accent6, breakLine: true } },
    { text: "ap-northeast-1", options: { fontSize: 15, color: C.background1, breakLine: true } },
    { text: "更新の出力間隔", options: { bold: true, fontSize: 13, color: C.accent6, breakLine: true } },
    { text: "15分(FIFTEEN_MINUTES)", options: { fontSize: 15, color: C.background1, breakLine: true } },
    { text: "有効にする保護プラン", options: { bold: true, fontSize: 13, color: C.accent6, breakLine: true } },
    { text: "S3 / EC2マルウェア", options: { fontSize: 15, color: C.background1, breakLine: true } },
    { text: "無効にする保護プラン", options: { bold: true, fontSize: 13, color: C.accent6, breakLine: true } },
    { text: "EKS / Lambda(RDS・ランタイム監視は要決定)", options: { fontSize: 15, color: C.background1 } },
  ], { x: 8.55, y: 1.6, w: 4.05, h: 4.9, valign: "top", margin: 6, paraSpaceAfter: 6, isTextBox: true, objectName: "Sample values" });
  note(s, "出典: AWS GuardDuty Docs(Getting started)。画面は版により異なる。", 6.75);
}
{
  const s = content("検出結果のエクスポートと通知", "設定方法");
  tcard(s, 0.6, 1.5, 3.9, 4.0, "Card export", "S3へエクスポート", "宛先 shop-prd-guardduty-findings(S3)\nKMSで暗号化\n宛先は先に作り、GuardDutyが書き込める権限とKMSの利用権限を付ける\n宛先が無いと出力されない", { tsize: 20, bsize: 15 });
  tcard(s, 4.715, 1.5, 3.9, 4.0, "Card eb", "EventBridgeルール", "検出結果は既定でEventBridgeに送られる\nsource=aws.guardduty\ndetail-type=GuardDuty Finding\nseverity ≥ 7(High・Critical)を拾う", { tsize: 20, bsize: 15 });
  tcard(s, 8.83, 1.5, 3.9, 4.0, "Card sns", "SNSで通知", "トピック shop-prd-guardduty-alerts\nメールを購読(確認メールが届く)\nチャット・インシデント管理ツールへの連携は別途\n夜間・休日の受け手を決める", { tsize: 20, bsize: 15 });
  banner(s, "更新の出力間隔はFIFTEEN_MINUTES / ONE_HOUR / SIX_HOURSから選ぶ。新規の検出結果はすぐ出る。", 5.7, 1.0, "Export note");
  note(s, "出典: AWS GuardDuty Docs(Exporting findings to Amazon S3、Processing findings with Amazon EventBridge)。", 6.8);
}
{
  const s = content("通知の拡張:チャット・重大度・WAFとの集約", "設定方法");
  tbl(s, ["重大度", "通知先", "受け手"], [
    ["Critical(攻撃の連なり)", "メール + チャット + 呼び出し(夜間も)", "当番。最優先"],
    ["High(7.0〜8.9)", "メール + チャット", "当番。当日中に確認"],
    ["Medium(4.0〜6.9)", "チャット(または日次のまとめ)", "担当チーム。日次で確認"],
    ["Low(1.0〜3.9)", "通知しない(S3・Security Hubに蓄積)", "週次で確認"],
  ], [3.4, 5.4, 3.33], 1.45, 0.52, 14, "Notify table");
  tcard(s, 0.6, 4.5, 3.9, 2.1, "Card nt1", "チャット連携", "SNSトピックをAWS Chatbot(現 Amazon Q Developer in chat applications)に結びつけ、Slack・Teams・Chimeへ。", { tsize: 18, bsize: 14 });
  tcard(s, 4.715, 4.5, 3.9, 2.1, "Card nt2", "文面と重なり", "EventBridgeの入力トランスフォーマーで1行に整形。同じ検出結果の更新でもイベントが出るので、重なるときはLambdaでIDごとに整理。", { tsize: 18, bsize: 14 });
  tcard(s, 8.83, 4.5, 3.9, 2.1, "Card nt3", "WAFとの集約", "WAFはBlock 1件ごとのイベントを出さない。CloudWatchアラーム→同じSNSトピックに集める(通知方法の全体は10番のフォルダ)。", { tsize: 18, bsize: 14 });
  note(s, "出典: AWS GuardDuty Docs(EventBridge)、AWS Security Blog(Security HubとAWS Chatbot)、Classmethodの解説記事。重大度別の振り分けは当方の案。", 6.75);
}

{
  const s = content("抑制ルールと、信頼IP・脅威IPのリスト", "設定方法");
  tcard(s, 0.6, 1.5, 5.96, 2.7, "Card sup", "抑制ルール", "条件に合う検出結果を自動でアーカイブする。運用端末192.168.100.0/24からのSSHなど、既知の運用が対象。\n検出結果が見えなくなるので、条件は最小限にし、理由と見直し日を記録する。", { tsize: 20, bsize: 16 });
  tcard(s, 6.77, 1.5, 5.96, 2.7, "Card trust", "信頼IPリスト", "自社の固定IPなど。リージョンごとに1つ(増やせない)、最大2,000件、IPv4。\nドメイン名・プライベートIP・IPv6を入れても検出は止まらない。", { tsize: 20, bsize: 16 });
  tcard(s, 0.6, 4.4, 5.96, 2.2, "Card threat", "脅威IPリスト", "独自の悪性IPを追加する。リージョンごとに6つ(増やせない)、1つあたり最大25万件。", { tsize: 20, bsize: 16 });
  tcard(s, 6.77, 4.4, 5.96, 2.2, "Card list", "リストの扱い", "S3上のファイルで管理し、Activeにしてから使われる(反映に最大5分)。信頼と脅威の両方にあれば、信頼が優先される。", { tsize: 20, bsize: 16 });
  note(s, "出典: AWS GuardDuty Docs(quotas、Customizing threat detection with entity lists and IP address lists)、AWS Knowledge Center。ファイルサイズの上限は未確認。", 6.75);
}
{
  const s = content("サンプル検出結果で動作確認", "設定方法");
  steps(s, [
    ["サンプルを作る", "create-sample-findings、またはコンソールの『Generate sample findings』でサンプルの検出結果を作る"],
    ["通知を確認", "重大度7以上のサンプルで、SNSのメールが届くか見る"],
    ["エクスポートを確認", "S3に暗号化されたオブジェクトが出力されるか見る"],
    ["抑制ルールを確認", "条件に合うサンプルが自動アーカイブされるか見る"],
  ], 0.6, 1.5, 12.13, 2.3, 4, "Test");
  tcard(s, 0.6, 4.1, 5.96, 2.5, "Card tester", "本物に近い検出を試すなら", "公式の『専用アカウントでの検出結果のテスト』のスクリプト(100件超の検出結果を生成)、またはGitHubの awslabs/amazon-guardduty-tester(CDKで構築)。\n必ず本番と別の専用アカウントで行う。", { tsize: 18, bsize: 15 });
  tcard(s, 6.77, 4.1, 5.96, 2.5, "Card sample", "サンプルの注意", "サンプルの検出結果は本物と区別される。\nテストは自社の環境で、事前に関係者の承認を得て行う。他社の環境には行わない。", { tsize: 18, bsize: 15 });
  note(s, "出典: AWS GuardDuty Docs(Test GuardDuty findings in dedicated accounts)、AWS Security Blog(Testing and evaluating GuardDuty detections)、GitHub awslabs/amazon-guardduty-tester。", 6.75);
}

// ================================================================ 検出結果
pres.addSection({ title: "検出結果と対応" });
{
  const s = content("検出結果の読み方:重大度と名前", "検出結果と対応");
  tbl(s, ["重大度", "目安", "対応の考え方"], [
    ["Critical", "攻撃の連なり(Extended Threat Detection)", "最優先で確認。通知は必ず受ける"],
    ["High(7.0〜8.9)", "侵害の可能性が高い", "通知して、当日中に確認・対処"],
    ["Medium(4.0〜6.9)", "不審だが、正当な運用の可能性もある", "日次で確認。誤検知なら抑制ルール"],
    ["Low(1.0〜3.9)", "試行・兆候", "週次でまとめて確認"],
  ], [3.0, 4.6, 4.53], 1.7, 0.7, 15, "Sev table");
  tcard(s, 0.6, 5.35, 12.13, 1.3, "Card name", "検出タイプの名前", "『脅威の目的:対象リソース/脅威の種類.検出の仕組み!』の形(例: UnauthorizedAccess:EC2/SSHBruteForce)。名前を見れば何が起きたかの見当がつく。一覧は公式の Finding types で確認する。", { tsize: 18, bsize: 15 });
  note(s, "出典: AWS GuardDuty Docs(Understanding GuardDuty findings)。重大度の区分は4段階(Low・Medium・High・Critical)。数値の範囲の表記は公式で確認する。", 6.75);
}
{
  const s = content("02の構成での見どころ(検出タイプの例)", "検出結果と対応");
  tbl(s, ["見どころ", "検出タイプの例", "02の構成との関係"], [
    ["SSHの総当たり", "UnauthorizedAccess:EC2/SSHBruteForce", "22番は運用端末のみ許可。想定外の送信元ならSG・NFWの穴を疑う"],
    ["不審なDNS", "CryptoCurrency:EC2/BitcoinTool.B!DNS", "外向きはNFWのドメイン許可リストで絞る。許可外の名前解決は漏れ・侵害の兆候"],
    ["C&Cへの通信", "Backdoor:EC2/C&CActivity.B!DNS", "宛先をNFWのdropルールに追加(IaC)"],
    ["ポートスキャン", "Recon:EC2/PortProbeUnprotectedPort", "アプリ・DBにパブリックIPは付けない設計。出たら設計と実態のずれ"],
    ["認証情報の持ち出し", "UnauthorizedAccess:IAMUser/InstanceCredentialExfiltration.OutsideAWS", "EC2ロールの一時認証情報がAWSの外で使われた。セッションを失効"],
  ], [2.6, 4.6, 4.93], 1.5, 0.78, 13, "Find table");
  note(s, "出典: AWS GuardDuty Docs(Finding types)の検出名を、02の構成に当てはめた当方の見立て。検出名は公式で確認する。", 6.75);
}
{
  const s = content("対応フロー:検出から、予防への反映まで", "検出結果と対応");
  steps(s, [
    ["検出", "重大度の高い検出結果がSNSへ通知される"],
    ["確認", "対象リソース・IP・時刻・検出の仕組みを読む"],
    ["判断", "誤検知か実害か。NFWのALERT・FLOW、CloudTrailと突き合わせる"],
    ["対処", "隔離(SG変更・停止・認証情報の失効)。緊急は手動も可"],
    ["記録", "検出結果・判断・対処を記録(S3・チケット)"],
    ["反映", "悪性IPはNFWのdrop・WAFのIPルールへ。IaCでPR→CI→承認"],
  ], 0.6, 1.5, 12.13, 2.0, 3, "Flow");
  banner(s, "緊急の手動対処をしたら、あとでIaCにも同じ変更を入れて、コードと実物をそろえる。", 5.95, 0.8, "Flow note");
}
{
  const s = content("自動対応の考え方", "検出結果と対応");
  tcard(s, 0.6, 1.5, 3.9, 3.7, "Card auto1", "仕組み", "検出結果→EventBridge→Lambda・Step Functionsなど。Lambdaは情報の補強、判断ロジックの適用、チケット作成、承認済みの対応の実行を担う。", { tsize: 20, bsize: 15 });
  tcard(s, 4.715, 1.5, 3.9, 3.7, "Card auto2", "任せる範囲", "通知・チケット作成・情報の補強は自動でよい。遮断・隔離は、影響の小さい決まった型だけ自動にし、本番の通信を止めうるものは人が承認する。", { tsize: 20, bsize: 15 });
  tcard(s, 8.83, 1.5, 3.9, 3.7, "Card auto3", "参考", "GitHubの aws-samples/amazon-guardduty-automated-response-sample(検出結果への自動対応のサンプル)。Well-Architectedの『イベントへの応答を自動化する』も参照。", { tsize: 20, bsize: 15 });
  banner(s, "GuardDuty自体は遮断しない。自動対応は『検出→自動の処理』を自分で組む必要がある。", 5.4, 1.1, "Auto note");
  note(s, "出典: AWS GuardDuty Docs(EventBridge)、AWS Well-Architected(SEC04-BP03)、GitHub aws-samples。", 6.75);
}

// ================================================================ 運用・料金
pres.addSection({ title: "運用・料金" });
{
  const s = content("ログ・保存・権限", "運用・料金");
  tcard(s, 0.6, 1.55, 3.9, 3.3, "Card ops1", "保存", "GuardDuty内の保持期間は要確認(90日とされる)。長期保存・監査用にS3へエクスポートし、保管期間を決める。", { tsize: 20, bsize: 16 });
  tcard(s, 4.715, 1.55, 3.9, 3.3, "Card ops2", "権限の分離", "設定変更(detector無効化・抑制ルール・エクスポート先の変更)と、参照の権限を分ける。", { tsize: 20, bsize: 16 });
  tcard(s, 8.83, 1.55, 3.9, 3.3, "Card ops3", "複数アカウント", "Organizationsの委任管理者でメンバーの検出結果を集約。本構成は単一アカウント想定。", { tsize: 20, bsize: 16 });
  tcard(s, 0.6, 5.1, 12.13, 1.6, "Card ops4", "構成管理", "Terraformでコード管理し、値は方式設計書のパラメータシートと一致させる。検出結果にはIP・インスタンスIDが含まれるため、外部のAIに渡す前に社内ルールを確認する。", { tsize: 20, bsize: 16 });
}
{
  const s = content("料金の考え方", "運用・料金");
  stat(s, "30日", "初めて有効化するアカウントの無料トライアル(基本・S3・EKS保護が対象)", 0.6, 1.55, 3.9, 2.0, "Stat trial");
  stat(s, "GB", "VPCフローログ・DNSログは分析量の段階料金。CloudTrailはイベント数", 4.715, 1.55, 3.9, 2.0, "Stat gb");
  stat(s, "減らない", "自分のログにフィルタを掛けても、GuardDutyの処理量・料金は減らない", 8.83, 1.55, 3.9, 2.0, "Stat filter");
  tcard(s, 0.6, 3.8, 5.96, 2.8, "Card cost1", "見積もりのしかた", "NAT・ALBの通信量に比例してログが増える。導入前にCost Explorerで通信量を見て、公式の料金ページで単価を当てはめる。", { tsize: 20, bsize: 16 });
  tcard(s, 6.77, 3.8, 5.96, 2.8, "Card cost2", "追加で料金が出るもの", "保護プランごとに別料金。Malware Protection for S3は無料トライアルの対象外。Extended Threat Detectionは追加料金なし。", { tsize: 20, bsize: 16 });
  note(s, "出典: AWS GuardDuty Docs(Estimating usage cost)、AWS GuardDuty Pricing、AWS What's New(2020年の価格改定)。単価は公式の料金ページで確認する。", 6.75);
}
{
  const s = content("制約と今後の検討事項", "運用・料金");
  tcard(s, 0.6, 1.5, 5.96, 4.7, "Card limit", "GuardDutyの制約", "検出するだけで、ブロックはしない。\nリージョンごとの有効化(使わないリージョンの不正利用も見るなら他リージョンでも有効化)。\n信頼IPリストは1つ・2,000件、脅威IPリストは6つ。\n検出が誤検知の場合もあり、抑制ルールの調整が要る。", { tsize: 22, bsize: 17 });
  tcard(s, 6.77, 1.5, 5.96, 4.7, "Card later", "今回は未決・未採用", "RDS Protectionの要否(02のDBがRDSか)\nRuntime Monitoring(エージェントの運用)\nMalware Protection for S3\n他リージョンでの有効化\n通知先(チャット連携・夜間の受け手)\n複数アカウント化したときの委任管理者", { tsize: 22, bsize: 17 });
  banner(s, "未確認: 公式ページを直接は開けていないため、料金・クォータ・検出タイプは導入前に公式で確認する。", 6.35, 0.5, "Limit note");
}

// ================================================================ Kiro
pres.addSection({ title: "Kiroでの扱い" });
{
  const s = content("Kiroでの扱い:任せること・任せないこと", "Kiroでの扱い");
  tcard(s, 0.6, 1.5, 5.96, 4.9, "Card kiro1", "Kiroに任せられること", "Terraformの作成・修正(detector・保護プラン・エクスポート・EventBridge・SNS)\n検出結果の読み取りと整理(表にまとめる、見どころの解説)\n抑制ルール・NFWのdropルール案の作成(IaCとして、PRまで)\n方式設計書・パラメータシートの下書き", { tsize: 22, bsize: 17 });
  tcard(s, 6.77, 1.5, 5.96, 4.9, "Card kiro2", "人が決める・Kiroに任せないこと", "detectorの無効化、検出結果のアーカイブ、抑制ルールの作成の実行(承認が要る)\n遮断・隔離の実行(本番の通信を止めうる)\n通知先・夜間の受け手・保管期間の決定\n検出結果を外部AIに渡してよいかの判断", { tsize: 22, bsize: 17 });
  note(s, "Kiroは実際には動かしていない。公式の使い方(Spec・Steering)と02・07の進め方をもとにした整理。", 6.75);
}
{
  const s = content("KiroでGuardDutyの設定変更を依頼する流れ", "Kiroでの扱い");
  steps(s, [
    ["Specを作らせる", "「重大度Mediumも通知したい。対象は terraform/guardduty.tf。Specを作って」"],
    ["planまで", "「タスクを実行。fmt・validate・planまで。applyはしないで」"],
    ["PRにさせる", "「PRを作って。本文にplanの要約・影響範囲・切り戻しを」"],
    ["反映後に確かめる", "「list-detectorsとget-detectorで状態を読み取りで確認して表で」"],
  ], 0.6, 1.5, 12.13, 2.4, 4, "Ask");
  banner(s, "「反映して」とは頼まない。頼むのは「IaCを直してplanまで出し、PRに」まで。本番への反映は人の承認のあと、CI/CDが行う。", 4.2, 1.0, "Ask note");
  tcard(s, 0.6, 5.4, 12.13, 1.3, "Card ask", "あいまいな頼み方は避ける", "「GuardDutyを止めておいて」「その検出は消して」のような依頼は、権限があればAPIで直接変えてしまうおそれがある。", { tsize: 18, bsize: 15 });
}
{
  const s = content("CLIの結果をKiroで使う(読み取り専用)", "Kiroでの扱い");
  tcard(s, 0.6, 1.5, 5.96, 3.4, "Card cli1", "見られるもの", "aws guardduty list-detectors / get-detector(有効化と保護プランの状態)\nlist-findings / get-findings(検出結果)\nterraform plan -refresh-only(IaCとのずれ)", { tsize: 20, bsize: 16 });
  tcard(s, 6.77, 1.5, 5.96, 3.4, "Card cli2", "使い方", "Kiroのターミナルで実行するか、チャットで#を打ってTerminalを選ぶ。\n「HighとCriticalの検出結果を表にして。設定は変えないで」のように頼む。", { tsize: 20, bsize: 16 });
  banner(s, "渡す権限は参照系(guardduty:Get* / List*)だけ。SSOの一時的な資格情報で渡す。書き込みを防ぐのは権限であり、Steeringの決まりだけに頼らない。", 5.15, 1.15, "Cli note");
  note(s, "出典: 02・07と同じ方針。検出結果の中身(IP・ID)が外部のAIに送られる点に注意。", 6.5);
}
{
  const s = content("Steering・Hooksの例", "Kiroでの扱い");
  tcard(s, 0.6, 1.5, 6.6, 4.6, "Card steer", "Steering(.kiro/steering/guardduty.md)", "- apply、aws guardduty の書き込み系コマンド(update-*・archive-*・create-filter・delete-* など)は実行しない\n- 変更するのは terraform/ の下だけ\n- 抑制ルールを作るときは、条件・理由・見直し日をPRに書く\n- 検出結果を貼るときはIP・アカウントIDを伏せる", { tsize: 18, bsize: 15 });
  tcard(s, 7.4, 1.5, 5.33, 4.6, "Card hook", "Hooks", "保存時に terraform fmt と validate\n抑制ルールの変更があったら、条件が広すぎないか確認\nfeatureの無効化(DISABLED)があったらPRで警告", { tsize: 18, bsize: 15 });
  note(s, "出典: 02のSteering例をGuardDuty向けに当てはめた当方の案。", 6.75);
}
{
  const s = content("Terraformの構成(サンプル)", "Kiroでの扱い");
  tbl(s, ["リソース", "内容"], [
    ["aws_guardduty_detector", "有効化。更新の出力間隔(15分)"],
    ["aws_guardduty_detector_feature", "保護プランごとのオン・オフ(S3・EBSマルウェア=有効、他は無効)"],
    ["aws_guardduty_publishing_destination", "S3へのエクスポート(KMS暗号化。宛先は既存)"],
    ["aws_cloudwatch_event_rule / target", "重大度7以上の検出結果を拾う(入力トランスフォーマーで1行の文面に)"],
    ["aws_cloudwatch_log_group / resource_policy", "検出結果をCloudWatch Logsにも残す(EventBridgeの書き込みを許可)"],
    ["aws_sns_topic / policy / subscription", "通知(メール購読)"],
  ], [5.2, 6.93], 1.5, 0.55, 13, "Tf table");
  stat(s, "15", "plan(オフライン)で作成されるリソース数", 0.6, 5.4, 3.9, 1.3, "Stat tf");
  card(s, 4.7, 5.4, 8.03, 1.3, "Tf note bg", C.text1);
  s.addText("Terraform 1.9.8 + AWS provider 5.82.2で validate 成功。本物のAWSには未適用。", { x: 4.7, y: 5.4, w: 8.03, h: 1.3, fontSize: 16, color: C.background1, margin: 14, valign: "middle", isTextBox: true, objectName: "Tf note" });
}

// ---------------------------------------------------------------- closing
{
  const s = pres.addSlide({ masterName: "CLOSING", sectionTitle: "Kiroでの扱い" });
  s.addText("まとめと次のステップ", { placeholder: "title" });
  tcard(s, 0.6, 1.6, 5.96, 4.9, "Summary", "まとめ", "GuardDutyは、WAF・NFW・SGをすり抜けた不審な動きを検知する(ブロックはしない)。\n02の構成では、基本+S3+EC2マルウェアを有効にし、重大度7以上をEventBridge→SNSで通知、S3へエクスポート。\nExtended Threat Detectionは追加料金なしで有効。Criticalは最優先。\nKiroには参照権限だけを渡し、変更はIaC→PR→承認で行う。", { tsize: 22, bsize: 17, fill: C.background1 });
  tcard(s, 6.77, 1.6, 5.96, 4.9, "Next", "次のステップ", "RDS Protection・Runtime Monitoringの要否を決める。\n通知先と夜間の受け手、保管期間を決める。\nTerraformをテスト環境でapplyし、サンプル検出結果で通知・保存を確認する。\n料金を、実際の通信量から見積もる。\n公式ページで料金・検出タイプ・クォータを確認する。", { tsize: 22, bsize: 17, fill: C.background1 });
}
{
  const s = content("出典と、確かめていないこと", "Kiroでの扱い");
  tcard(s, 0.6, 1.5, 6.6, 5.0, "Card src", "主な出典(2026-11の検索結果)", "AWS GuardDuty ユーザーガイド(What is、Protection plans、Extended Threat Detection、quotas、Customizing threat detection、Exporting findings、EventBridge、Test findings)\nAWS Security Blog / AWS News Blog / AWS What's New\nAWS Summit Japan 2024「GuardDutyによるサイバーハイジーン」(Classmethodのレポート)\nAWS Black Belt 2018(古い)\nGitHub: awslabs/amazon-guardduty-tester、aws-samples/amazon-guardduty-automated-response-sample", { tsize: 18, bsize: 14 });
  tcard(s, 7.4, 1.5, 5.33, 5.0, "Card unk", "確かめていないこと", "公式ページを直接は開けていない(検索結果の要約による)\n料金の単価・保持期間・検出タイプの名前\nリストのファイルサイズの上限\n2025・2026年のAWS Summit JapanのGuardDuty資料(検索では見つからなかった)\nKiroとAWSの実環境での動作", { tsize: 18, bsize: 14 });
}

(async () => {
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("done", OUT);
})();
