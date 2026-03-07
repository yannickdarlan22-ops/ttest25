# Architecture technique — AI Fleet Control (Release 1)

## Vue d'ensemble

Le système suit une architecture hub-and-spoke:

- Hub: Load Balancer (`lb-server`)
- Spokes: Workers (`worker-agent`) + UI locale (`worker-ui`)

Flux principal:

Client -> LB `/v1/chat/completions` -> sélection worker approuvé -> worker `/infer` -> Ollama `/api/chat`

---

## Composants

## 1) LB Server (`lb-server/server.js`)
Responsabilités:
- Auth admin (JWT + bcrypt)
- Gestion tokens workers
- Gestion cycle worker (pending/approved/rejected/ejected)
- Routage inférence
- Agrégation métriques flotte

Données persistées: SQLite (`%USERPROFILE%/.lb-server/db.sqlite`)

Tables logiques:
- admins
- worker_tokens
- workers
- alerts

## 2) Worker Agent (`worker-agent/agent.js`)
Responsabilités:
- Registration au LB via token
- Heartbeat périodique + upload metrics
- Contrôle Ollama (start/stop/restart/pull)
- API locale pour worker-ui (`/status`, `/command`)

Source metrics:
- CPU/RAM via Node OS
- GPU via commande système (si disponible)
- Modèles via API Ollama locale

## 3) UI Load Balancer (`src/`)
Responsabilités:
- Admin dashboard
- Fleet overview
- Worker approvals et actions admin
- Monitoring de base

## 4) UI Worker (`worker-ui/`)
Responsabilités:
- Setup wizard par connection code AFC
- Vue locale de santé (LB/Ollama/metrics)
- Actions agent (ollama start/stop, ping/reconnect)

---

## Sécurité (état release 1)

- Auth admin: JWT HS256 (durée limitée)
- Password admin: bcrypt
- Auth worker: token pré-partagé (stockage hash côté LB)
- CORS worker-agent: ouvert pour UI locale (nécessaire mode web/dev)

A renforcer release 2:
- audit logs signés
- rotation secrets outillée
- politique CORS plus stricte par environnement

---

## États worker

- `pending`: connecté mais non autorisé à servir
- `approved`: autorisé au routage inférence
- `rejected`: refusé admin
- `ejected`: retiré du pool

Règle de routage:
- seuls les workers `approved` + `ollama_running=1` sont éligibles

---

## Build & packaging

- `worker-agent`: packagé en exe via `@yao-pkg/pkg`
- `worker-ui`: build Vite + bundle Tauri (`msi` + `nsis`)
- script orchestrateur: `build-worker.bat`

---

## Risques techniques principaux

1. Dette proto (scripts temporaires)
2. Absence de tests e2e robustes
3. Dépendance forte à l'environnement local Windows
4. Monitoring/observabilité encore limitée
