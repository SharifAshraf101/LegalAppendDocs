@echo off
chcp 65001 >nul
title מערכת ניהול נספחים
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js אינו מותקן. התקן מ- https://nodejs.org והרץ שוב.
  echo.
  pause
  exit /b 1
)

if not exist node_modules (
  echo מתקין תלויות...
  call npm install
)
if not exist .next\BUILD_ID (
  echo בונה...
  call npm run build
)

node scripts/launch.mjs
pause
