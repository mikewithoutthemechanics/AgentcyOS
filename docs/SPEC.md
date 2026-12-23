# AgentcyOS Technical Specification

**Version:** 0.1.0  
**Date:** December 2026  
**Status:** Phase 0 foundation in progress

## Vision

AgentcyOS is a local-first desktop operating system for running a one-person AI agency. It turns the company into a set of AI-assisted departments that share one brain, one set of agents, and one live operating picture.

Windows is a first-class platform.

## Architecture

```
Tauri 2 Desktop Shell (Rust)
        │
React 19 + TypeScript Frontend
        │
Go API (Chi)  ──  Postgres 16 + pgvector
              └── Redis
```

## Stack

| Layer        | Choice                          |
|--------------|---------------------------------|
| Desktop      | Tauri 2                         |
| Frontend     | React 19 + Vite + TypeScript    |
| Backend      | Go 1.22+ + Chi                  |
| Database     | PostgreSQL 16 + pgvector        |
| Cache/Queue  | Redis 7                         |

## Modules (Priority)

| ID  | Module              | Priority |
|-----|---------------------|----------|
| M01 | Home / Command      | P0       |
| M02 | Agents & Chat       | P0       |
| M03 | Prospects / Funnel  | P0       |
| M04 | Content             | P1       |
| M05 | Brain / Knowledge   | P1       |
| M06 | Connections         | P1       |
| M07 | Usage & Billing     | P2       |
| M08 | Settings            | P0       |

## Phases

- **Phase 0** (current): Monorepo scaffold, Windows scripts, API health, web shell, Tauri shell
- **Phase 1**: Auth, Home dashboard, basic Agents, Connections, simple Knowledge
- **Phase 2**: Prospects/Funnel, Content, Approvals, Usage
- **Phase 3**: Polish, packaging, hardening
- **Phase 4**: Expansion

## Repository Layout

```
apps/
  web/          React frontend (port 5173)
  desktop/      Tauri desktop shell
services/
  api/          Go backend (port 8801)
scripts/
  windows/      PowerShell + batch setup scripts
docs/
docker-compose.yml
```

## Windows Development

See [WINDOWS-SETUP.md](./WINDOWS-SETUP.md).

```powershell
.\scripts\windows\setup-dev.ps1
.\scripts\windows\start-dev.ps1
```

## Design Notes

- Dark, warm palette (ink / bone / antique gold) aligned with Agentcy brand direction.
- Local-first: useful with intermittent connectivity.
- Agents never act irreversibly without approval (configurable).
- Honest status everywhere.
