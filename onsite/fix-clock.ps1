# Sets this PC to Pacific Time and syncs its clock with Windows time servers.
# The middleware no longer depends on the PC clock for Toast, but a correct clock keeps logs readable.
$ErrorActionPreference = "Continue"
$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    Write-Host "Asking Windows for admin rights (approve the prompt) ..."
    Start-Process powershell.exe -Verb RunAs -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`""
    exit
}
Write-Host "Before: $(Get-Date -Format 'ddd yyyy-MM-dd HH:mm:ss')  ($((Get-TimeZone).Id))"
Set-TimeZone -Id "Pacific Standard Time"
Set-Service -Name w32time -StartupType Automatic
Start-Service w32time -ErrorAction SilentlyContinue
w32tm /config /manualpeerlist:"time.windows.com,0x9 pool.ntp.org,0x9" /syncfromflags:manual /reliable:no /update | Out-Null
Restart-Service w32time -Force
Start-Sleep -Seconds 2
w32tm /resync /force | Out-Null
# Windows "Set time automatically" toggle
Set-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Services\W32Time\Parameters" -Name Type -Value "NTP" -ErrorAction SilentlyContinue
Write-Host "After:  $(Get-Date -Format 'ddd yyyy-MM-dd HH:mm:ss')  ($((Get-TimeZone).Id))"
Write-Host ""
Write-Host "If that is not the current Olympia time, the PC cannot reach a time server: set it by hand in"
Write-Host "Settings > Time & language > Date & time. Then restart the PC (or the InsertCoin-ToastMakr task)."
Read-Host "Press Enter to close"
