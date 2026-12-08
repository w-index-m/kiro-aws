#!/usr/bin/env bash
# Run this repository's Terraform (12, 09, 14, 07) against a local AWS Emulator and report the result.
# Needs: aws-emulator running (see README), terraform, python3 with boto3 (pip install boto3), curl.
# Nothing here touches real AWS: every call goes to https://127.0.0.1:$PORT with the emulator's own credentials.
#
#   aws-emulator -p 9297 &            # in another terminal (EMULATOR_TELEMETRY=off to disable telemetry)
#   ./test-terraform.sh               # all four stacks
#   ./test-terraform.sh 12 09         # only some of them
set -u
PORT="${PORT:-9297}"
EMU="$HOME/.aws/emulator/$PORT"
REPO="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$(mktemp -d)"
ONLY=("$@")

export AWS_ENDPOINT_URL="https://127.0.0.1:$PORT"
export AWS_CA_BUNDLE="$EMU/ca.pem"
export AWS_SHARED_CREDENTIALS_FILE="$EMU/emulator_credentials"
export AWS_DEFAULT_REGION="ap-northeast-1"
export TF_IN_AUTOMATION=1
unset AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_PROFILE

if ! curl -sf --cacert "$AWS_CA_BUNDLE" "$AWS_ENDPOINT_URL/__admin/health" >/dev/null; then
  echo "AWS Emulator is not reachable at $AWS_ENDPOINT_URL (start it: aws-emulator -p $PORT)"; exit 1
fi

# Things the stacks expect to exist already (like in real AWS): S3 buckets, a KMS key, a key pair, DX connections.
eval "$(python3 - <<'PY'
import boto3, os, configparser
c = configparser.ConfigParser(); c.read(os.environ["AWS_SHARED_CREDENTIALS_FILE"])
kw = dict(endpoint_url=os.environ["AWS_ENDPOINT_URL"], verify=os.environ["AWS_CA_BUNDLE"], region_name="ap-northeast-1",
          aws_access_key_id=c["default"]["aws_access_key_id"], aws_secret_access_key=c["default"]["aws_secret_access_key"])
s3, kms, ec2, dx = (boto3.client(n, **kw) for n in ("s3", "kms", "ec2", "directconnect"))
for b in ("emu-guardduty-findings", "shop-prd-flowlog-bucket", "shop-prd-nfw-logs"):
    try: s3.create_bucket(Bucket=b, CreateBucketConfiguration={"LocationConstraint": "ap-northeast-1"})
    except Exception: pass
key = kms.create_key(Description="emulator test")["KeyMetadata"]["Arn"]
try: ec2.create_key_pair(KeyName="my-keypair")
except Exception: pass
a = dx.create_connection(location="EQTK1", bandwidth="1Gbps", connectionName="dx-a")["connectionId"]
b = dx.create_connection(location="EQOS1", bandwidth="1Gbps", connectionName="dx-b")["connectionId"]
print(f'KEY_ARN="{key}"; DXA="{a}"; DXB="{b}"')
PY
)"

want() { [ ${#ONLY[@]} -eq 0 ] && return 0; for x in "${ONLY[@]}"; do [ "$x" = "$1" ] && return 0; done; return 1; }
RESULTS=()

run_case() {  # name  source-dir  tfvars-text
  local name="$1" src="$2" vars="$3" d="$WORK/$1" log
  mkdir -p "$d"; cp "$src"/*.tf "$d"/; printf '%s\n' "$vars" > "$d/terraform.tfvars"; cd "$d" || return
  log="$d/run.log"
  terraform init -input=false -no-color > "$log" 2>&1 || { RESULTS+=("$name: init FAILED (see $log)"); return; }
  terraform apply -auto-approve -input=false -no-color >> "$log" 2>&1; local a=$?
  local added; added="$(grep -c 'Creation complete' "$log")"
  terraform plan -input=false -no-color > "$d/plan2.log" 2>&1
  local noch="NO"; grep -q 'No changes' "$d/plan2.log" && noch="yes"
  terraform destroy -auto-approve -input=false -no-color > "$d/destroy.log" 2>&1; local x=$?
  local ok="OK"; { [ $a -ne 0 ] || [ $x -ne 0 ] || [ "$noch" != yes ]; } && ok="CHECK"
  RESULTS+=("$name: $ok  created=$added  apply_exit=$a  second_plan_no_changes=$noch  destroy_exit=$x  (log: $log)")
}

want 12 && run_case "12_VPC" "$REPO/12_VPC入門" $'extra_tags = { CreatedBy = "emulator-test" }\nenable_internet_gateway = true'
want 09 && run_case "09_GuardDuty" "$REPO/09_GuardDuty資料/terraform" $'system = "shop"\nenv = "prd"\nowner = "test"\ncost_center = "CC0000"\nfindings_bucket_arn = "arn:aws:s3:::emu-guardduty-findings"\nfindings_kms_key_arn = "'"$KEY_ARN"'"'
want 14 && run_case "14_VM-Series" "$REPO/14_PaloAlto_VMSeries入門" $'ami_id = "ami-0123456789abcdef0"\nkey_name = "my-keypair"\nadmin_cidr = "203.0.113.10/32"\nextra_tags = { CreatedBy = "emulator-test" }'
if want 07; then
  v="$(sed -e "s/dxcon-xxxxxxxx/$DXA/" -e "s/dxcon-yyyyyyyy/$DXB/" "$REPO/07_AWS_WAFとKiro調査/terraform/terraform.tfvars")"
  run_case "07_Network_WAF" "$REPO/07_AWS_WAFとKiro調査/terraform" "$v"
fi

echo; echo "===== Result ====="; printf '%s\n' "${RESULTS[@]}"; echo "(work dir: $WORK)"
