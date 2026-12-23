# AgentcyOS - Generate local environment files
# Run from repo root: powershell -ExecutionPolicy Bypass -File .\scripts\windows\generate-env.ps1

$ErrorActionPreference = "Stop"
$Root = Resolve-Path (Join-Path $PSScriptRoot "..\..")
Set-Location $Root

Write-Host "Generating AgentcyOS environment files..." -ForegroundColor Cyan

function New-Secret {
    param([int]$Bytes = 32)
    $bytes = New-Object byte[] $Bytes
    [System.Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
    return [Convert]::ToBase64String($bytes) -replace '\+','-' -replace '/','_' -replace '=',''
}

# Root .env (for docker-compose and shared values)
$envPath = Join-Path $Root ".env"
if (-not (Test-Path $envPath)) {
    $secret = New-Secret 32
    $tokenKey = New-Secret 32
    $content = @"
# AgentcyOS local development environment
# Generated $(Get-Date -Format "yyyy-MM-dd HH:mm")
# DO NOT COMMIT THIS FILE

# Database
POSTGRES_USER=agentcy
POSTGRES_PASSWORD=agentcy_dev_password
POSTGRES_DB=agentcyos
DATABASE_URL=postgres://agentcy:agentcy_dev_password@127.0.0.1:5432/agentcyos?sslmode=disable

# Redis
REDIS_URL=redis://127.0.0.1:6379/0

# API
API_PORT=8801
SECRET_KEY=$secret
TOKEN_ENCRYPTION_KEY=$tokenKey
ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,tauri://localhost,http://tauri.localhost

# Frontend (Vite)
VITE_API_URL=http://127.0.0.1:8801

# Optional: set real keys when ready
# ANTHROPIC_API_KEY=
# OPENAI_API_KEY=
"@
    Set-Content -Path $envPath -Value $content -Encoding UTF8
    Write-Host "Created .env" -ForegroundColor Green
} else {
    Write-Host ".env already exists - skipped" -ForegroundColor Gray
}

# Backend specific (services/api/.env)
$apiEnvDir = Join-Path $Root "services\api"
if (-not (Test-Path $apiEnvDir)) {
    New-Item -ItemType Directory -Path $apiEnvDir -Force | Out-Null
}
$apiEnv = Join-Path $apiEnvDir ".env"
if (-not (Test-Path $apiEnv)) {
    if (Test-Path $envPath) {
        Copy-Item $envPath $apiEnv
        Write-Host "Created services/api/.env" -ForegroundColor Green
    }
} else {
    Write-Host "services/api/.env already exists - skipped" -ForegroundColor Gray
}

# Frontend .env.local
$webEnvDir = Join-Path $Root "apps\web"
if (-not (Test-Path $webEnvDir)) {
    New-Item -ItemType Directory -Path $webEnvDir -Force | Out-Null
}
$webEnv = Join-Path $webEnvDir ".env.local"
if (-not (Test-Path $webEnv)) {
    @"
VITE_API_URL=http://127.0.0.1:8801
"@ | Set-Content -Path $webEnv -Encoding UTF8
    Write-Host "Created apps/web/.env.local" -ForegroundColor Green
} else {
    Write-Host "apps/web/.env.local already exists - skipped" -ForegroundColor Gray
}

Write-Host ""
Write-Host "Environment files ready." -ForegroundColor Green
Write-Host "Edit .env to add real API keys when needed." -ForegroundColor Gray
