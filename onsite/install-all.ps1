$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root
$Port = "18080"
$script:PythonExe = $null

function Test-PythonExe {
    param([string]$Exe)
    if (-not $Exe) { return $false }
    if ($Exe -like "*\WindowsApps\*") { return $false }
    if (-not (Test-Path $Exe)) { return $false }
    $prev = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        & $Exe -c "import sys; raise SystemExit(0 if sys.version_info >= (3, 11) else 1)" 2>$null
        return ($LASTEXITCODE -eq 0)
    } catch {
        return $false
    } finally {
        $ErrorActionPreference = $prev
    }
}

function Find-RealPython {
    $paths = New-Object System.Collections.Generic.List[string]
    foreach ($name in @("python", "python3", "py")) {
        $cmd = Get-Command $name -ErrorAction SilentlyContinue
        if ($cmd -and $cmd.Source) { $paths.Add($cmd.Source) | Out-Null }
    }
    foreach ($root in @(
            (Join-Path $env:LOCALAPPDATA "Programs\Python"),
            "$env:ProgramFiles\Python312",
            "$env:ProgramFiles\Python311",
            "${env:ProgramFiles(x86)}\Python312"
        )) {
        if (Test-Path $root) {
            Get-ChildItem -Path $root -Filter python.exe -Recurse -ErrorAction SilentlyContinue |
                ForEach-Object { $paths.Add($_.FullName) | Out-Null }
        }
    }
    foreach ($exe in ($paths | Select-Object -Unique)) {
        if (Test-PythonExe $exe) { return $exe }
    }
    return $null
}

function Install-PythonIfNeeded {
    $found = Find-RealPython
    if ($found) {
        $script:PythonExe = $found
        return
    }
    Write-Host "Installing Python 3.12 with winget. Approve UAC if Windows asks."
    $prev = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    winget install --id Python.Python.3.12 -e --scope user --accept-package-agreements --accept-source-agreements
    $ErrorActionPreference = $prev
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")
    $found = Find-RealPython
    if (-not $found) {
        Write-Host "Python install finished. Close this window, open a new PowerShell, and run INSTALL.bat again."
        exit 1
    }
    $script:PythonExe = $found
}

Write-Host "=== Insert Coin Toast x Makr Shakr ==="
Write-Host "Folder: $Root"
Install-PythonIfNeeded
Write-Host "Python: $script:PythonExe"

if (-not (Test-Path ".venv")) {
    Write-Host "Creating .venv ..."
    & $script:PythonExe -m venv .venv
}

$pip = Join-Path $Root ".venv\Scripts\pip.exe"
$py = Join-Path $Root ".venv\Scripts\python.exe"
& $py -m pip install --upgrade pip
& $py -m pip install -r (Join-Path $Root "requirements.txt")
New-Item -ItemType Directory -Force -Path (Join-Path $Root "data") | Out-Null

if (-not (Test-Path (Join-Path $Root ".env"))) {
    Copy-Item (Join-Path $PSScriptRoot "env.example") (Join-Path $Root ".env")
    Write-Host "Created .env. STOP. Paste Toast and live Makr secrets, then run INSTALL.bat again."
    exit 1
}

try { powercfg /change standby-timeout-ac 0 | Out-Null } catch {}
try { powercfg /change hibernate-timeout-ac 0 | Out-Null } catch {}

$Start = Join-Path $PSScriptRoot "start.ps1"
$TaskName = "InsertCoin-ToastMakr"
try {
    $action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$Start`"" -WorkingDirectory $Root
    $trigger = New-ScheduledTaskTrigger -AtLogOn
    $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
    $principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Limited
    Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null
    Write-Host "Autostart task installed."
} catch {
    Write-Host "Autostart skipped. Service will still start now."
}

$running = $false
try {
    $running = [bool](Get-NetTCPConnection -LocalPort ([int]$Port) -State Listen -ErrorAction SilentlyContinue)
} catch {}
if (-not $running) {
    Write-Host "Starting service on port $Port ..."
    Start-Process -FilePath "powershell.exe" -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$Start`"" -WorkingDirectory $Root -WindowStyle Minimized
    Start-Sleep -Seconds 6
}

$ok = $false
for ($i = 0; $i -lt 10; $i++) {
    try {
        $health = Invoke-RestMethod -Uri "http://127.0.0.1:$Port/health" -TimeoutSec 5
        Write-Host ("health {0} host={1} trigger={2} armed={3}" -f $health.status, $health.makrHost, $health.trigger, $health.productionDispatchArmed)
        $ok = $true
        break
    } catch {
        Start-Sleep -Seconds 2
    }
}

if (-not $ok) {
    Write-Host "Service did not answer /health yet. Check the start window for errors."
    exit 1
}

foreach ($path in @("/health/toast", "/health/makrshakr", "/mappings")) {
    try {
        $r = Invoke-RestMethod -Uri ("http://127.0.0.1:$Port" + $path) -TimeoutSec 45
        if ($path -eq "/mappings") {
            Write-Host ("mappings {0}" -f @($r).Count)
        } elseif ($path -eq "/health/toast" -and $r.pcClock) {
            Write-Host ("/health/toast {0}  PC clock: {1}" -f $r.status, $r.pcClock)
            if ($r.pcClock -ne "ok") { Write-Host "  -> The PC clock is wrong. Orders still flow, but run onsite\FIX-CLOCK.bat to correct it." }
        } else {
            Write-Host ("{0} {1}" -f $path, $r.status)
        }
    } catch {
        Write-Host ("{0} FAIL {1}" -f $path, $_.Exception.Message)
    }
}

Write-Host "Done. Leave this PC on and logged in. Toast Send on the 12 drinks goes to the robot."
