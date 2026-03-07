# RUNBOOK — Exploitation quotidienne

## 1) Health check rapide

## LB
```powershell
Invoke-RestMethod http://127.0.0.1:8090/api/health
```

## Worker local
```powershell
Invoke-RestMethod http://127.0.0.1:8091/status
```

Vérifier:
- registered = true
- approved = true
- ollama_running = true
- cpu/ram/gpu non nulles (selon machine)

---

## 2) Opérations courantes

## 2.1 Ajouter un worker
1. Créer token dans LB UI
2. Lancer worker-agent
3. Coller token
4. Approve dans LB

## 2.2 Éjecter un worker
- action `Eject` dans LB UI
- vérifier retrait du pool actif

## 2.3 Redémarrer Ollama depuis worker-ui
- bouton Arrêter / Démarrer
- valider statut + modèles

---

## 3) Incidents fréquents

## Incident A — Worker hors ligne
Symptôme: worker-ui "Agent hors ligne"
Actions:
1. vérifier process agent
2. vérifier port 8091
3. relancer agent
4. vérifier config `%USERPROFILE%\\.lb-worker\\config.json`

## Incident B — Build bloqué sur worker-ui.exe
Actions:
1. tuer process worker-ui
2. relancer `build-worker.bat`

## Incident C — Metrics figées
Actions:
1. vérifier `/status` worker-agent
2. vérifier mapping `liveApi.ts`
3. refresh UI LB

---

## 4) Niveaux de sévérité

- **SEV1**: service down / plus de routage
- **SEV2**: routage dégradé ou actions admin critiques KO
- **SEV3**: bug UI non bloquant
- **SEV4**: docs/outillage

---

## 5) Escalade

Pour incident SEV1/SEV2:
- capturer logs
- figer état (version/commit)
- déclencher rollback si SLA impacté
- ouvrir post-mortem

