@echo off
setlocal
cd /d "%~dp0"
title Ticketyn - Server lokal
where node >nul 2>&1
if errorlevel 1 goto install
node -e "if(+process.versions.node.split('.')[0]<24)process.exit(1)"
if errorlevel 1 goto install
node --no-warnings server.js --open
if errorlevel 1 pause
exit /b
:install
echo Pasang Node.js versi 24 LTS atau lebih baru dari https://nodejs.org/
echo Setelah pemasangan selesai, buka lagi Mulai.cmd.
pause
