# AgentcyOS - Start local development stack (Windows)
# powershell -ExecutionPolicy Bypass -File .\scripts\windows\start-dev.ps1

$ErrorActionPreference = "Stop"
$Root = Resolve-Path (Join-Path $PSScriptRoot "..\..")
Set-Location $Root

Write-Host ""
Write-Host "=== Starting AgentcyOS Dev Stack ===" -ForegroundColor Cyan

# Ensure env exists
if (-not (Test-Path (Join-Path $Root ".env"))) {
    Write-Host "No .env found. Running generate-env.ps1 first..." -ForegroundColor Yellow
    & "$PSScriptRoot\generate-env.ps1"
}

# Start infrastructure
$composeFile = Join-Path $Root "docker-compose.yml"
$docker = Get-Command docker -ErrorAction SilentlyContinue
if ($docker -and (Test-Path $composeFile)) {
    Write-Host "Starting Postgres + Redis..." -ForegroundColor Yellow
    docker compose -f $composeFile up -d
    Start-Sleep -Seconds 3
} else {
    Write-Host "Docker / compose file not available. Assuming Postgres and Redis are already running." -ForegroundColor Yellow
}

# Helper to start a process in a new window
function Start-DevWindow {
    param(
        [string]$Title,
        [string]$WorkingDir,
        [string]$Command
    )
    $psCommand = "Set-Location '$WorkingDir'; `$Host.UI.RawUI.WindowTitle = '$Title'; Write-Host 'Starting $Title...' -ForegroundColor Cyan; $Command"
    Start-Process powershell -ArgumentList "-NoExit", "-ExecutionPolicy", "Bypass", "-Command", $psCommand
}

# Start API (Go)
$apiDir = Join-Path $Root "services\api"
if (Test-Path (Join-Path $apiDir "go.mod")) {
    Write-Host "Launching API (Go) on :8801 ..." -ForegroundColor Green
    Start-DevWindow -Title "AgentcyOS API" -WorkingDir $apiDir -Command "go run ."
} else {
    Write-Host "services/api not ready yet." -ForegroundColor Gray
}

Start-Sleep -Seconds 1

# Start Frontend (Vite)
$webDir = Join-Path $Root "apps\web"
if (Test-Path (Join-Path $webDir "package.json")) {
    Write-Host "Launching Web (Vite) on :5173 ..." -ForegroundColor Green
    $cmd = if (Get-Command pnpm -ErrorAction SilentlyContinue) { "pnpm dev" } else { "npm run dev" }
    Start-DevWindow -Title "AgentcyOS Web" -WorkingDir $webDir -Command $cmd
} else {
    Write-Host "apps/web not ready yet." -ForegroundColor Gray
}

Start-Sleep -Seconds 1

# Optional: Tauri desktop
$desktopDir = Join-Path $Root "apps\desktop"
$startDesktop = $false
if (Test-Path (Join-Path $desktopDir "package.json")) {
    $answer = Read-Host "Start Tauri desktop app as well? (y/N)"
    if ($answer -match '^[Yy]') {
        $startDesktop = $true
    }
}

if ($startDesktop) {
    Write-Host "Launching Desktop (Tauri)..." -ForegroundColor Green
    $cmd = if (Get-Command pnpm -ErrorAction SilentlyContinue) { "pnpm tauri dev" } else { "npm run tauri dev" }
    Start-DevWindow -Title "AgentcyOS Desktop" -WorkingDir $desktopDir -Command $cmd
}

Write-Host ""
Write-Host "Stack is starting in separate windows." -ForegroundColor Green
Write-Host ""
Write-Host "Endpoints:" -ForegroundColor Cyan
Write-Host "  Web UI     http://127.0.0.1:5173"
Write-Host "  API        http://127.0.0.1:8801"
Write-Host "  Postgres   127.0.0.1:5432  (user: agentcy / db: agentcyos)"
Write-Host "  Redis      127.0.0.1:6379"
Write-Host ""
Write-Host "To stop infrastructure: .\scripts\windows\stop-dev.ps1"
Write-Host ""
