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

# 1. Update package.json version
$pkgPath = Join-Path $root 'package.json'
$pkg = Get-Content $pkgPath -Raw
$pkg = [regex]::Replace($pkg, '"version"\s*:\s*"[^"]+"', "`"version`": `"$cleanVersion`"", 1)
Set-Content -Path $pkgPath -Value $pkg -NoNewline

# 2. Update launcher/Cargo.toml version
$cargoPath = Join-Path $root 'launcher\Cargo.toml'
$cargo = Get-Content $cargoPath -Raw
$cargo = [regex]::Replace($cargo, '(?m)^version\s*=\s*"[^"]+"', "version = `"$cleanVersion`"", 1)
Set-Content -Path $cargoPath -Value $cargo -NoNewline

# 3. Verify tests & build before tagging
npm test -- --run
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npx tsc --noEmit
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
cargo test --manifest-path launcher/Cargo.toml
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# 4. Commit, tag and push — GitHub Actions builds & publishes Tono.exe automatically
git add package.json launcher/Cargo.toml launcher/Cargo.lock
git commit -m "chore(release): v$cleanVersion"
git tag "v$cleanVersion"
git push origin master
git push origin "v$cleanVersion"

Write-Host ""
Write-Host "v$cleanVersion yayinlandi! GitHub Actions Tono.exe'yi derleyip Releases'a yukleyecek." -ForegroundColor Green
Write-Host "Tum kullanicilarin Tono uygulamasinda otomatik guncelleme rozeti gorunecek." -ForegroundColor Cyan
