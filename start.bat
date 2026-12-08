@echo off
setlocal
cd /d "%~dp0"
title Housing crisis visualisation

rem With Node.js 20.19 or later, run the Vite dev server. Otherwise serve the prebuilt site in dist.
where node >nul 2>nul || goto static
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=12)||(a===20&&b>=19)?0:1)" || goto static

if not exist node_modules\vite\package.json (
  echo Installing packages, this happens only once...
  call npm install --no-audit --no-fund || goto static
)

echo Starting the site. Close this window or press Ctrl+C to stop it.
call npm run dev -- --open
if errorlevel 1 goto static
goto :eof

:static
if not exist dist\index.html (
  echo Node.js 20.19 or later is needed, and no prebuilt site was found in dist.
  pause
  goto :eof
)
echo Serving the prebuilt site from dist.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1"
pause
