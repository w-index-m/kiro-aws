# 10.0.0.0/25 の VPC を作る Terraform(入門用)

**日本語** | [English](README.en.md)

`main.tf`(1 ファイル)で、`ap-northeast-1` に **CIDR 10.0.0.0/25 の VPC を 1 つ**作ります。サブネット・ルート・ゲートウェイなどは作りません(VPC だけ)。
Terraform 1.9.8 + AWS provider 5.82.2 で `validate` 成功、ダミー認証情報のオフライン `plan` で「1 to add」を確認済みです。**本物の AWS には未適用**です。

## 作られるもの

| 項目 | 値 |
|---|---|
| リージョン | `ap-northeast-1`(変数 `region`) |
| CIDR | `10.0.0.0/25`(変数 `vpc_cidr`)= 128 個のアドレス |
| 名前(Name タグ) | `sample-vpc-25`(変数 `vpc_name`) |
| DNS 解決・DNS ホスト名 | 有効 |
| テナンシー | default |

VPC 自体に料金はかかりません(サブネット・NAT ゲートウェイなどを足すと別です)。

## 注意

- AWS の VPC の CIDR は **/16 〜 /28** の範囲です。`/25` は範囲内です。
- **/25 は 128 アドレス**で、サブネットごとに 5 つが AWS の予約になります。サブネットを切るなら、/26(64)や /27(32)などに分けます。
- **他の VPC やオンプレの IP 帯と重ならないか**を、先に確認してください(重なると、あとで接続できなくなります)。`10.0.0.0/25` はよく使われる範囲です。
- 作成後に CIDR を変えると、作り直し(forces replacement)になります。

## 使い方(Windows の PowerShell / VS Code のターミナル)

前提: AWS CLI と Terraform を入れ、`aws configure --profile ...` で認証を設定済みであること(`aws sts get-caller-identity` で確認)。**OneDrive の外のフォルダ**(例: `C:\work\vpc25`)で行います。

```powershell
# 1. このフォルダに main.tf を置く(コピーするか、リポジトリの ZIP から取り出す)
cd C:\work\vpc25
$env:AWS_PROFILE = "shop-prd-sandbox"      # 自分のプロファイル名
aws sts get-caller-identity                 # 意図したアカウントか確認

# 2. 準備と確認(AWS には何も作らない)
terraform init
terraform validate
terraform plan -out=tfplan                  # 「Plan: 1 to add」を確認

# 3. 作る
terraform apply tfplan

# 4. 確認
terraform output                            # vpc_id と vpc_cidr が出る
aws ec2 describe-vpcs --filters Name=cidr,Values=10.0.0.0/25 --query "Vpcs[].[VpcId,CidrBlock,State]" --output table
```

AWS コンソールの「VPC → お使いの VPC」にも、`sample-vpc-25` が表示されます。

### 値を変えたいとき

`main.tf` の `variable` の `default` を直すか、実行時に指定します。
```powershell
terraform plan -out=tfplan -var "vpc_cidr=10.0.0.0/24" -var "vpc_name=my-vpc"
```

### 会社のアカウントで「UnauthorizedOperation ... explicit deny」が出たとき

アカウントによっては、管理者が「作成時に特定のタグを付けないと VPC を作れない」ポリシー(例: `DenyCreateVpcWithoutCreatedByTag`)を入れています。エラーに `with an explicit deny in an identity-based policy: ...` と出たら、これです。**許可(Allow)があっても、明示的な拒否(Deny)が優先される**ので、ポリシーが求めるタグを付けて作ります。

1. ポリシーが求めるタグの**キーと値**を確認する(IAM → ポリシー → 該当のポリシー → JSON。見られなければ管理者に聞く)。キーの大文字・小文字も一致させる。
2. 同じフォルダに `terraform.tfvars` を作り、タグを書く(`main.tf` の `extra_tags` に渡される)。
```hcl
extra_tags = {
  CreatedBy = "<ポリシーが求める値(多くはユーザー名)>"
}
```
3. `terraform plan -out=tfplan`(古い `tfplan` は使えない)→ `terraform apply tfplan`。

サブネットなど、ほかのリソースにも同じタグが要る場合があります。

### 片付け(検証用アカウント)

```powershell
terraform destroy
```
作った VPC が削除されます。

## 次の段階(足せるもの)

サブネット(2 AZ)、インターネットゲートウェイ、ルートテーブル、セキュリティグループなど。`07_AWS_WAFとKiro調査/terraform` に、より完全な例があります。
