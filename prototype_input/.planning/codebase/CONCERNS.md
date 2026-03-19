# CONCERNS.md

## Critical Bugs

### 1. `API_BASE` undefined in liveApi.ts
**File**: `src/app/data/liveApi.ts:204`
**Severity**: Critical — runtime crash on any `getWorkerDetail()` call
**Detail**: `getWorkerDetail()` references `API_BASE` which is never declared. The file uses `API` (constant on line 1). This will throw `ReferenceError: API_BASE is not defined` when the WorkerDetail page loads.
```typescript
// Line 204 — BUG: API_BASE is undefined
const res = await fetch(`${API_BASE}/api/workers/${encodeURIComponent(workerId)}`, {
// Should be: `${API}/workers/${workerId}`
```

### 2. `put()` function undefined in liveApi.ts
**File**: `src/app/data/liveApi.ts:353`
**Severity**: Critical — runtime crash on `updateUserCredits()` call
**Detail**: `updateUserCredits()` calls `put(...)` which is never declared in the file. Only `post()` and `getJson()` are defined. Calling this function will throw `ReferenceError: put is not defined`.
```typescript
// Line 353 — BUG: put() is not defined
export async function updateUserCredits(id: string, credits: number) {
  return put(`${API}/users/${id}/credits`, { credits });
}
```

---

## Technical Debt

### Silent Failures Throughout Frontend
**Severity**: Medium
**Pattern**: Every polling function wraps `try/catch` and returns empty state silently. Users have no way to know if the backend is down vs. returning empty data.
```typescript
// Same pattern repeated ~10 times in liveApi.ts
} catch {
  return EMPTY_WORKERS; // User sees empty list, not error
}
```

### Silent DB Migrations (server.js)
**Severity**: Medium
**File**: `lb-server/server.js:56-68`
**Detail**: `ALTER TABLE` migrations are wrapped in bare `try/catch {}` — errors are completely swallowed. A failed migration (e.g., due to column name collision) is invisible and will leave the DB in a broken state silently.

### Synchronous SQLite Blocking Event Loop
**Severity**: Medium
**Detail**: `node:sqlite`'s `DatabaseSync` is synchronous. All DB operations (including writes during heartbeats) block the Fastify event loop. Under load with many workers sending heartbeats simultaneously, this will cause request queuing and latency spikes.

### No Test Coverage
**Severity**: High
**Detail**: Zero automated tests. See `TESTING.md` for details. The worker ID derivation consistency between `server.js` and `agent.js` is a critical untested invariant.

### Hardcoded `maxParallel: 4`
**File**: `src/app/data/liveApi.ts:155`
**Detail**: `normalizeWorker()` hardcodes `maxParallel: 4` instead of reading from worker data. This value is never accurate.

### `any` Types Proliferation
**Detail**: Extensive use of `any` in frontend — `normalizeWorker(w: any)`, `normalizeUser(u: any)`, `useState<any[]>`. No typed API response contracts.

### Missing Route: `/settings`
**File**: `src/app/components/Layout.tsx:181`
**Detail**: The user dropdown has a "Settings" link that navigates to `/settings`, but this route may not be registered in `routes.tsx`. Needs verification.

---

## Security Concerns

### JWT Stored in localStorage
**File**: `src/app/data/liveApi.ts:60`
**Detail**: Admin session JWT stored in `localStorage` — vulnerable to XSS. A `httpOnly` cookie would be more secure. Acceptable for a local-only admin tool but worth noting if ever exposed to a network.

### Worker Inference Port 8091 Unauthenticated
**File**: `worker-agent/agent.js`
**Detail**: The worker's inference endpoint (`:8091/infer`) is accessed directly from the LB server. If the worker machine is on a shared network, any host that can reach port 8091 could potentially submit inference requests without going through the LB auth layer. The LB validates API keys but the worker doesn't independently validate the LB's identity.

### No Input Validation on Inference Requests
**Detail**: The `/api/infer` endpoint proxies the full request body to Ollama. There's no validation of prompt length, model name format, or request structure before forwarding. A malformed or oversized prompt will reach Ollama directly.

---

## Performance Concerns

### Polling on Every Page
**Detail**: Each page independently polls the LB server at 3–6s intervals. With 7+ pages potentially open or rerendering, this creates redundant parallel requests. There's no shared subscription or SSE/WebSocket optimization.

### No Pagination on Workers/Requests Lists
**Detail**: `GET /api/workers` returns all workers in one response. `GET /api/inference/history` likely does the same. At scale (100+ workers, 10k+ requests), these endpoints will be slow and front-end rendering will degrade.

### `scoreWorker()` Latency Formula
**File**: `server.js:248`
**Detail**: `latency_p50` defaults to 50ms in the score calculation (`Math.max(0, 100 - (w.latency_p50 || 50))`). A new worker with no history gets a latency score of 50/100, which is reasonable, but the formula gives equal weight to latency, CPU, and GPU temp — CPU-bound vs latency-bound workloads are not differentiated.

---

## Fragile Areas

### Worker ID Derivation Cross-Boundary Contract
**Detail**: `makeWorkerId()` in `server.js:224` and `deriveWorkerId()` in `agent.js` must produce identical output. This cross-file contract has no test. Any refactor of one without the other breaks all worker registrations silently.

### Offline Detection Timing
**Detail**: Workers are marked offline after `WORKER_OFFLINE_AFTER_MS = 15_000`. Worker sends heartbeat every 4s. The gap allows up to 3 missed heartbeats before offline — but UI still shows cached data until next frontend poll (3–6s more). Edge cases during worker restart may flap status.

### `node:sqlite` Node 22+ Requirement
**Detail**: `lb-server/server.js` uses `require("node:sqlite")` which is only available in Node 22+. No version check at startup. Running on Node 20 or earlier throws a cryptic `Cannot find module 'node:sqlite'` error with no guidance.

### Binary Bundling (lb-server.exe)
**File**: `src-tauri/binaries/lb-server-x86_64-pc-windows-msvc.exe`
**Detail**: The server binary is committed to the repository (`5.7MB+`). Updates require rebuilding the binary with `npm run build-exe` in `lb-server/` and committing the new binary. Easy to forget, leading to stale binary in releases.

---

## Missing Features / Gaps

- No real-time push (SSE/WebSocket) — all updates via polling
- No persistent inference queue — requests are routed and forgotten; queue state is in-memory only
- Chaos Engineering page exists in UI but backend implementation status unknown
- Playbook rules exist in DB but execution logic (actually running remediation actions) is not visible in server code review
- Worker UI (`worker-ui/`) is a separate Tauri app but its integration with the worker agent is unclear from source alone
