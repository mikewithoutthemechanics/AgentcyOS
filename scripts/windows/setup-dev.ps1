# AgentcyOS - Windows Development Setup
# Run from repo root as Administrator if Docker needs elevation, otherwise normal user is fine.
# powershell -ExecutionPolicy Bypass -File .\scripts\windows\setup-dev.ps1

$ErrorActionPreference = "Stop"
$Root = Resolve-Path (Join-Path $PSScriptRoot "..\..")
Set-Location $Root

Write-Host ""
Write-Host "=== AgentcyOS Windows Dev Setup ===" -ForegroundColor Cyan
Write-Host "Repo root: $Root"
Write-Host ""

# 1. Prerequisites
Write-Host "[1/6] Checking prerequisites..." -ForegroundColor Yellow
& "$PSScriptRoot\check-prereqs.ps1"
if ($LASTEXITCODE -ne 0) {
    Write-Host "Fix missing prerequisites and re-run." -ForegroundColor Red
    exit 1
}

# 2. Environment files
Write-Host ""
Write-Host "[2/6] Generating environment files..." -ForegroundColor Yellow
& "$PSScriptRoot\generate-env.ps1"

# 3. Docker services (Postgres + Redis)
Write-Host ""
Write-Host "[3/6] Starting Postgres + Redis via Docker Compose..." -ForegroundColor Yellow

$composeFile = Join-Path $Root "docker-compose.yml"
if (-not (Test-Path $composeFile)) {
    Write-Host "docker-compose.yml not found. Creating a minimal one..." -ForegroundColor Yellow
    @"
services:
  postgres:
    image: pgvector/pgvector:pg16
    container_name: agentcyos-postgres
    restart: unless-stopped
    ports:
      - "5432:5432"
    environment:
      POSTGRES_USER: agentcy
      POSTGRES_PASSWORD: agentcy_dev_password
      POSTGRES_DB: agentcyos
    volumes:
      - agentcyos_pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U agentcy -d agentcyos"]
      interval: 5s
      timeout: 5s
      retries: 10

  redis:
    image: redis:7-alpine
    container_name: agentcyos-redis
    restart: unless-stopped
    ports:
      - "6379:6379"
    volumes:
      - agentcyos_redis:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 10

volumes:
  agentcyos_pgdata:
  agentcyos_redis:
"@ | Set-Content -Path $composeFile -Encoding UTF8
}

$docker = Get-Command docker -ErrorAction SilentlyContinue
if ($docker) {
    docker compose -f $composeFile up -d
    if ($LASTEXITCODE -ne 0) {
        Write-Host "Docker Compose failed. Is Docker Desktop running?" -ForegroundColor Red
        exit 1
    }
    Write-Host "Waiting for Postgres to become healthy..." -ForegroundColor Gray
    $retries = 30
    do {
        Start-Sleep -Seconds 2
        $healthy = docker inspect --format='{{.State.Health.Status}}' agentcyos-postgres 2>$null
        $retries--
    } while ($healthy -ne "healthy" -and $retries -gt 0)

    if ($healthy -eq "healthy") {
        Write-Host "Postgres and Redis are up." -ForegroundColor Green
    } else {
        Write-Host "Postgres did not become healthy in time. Check: docker logs agentcyos-postgres" -ForegroundColor Yellow
    }
} else {
    Write-Host "Docker not available. You must install Postgres 16+ with pgvector and Redis 7+ manually." -ForegroundColor Yellow
    Write-Host "Then set DATABASE_URL and REDIS_URL in .env" -ForegroundColor Yellow
}

# 4. Go modules
Write-Host ""
Write-Host "[4/6] Downloading Go dependencies..." -ForegroundColor Yellow
$apiDir = Join-Path $Root "services\api"
if (Test-Path (Join-Path $apiDir "go.mod")) {
    Push-Location $apiDir
    go mod download
    go mod tidy
    Pop-Location
    Write-Host "Go modules ready." -ForegroundColor Green
} else {
    Write-Host "services/api/go.mod not found yet (expected in early scaffold). Skipping." -ForegroundColor Gray
}

# 5. Frontend dependencies
Write-Host ""
Write-Host "[5/6] Installing frontend dependencies..." -ForegroundColor Yellow
$webDir = Join-Path $Root "apps\web"
if (Test-Path (Join-Path $webDir "package.json")) {
    Push-Location $webDir
    if (Get-Command pnpm -ErrorAction SilentlyContinue) {
        pnpm install
    } else {
        npm install
    }
    Pop-Location
    Write-Host "Frontend dependencies installed." -ForegroundColor Green
} else {
    Write-Host "apps/web/package.json not found yet. Skipping." -ForegroundColor Gray
}

# 6. Tauri / desktop dependencies
Write-Host ""
Write-Host "[6/6] Preparing desktop (Tauri) dependencies..." -ForegroundColor Yellow
$desktopDir = Join-Path $Root "apps\desktop"
if (Test-Path (Join-Path $desktopDir "package.json")) {
    Push-Location $desktopDir
    if (Get-Command pnpm -ErrorAction SilentlyContinue) {
        pnpm install
    } else {
        npm install
    }
    Pop-Location
    Write-Host "Desktop dependencies installed." -ForegroundColor Green
} else {
    Write-Host "apps/desktop not scaffolded yet. Skipping." -ForegroundColor Gray
}

Write-Host ""
Write-Host "=== Setup complete ===" -ForegroundColor Green
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Cyan
Write-Host "  1. Start the stack:  .\scripts\windows\start-dev.ps1"
Write-Host "  2. Or start pieces manually:"
Write-Host "       - API:       cd services\api && go run ."
Write-Host "       - Web:       cd apps\web && npm run dev"
Write-Host "       - Desktop:   cd apps\desktop && npm run tauri dev"
Write-Host ""
Write-Host "Useful commands:"
Write-Host "  .\scripts\windows\stop-dev.ps1     Stop Docker services"
Write-Host "  .\scripts\windows\check-prereqs.ps1  Re-check tools"
Write-Host ""
