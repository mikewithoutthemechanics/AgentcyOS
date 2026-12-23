@echo off
title AgentcyOS Stop Dev
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0stop-dev.ps1"
pause
