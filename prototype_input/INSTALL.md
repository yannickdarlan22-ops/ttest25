# AI Fleet Control — Installation

## Prérequis
- Node.js 18+ (pour lb-server et worker-agent)
- npm 9+

---

## 1. Load Balancer Server (`lb-server`)

```bash
cd lb-server
npm install
node server.js
```

Le serveur démarre sur **http://127.0.0.1:8090**
La base de données SQLite est créée automatiquement dans `~/.lb-server/db.sqlite`
Le secret JWT est généré automatiquement dans `~/.lb-server/.jwt_secret`

### Premier démarrage
1. Ouvre l'interface Tauri / frontend
2. Clique **"Créer le compte admin"** (first-run)
3. Entre username + mot de passe (min 3/5 de robustesse)
4. Tu es connecté avec un JWT valide 8h

---

## 2. Worker Agent (`worker-agent`)

Le worker-agent **n'a pas de dépendances npm** — il utilise uniquement les modules Node.js intégrés (`http`, `os`, `crypto`, etc.).

```bash
cd worker-agent
node agent.js
```

### Premier démarrage (wizard interactif)
```
Load Balancer URL: http://192.168.1.10:8090
Worker token     : <coller le token généré dans Settings → Worker Tokens>
```

La config est sauvegardée dans `~/.lb-worker/config.json` (permissions 600).

### Ports utilisés
| Port | Usage |
|------|-------|
| 8090 | Load Balancer HTTP API + Dashboard |
| 8091 | Worker Agent (inference + commands) |
| 11434 | Ollama (local, géré par le worker) |

---

## 3. Compiler en .exe (Windows)

### lb-server
```bash
cd lb-server
npm install -g @yao-pkg/pkg
npm run build-exe
# → ../dist-exe/Load-Balancer-Server.exe
```

### worker-agent
```bash
cd worker-agent
npx @yao-pkg/pkg agent.js --target node18-win-x64 --output ../dist-exe/Worker-Agent.exe --compress GZip
# → ../dist-exe/Worker-Agent.exe
```

---

## 4. Flux complet

```
[Client API]
    │
    ▼ POST http://lb:8090/v1/chat/completions
[lb-server]
    │  JWT auth pour admin
    │  Token auth (X-Worker-Token) pour workers
    │
    ▼ POST http://worker-ip:8091/infer
[worker-agent]
    │
    ▼ POST http://127.0.0.1:11434/api/chat
[Ollama]
    │
    ▼ streaming response
```

---

## 5. Sécurité

| Couche | Mécanisme |
|--------|-----------|
| Admin UI | JWT HS256 (8h), bcrypt cost 12 |
| Worker auth | Pre-shared token 64-char hex, stocké en bcrypt |
| Worker ID | SHA256(mac:hostname:token) — déterministe, anti-usurpation |
| Rate limiting | 5 tentatives / 15 min sur `/api/admin/login` |
| Headers | Helmet (HSTS, XSS, CSP, nosniff) |
| CORS | Restreint aux origines Tauri (`tauri://localhost`) |
