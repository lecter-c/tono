# Tono 1-Click Windows Installer
# Usage: irm https://raw.githubusercontent.com/lecter-c/tono/master/install.ps1 | iex
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$repo = 'lecter-c/tono'
$dest = Join-Path ([IO.Path]::GetTempPath()) ("Tono-Setup-" + [guid]::NewGuid().ToString('N') + ".exe")

Write-Host ''
Write-Host '  Tono kuruluyor...' -ForegroundColor Cyan

# Latest release -> the Tauri installer (*-setup.exe)
$release = Invoke-RestMethod -Uri "https://api.github.com/repos/$repo/releases/latest" -Headers @{ 'User-Agent' = 'Tono-Installer' }
$asset = $release.assets | Where-Object { $_.name -like '*-setup.exe' } | Select-Object -First 1
if (-not $asset) { throw 'Kurulum dosyasi (*-setup.exe) son surumde bulunamadi.' }

Write-Host "  Indiriliyor: $($asset.name)" -ForegroundColor DarkGray
Invoke-WebRequest -Uri $asset.browser_download_url -OutFile $dest -UseBasicParsing

# Calistirmadan once imza kontrolu (yalnizca uyari; durdurmaz)
$sig = Get-AuthenticodeSignature $dest
if ($sig.Status -ne 'Valid' -and $sig.Status -ne 'NotSigned') {
  Write-Warning "Yukleyicinin dijital imzasi gecersiz; dosya degistirilmis olabilir."
}

# /P = passive (progress only, no questions); /R = start Tono when done
Start-Process -FilePath $dest -ArgumentList '/P', '/R' -Wait
Remove-Item -Path $dest -Force -ErrorAction SilentlyContinue

Write-Host '  Tono basariyla kuruldu!' -ForegroundColor Green
