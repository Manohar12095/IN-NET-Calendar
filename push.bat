@echo off
title Push to GitHub - IN NET Calendar
echo ========================================================
echo   Pushing IN NET Calendar to GitHub
echo   Repository: https://github.com/Manohar12095/IN-NET-Calendar.git
echo   Branch: main
echo ========================================================
echo.

cd /d "%~dp0"
set PATH=C:\Program Files\Git\cmd;%PATH%

echo Running git push -u origin main...
echo.
git push -u origin main

if %ERRORLEVEL% EQU 0 (
    echo.
    echo ========================================================
    echo   SUCCESS! All files uploaded to GitHub.
    echo   Visit: https://github.com/Manohar12095/IN-NET-Calendar
    echo ========================================================
) else (
    echo.
    echo ========================================================
    echo   Push failed or requires authorization.
    echo   If prompted, sign in via the browser or enter your token.
    echo ========================================================
)
echo.
pause
