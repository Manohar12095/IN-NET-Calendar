@echo off
setlocal EnableExtensions

:: Always switch to the project directory with uppercase drive letter
set "ROOT_DIR=%~dp0"
set "DRIVE=%ROOT_DIR:~0,1%"
set "REST=%ROOT_DIR:~1%"
for %%L in (A B C D E F G H I J K L M N O P Q R S T U V W X Y Z) do if /i "%DRIVE%"=="%%L" set "DRIVE=%%L"
if "%REST:~0,1%"==":" (
  cd /d "%DRIVE%%REST%"
) else (
  cd /d "%ROOT_DIR%"
)

title IN NET Calendar - Local Launcher

echo ============================================================================
echo   IN NET Calendar  ^|  powered by IN NET CREATIONS
echo   Local Development ^& Production Launcher
echo ============================================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js was not found on PATH.
  echo Please install Node.js 20+ from https://nodejs.org/ and try again.
  pause
  exit /b 1
)

where npm.cmd >nul 2>nul
if errorlevel 1 (
  echo [ERROR] npm.cmd was not found on PATH.
  pause
  exit /b 1
)

if not exist "node_modules\" (
  echo [SETUP] Installing dependencies ^(first-time setup^)...
  call npm.cmd install
  if errorlevel 1 (
    echo [ERROR] Dependency installation failed.
    pause
    exit /b 1
  )
  echo.
)

if not exist ".env.local" (
  if exist ".env.example" (
    copy /y ".env.example" ".env.local" >nul
    echo [SETUP] Created .env.local from .env.example.
    echo         Please fill in your Supabase keys before signing in.
    echo.
  )
)

findstr /c:"your-project-ref.supabase.co" ".env.local" >nul 2>nul
if not errorlevel 1 (
  echo [NOTICE] .env.local still has placeholder Supabase values.
  echo          Update .env.local or press [6] to edit it in Notepad.
  echo.
)

set "ACTION=%~1"
if not "%ACTION%"=="" goto :dispatch

echo Choose how to run IN NET Calendar locally:
echo   [1] Start Dev Server + Auto-Open Browser   ^(Default - press Enter^)
echo   [2] Quick-Start Existing Production Build   ^(Fast offline/PWA test^)
echo   [3] Rebuild ^& Start Production Server       ^(Fresh next build + start^)
echo   [4] Run All Checks ^(test, typecheck, lint^)
echo   [5] Run Playwright E2E Browser Tests
echo   [6] Edit .env.local in Notepad
echo   [7] Push Local Changes to GitHub ^(push.bat^)
echo   [0] Exit
echo.
set /p "CHOICE=Enter choice [1]: "
if "%CHOICE%"=="" set "CHOICE=1"

if "%CHOICE%"=="1" set "ACTION=dev"
if "%CHOICE%"=="2" set "ACTION=start"
if "%CHOICE%"=="3" set "ACTION=prod"
if "%CHOICE%"=="4" set "ACTION=check"
if "%CHOICE%"=="5" set "ACTION=e2e"
if "%CHOICE%"=="6" set "ACTION=env"
if "%CHOICE%"=="7" set "ACTION=push"
if "%CHOICE%"=="0" exit /b 0

:dispatch
if /i "%ACTION%"=="dev" goto :run_dev
if /i "%ACTION%"=="start" goto :run_start_existing
if /i "%ACTION%"=="prod" goto :run_prod
if /i "%ACTION%"=="check" goto :run_checks
if /i "%ACTION%"=="e2e" goto :run_e2e
if /i "%ACTION%"=="env" goto :open_env
if /i "%ACTION%"=="push" goto :run_push

echo [ERROR] Unknown option "%ACTION%".
pause
exit /b 1

:pick_port
set "PORT=3000"
netstat -ano | findstr /R /C:":3000 .*LISTENING" >nul 2>nul
if errorlevel 1 goto :eof
echo [NOTICE] Port 3000 is already in use; switching local server to port 3001.
set "PORT=3001"
goto :eof

:launch_browser_when_ready
start "" /b powershell -NoProfile -Command "for ($i=0; $i -lt 45; $i++) { try { $r = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:%PORT%/api/health' -TimeoutSec 2; if ($r.StatusCode -eq 200) { Start-Process 'http://localhost:%PORT%'; break } } catch {}; Start-Sleep -Seconds 1 }"
goto :eof

:run_dev
call :pick_port
echo.
echo [START] Starting Next.js dev server on http://localhost:%PORT% ...
echo         Your browser will open automatically once ready.
echo         Press Ctrl+C to stop the server.
echo.
call :launch_browser_when_ready
set "NEXT_TELEMETRY_DISABLED=1"
call npm.cmd run dev -- -p %PORT%
if errorlevel 1 (
  echo.
  echo [ERROR] Dev server exited with an error.
  pause
  exit /b 1
)
exit /b 0

:run_start_existing
if not exist ".next\BUILD_ID" goto :run_prod
call :pick_port
echo.
echo [START] Starting existing production build on http://localhost:%PORT% ...
echo         Your browser will open automatically once ready.
echo         Press Ctrl+C to stop the server.
echo.
call :launch_browser_when_ready
set "NEXT_TELEMETRY_DISABLED=1"
call npm.cmd run start -- -p %PORT%
if errorlevel 1 (
  echo.
  echo [ERROR] Production server exited with an error.
  pause
  exit /b 1
)
exit /b 0

:run_prod
echo.
echo [BUILD] Building production bundle ^(with PWA /sw.js^)...
set "NEXT_TELEMETRY_DISABLED=1"
call npm.cmd run build
if errorlevel 1 (
  echo.
  echo [ERROR] Production build failed.
  pause
  exit /b 1
)
call :pick_port
echo.
echo [START] Starting production server on http://localhost:%PORT% ...
echo         Your browser will open automatically once ready.
echo         Press Ctrl+C to stop the server.
echo.
call :launch_browser_when_ready
call npm.cmd run start -- -p %PORT%
if errorlevel 1 (
  echo.
  echo [ERROR] Production server exited with an error.
  pause
  exit /b 1
)
exit /b 0

:run_checks
echo.
echo [1/3] Running Vitest unit tests...
call npm.cmd run test
if errorlevel 1 (
  echo [ERROR] Unit tests failed.
  if "%~1"=="" pause
  exit /b 1
)

echo.
echo [2/3] Running TypeScript check...
if exist "tsconfig.tsbuildinfo" del /f /q "tsconfig.tsbuildinfo" >nul 2>nul
call npm.cmd run typecheck
if errorlevel 1 (
  echo [ERROR] Typecheck failed.
  if "%~1"=="" pause
  exit /b 1
)

echo.
echo [3/3] Running ESLint...
call npm.cmd run lint
if errorlevel 1 (
  echo [ERROR] Lint failed.
  if "%~1"=="" pause
  exit /b 1
)

echo.
echo [OK] All checks passed.
if "%~1"=="" pause
exit /b 0

:run_e2e
echo.
echo [1/2] Building production bundle for E2E...
set "NEXT_TELEMETRY_DISABLED=1"
call npm.cmd run build
if errorlevel 1 (
  echo [ERROR] Production build failed.
  if "%~1"=="" pause
  exit /b 1
)

echo.
echo [2/2] Running Playwright E2E browser suite...
call npm.cmd run test:e2e
if errorlevel 1 (
  echo [ERROR] Playwright E2E tests failed.
  if "%~1"=="" pause
  exit /b 1
)

echo.
echo [OK] Build and Playwright E2E passed.
if "%~1"=="" pause
exit /b 0

:open_env
start "" notepad.exe ".env.local"
exit /b 0

:run_push
call "%ROOT_DIR%push.bat"
exit /b %errorlevel%
