---
phase: 03-auth-credits-et-db
verified: 2026-03-19T14:00:00Z
status: passed
score: 8/8 must-haves verified
gaps: []
human_verification:
  - test: "Start lb-server fresh against a DB that already has all 7 columns migrated — confirm no [db:migrate] warnings appear on startup"
    expected: "Server starts cleanly, zero [db:migrate] lines in stdout — duplicate column errors are silenced"
    why_human: "Requires a live Node.js process; can only confirm the conditional logic is correct statically"
  - test: "Start lb-server against a fresh DB or a DB missing one column — confirm a [db:migrate] warn IS emitted for the real failure"
    expected: "console.warn('[db:migrate]', <error message>) is visible for any non-duplicate-column migration error"
    why_human: "Requires a controlled DB state; cannot simulate a real failure via grep"
  - test: "Send a request to any admin endpoint (e.g. GET /api/tokens) with an expired or tampered JWT"
    expected: "HTTP 401 is returned, not 500 and not 200"
    why_human: "JWT expiry is runtime behavior — requires a live server and a known-bad token"
  - test: "Send a POST /v1/chat/completions with an API key whose credits_used >= daily_limit"
    expected: "HTTP 402 Crédits insuffisants — job is NOT dispatched to any worker"
    why_human: "Credit gate logic verified statically; runtime sequencing needs end-to-end confirmation"
---

# Phase 3: Auth, Credits et DB — Verification Report

**Phase Goal:** Les gates d'acces (JWT admin + API key utilisateur) rejettent correctement les requetes invalides, la deduction de credits est fiable, et les migrations DB sont observables au demarrage.
**Verified:** 2026-03-19T14:00:00Z
**Status:** PASSED
**Re-verification:** No — initial verification

---

## Goal Achievement

### Success Criteria (from ROADMAP.md)

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 1 | Une requete avec un JWT expire ou invalide vers un endpoint admin retourne HTTP 401 et non une erreur 500 ou un acces non garde | VERIFIED | `requireAdmin` (server.js:294-299) has exactly two code paths: missing/malformed header → 401, failed `verifyJwt` caught by bare `catch` → 401. No 500 path exists. Applied to 27 admin routes. |
| 2 | Une requete d'inference avec une API key ayant 0 credits disponibles est rejetee avant d'etre routee vers un worker | VERIFIED | `hasCredits()` check at line 1093 fires before `enqueueJob()` at line 1103. Source order confirmed. Formula: `used + cost <= lim` (correct — uses `<=`, includes cost). |
| 3 | L'endpoint PUT /api/users/:id/credits met a jour le solde correctement — la fonction updateUserCredits() s'execute sans ReferenceError | VERIFIED | `app.put("/api/users/:id/credits", { preHandler: requireAdmin }, ...)` at server.js:720-725. SQL: `UPDATE api_users SET daily_limit = ? WHERE id = ?`. liveApi.ts:362-363: `updateUserCredits()` calls `put()` (defined at liveApi.ts:254) with correct body shape. |
| 4 | Au demarrage du LB server, une migration ALTER TABLE qui echoue produit un message de log visible (warn ou error) et n'est plus silencieuse | VERIFIED | All 7 catch blocks (server.js:61-85) now have: `catch (e) { if (!e.message?.includes('duplicate column')) console.warn('[db:migrate]', e.message); }`. Confirmed via grep: 7 occurrences. No empty `catch {}` remains in the migration section. |

**Score:** 4/4 success criteria verified

---

### Observable Truths (from Plan must_haves)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | A failed ALTER TABLE migration (non-duplicate-column error) produces a visible console.warn('[db:migrate]', ...) at server startup | VERIFIED | 7x `console.warn('[db:migrate]', e.message)` at server.js:62,65,71,74,78,81,84 — all gated on `!e.message?.includes('duplicate column')` |
| 2 | An already-migrated column (duplicate column error) is silently ignored — no warn emitted | VERIFIED | Each catch uses `if (!e.message?.includes('duplicate column'))` — the warn is skipped when SQLite returns "duplicate column" for an already-applied migration |
| 3 | All 7 migration-added columns (input_preview, output_preview, output_short, duration_ms, queue_ms, worker_ms, ollama_ms) are referenced in both ALTER TABLE migrations and active SQL queries | VERIFIED | All 7 appear in ALTER TABLE blocks (lines 61-85) AND in the done UPDATE at server.js:984. The UPDATE SET clause lists all 7 explicitly. |
| 4 | No column referenced in live SQL at lines 970-978 is absent from the CREATE TABLE + migration set | VERIFIED | CREATE TABLE inference_requests (lines 172-183) has 10 base columns. The 7 migration columns complete the schema. UPDATE at line 984 references only those 7 migration columns — all present. |
| 5 | A request with an expired or invalid JWT to any admin endpoint returns HTTP 401, never 500 | VERIFIED | `requireAdmin` at server.js:294-299. Both failure branches call `reply.code(401).send(...)`. The catch block is bare (catches all exceptions). No code(500) exists in this function. 27 admin routes carry `preHandler: requireAdmin`. |
| 6 | An inference request with an API key at 0 remaining credits is rejected with 402 BEFORE being routed to a worker | VERIFIED | Line 1093: `if (!hasCredits(user, estCost)) return reply.code(402).send(...)` — this return exits before `enqueueJob()` at line 1103 |
| 7 | An admin calling PUT /api/users/:id/credits with a numeric value receives {ok:true} and the user credit limit is updated in the DB | VERIFIED | server.js:720-725: validates `typeof credits === "number"`, runs `UPDATE api_users SET daily_limit = ? WHERE id = ?`, returns `{ ok: true }`. Frontend chain: liveApi.ts:362-363 calls `put()` (liveApi.ts:254) with `{ credits }` body. |
| 8 | Credit deduction happens exactly once per inference job — no double-deduction path exists | VERIFIED | `credits_used = credits_used +` appears exactly once in server.js (line 996), inside the success path of `dispatchOne()`. The error catch (lines 1017-1026) has no deduction. `dispatchTickRunning` flag (line 910, checked at 1030) prevents re-entrant dispatch ticks. `enqueueJob` called exactly 2 times (definition at 923, use at 1103) — no re-enqueue of same job. |

**Score:** 8/8 truths verified

---

## Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `lb-server/server.js` | Observable migration catch blocks + verified schema alignment + auth gates + credit logic | VERIFIED | File exists, substantive (3000+ lines), all critical sections confirmed wired and correct |
| `src/app/data/liveApi.ts` | `put()` helper + `updateUserCredits()` wired to backend | VERIFIED | `put()` defined at line 254, `updateUserCredits()` at line 362-363, both substantive and wired |

---

## Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `server.js:61-85` (migration catch blocks) | `server.js:984` (UPDATE using migration columns) | 7 ALTER TABLE migration columns used in done UPDATE | WIRED | All 7 columns: input_preview, output_preview, output_short, duration_ms, queue_ms, worker_ms, ollama_ms confirmed in both locations |
| `server.js:294` (requireAdmin) | All 27 admin routes | `preHandler: requireAdmin` on every admin endpoint | WIRED | Grep count = 27. Every admin route carries the preHandler. |
| `server.js:1093` (hasCredits check) | `server.js:1103` (enqueueJob) | Credit gate fires before job routing | WIRED | `hasCredits` return at line 1093 (with `return reply.code(402)`) precedes `enqueueJob()` at line 1103 in source order |
| `liveApi.ts:362` (updateUserCredits) | `server.js:720` (PUT /api/users/:id/credits) | `put()` calls PUT /api/users/:id/credits with `{ credits }` | WIRED | liveApi.ts:363: `return put(\`${API}/users/${id}/credits\`, { credits })` — correct path and body shape |

---

## Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|----------|
| AUTH-01 | 03-02-PLAN.md | Le gate admin JWT rejette les tokens expires/invalides avec 401 | SATISFIED | `requireAdmin` at server.js:294-299 — two 401 paths, zero 500 paths, applied to 27 routes |
| AUTH-02 | 03-02-PLAN.md | Le gate API key utilisateur valide tier + credits disponibles avant toute inference | SATISFIED | `hasCredits()` at line 1093, before `enqueueJob()` at line 1103; formula `used + cost <= lim` correct |
| AUTH-03 | 03-02-PLAN.md | `updateUserCredits()` fonctionne correctement (endpoint PUT /api/users/:id/credits) | SATISFIED | server.js:720-725 endpoint correct + guarded; liveApi.ts:362-363 wired with working `put()` helper |
| AUTH-04 | 03-02-PLAN.md | La deduction de credits est atomique (pas de double-decompte) | SATISFIED | Single deduction at server.js:996 (success path only), `dispatchTickRunning` guard, no re-enqueue path |
| DB-01 | 03-01-PLAN.md | Les migrations ALTER TABLE critiques sont verifiees au demarrage (log si echec) | SATISFIED | 7 observable catch blocks at server.js:61-85, each emitting `console.warn('[db:migrate]', e.message)` on real errors |
| DB-02 | 03-01-PLAN.md | Le schema DB final correspond aux colonnes utilisees dans les requetes actives | SATISFIED | 10 base columns (CREATE TABLE lines 172-183) + 7 migration columns = 17 total; all referenced in active SQL |
| DB-03 | 03-01-PLAN.md | Aucune colonne referencee en code n'est absente du schema | SATISFIED | Every column in UPDATE (line 984), INSERT (line 1095), and error UPDATEs exists in CREATE TABLE or migration set |

All 7 phase requirements accounted for. No orphaned requirements.

---

## Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `lb-server/server.js` | 1011 | Empty `catch {}` block inside dispatchOne success path (separate from migration section) | Info | This is inside the `pushLastRequest` call, not a functional path — UI-only side effect, not blocking |

No blocker or warning-level anti-patterns found in the migration section or auth/credit paths.

---

## Human Verification Required

### 1. Normal Startup — No Migration Warnings

**Test:** Start `lb-server` against a DB where all 7 columns already exist. Check stdout for 2-3 seconds.
**Expected:** Server starts cleanly. No `[db:migrate]` lines appear. "duplicate column" errors are swallowed silently.
**Why human:** Requires a live Node.js process. The conditional logic is correct statically, but runtime behavior must be observed.

### 2. First-Run Migration Warning Surfacing

**Test:** Start `lb-server` against a fresh SQLite DB (or drop one of the 7 columns manually). Observe stdout.
**Expected:** A `console.warn('[db:migrate]', ...)` line appears for any migration that fails for a real reason.
**Why human:** Requires a controlled DB state to provoke a non-duplicate-column error.

### 3. Admin Endpoint with Invalid JWT Returns 401

**Test:** Send `GET /api/tokens` with `Authorization: Bearer INVALID_TOKEN_HERE`. Check response status.
**Expected:** HTTP 401 `{ "error": "Token invalide ou expiré" }`. Not 500, not 200.
**Why human:** JWT verification is runtime — requires a live server and a known-bad token.

### 4. Credit Gate Blocks Zero-Credit Inference

**Test:** Create an api_user with `credits_used = daily_limit` (e.g., both = 5000). POST to `/v1/chat/completions` with their API key. Verify no worker receives the job.
**Expected:** HTTP 402 `{ "error": "Crédits insuffisants" }` returned before any worker dispatch.
**Why human:** Runtime sequencing requires a live environment to confirm the gate actually fires before worker routing.

---

## Summary

Phase 3 goal is achieved. All 7 requirements (AUTH-01 through AUTH-04, DB-01 through DB-03) are implemented correctly in the codebase.

**DB-01:** Seven previously empty `catch {}` blocks in the migration section are now observable — each emits `console.warn('[db:migrate]', e.message)` on real errors while silencing expected "duplicate column" re-run errors via `e.message?.includes('duplicate column')` substring check.

**DB-02/DB-03:** Schema-code alignment is complete. The `inference_requests` table has 10 base columns (CREATE TABLE) + 7 migration-added columns = 17 total. All columns referenced in active SQL queries (UPDATE at line 984, INSERT at line 1095) exist in the combined schema. No mismatch.

**AUTH-01:** The `requireAdmin` preHandler correctly returns HTTP 401 on both failure paths (missing/malformed header and invalid/expired JWT via bare catch). It is applied to 27 admin routes — every route verified to be either admin-guarded, worker-token-guarded, or intentionally public.

**AUTH-02:** `hasCredits(user, estCost)` fires at line 1093 with formula `used + cost <= lim`, before `enqueueJob()` at line 1103. A user with 0 remaining credits is blocked at 402 before any job enters the queue.

**AUTH-03:** `PUT /api/users/:id/credits` endpoint is correctly guarded with `requireAdmin`, validates input type, runs an atomic `UPDATE api_users SET daily_limit = ?`, and returns `{ ok: true }`. The frontend `updateUserCredits()` in liveApi.ts is wired to this endpoint via the `put()` helper added in Phase 1 (CRASH-02 fix).

**AUTH-04:** Credit deduction occurs exactly once per job — a single atomic SQL UPDATE at server.js:996 inside the success path of `dispatchOne()`. The error catch path (lines 1017-1026) has no deduction. The `dispatchTickRunning` flag prevents re-entrant dispatch. `enqueueJob()` is called only once per request (line 1103 — no re-enqueue path for the same job).

Four human-verification items are flagged for runtime confirmation, all relating to live-process behavior that cannot be fully verified statically.

---

_Verified: 2026-03-19T14:00:00Z_
_Verifier: Claude (gsd-verifier)_
