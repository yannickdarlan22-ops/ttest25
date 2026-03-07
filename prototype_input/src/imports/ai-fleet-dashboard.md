Design a dark mode production dashboard for an AI worker fleet management system called [nom de ton app]. This is a professional internal tool used by system administrators and operators, not end users. Inspired by Grafana, Datadog, and Kubernetes Dashboard. Use Material Design 3 with dense information layout.

TECH CONTEXT
The system manages distributed Ollama LLM servers (local AI inference). Workers are of two types: PRIMARY workers (Mac, LAN, fast) and SECONDARY workers (Windows/Linux, WAN via WireGuard VPN, slower, absorb traffic peaks). A Load Balancer dispatches text correction requests from a mobile app (iOS/Android) to workers based on a credit/priority system. Users of the mobile app have 3 tiers: FREE (daily credit limit, lowest priority), PREMIUM (higher credits, medium priority), VIP (highest priority, always routed to primary workers first).

COLOR PALETTE

Background: #0F1117
Surface cards: #1A1D27
Surface elevated: #22263A
Primary accent: #6C63FF
Healthy/running: #00C853
Warning: #FFB300
Critical: #FF3D00
Info: #2979FF
Text primary: #FFFFFF
Text secondary: #8B8FA8
Borders: #2E3248


SCREEN 1 — Fleet Overview (main dashboard)
Top bar: global system health indicator (ALL OK / DEGRADED / CRITICAL), active alerts count with pulse animation on CRITICAL, current date/time, admin avatar.
Alert banner (below top bar, visible only when alerts exist): scrolling horizontal list of active WARNING and CRITICAL alerts with level badge, worker name, message, and dismiss button.
Left sidebar navigation: Fleet Overview, Worker Detail, Load Balancer, Credits & Users, Alerts History, Playbook, Chaos Engineering (with lock icon), Settings.
Main content — 3 sections:
Section A — Load Balancer queues (top, full width): 3 queue pills side by side showing real-time request counts: VIP queue (gold color), PREMIUM queue (purple), FREE queue (grey). Each pill shows: nb requests waiting, avg wait time, nb requests/min. Below the pills: a compact routing table showing which request is going to which worker right now (request_id truncated, user tier badge, target worker name, estimated latency ms).
Section B — Worker grid (center, main area): cards in a responsive grid. Each Worker Card contains:

Header: worker name, platform icon (Apple / Windows / Linux), network badge (LAN / WAN), worker type badge (PRIMARY / SECONDARY), status indicator dot (animated pulse when running, static when down)
Row 1 metrics: CPU usage bar + %, RAM usage bar + available MB, GPU usage % + temperature °C (temperature colored: green <70°C, orange 70-85°C, red >85°C)
Row 2 Ollama: status badge (RUNNING / CRASHED / STARTING / DRAINING), active inferences / max parallel (ex: 3/5), tokens/sec, error rate %
Row 3 latency: p50 / p95 / p99 with tiny sparkline graph for last 5 minutes, latency to LB in ms
Row 4 models: chips showing loaded models in memory (with VRAM usage), greyed chips for models on disk only
Footer: current profile badge (BALANCED / PERFORMANCE / ECONOMY / MAINTENANCE), last heartbeat timestamp, quick action buttons: Restart, Drain, Detail →

Section C — Bottom stats bar (full width): total requests processed today, total tokens generated, global avg tokens/sec, global error rate, total active users by tier (FREE X / PREMIUM X / VIP X), system uptime.

SCREEN 2 — Worker Detail (click on a worker card)
Header: worker full identity (name, platform, OS version, agent version, Ollama version, IP local, IP public if WAN, WireGuard status), status badge, profile selector dropdown (BALANCED / PERFORMANCE / ECONOMY / MAINTENANCE).
Tab navigation: Metrics | Controls | Models | Latency | Playbook | Logs | Chaos
Tab Metrics:
Large real-time graphs (last 15 minutes, auto-scrolling):

CPU usage % + per-core breakdown + Ollama CPU %
RAM total / used / available + Ollama RAM + swap
GPU: usage % + temperature °C + VRAM used/total + power watts + clock MHz
Network: bytes in/out per sec + latency to LB + jitter + packet loss + WireGuard overhead if WAN
Disk: free/total + read/write MB/s + models disk usage
Ollama specific: tokens/sec (real-time), active inferences, error rate, total requests

Tab Controls:
Ollama process control section: big buttons START (green) / STOP (red) / RESTART (orange) / DRAIN (yellow) with confirmation dialog on STOP, RESTART, DRAIN. Each button shows current state (disabled if irrelevant).
Ollama parameters section (title: "Ollama Parameters — Live Tuning"):
For each parameter, a labeled slider with current value, min/max from playbook limits, and a reset-to-default button:

num_ctx: context size (ex: 512 → 8192)
num_gpu_layers: GPU layers (ex: 0 → 48)
num_thread: CPU threads (ex: 1 → 16)
num_batch: batch size (ex: 1 → 512)
num_parallel: max simultaneous requests (ex: 1 → 8)
Below sliders: "Apply Changes" button (primary) + "Reset All" button (secondary). Changes require confirmation dialog showing exactly what will change and the justification text field (mandatory).

Max concurrent requests: separate stepper input with current value and LB-defined ceiling shown.
Tab Models:
Two sections:

Loaded in memory: model name, size, VRAM used, inference count, last used timestamp, Unload button (with confirmation)
Available on disk: model name, size on disk, Pull to memory button, Delete from disk button (destructive, red, confirmation required)
At top: VRAM usage bar total (used / total) and RAM pressure indicator.

Tab Latency:
Full latency dashboard for this worker:

Time series graphs: first token latency p50/p95/p99 over last 1h
Per-token latency p50/p95/p99
Total request latency p50/p95/p99
Baseline comparison line on each graph (learned baseline shown as dashed line)
Network latency to LB over time + jitter
Anomaly markers on graphs (vertical red line when LATENCY_SPIKE was detected)
Summary table: current vs baseline vs best ever for each metric

Tab Playbook:
Two sub-sections:

Active rules on this worker: list of all rules with rule_id, description, symptom condition, action, current status (MONITORING / TRIGGERED / IN_COOLDOWN)
Execution history: table with columns: timestamp, rule_id, symptom values at trigger, action applied, result badge (SUCCESS green / ROLLBACK orange / ESCALATED red), metrics before vs after delta, duration ms. Sortable, filterable.

Tab Logs:
Terminal-style log viewer: dark background, monospace font, color-coded by level (DEBUG grey, INFO white, WARNING yellow, ERROR red). Auto-scroll toggle. Search/filter bar. Download logs button. Last 500 lines shown, with "load more" button.
Tab Chaos:
Warning banner at top: "Chaos Engineering — Actions on this tab directly impact production. All actions are logged." Requires secondary confirmation with typed worker name to unlock.
Actions available (each with description of impact, confirmation dialog, and real-time impact monitoring panel that appears after execution):

HEALTH CHECK (deep): triggers full diagnostic, shows results inline
KILL OLLAMA: SIGKILL on Ollama process, monitors auto-restart via circuit breaker
NETWORK THROTTLE: input kbps + duration seconds, shows latency impact in real time
SIMULATE LOAD: input concurrent requests + duration, shows tokens/sec and queue impact
FORCE REPORT: immediate full state dump, displayed inline as JSON collapsible tree


SCREEN 3 — Load Balancer
Three columns for the 3 priority queues (VIP / PREMIUM / FREE):
Each column shows: queue depth, avg wait time ms, requests/min graph, list of queued requests (request_id, user_tier, text length, queued_at, estimated_wait).
Below queues: Worker Scoring Table — for each active worker: worker name, type, current load score, latency score, temperature score, composite routing score (highlighted: best score = green, worst = red). The LB routing algorithm uses these scores.
Routing config panel: current routing rules displayed (VIP → PRIMARY first, PREMIUM → best score, FREE → secondary preferred), editable toggles and thresholds.

SCREEN 4 — Credits & Users
Top KPIs: total active users, FREE count, PREMIUM count, VIP count, total credits consumed today, total requests today.
Credits consumption chart: stacked area chart by tier over last 24h.
User management table: user_id (pseudonymized), tier badge, credits used today / daily limit, requests today, last active, status (ACTIVE / QUOTA_REACHED / SUSPENDED). Actions: Reset credits, Change tier, Suspend.
Tier configuration panel: for each tier (FREE / PREMIUM / VIP) show and allow editing of: daily credit limit, max tokens per request, max text length, priority queue assignment, allowed models.

SCREEN 5 — Alerts History
Filter bar: by level (INFO / WARNING / CRITICAL), by worker, by date range, by rule_id.
Timeline view: alerts displayed as a vertical timeline with level color, worker name, rule triggered if any, message, triggered_at, resolved_at, duration, resolution type (AUTO_CORRECTED / ESCALATED / MANUAL).
Active alerts panel on the right: currently unresolved alerts with acknowledge button.

SCREEN 6 — Playbook
Global playbook version + last updated + "Push to all workers" button.
Rules list: expandable cards per rule showing rule_id, description, symptom condition (human-readable: "GPU temperature > 85°C for 60s"), action ("Reduce num_gpu_layers by 2"), validation condition, timeout, rollback action, requires_lb_approval flag.
Global execution history: same table as Worker Detail Playbook tab but across all workers, with worker name column added.

SCREEN 7 — Chaos Engineering (global)
Same as worker chaos tab but with worker selector to target one or multiple workers simultaneously. Additional view: impact dashboard showing all affected workers side by side during a chaos session.

SCREEN 8 — Settings
Sections: mTLS certificates (expiry dates, rotate button), WireGuard config status per WAN worker, heartbeat interval config, alert thresholds global override, admin user management, audit log (all commands sent, by whom, when, result).

DESIGN SYSTEM COMPONENTS TO INCLUDE IN THE FIGMA FILE

WorkerCard (all states: healthy, degraded, critical, offline, draining, maintenance)
StatusDot (animated pulse green, static orange, static red, static grey)
MetricGauge (circular and linear variants)
LatencySparkline (mini p50/p95/p99 with baseline dashed line)
AlertBadge (INFO / WARNING / CRITICAL with pulse animation on CRITICAL)
QueuePill (VIP gold / PREMIUM purple / FREE grey with request count)
TierBadge (FREE / PREMIUM / VIP)
PlatformIcon (Apple / Windows / Linux)
NetworkBadge (LAN green / WAN orange)
WorkerTypeBadge (PRIMARY / SECONDARY)
ProfileBadge (BALANCED / PERFORMANCE / ECONOMY / MAINTENANCE)
CommandButton (normal / loading / success / error states + confirmation dialog)
ParamSlider (with min/max labels and reset button)
ConfirmationDialog (standard + destructive variant with typed confirmation)
LogViewer (terminal style)
RuleCard (expandable)
RuleResultBadge (SUCCESS / ROLLBACK / ESCALATED / SKIPPED)
ChaosWarningBanner