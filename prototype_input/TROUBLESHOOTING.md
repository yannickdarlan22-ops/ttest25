# Troubleshooting — AI Fleet Control

## 1) Le build worker échoue sur `failed to remove worker-ui.exe`

Cause: binaire en cours d'exécution/verrouillé.

Fix:
```powershell
Get-Process worker-ui -ErrorAction SilentlyContinue | Stop-Process -Force
```
Puis relancer `build-worker.bat`.

---

## 2) `cargo introuvable` alors qu'il est installé

Cause: PATH non propagé dans shell batch.

Fix:
- vérifier `%USERPROFILE%\.cargo\bin\cargo.exe`
- relancer terminal
- script `build-worker.bat` ajoute déjà `.cargo\bin` au PATH en début d'exécution

---

## 3) Worker visible mais métriques figées/à 0

Checks:
1. worker-agent tourne bien (`http://127.0.0.1:8091/status`)
2. LB reçoit les champs `cpu_usage`, `ram_pct`, `gpu_temp`
3. frontend mappe les bons champs (`src/app/data/liveApi.ts`)

---

## 4) Eject ne retire pas le worker de la vue

Checks:
1. endpoint backend `/api/workers/:id/eject` retourne `{ok:true}`
2. UI filtre les workers `ejected/rejected`
3. rafraîchir la vue après action

---

## 5) Worker UI affiche "Agent hors ligne"

Checks:
1. port 8091 libre + agent lancé
2. CORS autorisé côté worker-agent pour accès UI locale
3. config locale `%USERPROFILE%\.lb-worker\config.json` valide

---

## 6) Caractères bizarres dans console (Ã, Â, â€¦)

Cause: mismatch encodage UTF-8 / codepage terminal.

Fix:
```powershell
chcp 65001
```
Utiliser UTF-8 pour fichiers et consoles quand possible.

---

## 7) Git: erreurs `Could not stat .git/objects/...`

Cause: nettoyage concurrent (`prune/gc`) ou objets temporaires en cours.

Checks:
```powershell
git status
git log --oneline -n 1
git fsck --full
```
Si `status` clean + commit présent, dépôt utilisable.

---

## 8) Checklist support rapide

- [ ] LB up (`8090`)
- [ ] Worker agent up (`8091`)
- [ ] Ollama up (`11434`)
- [ ] Worker approved
- [ ] métriques visibles LB + worker-ui
- [ ] `/v1/chat/completions` répond
