# 02_AWSネットワーク設計書サンプル(shop-prd-*)と同じ命名。実案件の値に置き換えること。
region      = "ap-northeast-1"
system      = "shop"
env         = "prd"
owner       = "security-team" # 要置換
cost_center = "CC0000"        # 要置換

findings_bucket_arn  = "arn:aws:s3:::shop-prd-guardduty-findings"                                         # 要置換(既存バケット)
findings_kms_key_arn = "arn:aws:kms:ap-northeast-1:111122223333:key/00000000-0000-0000-0000-000000000000" # 要置換(既存キー)

alert_min_severity = 7
alert_emails       = [] # 例: ["security@example.com"]
