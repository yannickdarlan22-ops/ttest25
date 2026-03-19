---
phase: 3
slug: auth-credits-et-db
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-19
---

# Phase 3 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | none — manual verification + curl/http commands |
| **Config file** | none |
| **Quick run command** | `node lb-server/server.js` (start server, verify logs) |
| **Full suite command** | manual HTTP tests with curl |
| **Estimated runtime** | ~30 seconds |

---

## Sampling Rate

- **After every task commit:** Restart server, verify log output / HTTP response
- **After every plan wave:** Run full curl verification suite
- **Before `/gsd:verify-work`:** All manual verifications green
- **Max feedback latency:** ~30 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 3-01-01 | 01 | 1 | AUTH-01 | manual | `curl -H "Authorization: Bearer expired_token" http://localhost:3000/api/admin/users` → HTTP 401 | ✅ | ⬜ pending |
| 3-01-02 | 01 | 1 | AUTH-02 | manual | `curl -H "x-api-key: zero_credit_key" -X POST http://localhost:3000/api/inference` → HTTP 402/403 | ✅ | ⬜ pending |
| 3-01-03 | 01 | 1 | AUTH-03 | manual | `curl -X PUT http://localhost:3000/api/users/1/credits -d '{"credits":10}'` → no ReferenceError in logs | ✅ | ⬜ pending |
| 3-01-04 | 01 | 1 | AUTH-04 | manual | concurrent credit deduction test — single deduction per job | ✅ | ⬜ pending |
| 3-02-01 | 02 | 1 | DB-01 | automated | server startup log contains `[db:migrate]` warn on duplicate column | ✅ | ⬜ pending |
| 3-02-02 | 02 | 1 | DB-02 | manual | all 7 migration columns present in DB schema after startup | ✅ | ⬜ pending |
| 3-02-03 | 02 | 1 | DB-03 | manual | job UPDATE references all expected columns without error | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

Existing infrastructure covers all phase requirements. No test framework install needed — all verifications are via server restart + curl/HTTP checks.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| JWT 401 on invalid/expired token | AUTH-01 | No test harness, requires live server | `curl -H "Authorization: Bearer badtoken" /api/admin/users` → expect 401 |
| Credit gate rejects 0-credit key | AUTH-02 | Requires DB state with 0 credits | Insert user with 0 credits, send inference request, expect rejection |
| updateUserCredits no ReferenceError | AUTH-03 | Requires live PUT endpoint | `curl -X PUT /api/users/1/credits` with admin JWT → expect `{ok:true}` |
| Silent migration becomes observable | DB-01 | Requires triggering a duplicate-column migration | Run server with existing DB → check logs for `[db:migrate]` warn |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
