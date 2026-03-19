# STRUCTURE.md

## Directory Layout

```
prototype_input/
├── src/                          # React/TypeScript frontend SPA
│   ├── main.tsx                  # App entry point
│   ├── styles/
│   │   └── theme.css             # CSS variables, global theme
│   └── app/
│       ├── App.tsx               # Root component with AuthGate + Router
│       ├── routes.tsx            # Route definitions (React Router v7)
│       ├── components/
│       │   ├── Layout.tsx        # Shell: sidebar + topbar + approval banner
│       │   ├── AuthGate.tsx      # JWT auth check, redirects to login
│       │   ├── WorkerCard.tsx    # Worker tile component
│       │   ├── StatusBadge.tsx   # Colored status indicator
│       │   ├── QueuePill.tsx     # Queue tier display pill
│       │   ├── figma/            # Figma-generated components
│       │   └── ui/               # Shadcn/UI component library (40+ components)
│       ├── data/
│       │   ├── liveApi.ts        # HTTP client + all API calls + normalization
│       │   └── mockData.ts       # Static mock data (dev/fallback)
│       └── pages/
│           ├── FleetOverview.tsx # Dashboard: worker grid + stats
│           ├── Workers.tsx       # Worker list with approve/reject
│           ├── WorkerDetail.tsx  # Single worker detail view
│           ├── LoadBalancer.tsx  # Queue tiers + routing config
│           ├── CreditsUsers.tsx  # API users + credits management
│           ├── AlertsHistory.tsx # Alert log + resolve actions
│           ├── Playbook.tsx      # Automation rules management
│           ├── ChaosEngineering.tsx # Chaos testing UI
│           └── Settings.tsx      # Admin settings + password change
│
├── lb-server/
│   ├── server.js                 # All-in-one: DB schema, auth, routes, dispatch
│   └── package.json              # Fastify, bcryptjs, jsonwebtoken, uuid
│
├── worker-agent/
│   └── agent.js                  # Worker daemon: registration, heartbeat, inference proxy
│
├── src-tauri/
│   ├── src/lib.rs                # Tauri setup: sidecar spawn, port wait, kill on exit
│   ├── tauri.conf.json           # App config, window settings
│   ├── Cargo.toml                # Rust dependencies
│   └── binaries/
│       └── lb-server-x86_64-pc-windows-msvc.exe  # Bundled server binary
│
├── worker-ui/
│   └── src-tauri/src/lib.rs      # Worker companion desktop app (separate Tauri)
│
├── .planning/                    # GSD planning directory
│   ├── codebase/                 # Codebase map (this directory)
│   └── STATE.md                  # Project state (if initialized)
│
├── package.json                  # Frontend deps (React, Radix UI, Tailwind, Vite)
├── vite.config.*                 # Vite build config
├── tsconfig.json                 # TypeScript config
└── build.bat                     # Windows build script
```

---

## Key Locations

| What you need | Where to look |
|---|---|
| Add a new page/route | `src/app/pages/` + `src/app/routes.tsx` |
| Add a nav item | `src/app/components/Layout.tsx:21` (`navItems` array) |
| New API endpoint (server) | `lb-server/server.js` (add Fastify route) |
| New API call (frontend) | `src/app/data/liveApi.ts` |
| UI components | `src/app/components/ui/` (Shadcn) |
| Database schema | `lb-server/server.js:80` (`db.exec(CREATE TABLE...)`) |
| DB migrations | `lb-server/server.js:56` (ALTER TABLE try/catch blocks) |
| Config defaults | `lb-server/server.js:178` (`_cfgDefault.run(...)`) |
| Auth middleware | `lb-server/server.js` (look for `verifyJwt` usages) |
| Worker scoring | `lb-server/server.js:247` (`scoreWorker()`) |
| Data normalization | `src/app/data/liveApi.ts:117` (`normalizeWorker()`) |
| Theme/colors | `src/styles/theme.css` |

---

## Naming Conventions

### Frontend (TypeScript/React)
- **Components**: PascalCase files and exports (`WorkerCard.tsx`, `Layout.tsx`)
- **Pages**: PascalCase, suffix-less (`FleetOverview.tsx`, not `FleetOverviewPage.tsx`)
- **Functions**: camelCase (`normalizeWorker`, `scoreWorker`, `getMetricColor`)
- **Types/interfaces**: PascalCase (`WorkerCardProps`, `LbConfig`, `ApiError`)
- **Constants**: SCREAMING_SNAKE_CASE (`EMPTY_WORKERS`, `EMPTY_STATS`, `KEY_SESSION`)
- **API empty states**: `EMPTY_*` prefix for default/fallback values

### Backend (Node.js)
- **Functions**: camelCase (`scoreWorker`, `selectBestWorker`, `makeWorkerId`)
- **DB columns**: snake_case (`cpu_usage`, `ram_pct`, `last_seen`)
- **Routes**: kebab-case paths (`/api/workers/:id/approve`, `/api/alerts/resolve-all`)
- **Constants**: SCREAMING_SNAKE_CASE (`WORKER_OFFLINE_AFTER_MS`, `BCRYPT_ROUNDS`)

### Rust (Tauri shell)
- **Functions**: snake_case (`find_sidecar`, `spawn_hidden`, `wait_port`)
- **Structs**: PascalCase (`SidecarPid`)
- **Constants**: SCREAMING_SNAKE_CASE (`LB_PORT`, `CREATE_NO_WINDOW`)

---

## Where to Add New Code

| Task | Location | Pattern to follow |
|---|---|---|
| New dashboard widget | `src/app/pages/FleetOverview.tsx` | Copy existing polling pattern with useEffect + setInterval |
| New worker action | `liveApi.ts` (new export fn) + `lb-server/server.js` (new route) | Follow `approveWorker` pattern |
| New DB table | `server.js` in `db.exec()` block | Add `CREATE TABLE IF NOT EXISTS` |
| New DB column | `server.js` migration block (lines 56-68) | `try { db.prepare("ALTER TABLE...").run() } catch {}` |
| New config key | `server.js:178` (`_cfgDefault.run(...)`) | Use `getConfigBool/Num()` to read |
| New Shadcn component | `src/app/components/ui/` | Already ~40 components available, check before adding |
