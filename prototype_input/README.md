# AI Fleet Control (prototype_input)

Plateforme locale de pilotage d'une flotte de workers Ollama.

## Objectif

Le projet permet de :
- administrer un **Load Balancer** (API + UI),
- connecter des **workers** (agent Node),
- superviser l'état (CPU/RAM/GPU, modèles, approvals),
- router des requêtes `/v1/chat/completions` vers les workers approuvés.

## Composants

- `lb-server/`  
  Serveur Fastify + SQLite (port `8090`), auth admin JWT, tokens workers.
- `src/` + `src-tauri/`  
  UI Load Balancer (React/Vite + Tauri desktop).
- `worker-agent/`  
  Agent worker Node (port local `8091`), collecte métriques, contrôle Ollama.
- `worker-ui/`  
  UI Worker (React/Vite + Tauri), setup + dashboard local.
- `build-worker.bat`  
  Pipeline Windows pour build `worker-agent.exe` + bundle Tauri (`.msi` / `.exe`).

## Démarrage rapide

Voir `INSTALL.md` pour le détail complet.

Résumé :
1. Lancer `lb-server` (`npm install && node server.js`)  
2. Générer un token worker depuis `Settings -> Worker Tokens`  
3. Lancer `worker-agent` (wizard) et valider le token  
4. Approuver le worker dans le dashboard LB  
5. Vérifier dans les deux UI : statut, metrics, Ollama, modèles

## Build release (Windows)

Depuis `prototype_input/` :

```bat
build-worker.bat
```

Artifacts :
- `worker-ui/src-tauri/target/release/bundle/msi/Worker Agent_1.0.0_x64_en-US.msi`
- `worker-ui/src-tauri/target/release/bundle/nsis/Worker Agent_1.0.0_x64-setup.exe`

## Revue & état projet

Document d'audit / état réel :
- `REVIEW_RELEASE_1.md`

## Note

Le repo contient des scripts temporaires `tmp_*` utiles pour debug/migration en phase proto.
Pour la prochaine release, ils doivent être triés (garder / archiver / supprimer).
