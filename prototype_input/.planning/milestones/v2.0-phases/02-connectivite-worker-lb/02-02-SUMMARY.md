---
phase: 02-connectivite-worker-lb
plan: "02"
subsystem: api
tags: [heartbeat, offline-detection, sqlite, timestamp-arithmetic]

# Dependency graph
requires:
  - phase: 02-connectivite-worker-lb
    provides: Plan 02-01 fixed agent.js registration response parsing — server.js heartbeat/register already correct
provides:
  - Verified CONN-02: heartbeat always updates last_seen in epoch seconds with no approval gate
  - Verified CONN-03: all 5 offline detection paths use consistent timestamp arithmetic, 15s threshold
affects: [03-auth-credits-db]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Two valid patterns for offline check: Pattern A (JS-side ms) and Pattern B (SQL-side seconds) — both correct as long as units match throughout"
    - "last_seen stored as epoch seconds (Math.floor(Date.now()/1000)); comparisons multiply by 1000 when using Date.now()"

key-files:
  created: []
  modified: []

key-decisions:
  - "No code changes required in plan 02-02 — all heartbeat and offline detection logic was already correct"
  - "Two consistent timestamp patterns coexist in server.js: Pattern A (Date.now() ms) in JS-side checks, Pattern B (unixepoch() seconds) in SQL-side checks — both valid"
  - "Watchdog runs every WORKER_OFFLINE_AFTER_MS (15s) and uses seconds-based threshold, matching Pattern B"

patterns-established:
  - "Offline threshold pattern A (JS): (Date.now() - last_seen * 1000) < WORKER_OFFLINE_AFTER_MS"
  - "Offline threshold pattern B (SQL): (unixepoch() - last_seen) < Math.floor(WORKER_OFFLINE_AFTER_MS / 1000)"

requirements-completed: [CONN-02, CONN-03]

# Metrics
duration: 5min
completed: 2026-03-19
---

# Phase 02 Plan 02: Heartbeat and Offline Detection Audit Summary

**Audit confirmed CONN-02 and CONN-03: heartbeat always updates last_seen in epoch seconds (no approval gate), and all 5 offline detection paths use consistent timestamp arithmetic with 15s threshold.**

## Performance

- **Duration:** ~5 min
- **Started:** 2026-03-19T03:27:00Z
- **Completed:** 2026-03-19T03:31:37Z
- **Tasks:** 2 (audit-only — no code changes)
- **Files modified:** 0

## Accomplishments

- Verified CONN-02: heartbeat endpoint (lines 540-593) always updates `last_seen = now` where `now = Math.floor(Date.now() / 1000)`, with no conditional guard preventing the UPDATE for pending/rejected workers. Early returns are only the 400 (no worker_id) and 404 (unknown worker) checks at lines 549-552.
- Verified CONN-02: POST /api/register sets `last_seen = now` in both the UPDATE path (reconnection, line 499/509) and the INSERT path (new registration, line 520/523).
- Verified CONN-02: heartbeat response (line 593) returns `{ok: true, status: worker.status, approved: worker.status === "approved"}` — correct shape, reads pre-update worker state (acceptable, agent sees updated status on next heartbeat).
- Verified CONN-03: all 5 offline detection locations confirmed consistent and correct:
  1. `getAvailableWorkers` (line 259): `(? - last_seen * 1000) < ?` with `[Date.now(), WORKER_OFFLINE_AFTER_MS]` — Pattern A in SQL.
  2. `GET /api/workers/:id` (line 453): `(now - w.last_seen * 1000) < WORKER_OFFLINE_AFTER_MS` — Pattern A in JS.
  3. `GET /api/workers` (line 469): same as above — Pattern A in JS.
  4. Inference endpoint (line 1069): `(unixepoch() - last_seen) < ?` with `Math.floor(WORKER_OFFLINE_AFTER_MS / 1000)` — Pattern B in SQL.
  5. Watchdog (lines 1183-1198): `threshold = epoch_sec - WORKER_OFFLINE_AFTER_MS/1000`, then `last_seen < threshold` — Pattern B equivalent. Runs every `WORKER_OFFLINE_AFTER_MS` (15s).
- `WORKER_OFFLINE_AFTER_MS = 15_000` constant confirmed unchanged at line 41.

## Task Commits

This plan was audit-only — no code was modified. Both tasks verified correct behavior in existing code.

1. **Task 1: Audit CONN-02** — No commit (audit-only, no file changes)
2. **Task 2: Audit CONN-03** — No commit (audit-only, no file changes)

**Plan metadata:** (see final commit hash below)

## Files Created/Modified

None — audit-only plan. All 5 offline detection code paths and the heartbeat endpoint were already correct.

## Decisions Made

- No code changes required: all heartbeat and offline detection logic was already correctly implemented.
- Two valid timestamp patterns coexist in server.js and are both correct: Pattern A uses `Date.now()` (milliseconds) on the JS side with multiplication `last_seen * 1000`; Pattern B uses `unixepoch()` (seconds) on the SQL side with division `WORKER_OFFLINE_AFTER_MS / 1000`.
- Watchdog interval set to `WORKER_OFFLINE_AFTER_MS` (15s) is correct — a stopped agent will be detected within one watchdog cycle (15s max latency).

## Deviations from Plan

None — plan executed exactly as written. Both audits passed with no bugs found.

## Issues Encountered

None. All verification scripts passed on first run.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

- Phase 02 complete: CONN-01 (agent.js register fix, plan 02-01) and CONN-02/CONN-03 (heartbeat/offline audit, plan 02-02) all satisfied.
- Phase 03 (Auth, Credits, DB) can start: its prerequisite of updateUserCredits() being fixed (CRASH-02, plan 01-01) is already satisfied.
- Known pre-existing issue deferred to Phase 3: `server.js:56-68` — DB migrations in bare `try/catch {}` — failures are invisible.

## Self-Check: PASSED

- `.planning/phases/02-connectivite-worker-lb/02-02-SUMMARY.md` — FOUND

---
*Phase: 02-connectivite-worker-lb*
*Completed: 2026-03-19*
