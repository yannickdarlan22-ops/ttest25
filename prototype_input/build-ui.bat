@echo off
title AI Fleet Control — Build UI uniquement
echo.
echo [Build Tauri UI]...
call npm install
call npx tauri build
if errorlevel 1 (
    echo ERREUR: tauri build a echoue
    pause & exit /b 1
)
echo.
echo Done ! Installeur dans : src-tauri\target\release\bundle\
echo.
pause
