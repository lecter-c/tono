# Tono 1-Click Windows Installer
# Usage: irm https://raw.githubusercontent.com/lecter-c/tono/master/install.ps1 | iex
$ErrorActionPreference = 'Stop'

$repo = 'lecter-c/tono'
$installDir = Join-Path $env:LOCALAPPDATA 'Tono'
$exePath = Join-Path $installDir 'Tono.exe'
$downloadUrl = "https://github.com/$repo/releases/latest/download/Tono.exe"

Write-Host ''
Write-Host '  Tono kuruluyor...' -ForegroundColor Cyan
New-Item -ItemType Directory -Force -Path $installDir | Out-Null

# Stop running Tono.exe gracefully before replacing if already installed
Get-Process -Name 'Tono' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 300

Write-Host "  Indiriliyor: $downloadUrl" -ForegroundColor DarkGray
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Invoke-WebRequest -Uri $downloadUrl -OutFile $exePath -UseBasicParsing

# Create Desktop & Start Menu shortcuts with embedded Tono icon
$desktop = [Environment]::GetFolderPath('Desktop')
$startMenu = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'
$wsh = New-Object -ComObject WScript.Shell

foreach ($dir in @($desktop, $startMenu)) {
  $lnkPath = Join-Path $dir 'Tono.lnk'
  $sc = $wsh.CreateShortcut($lnkPath)
  $sc.TargetPath = $exePath
  $sc.WorkingDirectory = $installDir
  $sc.IconLocation = "$exePath,0"
  $sc.Description = 'Tono — Spatial Audio Deck'
  $sc.Save()
}

Write-Host '  Tono basariyla kuruldu! Masaustune ve Baslat Menusune kisayol eklendi.' -ForegroundColor Green
Write-Host '  Tono baslatiliyor...' -ForegroundColor Cyan
Start-Process -FilePath $exePath -WorkingDirectory $installDir
