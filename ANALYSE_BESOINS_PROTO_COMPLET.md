# Analyse poussée — Prototype "AI Fleet / Load Balancer"

## 1) Inventaire pages / modules
Routes détectées:
- / -> FleetOverview
- /worker/:workerId -> WorkerDetail
- /load-balancer -> LoadBalancer
- /credits-users -> CreditsUsers
- /alerts -> AlertsHistory
- /playbook -> Playbook
- /chaos -> ChaosEngineering
- /settings -> Settings

## 2) Contrat data réel à couvrir (remplacement des mocks)

### Workers
Champs observés dans `mockWorkers`:
- id, name, platform(mac/windows/linux), networkType(lan/wan), workerType(primary/secondary)
- status(running/draining/crashed/offline)
- cpu, ram, ramAvailable, gpu, gpuTemp
- activeInferences, maxParallel, tokensPerSec, errorRate
- latencyP50, latencyP95, latencyP99, latencyToLb
- loadedModels[], diskModels[]
- profile(balanced/performance/economy/maintenance)
- lastHeartbeat

### Queues (VIP / Premium / Free)
Champs observés dans `mockQueueData`:
- count, avgWaitTime, requestsPerMin
- requests[]: id, userId, textLength, queuedAt, estimatedWait

### Alerts
Champs observés dans `mockAlerts`:
- id, level(critical/warning/info)
- workerId, workerName, ruleId, message
- triggeredAt, resolvedAt, duration, resolution

### Users / Credits
Champs observés dans `mockUsers`:
- id, tier(vip/premium/free)
- creditsUsed, dailyLimit, requestsToday
- lastActive, status(active/quota_reached)

### Playbook Rules
Champs observés dans `mockPlaybookRules`:
- id, description, symptom, action, validation
- status(monitoring/triggered/in_cooldown)
- executionCount, successRate

## 3) Besoins UX fonctionnels page par page

### FleetOverview
- KPIs globaux + 3 pills de queues
- table de routage live (worker score / état)
- cartes workers
=> API nécessaires: `/api/summary`, `/api/queues`, `/api/workers`, `/api/routing/decisions/recent`

### WorkerDetail
- onglets metrics/controls/models/latency/playbook/logs/chaos
- commandes start/stop/restart/drain
- timeseries CPU/RAM/GPU/latence
=> API: `/api/workers/:id`, `/api/workers/:id/metrics/series`, `/api/workers/:id/actions`, `/api/workers/:id/logs`

### LoadBalancer
- 3 colonnes queues + requêtes en file
- scoring table workers + best/worst
- règles de routage (toggles)
=> API: `/api/queues`, `/api/workers`, `/api/routing/rules`, `/api/routing/decide`

### CreditsUsers
- users, quotas, consommation, analytics
=> API: `/api/users`, `/api/credits/summary`, `/api/credits/series`

### AlertsHistory
- actifs vs résolus, filtres niveau/worker/date
=> API: `/api/alerts?status=active|resolved&level=...`

### Playbook
- règles, historique d’exécution, upload/réload
=> API: `/api/playbook/rules`, `/api/playbook/history`, `/api/playbook/execute`

### ChaosEngineering
- sélection worker, unlock, chaos actions
=> API: `/api/chaos/actions`, `/api/chaos/run`, `/api/chaos/history`

### Settings
- certs mTLS, thresholds monitoring, notifications, RBAC/API keys
=> API: `/api/settings`, `/api/settings/certs`, `/api/settings/thresholds`, `/api/settings/keys`

## 4) Modèle backend recommandé (Rust)

### Services
1. fleet-service (workers + heartbeats)
2. queue-service (VIP/Premium/Free)
3. routing-service (score + décision)
4. alerts-service
5. playbook-service
6. settings-service

### Persistance minimale (SQLite pour V1)
Tables:
- workers
- worker_metrics_series
- queue_items
- routing_rules
- routing_decisions
- alerts
- playbook_rules
- playbook_runs
- users
- app_settings

## 5) Données à récupérer pour passer du mock au réel
- Heartbeat agent par worker (CPU/RAM/GPU/temp/latence/tokens)
- états queue en temps réel (profondeur, attente, RPM)
- historique des décisions du routeur
- événements incident/alerting
- consommation crédits par user

## 6) Gaps actuels projet Rust
- backend actuel trop simplifié (pool/backend) vs domaine Figma complet
- UI Rust actuelle n’implémente pas toutes pages/features
- pas de persistance DB alignée sur les entités Figma
- pas de flux temps réel websocket/SSE

## 7) Plan de réalisation (priorisé)
P1 (fonctionnel prototype):
- API workers/queues/rules + endpoint décision
- page LoadBalancer branchée réel
- FleetOverview branché réel

P2 (ops):
- Alerts + Playbook + WorkerDetail controls/logs
- persistance SQLite

P3 (prod-like):
- auth/API keys, RBAC, cert settings, chaos actions guardrail
- websocket temps réel + replay historique
