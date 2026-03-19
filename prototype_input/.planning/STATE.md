---
gsd_state_version: 1.0
milestone: v2.0
milestone_name: milestone
status: unknown
last_updated: "2026-03-19T12:47:16.731Z"
progress:
  total_phases: 3
  completed_phases: 3
  total_plans: 7
  completed_plans: 7
---

# STATE — AI Fleet Control

## Project Reference

**Core value:** Le pipeline LB → Worker → Ollama doit fonctionner de manière fiable — les crashs silencieux et les déconnexions non gérées rendent le système inutilisable.
**Milestone:** v2.0 — Fiabilisation pipeline end-to-end
**Constraint:** No UX changes — stability fixes only. No new features.

---

## Current Position

Phase: 03 (auth-credits-et-db) — COMPLETE
Plan: 2 of 2

## Phase Summary

| Phase | Goal (short) | Status |
|-------|--------------|--------|
| 1 — Frontend Crashes + Worker Detail | Fix liveApi.ts crashes, unblock Worker Detail page | COMPLETE (2/2 plans done) |
| 2 — Connectivité Worker-LB | Stable registration / heartbeat / offline pipeline | COMPLETE (2/2 plans done) |
| 3 — Auth, Credits et DB | Harden auth gates, fix credits, surface DB migration errors | COMPLETE (2/2 plans done) |

---

## Accumulated Context

### Known Critical Bugs (pre-existing, from codebase analysis)

- `liveApi.ts:204` — `API_BASE` undefined → ReferenceError on any Worker Detail load — **FIXED (01-01, b4ea9ad)**
- `liveApi.ts:353` — `put()` undefined → ReferenceError on updateUserCredits() — **FIXED (01-01, b4ea9ad)**
- `server.js:56-68` — DB migrations in bare `try/catch {}` — failures are invisible — **FIXED (03-01)**
- `makeWorkerId()` (server.js) vs `deriveWorkerId()` (agent.js) — same contract, no test — fragile — **VERIFIED IDENTICAL (02-01, 207c13f)**
- `agent.js:619` — `res.body?.approved` undefined in register response → approved always false — **FIXED (02-01, 207c13f)**

### Key Technical Constraints

- Node 22+ required for `node:sqlite` — do not downgrade
- No destructive DB migrations — additive ALTER TABLE only
- Each fix must be committed separately with a clear message
- No UX changes (no layout, color, or component modifications)

### Architecture Quick Reference

- Frontend API layer: `src/app/data/liveApi.ts` — single file for all HTTP calls
- LB Server: `lb-server/server.js` — Fastify + SQLite (Node 22+, port 8090)
- Worker Agent: `worker-agent/agent.js` — heartbeat every 4s, port 8091
- Worker offline threshold: `WORKER_OFFLINE_AFTER_MS = 15_000`
- Admin JWT: 8h expiry, stored in `~/.lb-server/.jwt_secret`

### Decisions Log

| Decision | Rationale | Date |
|----------|-----------|------|
| Phase 1 = CRASH + DETAIL together | DETAIL-01..04 are directly unblocked by fixing CRASH-01..03 — same file, same delivery boundary | 2026-03-19 |
| Phase 2 independent of Phase 3 | CONN fixes (server.js + agent.js behavior) do not depend on auth/DB fixes | 2026-03-19 |
| Phase 3 depends on Phase 1 only | Auth gate relies on updateUserCredits() (fixed in Phase 1 via CRASH-02) | 2026-03-19 |
| Use API not API_BASE in getWorkerDetail() | API already contains /api path prefix — API_BASE was never defined | 2026-03-19 |
| Add put() as named function mirroring post() | Consistent with existing codebase HTTP helper pattern; updateUserCredits() call site unchanged | 2026-03-19 |
| No code changes in Plan 02 | All four DETAIL requirements already satisfied by Plan 01 fixes — verified via grep and vite build | 2026-03-19 |
| TypeScript check via vite build | Project has no tsconfig.json or standalone tsc — vite build (esbuild) is the compilation mechanism | 2026-03-19 |
| Server authoritative for register response shape | agent.js reads status field (not approved boolean) from register response; heartbeat response correctly uses approved boolean | 2026-03-19 |
| No code changes in Plan 02-02 | All heartbeat and offline detection logic was already correct — two valid timestamp patterns (Pattern A ms, Pattern B seconds) coexist consistently | 2026-03-19 |
| No code changes in Plan 03-02 | All four AUTH requirements already satisfied — requireAdmin on 27 routes, hasCredits before enqueueJob, credits endpoint correct, single atomic deduction point | 2026-03-19 |
| Use e.message?.includes('duplicate column') in migration catch | SQLite error messages vary by version but always contain this substring for re-adding existing columns; optional chaining handles wrapped error objects | 2026-03-19 |
| DB-02/DB-03 audit-only — no code changes needed | All 17 inference_requests columns (10 base + 7 migration) verified against active SQL — no mismatch found | 2026-03-19 |

---

## Blockers

None. CONN-04 risk resolved — formulas were already identical, no divergence found.

---

## Session Continuity

To resume work:

1. Read `.planning/ROADMAP.md` to confirm current phase
2. Read `.planning/phases/` for active plan (if any)
3. Check phase status in progress table above
4. Continue from current plan step

---

*State initialized: 2026-03-19*
*Last session: 2026-03-19T12:51:00Z — Completed 03-02-PLAN.md*
*Milestone: v2.0 — Fiabilisation pipeline end-to-end*
