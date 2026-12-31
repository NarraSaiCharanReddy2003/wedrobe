@echo off
rem Double-click to upload this folder to https://github.com/NarraSaiCharanReddy2003/wedrobe
rem node_modules, the local database, logs and .env files are skipped (see .gitignore).
cd /d "%~dp0"
title WedRobe - upload to GitHub

where git >nul 2>nul
if errorlevel 1 (
  echo Git is not installed. Install it from https://git-scm.com and try again.
  pause
  exit /b 1
)

if not exist .git git init
git config user.name >nul 2>nul || git config user.name "Narra Sai Charan Reddy"
git config user.email >nul 2>nul || git config user.email "NarraSaiCharanReddy2003@users.noreply.github.com"

git add -A
git commit -m "WedRobe v1" >nul 2>nul
git branch -M main
git remote remove origin >nul 2>nul
git remote add origin https://github.com/NarraSaiCharanReddy2003/wedrobe.git

echo.
echo Uploading to GitHub. If a GitHub sign-in window opens, sign in there.
echo.
git push -u origin main
if errorlevel 1 (
  echo.
  echo The upload did not finish. Scroll up to see why.
) else (
  echo.
  echo Done! Your code is at https://github.com/NarraSaiCharanReddy2003/wedrobe
)
pause
