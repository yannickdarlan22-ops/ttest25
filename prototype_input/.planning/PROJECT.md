# AI Fleet Control

## What This Is

Dashboard d'administration pour un load balancer de workers IA (Ollama). Permet de gérer une flotte de workers GPU, router des requêtes d'inférence par tier (VIP/Premium/Free), surveiller les métriques système, et administrer les crédits utilisateurs. Application desktop Tauri + React frontend + serveur Fastify + agents worker Node.js.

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

### Active (Milestone v2.0 — Fiabilisation)

- ✓ Crashes runtime `liveApi.ts` corrigés (API_BASE, put) — Validated in Phase 01
- ✓ Page Worker Detail fonctionnelle de bout en bout — Validated in Phase 01
- ✓ Connexion worker ↔ LB stable (registration, heartbeat, statut) — Validated in Phase 02
- ✓ Auth gate et credit gate audités et fiabilisés — Validated in Phase 03
- ✓ Schéma DB et migrations vérifiés (pas de silence sur erreur critique) — Validated in Phase 03

### Out of Scope

- Modifications UX / redesign visuel — v2 = stabilité uniquement
- Nouvelles features (chaos engineering, nouveau tier, etc.) — v3+
- Tests automatisés — souhaitable mais hors scope v2
- Support multi-OS (Linux/Mac) — Windows first

## Context

Codebase mappée (2026-03-19) — voir `.planning/codebase/`. Bugs critiques identifiés :
- `API_BASE` non défini ligne 204 de `liveApi.ts` → crash WorkerDetail
- `put()` non défini ligne 353 → crash updateUserCredits
- Migrations DB silencieuses (try/catch vide)
- SQLite synchrone bloquant l'event loop Fastify
- 0 tests automatisés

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
| Polling frontend (pas WebSocket) | Simplicité pour prototype | — Pending |
| Migrations try/catch silencieux | Pragmatique mais fragile | ✓ Fixed Phase 03 |

---
*Last updated: 2026-03-19 — Phase 03 complete, all v2.0 milestone requirements validated*
