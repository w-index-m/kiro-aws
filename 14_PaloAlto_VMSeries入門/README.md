# Palo Alto VM-Series を AWS に立てる Terraform(入門用)

**日本語** | [English](README.en.md)

AWS Marketplace の **Palo Alto VM-Series**(EC2 で動く仮想ファイアウォール)を 1 台立てる、1 ファイル(`main.tf`)の Terraform です。
Terraform 1.9.8 + AWS provider 5.82.2 で `validate` 成功、ダミー認証情報のオフライン `plan` で「**14 to add**」を確認済みです(ダミーの AMI ID・キーペア名を使用)。**本物の AWS には未適用で、Marketplace の AMI や PAN-OS の動作は未確認**です。

> **先に読む注意**
> - VM-Series は **EC2 の時間課金 + ライセンス費用**がかかります。共用のアカウントで、許可なく作らないでください。
> - **Marketplace での登録(サブスクライブ)が先に必要**です(利用規約への同意。Terraform ではできません)。権限・承認が要ることがあります。
> - 最初は **`plan` までで止めて**、内容を読んでから `apply` してください。使い終わったら `terraform destroy` で消します。

## 作られるもの

| リソース | 内容 |
|---|---|
| VPC | 専用(既定 `10.100.0.0/24`)。既存の VPC・オンプレと重ならない範囲にする |
| サブネット 2 つ | 管理用(`10.100.0.0/26`、インターネットあり)・データ用(`10.100.0.64/26`) |
| インターネットゲートウェイ・ルート | 管理用サブネットだけインターネットに出る |
| セキュリティグループ 2 つ | 管理用: **自分の IP からの 443・22 だけ**許可。データ用: VPC 内からの通信 |
| ネットワークインターフェース 2 つ | eth0 = 管理、eth1 = データ(送信元・宛先チェックは無効) |
| EIP | 管理用に 1 つ(管理画面・SSH の接続先) |
| EC2 インスタンス | VM-Series 1 台(既定 `m5.xlarge`。要件は公式で確認) |

通信の検査ルール(ゾーン・NAT・ポリシー)は、起動後に **PAN-OS の画面・CLI** で設定します(このコードでは作りません)。

## 先に用意するもの

| 用意するもの | 内容・入手方法 |
|---|---|
| **Marketplace のサブスクライブ** | AWS コンソール → AWS Marketplace → 「Palo Alto Networks VM-Series」(BYOL か従量課金かを選ぶ)→ サブスクライブ。会社の承認が要る場合あり |
| **AMI ID**(`ami_id`) | 東京リージョンの VM-Series の AMI ID。EC2 → 「AMI カタログ」→「AWS Marketplace AMI」で探すか、サブスクライブ後の起動画面で確認(バージョンごとに違う) |
| **キーペア**(`key_name`) | 東京リージョンの EC2 → キーペア。**既存のもの**を使う(`.pem` ファイルは自分で保管) |
| **自分のグローバル IP**(`admin_cidr`) | 管理画面に入る IP。`/32` で指定。**`0.0.0.0/0` はエラーになる** |
| **ライセンス** | BYOL なら Palo Alto のライセンス(認証コード)が要る。従量課金(バンドル)なら AWS 請求に含まれる |
| **権限** | EC2・VPC・EIP の作成権限。会社のポリシーがタグ(`CreatedBy` など)を要求する場合は `extra_tags` で渡す |

## 使い方(Windows の PowerShell)

```powershell
mkdir C:\log\vmseries
cd C:\log\vmseries
# main.tf と terraform.tfvars.example をこのフォルダに置く(リポジトリから取得)
Copy-Item terraform.tfvars.example terraform.tfvars
notepad terraform.tfvars                      # 「要置換」の値を直して保存

$env:AWS_PROFILE = "shop-prd-sandbox"
terraform init
terraform validate
terraform plan -out=tfplan                    # 「Plan: 14 to add」を確認。ここで止める
terraform apply tfplan                        # 内容を読んで問題なければ(課金が始まる)
terraform output                              # management_ip・management_url
```

## 起動後の流れ(PAN-OS 側。未確認の一般的な流れ)

1. 起動して数分待つ(初回は 5〜10 分かかることがある)。
2. SSH で入る: `ssh -i <キーペアの .pem> admin@<management_ip>`。
3. `configure` → `set mgt-config users admin password`(パスワードを設定)→ `commit`。
4. ブラウザで `https://<management_ip>` を開き、admin でログインする。
5. ライセンスの有効化(BYOL は認証コード、従量課金は自動)、インターフェース・ゾーン・ルール・NAT の設定、`commit`。

## 「変更できない?」について

| 変更の対象 | 変更できるか |
|---|---|
| AMI(イメージ)の中身 | できない。バージョンアップは、新しい AMI で作り直す |
| ファイアウォールの設定(ルール・NAT・ゾーン) | **できる。** PAN-OS の画面・CLI・API、Panorama、または Terraform の `panos` プロバイダー |
| EC2 の部分(インスタンスタイプ・ネットワーク・セキュリティグループ) | Terraform で変更できる。種類によっては作り直しになる |

## 次の段階(足せるもの)

- ブートストラップ(S3 や user data で初期設定を自動投入)。Palo Alto が公開している Terraform モジュール(pan.dev)に部品がある。
- 複数インターフェース(信頼側・非信頼側・管理)、複数 AZ、ゲートウェイロードバランサーとの連携、`panos` プロバイダーでのルールのコード化。
- マネージド版の **Cloud NGFW for AWS**(インスタンスを持たない。専用の Terraform プロバイダー `cloudngfwaws`)。

## 片付け

```powershell
terraform destroy      # このコードが作ったものだけが消える
```
**VM-Series は時間課金なので、使わないときは必ず消してください。** `terraform.tfstate` は消さないこと。

## 参考(検索結果。公式ページは直接確認できていない)

- [Bootstrap the VM-Series Firewall(Palo Alto)](https://docs.paloaltonetworks.com/vm-series/deployment/public-cloud/bootstrap-the-vm-series-firewall)
- [pan.dev: VM-Series の Terraform モジュール(ブートストラップ)](https://pan.dev/terraform/docs/swfw/aws/vmseries/modules/bootstrap/)
- [Terraform Support for Cloud NGFW AWS(Palo Alto)](https://docs.paloaltonetworks.com/cloud-ngfw-aws/administration/firewall-as-code/cloud-ngfw-for-aws-terraform-provider)
