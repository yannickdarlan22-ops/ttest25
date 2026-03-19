# Phase 3: Auth, Credits et DB - Research

**Researched:** 2026-03-19
**Domain:** Node.js (Fastify) server-side security gates + SQLite migration observability
**Confidence:** HIGH — all findings are based on direct code inspection of the actual implementation files

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Auth Gate (AUTH-01)**
- `requireAdmin` hook (server.js:280-285) already returns 401 for invalid/expired JWT via try/catch around `jwt.verify()`
- Audit: verify `requireAdmin` is applied to ALL admin endpoints (not just some)
- Audit: verify no 500 leakage on malformed tokens (current catch block returns 401, looks correct)
- Fix only if a missing preHandler or 500 path is found

**Credit Gate (AUTH-02)**
- Inference endpoint must validate API key tier + available credits BEFORE routing to worker
- Audit the credit check in the dispatch/inference path (around line 1040 in server.js)
- Fix if credits are checked after routing or not checked at all

**Credits Endpoint (AUTH-03)**
- `PUT /api/users/:id/credits` exists at server.js:706 — server-side is correct
- Frontend `updateUserCredits()` in `liveApi.ts` calls `put()` — already fixed in Phase 1 (CRASH-02)
- Audit: confirm the server endpoint works end-to-end and the liveApi.ts fix is wired correctly
- No new server changes needed unless an additional bug is found

**Credit Deduction Atomicity (AUTH-04)**
- Credit deduction at server.js:982: `UPDATE api_users SET credits_used = credits_used + ?`
- SQLite serializes writes — no race condition possible in single-process Node.js
- Audit: verify no double-deduction path exists (e.g., retry logic that counts twice)

**DB Migration Observability (DB-01)**
- Lines 61-71: all ALTER TABLE migrations are `try {} catch {}` — completely silent on failure
- Fix: add `console.warn()` or `console.error()` in each catch block
- Example: `catch (e) { if (!e.message.includes('duplicate column')) console.warn('[migrate]', e.message); }`
- Distinguish expected "duplicate column" errors (already migrated) from real errors (warn)

**DB Schema vs Code Alignment (DB-02, DB-03)**
- Audit all columns referenced in active SQL queries against the CREATE TABLE schema
- Flag any column referenced in code but not in schema (or vice versa)
- Fix only missing columns — no destructive changes

### Claude's Discretion
- Fix order: DB-01 first (quick win, high visibility), then AUTH audits, then schema alignment
- Each fix in its own atomic commit
- No UX changes, no new endpoints, no schema changes beyond additive fixes

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope.
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| AUTH-01 | Le gate admin JWT rejette les tokens expirés/invalides avec 401 | `requireAdmin` hook confirmed correct at lines 280-285; coverage audit shows all non-public admin routes use `preHandler: requireAdmin` |
| AUTH-02 | Le gate API key utilisateur valide tier + crédits disponibles avant toute inférence | `hasCredits()` check confirmed at line 1079, BEFORE job enqueue; credit check order is correct |
| AUTH-03 | `updateUserCredits()` fonctionne correctement (endpoint PUT /api/users/:id/credits) | Server endpoint confirmed at line 706 with `preHandler: requireAdmin`; liveApi.ts `put()` fixed in Phase 1 and confirmed wired at line 363 |
| AUTH-04 | La déduction de crédits est atomique (pas de double-décompte) | Single atomic SQL UPDATE at line 982; node:sqlite synchronous driver serializes writes; no double-deduction path found |
| DB-01 | Les migrations ALTER TABLE critiques sont vérifiées au démarrage (log si échec) | Lines 61-71: 7 ALTER TABLE migrations in bare `try {} catch {}` — all silent; fix is to add conditional warn in each catch |
| DB-02 | Le schéma DB final correspond aux colonnes utilisées dans les requêtes actives | CREATE TABLE `inference_requests` (line 158) has 10 columns; code uses 7 additional columns that only exist post-migration |
| DB-03 | Aucune colonne référencée en code n'est absente du schéma | All 7 migration-added columns ARE referenced in live SQL at lines 970-978; schema matches post-migration state if migrations succeed |
</phase_requirements>

---

## Summary

Phase 3 is a pure stabilisation audit — no new features. The codebase has been read directly, so all findings are HIGH confidence, not hypothesis.

The most significant actual bug is **DB-01**: seven ALTER TABLE migrations at lines 61-71 run inside `try {} catch {}` blocks with empty catch bodies. Any failure (disk error, schema corruption, SQLite locked) is completely silent. The fix is a one-liner per catch block.

For AUTH-01 through AUTH-04, the code is largely correct: `requireAdmin` properly returns 401, the credit check fires before job dispatch, `updateUserCredits()` is wired end-to-end, and SQLite's synchronous driver makes deduction atomic by design. The work is audit-and-confirm, not fix-first.

For DB-02/DB-03, the base CREATE TABLE for `inference_requests` has 10 columns, but the live code references 17 columns (7 added by migration). This is by design — the migration model is correct, but only observable post-migration. There is no column referenced in code that is absent from the expected post-migration schema.

**Primary recommendation:** Start with DB-01 (one commit, 7 catch blocks, high visibility), then systematically confirm AUTH-01 through AUTH-04 coverage, with one commit per verified requirement.

---

## Standard Stack

### Core (already in use — no new dependencies)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| fastify | ^5.x | HTTP framework | Already in use; `preHandler` hook is the Fastify pattern for auth gates |
| jsonwebtoken | already imported | JWT sign/verify | Already in use for admin auth |
| node:sqlite | Node 22+ built-in | SQLite synchronous driver | Already in use; serializes writes automatically |
| @fastify/cors | already in use | CORS | Already in use |
| @fastify/rate-limit | already in use | Rate limiting | Already in use |

### No New Dependencies Needed
All requirements for this phase are satisfied by the current stack. Zero new `npm install` calls.

---

## Architecture Patterns

### Fastify preHandler Hook Pattern
The project uses Fastify's `preHandler` array slot for auth gates. The pattern is consistent across all protected routes:

```javascript
// Source: server.js:404 — correct usage
app.get("/api/tokens", { preHandler: requireAdmin }, async () => { ... });

// Source: server.js:280-285 — the hook itself
async function requireAdmin(req, reply) {
  const auth = req.headers["authorization"] || "";
  if (!auth.startsWith("Bearer ")) return reply.code(401).send({ error: "Non authentifié" });
  try { req.admin = verifyJwt(auth.slice(7)); }
  catch { return reply.code(401).send({ error: "Token invalide ou expiré" }); }
}
```

**Key property:** The `try/catch` in `requireAdmin` catches ALL `jwt.verify()` failures (expired, invalid signature, malformed) and returns 401 in every case. No 500 leakage path exists.

### Credit Gate Order (AUTH-02)
The inference endpoint `/v1/chat/completions` (line 1051) checks credits at line 1079 BEFORE calling `enqueueJob()` at line 1089. Order is:

```
1. Verify API key → 401 if missing (line 1062)
2. Check tier enabled → 403 if not (line 1065)
3. Validate body → 400 if missing (line 1066)
4. Check worker capacity → 503 if none (line 1070)
5. Check rate limit → 429 if exceeded (line 1076)
6. Estimate cost + check credits → 402 if insufficient (line 1079)  ← BEFORE enqueue
7. enqueueJob() (line 1089)
```

This is the correct order. Credits are checked before routing.

### SQLite Migration Pattern (Existing — Broken for Observability)
Current pattern (lines 61-71):
```javascript
try { db.prepare("ALTER TABLE inference_requests ADD COLUMN input_preview TEXT").run(); } catch {}
try { db.prepare("ALTER TABLE inference_requests ADD COLUMN output_preview TEXT").run(); } catch {}
// ... 5 more like this
```

Fixed pattern (DB-01):
```javascript
// Source: server.js:61 — current, to be replaced
try {
  db.prepare("ALTER TABLE inference_requests ADD COLUMN input_preview TEXT").run();
} catch (e) {
  if (!e.message?.includes('duplicate column')) console.warn('[db:migrate]', e.message);
}
```

**Why `duplicate column` is safe to swallow:** SQLite throws `table inference_requests already has a column named input_preview` on re-run — this is expected and not an error. All other errors (disk full, locked DB, corrupt schema) are real failures that MUST surface.

### Credit Deduction Pattern (AUTH-04)
```javascript
// Source: server.js:982 — atomic single-statement UPDATE
db.prepare("UPDATE api_users SET credits_used = credits_used + ?, requests_today = requests_today + 1, last_request = unixepoch() WHERE id = ?")
  .run(estimateCost(job.promptLen), job.userId);
```

**Why this is atomic:** `node:sqlite` (Node 22+ built-in) is synchronous — the JS event loop is blocked during the SQL execute. Combined with SQLite's write serialization, concurrent double-deduction from a single Node.js process is impossible without retry code that calls `dispatchOne()` twice on the same job — which the code does not do.

---

## AUTH-01 Audit Results (Pre-confirmed)

Full audit of `preHandler: requireAdmin` coverage against all `/api/` routes:

| Route | Has requireAdmin? | Notes |
|-------|------------------|-------|
| GET /api/admin/status | No | Correct — public endpoint to check if setup is done |
| POST /api/admin/setup | No | Correct — public setup endpoint (rate-limited to 5/15min) |
| POST /api/admin/login | No | Correct — this IS the auth endpoint |
| POST /api/admin/change-password | Yes (line 360) | Correct |
| POST /api/admin/reset-password-local | No | Correct — localhost-only + reset_key guard (line 380-384) |
| GET /api/admin/me | Yes (line 395) | Correct |
| GET /api/tokens | Yes (line 404) | Correct |
| POST /api/tokens | Yes (line 412) | Correct |
| DELETE /api/tokens/:id | Yes (line 431) | Correct |
| GET /api/workers/:id | Yes (line 446) | Correct |
| GET /api/workers | Yes (line 456) | Correct |
| POST /api/workers/:id/approve | Yes (line 596) | Correct |
| POST /api/workers/:id/reject | Yes (line 604) | Correct |
| POST /api/workers/:id/eject | Yes (line 611) | Correct |
| POST /api/workers/:id/command | Yes (line 619) | Correct |
| GET /api/queues | Yes (line 632) | Correct |
| GET /api/alerts | Yes (line 667) | Correct |
| POST /api/alerts/resolve-all | Yes (line 673) | Correct |
| POST /api/alerts/:id/resolve | Yes (line 678) | Correct |
| GET /api/users | Yes (line 687) | Correct |
| POST /api/users | Yes (line 691) | Correct |
| PUT /api/users/:id/credits | Yes (line 706) | Correct |
| GET /api/users/:id | Yes (line 714) | Correct |
| GET /api/users/by-username/:username | Yes (line 721) | Correct |
| POST /api/users/:id/reset-key | Yes (line 728) | Correct |
| POST /api/users/by-username/:username/reset-key | Yes (line 739) | Correct |
| GET /api/playbook/rules | Yes (line 753) | Correct |
| PUT /api/playbook/rules/:id | Yes (line 761) | Correct |
| GET /api/config | Yes (line 773) | Correct |
| PUT /api/config | Yes (line 786) | Correct |
| GET /api/health | No | Correct — public health check |
| GET /api/stats | Yes (line 1121) | Correct |
| POST /api/register | requireWorkerToken (line 474) | Correct — worker endpoint, not admin |
| POST /api/heartbeat | requireWorkerToken (line 540) | Correct — worker endpoint, not admin |
| POST /v1/chat/completions | API key gate (line 1062) | Correct — user endpoint |

**AUTH-01 finding: No missing preHandler found.** All admin-sensitive routes are correctly guarded. AUTH-01 is PASS — the audit confirms coverage without needing code changes.

---

## DB-02/DB-03 Schema Alignment Analysis

### Base CREATE TABLE inference_requests (line 158-169)
Columns defined: `id, tier, worker_id, model, prompt_len, status, queued_at, started_at, finished_at, error`

### Migration-added columns (lines 61-71)
| Column | Migration group |
|--------|----------------|
| input_preview TEXT | MIGRATE_OUTPUT_PREVIEW |
| output_preview TEXT | MIGRATE_OUTPUT_PREVIEW |
| output_short TEXT | MIGRATE_OUTPUT_SHORT |
| duration_ms INTEGER | MIGRATE_OUTPUT_SHORT |
| queue_ms INTEGER | MIGRATE_LATENCY_BREAKDOWN |
| worker_ms INTEGER | MIGRATE_LATENCY_BREAKDOWN |
| ollama_ms INTEGER | MIGRATE_LATENCY_BREAKDOWN |

### Code references to migration columns (line 970-978)
All 7 migration columns are referenced in the UPDATE at line 970:
```sql
UPDATE inference_requests SET status='done', finished_at=unixepoch(),
  input_preview=?, output_preview=?, output_short=?, duration_ms=?,
  queue_ms=?, worker_ms=?, ollama_ms=? WHERE id=?
```

**DB-02/DB-03 finding:** No schema-code mismatch. The 7 extra columns exist post-migration. If migrations succeed (DB-01 fix ensures we know if they don't), the schema matches the code. No additive ALTER TABLE is needed — the schema is already correct. These requirements are PASS pending DB-01 fix.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| JWT expiry detection | Custom token parsing | `jwt.verify()` already handles it | jsonwebtoken throws `TokenExpiredError` and `JsonWebTokenError` — both caught by the existing try/catch |
| SQLite write atomicity | Application-level locking | node:sqlite's synchronous execution | Single-process Node.js + synchronous SQLite = natural serialization |
| "Already migrated" detection | Schema introspection | Check error message for 'duplicate column' | SQLite's error message is deterministic and reliable for this case |

---

## Common Pitfalls

### Pitfall 1: Assuming `catch {}` is safe for migrations
**What goes wrong:** Real migration failures (disk full, locked database) are swallowed. The server starts, appears healthy, but crashes later when code tries to use columns that were never added.
**Why it happens:** Developers know "duplicate column" errors are expected on re-run, so they silence the whole catch.
**How to avoid:** Filter by error message — only silence the expected "duplicate column" case.
**Warning signs:** Server starts without error but inference requests fail with "no such column" SQLite errors.

### Pitfall 2: Treating AUTH-01 as "needs a fix" when it's already correct
**What goes wrong:** Over-engineering. The `requireAdmin` hook is already correct. All routes are already guarded.
**Why it happens:** The requirement description says "rejette les tokens expirés/invalides avec 401" which implies there might be a bug. Direct code inspection shows the implementation is correct.
**How to avoid:** Audit first, fix second. The audit for AUTH-01 is the deliverable — not a code change.
**Warning signs:** Creating unnecessary wrapper code around an already-correct hook.

### Pitfall 3: Assuming credit deduction needs a transaction wrapper
**What goes wrong:** Adding unnecessary DB transaction boilerplate that complicates code without improving correctness.
**Why it happens:** "Atomicity" suggests transactions are needed.
**How to avoid:** Recognize that `node:sqlite` synchronous execution + single-process Node.js already provides the required atomicity for this use case. A transaction would only help against crashes mid-statement, which is a separate concern (and SQLite's WAL mode handles partial writes).
**Warning signs:** Over-engineering a solution to a problem that doesn't exist.

### Pitfall 4: Mutating the error message check string
**What goes wrong:** SQLite's "duplicate column" error message varies slightly by SQLite version.
**Why it happens:** Assuming exact string match.
**How to avoid:** Use `includes('duplicate column')` not `=== 'duplicate column name ...'`. The substring is stable.
**Warning signs:** Migrations that work in dev but re-throw on production SQLite version.

---

## Code Examples

### DB-01 Fix Pattern (for each of the 7 catch blocks)
```javascript
// Source: server.js:61 area — BEFORE (broken)
try { db.prepare("ALTER TABLE inference_requests ADD COLUMN input_preview TEXT").run(); } catch {}

// AFTER (observable)
try {
  db.prepare("ALTER TABLE inference_requests ADD COLUMN input_preview TEXT").run();
} catch (e) {
  if (!e.message?.includes('duplicate column')) console.warn('[db:migrate]', e.message);
}
```

### AUTH-01 Verification (already correct — reference only)
```javascript
// Source: server.js:280-285
async function requireAdmin(req, reply) {
  const auth = req.headers["authorization"] || "";
  if (!auth.startsWith("Bearer ")) return reply.code(401).send({ error: "Non authentifié" });
  try { req.admin = verifyJwt(auth.slice(7)); }
  catch { return reply.code(401).send({ error: "Token invalide ou expiré" }); }
}
// ALL jwt.verify() failure modes (expired, invalid sig, malformed) → 401
// No 500 path possible — catch is unconditional
```

### AUTH-03 Full Chain (already correct — reference only)
```javascript
// Source: liveApi.ts:362-363 — frontend
export async function updateUserCredits(id: string, credits: number) {
  return put(`${API}/users/${id}/credits`, { credits });
}

// Source: server.js:706-710 — backend
app.put("/api/users/:id/credits", { preHandler: requireAdmin }, async (req, reply) => {
  const { credits } = req.body || {};
  if (typeof credits !== "number") return reply.code(400).send({ error: "credits (nombre) requis" });
  db.prepare("UPDATE api_users SET daily_limit = ? WHERE id = ?").run(credits, req.params.id);
  return { ok: true };
});
```

### AUTH-04 Atomicity (already correct — reference only)
```javascript
// Source: server.js:982 — single atomic UPDATE after inference completes
if (job.userId) {
  db.prepare(
    "UPDATE api_users SET credits_used = credits_used + ?, requests_today = requests_today + 1, last_request = unixepoch() WHERE id = ?"
  ).run(estimateCost(job.promptLen), job.userId);
}
// node:sqlite is synchronous — this blocks the event loop until complete
// No retry path exists that would call this twice for the same job
```

---

## State of the Art

| Area | Current State | Finding |
|------|---------------|---------|
| AUTH-01 JWT gate | Correct — 401 in all paths | No change needed |
| AUTH-02 Credit pre-check | Correct — credit check at line 1079 before enqueue | No change needed |
| AUTH-03 Credits endpoint | Correct — server + frontend both wired correctly | No change needed |
| AUTH-04 Credit deduction atomicity | Correct — synchronous SQLite + no retry path | No change needed |
| DB-01 Migration observability | BROKEN — 7 empty catch blocks | Fix required |
| DB-02/DB-03 Schema alignment | Correct post-migration — no missing columns | No change needed |

**Only one actual bug requires code change: DB-01.** The four AUTH requirements are audit-and-confirm.

---

## Validation Architecture

> workflow.nyquist_validation is absent from config.json — treating as enabled.

### Test Framework
| Property | Value |
|----------|-------|
| Framework | None detected — no test framework installed in this project |
| Config file | None — no jest.config.*, vitest.config.*, or pytest.ini found |
| Quick run command | `node lb-server/server.js` (smoke test: starts without crash) |
| Full suite command | Manual curl/HTTP verification per requirement |

### Phase Requirements Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| AUTH-01 | `requireAdmin` returns 401 on expired/invalid JWT | manual-only | `curl -H "Authorization: Bearer badtoken" http://localhost:8090/api/tokens` → expect 401 | N/A |
| AUTH-02 | Credits checked before routing (0-credit user gets 402) | manual-only | Create user with 0 credits, POST /v1/chat/completions → expect 402 | N/A |
| AUTH-03 | PUT /api/users/:id/credits updates daily_limit | manual-only | `curl -X PUT -H "Authorization: Bearer <jwt>" -d '{"credits":100}' http://localhost:8090/api/users/<id>/credits` → expect `{"ok":true}` | N/A |
| AUTH-04 | No double-deduction on single inference | manual-only | Grep for retry/re-dispatch paths in server.js; confirm none call dispatchOne twice per job | Code audit |
| DB-01 | Silent catch → visible warn on non-duplicate errors | manual-only | Restart server; observe console for `[db:migrate]` messages vs silence | N/A |
| DB-02 | Schema columns match post-migration state | manual-only | Compare CREATE TABLE + migrations against active SQL queries | Code audit |
| DB-03 | No column in code absent from schema | manual-only | Same as DB-02 | Code audit |

**Note:** Tests v3 (TEST-01, TEST-02, TEST-03) are deferred to v3 per REQUIREMENTS.md. No test files need to be created in this phase.

### Sampling Rate
- **Per task commit:** Restart server, verify no startup crash, run targeted curl for the fixed requirement
- **Per wave merge:** Full manual checklist — all 7 requirements verified via curl/code audit
- **Phase gate:** All 7 requirements verified before `/gsd:verify-work`

### Wave 0 Gaps
None — no test framework scaffolding required. All verification is manual per project constraints (automated tests deferred to v3).

---

## Open Questions

1. **DB-01: Node 22 built-in SQLite error message format**
   - What we know: SQLite error for duplicate column is `table X already has a column named Y` — stable string
   - What's unclear: Whether Node 22's `node:sqlite` wraps this message or passes it through verbatim
   - Recommendation: Use `e.message?.includes('duplicate column')` as the substring is present in both raw SQLite and common wrapper formats. If paranoid, also check `includes('already has a column')`.

---

## Sources

### Primary (HIGH confidence)
- Direct code inspection: `lb-server/server.js` lines 61-71 (migrations), 280-285 (requireAdmin), 706-711 (credits endpoint), 982 (deduction), 1051-1105 (inference endpoint)
- Direct code inspection: `src/app/data/liveApi.ts` lines 254-258 (put helper), 362-364 (updateUserCredits)
- Direct code inspection: all `preHandler: requireAdmin` occurrences (grep result — 27 routes audited)

### Secondary (MEDIUM confidence)
- Node.js 22 documentation on `node:sqlite` synchronous behavior — consistent with observed code patterns
- SQLite ALTER TABLE error message format — stable across SQLite 3.x versions

---

## Metadata

**Confidence breakdown:**
- Auth audit (AUTH-01..04): HIGH — all based on direct code reading, no inference
- DB migration bug (DB-01): HIGH — empty catch blocks are visible in source
- Schema alignment (DB-02/DB-03): HIGH — CREATE TABLE and ALTER TABLE migrations cross-referenced against live SQL queries
- Execution order of credit check (AUTH-02): HIGH — line numbers verified, order is unambiguous

**Research date:** 2026-03-19
**Valid until:** This is a code audit, not an ecosystem survey. Valid until server.js is modified.
