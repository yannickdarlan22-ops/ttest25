@echo off
setlocal EnableDelayedExpansion

title AI Fleet Control - Build Worker Agent UI
echo.
echo [AI Fleet Control] Build Worker Agent UI
echo.

:: Ensure Rust/Cargo user bin is on PATH even in non-interactive shells
if exist "%USERPROFILE%\.cargo\bin\cargo.exe" (
  set "PATH=%USERPROFILE%\.cargo\bin;%PATH%"
)

echo [1/3] Compilation worker-agent.exe...
cd worker-agent
call npm install --silent
if errorlevel 1 (
  echo ERREUR: npm install worker-agent
  pause
  exit /b 1
)

call npm run build-exe
if errorlevel 1 (
  echo ERREUR: build-exe worker-agent
  pause
  exit /b 1
)

if not exist "..\dist-exe\worker-agent.exe" (
  echo ERREUR: ..\dist-exe\worker-agent.exe introuvable apres build-exe
  pause
  exit /b 1
)

echo     OK - worker-agent.exe cree
cd ..

echo [2/3] Copie du sidecar worker-agent...
if not exist "worker-ui\src-tauri\binaries" mkdir "worker-ui\src-tauri\binaries"

set RUST_HOST=
where rustc >nul 2>nul
if not errorlevel 1 (
  for /f "tokens=2" %%T in ('rustc -vV ^| findstr /b /c:"host:"') do set RUST_HOST=%%T
)
if "%RUST_HOST%"=="" set RUST_HOST=x86_64-pc-windows-msvc
set SIDECAR_NAME=worker-agent-%RUST_HOST%.exe

copy /Y "dist-exe\worker-agent.exe" "worker-ui\src-tauri\binaries\%SIDECAR_NAME%" >nul
if errorlevel 1 (
  echo ERREUR: copie sidecar
  pause
  exit /b 1
)
echo     OK - %SIDECAR_NAME% copie dans worker-ui\src-tauri\binaries\

echo [3/3] Build Tauri Worker UI...
where cargo >nul 2>nul
if errorlevel 1 (
  echo ERREUR: cargo introuvable. Cherche dans %%USERPROFILE%%\.cargo\bin puis relancez.
  pause
  exit /b 1
)

cd worker-ui
call npm install --silent
if errorlevel 1 (
  echo ERREUR: npm install worker-ui
  pause
  exit /b 1
)

call npx tauri build
if errorlevel 1 (
  echo ERREUR: tauri build worker-ui
  pause
  exit /b 1
)
cd ..

echo.
echo Build termine !
echo Installeur : worker-ui\src-tauri\target\release\bundle\
echo.
pause
