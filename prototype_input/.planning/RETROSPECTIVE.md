# Project Retrospective

*A living document updated after each milestone. Lessons feed forward into future planning.*

---

## Milestone: v2.0 — Fiabilisation

**Shipped:** 2026-03-19
**Phases:** 3 | **Plans:** 7 | **Requirements:** 18/18

### What Was Built

- Fixed two `ReferenceError` crashes in `liveApi.ts` — `API_BASE` → `API`, added `put()` HTTP helper
- Worker Detail page functional end-to-end (metrics, status badge, last requests, all 7 tabs)
- Worker registration fix — `agent.js` reads `status` field instead of never-existing `approved` field
- Heartbeat/offline detection confirmed correct — 15s threshold consistent across all 5 paths
- DB migration catch blocks made observable — `console.warn('[db:migrate]', e.message)` on real failures
- All 4 AUTH requirements confirmed PASS via grep-verifiable code audit (no code changes needed)

### What Worked

- **Research-first approach paid off**: RESEARCH.md for Phase 3 had HIGH confidence on all 4 AUTH requirements. This turned execution into audit-only, saving significant time.
- **Wave-based parallel execution**: Plans 03-01 and 03-02 ran in parallel with no conflicts despite both touching `server.js` (one modified, one read-only audit).
- **Observable catch block pattern**: The `e.message?.includes('duplicate column')` approach is clean and version-resilient — a reusable pattern for SQLite migrations.
- **Verification scores**: 2/3 phases passed automated verification immediately (no gaps found), 1 phase needed human UAT — overall clean execution.

### What Was Inefficient

- **Phase 1 ROADMAP status**: The roadmap archive shows Phase 1 as "Gap closure pending" (03-PLAN not checked) — ROADMAP checkbox tracking drifted during execution. Minor tracking debt.
- **No milestone audit before completion**: Skipped `/gsd:audit-milestone` and proceeded directly. Was safe here because requirements were clean, but the pattern should be to audit first.
- **MILESTONES.md auto-generated empty**: The `milestone complete` CLI couldn't extract one-liners from SUMMARY.md automatically (SUMMARY format uses bold headers, not a dedicated `one_liner` field). Required manual fill.

### Patterns Established

- **Auth audit pattern**: grep `preHandler.*requireAdmin` count + verify 401-only paths + check credit gate order + confirm single deduction point — four checks fully verify the auth requirements
- **Migration catch pattern**: `catch (e) { if (!e.message?.includes('duplicate column')) console.warn('[db:migrate]', e.message); }` — distinguishes expected re-runs from real failures
- **Audit-then-fix**: Research phase identifies HIGH/MEDIUM/LOW confidence items; HIGH confidence items become audit tasks (no code change expected), LOW confidence become fix tasks

### Key Lessons

1. **HIGH confidence research → audit-only plans**: When RESEARCH.md says HIGH confidence for a requirement, the plan should be structured as audit-first with fix-if-found. This avoids unnecessary code changes.
2. **Schema audits are cheap insurance**: The DB-02/DB-03 audit took minutes and confirmed no mismatch — worth doing on any migration-heavy codebase before adding features.
3. **`status` field vs `approved` field bug**: The CONN-01 bug (agent reading non-existent `approved` field) was invisible at startup — only manifested when a worker tried to auto-approve. Field name mismatches in API contracts need tests.

### Cost Observations

- Model mix: ~0% opus (planning used opus but not tracked here), ~100% sonnet for execution
- Verification: 2 automated passes, 1 human_needed (Phase 1), all UAT passed
- Notable: Phase 3 AUTH audit was essentially zero-cost code change — research investment pays forward

---

## Cross-Milestone Trends

### Process Evolution

| Milestone | Phases | Plans | Key Change |
|-----------|--------|-------|------------|
| v2.0 | 3 | 7 | First GSD milestone — established research→plan→execute→verify loop |

### Cumulative Quality

| Milestone | Requirements | Verified | UAT Issues |
|-----------|-------------|---------|------------|
| v2.0 | 18 | 18/18 | 0 |

### Top Lessons (Verified Across Milestones)

1. Research-phase confidence levels directly predict plan complexity — invest in RESEARCH.md
2. Grep-verifiable acceptance criteria make verification fast and reliable

