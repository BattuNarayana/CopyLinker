@echo off
cd /d "%~dp0"
echo Open http://127.0.0.1:5173/ in Chrome. Press Ctrl+C to stop.
where py >nul 2>&1
if errorlevel 1 (
  python -m http.server 5173 --bind 127.0.0.1 --directory demo
) else (
  py -3 -m http.server 5173 --bind 127.0.0.1 --directory demo
)
pause
