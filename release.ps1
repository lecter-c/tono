<#
.SYNOPSIS
  Publishes a new Tono version to GitHub Releases so all users auto-update.
.EXAMPLE
  .\release.ps1 1.0.1
#>
param(
  [Parameter(Mandatory = $true)]
  [string]$Version
)

$ErrorActionPreference = 'Stop'
$cleanVersion = $Version.TrimStart('v', 'V')
if ($cleanVersion -notmatch '^\d+\.\d+\.\d+$') {
  Write-Error "Gecersiz surum formati: '$Version'. Ornek: 1.0.1"
  exit 1
}

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

# 0. On kontroller: temiz calisma agaci ve mevcut olmayan etiket
$dirty = git status --porcelain | Where-Object { $_ -notmatch 'tsconfig\.tsbuildinfo' }
if ($dirty) {
  throw "Calisma agaci temiz degil"
}
if (git tag -l "v$cleanVersion") {
  throw "Etiket zaten var: v$cleanVersion"
}

$committed = $false
try {
  # 1. Update package.json version
  $pkgPath = Join-Path $root 'package.json'
  $pkg = Get-Content $pkgPath -Raw
  $pkg = [regex]::Replace($pkg, '"version"\s*:\s*"[^"]+"', "`"version`": `"$cleanVersion`"", 1)
  Set-Content -Path $pkgPath -Value $pkg -NoNewline
  npm version $cleanVersion --no-git-tag-version --allow-same-version | Out-Null; if ($LASTEXITCODE -ne 0) { throw "Adim basarisiz ($LASTEXITCODE)" }

  # 1b. Ayni surumu Tauri dosyalarina yaz (yalnizca ilk eslesme; JSON yeniden yazilmaz)
  $tauriConfPath = Join-Path $root 'src-tauri\tauri.conf.json'
  $tauriConf = Get-Content $tauriConfPath -Raw
  $tauriConf = [regex]::new('"version"\s*:\s*"[^"]+"').Replace($tauriConf, "`"version`": `"$cleanVersion`"", 1)
  Set-Content -Path $tauriConfPath -Value $tauriConf -NoNewline

  $tauriCargoPath = Join-Path $root 'src-tauri\Cargo.toml'
  $tauriCargo = Get-Content $tauriCargoPath -Raw
  $tauriCargo = [regex]::new('(?m)^version\s*=\s*"[^"]+"').Replace($tauriCargo, "version = `"$cleanVersion`"", 1)
  Set-Content -Path $tauriCargoPath -Value $tauriCargo -NoNewline

  # 1c. Surum tutarliligi kontrolu (testler ve cargo update oncesi)
  $checkPkg = (Get-Content $pkgPath -Raw | ConvertFrom-Json).version
  $checkConf = (Get-Content $tauriConfPath -Raw | ConvertFrom-Json).version
  $checkCargo = [regex]::Match((Get-Content $tauriCargoPath -Raw), '(?m)^version\s*=\s*"([^"]+)"').Groups[1].Value
  if ($checkPkg -ne $cleanVersion -or $checkConf -ne $cleanVersion -or $checkCargo -ne $cleanVersion) {
    throw "Surum uyusmazligi: package.json=$checkPkg, src-tauri/tauri.conf.json=$checkConf, src-tauri/Cargo.toml=$checkCargo (beklenen: $cleanVersion)"
  }

  # 2. Update launcher/Cargo.toml version
  $cargoPath = Join-Path $root 'launcher\Cargo.toml'
  $cargo = Get-Content $cargoPath -Raw
  $cargo = [regex]::Replace($cargo, '(?m)^version\s*=\s*"[^"]+"', "version = `"$cleanVersion`"", 1)
  Set-Content -Path $cargoPath -Value $cargo -NoNewline

  # 2b. src-tauri/Cargo.lock'u yeni surumle esitle (paket adi: tono)
  cargo update -p tono --manifest-path src-tauri/Cargo.toml
  if ($LASTEXITCODE -ne 0) { throw "Adim basarisiz ($LASTEXITCODE)" }

  # 3. Verify tests & build before tagging
  npm test -- --run
  if ($LASTEXITCODE -ne 0) { throw "Adim basarisiz ($LASTEXITCODE)" }
  npx tsc --noEmit
  if ($LASTEXITCODE -ne 0) { throw "Adim basarisiz ($LASTEXITCODE)" }
  npm run build
  if ($LASTEXITCODE -ne 0) { throw "Adim basarisiz ($LASTEXITCODE)" }
  cargo test --manifest-path launcher/Cargo.toml
  if ($LASTEXITCODE -ne 0) { throw "Adim basarisiz ($LASTEXITCODE)" }

  # 4a. Commit (etiket ve push asagida, try disinda)
  git add package.json launcher/Cargo.toml launcher/Cargo.lock src-tauri/tauri.conf.json src-tauri/Cargo.toml src-tauri/Cargo.lock package-lock.json
  if ($LASTEXITCODE -ne 0) { throw "git add basarisiz ($LASTEXITCODE)" }
  git commit -m "chore(release): v$cleanVersion"
  if ($LASTEXITCODE -ne 0) { throw "Adim basarisiz ($LASTEXITCODE)" }
  $committed = $true
} catch {
  Write-Host "Hata: $_ -- surum dosyalari geri aliniyor" -ForegroundColor Red
  if (-not $committed) {
    git checkout HEAD -- package.json package-lock.json src-tauri/tauri.conf.json src-tauri/Cargo.toml src-tauri/Cargo.lock launcher/Cargo.toml launcher/Cargo.lock
    if ($LASTEXITCODE -ne 0) { Write-Host "UYARI: surum dosyalari geri alinamadi; 'git status' ile kontrol et." -ForegroundColor Yellow }
  }
  exit 1
}

# 4b. Etiket ve push — GitHub Actions builds & publishes Tono.exe automatically
git tag "v$cleanVersion"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
git push origin master
if ($LASTEXITCODE -ne 0) {
  $pushCode = $LASTEXITCODE
  git tag -d "v$cleanVersion" | Out-Null
  Write-Host "Push basarisiz; yerel etiket silindi, commit duruyor. Sorunu giderip 'git push' ve etiketi yeniden olustur." -ForegroundColor Red
  exit $pushCode
}
git push origin "v$cleanVersion"
if ($LASTEXITCODE -ne 0) {
  $pushCode = $LASTEXITCODE
  git tag -d "v$cleanVersion" | Out-Null
  Write-Host "Push basarisiz; yerel etiket silindi, commit duruyor. Sorunu giderip 'git push' ve etiketi yeniden olustur." -ForegroundColor Red
  exit $pushCode
}

Write-Host ""
Write-Host "v$cleanVersion yayinlandi! GitHub Actions Tono.exe'yi derleyip Releases'a yukleyecek." -ForegroundColor Green
Write-Host "Tum kullanicilarin Tono uygulamasinda otomatik guncelleme rozeti gorunecek." -ForegroundColor Cyan
