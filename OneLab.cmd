@echo off
setlocal DisableDelayedExpansion
title OneLab
where.exe node.exe >nul 2>nul
if errorlevel 1 (
  echo OneLab needs Node.js 22.13 or newer on PATH.
  echo Install Node.js, then open OneLab again.
  pause
  exit /b 1
)
node -e "const [major,minor]=process.versions.node.split('.').map(Number); process.exit(major>22||major===22&&minor>=13?0:1)"
if errorlevel 1 (
  echo Update Node.js to 22.13 or newer, then open OneLab again.
  pause
  exit /b 1
)
set "onelab_browser_flag=--open-browser"
if /i "%~1"=="--no-browser" set "onelab_browser_flag="
node "%~dp0scripts\preview-worker.mjs" --persistent %onelab_browser_flag%
if errorlevel 1 (
  pause
  exit /b 1
)
