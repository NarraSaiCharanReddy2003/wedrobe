@echo off
rem Double-click to try WedRobe with Claude: starts the app on this computer,
rem opens a temporary public https address with a Cloudflare quick tunnel,
rem and opens your browser at the Connect Claude page.
cd /d "%~dp0"
title WedRobe - tunnel (keep this window open)

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install it from https://nodejs.org and try again.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Installing packages. First time only, this takes a few minutes...
  call npm install
  if errorlevel 1 (
    echo npm install failed. Scroll up to see why.
    pause
    exit /b 1
  )
)

rem Start the app in its own window, unless it is already running.
powershell -NoProfile -Command "try { Invoke-WebRequest -Uri http://localhost:3000/ -UseBasicParsing -TimeoutSec 3 | Out-Null; exit 0 } catch { exit 1 }"
if errorlevel 1 (
  start "WedRobe app (keep this window open)" cmd /k "npm run local"
) else (
  echo The app is already running on http://localhost:3000, using it.
)

rem Start the tunnel in this window.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\tunnel.ps1"
pause
