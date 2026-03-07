# ROLLBACK — Procédure standard

## 1) Quand rollback?
Déclencher rollback si:
- indisponibilité service LB
- corruption routing (requêtes non routées)
- worker-ui/agent inutilisable en prod
- bug critique sécurité

---

## 2) Préparation
- Identifier la dernière version stable (commit/tag)
- Sauvegarder état actuel (logs + DB + artefacts)
- Informer les utilisateurs (fenêtre de rollback)

---

## 3) Rollback applicatif

## 3.1 Load Balancer code
```powershell
git checkout <stable_commit_or_tag>
```
Redémarrer LB:
```powershell
cd lb-server
node server.js
```

## 3.2 Worker UI package
Réinstaller le MSI/EXE stable précédent sur les postes workers.

## 3.3 Worker agent
Redéployer `worker-agent.exe` stable précédent.

---

## 4) Rollback base SQLite (si nécessaire)
DB: `%USERPROFILE%\.lb-server\db.sqlite`

Procédure:
1. stop LB
2. backup DB actuelle
3. restaurer snapshot DB stable
4. restart LB

---

## 5) Validation post-rollback
- [ ] login admin OK
- [ ] workers visibles
- [ ] approvals cohérents
- [ ] `/v1/chat/completions` opérationnel
- [ ] alertes critiques disparues

---

## 6) Post-mortem obligatoire
- root cause
- impact
- timeline
- actions préventives
- owner + deadline

