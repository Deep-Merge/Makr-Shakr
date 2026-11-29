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

$dist = Join-Path $Root "dashboard\dist"
if (Test-Path (Join-Path $dist "index.html")) {
    $dst = Join-Path $Out "dashboard\dist"
    New-Item -ItemType Directory -Force -Path (Split-Path $dst) | Out-Null
    Copy-Item $dist $dst -Recurse -Force
    Write-Host "Included dashboard (served at http://127.0.0.1:18080/dashboard/)."
} else {
    Write-Host "Dashboard not built - run 'npm run build' in dashboard\ first to include it."
}

if ($args -contains "-WithEnv" -and (Test-Path (Join-Path $Root ".env"))) {
    Copy-Item (Join-Path $Root ".env") (Join-Path $Out ".env")
    Write-Host "Included .env (do not email this zip)."
}

Write-Host "Pack ready: $Out"
Write-Host "Copy that folder to the restaurant PC with AnyDesk."
