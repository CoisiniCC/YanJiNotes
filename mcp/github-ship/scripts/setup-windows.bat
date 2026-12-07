@echo off
setlocal
cd /d "%~dp0\.."

echo [github-ship] Installing dependencies...
call npm install
if errorlevel 1 (
  echo npm install failed. Please install Node.js 20+ first: https://nodejs.org/
  exit /b 1
)

echo.
echo [github-ship] Checking runner...
node bin\run.mjs
if errorlevel 1 (
  echo Runner check returned an error. If you only saw "running on stdio", that is OK for MCP.
)

echo.
echo ============================================
echo  NEXT: enable MCP inside Cursor (one click)
echo ============================================
echo 1. Make sure this repo root is open in Cursor
echo 2. Left sidebar open "Customize" / "自定义"
echo 3. Open "MCPs"
echo 4. Find "github-ship" and turn it ON / Approve
echo 5. Optional: set env GH_TOKEN in Windows or MCP env
echo ============================================
pause
