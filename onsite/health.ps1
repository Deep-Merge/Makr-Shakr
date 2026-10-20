$ErrorActionPreference = "Stop"
$Port = if ($env:ONSITE_PORT) { $env:ONSITE_PORT } else { "18080" }
$base = "http://127.0.0.1:$Port"

function Show-Json($path) {
    Write-Host "---- $path ----"
    try {
        $r = Invoke-RestMethod -Uri ($base + $path) -TimeoutSec 45
        $r | ConvertTo-Json -Depth 6
    } catch {
        Write-Host $_.Exception.Message
    }
}

Show-Json "/health"
Show-Json "/health/toast"
Show-Json "/health/makrshakr"
Show-Json "/mappings"
