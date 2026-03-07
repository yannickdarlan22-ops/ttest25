Résumé complet du système — Vision UX/Design
Ce qu'on construit
Une interface de supervision et de contrôle d'une flotte de workers IA distribués. C'est un outil pro/technique utilisé par toi et ton équipe, pas par les utilisateurs finaux de l'app mobile.

Les utilisateurs de cette interface
Administrateur système — vision globale de la flotte, contrôle total
Opérateur — surveillance quotidienne, réponse aux alertes
Développeur — chaos engineering, debug, logs

Ce que l'interface doit permettre de faire
Vue flotte globale

Voir tous les workers en temps réel (principaux Mac LAN + secondaires Win/Linux WAN)
État de chaque worker d'un coup d'œil (healthy / degraded / down)
Charge globale du système
File d'attente par tier (VIP / Premium / Gratuit) avec nb de requêtes en attente
Crédits consommés en temps réel

Vue détaillée d'un worker

Métriques temps réel : CPU, RAM, GPU (usage + température + VRAM)
État Ollama (running / crashed / starting...)
Modèles chargés en mémoire vs disponibles sur disk
Latences : p50 / p95 / p99 sur 1m / 5m / 15m
tokens/s en temps réel
Paramètres Ollama actuels (num_ctx, num_gpu_layers, num_parallel, num_batch, num_thread)
Logs Ollama en temps réel
Historique des règles playbook exécutées
Réseau : latence vers LB, jitter, packet loss, statut WireGuard

Contrôle d'un worker

Start / Stop / Restart Ollama
Changer de profil (Balanced / Performance / Economy / Maintenance)
Modifier les paramètres Ollama manuellement
Pull / Unload un modèle
Drain / Pause / Resume
Envoyer des commandes chaos engineering (section séparée, protégée)

Load Balancer

Visualiser les 3 files de priorité (VIP / Premium / Gratuit)
Routing actuel : quelle requête va sur quel worker
Score de chaque worker (latence estimée + charge)
Modifier les règles de routing à chaud

Système de crédits & users

Dashboard crédits : consommation par tier en temps réel
Nb d'utilisateurs actifs par tier
Reset crédits manuellement pour un user
Quotas par tier configurables

Alertes

Feed d'alertes en temps réel (INFO / WARNING / CRITICAL)
Alertes actives en haut de l'écran
Historique des alertes
Acquitter une alerte

Playbook

Visualiser les règles actives
Voir l'historique d'exécution des règles (succès / rollback / escalade)
Pousser un nouveau playbook sur un ou plusieurs workers

Chaos Engineering (section dédiée, accès restreint)

Kill Ollama sur un worker
Simuler une charge
Throttle réseau
Health check complet
Visualiser l'impact en temps réel pendant le chaos


Principes UX à respecter
Densité d'information — c'est un outil pro, pas grand public. On peut afficher beaucoup d'info sans noyer l'utilisateur. Inspiration : Grafana, Datadog, K8s Dashboard.
Temps réel avant tout — les métriques doivent se sentir vivantes. Graphiques qui scrollent, valeurs qui changent, badges de statut animés.
Hiérarchie des alertes visible — les états CRITICAL doivent sauter aux yeux immédiatement sans que l'opérateur ait à chercher.
Actions destructrices protégées — toute commande chaos ou action irréversible (Kill, Shutdown) doit demander une confirmation explicite avec description de l'impact.
Navigation — dashboard global → clic sur un worker → vue détaillée. Pas de navigation profonde, tout accessible en 2 clics max.

Structure des écrans suggérée pour Figma
1. Dashboard Flotte          → vue d'ensemble tous workers + alertes + queues
2. Worker Detail             → métriques + contrôles + logs d'un worker
3. Load Balancer             → files de priorité + routing + scores
4. Crédits & Users           → quotas + consommation + gestion users
5. Alertes                   → feed temps réel + historique
6. Playbook                  → règles + historique exécution
7. Chaos Engineering         → commandes + impact temps réel
8. Settings                  → config globale, certificats, playbook global

Style Material Design recommandé
Thème — Dark mode par défaut (outil de supervision, souvent utilisé en salle serveur ou la nuit). Light mode optionnel.
Palette —

Background : #0F1117 (quasi noir)
Surface : #1A1D27
Primary : #6C63FF (violet Anthropic-ish)
Success/healthy : #00C853
Warning : #FFB300
Critical : #FF3D00
Text primaire : #FFFFFF
Text secondaire : #8B8FA8

Composants clés à designer —

Worker Card (état condensé pour la vue flotte)
Metric Gauge (CPU/GPU/RAM circulaire ou linéaire)
Latency Sparkline (mini graphe p50/p95/p99)
Alert Badge (INFO / WARNING / CRITICAL avec animation pulse sur CRITICAL)
Queue Pill (nb requêtes VIP/Premium/Gratuit)
Command Button (avec état loading + confirmation pour actions destructrices)
Params Editor (sliders pour num_ctx, num_gpu_layers etc. avec min/max affichés)
Log Viewer (terminal-style, scroll automatique)