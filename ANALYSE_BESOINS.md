# Analyse des besoins — Prototype "load balancer" (Rust)

## Objectif
Réaliser une application Rust utilisable en prod pour piloter un load balancer:
- gérer des pools
- gérer des backends
- choisir un backend selon un algorithme
- superviser la santé des backends
- exposer une API backend stable pour une future UI (desktop/web)

## Besoins fonctionnels
1. Créer/lister un pool (nom + algo)
2. Ajouter des backends à un pool
3. Routage logique (decision endpoint)
4. Health check périodique
5. Observabilité minimale (logs + état des backends)

## Besoins non-fonctionnels
- API JSON simple
- Temps de réponse court
- Tolérance à la panne (retour 503 si aucun backend sain)
- Structure extensible (persist DB ensuite)

## Architecture proposée
- Backend Rust: `axum` + `tokio`
- État en mémoire (`RwLock`) pour le prototype
- Worker async pour checks de santé
- Endpoints REST

## Endpoints backend (v1)
- `GET /health`
- `GET /pools`
- `POST /pools`
- `GET /pools/{pool_id}`
- `POST /pools/{pool_id}/backends`
- `POST /pools/{pool_id}/route`

## Gaps à combler ensuite
- Persistance (PostgreSQL/SQLite)
- AuthN/AuthZ (JWT)
- Mieux gérer active_connections (decrément en fin de requête réelle)
- Metrics Prometheus
- Retry/circuit-breaker
- UI branchée sur API
