# Tono 1-Click Windows Installer
# Usage: irm https://raw.githubusercontent.com/lecter-c/tono/master/install.ps1 | iex
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$repo = 'lecter-c/tono'
$setupPath = Join-Path $env:TEMP 'Tono-Setup.exe'

Write-Host ''
Write-Host '  Tono kuruluyor...' -ForegroundColor Cyan

# Latest release -> the Tauri installer (*-setup.exe)
$release = Invoke-RestMethod -Uri "https://api.github.com/repos/$repo/releases/latest" -Headers @{ 'User-Agent' = 'Tono-Installer' }
$asset = $release.assets | Where-Object { $_.name -like '*-setup.exe' } | Select-Object -First 1
if (-not $asset) { throw 'Kurulum dosyasi (*-setup.exe) son surumde bulunamadi.' }

Write-Host "  Indiriliyor: $($asset.name)" -ForegroundColor DarkGray
Invoke-WebRequest -Uri $asset.browser_download_url -OutFile $setupPath -UseBasicParsing

# /P = passive (progress only, no questions); /R = start Tono when done
Start-Process -FilePath $setupPath -ArgumentList '/P', '/R' -Wait
Remove-Item -Path $setupPath -Force -ErrorAction SilentlyContinue

Write-Host '  Tono basariyla kuruldu!' -ForegroundColor Green
