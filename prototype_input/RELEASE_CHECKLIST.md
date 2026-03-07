# RELEASE_CHECKLIST — Go / No-Go

## 0) Scope release
- Version/tag:
- Date:
- Responsable release:
- Environnement cible:

---

## 1) Pré-checks techniques
- [ ] `git status` clean
- [ ] branche correcte
- [ ] commit/tag release validé
- [ ] dépendances installées (Node/Rust)
- [ ] ports libres (8090/8091/11434)

Commandes utiles:
```powershell
git status
git log --oneline -n 3
node -v
npm -v
cargo -V
```

---

## 2) Build
- [ ] `build-worker.bat` OK
- [ ] MSI généré
- [ ] NSIS EXE généré
- [ ] hashes des artefacts archivés

Artefacts attendus:
- `worker-ui/src-tauri/target/release/bundle/msi/Worker Agent_1.0.0_x64_en-US.msi`
- `worker-ui/src-tauri/target/release/bundle/nsis/Worker Agent_1.0.0_x64-setup.exe`

---

## 3) Smoke tests API
- [ ] `/api/health` LB répond
- [ ] login admin OK
- [ ] création token worker OK
- [ ] worker registration OK
- [ ] approve worker OK
- [ ] eject worker OK
- [ ] `/v1/chat/completions` répond via worker approuvé

---

## 4) Smoke tests UX
- [ ] LB UI charge sans erreur console
- [ ] worker pending visible
- [ ] approve visible immédiatement
- [ ] métriques CPU/RAM/GPU dynamiques
- [ ] eject retire le worker de la flotte active
- [ ] worker-ui affiche LB connecté + Ollama démarré + statut approuvé

---

## 5) Sécurité minimale
- [ ] credentials admin non hardcodés
- [ ] token workers non exposés en clair dans logs
- [ ] JWT secret présent et non vide
- [ ] rate-limit login actif

---

## 6) Go / No-Go

Critères Go:
- tous les points P0 ci-dessus validés
- aucun bug bloquant sur flux nominal

Décision:
- [ ] GO
- [ ] NO-GO

Commentaires:

