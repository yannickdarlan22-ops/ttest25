# Phase 1: Audit UX rapide - Context

**Gathered:** 2026-03-19
**Status:** Ready for planning

<domain>
## Phase Boundary

Audit UX rapide des flows critiques LB + worker : parcourir chaque écran pour identifier les bloquants fonctionnels et UX. Produit une liste d'issues prioritisées. La correction des issues est dans les phases suivantes.

**Scope confirmé :**
- Dashboard LB complet (queues VIP/premium/free, alertes, statut global, WorkerCard grid, navigation)
- Écran détail worker (WorkerDetail) — bug API_BASE connu à vérifier

</domain>

<decisions>
## Implementation Decisions

### Périmètre des flows à auditer
- Dashboard LB **complet** — tous les éléments visibles : queues (QueuePill), alertes (AlertsHistory), statuts (StatusBadge), grille de workers (WorkerCard)
- Navigation LB → détail worker (clic sur une card)
- Écran WorkerDetail — onglets metrics, controls, models, latency, playbook, logs, chaos

### Bug connu à documenter
- `liveApi.ts` : `API_BASE` hardcodé à `http://127.0.0.1:8090/api` — à vérifier si c'est l'origine du crash sur WorkerDetail
- Le STATE.md note : "worker detail cassé (API_BASE non défini)" — confirmer si le problème est API_BASE undefined ou hardcodé

### Claude's Discretion
- Format de sortie de l'audit (liste brute, matrice priorité, ou rapport structuré)
- Mode d'audit (revue code statique ou test app vivante)
- Critère de fin de l'audit

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

No external specs — requirements fully captured in decisions above.

### Requirements projet
- `.planning/REQUIREMENTS.md` — Must-haves UX (écran détail fonctionnel, statuts clairs, états offline/stale explicites)
- `.planning/STATE.md` — Blocages connus (worker detail cassé, instabilités LB/worker)

### Code à auditer
- `src/app/pages/WorkerDetail.tsx` — Écran détail worker avec onglets
- `src/app/components/WorkerCard.tsx` — Card worker avec statut et métriques
- `src/app/data/liveApi.ts` — API_BASE hardcodé, logique de polling
- `src/app/components/StatusBadge.tsx` — Affichage des statuts
- `src/app/components/QueuePill.tsx` — Affichage des queues
- `src/app/pages/LoadBalancer.tsx` — Dashboard LB principal

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `StatusBadge` — badge coloré par statut (running/draining/crashed/offline/starting)
- `QueuePill` — indicateur queue par tier (VIP/premium/free)
- `WorkerCard` — card complète avec CPU/RAM/GPU, latences P50/P95/P99
- `liveApi.ts` : `getWorkerDetail`, `getWorkers`, `sendWorkerCommand`

### Established Patterns
- Polling avec backoff exponentiel (WorkerDetail.tsx) — pattern à vérifier pour stabilité
- Tabs via `activeTab` state (WorkerDetail) — 7 onglets actifs
- Status colors hardcodés via `statusConfig` dans WorkerCard

### Integration Points
- `WorkerCard` → clic → navigate vers `/worker/:id` → `WorkerDetail`
- `WorkerDetail` appelle `getWorkerDetail(workerId)` — dépend de l'API LB à `127.0.0.1:8090`

</code_context>

<specifics>
## Specific Ideas

- Must-have critique : "Clic sur un worker ouvre un écran détail fonctionnel (pas d'erreur)" — c'est le premier bloquant à vérifier
- Must-have : statut + métriques (CPU/RAM/GPU) visibles — WorkerCard les affiche déjà, vérifier si les valeurs sont correctes en prod
- Must-have : états offline/stale explicites — `lastSeenAgeSec` existe dans WorkerCard, vérifier si l'UI le communique clairement

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 01-audit-ux-rapide*
*Context gathered: 2026-03-19*
