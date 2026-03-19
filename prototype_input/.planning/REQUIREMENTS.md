# Requirements: AI Fleet Control

**Defined:** 2026-03-19
**Milestone:** v2.0 — Fiabilisation pipeline end-to-end
**Core Value:** Le pipeline LB → Worker → Ollama doit fonctionner de manière fiable

## v2 Requirements

### Crashes Runtime (CRASH)

- [x] **CRASH-01**: `getWorkerDetail()` ne crash plus — `API_BASE` remplacé par `API` (liveApi.ts:204)
- [x] **CRASH-02**: `updateUserCredits()` ne crash plus — `put()` défini ou remplacé (liveApi.ts:353)
- [x] **CRASH-03**: Toute fonction dans `liveApi.ts` référence uniquement des symboles définis

### Worker Detail (DETAIL)

- [x] **DETAIL-01**: La page Worker Detail s'ouvre sans erreur pour tout worker existant
- [x] **DETAIL-02**: Métriques CPU/RAM/GPU affichées correctement depuis l'API
- [x] **DETAIL-03**: Statut online/offline/pending reflète l'état réel du worker
- [x] **DETAIL-04**: Dernières requêtes du worker affichées (last_requests)

### Connexion Worker ↔ LB (CONN)

- [x] **CONN-01**: Un worker peut s'enregistrer et être approuvé sans erreur
- [x] **CONN-02**: Le heartbeat worker maintient le statut "online" correctement
- [x] **CONN-03**: Un worker non-heartbeating passe offline après 15s (WORKER_OFFLINE_AFTER_MS)
- [x] **CONN-04**: La formule worker ID est identique dans server.js et agent.js (SHA256)

### Auth & Credits Gate (AUTH)

- [x] **AUTH-01**: Le gate admin JWT rejette les tokens expirés/invalides avec 401
- [x] **AUTH-02**: Le gate API key utilisateur valide tier + crédits disponibles avant toute inférence
- [x] **AUTH-03**: `updateUserCredits()` fonctionne correctement (endpoint PUT /api/users/:id/credits)
- [x] **AUTH-04**: La déduction de crédits est atomique (pas de double-décompte)

### DB & Migrations (DB)

- [x] **DB-01**: Les migrations ALTER TABLE critiques sont vérifiées au démarrage (log si échec)
- [x] **DB-02**: Le schéma DB final correspond aux colonnes utilisées dans les requêtes actives
- [x] **DB-03**: Aucune colonne référencée en code n'est absente du schéma

## v3 Requirements (Deferred)

### Tests

- **TEST-01**: Tests unitaires pour normalizeWorker(), normalizeStats(), normalizeUser()
- **TEST-02**: Test de cohérence makeWorkerId() server.js ↔ deriveWorkerId() agent.js
- **TEST-03**: Tests d'intégration auth middleware (JWT + worker token)

### Performance

- **PERF-01**: SQLite asynchrone (ne bloque pas l'event loop Fastify sous charge)
- **PERF-02**: Pagination sur /api/workers et /api/inference/history

## Out of Scope

| Feature | Reason |
|---------|--------|
| Modifications UX/design | v2 = stabilité uniquement, pas de régression visuelle |
| Nouvelles features | Chaos engineering, nouveaux tiers, etc. — v3+ |
| Support Linux/Mac | Windows first, multi-OS v3+ |
| WebSocket/SSE | Polling suffisant pour prototype |
| Tests automatisés | Souhaitable mais v3 |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| CRASH-01 | Phase 1 | Complete |
| CRASH-02 | Phase 1 | Complete |
| CRASH-03 | Phase 1 | Complete |
| DETAIL-01 | Phase 1 | Complete |
| DETAIL-02 | Phase 1 | Complete |
| DETAIL-03 | Phase 1 | Complete |
| DETAIL-04 | Phase 1 | Complete |
| CONN-01 | Phase 2 | Complete |
| CONN-02 | Phase 2 | Complete |
| CONN-03 | Phase 2 | Complete |
| CONN-04 | Phase 2 | Complete |
| AUTH-01 | Phase 3 | Complete |
| AUTH-02 | Phase 3 | Complete |
| AUTH-03 | Phase 3 | Complete |
| AUTH-04 | Phase 3 | Complete |
| DB-01 | Phase 3 | Complete |
| DB-02 | Phase 3 | Complete |
| DB-03 | Phase 3 | Complete |

**Coverage:**
- v2 requirements: 18 total
- Mapped to phases: 18
- Unmapped: 0 ✓

---
*Requirements defined: 2026-03-19*
*Last updated: 2026-03-19 — traceability confirmed after ROADMAP.md creation*
