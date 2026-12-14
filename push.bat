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

title IN NET Calendar - GitHub Push Helper

echo ============================================================================
echo   IN NET Calendar  ^|  GitHub Push Helper
echo   Target: https://github.com/Manohar12095/IN-NET-Calendar.git
echo ============================================================================
echo.

where git >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Git was not found on PATH.
  echo Please install Git for Windows from https://git-scm.com/ and try again.
  pause
  exit /b 1
)

:: Ensure local git identity is configured
for /f "delims=" %%U in ('git config user.name 2^>nul') do set "GIT_USER=%%U"
for /f "delims=" %%E in ('git config user.email 2^>nul') do set "GIT_EMAIL=%%E"
if "%GIT_USER%"=="" git config user.name "Manohar"
if "%GIT_EMAIL%"=="" git config user.email "innetcreations@gmail.com"

:: Ensure origin remote is configured
git remote get-url origin >nul 2>nul
if errorlevel 1 (
  git remote add origin "https://github.com/Manohar12095/IN-NET-Calendar.git"
)

:: Ensure branch is main
for /f "delims=" %%B in ('git rev-parse --abbrev-ref HEAD 2^>nul') do set "CUR_BRANCH=%%B"
if /i not "%CUR_BRANCH%"=="main" (
  git branch -M main
)

:: Safety check: never allow .env.local to be tracked or staged
if exist ".env.local" (
  git ls-files --error-unmatch ".env.local" >nul 2>nul
  if not errorlevel 1 (
    echo [ERROR] .env.local is tracked by Git! Aborting push to protect your secrets.
    pause
    exit /b 1
  )
)

echo [1/3] Checking changes to stage...
git add -A

:: Double-check staged files do not include .env.local or .env.vercel
git diff --cached --name-only | findstr /i /x ".env.local .env.vercel" >nul 2>nul
if not errorlevel 1 (
  git reset HEAD ".env.local" ".env.vercel" >nul 2>nul
  echo [ERROR] Secret env file was blocked from staging to protect your secrets.
  pause
  exit /b 1
)

git diff --cached --quiet
if not errorlevel 1 goto :already_committed

set "COMMIT_MSG=%~1"
if not "%COMMIT_MSG%"=="" goto :have_commit_msg

echo.
git status --short
echo.
set /p "COMMIT_MSG=Enter commit message [Update IN NET Calendar]: "

:have_commit_msg
if "%COMMIT_MSG%"=="" set "COMMIT_MSG=Update IN NET Calendar"
set "COMMIT_MSG=%COMMIT_MSG:"=%"
if "%COMMIT_MSG%"=="" set "COMMIT_MSG=Update IN NET Calendar"

echo.
echo [2/3] Creating commit...
git commit -m "%COMMIT_MSG%"
if errorlevel 1 (
  echo [ERROR] Commit failed.
  if "%~1"=="" pause
  exit /b 1
)
goto :do_push

:already_committed
echo [2/3] Working tree already committed; pushing existing local commits on main.

:do_push

echo.
echo [3/3] Pushing branch main to GitHub...
echo       ^(If a GitHub sign-in window opens, complete sign-in to upload.^)
echo.
git push -u origin main
if errorlevel 1 (
  echo.
  echo [ERROR] Git push failed. Check your internet connection or GitHub login.
  if "%~1"=="" pause
  exit /b 1
)

echo.
echo [OK] Successfully uploaded to https://github.com/Manohar12095/IN-NET-Calendar
if "%~1"=="" pause
exit /b 0
