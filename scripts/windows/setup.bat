@echo off
title AgentcyOS Windows Setup
echo.
echo Running AgentcyOS development setup...
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup-dev.ps1"
echo.
pause
