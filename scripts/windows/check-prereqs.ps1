# AgentcyOS - Windows Prerequisites Checker
# Run: powershell -ExecutionPolicy Bypass -File .\scripts\windows\check-prereqs.ps1

$ErrorActionPreference = "Continue"
$Host.UI.RawUI.WindowTitle = "AgentcyOS - Prerequisites Check"

function Write-Status {
    param([string]$Name, [bool]$Ok, [string]$Details = "")
    $icon = if ($Ok) { "[OK]" } else { "[MISSING]" }
    $color = if ($Ok) { "Green" } else { "Yellow" }
    Write-Host ("{0,-12} {1,-22}" -f $icon, $Name) -ForegroundColor $color -NoNewline
    if ($Details) { Write-Host $Details -ForegroundColor Gray } else { Write-Host "" }
}

Write-Host ""
Write-Host "=== AgentcyOS Windows Prerequisites ===" -ForegroundColor Cyan
Write-Host ""

$allOk = $true

# Node.js
$node = Get-Command node -ErrorAction SilentlyContinue
if ($node) {
    $ver = (node -v) -replace "v",""
    $ok = [version]$ver -ge [version]"22.0.0"
    Write-Status "Node.js" $ok "v$ver (need 22+)"
    if (-not $ok) { $allOk = $false }
} else {
    Write-Status "Node.js" $false "Install from https://nodejs.org (LTS 22+)"
    $allOk = $false
}

# npm / pnpm
$npm = Get-Command npm -ErrorAction SilentlyContinue
if ($npm) {
    Write-Status "npm" $true (npm -v)
} else {
    Write-Status "npm" $false
    $allOk = $false
}

# Go
$go = Get-Command go -ErrorAction SilentlyContinue
if ($go) {
    $ver = (go version) -replace ".*go([0-9.]+).*",'$1'
    $ok = [version]$ver -ge [version]"1.22.0"
    Write-Status "Go" $ok "go$ver (need 1.22+)"
    if (-not $ok) { $allOk = $false }
} else {
    Write-Status "Go" $false "Install from https://go.dev/dl/"
    $allOk = $false
}

# Rust + Cargo (required for Tauri)
$cargo = Get-Command cargo -ErrorAction SilentlyContinue
if ($cargo) {
    $ver = (rustc --version) -replace "rustc ([0-9.]+).*",'$1'
    Write-Status "Rust/Cargo" $true "rustc $ver"
} else {
    Write-Status "Rust/Cargo" $false "Install from https://rustup.rs"
    $allOk = $false
}

# WebView2 (required by Tauri on Windows)
$webview2 = Get-ItemProperty "HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" -ErrorAction SilentlyContinue
if (-not $webview2) {
    $webview2 = Get-ItemProperty "HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" -ErrorAction SilentlyContinue
}
if ($webview2) {
    Write-Status "WebView2" $true "Runtime present"
} else {
    Write-Status "WebView2" $false "Install Evergreen Runtime: https://developer.microsoft.com/en-us/microsoft-edge/webview2/"
    $allOk = $false
}

# Docker (recommended for Postgres + Redis)
$docker = Get-Command docker -ErrorAction SilentlyContinue
if ($docker) {
    try {
        $null = docker info 2>$null
        Write-Status "Docker" $true "Running"
    } catch {
        Write-Status "Docker" $false "Installed but daemon not running. Start Docker Desktop."
        $allOk = $false
    }
} else {
    Write-Status "Docker" $false "Recommended. Install Docker Desktop: https://www.docker.com/products/docker-desktop/"
    # Not fatal - user can use native Postgres/Redis
}

# Git
$git = Get-Command git -ErrorAction SilentlyContinue
if ($git) {
    Write-Status "Git" $true (git --version).Replace("git version ","")
} else {
    Write-Status "Git" $false "Install from https://git-scm.com"
    $allOk = $false
}

# Visual Studio Build Tools (needed for some native modules / Tauri)
$vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
if (Test-Path $vswhere) {
    $vs = & $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath 2>$null
    if ($vs) {
        Write-Status "VS Build Tools" $true "C++ tools found"
    } else {
        Write-Status "VS Build Tools" $false "Install 'Desktop development with C++' workload"
        $allOk = $false
    }
} else {
    Write-Status "VS Build Tools" $false "Install Build Tools: https://visualstudio.microsoft.com/visual-cpp-build-tools/"
    $allOk = $false
}

Write-Host ""
if ($allOk) {
    Write-Host "All critical prerequisites look good." -ForegroundColor Green
    Write-Host "You can proceed with: .\scripts\windows\setup-dev.ps1" -ForegroundColor Green
} else {
    Write-Host "Some prerequisites are missing. Fix the items marked [MISSING] and re-run this script." -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Quick install links:" -ForegroundColor Cyan
    Write-Host "  Node 22 LTS     https://nodejs.org"
    Write-Host "  Go              https://go.dev/dl/"
    Write-Host "  Rust            https://rustup.rs"
    Write-Host "  Docker Desktop  https://www.docker.com/products/docker-desktop/"
    Write-Host "  WebView2        https://developer.microsoft.com/en-us/microsoft-edge/webview2/"
    Write-Host "  VS Build Tools  https://visualstudio.microsoft.com/visual-cpp-build-tools/"
}
Write-Host ""
