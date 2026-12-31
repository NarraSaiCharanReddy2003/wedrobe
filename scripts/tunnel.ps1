# Opens a temporary public https address for the local app, so Claude can reach its MCP server.
# Started by "Start WedRobe with Claude.cmd". Press Ctrl+C in this window to close the tunnel.

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$log = Join-Path $root "tunnel.log"
$urlFile = Join-Path $root "tunnel-url.txt"

function Find-Cloudflared {
  $cmd = Get-Command cloudflared -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $candidates = @(
    "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe",
    "$env:ProgramFiles\cloudflared\cloudflared.exe",
    "$env:LOCALAPPDATA\Microsoft\WinGet\Links\cloudflared.exe"
  )
  foreach ($c in $candidates) { if (Test-Path $c) { return $c } }
  $pkg = Get-ChildItem "$env:LOCALAPPDATA\Microsoft\WinGet\Packages" -Filter cloudflared*.exe -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($pkg) { return $pkg.FullName }
  return $null
}

Write-Host ""
Write-Host "  WedRobe - public tunnel for Claude" -ForegroundColor Magenta
Write-Host ""

$cf = Find-Cloudflared
if (-not $cf) {
  Write-Host "Installing Cloudflare's tunnel tool (cloudflared) with winget..." -ForegroundColor Yellow
  Write-Host "If winget asks you to accept its agreements, type Y and press Enter." -ForegroundColor Yellow
  winget install --id Cloudflare.cloudflared -e
  $env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")
  $cf = Find-Cloudflared
  if (-not $cf) {
    Write-Host "Couldn't find cloudflared after installing. Close this window and double-click the starter again." -ForegroundColor Red
    exit 1
  }
}
Write-Host "Using $cf"

Write-Host "Waiting for the app to start on http://localhost:3000 ..."
$ready = $false
for ($i = 0; $i -lt 120; $i++) {
  try {
    Invoke-WebRequest -Uri "http://localhost:3000/" -UseBasicParsing -TimeoutSec 5 | Out-Null
    $ready = $true
    break
  } catch { Start-Sleep -Seconds 2 }
}
if (-not $ready) {
  Write-Host "The app didn't start. Check the 'WedRobe app' window for an error." -ForegroundColor Red
  exit 1
}
Write-Host "App is running." -ForegroundColor Green

Remove-Item $log, $urlFile -ErrorAction SilentlyContinue
Write-Host "Opening the tunnel..."
$proc = Start-Process -FilePath $cf -ArgumentList @("tunnel", "--no-autoupdate", "--url", "http://localhost:3000") `
  -RedirectStandardError $log -RedirectStandardOutput "$log.out" -NoNewWindow -PassThru

$url = $null
for ($i = 0; $i -lt 60 -and -not $url; $i++) {
  Start-Sleep -Seconds 1
  try {
    if (Test-Path $log) {
      $m = Select-String -Path $log -Pattern "https://[a-z0-9-]+\.trycloudflare\.com" | Select-Object -First 1
      if ($m) { $url = $m.Matches[0].Value }
    }
  } catch { }
  if ($proc.HasExited) { break }
}
if (-not $url) {
  Write-Host "The tunnel didn't start. Details are in tunnel.log." -ForegroundColor Red
  exit 1
}
Set-Content -Path $urlFile -Value $url

# Give the new address a few seconds to go live before opening it.
for ($i = 0; $i -lt 30; $i++) {
  try { Invoke-WebRequest -Uri "$url/" -UseBasicParsing -TimeoutSec 10 | Out-Null; break } catch { Start-Sleep -Seconds 2 }
}

Write-Host ""
Write-Host "  Your public address:  $url" -ForegroundColor Green
Write-Host ""
Write-Host "  1. Log in as charan@wedrobe.demo (password WedRobe@2026) in the browser that just opened."
Write-Host "  2. On 'Connect your Claude', select 'Create my MCP link' (or 'Create a new link') and copy it."
Write-Host "  3. In Claude: Settings > Connectors > Add custom connector. Name: WedRobe. URL: paste the link."
Write-Host ""
Write-Host "  Keep this window and the 'WedRobe app' window open. Press Ctrl+C here to close the tunnel."
Write-Host "  The address changes every time you start the tunnel, so you'll need a new link each time."
Write-Host ""
Start-Process "$url/login?next=/dashboard/settings"
Wait-Process -Id $proc.Id
