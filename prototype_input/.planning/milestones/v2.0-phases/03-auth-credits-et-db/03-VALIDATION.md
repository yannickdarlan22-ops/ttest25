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
| 3-01-01 | 01 | 1 | DB-01 | automated | `grep -c "console.warn.*db:migrate" lb-server/server.js` returns 7 | N/A | pending |
| 3-01-02 | 01 | 1 | DB-02, DB-03 | automated | `node -e` per-column check: all 7 migration columns in ALTER TABLE + done UPDATE | N/A | pending |
| 3-02-01 | 02 | 1 | AUTH-01, AUTH-02 | automated | `node -e` verify requireAdmin count >= 20 + hasCredits before enqueueJob | N/A | pending |
| 3-02-02 | 02 | 1 | AUTH-03, AUTH-04 | automated | `node -e` verify credits endpoint + single deduction point | N/A | pending |

*Status: pending / green / red / flaky*

---

## Wave 0 Requirements

Existing infrastructure covers all phase requirements. No test framework install needed — all verifications are via server restart + curl/HTTP checks.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| JWT 401 on invalid/expired token | AUTH-01 | No test harness, requires live server | `curl -H "Authorization: Bearer badtoken" /api/admin/users` -> expect 401 |
| Credit gate rejects 0-credit key | AUTH-02 | Requires DB state with 0 credits | Insert user with 0 credits, send inference request, expect rejection |
| updateUserCredits no ReferenceError | AUTH-03 | Requires live PUT endpoint | `curl -X PUT /api/users/1/credits` with admin JWT -> expect `{ok:true}` |
| Silent migration becomes observable | DB-01 | Requires triggering a duplicate-column migration | Run server with existing DB -> check logs for `[db:migrate]` warn |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
