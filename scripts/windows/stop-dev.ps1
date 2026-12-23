# AgentcyOS - Stop local development infrastructure (Windows)
# powershell -ExecutionPolicy Bypass -File .\scripts\windows\stop-dev.ps1

$ErrorActionPreference = "Continue"
$Root = Resolve-Path (Join-Path $PSScriptRoot "..\..")
Set-Location $Root

Write-Host ""
Write-Host "=== Stopping AgentcyOS infrastructure ===" -ForegroundColor Cyan

$composeFile = Join-Path $Root "docker-compose.yml"
$docker = Get-Command docker -ErrorAction SilentlyContinue

if ($docker -and (Test-Path $composeFile)) {
    Write-Host "Stopping Docker Compose services..." -ForegroundColor Yellow
    docker compose -f $composeFile down
    Write-Host "Postgres and Redis stopped." -ForegroundColor Green
} else {
    Write-Host "No docker-compose.yml or Docker not found. Nothing to stop." -ForegroundColor Gray
}

Write-Host ""
Write-Host "Note: API, Web, and Desktop processes run in their own PowerShell windows." -ForegroundColor Gray
Write-Host "Close those windows manually to stop them." -ForegroundColor Gray
Write-Host ""
