# ROADMAP — AI Fleet Control

**Milestone:** v2.0 — Fiabilisation pipeline end-to-end
**Created:** 2026-03-19
**Granularity:** Coarse (3 phases — bug-fix/stabilization milestone)
**Coverage:** 18/18 v2 requirements mapped

---

## Phases

- [ ] **Phase 1: Frontend Crashes + Worker Detail** — Eliminer les crashes runtime de liveApi.ts et rendre la page Worker Detail fonctionnelle de bout en bout
- [x] **Phase 2: Connectivite Worker-LB** — Stabiliser le pipeline registration / heartbeat / offline detection entre worker agents et le LB server (completed 2026-03-19)
- [x] **Phase 3: Auth, Credits et DB** — Fiabiliser les gates d'authentification, la deduction de credits et les migrations DB (completed 2026-03-19)

---

## Phase Details

### Phase 1: Frontend Crashes + Worker Detail
**Goal**: L'interface admin ne crash plus au chargement des pages workers — toutes les fonctions de liveApi.ts referent des symboles definis et la page Worker Detail affiche des donnees reelles.
**Depends on**: Nothing (first phase)
**Requirements**: CRASH-01, CRASH-02, CRASH-03, DETAIL-01, DETAIL-02, DETAIL-03, DETAIL-04
**Success Criteria** (what must be TRUE):
  1. Naviguer vers la page Worker Detail d'un worker existant n'emet aucun ReferenceError dans la console et affiche la page complete
  2. Les metriques CPU / RAM / GPU d'un worker sont visibles et correspondent aux valeurs retournees par GET /api/workers/:id
  3. Le badge de statut (online / offline / pending) sur la page Worker Detail reflete l'etat courant du worker dans la base
  4. La liste des dernieres requetes (last_requests) est affichee sans erreur sur la page Worker Detail
**Plans:** 3 plans (2 complete, 1 gap closure)
Plans:
- [x] 01-01-PLAN.md — Fix liveApi.ts runtime crashes (API_BASE, put(), full symbol audit)
- [x] 01-02-PLAN.md — Verify Worker Detail end-to-end (metrics, status, last requests)
- [ ] 01-03-PLAN.md — Gap closure: fix worker. -> effectiveWorker. in Models/Logs/Chaos tabs

### Phase 2: Connectivite Worker-LB
**Goal**: Un worker agent peut s'enregistrer, etre approuve, et maintenir son statut online/offline de maniere fiable — sans desynchronisation d'identifiant entre server.js et agent.js.
**Depends on**: Phase 1
**Requirements**: CONN-01, CONN-02, CONN-03, CONN-04
**Success Criteria** (what must be TRUE):
  1. Un nouveau worker agent peut s'enregistrer aupres du LB et apparaitre avec le statut "pending" dans le dashboard sans erreur
  2. Apres approbation manuelle, le worker maintient le statut "online" tant que ses heartbeats arrivent toutes les 4s
  3. En arretant le processus agent, le worker passe au statut "offline" dans les 15 secondes dans le dashboard
  4. L'ID worker calcule par server.js et l'ID calcule par agent.js pour la meme machine sont identiques (aucun mismatch de registration)
**Plans:** 2/2 plans complete
Plans:
- [ ] 02-01-PLAN.md — Verify worker ID parity (CONN-04) and fix registration approval detection (CONN-01)
- [ ] 02-02-PLAN.md — Audit heartbeat last_seen update (CONN-02) and offline detection arithmetic (CONN-03)

### Phase 3: Auth, Credits et DB
**Goal**: Les gates d'acces (JWT admin + API key utilisateur) rejettent correctement les requetes invalides, la deduction de credits est fiable, et les migrations DB sont observables au demarrage.
**Depends on**: Phase 1
**Requirements**: AUTH-01, AUTH-02, AUTH-03, AUTH-04, DB-01, DB-02, DB-03
**Success Criteria** (what must be TRUE):
  1. Une requete avec un JWT expire ou invalide vers un endpoint admin retourne HTTP 401 et non une erreur 500 ou un acces non garde
  2. Une requete d'inference avec une API key ayant 0 credits disponibles est rejetee avant d'etre routee vers un worker
  3. L'endpoint PUT /api/users/:id/credits met a jour le solde correctement — la fonction updateUserCredits() s'execute sans ReferenceError
  4. Au demarrage du LB server, une migration ALTER TABLE qui echoue produit un message de log visible (warn ou error) et n'est plus silencieuse
**Plans:** 2/2 plans complete
Plans:
- [ ] 03-01-PLAN.md — Fix silent DB migration catch blocks (DB-01) + verify schema-code alignment (DB-02, DB-03)
- [ ] 03-02-PLAN.md — Audit auth gates and credit logic (AUTH-01, AUTH-02, AUTH-03, AUTH-04)

---

## Progress

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Frontend Crashes + Worker Detail | 2/3 | Gap closure pending | - |
| 2. Connectivite Worker-LB | 2/2 | Complete   | 2026-03-19 |
| 3. Auth, Credits et DB | 2/2 | Complete   | 2026-03-19 |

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
