# AI Fleet Control

## What This Is

Dashboard d'administration pour un load balancer de workers IA (Ollama). Permet de gérer une flotte de workers GPU, router des requêtes d'inférence par tier (VIP/Premium/Free), surveiller les métriques système, et administrer les crédits utilisateurs. Application desktop Tauri + React frontend + serveur Fastify + agents worker Node.js. Pipeline LB → Worker → Ollama fiabilisé en v2.0.

## Core Value

Le pipeline end-to-end LB → Worker → Ollama doit fonctionner de manière fiable — les crashs silencieux et les déconnexions non gérées rendent le système inutilisable.

## Requirements

### Validated

- ✓ Architecture 4 tiers : Desktop shell (Tauri) + SPA (React/Vite) + LB Server (Fastify/SQLite) + Worker Agent (Node.js) — v1
- ✓ Auth admin JWT + worker tokens pré-partagés — v1
- ✓ Enregistrement worker + approbation manuelle — v1
- ✓ Heartbeat worker (4s) + détection offline (15s) — v1
- ✓ Routage par score worker (latency + CPU + temp) — v1
- ✓ Tiers VIP/Premium/Free avec queue — v1
- ✓ Crédits utilisateur API + limites journalières — v1
- ✓ Dashboard fleet overview + pages Workers, Alerts, Playbook — v1
- ✓ Crashes runtime `liveApi.ts` corrigés (API_BASE, put) — v2.0
- ✓ Page Worker Detail fonctionnelle de bout en bout — v2.0
- ✓ Connexion worker ↔ LB stable (registration, heartbeat, statut) — v2.0
- ✓ Auth gate et credit gate audités et fiabilisés — v2.0
- ✓ Schéma DB et migrations vérifiés (pas de silence sur erreur critique) — v2.0

### Active (Next Milestone)

- [ ] Tests automatisés (unitaires + intégration) — dérisquer les regressions
- [ ] SQLite asynchrone — ne plus bloquer l'event loop Fastify sous charge
- [ ] Pagination sur /api/workers et /api/inference/history

### Out of Scope

- Modifications UX / redesign visuel — stabilité prioritaire
- Nouvelles features (chaos engineering, nouveau tier, etc.) — v3+
- Support multi-OS (Linux/Mac) — Windows first

## Context

**v2.0 shipped 2026-03-19** — 3 phases, 7 plans, 18 requirements verified.

Code files modified in v2.0: `liveApi.ts`, `WorkerDetail.tsx`, `lb-server/server.js`, `worker-agent/agent.js`

Known technical debt after v2.0:
- SQLite synchrone bloquant l'event loop Fastify sous charge (PERF-01)
- 0 tests automatisés — tout est manual UAT (TEST-01, TEST-02, TEST-03)
- Polling frontend toutes les Xs — WebSocket/SSE serait plus réactif mais hors scope

## Constraints

- **Stack**: Node 22+ requis (node:sqlite natif) — pas de downgrade
- **No UX**: Ne pas modifier le design, les layouts, ni les couleurs
- **Atomique**: Chaque fix committé séparément avec message clair
- **Compatibilité**: Aucune migration DB destructive — additive uniquement

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| SQLite via node:sqlite (Node 22+) | Zéro compilation native | ✓ Good |
| Worker ID = SHA256(mac:hostname:token) | Déterministe, lié à la machine | ✓ Good |
| Polling frontend (pas WebSocket) | Simplicité pour prototype | ✓ Sufficient for now |
| Migrations try/catch silencieux | Pragmatique mais fragile | ✓ Fixed v2.0 |
| Read `status` field in register response | `approved` field never existed | ✓ Fixed v2.0 |
| `e.message?.includes('duplicate column')` | SQLite error text varies by version | ✓ Good |

---
*Last updated: 2026-03-19 after v2.0 milestone — Fiabilisation complete*
