$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$Out = Join-Path $Root "_pack\InsertCoin-Integration"
if (Test-Path $Out) { Remove-Item $Out -Recurse -Force }
New-Item -ItemType Directory -Force -Path $Out | Out-Null

$copy = @(
    "app",
    "onsite",
    "requirements.txt",
    "README.md"
)
foreach ($item in $copy) {
    $src = Join-Path $Root $item
    $dst = Join-Path $Out $item
    New-Item -ItemType Directory -Force -Path (Split-Path $dst) | Out-Null
    Copy-Item $src $dst -Recurse -Force
}

if ($args -contains "-WithEnv" -and (Test-Path (Join-Path $Root ".env"))) {
    Copy-Item (Join-Path $Root ".env") (Join-Path $Out ".env")
    Write-Host "Included .env (do not email this zip)."
}

Write-Host "Pack ready: $Out"
Write-Host "Copy that folder to the restaurant PC with AnyDesk."
