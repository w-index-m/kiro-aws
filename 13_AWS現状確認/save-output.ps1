<#
  Run a command, show its output on screen AND save it to a text file with a timestamp.
  This file is ASCII only on purpose, so Windows PowerShell 5.1 reads it correctly.

  Examples:
    .\save-output.ps1 -Name plan   -Command "terraform plan -no-color"
    .\save-output.ps1 -Name who    -Command "aws sts get-caller-identity"
    .\save-output.ps1 -Name vpcs   -Command "aws ec2 describe-vpcs --region ap-northeast-1 --output table"
    .\save-output.ps1 -Name check  -Command ".\check-aws.ps1"

  Output file: C:\log\<Name>-<yyyyMMdd-HHmm>.txt  (change with -Dir)
  Notes:
    - Save outside OneDrive. The output may contain account IDs and ARNs; mask them before sharing.
    - Do not use this for "aws configure" (a typed secret key would be recorded).
    - Do not commit the saved files to GitHub.
#>
param(
  [Parameter(Mandatory = $true)][string]$Name,
  [Parameter(Mandatory = $true)][string]$Command,
  [string]$Dir = "C:\log"
)

New-Item -ItemType Directory -Force -Path $Dir | Out-Null
$ts = Get-Date -Format "yyyyMMdd-HHmm"
$file = Join-Path $Dir "$Name-$ts.txt"

"# $ts" | Out-File -Encoding utf8 $file
"# $Command" | Out-File -Encoding utf8 -Append $file
"" | Out-File -Encoding utf8 -Append $file

Invoke-Expression $Command 2>&1 | ForEach-Object {
  $line = ($_ | Out-String).TrimEnd()
  Write-Host $line
  $line | Out-File -Encoding utf8 -Append $file
}

Write-Host ""
Write-Host "Saved: $file" -ForegroundColor Green
