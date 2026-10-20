$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

$py = Join-Path $Root ".venv\Scripts\python.exe"
if (-not (Test-Path $py)) {
    Write-Host "Run onsite\setup.ps1 first."
    exit 1
}

if (-not (Test-Path (Join-Path $Root ".env"))) {
    Write-Host "Missing .env"
    exit 1
}

$Port = if ($env:ONSITE_PORT) { $env:ONSITE_PORT } else { "18080" }
Write-Host "Starting Toast x Makr Shakr on http://0.0.0.0:$Port"
& $py -m uvicorn app.main:app --host 0.0.0.0 --port $Port
