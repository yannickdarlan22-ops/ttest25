# Phase 2: Connectivite Worker-LB - Context

**Gathered:** 2026-03-19
**Status:** Ready for planning

<domain>
## Phase Boundary

This phase audits and hardens the Worker ↔ LB connectivity pipeline: registration, heartbeat, offline detection, and worker ID formula consistency. No new features — pure stabilisation of existing v1 code. All success criteria are verifiable by reading server.js + agent.js and running the app.

</domain>

<decisions>
## Implementation Decisions

### Worker ID Formula (CONN-04)
- Authoritative formula: SHA256(mac:hostname:rawToken).slice(0,32) — must be identical in both files
- server.js: makeWorkerId at line 225 — audit vs agent.js deriveWorkerId at line 138
- If mismatch found: align agent.js to server.js (server is authoritative since it stores the ID)
- No DB migration needed if formula was already correct (IDs in DB remain valid)

### Heartbeat & Offline Detection (CONN-02, CONN-03)
- WORKER_OFFLINE_AFTER_MS = 15000ms in server.js — do not change
- Agent HEARTBEAT_MS = 4000ms — do not change (4s < 15s threshold, working correctly)
- Audit: verify server heartbeat endpoint updates last_seen correctly on every call
- Audit: verify the offline detection query uses correct timestamp arithmetic

### Registration Flow (CONN-01)
- Server accepts worker_id from body (clientId) or derives it if null — keep this dual-path
- Audit the reconnection path (existing || existingIdentity) for correctness
- No changes to registration response shape — frontend relies on {id, status, reconnected}

### Claude's Discretion
- Fix order: CONN-04 first (ID parity), then CONN-02/03 (heartbeat/offline), then CONN-01 (registration edge cases)
- Each fix in its own atomic commit
- No UX changes, no new API endpoints, no schema changes

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- server.js: makeWorkerId(mac, hostname, rawToken) at line 225 — SHA256 formula
- agent.js: deriveWorkerId(mac, hostname, token) at line 138 — must match server
- WORKER_OFFLINE_AFTER_MS = 15_000 in server.js (line 41)
- HEARTBEAT_MS = 4_000 in agent.js (line 33)
- /api/register endpoint: line 474 in server.js
- /api/heartbeat endpoint: line 540 in server.js
- buildMetrics() in agent.js: sends worker_id, mac, hostname, cpu_usage, ram_pct, etc.

### Established Patterns
- Atomic commits per fix (established in Phase 1)
- No destructive DB changes — additive only
- Node 22+ / node:sqlite native stack
- Fastify + SQLite synchronous queries

### Integration Points
- agent.js → server.js /api/register: worker sends worker_id in body
- agent.js → server.js /api/heartbeat: worker sends worker_id + metrics every 4s
- server.js offline detection: polling via last_seen timestamp vs WORKER_OFFLINE_AFTER_MS
- Dashboard frontend reads worker status from /api/workers endpoint

</code_context>

<specifics>
## Specific Ideas

- CONN-04 is likely already correct (both use SHA256(mac:hostname:token).slice(0,32)) — verify and document, fix only if mismatch found
- heartbeat endpoint must always update last_seen even if worker is not yet approved
- offline detection: verify the SQL query at line 260 of server.js is correct

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>
