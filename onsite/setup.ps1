$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

Write-Host "Project: $Root"

$python = Get-Command python -ErrorAction SilentlyContinue
if (-not $python) {
    Write-Host "Python is not installed. Install Python 3.12 from python.org (check Add to PATH), then run this again."
    exit 1
}

python -c "import sys; raise SystemExit(0 if sys.version_info >= (3, 11) else 1)"
if ($LASTEXITCODE -ne 0) {
    Write-Host "Need Python 3.11+."
    exit 1
}

if (-not (Test-Path ".venv")) {
    Write-Host "Creating .venv ..."
    python -m venv .venv
}

$pip = Join-Path $Root ".venv\Scripts\pip.exe"
$py = Join-Path $Root ".venv\Scripts\python.exe"
& $pip install --upgrade pip
& $pip install -r (Join-Path $Root "requirements.txt")

New-Item -ItemType Directory -Force -Path (Join-Path $Root "data") | Out-Null

if (-not (Test-Path (Join-Path $Root ".env"))) {
    Copy-Item (Join-Path $PSScriptRoot "env.example") (Join-Path $Root ".env")
    Write-Host "Created .env from onsite/env.example. Paste Toast and live Makr secrets before start."
} else {
    Write-Host ".env already exists. Leaving it."
}

Write-Host "Setup done. Next: fill .env if needed, then onsite\start.ps1"
& $py -c "from app.config import Settings; s=Settings(); print('host', s.makr_shakr_base_url); print('trigger', s.order_trigger); print('poller', s.poller_enabled); print('armed', s.allow_production_dispatch)"
