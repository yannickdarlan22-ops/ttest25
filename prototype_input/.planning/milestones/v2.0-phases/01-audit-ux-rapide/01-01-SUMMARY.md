---
phase: 01-audit-ux-rapide
plan: 01
subsystem: api
tags: [typescript, fetch, liveApi, runtime-crash, undefined-symbol]

# Dependency graph
requires: []
provides:
  - "liveApi.ts with zero undefined symbol references"
  - "getWorkerDetail() using correct API constant (not API_BASE)"
  - "put() HTTP helper function matching post() pattern"
  - "updateUserCredits() callable without ReferenceError"
affects: [02-connectivite-worker-lb, 03-auth-credits-db]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "HTTP helper pattern: async function put/post(url, body) with authHeaders() spread into headers"
    - "URL construction: ${API}/resource/${id} (no double /api prefix)"

key-files:
  created: []
  modified:
    - src/app/data/liveApi.ts

key-decisions:
  - "Use API constant (defined line 1) not API_BASE (undefined) in getWorkerDetail()"
  - "Add put() as standalone function mirroring post() pattern rather than inline fetch — consistent with existing codebase style"
  - "Do not modify updateUserCredits() call site — it was already correct, only the missing helper needed adding"

patterns-established:
  - "HTTP helpers follow pattern: fetch with method, Content-Type header, authHeaders() spread, throw on !ok, .catch(() => ({}))"
  - "URL pattern: ${API}/resource (API already contains /api path prefix)"

requirements-completed: [CRASH-01, CRASH-02, CRASH-03]

# Metrics
duration: 2min
completed: 2026-03-19
---

# Phase 1 Plan 01: liveApi.ts Crash Fixes Summary

**Fixed two ReferenceErrors in liveApi.ts: replaced undefined API_BASE with API constant in getWorkerDetail(), and added missing put() HTTP helper for updateUserCredits()**

## Performance

- **Duration:** ~2 min
- **Started:** 2026-03-19T01:57:30Z
- **Completed:** 2026-03-19T01:58:50Z
- **Tasks:** 2
- **Files modified:** 1

## Accomplishments

- Eliminated CRASH-01: `getWorkerDetail()` now constructs the correct URL `http://127.0.0.1:8090/api/workers/:id` using the `API` constant defined on line 1
- Eliminated CRASH-02: `put()` helper function added after `post()`, matching its exact pattern with `method: "PUT"` — `updateUserCredits()` now callable without ReferenceError
- Completed CRASH-03: Full symbol audit of liveApi.ts confirms zero additional undefined references

## Task Commits

Each task was committed atomically:

1. **Task 1: Fix API_BASE and add put() function** - `b4ea9ad` (fix)
2. **Task 2: Audit all symbols in liveApi.ts** - no code changes needed; audit found no additional undefined symbols

## Files Created/Modified

- `src/app/data/liveApi.ts` - Fixed API_BASE -> API in getWorkerDetail() (line 204); added put() function after post() (lines 254-262)

## Decisions Made

- Used `${API}/workers/` (not `${API_BASE}/api/workers/`) to avoid doubling the `/api` path prefix that `API` already contains
- Added `put()` as a named function (not inline fetch) to maintain consistency with the existing `post()` helper pattern
- Did not modify `updateUserCredits()` — its call site was already correct

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

TypeScript compiler (`tsc`) not installed in project node_modules (Vite project without local tsc). Symbol verification was done via grep-based audit instead. All required symbols confirmed defined and correctly referenced.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Worker Detail page (WorkerDetail.tsx) should now load without ReferenceError — both crash conditions resolved
- updateUserCredits() callable from the Users page
- liveApi.ts is the stable API layer for all subsequent phases
- Phase 2 (connectivite-worker-lb) can proceed independently

---
*Phase: 01-audit-ux-rapide*
*Completed: 2026-03-19*
