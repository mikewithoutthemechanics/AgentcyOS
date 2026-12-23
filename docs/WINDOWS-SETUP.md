# AgentcyOS — Windows Development Setup

This guide gets a full local development environment running on Windows 10/11.

## Quick Start (Recommended)

1. **Install prerequisites** (one-time):
   - [Node.js 22 LTS](https://nodejs.org)
   - [Go 1.22+](https://go.dev/dl/)
   - [Rust (rustup)](https://rustup.rs)
   - [Docker Desktop](https://www.docker.com/products/docker-desktop/)
   - [WebView2 Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) (usually already present on Win11)
   - [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) with the “Desktop development with C++” workload

2. **Clone the repo** and open a PowerShell terminal in the repo root.

3. **Check tools**:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\windows\check-prereqs.ps1
   ```

4. **Run full setup**:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\windows\setup-dev.ps1
   ```
   Or double-click `scripts\windows\setup.bat`.

5. **Start the stack**:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\windows\start-dev.ps1
   ```
   Or double-click `scripts\windows\start.bat`.

6. Open **http://127.0.0.1:5173** in the browser (or let the Tauri window open).

## What the scripts do

| Script | Purpose |
|--------|---------|
| `check-prereqs.ps1` | Verifies Node, Go, Rust, WebView2, Docker, VS Build Tools, Git |
| `generate-env.ps1` | Creates `.env`, `services/api/.env`, `apps/web/.env.local` with secure random secrets |
| `setup-dev.ps1` | Runs checks, generates env, starts Postgres+Redis via Docker, installs dependencies |
| `start-dev.ps1` | Starts infrastructure + launches API / Web / optional Desktop in separate windows |
| `stop-dev.ps1` | Stops Docker Compose services (Postgres + Redis) |

Convenience `.bat` launchers are provided so you can double-click them from Explorer.

## Services & Ports

| Service | Port | Notes |
|---------|------|-------|
| Web (Vite) | 5173 | Frontend |
| API (Go) | 8801 | Backend |
| Postgres | 5432 | user `agentcy`, db `agentcyos`, password in `.env` |
| Redis | 6379 | |

## Docker Compose

The setup script creates (or uses) a `docker-compose.yml` at the repo root with:

- `pgvector/pgvector:pg16` (Postgres 16 + vector extension)
- `redis:7-alpine`

Data is stored in Docker volumes (`agentcyos_pgdata`, `agentcyos_redis`) so it survives restarts.

To stop only the databases:
```powershell
.\scripts\windows\stop-dev.ps1
```

## Without Docker

If you prefer native installs:

1. Install PostgreSQL 16+ and enable the `vector` extension.
2. Install Redis for Windows (Memurai, WSL2 Redis, or the official Windows port).
3. Update `DATABASE_URL` and `REDIS_URL` in `.env`.
4. Skip the Docker parts of the setup script.

## Common Issues

**“Docker daemon not running”**  
Start Docker Desktop and wait until it is fully up, then re-run the script.

**WebView2 missing**  
Install the Evergreen Standalone Installer from Microsoft’s WebView2 page.

**Native module build failures (Tauri / node-gyp)**  
Make sure Visual Studio Build Tools with the C++ workload is installed and that you open a “Developer PowerShell” or have the build tools on PATH.

**Port already in use**  
Change the ports in `.env` and `docker-compose.yml`, then restart.

**Execution Policy errors**  
Always launch with `-ExecutionPolicy Bypass` or run:
```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

## Next Steps After Setup

- Add real LLM keys to `.env` (`ANTHROPIC_API_KEY` or `OPENAI_API_KEY`).
- Run database migrations once the Go API has them (`go run . migrate` or equivalent).
- Start using the Home and Agents modules.

For the overall architecture and phased build plan, see the main technical specification.
