@echo off
setlocal EnableExtensions

:: Always switch to the project directory with uppercase drive letter
:: (handles spaces, brackets, UNC paths, and avoids Windows/Vitest cwd casing mismatch)
set "ROOT_DIR=%~dp0"
set "DRIVE=%ROOT_DIR:~0,1%"
set "REST=%ROOT_DIR:~1%"
for %%L in (A B C D E F G H I J K L M N O P Q R S T U V W X Y Z) do if /i "%DRIVE%"=="%%L" set "DRIVE=%%L"
if "%REST:~0,1%"==":" (
  cd /d "%DRIVE%%REST%"
) else (
  cd /d "%ROOT_DIR%"
)

title IN NET Calendar Launcher

echo ============================================================================
echo   IN NET Calendar  ^|  powered by IN NET CREATIONS
echo ============================================================================
echo.

:: Verify Node.js and npm.cmd are available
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

:: Install dependencies automatically if node_modules is missing
if not exist "node_modules\" (
  echo [SETUP] Installing dependencies ^(node_modules not found^)...
  call npm.cmd install
  if errorlevel 1 (
    echo [ERROR] Dependency installation failed.
    pause
    exit /b 1
  )
  echo.
)

:: Ensure .env.local exists
if not exist ".env.local" (
  if exist ".env.example" (
    copy /y ".env.example" ".env.local" >nul
    echo [SETUP] Created .env.local from .env.example.
  )
)

:: Warn gently if Supabase placeholders are still present
if exist ".env.local" (
  findstr /c:"your-project-ref.supabase.co" ".env.local" >nul 2>nul
  if not errorlevel 1 (
    echo [NOTICE] .env.local still contains placeholder Supabase keys.
    echo          The app will launch, and /login will show a setup banner until
    echo          you add your real NEXT_PUBLIC_SUPABASE_URL and keys.
    echo.
  )
)

set "ACTION=%~1"
if not "%ACTION%"=="" goto :dispatch

echo Choose how to run IN NET Calendar:
echo   [1] Start Dev Server + Open Browser  ^(Default - press Enter^)
echo   [2] Build ^& Start Production Server + Open Browser
echo   [3] Run Verification Checks ^(test, typecheck, lint^)
echo   [4] Build ^& Run Playwright E2E Browser Suite
echo   [5] Open .env.local in Notepad
echo   [6] Exit
echo.
set /p "CHOICE=Enter choice [1]: "
if "%CHOICE%"=="" set "CHOICE=1"

if "%CHOICE%"=="1" set "ACTION=dev"
if "%CHOICE%"=="2" set "ACTION=prod"
if "%CHOICE%"=="3" set "ACTION=check"
if "%CHOICE%"=="4" set "ACTION=e2e"
if "%CHOICE%"=="5" set "ACTION=env"
if "%CHOICE%"=="6" exit /b 0

:dispatch
if /i "%ACTION%"=="dev" goto :run_dev
if /i "%ACTION%"=="prod" goto :run_prod
if /i "%ACTION%"=="check" goto :run_checks
if /i "%ACTION%"=="e2e" goto :run_e2e
if /i "%ACTION%"=="env" goto :open_env

echo [ERROR] Unknown option "%CHOICE%%ACTION%".
pause
exit /b 1

:run_dev
echo.
echo [START] Launching Next.js dev server at http://localhost:3000 ...
echo         Press Ctrl+C to stop the server.
echo.
start "" /b cmd /c "timeout /t 3 /nobreak >nul & start "" http://localhost:3000"
call npm.cmd run dev
if errorlevel 1 (
  echo.
  echo [ERROR] Dev server exited with an error.
  pause
  exit /b 1
)
exit /b 0

:run_prod
echo.
echo [BUILD] Building production bundle...
set "NEXT_TELEMETRY_DISABLED=1"
call npm.cmd run build
if errorlevel 1 (
  echo.
  echo [ERROR] Production build failed.
  pause
  exit /b 1
)
echo.
echo [START] Starting production server at http://localhost:3000 ...
echo         Press Ctrl+C to stop the server.
echo.
start "" /b cmd /c "timeout /t 2 /nobreak >nul & start "" http://localhost:3000"
call npm.cmd run start
if errorlevel 1 (
  echo.
  echo [ERROR] Production server exited with an error.
  pause
  exit /b 1
)
exit /b 0

:run_checks
echo.
echo [CHECK] Running unit tests...
call npm.cmd run test
if errorlevel 1 (
  echo [ERROR] Unit tests failed.
  if "%~1"=="" pause
  exit /b 1
)

echo.
echo [CHECK] Running TypeScript check...
call npm.cmd run typecheck
if errorlevel 1 (
  echo [ERROR] Typecheck failed.
  if "%~1"=="" pause
  exit /b 1
)

echo.
echo [CHECK] Running ESLint...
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
echo [BUILD] Building production bundle for E2E...
set "NEXT_TELEMETRY_DISABLED=1"
call npm.cmd run build
if errorlevel 1 (
  echo [ERROR] Production build failed.
  if "%~1"=="" pause
  exit /b 1
)

echo.
echo [E2E] Running Playwright browser suite...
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
