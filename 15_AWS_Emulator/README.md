# AWS Emulator で Terraform を試す(本物の AWS を使わずに)

**日本語** | [English](README.en.md)

AWS が 2026-11-11 に公開した **AWS Emulator**(ローカルで動く AWS の API の模擬環境)に、このリポジトリの Terraform を `apply` して、動作を確かめた記録と手順です。AWS アカウントも費用も要りません。
この資料は、公式の [発表ページ](https://aws.amazon.com/jp/about-aws/whats-new/2026/11/aws-emulator-now-available/)・ユーザーガイド(`docs.aws.amazon.com/emulator`)・GitHub(`aws/aws-emulator`)をもとに、実際にサンドボックス(Ubuntu 24.04)で試した結果です。**本物の AWS への `apply` は、まだ一度も行っていません。**

## 1. AWS Emulator とは(公式の説明から)

- 既存の AWS SDK / CLI / **Terraform** の呼び出し先を、ローカルのエミュレーターに向けて使う。アカウント・デプロイ不要で、ミリ秒単位で応答する。
- AWS の API モデルから生成されていて、対応している操作は、AWS と同じ結果・同じエラーを返す。**未対応の操作は `501 Not Implemented`。**
- 状態は**メモリ上だけ**(止めると消える)。リージョンに依存しない。**追加料金なし**。ソースは CC0(パブリックドメイン)。
- 公式の注意: ローカルでの開発・テスト用で、**本番用ではなく、IAM やセキュリティのテストには使えない**。

## 2. 入れ方

### Ubuntu / Debian(WSL の Ubuntu も同じ)
```bash
P=https://downloads.aws.com/aws-emulator/packages/aws-emulator/LTS/latest
curl -fsSLo aws-emulator.deb $P/aws-emulator_amd64.deb
curl -fsSLo aws-emulator.deb.sig $P/aws-emulator_amd64.deb.sig        # 署名(任意の確認)
curl -fsSLo aws-publishing.asc https://downloads.aws.com/keys/gpg/current.asc
gpg --import aws-publishing.asc
gpg --fingerprint ssm-publishing@amazon.com     # 98BC F336 A3BE 53B7 34E9 67C5 2E5B F49B D940 F624 と一致すること
gpg --verify aws-emulator.deb.sig aws-emulator.deb    # "Good signature" が出ること
sudo apt-get install -y ./aws-emulator.deb
aws-emulator -v
```
- パッケージは約 290 MB。arm64 の PC は、`amd64` を `arm64` に変える。
- 起動(**テレメトリーは既定で有効**なので、環境変数で無効にする):
```bash
EMULATOR_TELEMETRY=off aws-emulator -p 9297
```
`https://127.0.0.1:9297` で待ち受ける。止めるときは Ctrl+C(状態も消える)。

### Windows(Docker Desktop を使う場合)
公式は、ビルド済みのイメージを配布していません。公式の Dockerfile(Amazon Linux 2023 のイメージに RPM を入れる)を、自分でビルドします。詳しくは、公式の [Getting started with Docker](https://docs.aws.amazon.com/emulator/latest/userguide/getting-started-docker.html)。この手順は、**このサンドボックスでは Docker を動かしておらず、未確認**です。会社の PC では、Docker Desktop のライセンスや、ダウンロード先(`downloads.aws.com`)への接続が許可されているかも確認してください。WSL(Ubuntu)が使えるなら、上の Ubuntu の手順のほうが簡単です。

## 3. Terraform から使う(接続の設定)

エミュレーターが作る、接続用のファイル(`~/.aws/emulator/<ポート>/`)を指定します。

```bash
E=~/.aws/emulator/9297
export AWS_ENDPOINT_URL=https://127.0.0.1:9297
export AWS_CA_BUNDLE=$E/ca.pem
export AWS_SHARED_CREDENTIALS_FILE=$E/emulator_credentials
export AWS_DEFAULT_REGION=ap-northeast-1
unset AWS_PROFILE AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY
terraform init && terraform apply
```
- 認証情報も、エミュレーターが作る専用のもの(本物の AWS のキーではない)。アカウント ID は固定で `000000000000`。
- 本物の AWS に戻すときは、これらの環境変数を外す(`unset`)。**外し忘れると、本物ではなくエミュレーターに作ってしまう**ので、ターミナルを分けるのがおすすめ。
- Windows の PowerShell では、`$env:AWS_ENDPOINT_URL = "..."` の形で同じ変数を設定する。

## 4. このリポジトリの Terraform での検証結果(2026-12-08、AWS Emulator 1.0.1111)

`test-terraform.sh` で、4 つのスタックを、**作成 → 2 回目の `plan`(No changes) → 削除**まで流しました。

| スタック | 作成できた数 | 2 回目の plan | 削除 | 備考 |
|---|---|---|---|---|
| `12_VPC入門`(インターネットゲートウェイ込み) | 8 | No changes | OK | VPC・サブネット・ルートテーブルなど |
| `09_GuardDuty資料` | 15 | No changes | OK | detector・保護プラン・EventBridge・SNS・S3 エクスポートなど |
| `14_PaloAlto_VMSeries入門` | 14 | No changes | OK | EC2 インスタンス・ENI・EIP を含む(AMI は架空の ID) |
| `07_AWS_WAFとKiro調査` | **83** | No changes | OK | Network Firewall・WAF・NAT・VGW・DX ゲートウェイと VIF・アラームを含む |

エミュレーターは、本物の AWS と同じように、**前提が足りないとエラーを返しました**(例: エクスポート先の S3 バケットが無いと、GuardDuty の登録が失敗。キーペアが無いと、EC2 の作成が失敗)。それぞれ、先に作る必要があるものとして、手順書に書いてあります。

### この検証で見つかった不具合(修正済み)

`validate` とオフライン `plan` では見つからず、**エミュレーターで `apply` して初めて分かった**ものです。

| 不具合 | 内容 | 修正 |
|---|---|---|
| セキュリティグループのルールの説明に日本語 | AWS は、この項目に使える文字を ASCII の一部に限る。本物の AWS でも失敗する | `07` の `security.tf` の説明を英語に |
| Direct Connect ゲートウェイの関連付けに `allowed_prefixes` | VGW への関連付けでは指定できない(広告されるのは VPC の CIDR)。TGW の場合だけ指定できる | `07` の `directconnect.tf` から削除(変数も削除) |

## 5. 限界(エミュレーターでは分からないこと)

- **会社のポリシー**(`CreatedBy` タグがないと VPC を作れない、など)は再現されない。本物の AWS で初めて出るエラーがある。
- **IAM・権限・セキュリティ**の検証はできない(公式の注意)。
- **Marketplace の AMI、PAN-OS、GuardDuty の実際の検出、WAF のルールの実際の遮断、通信の疎通**は確認できない。作成できる = 動く、ではない。
- 応答の細部が、本物の AWS と違う可能性がある(公式も「忠実度」を継続して改善中と説明)。
- 未対応の操作は `501`。今回の 4 スタックでは、出なかった。
- 状態はメモリ上だけで、エミュレーターを止めると消える(Terraform の `tfstate` と食い違うので、止めたら state も捨てる)。

## 6. 使いどころ

1. **本物の AWS に入れる前の、`apply` の練習と確認**(共用アカウントに、無用なリソースを作らずに済む)。
2. Terraform を直したあとの、**素早い動作確認**(数十秒)。
3. 手順書の例(`11_Terraform投入手順`)の、**コマンドの練習**。

そのあと、本物の AWS では、`plan` を読み、承認を得てから `apply` する流れは変わりません。

## 7. 自動で確認するスクリプト

`test-terraform.sh`(Ubuntu / WSL 用の bash)。エミュレーターを起動してから実行します。事前に `pip install boto3` と、`terraform` が要ります。

```bash
EMULATOR_TELEMETRY=off aws-emulator -p 9297 &
./test-terraform.sh          # 4 つとも
./test-terraform.sh 12 09    # 一部だけ
```
- 事前に必要なもの(S3 バケット、KMS キー、キーペア、Direct Connect の接続)は、スクリプトがエミュレーター上に作る。
- 結果は、`OK`(作成・2 回目の plan が No changes・削除がすべて成功)か `CHECK` で表示される。

## 参考

- 発表ページ(日本語): [AWS Emulator が利用可能に](https://aws.amazon.com/jp/about-aws/whats-new/2026/11/aws-emulator-now-available/)
- ユーザーガイド: [Getting started on Linux](https://docs.aws.amazon.com/emulator/latest/userguide/getting-started-linux.html)、[Getting started with Docker](https://docs.aws.amazon.com/emulator/latest/userguide/getting-started-docker.html)、[Fidelity](https://docs.aws.amazon.com/emulator/latest/userguide/fidelity.html)
- ソース: [aws/aws-emulator](https://github.com/aws/aws-emulator)
- 試した記事: [AWS Emulator がリリースされたので試してみた(Classmethod)](https://dev.classmethod.jp/en/articles/aws-emulator-local-try/)
