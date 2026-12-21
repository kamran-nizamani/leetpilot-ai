@echo off
cd /d "%~dp0"
node backend/start.js --preview
if errorlevel 1 pause
