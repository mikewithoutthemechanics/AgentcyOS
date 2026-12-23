# AgentcyOS

**Single-operator AI business command center for Agentcy.**

Local-first desktop OS for running an AI agency as departments (prospects, content, agents, knowledge, pipeline, cash) from one live dashboard.

Windows-first. Cross-platform via Tauri.

Inspired by [FounderOS](https://github.com/Bennettxai/FounderOS) patterns, purpose-built for Agentcy operations.

## Status

**Phase 0 foundation** — monorepo scaffold is in place:

- Go API with health + status endpoints
- React web shell (dark command-center UI)
- Tauri 2 desktop shell skeleton
- Windows setup / start / stop scripts
- Docker Compose (Postgres 16 + pgvector, Redis)

## Quick Start (Windows)

1. Install prerequisites: Node 22+, Go 1.22+, Rust, Docker Desktop, WebView2, VS Build Tools (C++).
2. Clone this repo.
3. Run:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\windows\setup-dev.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\windows\start-dev.ps1
```

Or double-click `scripts\windows\setup.bat` then `start.bat`.

- Web UI → http://127.0.0.1:5173  
- API   → http://127.0.0.1:8801/api/v1/status  

Full guide: [docs/WINDOWS-SETUP.md](docs/WINDOWS-SETUP.md)  
Spec: [docs/SPEC.md](docs/SPEC.md)

## Stack

| Layer | Choice |
|-------|--------|
| Desktop shell | Tauri 2 (Rust) |
| Frontend | React 19 + TypeScript + Vite |
| Backend | Go + Chi |
| Database | PostgreSQL 16 + pgvector |
| Cache / queues | Redis |

## Project Structure

```
apps/web          React frontend
apps/desktop      Tauri desktop app
services/api      Go API
scripts/windows   Setup & launch scripts
docs/             Spec and guides
```

## Manual start (any OS)

```bash
# Infrastructure
docker compose up -d

# API
cd services/api && go mod tidy && go run .

# Web
cd apps/web && npm install && npm run dev

# Desktop (optional)
cd apps/desktop && npm install && npx tauri dev
```

## License

Apache-2.0 (to be confirmed when upstream patterns are integrated).
