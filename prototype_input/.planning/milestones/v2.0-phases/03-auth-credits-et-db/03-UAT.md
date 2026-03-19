---
status: complete
phase: 03-auth-credits-et-db
source: 03-01-SUMMARY.md, 03-02-SUMMARY.md
started: 2026-03-19T13:00:00Z
updated: 2026-03-19T13:10:00Z
---

## Current Test

## Current Test

[testing complete]

## Tests

### 1. Cold Start Smoke Test
expected: Kill any running lb-server process. Start the server fresh: `node lb-server/server.js`. Server boots without errors, DB migrations run (or are silently skipped as "duplicate column"), and no `[db:migrate]` warnings appear in the output (all 7 columns already exist). Server stays up and ready to accept requests.
result: pass

### 2. Migration errors are observable (not silent)
expected: This is a code-level check — you can verify it without running. Open `lb-server/server.js` and search for the migration section (around lines 61-84). Each of the 7 `ALTER TABLE inference_requests ADD COLUMN` blocks should have a catch block like: `catch (e) { if (!e.message?.includes('duplicate column')) console.warn('[db:migrate]', e.message); }` — no empty `catch {}` blocks in that section.
result: pass

### 3. Invalid JWT returns 401 (not 500)
expected: Send a request to any admin endpoint with an invalid or expired token. For example, using curl or the app's admin panel with a bad Bearer token. The response should be HTTP 401 with `{ "error": "Token invalide ou expiré" }` — never a 500 or unhandled error.
result: pass

### 4. Zero-credit API key blocked with 402
expected: Using an API key whose `credits_used >= daily_limit` (or set daily_limit to 0 in the DB for a test key), attempt an inference via `POST /v1/chat/completions`. The response should be HTTP 402 with `{ "error": "Crédits insuffisants" }` — the job should NOT be routed to any worker.
result: pass

### 5. PUT /api/users/:id/credits updates credit limit
expected: As an admin, call `PUT /api/users/:id/credits` with body `{ "credits": 100 }`. The response should be `{ "ok": true }`. Query the DB (or refresh the user in the admin dashboard) to confirm the user's `daily_limit` is now 100. The `updateUserCredits()` function in liveApi.ts wires this correctly from the frontend.
result: pass

## Summary

total: 5
passed: 5
issues: 0
pending: 0
skipped: 0

## Gaps

[none yet]
