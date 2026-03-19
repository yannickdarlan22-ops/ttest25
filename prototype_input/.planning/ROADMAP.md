# ROADMAP — AI Fleet Control

**Milestone:** v2.0 — Fiabilisation pipeline end-to-end
**Created:** 2026-03-19
**Granularity:** Coarse (3 phases — bug-fix/stabilization milestone)
**Coverage:** 18/18 v2 requirements mapped

---

## Phases

- [x] **Phase 1: Frontend Crashes + Worker Detail** — Éliminer les crashes runtime de liveApi.ts et rendre la page Worker Detail fonctionnelle de bout en bout (completed 2026-03-19)
- [ ] **Phase 2: Connectivité Worker-LB** — Stabiliser le pipeline registration / heartbeat / offline detection entre worker agents et le LB server
- [ ] **Phase 3: Auth, Credits et DB** — Fiabiliser les gates d'authentification, la déduction de crédits et les migrations DB

---

## Phase Details

### Phase 1: Frontend Crashes + Worker Detail
**Goal**: L'interface admin ne crash plus au chargement des pages workers — toutes les fonctions de liveApi.ts référencent des symboles définis et la page Worker Detail affiche des données réelles.
**Depends on**: Nothing (first phase)
**Requirements**: CRASH-01, CRASH-02, CRASH-03, DETAIL-01, DETAIL-02, DETAIL-03, DETAIL-04
**Success Criteria** (what must be TRUE):
  1. Naviguer vers la page Worker Detail d'un worker existant n'émet aucun ReferenceError dans la console et affiche la page complète
  2. Les métriques CPU / RAM / GPU d'un worker sont visibles et correspondent aux valeurs retournées par GET /api/workers/:id
  3. Le badge de statut (online / offline / pending) sur la page Worker Detail reflète l'état courant du worker dans la base
  4. La liste des dernières requêtes (last_requests) est affichée sans erreur sur la page Worker Detail
**Plans:** 2/2 plans complete
Plans:
- [ ] 01-01-PLAN.md — Fix liveApi.ts runtime crashes (API_BASE, put(), full symbol audit)
- [ ] 01-02-PLAN.md — Verify Worker Detail end-to-end (metrics, status, last requests)

### Phase 2: Connectivité Worker-LB
**Goal**: Un worker agent peut s'enregistrer, être approuvé, et maintenir son statut online/offline de manière fiable — sans désynchronisation d'identifiant entre server.js et agent.js.
**Depends on**: Phase 1
**Requirements**: CONN-01, CONN-02, CONN-03, CONN-04
**Success Criteria** (what must be TRUE):
  1. Un nouveau worker agent peut s'enregistrer auprès du LB et apparaître avec le statut "pending" dans le dashboard sans erreur
  2. Après approbation manuelle, le worker maintient le statut "online" tant que ses heartbeats arrivent toutes les 4s
  3. En arrêtant le processus agent, le worker passe au statut "offline" dans les 15 secondes dans le dashboard
  4. L'ID worker calculé par server.js et l'ID calculé par agent.js pour la même machine sont identiques (aucun mismatch de registration)
**Plans**: TBD

### Phase 3: Auth, Credits et DB
**Goal**: Les gates d'accès (JWT admin + API key utilisateur) rejettent correctement les requêtes invalides, la déduction de crédits est fiable, et les migrations DB sont observables au démarrage.
**Depends on**: Phase 1
**Requirements**: AUTH-01, AUTH-02, AUTH-03, AUTH-04, DB-01, DB-02, DB-03
**Success Criteria** (what must be TRUE):
  1. Une requête avec un JWT expiré ou invalide vers un endpoint admin retourne HTTP 401 et non une erreur 500 ou un accès non gardé
  2. Une requête d'inférence avec une API key ayant 0 crédits disponibles est rejetée avant d'être routée vers un worker
  3. L'endpoint PUT /api/users/:id/credits met à jour le solde correctement — la fonction updateUserCredits() s'exécute sans ReferenceError
  4. Au démarrage du LB server, une migration ALTER TABLE qui échoue produit un message de log visible (warn ou error) et n'est plus silencieuse
**Plans**: TBD

---

## Progress

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Frontend Crashes + Worker Detail | 2/2 | Complete   | 2026-03-19 |
| 2. Connectivité Worker-LB | 0/? | Not started | - |
| 3. Auth, Credits et DB | 0/? | Not started | - |

---

## Coverage Map

| Requirement | Phase |
|-------------|-------|
| CRASH-01 | Phase 1 |
| CRASH-02 | Phase 1 |
| CRASH-03 | Phase 1 |
| DETAIL-01 | Phase 1 |
| DETAIL-02 | Phase 1 |
| DETAIL-03 | Phase 1 |
| DETAIL-04 | Phase 1 |
| CONN-01 | Phase 2 |
| CONN-02 | Phase 2 |
| CONN-03 | Phase 2 |
| CONN-04 | Phase 2 |
| AUTH-01 | Phase 3 |
| AUTH-02 | Phase 3 |
| AUTH-03 | Phase 3 |
| AUTH-04 | Phase 3 |
| DB-01 | Phase 3 |
| DB-02 | Phase 3 |
| DB-03 | Phase 3 |

**Total:** 18/18 v2 requirements mapped. No orphans.

---

*Roadmap created: 2026-03-19*
*Milestone: v2.0 — Fiabilisation pipeline end-to-end*
