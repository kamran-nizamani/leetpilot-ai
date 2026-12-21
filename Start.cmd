@echo off
cd /d "%~dp0"
node --env-file-if-exists=.env backend/start.js
if errorlevel 1 pause
