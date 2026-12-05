@echo off
cd /d "%~dp0"
echo DECK baslatiliyor (http://127.0.0.1:5173)...
start "" "http://127.0.0.1:5173"
npm run preview
