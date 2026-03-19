# Milestones

## v2.0 Fiabilisation (Shipped: 2026-03-19)

**Phases completed:** 3 phases, 7 plans, 14 tasks
**Requirements:** 18/18 complete (CRASH ×3, DETAIL ×4, CONN ×4, AUTH ×4, DB ×3)

**Key accomplishments:**

- Fixed two `ReferenceError` crashes in `liveApi.ts` — `API_BASE` → `API` constant, added missing `put()` HTTP helper
- Worker Detail page fully functional — metrics, status badge, last requests all wired end-to-end
- Fixed worker registration — `agent.js` now reads `status` field; auto-approved workers detect approval correctly (CONN-01)
- Heartbeat and offline detection confirmed correct — 15s threshold consistent across all 5 paths (CONN-02, CONN-03)
- DB migration catch blocks made observable — real failures surface via `console.warn('[db:migrate]')` (DB-01)
- All 4 AUTH requirements confirmed PASS — JWT gate on 27 routes, credit pre-check before enqueue, single atomic deduction point

---
