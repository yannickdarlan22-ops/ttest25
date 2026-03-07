# AI Fleet Control (prototype_input)

Projet de pilotage d'une flotte de workers Ollama:
- un Load Balancer (API + UI admin),
- un agent worker (metrics + contrôle Ollama),
- une UI worker locale.

---

## Documentation (à lire dans cet ordre)

1. `INSTALL.md` — installation, démarrage, build, checks
2. `ARCHITECTURE.md` — architecture technique et flux
3. `REVIEW_RELEASE_1.md` — audit de l'état actuel (ce qui marche / ce qui manque)
4. `TROUBLESHOOTING.md` — résolution des incidents fréquents
5. `ROADMAP_RELEASE_2.md` — plan d'action priorisé

---

## Démarrage express

```powershell
# 1) LB backend
cd lb-server
npm install
node server.js

# 2) LB frontend (depuis prototype_input)
cd ..
npm install
npm run dev

# 3) worker-agent
cd worker-agent
node agent.js
```

Puis dans l'UI LB:
- créer token worker,
- approuver le worker,
- vérifier métriques et état Ollama.

---

## Build release (worker)

Depuis `prototype_input`:

```powershell
.\build-worker.bat
```

Artefacts:
- `worker-ui/src-tauri/target/release/bundle/msi/Worker Agent_1.0.0_x64_en-US.msi`
- `worker-ui/src-tauri/target/release/bundle/nsis/Worker Agent_1.0.0_x64-setup.exe`

---

## État release actuel

Référence Git principale:
- `release 1` (base)
- docs renforcées après review opérationnelle

Voir `REVIEW_RELEASE_1.md` pour le détail des validations et limites.
