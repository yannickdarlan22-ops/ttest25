# Plan de suite — Release 2

## Objectif
Passer de prototype fonctionnel à version stabilisée exploitable en pré-prod.

## P0 — Stabilisation (must-have)
- [ ] Nettoyer scripts temporaires `tmp_*` (garder uniquement scripts utiles documentés)
- [ ] Ajouter tests smoke API (auth, workers, health)
- [ ] Ajouter tests e2e critiques (approve/eject/metrics)
- [ ] Uniformiser encodage UTF-8 + messages FR cohérents

## P1 — Qualité & DX
- [ ] CI Git (build + tests + lint)
- [ ] Réduire taille bundle frontend (code splitting)
- [ ] Ajouter logs structurés (niveau, corrélation requête)
- [ ] RUNBOOK opérationnel complet

## P2 — Prod-readiness
- [ ] Sauvegarde/restauration SQLite automatisée
- [ ] Hardening sécurité (rotation secrets, politique CORS env)
- [ ] Audit trail admin (approve/reject/eject/token actions)
- [ ] Monitoring simple (santé workers + alerting)

## P3 — Produit / UX
- [ ] Onboarding worker plus guidé (wizard assisté + validation immédiate)
- [ ] Health panel unifié (LB, worker, Ollama)
- [ ] États stale/offline mieux expliqués en UI

## Critères d'acceptation Release 2
- [ ] 0 bug bloquant sur flux nominal
- [ ] build release reproductible sur machine clean
- [ ] doc opérationnelle complète
- [ ] couverture tests minimale validée
