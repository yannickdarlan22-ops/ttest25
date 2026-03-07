# REVIEW_RELEASE_1 — Audit projet

Date: 2026-03-07  
Scope: `prototype_input` (LB + worker-agent + worker-ui)

---

## 1) Résumé exécutif

Le prototype est **fonctionnel de bout en bout** sur l'environnement de test local:
- worker connectable au LB,
- approvals/reject/eject opérationnels,
- métriques worker visibles dans les UI,
- Ollama pilotable via worker-agent,
- builds release worker UI (`.msi` + `.exe`) OK.

Le projet reste toutefois en **état proto** (dette technique + scripts temporaires + qualité doc/tests à renforcer).

---

## 2) Architecture actuelle

## 2.1 Load Balancer
- Tech: Node.js + Fastify + SQLite
- Dossier: `lb-server/`
- Port: `8090`
- Fonctions:
  - auth admin (JWT),
  - gestion tokens workers,
  - gestion workers (approve/reject/eject/command),
  - endpoint OpenAI-like `/v1/chat/completions`.

## 2.2 Worker Agent
- Tech: Node.js (modules natifs, sans deps npm runtime)
- Dossier: `worker-agent/`
- Port: `8091`
- Fonctions:
  - heartbeat + registration worker,
  - métriques système (CPU/RAM/GPU temp/VRAM),
  - contrôle Ollama (start/stop/restart/model pull),
  - endpoint local `/status`, `/command`, `/infer`.

## 2.3 UI Load Balancer
- Tech: React + Vite (+ Tauri pour desktop)
- Dossiers: `src/`, `src-tauri/`
- Fonctions:
  - fleet overview,
  - approvals,
  - workers list/detail,
  - settings/tokens/alerts.

## 2.4 UI Worker
- Tech: React + Vite + Tauri
- Dossier: `worker-ui/`
- Fonctions:
  - wizard de connexion (code AFC),
  - dashboard local (connexion LB, état Ollama, métriques, logs),
  - reset configuration.

---

## 3) Ce qui marche (validé)

1. **Build release worker**
   - `build-worker.bat` compile `worker-agent.exe`, copie sidecar et build Tauri.
   - Artifacts produits:
     - `worker-ui/.../bundle/msi/Worker Agent_1.0.0_x64_en-US.msi`
     - `worker-ui/.../bundle/nsis/Worker Agent_1.0.0_x64-setup.exe`

2. **Connexion worker <-> LB**
   - worker enregistré, visible côté LB,
   - statut pending puis approved correct.

3. **Métriques dynamiques en UI LB**
   - mapping live API aligné avec payload backend (`cpu_usage`, `ram_pct`, `gpu_temp`, etc.).

4. **Eject fonctionnel en pratique**
   - action eject effective backend,
   - worker retiré de la vue fleet active.

5. **Worker UI opérationnel en mode web/Tauri**
   - visibilité agent local rétablie,
   - statut connectivité + Ollama cohérent,
   - modèles remontés dynamiquement.

6. **Git release**
   - commit de référence: `862a6dd` (message: `release 1`),
   - `git status` clean.

---

## 4) Ce qui ne marche pas / limites actuelles

1. **Qualité proto (bruit dépôt)**
   - présence de nombreux scripts `tmp_*` et assets de debug,
   - documentation historiquement incomplète (en cours d'amélioration).

2. **Encodage/locale console (Windows)**
   - certains logs console peuvent afficher des caractères cassés selon codepage (`cp1252/utf8`).
   - impact surtout visuel terminal, pas bloquant fonctionnel.

3. **Couverture tests insuffisante**
   - pas de suite e2e automatisée validant approval/eject/routing.

4. **Taille / structure frontend LB**
   - chunk Vite volumineux (warning >500kB),
   - besoin de code split pour la suite.

5. **Sécurité/prod hardening à finaliser**
   - proto local OK, mais manque de check-list prod formelle (rotation secrets, audit logs, backups DB, observabilité).

6. **Santé Git “historique”**
   - `git fsck` peut afficher des notices liées à worktrees/outils locaux (non bloquant release),
   - à nettoyer définitivement côté environnement local si nécessaire.

---

## 5) Comment utiliser le projet (workflow recommandé)

## 5.1 Démarrage dev
1. Démarrer LB:
   - `cd lb-server && npm install && node server.js`
2. Démarrer UI LB:
   - `npm run dev` à la racine `prototype_input`
3. Générer token worker dans Settings.
4. Démarrer worker-agent:
   - `cd worker-agent && node agent.js`
5. Approuver worker dans Fleet Overview.
6. Vérifier:
   - métriques en live,
   - statut Ollama,
   - models list.

## 5.2 Build release worker UI
- Lancer: `build-worker.bat`
- Installer via MSI/NSIS générés.

---

## 6) Plan d'action recommandé (prochaines étapes)

## Priorité P0 (stabilisation release)
- [ ] Nettoyer scripts temporaires `tmp_*` (garder seulement ceux documentés).
- [ ] Ajouter un **RUNBOOK.md** (opérations standard + incidents).
- [ ] Vérifier encodage UTF-8 sur tous les fichiers user-facing (logs/messages UI).

## Priorité P1 (qualité)
- [ ] Ajouter tests automatisés:
  - API smoke tests (`/api/health`, auth, workers approve/eject),
  - e2e UI critique (pending -> approve -> eject).
- [ ] Ajouter CI simple (build + lint + tests).

## Priorité P2 (prod-readiness)
- [ ] Politique de sauvegarde SQLite et restauration testée.
- [ ] Observabilité minimale (logs structurés + métriques LB).
- [ ] Hardening sécurité (secrets, rate-limit global, audit trail admin).

## Priorité P3 (UX/Produit)
- [ ] Écran “health matrix” unifié LB/worker/ollama.
- [ ] Indication claire worker stale/offline avec timestamps lisibles.
- [ ] Simplifier onboarding token/wizard (copie/QR/validation guidée).

---

## 7) Conclusion

Le prototype a franchi le cap “démo fiable locale” : le flux principal fonctionne et la release 1 est buildée.  
La suite doit se concentrer sur **stabilisation + nettoyage + automatisation tests** avant une vraie montée en production.
