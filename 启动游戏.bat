@echo off
rem ============================================================
rem  Naruto Tactics - launcher
rem  Opens the game in an Edge / Chrome app window (file://).
rem  If no Chromium browser is found, falls back to the default browser.
rem ============================================================
cd /d "%~dp0"
set "GAME=%~dp0index.html"
set "GAMEURL=file:///%GAME:\=/%"

if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app="%GAMEURL%" --window-size=1340,860 --autoplay-policy=no-user-gesture-required
  exit /b
)
if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" --app="%GAMEURL%" --window-size=1340,860 --autoplay-policy=no-user-gesture-required
  exit /b
)
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app="%GAMEURL%" --window-size=1340,860 --autoplay-policy=no-user-gesture-required
  exit /b
)
if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" --app="%GAMEURL%" --window-size=1340,860 --autoplay-policy=no-user-gesture-required
  exit /b
)
start "" "%GAME%"
