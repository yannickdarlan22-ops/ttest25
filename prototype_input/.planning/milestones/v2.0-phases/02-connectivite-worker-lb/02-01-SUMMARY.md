---
phase: 02-connectivite-worker-lb
plan: 01
subsystem: api
tags: [worker-agent, load-balancer, registration, heartbeat, crypto, sha256]

# Dependency graph
requires:
  - phase: 01-audit-ux-rapide
    provides: liveApi.ts crash fixes unblocking frontend Worker Detail page
provides:
  - CONN-04 verified: worker ID formula parity between server.js and agent.js confirmed
  - CONN-01 fixed: agent.js register() correctly detects approval status from registration response
affects:
  - 02-connectivite-worker-lb (remaining plans)
  - 03-auth-credits-db

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Server registration response uses {id, status, reconnected} — status field is the approval indicator"
    - "Heartbeat response uses {ok, status, approved} — approved boolean is the approval indicator"
    - "Worker ID: SHA256(mac:hostname:rawToken).digest('hex').slice(0, 32) — same formula on both sides"

key-files:
  created: []
  modified:
    - worker-agent/agent.js

key-decisions:
  - "Server is authoritative: agent.js adapted to match server.js response shape (not the reverse)"
  - "Only one line changed in agent.js (line 619): approved field → status field for register() response"
  - "heartbeat() left unchanged — it correctly reads the approved boolean that heartbeat endpoint does return"

patterns-established:
  - "Register response: res.body?.status === 'approved' (status string, not boolean)"
  - "Heartbeat response: res.body?.approved === true (boolean, not status string)"

requirements-completed: [CONN-04, CONN-01]

# Metrics
duration: 2min
completed: 2026-03-19
---

# Phase 2 Plan 01: Worker Registration Approval Detection Fix Summary

**Fixed agent.js register() to read `status` field instead of missing `approved` field — auto-approved workers now immediately know they are approved at registration time (CONN-01), and worker ID formula parity confirmed identical on both sides (CONN-04)**

## Performance

- **Duration:** ~2 min
- **Started:** 2026-03-19T03:26:00Z
- **Completed:** 2026-03-19T03:28:24Z
- **Tasks:** 2
- **Files modified:** 1

## Accomplishments

- CONN-04 verified: `makeWorkerId()` (server.js) and `deriveWorkerId()` (agent.js) produce identical output — both use SHA256(`${mac}:${hostname}:${token}`).digest("hex").slice(0,32), same separator, same slice length
- CONN-01 fixed: `register()` in agent.js line 619 corrected from `res.body?.approved === true` to `res.body?.status === "approved"` — server never returned an `approved` boolean in register response
- Token flow parity confirmed: agent sends `config.worker_token` as `X-Worker-Token` header and uses same value in `deriveWorkerId()` — server reads it via `req.headers["x-worker-token"]` and passes to `makeWorkerId()` — both sides hash the same raw token

## Task Commits

Each task was committed atomically:

1. **Task 1: Verify CONN-04 — worker ID formula parity** — audit only, no commit needed (no code change)
2. **Task 2: Fix CONN-01 — agent registration approval detection** - `207c13f` (fix)

## Files Created/Modified

- `worker-agent/agent.js` — Line 619: `res.body?.approved === true` changed to `res.body?.status === "approved"` in `register()` function

## Decisions Made

- Server is authoritative per CONTEXT.md decision — agent adapted to match server's actual response shape
- No change to heartbeat() which correctly uses `res.body?.approved === true` (heartbeat endpoint does return an `approved` boolean, unlike the register endpoint)

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- CONN-01 and CONN-04 resolved — worker registration approval flow is now correct
- Ready to continue with plan 02 of phase 02 (remaining connectivity fixes)
- No blockers

---
*Phase: 02-connectivite-worker-lb*
*Completed: 2026-03-19*
