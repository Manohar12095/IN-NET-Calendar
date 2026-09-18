@echo off
color 0a
title IN NET Calendar - Development Server
echo.
echo  ============================================================
echo       ___ _  _   _  _ ___ _____    ___      _               
echo      |_ _| \| | | \| | __|_   _|  / __|__ _| |___ _ _  __ _
echo       | || .` | | .` | _|  | |   | (__/ _` | / -_) ' \/ _` |
echo      |___|_|\_| |_|\_|___| |_|    \___\__,_|_\___|_||_\__,_|
echo.
echo  ============================================================
echo.

:: Change directory to the folder containing this script
cd /d "%~dp0"

:: Check if Node.js is available
where node >nul 2>&1
if errorlevel 1 (
    echo  [ERROR] Node.js is not installed or not in PATH.
    echo  Please install Node.js from https://nodejs.org
    pause
    exit /b 1
)

:: Check if node_modules exists, run install if missing
if not exist "node_modules\" (
    echo  [SETUP] First-time setup detected. Installing dependencies...
    echo  [SETUP] This may take a few minutes...
    echo.
    call npm install
    if errorlevel 1 (
        echo.
        echo  [ERROR] npm install failed. Check your internet connection and try again.
        pause
        exit /b 1
    )
    echo.
    echo  [SETUP] Dependencies installed successfully!
    echo.
)

:: Check if .env.local exists, create from example if not
if not exist ".env.local" (
    if exist ".env.example" (
        echo  [SETUP] Creating .env.local from .env.example...
        copy ".env.example" ".env.local" >nul
        echo  [SETUP] Done. Please edit .env.local and add your Supabase credentials.
        echo.
    ) else (
        echo  [WARNING] No .env.local found. Make sure your environment variables are configured.
        echo.
    )
)

:: Start the dev server in background and open browser after a short delay
echo  [INFO] Starting the development server at http://localhost:3000
echo  [INFO] The browser will open automatically once the server is ready.
echo.
echo  [INFO] Press CTRL+C to stop the server.
echo  ============================================================
echo.

:: Open browser after a 4-second delay (gives server time to start)
start /b cmd /c "ping 127.0.0.1 -n 5 >nul && start http://localhost:3000"

:: Start the dev server (blocks until closed)
call npm run dev

echo.
echo  [INFO] Server stopped.
pause
