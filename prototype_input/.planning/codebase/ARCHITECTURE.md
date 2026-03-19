# ARCHITECTURE.md

## Pattern

Distributed three-tier desktop application:
- **Admin Desktop App** — Tauri v2 shell embedding a React/Vite SPA
- **LB Server** — Fastify REST API with embedded SQLite, packaged as standalone `.exe`
- **Worker Agents** — Node.js daemon on each GPU machine, serving a local HTTP API for inference routing
- **Worker UI** — Separate Tauri app running on worker machines (optional companion)

Communication: REST over HTTP (LAN/localhost). No WebSocket — polling-based refresh.

---

## Layers

### Layer 1: Desktop Shell (`src-tauri/`)
- **Runtime**: Rust + Tauri v2
- **Responsibilities**: Window management, sidecar lifecycle (spawn/kill `lb-server.exe`), writes `runtime.json` with port
- **Entry point**: `src-tauri/src/lib.rs` → `pub fn run()`
- **Sidecar management**: Spawns `lb-server-x86_64-pc-windows-msvc.exe` as hidden process on port 8090, kills on window close

### Layer 2: Frontend SPA (`src/`)
- **Runtime**: React 18 + Vite + TypeScript
- **Entry point**: `src/main.tsx` → mounts `<App />` into DOM
- **Router**: React Router v7 (file: `src/app/routes.tsx`)
- **Layout**: `src/app/components/Layout.tsx` — sidebar nav + top bar, wraps all pages via `<Outlet />`
- **State**: No global store (Redux/Zustand). Each page polls its own data via intervals (polling every 3–6s)
- **API layer**: `src/app/data/liveApi.ts` — single source for all HTTP calls, with data normalization

### Layer 3: LB Server (`lb-server/server.js`)
- **Runtime**: Node.js 22+ (requires built-in `node:sqlite`)
- **Framework**: Fastify v4 with `@fastify/cors`, `@fastify/helmet`, `@fastify/rate-limit`
- **Database**: SQLite via Node 22+ built-in `node:sqlite` (synchronous API, no native compilation)
- **DB path**: `~/.lb-server/lb.db`
- **Auth**: JWT (8h expiry, stored in `~/.lb-server/.jwt_secret`), bcrypt passwords, pre-shared worker tokens
- **Port**: 8090 (configurable via `LB_PORT` env var)

### Layer 4: Worker Agent (`worker-agent/agent.js`)
- **Runtime**: Node.js (standalone)
- **Responsibilities**: Heartbeat to LB (every 4s), system metrics collection (CPU/RAM/GPU), inference routing to local Ollama, exposes HTTP on port 8091
- **UDP discovery**: Listens on UDP 8888 for LB broadcast — auto-discovers LB URL without config
- **Config**: `~/.lb-worker/config.json` (mode 0o600)
- **Worker ID**: SHA256(mac:hostname:rawToken).slice(0,32) — deterministic, must match LB formula

---

## Data Flow

### Worker Registration
```
Worker Agent → POST /api/register → LB Server
  LB assigns worker ID (SHA256 derivation)
  Worker waits for admin approval (status: pending)
  Admin sees banner in Layout.tsx → approve/reject
  Worker status: pending → approved
```

### Heartbeat / Metrics
```
Worker Agent → POST /api/heartbeat (every 4s) → LB Server
  Updates: cpu_usage, ram_pct, gpu_usage, gpu_temp, ollama_models, active_inferences
  LB marks worker offline after 15s without heartbeat
```

### Inference Request Routing
```
API Client → POST /api/infer (with API key + tier header) → LB Server
  LB selects best worker: scoreWorker() = avg(latency_score, cpu_score, temp_score)
  LB proxies request to Worker Agent port 8091
  Worker proxies to local Ollama on port 11434
  LB records request in inference_requests table
```

### Admin Authentication
```
Browser → POST /api/admin/login → LB Server
  Returns JWT → stored in localStorage (key: lb_admin_session_jwt_v1)
  Subsequent requests: Authorization: Bearer <jwt>
  401/403 → auto-logout via lb_auth_invalid custom event
```

### UDP Auto-Discovery
```
LB Server → UDP broadcast :8888 → Worker Agents
  Payload: {"url": "http://192.168.x.x:8090"}
  Worker saves discovered URL, uses for registration
```

---

## Key Abstractions

| Abstraction | Location | Purpose |
|---|---|---|
| `normalizeWorker()` | `liveApi.ts:117` | Maps raw API fields to frontend shape, computes status, derives latency from last_requests |
| `normalizeStats()` | `liveApi.ts:91` | Handles snake_case / camelCase dual field names from API |
| `normalizeUser()` | `liveApi.ts:306` | Computes credits_remaining, formats lastActive |
| `scoreWorker()` | `server.js:247` | Scoring formula for worker selection: avg(latency, cpu, temp) |
| `selectBestWorker()` | `server.js:263` | Filters by model availability first, then picks highest score |
| `makeWorkerId()` | `server.js:224` | SHA256 deterministic ID derivation (must match agent.js) |
| `deriveWorkerId()` | `agent.js` | Same formula as server — identity must match |
| `getConfigBool/Num()` | `server.js:190` | Runtime-configurable thresholds from lb_config table |

---

## Entry Points

| Component | Entry Point | How to start |
|---|---|---|
| Admin desktop | `src-tauri/src/lib.rs:run()` | `npm run tauri dev` or built `.exe` |
| LB Server | `lb-server/server.js` | `node server.js` or as Tauri sidecar |
| Worker Agent | `worker-agent/agent.js` | `node agent.js` |
| Worker UI | `worker-ui/src-tauri/src/lib.rs` | Separate Tauri build |

---

## Cross-Cutting Concerns

- **Security**: Helmet headers, rate-limiting, CORS restricted, parameterized SQL, bcrypt (12 rounds), JWT, worker pre-shared tokens hashed in DB
- **Error handling**: Frontend uses silent try/catch + EMPTY_* fallbacks (no error display to user on poll failures)
- **Migrations**: Additive ALTER TABLE with try/catch in server.js (lines 56–68) — fragile, migrations silently ignored on failure
- **Config**: All thresholds in `lb_config` table with `getConfigBool/Num()` helpers — runtime-mutable without restart
- **Logging**: Worker agent has rich ANSI logger (`log.info/warn/error`) with in-memory ring buffer (500 entries), exposed via `/api/logs`
