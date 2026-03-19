# External Integrations

**Analysis Date:** 2026-03-19

## APIs & External Services

**Ollama Integration:**
- **Service:** Ollama (local inference server)
- **What it's used for:** AI model inference for worker inference requests
- **Connection:** TCP to `127.0.0.1:11434` (default Ollama port)
- **Implementation:** Direct HTTP requests from worker agent to Ollama server
- **Health check:** Worker agent verifies Ollama is running on startup
- **Models:** Dynamic - workers report loaded models via `ollama_models` JSON array
- **Inference tracking:** Load balancer tracks per-inference metrics (duration_ms, queue_ms, worker_ms, ollama_ms)

**Load Balancer Internal APIs:**
- **Admin API** - `http://127.0.0.1:8090/api/admin/*`
  - `/admin/status` - Check server initialization status
  - `/admin/setup` - Initial admin account setup
  - `/admin/login` - Admin authentication
  - `/admin/me` - Get current admin info
  - Auth: JWT Bearer token stored in localStorage

- **Worker API** - `http://127.0.0.1:8090/api/*`
  - `/api/workers` - List all registered workers
  - `/api/workers/{workerId}` - Get specific worker details
  - `/api/register` - Worker registration endpoint (called by worker agent)
  - `/api/heartbeat` - Worker health heartbeat (called every 4 seconds)
  - `/api/queues` - Get queue status by tier (vip, premium, free)
  - `/api/config` - Get load balancer configuration
  - Auth: X-Worker-Token header for worker authentication

- **Infrastructure endpoints:**
  - `/api/alerts` - Alert management
  - `/api/playbook-rules` - Automated response rules
  - `/api/api-users` - API user management (tier-based)
  - All protected by JWT authentication except health checks

## Data Storage

**Databases:**
- **SQLite 3 via node:sqlite** (built-in Node.js 22+)
  - Connection: `~/.lb-server/lb.db`
  - Client: node:sqlite DatabaseSync API
  - No ORM used - direct SQL with parameterized queries
  - WAL mode enabled for concurrent reads

**Database Tables:**
- `admin` - Administrator credentials and metadata
- `worker_tokens` - Pre-shared token credentials for worker authentication
- `workers` - Worker registrations with metrics (CPU, RAM, GPU, Ollama status)
- `api_users` - API client accounts with tier (vip/premium/free) and credit system
- `alerts` - System alerts and anomaly detection
- `playbook_rules` - Automated remediation rules for worker issues
- `inference_requests` - Request logs with latency breakdown (queue_ms, worker_ms, ollama_ms)

**File Storage:**
- Local filesystem only - no external storage
- Home directory: `~/.lb-server/` for server data
- Home directory: `~/.lb-worker/` for worker configuration
- Windows AppData: `%LOCALAPPDATA%/ai.nika.loadbalancer/` for desktop app runtime

**Caching:**
- In-memory worker state cache (updated via heartbeat)
- Queue state in-memory (tiers: vip, premium, free)
- No external cache service (Redis, Memcached)

## Authentication & Identity

**Admin Auth Provider:**
- **Custom implementation** - Password + JWT
- Credentials stored in SQLite `admin` table
- Password hashing: bcryptjs (12 rounds)
- Session storage: localStorage with key `lb_admin_session_jwt_v1`
- JWT expiry: 8 hours
- JWT secret: Generated on first startup, stored in `~/.lb-server/.jwt_secret` (mode 0o600)
- Invalid tokens trigger event: `lb_auth_invalid`

**Worker Auth:**
- **Pre-shared token** - Deterministic per worker
- Token format: 64-character hex string
- Token transmission: X-Worker-Token header on all requests
- Worker identity: SHA256(mac:hostname:token).slice(0,32)
- Tokens stored hashed in `worker_tokens` table
- Token validation on `/api/register` and `/api/heartbeat`

**API User Auth:**
- **API Key** - Tier-based access control
- Stored hashed in `api_users` table as `api_key_hash`
- Tiers: free, premium, vip
- Credit system: `credits_used`, `daily_limit`, `requests_today`
- Rate limiting: Daily request limits per tier via @fastify/rate-limit

## Monitoring & Observability

**Error Tracking:**
- Not detected - no external service integration
- Errors logged locally via console/file
- Alert system via `alerts` table for system anomalies

**Logs:**
- **Approach:** Console and in-memory logs
- Worker agent: Runtime logs stored in-memory (max 500 entries with timestamp/level/message)
- Load balancer: Standard stdout/stderr
- Desktop app: Tauri plugin-log for application logging

**Metrics Collected:**
- Worker metrics: CPU%, RAM%, GPU%, GPU temp, active_inferences, tokens_per_sec, latency_p50
- Queue metrics: per-tier count, avgWaitTime, requestsPerMin
- Request metrics: duration_ms, queue_ms, worker_ms, ollama_ms
- User metrics: requests_today, credits_used, last_request timestamp

## CI/CD & Deployment

**Hosting:**
- **Platform:** Windows (desktop executable)
- Tauri builds to native .exe for Windows 10+
- Components:
  - Main UI: Tauri-bundled React app
  - Backend: Node.js executable via pkg (@yao-pkg/pkg)
  - Worker: Standalone Node.js agent executable

**Deployment Process:**
- Build commands: `npm run build` (frontend), `npm run build-exe` (backend/worker)
- Bundles: Located in `./dist-exe/` directory
- Single-file executables for portability
- GZip compression enabled for .exe files

**CI Pipeline:**
- Not detected - builds are manual
- Build scripts: `build.bat` (Windows batch file orchestration)

## Network Architecture

**Inter-Process Communication:**
- **HTTP (Fastify server):** Load balancer <-> Worker agents
- **UDP broadcast:** Worker discovery via port 8888
- **TCP:** Load balancer <-> Ollama (11434)
- **HTTP:** Frontend UI <-> Load balancer API (127.0.0.1:8090)

**Security Headers:**
- @fastify/helmet enabled for HTTP security headers
- CORS configured via @fastify/cors
- Rate limiting via @fastify/rate-limit
- Content Security Policy: Disabled (csp: null in tauri.conf.json)

## Environment Configuration

**Required environment variables:**
- `LB_PORT` - Load balancer server port (default: 8090)

**Default configuration (hardcoded):**
- Ollama host: 127.0.0.1:11434
- UDP announce port: 8888
- Worker heartbeat: 4 seconds
- Worker offline threshold: 15 seconds
- JWT expiry: 8 hours
- Bcrypt rounds: 12
- Max queue size: 10,000
- Queue timeout: 30 seconds

**Secrets location:**
- JWT secret: `~/.lb-server/.jwt_secret` (file-based)
- All tokens hashed with bcryptjs before storage in SQLite

## Webhooks & Callbacks

**Incoming:**
- None detected

**Outgoing:**
- None detected - system is internal/local only

---

*Integration audit: 2026-03-19*
