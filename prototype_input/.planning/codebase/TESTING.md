# TESTING.md

## Summary

**This codebase has no automated tests.** Zero test files exist in the source tree. No test runner, no test framework, no test configuration.

---

## Current State

| Metric | Status |
|---|---|
| Test files | 0 |
| Test framework | None |
| Test runner config | None (no jest.config, vitest.config, etc.) |
| CI pipeline | None detected |
| Code coverage | 0% |

Searching `src/`, `lb-server/`, `worker-agent/` for `*.test.*`, `*.spec.*`, `__tests__/` yields no results.

---

## What's Tested (Manual)

Based on the code structure, testing appears to be entirely manual:
- Admin dashboard: visual verification via browser/Tauri app
- Worker registration: manual end-to-end with real worker machines
- Inference routing: manual test with Ollama running

---

## What Would Need Tests

If tests are added, these are the highest-value targets:

### Backend (lb-server/server.js)
- `scoreWorker()` — scoring formula logic (`server.js:247`)
- `selectBestWorker()` — model filtering + scoring selection (`server.js:263`)
- `makeWorkerId()` — SHA256 derivation must match `agent.js` (`server.js:224`)
- Auth middleware — JWT verify + worker token auth
- Rate limiting behavior
- Database migrations (additive ALTER TABLE pattern)

### Frontend (src/app/data/liveApi.ts)
- `normalizeWorker()` — complex field mapping with fallbacks (`liveApi.ts:117`)
- `normalizeStats()` — dual snake_case/camelCase handling (`liveApi.ts:91`)
- `normalizeUser()` — credits calculation (`liveApi.ts:306`)
- `normalizeStatus()` — status string mapping (`liveApi.ts:107`)

### Integration
- Worker registration → approval → heartbeat flow
- Inference routing: worker selection + proxy
- Credit deduction on inference

---

## Recommended Test Setup

If tests are added to this project:

### Frontend
```bash
# Recommended: Vitest (compatible with Vite build setup)
npm install -D vitest @testing-library/react @testing-library/user-event jsdom
```

Add to `package.json`:
```json
"scripts": { "test": "vitest" }
```

`vitest.config.ts`:
```typescript
import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: { environment: 'jsdom' }
});
```

### Backend
```bash
# Node.js native test runner (Node 22+ built-in, matches existing runtime)
# No install needed
node --test lb-server/server.test.js
```

Or:
```bash
npm install -D jest
```

### Test file placement convention (recommended)
- Unit tests: co-located with source (`liveApi.test.ts` next to `liveApi.ts`)
- Integration tests: `tests/` directory at project root

---

## Critical Test Gap: Worker ID Consistency

The most dangerous untested invariant is:

```
makeWorkerId(mac, hostname, rawToken) in server.js
  MUST equal
deriveWorkerId(mac, hostname, rawToken) in agent.js
```

If these diverge, worker registration silently breaks. This should be the first test written — a shared test that imports both implementations and asserts equality.
