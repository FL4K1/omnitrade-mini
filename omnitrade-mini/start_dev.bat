@echo off
echo ===================================================
echo Starting OmniTrade Mini Farcaster Environment Setup
echo ===================================================

cd /d "%~dp0"

echo Installing dependencies (this may take a minute)...
call npm install

echo Starting Vite development server...
call npm run dev

pause
