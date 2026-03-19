# Phase 3: Auth, Credits et DB - Context

**Gathered:** 2026-03-19
**Status:** Ready for planning

<domain>
## Phase Boundary

This phase audits and hardens the three backend safety gates: (1) JWT admin authentication, (2) API key + credit validation before inference routing, (3) credit deduction atomicity, and (4) DB migration observability. No new features — pure stabilisation of existing v1 code. All issues are in lb-server/server.js.

</domain>

<decisions>
## Implementation Decisions

### Auth Gate (AUTH-01)
- `requireAdmin` hook (server.js:280-285) already returns 401 for invalid/expired JWT via try/catch around `jwt.verify()`
- Audit: verify `requireAdmin` is applied to ALL admin endpoints (not just some)
- Audit: verify no 500 leakage on malformed tokens (current catch block returns 401, looks correct)
- Fix only if a missing preHandler or 500 path is found

### Credit Gate (AUTH-02)
- Inference endpoint must validate API key tier + available credits BEFORE routing to worker
- Audit the credit check in the dispatch/inference path (around line 1040 in server.js)
- Fix if credits are checked after routing or not checked at all

### Credits Endpoint (AUTH-03)
- `PUT /api/users/:id/credits` exists at server.js:706 — server-side is correct
- Frontend `updateUserCredits()` in `liveApi.ts` calls `put()` — already fixed in Phase 1 (CRASH-02)
- Audit: confirm the server endpoint works end-to-end and the liveApi.ts fix is wired correctly
- No new server changes needed unless an additional bug is found

### Credit Deduction Atomicity (AUTH-04)
- Credit deduction at server.js:982: `UPDATE api_users SET credits_used = credits_used + ?`
- SQLite serializes writes — no race condition possible in single-process Node.js
- Audit: verify no double-deduction path exists (e.g., retry logic that counts twice)

### DB Migration Observability (DB-01)
- Lines 61-71: all ALTER TABLE migrations are `try {} catch {}` — completely silent on failure
- Fix: add `console.warn()` or `console.error()` in each catch block
- Example: `catch (e) { if (!e.message.includes('duplicate column')) console.warn('[migrate]', e.message); }`
- Distinguish expected "duplicate column" errors (already migrated) from real errors

### DB Schema vs Code Alignment (DB-02, DB-03)
- Audit all columns referenced in active SQL queries against the CREATE TABLE schema
- Flag any column referenced in code but not in schema (or vice versa)
- Fix only missing columns — no destructive changes

### Claude's Discretion
- Fix order: DB-01 first (quick win, high visibility), then AUTH audits, then schema alignment
- Each fix in its own atomic commit
- No UX changes, no new endpoints, no schema changes beyond additive fixes

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `requireAdmin` hook: server.js:280-285 — JWT gate
- `requireUserApiKey` hook (if exists): check around line 300-330
- Credit check in inference: around server.js:1040
- DB migrations: server.js:61-71 (ALTER TABLE with empty catch blocks)
- `updateUserCredits` endpoint: server.js:706-710
- liveApi.ts `put()` helper: already fixed in Phase 1

### Established Patterns
- Atomic commits per fix (established in Phase 1 and 2)
- No destructive DB changes — additive only
- console.warn/console.error for observability (not throw — migrations are optional columns)
- Node 22+ / node:sqlite native stack

### Integration Points
- server.js requireAdmin → all `/api/admin/*`, `/api/tokens`, `/api/workers/:id/approve`, etc.
- server.js credit gate → inference dispatch (POST /api/v1/chat/completions or similar)
- liveApi.ts updateUserCredits() → PUT /api/users/:id/credits in server.js

</code_context>

<specifics>
## Specific Ideas

- DB-01 fix: silent catch `{}` → `catch (e) { if (!e.message?.includes('duplicate column')) console.warn('[db:migrate]', e.message); }`
- This distinguishes "already migrated" (expected, silent) from real errors (warn)
- AUTH-01 is likely already correct — `requireAdmin` returns 401 correctly. Focus audit on verifying preHandler coverage on all admin routes.

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>
