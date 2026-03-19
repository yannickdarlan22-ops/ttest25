---
phase: 01-audit-ux-rapide
plan: 03
status: complete
commit: 5c162af
---

# Plan 01-03 Summary: DETAIL-01 Gap Closure

**Executed:** 2026-03-19
**Status:** Complete

## What was done

Replaced all 8 bare `worker.` references in Models, Logs, and Chaos tab JSX with `effectiveWorker.`:

- Models tab (lines 423-436): `worker.gpuVramTotal`, `worker.gpuVramUsed`, `worker.loadedModels`, `worker.activeInferences` → all `effectiveWorker.*`
- Logs tab (line 554): `worker.name` → `effectiveWorker.name`
- Chaos tab (line 569): `worker.name` → `effectiveWorker.name`

Also fixed a curly-quote encoding artifact (`"` U+201D) introduced on line 569 during the edit, restoring proper ASCII `"` for JSX attribute compatibility.

`runEject()` logic (lines 141, 145) left untouched — it has its own `!worker` guard and correctly requires an exact-ID worker.

## Verification

- `grep "worker\." WorkerDetail.tsx` (excluding effectiveWorker/fallbackWorker/ejectWorker) → only line 145 remains
- `grep -c "effectiveWorker\.gpuVramTotal"` → 2 ✓
- `grep -c "effectiveWorker\.loadedModels"` → 2 ✓
- `grep -c "effectiveWorker\.name"` → 3 ✓
- `npx vite build` → ✓ built in 11.69s

## Requirements closed

- DETAIL-01: Worker Detail page loads without error for **any** existing worker, including fallback-resolved workers. Gap closed.
