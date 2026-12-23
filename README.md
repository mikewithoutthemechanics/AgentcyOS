# AgentcyOS

**Single-operator AI business command center for Agentcy.**

Local-first desktop OS for running an AI agency as departments (prospects, content, agents, knowledge, pipeline, cash) from one live dashboard.

Windows-first. Cross-platform via Tauri.

Inspired by [FounderOS](https://github.com/Bennettxai/FounderOS) / BusinessOS patterns, purpose-built for Agentcy operations.

## Quick Start (Windows)

1. Install prerequisites (Node 22+, Go 1.22+, Rust, Docker Desktop, WebView2, VS Build Tools).
2. Clone this repo.
3. Run:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\windows\setup-dev.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\windows\start-dev.ps1
```

Or double-click `scripts\windows\setup.bat` then `start.bat`.

Full Windows guide: [docs/WINDOWS-SETUP.md](docs/WINDOWS-SETUP.md)

## Stack (v1)

| Layer | Choice |
|-------|--------|
| Desktop shell | Tauri 2 (Rust) |
| Frontend | React 19 + TypeScript + Vite |
| Backend | Go |
| Database | PostgreSQL 16 + pgvector |
| Cache / queues | Redis |

## Status

Early foundation. Windows setup scripts and infrastructure are in place. Core modules (Home, Agents, Prospects, Brain, Connections) are next.

## License

Apache-2.0 (to be confirmed with full NOTICE when upstream code is integrated).
