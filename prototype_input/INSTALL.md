# AI Fleet Control — Installation & Exploitation

## 1) Pré-requis

## Windows (recommandé)
- Node.js 22.x (LTS récent)
- npm 10+
- Rust (rustup + cargo) pour build Tauri
- Visual Studio Build Tools (si build Rust/Tauri from scratch)

Vérification rapide:

```powershell
node -v
npm -v
cargo -V
rustc -V
```

Ports utilisés:
- `8090` : Load Balancer API/UI backend
- `8091` : Worker Agent local
- `11434` : Ollama local

---

## 2) Structure des dossiers

- `lb-server/` : backend LB (Fastify + SQLite)
- `src/` + `src-tauri/` : frontend LB + wrapper desktop
- `worker-agent/` : agent local du worker
- `worker-ui/` : UI locale du worker
- `dist-exe/` : binaires packagés

---

## 3) Démarrage en dev (full stack local)

## 3.1 Load Balancer backend

```powershell
cd prototype_input\lb-server
npm install
node server.js
```

Attendu:
- API dispo sur `http://127.0.0.1:8090`
- base SQLite créée dans `%USERPROFILE%\.lb-server\db.sqlite`

## 3.2 Frontend LB

```powershell
cd prototype_input
npm install
npm run dev
```

UI accessible via URL Vite (souvent `http://127.0.0.1:5173`).

## 3.3 Worker agent

```powershell
cd prototype_input\worker-agent
node agent.js
```

Au premier lancement:
- renseigner URL LB (`http://127.0.0.1:8090` en local)
- coller un token worker généré depuis l'UI LB (`Settings -> Worker Tokens`)

Config stockée dans `%USERPROFILE%\.lb-worker\config.json`.

## 3.4 Worker UI (optionnel en dev web)

```powershell
cd prototype_input\worker-ui
npm install
npm run dev
```

---

## 4) Parcours fonctionnel nominal

1. Créer compte admin dans LB (premier run)
2. Créer token worker
3. Connecter agent worker
4. Vérifier worker visible en `pending`
5. Approuver worker
6. Vérifier:
   - worker status `RUNNING`
   - CPU/RAM/GPU Temp non nulles
   - modèle(s) Ollama remontés
7. Tester action `Eject` puis vérifier retrait du pool actif

---

## 5) Build release worker (MSI/EXE)

Depuis `prototype_input\`:

```powershell
.\build-worker.bat
```

Le script:
1. build `worker-agent.exe`
2. copie sidecar dans `worker-ui/src-tauri/binaries/`
3. build Tauri du worker-ui

Artefacts attendus:
- `worker-ui/src-tauri/target/release/bundle/msi/Worker Agent_1.0.0_x64_en-US.msi`
- `worker-ui/src-tauri/target/release/bundle/nsis/Worker Agent_1.0.0_x64-setup.exe`

---

## 6) Tests minimum avant livraison

- [ ] Login admin OK
- [ ] Token worker créé OK
- [ ] Worker pending -> approved OK
- [ ] Metrics dynamiques visibles côté LB
- [ ] Worker UI: LB connecté + Ollama démarré
- [ ] Eject retire le worker de la flotte active
- [ ] Build MSI + EXE générés

---

## 7) Commandes de diagnostic rapide

```powershell
# LB health
Invoke-RestMethod http://127.0.0.1:8090/api/health

# Worker status
Invoke-RestMethod http://127.0.0.1:8091/status

# Liste workers (auth requise)
# (utiliser token JWT admin)
```

---

## 8) Limitations connues (release 1)

- Projet encore en phase proto (scripts `tmp_*` présents)
- Peu de tests automatisés e2e
- Optimisation frontend (code split) à améliorer
- Durcissement sécurité prod à finaliser
