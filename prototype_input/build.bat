@echo off
setlocal enabledelayedexpansion
title AI Fleet Control - Build complet
chcp 65001 >nul 2>&1

:: Dossier racine du projet (celui qui contient ce .bat)
set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"

echo.
echo =================================================================
echo   AI Fleet Control - Build tout-en-un
echo   1x Load Balancer installer  +  1x Worker installer
echo =================================================================
echo.

:: Dossier de sortie final
if not exist "%ROOT%\dist-exe" mkdir "%ROOT%\dist-exe"

:: Detecter le target triple Rust
for /f "tokens=2 delims= " %%T in ('rustc -vV 2^>nul ^| findstr /r "^host:"') do set "RUST_HOST=%%T"
if "%RUST_HOST%"=="" set "RUST_HOST=x86_64-pc-windows-msvc"
echo [Info] Rust target : %RUST_HOST%
echo.

:: =================================================================
:: PARTIE A - LOAD BALANCER
:: =================================================================
echo -----------------------------------------------------------------
echo  PARTIE A - Load Balancer
echo -----------------------------------------------------------------
echo.

:: A1. Dependances lb-server
echo [A1/4] npm install lb-server...
pushd "%ROOT%\lb-server"
if exist "node_modules" rmdir /s /q node_modules 2>nul
if exist "package-lock.json" del /q package-lock.json 2>nul
call npm install --loglevel=error
if errorlevel 1 ( echo ERREUR: npm install lb-server & popd & pause & exit /b 1 )
popd
echo       OK
echo.

:: A2. lb-server.exe via pkg
echo [A2/4] Compilation lb-server.exe...
pushd "%ROOT%\lb-server"
call npm run build-exe
if errorlevel 1 ( echo ERREUR: pkg lb-server & popd & pause & exit /b 1 )
popd
echo       OK
echo.

:: A3. Copie sidecar pour Tauri LB
echo [A3/4] Copie sidecar lb-server...
if not exist "%ROOT%\src-tauri\binaries" mkdir "%ROOT%\src-tauri\binaries"
copy /Y "%ROOT%\dist-exe\lb-server.exe" "%ROOT%\src-tauri\binaries\lb-server-%RUST_HOST%.exe" >nul
if errorlevel 1 ( echo ERREUR: copie sidecar lb-server & pause & exit /b 1 )
echo       OK
echo.

:: A4. Build Tauri LB dashboard
echo [A4/4] Build Tauri LB dashboard...
pushd "%ROOT%"
call npm install --loglevel=error
if errorlevel 1 ( echo ERREUR: npm install frontend & popd & pause & exit /b 1 )
call npx tauri build
if errorlevel 1 ( echo ERREUR: tauri build LB & popd & pause & exit /b 1 )
popd
echo       OK
echo.

:: Copier installeur LB dans dist-exe (chercher dans nsis/ puis msi/)
set "LB_INSTALLER="
for %%F in ("%ROOT%\src-tauri\target\release\bundle\nsis\*.exe") do set "LB_INSTALLER=%%F"
if "%LB_INSTALLER%"=="" (
    for %%F in ("%ROOT%\src-tauri\target\release\bundle\msi\*.msi") do set "LB_INSTALLER=%%F"
)
if not "%LB_INSTALLER%"=="" (
    copy /Y "%LB_INSTALLER%" "%ROOT%\dist-exe\LoadBalancer-Setup.exe" >nul
    echo       Installeur LB copie dans dist-exe\LoadBalancer-Setup.exe
) else (
    echo       [Avertissement] Installeur LB introuvable dans bundle\nsis
)
echo.

:: =================================================================
:: PARTIE B - WORKER AGENT
:: =================================================================
echo -----------------------------------------------------------------
echo  PARTIE B - Worker Agent
echo -----------------------------------------------------------------
echo.

:: B1. Dependances worker-agent
echo [B1/4] npm install worker-agent...
pushd "%ROOT%\worker-agent"
if exist "node_modules" rmdir /s /q node_modules 2>nul
if exist "package-lock.json" del /q package-lock.json 2>nul
call npm install --loglevel=error
if errorlevel 1 ( echo ERREUR: npm install worker-agent & popd & pause & exit /b 1 )
popd
echo       OK
echo.

:: B2. worker-agent.exe via pkg
echo [B2/4] Compilation worker-agent.exe...
:: Prevent EBUSY lock from previous running binaries
taskkill /F /IM worker-agent.exe >nul 2>&1
taskkill /F /IM worker-ui.exe >nul 2>&1
if exist "%ROOT%\dist-exe\worker-agent.exe" del /q "%ROOT%\dist-exe\worker-agent.exe" >nul 2>&1
pushd "%ROOT%\worker-agent"
call npm run build-exe
if errorlevel 1 ( echo ERREUR: pkg worker-agent & popd & pause & exit /b 1 )
popd
echo       OK
echo.

:: B3. Copie sidecar + icones pour Tauri Worker UI
echo [B3/4] Copie sidecar worker-agent + icones...
if not exist "%ROOT%\worker-ui\src-tauri\binaries" mkdir "%ROOT%\worker-ui\src-tauri\binaries"
copy /Y "%ROOT%\dist-exe\worker-agent.exe" "%ROOT%\worker-ui\src-tauri\binaries\worker-agent-%RUST_HOST%.exe" >nul
if errorlevel 1 ( echo ERREUR: copie sidecar worker-agent & pause & exit /b 1 )
:: Synchroniser les icones depuis le projet root (necessaire si worker-ui est clone sans icones)
if not exist "%ROOT%\worker-ui\src-tauri\icons" mkdir "%ROOT%\worker-ui\src-tauri\icons"
xcopy /Y /Q "%ROOT%\src-tauri\icons\*" "%ROOT%\worker-ui\src-tauri\icons\" >nul 2>&1
echo       OK
echo.

:: B4. Build Tauri Worker UI
echo [B4/4] Build Tauri Worker UI...
pushd "%ROOT%\worker-ui"
call npm install --loglevel=error
if errorlevel 1 ( echo ERREUR: npm install worker-ui & popd & pause & exit /b 1 )
call npx tauri build
if errorlevel 1 ( echo ERREUR: tauri build Worker & popd & pause & exit /b 1 )
popd
echo       OK
echo.

:: Copier installeur Worker dans dist-exe
set "WORKER_INSTALLER="
for %%F in ("%ROOT%\worker-ui\src-tauri\target\release\bundle\nsis\*.exe") do set "WORKER_INSTALLER=%%F"
if "%WORKER_INSTALLER%"=="" (
    for %%F in ("%ROOT%\worker-ui\src-tauri\target\release\bundle\msi\*.msi") do set "WORKER_INSTALLER=%%F"
)
if not "%WORKER_INSTALLER%"=="" (
    copy /Y "%WORKER_INSTALLER%" "%ROOT%\dist-exe\WorkerAgent-Setup.exe" >nul
    echo       Installeur Worker copie dans dist-exe\WorkerAgent-Setup.exe
) else (
    echo       [Avertissement] Installeur Worker introuvable dans bundle\nsis
)
echo.

:: =================================================================
:: RESUME FINAL
:: =================================================================
echo =================================================================
echo   Build termine !
echo =================================================================
echo.
echo   Installeurs dans : dist-exe\
echo.
if exist "%ROOT%\dist-exe\LoadBalancer-Setup.exe" (
    echo   LoadBalancer-Setup.exe   - Dashboard + lb-server integre
) else (
    echo   LoadBalancer-Setup.exe   - [non trouve]
)
if exist "%ROOT%\dist-exe\WorkerAgent-Setup.exe" (
    echo   WorkerAgent-Setup.exe    - UI worker + agent integre
) else (
    echo   WorkerAgent-Setup.exe    - [non trouve]
)
echo.
echo   Binaires seuls :
if exist "%ROOT%\dist-exe\lb-server.exe"     echo     dist-exe\lb-server.exe
if exist "%ROOT%\dist-exe\worker-agent.exe"  echo     dist-exe\worker-agent.exe
echo.
pause

