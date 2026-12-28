# AgentcyOS

**Single-operator AI business command center for Agentcy.**

Local-first OS for running an AI agency as coordinated departments (command, agents, prospects, content, knowledge brain, connections, usage & cash, settings) from one live workspace with human-in-the-loop approval gates.

Windows-first · Web · Vercel · Tauri Desktop.

## Implemented Capabilities (v0.2.0)

- **M01 Home / Command** — Daily operating picture with pipeline value, collected cash, pending approvals, published content KPIs, inline Atlas Chief-of-Staff command bar, task CRUD, approval queue preview, agent roster, live activity feed, and runtime status strip.
- **M02 Agents & Chat** — 5 department specialists (**Atlas**, **Scout**, **Quill**, **Forge**, **Ledger**) plus custom agent creation, autonomy levels, model/system-prompt editing, starter chips, Knowledge Brain citations, approval cards, and multi-turn chat backed by live Anthropic/OpenAI/Groq or grounded local inference.
- **M03 Prospects / Funnel** — Kanban & table views across `lead → qualified → proposal → negotiation → won / lost`, slide-over prospect inspector, and approval-gated outreach email drafting.
- **M04 Content Engine** — Stage filters (`idea → drafting → review → scheduled → published`), live markdown editor, Quill draft generation, and approval-gated publishing requests.
- **M05 Brain / Knowledge** — Searchable knowledge repository with category filters, pinning, markdown editing, and `.md`/`.txt` file import.
- **M06 Connections** — Provider & infra configuration (`Anthropic`, `OpenAI`, `Groq`, `Ollama`, `PostgreSQL`, `Redis`, `Vercel`) with masked key storage and live connection tests.
- **M07 Usage & Billing** — Paid/outstanding revenue, expenses, net margin ledger, invoice send approvals, and per-agent AI token/cost metering.
- **M08 Settings & Security** — Agency profile, currency (`ZAR`/`USD`/`EUR`/`GBP`), approval gate policies, optional operator passcode lock, JSON backup export/import, starter/empty reset, and diagnostics.
- **Global Command Palette (`⌘K` / `Ctrl+K`) & Slide-over Approval Drawer** — Inspect, edit outbound drafts/payloads, approve with automated state side-effects, or reject from anywhere.

## Quick Start (Windows)

1. Install Node 22+ (plus optional Go 1.22+, Rust, Docker Desktop for Postgres/Redis or Tauri builds).
2. Clone this repo and run:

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
| Desktop shell | Tauri 2 (Rust + WebView2) |
| Frontend | React 19 + TypeScript + Vite |
| Local Backend | Go 1.22 + Chi (`services/api`) or zero-dep Node API (`scripts/dev-api.mjs`) |
| Cloud Web + Edge Proxy | Vercel static SPA + ESM `/api/v1/*` functions (`apps/web/api/v1`) |
| Persistence | Local-first atomic JSON state + `localStorage` fallback (optional Postgres/Redis probes) |

## Project Structure

```
apps/web          React Command Center + Vercel serverless API functions
apps/desktop      Tauri desktop app sharing the Command Center UI
services/api      Go REST API + file store
scripts/          Node local API (dev-api.mjs) & Windows PowerShell helpers
docs/             Product spec & setup guides
```

## Manual start (any OS)

```bash
# Infrastructure (optional)
docker compose up -d

# API (choose Go or Node)
cd services/api && go run .
# or without Go:
node scripts/dev-api.mjs

# Web
cd apps/web && npm install && npm run dev

# Desktop (optional)
cd apps/desktop && npm install && npx tauri dev
```

## License

Apache-2.0
