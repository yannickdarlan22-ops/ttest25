# Phase 1: Frontend Crashes + Worker Detail — Context

**Gathered:** 2026-03-19
**Status:** Ready for planning
**Milestone:** v2.0 — Fiabilisation (no UX changes)

<domain>
## Phase Boundary

Corriger les crashes runtime dans `liveApi.ts` et rendre la page Worker Detail fonctionnelle de bout en bout. Aucun changement UX — uniquement les bugs bloquants.

**Scope confirmé :**
- Fix `API_BASE` undefined → `ReferenceError` au chargement de WorkerDetail
- Fix `put()` undefined → `ReferenceError` sur updateUserCredits
- Vérifier que TOUTES les fonctions de liveApi.ts référencent des symboles définis
- Page Worker Detail : charge, affiche métriques, badge statut, dernières requêtes

**Hors scope :**
- Aucune modification UX (layout, couleurs, composants)
- Aucune nouvelle feature
- Autres fichiers que liveApi.ts et WorkerDetail.tsx sauf si directement bloquants

</domain>

<decisions>
## Implementation Decisions

### Bug CRASH-01 — API_BASE undefined (liveApi.ts:204)
- `getWorkerDetail()` utilise `API_BASE` qui n'est jamais déclaré dans le fichier
- La constante correcte définie ligne 1 est `API = "http://127.0.0.1:8090/api"`
- Fix : remplacer `${API_BASE}/api/workers/` par `${API}/workers/` (sans double /api)
- Vérifier que l'URL finale est `http://127.0.0.1:8090/api/workers/:id`

### Bug CRASH-02 — put() undefined (liveApi.ts:353)
- `updateUserCredits()` appelle `put(url, body)` qui n'est jamais défini
- Seules `post()` et `getJson()` existent comme helpers HTTP
- Fix : implémenter `put()` en copiant le pattern de `post()` mais avec `method: "PUT"`
- Alternative : remplacer l'appel par un `fetch` inline — moins propre, éviter
- Préférer : ajouter `async function put(url, body)` dans le fichier, même pattern que `post()`

### Bug CRASH-03 — Audit complet des symboles undefined
- Scanner tout liveApi.ts pour tout symbole référencé mais non déclaré
- Vérifier particulièrement les fonctions exportées non encore testées
- Résultat attendu : zéro ReferenceError sur toute la surface de liveApi.ts

### Worker Detail fonctionnel (DETAIL-01..04)
- La page charge sans erreur → dépend de CRASH-01 (API_BASE fix)
- Métriques CPU/RAM/GPU visibles → données viennent de normalizeWorker() → déjà implémenté, vérifié après fix crash
- Badge statut correct → normalizeStatus() existe → vérifié après fix crash
- last_requests affichées → déjà dans normalizeWorker() → vérifié après fix crash

### Claude's Discretion
- Ordre des fixes dans les commits (suggéré : CRASH-01, CRASH-02, CRASH-03, puis verify DETAIL)
- Nommage de la fonction `put()` (garder cohérent avec `post()`)

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Fichiers à modifier
- `src/app/data/liveApi.ts` — source de tous les bugs (API_BASE, put, audit complet)
- `src/app/pages/WorkerDetail.tsx` — page à vérifier après fix (ne pas modifier sauf si bloquant)

### Contexte projet
- `.planning/REQUIREMENTS.md` — CRASH-01..03, DETAIL-01..04
- `.planning/STATE.md` — contexte, contraintes (no UX, commits atomiques)
- `.planning/codebase/CONCERNS.md` — détail exact des bugs avec numéros de lignes

### Contexte codebase
- `.planning/codebase/CONVENTIONS.md` — patterns à respecter (named exports, silent catch, etc.)
- `.planning/codebase/ARCHITECTURE.md` — `normalizeWorker()` shape attendu

</canonical_refs>

<specifics>
## Specific Technical Details

### liveApi.ts ligne 204 (bug exact)
```typescript
// BUGGY — API_BASE n'existe pas
const res = await fetch(`${API_BASE}/api/workers/${encodeURIComponent(workerId)}`, {

// FIX — utiliser API (défini ligne 1 = "http://127.0.0.1:8090/api")
const res = await fetch(`${API}/workers/${encodeURIComponent(workerId)}`, {
```

### liveApi.ts ligne 353 (bug exact)
```typescript
// BUGGY — put() n'existe pas
export async function updateUserCredits(id: string, credits: number) {
  return put(`${API}/users/${id}/credits`, { credits });
}

// FIX — ajouter put() comme post() mais method PUT, puis l'appel reste inchangé
async function put(url: string, body: any = {}) {
  const r = await fetch(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(String(r.status));
  return r.json().catch(() => ({}));
}
```

### Pattern post() existant (référence pour put())
```typescript
async function post(url: string, body: any = {}) {
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(String(r.status));
  return r.json().catch(() => ({}));
}
```

</specifics>

<deferred>
## Deferred Ideas

- Tests automatisés pour liveApi.ts → Phase v3
- Refactoring de l'API layer (TypeScript strict, élimination des any) → hors scope v2
- Remplacement localStorage JWT par httpOnly cookie → hors scope v2

</deferred>

---

*Phase: 01-frontend-crashes-worker-detail*
*Context updated: 2026-03-19 — aligned with v2.0 milestone goals*
