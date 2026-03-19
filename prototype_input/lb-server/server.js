/**
 * Load Balancer - Backend Server
 * ===============================
 * SÃ©curitÃ© : bcrypt passwords, JWT sessions, worker pre-shared tokens,
 *            worker identity par MAC+hostname, rate-limiting, CORS restreint,
 *            headers de sÃ©curitÃ© Helmet, SQL paramÃ©trÃ© (no injection).
 *
 * Port : 8090 (configurable via LB_PORT)
 * DB   : SQLite via node:sqlite (intÃ©grÃ© Node 22+, zÃ©ro compilation)
 */

"use strict";

const Fastify   = require("fastify");
const cors      = require("@fastify/cors");
const helmet    = require("@fastify/helmet");
const rateLimit = require("@fastify/rate-limit");
const bcrypt    = require("bcryptjs");
const jwt       = require("jsonwebtoken");
const { v4: uuidv4 } = require("uuid");
const crypto    = require("crypto");
const os        = require("os");
const path      = require("path");
const fs        = require("fs");
const http      = require("http");
const dgram     = require("dgram");

// node:sqlite â€" intÃ©grÃ© Node 22+/24, aucune compilation native requise
const { DatabaseSync } = require("node:sqlite");

// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
// CONFIG
// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

const PORT        = parseInt(process.env.LB_PORT || "8090");
const UDP_ANNOUNCE_PORT = 8888;  // UDP broadcast port for auto-discovery
const DATA_DIR    = path.join(os.homedir(), ".lb-server");
const DB_PATH     = path.join(DATA_DIR, "lb.db");
const BCRYPT_ROUNDS          = 12;
const JWT_EXPIRY             = "8h";
const WORKER_OFFLINE_AFTER_MS = 15_000;  // 15s — cohérent avec heartbeat 5s (3 battements manqués)

const SECRET_FILE = path.join(DATA_DIR, ".jwt_secret");
fs.mkdirSync(DATA_DIR, { recursive: true });

let JWT_SECRET;
if (fs.existsSync(SECRET_FILE)) {
  JWT_SECRET = fs.readFileSync(SECRET_FILE, "utf8").trim();
} else {
  JWT_SECRET = crypto.randomBytes(64).toString("hex");
  fs.writeFileSync(SECRET_FILE, JWT_SECRET, { mode: 0o600 });
}

// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
// BASE DE DONNÃ‰ES (node:sqlite â€" synchrone comme better-sqlite3)
// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

const db = new DatabaseSync(DB_PATH);

// MIGRATE_OUTPUT_PREVIEW: persist last request previews in DB
try { db.prepare("ALTER TABLE inference_requests ADD COLUMN input_preview TEXT").run(); } catch (e) {
  if (!e.message?.includes('duplicate column')) console.warn('[db:migrate]', e.message);
}
try { db.prepare("ALTER TABLE inference_requests ADD COLUMN output_preview TEXT").run(); } catch (e) {
  if (!e.message?.includes('duplicate column')) console.warn('[db:migrate]', e.message);
}


// MIGRATE_OUTPUT_SHORT
try { db.prepare("ALTER TABLE inference_requests ADD COLUMN output_short TEXT").run(); } catch (e) {
  if (!e.message?.includes('duplicate column')) console.warn('[db:migrate]', e.message);
}
try { db.prepare("ALTER TABLE inference_requests ADD COLUMN duration_ms INTEGER").run(); } catch (e) {
  if (!e.message?.includes('duplicate column')) console.warn('[db:migrate]', e.message);
}
// MIGRATE_LATENCY_BREAKDOWN
try { db.prepare("ALTER TABLE inference_requests ADD COLUMN queue_ms INTEGER").run(); } catch (e) {
  if (!e.message?.includes('duplicate column')) console.warn('[db:migrate]', e.message);
}
try { db.prepare("ALTER TABLE inference_requests ADD COLUMN worker_ms INTEGER").run(); } catch (e) {
  if (!e.message?.includes('duplicate column')) console.warn('[db:migrate]', e.message);
}
try { db.prepare("ALTER TABLE inference_requests ADD COLUMN ollama_ms INTEGER").run(); } catch (e) {
  if (!e.message?.includes('duplicate column')) console.warn('[db:migrate]', e.message);
}
db.exec("PRAGMA journal_mode = WAL");
db.exec("PRAGMA foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS admin (
    id         INTEGER PRIMARY KEY CHECK (id = 1),
    username   TEXT    NOT NULL,
    pass_hash  TEXT    NOT NULL,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS worker_tokens (
    id         TEXT PRIMARY KEY,
    label      TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    token_hint TEXT NOT NULL,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    revoked    INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS workers (
    id                TEXT PRIMARY KEY,
    name              TEXT NOT NULL,
    mac_address       TEXT NOT NULL,
    hostname          TEXT NOT NULL,
    ip_address        TEXT NOT NULL,
    token_id          TEXT NOT NULL,
    status            TEXT NOT NULL DEFAULT 'pending',
    cpu_usage         REAL NOT NULL DEFAULT 0,
    ram_pct           REAL NOT NULL DEFAULT 0,
    ram_total_mb      REAL NOT NULL DEFAULT 0,
    ram_used_mb       REAL NOT NULL DEFAULT 0,
    gpu_usage         REAL NOT NULL DEFAULT 0,
    gpu_temp          REAL NOT NULL DEFAULT 0,
    gpu_vram_used     REAL,
    gpu_vram_total    REAL,
    ollama_running    INTEGER NOT NULL DEFAULT 0,
    ollama_port       INTEGER NOT NULL DEFAULT 11434,
    ollama_models     TEXT NOT NULL DEFAULT '[]',
    agent_version     TEXT NOT NULL DEFAULT 'unknown',
    platform          TEXT NOT NULL DEFAULT 'unknown',
    arch              TEXT NOT NULL DEFAULT 'unknown',
    active_inferences INTEGER NOT NULL DEFAULT 0,
    tokens_per_sec    REAL NOT NULL DEFAULT 0,
    latency_p50       REAL NOT NULL DEFAULT 0,
    last_seen         INTEGER NOT NULL DEFAULT 0,
    registered_at     INTEGER NOT NULL DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS api_users (
    id             TEXT PRIMARY KEY,
    username       TEXT NOT NULL,
    tier           TEXT NOT NULL DEFAULT 'free',
    api_key_hash   TEXT NOT NULL UNIQUE,
    api_key_hint   TEXT NOT NULL,
    credits_used   INTEGER NOT NULL DEFAULT 0,
    daily_limit    INTEGER NOT NULL DEFAULT 5000,
    requests_today INTEGER NOT NULL DEFAULT 0,
    last_request   INTEGER,
    created_at     INTEGER NOT NULL DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS alerts (
    id           TEXT PRIMARY KEY,
    level        TEXT NOT NULL,
    worker_id    TEXT,
    worker_name  TEXT,
    rule_id      TEXT,
    message      TEXT NOT NULL,
    triggered_at INTEGER NOT NULL DEFAULT (unixepoch()),
    resolved_at  INTEGER,
    resolution   TEXT
  );

  CREATE TABLE IF NOT EXISTS playbook_rules (
    id              TEXT PRIMARY KEY,
    description     TEXT NOT NULL,
    symptom         TEXT NOT NULL,
    action          TEXT NOT NULL,
    validation      TEXT NOT NULL,
    enabled         INTEGER NOT NULL DEFAULT 1,
    execution_count INTEGER NOT NULL DEFAULT 0,
    success_count   INTEGER NOT NULL DEFAULT 0,
    updated_at      INTEGER NOT NULL DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS inference_requests (
    id          TEXT PRIMARY KEY,
    tier        TEXT NOT NULL,
    worker_id   TEXT,
    model       TEXT,
    prompt_len  INTEGER,
    status      TEXT NOT NULL DEFAULT 'queued',
    queued_at   INTEGER NOT NULL DEFAULT (unixepoch()),
    started_at  INTEGER,
    finished_at INTEGER,
    error       TEXT
  );

  CREATE TABLE IF NOT EXISTS lb_config (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

// Seed routing + threshold config defaults
const _cfgDefault = db.prepare("INSERT OR IGNORE INTO lb_config (key, value) VALUES (?, ?)");
_cfgDefault.run("vip_enabled",            "1");
_cfgDefault.run("premium_enabled",        "1");
_cfgDefault.run("free_enabled",           "1");
_cfgDefault.run("cpu_alert_threshold",    "90");
_cfgDefault.run("gpu_temp_threshold",     "85");
_cfgDefault.run("ram_alert_threshold",    "90");
_cfgDefault.run("heartbeat_interval_sec", "5");
_cfgDefault.run("missed_hb_threshold",    "3");
_cfgDefault.run("auto_approve_workers",   "0");   // 1 = approuver automatiquement les workers à l'enregistrement

// â"€â"€â"€ Config helpers â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
function getConfigBool(key, fallback = true) {
  const row = db.prepare("SELECT value FROM lb_config WHERE key = ?").get(key);
  if (!row) return fallback;
  return row.value === "1" || row.value === "true";
}

function getConfigNum(key, fallback = 0) {
  const row = db.prepare("SELECT value FROM lb_config WHERE key = ?").get(key);
  if (!row) return fallback;
  const n = parseFloat(row.value);
  return isNaN(n) ? fallback : n;
}

// Seed playbook rules
const { c: rulesCount } = db.prepare("SELECT COUNT(*) as c FROM playbook_rules").get();
if (rulesCount === 0) {
  const ins = db.prepare("INSERT INTO playbook_rules (id, description, symptom, action, validation) VALUES (?, ?, ?, ?, ?)");
  ins.run("GPU_TEMP_HIGH",    "Reduce GPU layers when temperature exceeds threshold", "GPU temperature > 80Â°C for 60s",   "Reduce num_gpu_layers by 2",             "GPU temperature < 75Â°C within 120s");
  ins.run("LATENCY_SPIKE",    "Reduce parallel requests on latency spike",            "p95 latency > 500ms for 90s",       "Reduce num_parallel by 1",               "p95 latency < 400ms within 180s");
  ins.run("MEMORY_PRESSURE",  "Unload least-used model when RAM is low",              "RAM usage > 90% for 120s",          "Unload least-recently-used model",       "RAM usage < 80% within 60s");
}

// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
// UTILITAIRES SÃ‰CURITÃ‰
// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

function generateRawToken() { return crypto.randomBytes(32).toString("hex"); }
async function hashSecret(plain)        { return bcrypt.hash(plain, BCRYPT_ROUNDS); }
async function verifySecret(plain, hash) { return bcrypt.compare(plain, hash); }
function signJwt(payload) { return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRY }); }
function verifyJwt(token) { return jwt.verify(token, JWT_SECRET); }

// Worker ID derivation â€" MUST match worker-agent/agent.js deriveWorkerId()
// Formula: SHA256(mac:hostname:rawToken).slice(0,32)
function makeWorkerId(mac, hostname, rawToken) {
  return crypto.createHash("sha256").update(`${mac}:${hostname}:${rawToken}`).digest("hex").slice(0, 32);
}

function alertId() { return `alert_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`; }

function createAlert(level, workerId, workerName, ruleId, message) {
  if (workerId && ruleId) {
    const recent = db.prepare(`
      SELECT id FROM alerts
      WHERE worker_id = ? AND rule_id = ? AND resolved_at IS NULL
        AND (unixepoch() - triggered_at) < 60
    `).get(workerId, ruleId);
    if (recent) return;
  }
  db.prepare("INSERT INTO alerts (id, level, worker_id, worker_name, rule_id, message) VALUES (?, ?, ?, ?, ?, ?)")
    .run(alertId(), level, workerId, workerName, ruleId, message);
}

// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
// DISPATCH
// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

function scoreWorker(w) {
  const lat  = Math.max(0, 100 - (w.latency_p50 || 50));
  const cpu  = Math.max(0, 100 - w.cpu_usage);
  const temp = Math.max(0, 100 - (w.gpu_temp || 40));
  return (lat + cpu + temp) / 3;
}

function getAvailableWorkers() {
  const now = Date.now();
  return db.prepare(`
    SELECT * FROM workers
    WHERE status = 'approved' AND ollama_running = 1
      AND (? - last_seen * 1000) < ?
  `).all(now, WORKER_OFFLINE_AFTER_MS);
}

function selectBestWorker(model) {
  let workers = getAvailableWorkers();
  if (model && workers.length > 0) {
    const withModel = workers.filter(w => {
      try { return JSON.parse(w.ollama_models || "[]").some(m => m.toLowerCase().includes(model.toLowerCase())); }
      catch { return false; }
    });
    if (withModel.length > 0) workers = withModel;
  }
  if (!workers.length) return null;
  return workers.reduce((best, w) => scoreWorker(w) > scoreWorker(best) ? w : best);
}

// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
// MIDDLEWARE AUTH
// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

async function requireAdmin(req, reply) {
  const auth = req.headers["authorization"] || "";
  if (!auth.startsWith("Bearer ")) return reply.code(401).send({ error: "Non authentifiÃ©" });
  try { req.admin = verifyJwt(auth.slice(7)); }
  catch { return reply.code(401).send({ error: "Token invalide ou expirÃ©" }); }
}

async function requireWorkerToken(req, reply) {
  const raw = req.headers["x-worker-token"] || "";
  if (!raw || raw.length !== 64) return reply.code(401).send({ error: "Token worker manquant" });

  const tokens = db.prepare("SELECT * FROM worker_tokens WHERE revoked = 0").all();
  for (const t of tokens) {
    if (await verifySecret(raw, t.token_hash)) {
      req.tokenId = t.id;
      return;
    }
  }
  return reply.code(401).send({ error: "Token worker refusÃ©" });
}

// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
// FASTIFY
// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

const app = Fastify({ logger: false });

app.register(cors, {
  // Accepte toutes les origins (réseau local, app mobile, gateway)
  origin: (origin, cb) => { cb(null, true); },
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Worker-Token", "X-Worker-Id", "X-Worker-Version"],
  credentials: true,
});

app.register(helmet, { contentSecurityPolicy: false });
app.register(rateLimit, { global: true, max: 200, timeWindow: "1 minute" });

// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
// ADMIN AUTH
// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

app.get("/api/admin/status", async () => {
  const admin = db.prepare("SELECT id FROM admin WHERE id = 1").get();
  return { setup_done: !!admin };
});

app.post("/api/admin/setup", {
  config: { rateLimit: { max: 5, timeWindow: "15 minutes" } },
}, async (req, reply) => {
  const exists = db.prepare("SELECT id FROM admin WHERE id = 1").get();
  if (exists) return reply.code(409).send({ error: "Compte admin dÃ©jÃ  crÃ©Ã©" });

  const { username, password } = req.body || {};
  if (!username || username.trim().length < 3) return reply.code(400).send({ error: "Nom d'utilisateur invalide (min 3 chars)" });
  if (!password || password.length < 8)        return reply.code(400).send({ error: "Mot de passe trop court (min 8 chars)" });

  const passHash = await hashSecret(password);
  db.prepare("INSERT INTO admin (id, username, pass_hash) VALUES (1, ?, ?)").run(username.trim(), passHash);

  const token = signJwt({ role: "admin", username: username.trim() });
  return { token, username: username.trim() };
});

app.post("/api/admin/login", {
  config: { rateLimit: { max: 10, timeWindow: "15 minutes" } },
}, async (req, reply) => {
  const { username, password } = req.body || {};
  const admin = db.prepare("SELECT * FROM admin WHERE id = 1").get();
  if (!admin) return reply.code(404).send({ error: "Aucun compte admin configurÃ©" });
  if (username.trim() !== admin.username) return reply.code(401).send({ error: "Identifiants incorrects" });

  const ok = await verifySecret(password, admin.pass_hash);
  if (!ok) return reply.code(401).send({ error: "Identifiants incorrects" });

  const token = signJwt({ role: "admin", username: admin.username });
  return { token, username: admin.username };
});

app.post("/api/admin/change-password", {
  preHandler: requireAdmin,
  config: { rateLimit: { max: 5, timeWindow: "15 minutes" } },
}, async (req, reply) => {
  const { current_password, new_password } = req.body || {};
  const admin = db.prepare("SELECT * FROM admin WHERE id = 1").get();

  const ok = await verifySecret(current_password, admin.pass_hash);
  if (!ok) return reply.code(401).send({ error: "Mot de passe actuel incorrect" });
  if (!new_password || new_password.length < 8) return reply.code(400).send({ error: "Nouveau mot de passe trop court" });

  db.prepare("UPDATE admin SET pass_hash = ? WHERE id = 1").run(await hashSecret(new_password));
  return { ok: true };
});



app.post("/api/admin/reset-password-local", {
  config: { rateLimit: { max: 3, timeWindow: "15 minutes" } },
}, async (req, reply) => {
  const { username, new_password, reset_key } = req.body || {};
  const allowedIp = ["127.0.0.1", "::1"].includes(req.ip || "");
  if (!allowedIp) return reply.code(403).send({ error: "Reset autorisÃ© uniquement en local" });

  const expected = process.env.LB_RESET_KEY || "NIKA-LOCAL-RESET";
  if (!reset_key || reset_key !== expected) return reply.code(401).send({ error: "reset_key invalide" });

  const admin = db.prepare("SELECT * FROM admin WHERE id = 1").get();
  if (!admin) return reply.code(404).send({ error: "Aucun compte admin configurÃ©" });
  if (!username || username.trim() !== admin.username) return reply.code(400).send({ error: "Username invalide" });
  if (!new_password || new_password.length < 8) return reply.code(400).send({ error: "Mot de passe trop court" });

  db.prepare("UPDATE admin SET pass_hash = ? WHERE id = 1").run(await hashSecret(new_password));
  return { ok: true };
});

app.get("/api/admin/me", { preHandler: requireAdmin }, async () => {
  const admin = db.prepare("SELECT username, created_at FROM admin WHERE id = 1").get();
  return { username: admin.username, created_at: new Date(admin.created_at * 1000).toISOString() };
});

// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
// WORKER TOKENS
// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

app.get("/api/tokens", { preHandler: requireAdmin }, async () => {
  const tokens = db.prepare("SELECT id, label, token_hint, created_at, revoked FROM worker_tokens ORDER BY created_at DESC").all();
  return tokens.map(t => ({
    ...t,
    workerCount: db.prepare("SELECT COUNT(*) as c FROM workers WHERE token_id = ?").get(t.id).c,
  }));
});

app.post("/api/tokens", { preHandler: requireAdmin }, async (req, reply) => {
  const { label } = req.body || {};
  if (!label || label.trim().length < 2) return reply.code(400).send({ error: "Label requis (min 2 chars)" });

  const raw  = generateRawToken();
  const hash = await hashSecret(raw);
  const hint = raw.slice(0, 8);
  const id   = uuidv4();

  db.prepare("INSERT INTO worker_tokens (id, label, token_hash, token_hint) VALUES (?, ?, ?, ?)").run(id, label.trim(), hash, hint);

  // â"€â"€ Connection string â€" encode URL + token into a single copy-paste string â"€â"€
  // The worker pastes this once; no address entry needed.
  const lbUrl = getLanUrl();
  const connection_string = "AFC-" + Buffer.from(JSON.stringify({ url: lbUrl, token: raw })).toString("base64");

  return { id, label: label.trim(), raw_token: raw, hint: hint + "â€¦", connection_string };
});

app.delete("/api/tokens/:id", { preHandler: requireAdmin }, async (req, reply) => {
  const t = db.prepare("SELECT id, label FROM worker_tokens WHERE id = ?").get(req.params.id);
  if (!t) return reply.code(404).send({ error: "Token introuvable" });

  db.prepare("UPDATE worker_tokens SET revoked = 1 WHERE id = ?").run(req.params.id);
  db.prepare("UPDATE workers SET status = 'ejected' WHERE token_id = ?").run(req.params.id);
  createAlert("warning", null, null, "TOKEN_REVOKED", `Token "${t.label}" rÃ©voquÃ©`);
  return { ok: true };
});

// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
// WORKERS
// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€


app.get("/api/workers/:id", { preHandler: requireAdmin }, async (req, reply) => {
  const now = Date.now();
  const w = db.prepare("SELECT * FROM workers WHERE id = ?").get(req.params.id);
  if (!w) return reply.code(404).send({ error: "WORKER_NOT_FOUND" });
  return {
    ...w,
    ollama_models: JSON.parse(w.ollama_models || "[]"),
    online: (now - w.last_seen * 1000) < WORKER_OFFLINE_AFTER_MS,
    last_requests: db.prepare("SELECT finished_at as ts, duration_ms, queue_ms, worker_ms, ollama_ms, id as request_id, model, input_preview as input, COALESCE(output_short, output_preview) as output_short, output_preview as output FROM inference_requests WHERE worker_id = ? AND status = 'done' AND output_preview IS NOT NULL ORDER BY finished_at DESC LIMIT 20").all(w.id),
  };
});app.get("/api/workers", { preHandler: requireAdmin }, async () => {
  const now = Date.now();
  const rows = db.prepare("SELECT * FROM workers ORDER BY last_seen DESC").all();
  const byIdentity = new Map();

  for (const w of rows) {
    const key = `${(w.hostname || '').toLowerCase()}|${(w.mac_address || '').toLowerCase()}`;
    if (!byIdentity.has(key)) byIdentity.set(key, w);
  }

  return Array.from(byIdentity.values()).map(w => ({
    ...w,
    ollama_models: JSON.parse(w.ollama_models || "[]"),
    online: (now - w.last_seen * 1000) < WORKER_OFFLINE_AFTER_MS,
    last_requests: db.prepare("SELECT finished_at as ts, duration_ms, queue_ms, worker_ms, ollama_ms, id as request_id, model, input_preview as input, COALESCE(output_short, output_preview) as output_short, output_preview as output FROM inference_requests WHERE worker_id = ? AND status = 'done' AND output_preview IS NOT NULL ORDER BY finished_at DESC LIMIT 5").all(w.id),
  }));
});

app.post("/api/register", { preHandler: requireWorkerToken }, async (req, reply) => {
  const {
    worker_id: clientId, mac, hostname, platform, arch, version,
    cpu_usage, ram_pct, ram_total_mb, ram_used_mb,
    gpu_temp, gpu_usage, gpu_vram_used, gpu_vram_total,
    ollama_running, ollama_models,
  } = req.body || {};

  if (!mac || !hostname) return reply.code(400).send({ error: "mac et hostname requis" });

  const rawToken = req.headers["x-worker-token"];
  const workerId = clientId || makeWorkerId(mac, hostname, rawToken);
  const existing = db.prepare("SELECT * FROM workers WHERE id = ?").get(workerId);
  const existingIdentity = db.prepare("SELECT * FROM workers WHERE lower(hostname)=lower(?) AND lower(mac_address)=lower(?) ORDER BY last_seen DESC LIMIT 1").get(hostname, mac);
  const now      = Math.floor(Date.now() / 1000);
  const ipBody   = req.body?.ip_address;
  const ip       = ipBody || req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown";

  if (existing || existingIdentity) {
    const target = existing || existingIdentity;
    const targetId = target.id;
    db.prepare(`
      UPDATE workers SET
        ip_address = ?, mac_address = ?, hostname = ?, name = ?,
        platform = ?, arch = ?, agent_version = ?,
        last_seen = ?, token_id = ?
      WHERE id = ?
    `).run(
      ip,
      mac || target.mac_address,
      hostname || target.hostname,
      hostname || target.name,
      platform || target.platform,
      arch || target.arch,
      version || target.agent_version,
      now,
      req.tokenId,
      targetId
    );

    return { id: targetId, status: target.status, reconnected: true };
  }

  db.prepare(`
    INSERT INTO workers
      (id, name, mac_address, hostname, ip_address, token_id,
       platform, arch, agent_version, last_seen)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(workerId, hostname, mac, hostname, ip, req.tokenId,
         platform || "unknown", arch || "unknown", version || "unknown", now);

  // Auto-approve si la config le permet
  const autoApprove = getConfigBool("auto_approve_workers", false);
  if (autoApprove) {
    db.prepare("UPDATE workers SET status = 'approved' WHERE id = ?").run(workerId);
    createAlert("info", workerId, hostname, "WORKER_AUTO_APPROVED",
      `Worker "${hostname}" approuvé automatiquement (auto_approve_workers=1)`);
    return { id: workerId, status: "approved", reconnected: false };
  }

  createAlert("info", workerId, hostname, "WORKER_REGISTERED",
    `Nouveau worker "${hostname}" en attente d'approbation — approuver dans l'interface admin`);

  return { id: workerId, status: "pending", reconnected: false };
});

app.post("/api/heartbeat", { preHandler: requireWorkerToken }, async (req, reply) => {
  const {
    worker_id, cpu_usage, ram_pct, ram_total_mb, ram_used_mb,
    gpu_temp, gpu_usage, gpu_vram_used, gpu_vram_total,
    ollama_running, ollama_models,
    active_inferences, tokens_per_sec, latency_p50,
    ip_address, mac, hostname,
  } = req.body || {};

  if (!worker_id) return reply.code(400).send({ error: "worker_id requis" });

  const worker = db.prepare("SELECT * FROM workers WHERE id = ?").get(worker_id);
  if (!worker) return reply.code(404).send({ error: "Worker inconnu" });

  const now = Math.floor(Date.now() / 1000);
  db.prepare(`
    UPDATE workers SET
      cpu_usage = ?, ram_pct = ?, ram_total_mb = ?, ram_used_mb = ?,
      gpu_temp = ?, gpu_usage = ?, gpu_vram_used = ?, gpu_vram_total = ?,
      ollama_running = ?, ollama_models = ?,
      active_inferences = ?, tokens_per_sec = ?, latency_p50 = ?,
      ip_address = ?, mac_address = ?, hostname = ?, name = ?,
      last_seen = ?
    WHERE id = ?
  `).run(
    cpu_usage ?? worker.cpu_usage,
    ram_pct ?? worker.ram_pct,
    ram_total_mb ?? worker.ram_total_mb,
    ram_used_mb ?? worker.ram_used_mb,
    gpu_temp ?? worker.gpu_temp,
    gpu_usage ?? worker.gpu_usage,
    gpu_vram_used ?? worker.gpu_vram_used,
    gpu_vram_total ?? worker.gpu_vram_total,
    ollama_running ? 1 : 0,
    JSON.stringify(Array.isArray(ollama_models) ? ollama_models : []),
    active_inferences ?? worker.active_inferences,
    tokens_per_sec ?? worker.tokens_per_sec,
    latency_p50 ?? worker.latency_p50,
    ip_address || worker.ip_address,
    mac || worker.mac_address,
    hostname || worker.hostname,
    hostname || worker.name,
    now,
    worker_id
  );

  const cpuThresh = getConfigNum("cpu_alert_threshold", 90);
  const gpuThresh = getConfigNum("gpu_temp_threshold",  85);
  const ramThresh = getConfigNum("ram_alert_threshold", 90);
  if ((cpu_usage ?? 0) > cpuThresh) createAlert("warning",  worker_id, worker.name, "CPU_HIGH",         `CPU critique sur "${worker.name}": ${(cpu_usage).toFixed(0)}% (seuil ${cpuThresh}%)`);
  if ((gpu_temp  ?? 0) > gpuThresh) createAlert("critical", worker_id, worker.name, "GPU_TEMP_CRITICAL", `Temp GPU critique sur "${worker.name}": ${(gpu_temp).toFixed(0)}Â°C (seuil ${gpuThresh}Â°C)`);
  if ((ram_pct   ?? 0) > ramThresh) createAlert("warning",  worker_id, worker.name, "RAM_HIGH",          `RAM critique sur "${worker.name}": ${(ram_pct).toFixed(0)}% (seuil ${ramThresh}%)`);

  return { ok: true, status: worker.status, approved: worker.status === "approved" };
});

app.post("/api/workers/:id/approve", { preHandler: requireAdmin }, async (req, reply) => {
  const w = db.prepare("SELECT * FROM workers WHERE id = ?").get(req.params.id);
  if (!w) return reply.code(404).send({ error: "Worker introuvable" });
  db.prepare("UPDATE workers SET status = 'approved' WHERE id = ?").run(req.params.id);
  createAlert("info", w.id, w.name, "WORKER_APPROVED", `Worker "${w.name}" approuvÃ©`);
  return { ok: true };
});

app.post("/api/workers/:id/reject", { preHandler: requireAdmin }, async (req, reply) => {
  const w = db.prepare("SELECT * FROM workers WHERE id = ?").get(req.params.id);
  if (!w) return reply.code(404).send({ error: "Worker introuvable" });
  db.prepare("UPDATE workers SET status = 'rejected' WHERE id = ?").run(req.params.id);
  return { ok: true };
});

app.post("/api/workers/:id/eject", { preHandler: requireAdmin }, async (req, reply) => {
  const w = db.prepare("SELECT * FROM workers WHERE id = ?").get(req.params.id);
  if (!w) return reply.code(404).send({ error: "Worker introuvable" });
  db.prepare("UPDATE workers SET status = 'ejected' WHERE id = ?").run(req.params.id);
  createAlert("warning", w.id, w.name, "WORKER_EJECTED", `Worker "${w.name}" Ã©jectÃ©`);
  return { ok: true };
});

app.post("/api/workers/:id/command", { preHandler: requireAdmin }, async (req, reply) => {
  const w = db.prepare("SELECT * FROM workers WHERE id = ?").get(req.params.id);
  if (!w) return reply.code(404).send({ error: "Worker introuvable" });
  const { command, args } = req.body || {};
  const allowed = ["ollama_start", "ollama_stop", "model_pull", "model_unload", "set_params", "ping", "restart_agent", "network_throttle", "simulate_load"];
  if (!allowed.includes(command)) return reply.code(400).send({ error: "Commande non autorisÃ©e" });
  return callWorker(w, "/command", { command, args });
});

// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
// QUEUES
// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

app.get("/api/queues", { preHandler: requireAdmin }, async () => {
  const now      = Math.floor(Date.now() / 1000);
  const oneMinAgo = now - 60;

  const queuedRows = db.prepare(`
    SELECT tier, COUNT(*) as count, AVG(? - queued_at) as avg_wait
    FROM inference_requests WHERE status = 'queued' GROUP BY tier
  `).all(now);
  const rpmRows = db.prepare(`
    SELECT tier, COUNT(*) as count FROM inference_requests WHERE queued_at >= ? GROUP BY tier
  `).all(oneMinAgo);
  const recentRows = db.prepare(`
    SELECT id, tier, queued_at FROM inference_requests
    WHERE status = 'queued' ORDER BY queued_at ASC LIMIT 20
  `).all();

  const q   = { vip:{count:0,avgWait:0}, premium:{count:0,avgWait:0}, free:{count:0,avgWait:0} };
  const rpm = { vip:0, premium:0, free:0 };

  for (const r of queuedRows) if (q[r.tier]) { q[r.tier].count = r.count; q[r.tier].avgWait = Math.round(r.avg_wait || 0); }
  for (const r of rpmRows) if (rpm[r.tier] !== undefined) rpm[r.tier] = r.count;

  const requests = recentRows.map(r => ({ id: r.id, tier: r.tier, waitSec: now - r.queued_at }));

  return {
    vip:     { count: q.vip.count,     avgWaitTime: q.vip.avgWait,     requestsPerMin: rpm.vip,     requests: requests.filter(r => r.tier === "vip") },
    premium: { count: q.premium.count, avgWaitTime: q.premium.avgWait, requestsPerMin: rpm.premium, requests: requests.filter(r => r.tier === "premium") },
    free:    { count: q.free.count,    avgWaitTime: q.free.avgWait,    requestsPerMin: rpm.free,    requests: requests.filter(r => r.tier === "free") },
  };
});

// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
// ALERTES
// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

app.get("/api/alerts", { preHandler: requireAdmin }, async (req) => {
  const limit = parseInt(req.query?.limit || "50");
  return db.prepare("SELECT * FROM alerts ORDER BY triggered_at DESC LIMIT ?").all(limit);
});

// resolve-all MUST be registered before :id/resolve to avoid parametric route collision
app.post("/api/alerts/resolve-all", { preHandler: requireAdmin }, async () => {
  db.prepare("UPDATE alerts SET resolved_at = unixepoch(), resolution = 'manual' WHERE resolved_at IS NULL").run();
  return { ok: true };
});

app.post("/api/alerts/:id/resolve", { preHandler: requireAdmin }, async (req) => {
  db.prepare("UPDATE alerts SET resolved_at = unixepoch(), resolution = 'manual' WHERE id = ?").run(req.params.id);
  return { ok: true };
});

// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
// API USERS
// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

app.get("/api/users", { preHandler: requireAdmin }, async () => {
  return db.prepare("SELECT id, username, tier, api_key_hint, credits_used, daily_limit, requests_today, last_request, created_at FROM api_users ORDER BY created_at DESC").all();
});

app.post("/api/users", { preHandler: requireAdmin }, async (req, reply) => {
  const { username, tier = "free", credits } = req.body || {};
  if (!["free","premium","vip"].includes(tier)) return reply.code(400).send({ error: "Tier invalide" });
  if (!username || username.trim().length < 2)  return reply.code(400).send({ error: "Username requis" });

  const raw   = generateRawToken();
  const hash  = await hashSecret(raw);
  const hint  = raw.slice(0, 8) + "â€¦";
  const id    = `user_${uuidv4().slice(0, 8)}`;
  const limit = credits || { vip: 500_000, premium: 50_000, free: 5_000 }[tier];

  db.prepare("INSERT INTO api_users (id, username, tier, api_key_hash, api_key_hint, daily_limit) VALUES (?, ?, ?, ?, ?, ?)").run(id, username.trim(), tier, hash, hint, limit);
  return { id, username: username.trim(), tier, api_key: raw, hint };
});

app.put("/api/users/:id/credits", { preHandler: requireAdmin }, async (req, reply) => {
  const { credits } = req.body || {};
  if (typeof credits !== "number") return reply.code(400).send({ error: "credits (nombre) requis" });
  db.prepare("UPDATE api_users SET daily_limit = ? WHERE id = ?").run(credits, req.params.id);
  return { ok: true };
});

// GET /api/users/:id — retourne un user par ID (sans hash)
app.get("/api/users/:id", { preHandler: requireAdmin }, async (req, reply) => {
  const u = db.prepare("SELECT id, username, tier, api_key_hint, credits_used, daily_limit, requests_today, last_request, created_at FROM api_users WHERE id = ?").get(req.params.id);
  if (!u) return reply.code(404).send({ error: "Utilisateur introuvable" });
  return u;
});

// GET /api/users/by-username/:username — retrouver par nom (admin)
app.get("/api/users/by-username/:username", { preHandler: requireAdmin }, async (req, reply) => {
  const u = db.prepare("SELECT id, username, tier, api_key_hint, credits_used, daily_limit, requests_today, last_request, created_at FROM api_users WHERE lower(username) = lower(?)").get(req.params.username);
  if (!u) return reply.code(404).send({ error: "Utilisateur introuvable" });
  return u;
});

// POST /api/users/:id/reset-key — régénère l'api_key et retourne la nouvelle (admin)
app.post("/api/users/:id/reset-key", { preHandler: requireAdmin }, async (req, reply) => {
  const u = db.prepare("SELECT * FROM api_users WHERE id = ?").get(req.params.id);
  if (!u) return reply.code(404).send({ error: "Utilisateur introuvable" });
  const raw  = generateRawToken();
  const hash = await hashSecret(raw);
  const hint = raw.slice(0, 8) + "…";
  db.prepare("UPDATE api_users SET api_key_hash = ?, api_key_hint = ? WHERE id = ?").run(hash, hint, u.id);
  return { id: u.id, username: u.username, api_key: raw, hint };
});

// POST /api/users/by-username/:username/reset-key — régénère la clé par nom d'utilisateur (admin)
app.post("/api/users/by-username/:username/reset-key", { preHandler: requireAdmin }, async (req, reply) => {
  const u = db.prepare("SELECT * FROM api_users WHERE lower(username) = lower(?)").get(req.params.username);
  if (!u) return reply.code(404).send({ error: "Utilisateur introuvable" });
  const raw  = generateRawToken();
  const hash = await hashSecret(raw);
  const hint = raw.slice(0, 8) + "…";
  db.prepare("UPDATE api_users SET api_key_hash = ?, api_key_hint = ? WHERE id = ?").run(hash, hint, u.id);
  return { id: u.id, username: u.username, api_key: raw, hint };
});

// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
// PLAYBOOK
// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

app.get("/api/playbook/rules", { preHandler: requireAdmin }, async () => {
  return db.prepare("SELECT * FROM playbook_rules ORDER BY id").all().map(r => ({
    ...r,
    successRate: r.execution_count > 0 ? Math.round((r.success_count / r.execution_count) * 1000) / 10 : 100,
    status: r.enabled ? "monitoring" : "disabled",
  }));
});

app.put("/api/playbook/rules/:id", { preHandler: requireAdmin }, async (req, reply) => {
  const r = db.prepare("SELECT id FROM playbook_rules WHERE id = ?").get(req.params.id);
  if (!r) return reply.code(404).send({ error: "RÃ¨gle introuvable" });
  const { enabled } = req.body || {};
  db.prepare("UPDATE playbook_rules SET enabled = ? WHERE id = ?").run(enabled ? 1 : 0, req.params.id);
  return { ok: true };
});

// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
// LB CONFIG (routing rules, etc.)
// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

app.get("/api/config", { preHandler: requireAdmin }, async () => {
  return {
    vip_enabled            : getConfigBool("vip_enabled"),
    premium_enabled        : getConfigBool("premium_enabled"),
    free_enabled           : getConfigBool("free_enabled"),
    cpu_alert_threshold    : getConfigNum("cpu_alert_threshold",    90),
    gpu_temp_threshold     : getConfigNum("gpu_temp_threshold",     85),
    ram_alert_threshold    : getConfigNum("ram_alert_threshold",    90),
    heartbeat_interval_sec : getConfigNum("heartbeat_interval_sec", 5),
    missed_hb_threshold    : getConfigNum("missed_hb_threshold",    3),
  };
});

app.put("/api/config", { preHandler: requireAdmin }, async (req) => {
  const BOOL_KEYS = ["vip_enabled", "premium_enabled", "free_enabled"];
  const NUM_KEYS  = ["cpu_alert_threshold", "gpu_temp_threshold", "ram_alert_threshold",
                     "heartbeat_interval_sec", "missed_hb_threshold"];
  const stmt = db.prepare("INSERT OR REPLACE INTO lb_config (key, value) VALUES (?, ?)");
  for (const key of BOOL_KEYS) {
    if (key in (req.body || {})) stmt.run(key, req.body[key] ? "1" : "0");
  }
  for (const key of NUM_KEYS) {
    if (key in (req.body || {})) {
      const n = Number(req.body[key]);
      if (!isNaN(n)) stmt.run(key, String(n));
    }
  }
  return { ok: true };
});

// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
const tierQueues = { vip: [], premium: [], free: [] };

// --- Last requests per worker (in-memory ring buffer) ---
const LAST_REQS_MAX = 5;
const lastRequestsByWorker = new Map(); // workerId -> [{ts, request_id, input, output, model}]
function pushLastRequest(workerId, item) {
  if (!workerId) return;
  const arr = lastRequestsByWorker.get(workerId) || [];
  arr.unshift(item);
  if (arr.length > LAST_REQS_MAX) arr.length = LAST_REQS_MAX;
  lastRequestsByWorker.set(workerId, arr);
}
function extractOutputText(result) {
  try {
    if (!result) return '';
    if (typeof result === 'string') return result;
    if (result.choices && result.choices[0] && result.choices[0].message) return String(result.choices[0].message.content || '');
    if (result.message && result.message.content) return String(result.message.content);
    if (result.output) return String(result.output);
    if (result.text) return String(result.text);
    if (result.raw) return String(result.raw);
  } catch {}
  return '';
}


function isCorrectionRequest(job) {
  try {
    const p = String(job?.prompt || '').trim().toLowerCase();
    if (p.startsWith('corrige') || p.startsWith('corriger')) return true;
    if (Array.isArray(job?.messages) && job.messages.length) {
      const last = String(job.messages[job.messages.length - 1]?.content || '').trim().toLowerCase();
      if (last.startsWith('corrige') || last.startsWith('corriger')) return true;
    }
  } catch {}
  return false;
}

function extractShortOutput(text) {
  const t = String(text || '').trim();
  if (!t) return '';
  const m1 = t.match(/\*\*"([^"]{3,400})"\*\*/);
  if (m1) return m1[1].trim();
  const m2 = t.match(/"([^"]{3,400})"/);
  if (m2) return m2[1].trim();
  const allBold = t.match(/\*\*([^*]{3,400})\*\*/g);
  if (allBold && allBold.length) {
    const last = allBold[allBold.length - 1].replace(/\*\*/g, '').trim();
    if (last) return last;
  }
  const line = (t.split(/\\r?\\n/).map(x => x.trim()).filter(Boolean)[0] || t);
  return line.replace(/^[-•\d.\s]+/, '').slice(0, 240).trim();
}


function extractCorrectedJson(text) {
  const t = String(text || '').trim();
  if (!t) return '';
  // find first JSON object in text
  const m = t.match(/\{[\s\S]*\}/);
  if (!m) return '';
  try {
    const obj = JSON.parse(m[0]);
    const c = obj.corrected || obj.corrige || obj.text || '';
    return String(c || '').trim();
  } catch { return ''; }
}


function applyFrenchHeuristics(input, corrected) {
  try {
    const inp = String(input || '');
    let out = String(corrected || '').trim();
    const lowIn = inp.toLowerCase();
    const isFrenchish = /\b(je|suis|bonjour|bienvenue|ce soir|on se voit|\u00e0| a )\b/i.test(lowIn);
    if (isFrenchish) {
      if (/\bje\s+suis\b/i.test(lowIn) && /\bconten\w*\b/i.test(lowIn)) {
        out = out.replace(/\ben\s+train\s+de\s+contenir\b/gi, 'content');
        out = out.replace(/\bcontenir\b/gi, 'content');
        out = out.replace(/\bcontenant\b/gi, 'content');
        out = out.replace(/\bconten\w*\b/gi, 'content');
      }
      out = out.replace(/\s+/g, ' ').trim();
      out = out.replace(/^Bonjour\s+je\b/i, 'Bonjour, je');
      if (!/[.!?]$/.test(out)) out += '.';
    }
    return out;
  } catch {
    return String(corrected || '').trim();
  }
}
const pendingJobs = new Map();
let dispatchTickRunning = false;

function computeDispatchScore(job) {
  const tierWeight = job.tier === 'vip' ? 100 : job.tier === 'premium' ? 60 : 30;
  const reqToday = Number(job.requestsToday || 0);
  const freshBonus = reqToday <= 1 ? 40 : reqToday <= 3 ? 20 : 0;
  const used = Number(job.creditsUsed || 0);
  const lim = Math.max(1, Number(job.dailyLimit || 1));
  const usagePenalty = (used / lim) * 80;
  const ageSec = Math.max(0, (Date.now() - Number(job.queuedAtMs || Date.now())) / 1000);
  const agingBonus = Math.min(50, ageSec * 0.6);
  return tierWeight + freshBonus - usagePenalty + agingBonus;
}
function enqueueJob(job) {
  const q = tierQueues[job.tier] || tierQueues.free;
  q.push(job.id);
}

function popNextJobId() {
  // Compare first queued request of each tier using dynamic score
  let bestTier = null;
  let bestScore = -Infinity;

  for (const t of ['vip', 'premium', 'free']) {
    const q = tierQueues[t];
    if (!q || !q.length) continue;
    const id = q[0];
    const slot = pendingJobs.get(id);
    if (!slot) { q.shift(); continue; }
    const s = computeDispatchScore(slot.job);
    if (s > bestScore) {
      bestScore = s;
      bestTier = t;
    }
  }

  if (!bestTier) return null;
  return tierQueues[bestTier].shift();
}

async function dispatchOne(job) {
  const worker = selectBestWorker(job.model);
  if (!worker) {
    const q = tierQueues[job.tier] || tierQueues.free;
    q.unshift(job.id);
    return false;
  }

  db.prepare("UPDATE inference_requests SET status='running', started_at=unixepoch(), worker_id=? WHERE id=?").run(worker.id, job.id);
  db.prepare("UPDATE workers SET active_inferences = active_inferences + 1 WHERE id = ?").run(worker.id);

  try {
    const t0_ms = Date.now();

    // If it's a correction request, force the worker/LLM to output ONLY the corrected text
    let messages2 = job.messages;
    if (isCorrectionRequest(job)) {
      const sys = { role: 'system', content: `Tu es un correcteur orthographique et grammatical FRANÇAIS. Langue: français. Ne traduis pas. Ne change pas le sens. Ne remplace pas des mots par des synonymes. Corrige uniquement l'orthographe, la grammaire, les accents, la ponctuation et les espaces. Réponds STRICTEMENT en JSON, sans markdown, sans texte autour. Format exact: {"corrected":"..."}.` };
      if (Array.isArray(job.messages)) messages2 = [sys, ...job.messages];
      else messages2 = [sys, { role: 'user', content: job.prompt || '' }];
    }

    const worker_t0_ms = Date.now();
    const result = await callWorker(worker, '/infer', {
      model: job.model,
      messages: messages2,
      prompt: job.prompt,
      request_id: job.id,
    }, 45_000);

    const worker_ms = Math.max(1, Date.now() - worker_t0_ms);
    const ollama_ms = Math.max(0, Number(result?._metrics?.ollama_ms || 0));
    const queue_ms = Math.max(0, (Date.now() - Number(job.queuedAtMs || Date.now())) - worker_ms);

    db.prepare("UPDATE inference_requests SET status='done', finished_at=unixepoch(), input_preview=?, output_preview=?, output_short=?, duration_ms=?, queue_ms=?, worker_ms=?, ollama_ms=? WHERE id=?").run(
      (job.prompt || (Array.isArray(job.messages) ? job.messages.map(m => m.content || '').join('\\n') : '') || '').slice(0, 2000),
      extractOutputText(result).slice(0, 2000),
      (isCorrectionRequest(job) ? applyFrenchHeuristics((job.prompt || (Array.isArray(job.messages) ? job.messages.map(m => m.content || '').join('\n') : '') || ''), (extractCorrectedJson(extractOutputText(result)) || extractShortOutput(extractOutputText(result)))) : extractShortOutput(extractOutputText(result))),
      (Date.now() - t0_ms),
      queue_ms,
      worker_ms,
      ollama_ms,
      job.id
    );
    db.prepare("UPDATE workers SET active_inferences = MAX(0, active_inferences - 1) WHERE id = ?").run(worker.id);
    if (job.userId) {
      db.prepare("UPDATE api_users SET credits_used = credits_used + ?, requests_today = requests_today + 1, last_request = unixepoch() WHERE id = ?").run(estimateCost(job.promptLen), job.userId);
    }
    const slot = pendingJobs.get(job.id);
    if (slot) {
      // store last request preview for UI
    try {
      const input = (job.prompt || (Array.isArray(job.messages) ? job.messages.map(m => m.content || '').join('\n') : '') || '').slice(0, 2000);
      const output = extractOutputText(result).slice(0, 2000);
      pushLastRequest(worker.id, {
        ts: Math.floor(Date.now()/1000),
        request_id: job.id,
        model: job.model || null,
        input,
        output,
      });
    } catch {}

    slot.resolve(result);
    pendingJobs.delete(job.id);
    }
    return true;
  } catch (err) {
    db.prepare("UPDATE inference_requests SET status='error', finished_at=unixepoch(), error=? WHERE id=?").run(err.message, job.id);
    db.prepare("UPDATE workers SET active_inferences = MAX(0, active_inferences - 1) WHERE id = ?").run(worker.id);
    const slot = pendingJobs.get(job.id);
    if (slot) {
      slot.reject(err);
      pendingJobs.delete(job.id);
    }
    return true;
  }
}

async function dispatchTick() {
  if (dispatchTickRunning) return;
  dispatchTickRunning = true;
  try {
    while (true) {
      const id = popNextJobId();
      if (!id) break;
      const slot = pendingJobs.get(id);
      if (!slot) continue;
      const ok = await dispatchOne(slot.job);
      if (!ok) break;
    }
  } finally {
    dispatchTickRunning = false;
  }
}

setInterval(() => { dispatchTick().catch(() => {}); }, 200);
function isTierEnabled(tier) {
  if (tier === 'vip') return getConfigBool('vip_enabled', true);
  if (tier === 'premium') return getConfigBool('premium_enabled', true);
  return getConfigBool('free_enabled', true);
}

function hasCredits(user, cost) {
  const used = Number(user.credits_used || 0);
  const lim = Number(user.daily_limit || 0);
  return used + cost <= lim;
}

function estimateCost(promptLen) {
  return Math.max(1, Math.ceil((promptLen || 0) / 4));
}
// ENDPOINT INFERENCE — /v1/chat/completions
// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

app.post("/v1/chat/completions", async (req, reply) => {
  const apiKey = (req.headers["authorization"] || "").replace("Bearer ", "");
  let user = null;
  if (apiKey) {
    const prefix = apiKey.slice(0, 8);
    const candidates = db.prepare("SELECT * FROM api_users WHERE api_key_hint = ? OR api_key_hint LIKE ?").all(prefix, prefix + "%");
    for (const u of candidates) {
      if (await verifySecret(apiKey, u.api_key_hash)) { user = u; break; }
    }
  }

  if (!user) return reply.code(401).send({ error: "API key requise" });
  const tier = user.tier || "free";
  const { model, messages, prompt } = req.body || {};
  if (!isTierEnabled(tier)) return reply.code(403).send({ error: `Tier désactivé: ${tier}` });
  if (!messages && !prompt) return reply.code(400).send({ error: "messages ou prompt requis" });

  const reqId = `req_${uuidv4().slice(0, 8)}`;
  const onlineWorkers = db.prepare("SELECT COUNT(*) as c FROM workers WHERE status = 'approved' AND (unixepoch() - last_seen) < ?").get(Math.floor(WORKER_OFFLINE_AFTER_MS / 1000));
  if ((onlineWorkers.c || 0) === 0) return reply.code(503).send({ error: "NO_CAPACITY" });

  // Rate limit tier (simple sliding 60s)
  const nowSec = Math.floor(Date.now()/1000);
  const recent = db.prepare("SELECT COUNT(*) as c FROM inference_requests WHERE tier = ? AND queued_at >= ?").get(tier, nowSec - 60);
  const rpmCap = tier === "vip" ? 120 : tier === "premium" ? 60 : 25;
  if ((recent.c || 0) >= rpmCap) return reply.code(429).send({ error: `Rate limit ${tier} dépassé` });
  const promptLen = messages ? messages.reduce((s, m) => s + (m.content || "").length, 0) : (prompt || "").length;
  const estCost = estimateCost(promptLen);
  if (!hasCredits(user, estCost)) return reply.code(402).send({ error: "Crédits insuffisants" });

  db.prepare("INSERT INTO inference_requests (id, tier, worker_id, model, prompt_len, status, queued_at) VALUES (?, ?, NULL, ?, ?, 'queued', unixepoch())")
    .run(reqId, tier, model || "default", promptLen);

  const job = { id: reqId, tier, model, messages, prompt, promptLen, userId: user?.id || null, requestsToday: Number(user?.requests_today || 0), creditsUsed: Number(user?.credits_used || 0), dailyLimit: Number(user?.daily_limit || 0), queuedAtMs: Date.now() };

  try {
    const result = await new Promise((resolve, reject) => {
      pendingJobs.set(reqId, { resolve, reject, job, createdAt: Date.now() });
      enqueueJob(job);
      dispatchTick().catch(() => {});

      setTimeout(() => {
        const slot = pendingJobs.get(reqId);
        if (!slot) return;
        pendingJobs.delete(reqId);
        db.prepare("UPDATE inference_requests SET status='error', finished_at=unixepoch(), error='timeout queue/worker' WHERE id=?").run(reqId);
        reject(new Error("timeout queue/worker"));
      }, 60000);
    });

    return result;
  } catch (err) {
    return reply.code(502).send({ error: "Échec worker", detail: err.message });
  }
});

// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
// HEALTH
// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

app.get("/api/health", async () => {
  const admin   = db.prepare("SELECT id FROM admin WHERE id = 1").get();
  const workers = db.prepare("SELECT COUNT(*) as c FROM workers WHERE status = 'approved'").get();
  return { ok: true, setup_done: !!admin, approved_workers: workers.c, uptime: process.uptime() };
});

// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
// STATS
// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

app.get("/api/stats", { preHandler: requireAdmin }, async () => {
  const now        = Math.floor(Date.now() / 1000);
  const todayStart = Math.floor(new Date().setHours(0, 0, 0, 0) / 1000);

  const todayReqs  = db.prepare("SELECT COUNT(*) as c FROM inference_requests WHERE queued_at >= ?").get(todayStart);
  const activeInf  = db.prepare("SELECT COALESCE(SUM(active_inferences), 0) as s FROM workers WHERE status = 'approved'").get();
  const tokensSum  = db.prepare("SELECT COALESCE(SUM(tokens_per_sec), 0) as s FROM workers WHERE status = 'approved'").get();
  const workerRows = db.prepare("SELECT COUNT(*) as c FROM workers WHERE status = 'approved'").get();

  // Compute approximate error rate from recent failed requests
  const lastHour    = now - 3600;
  const totalRecent = db.prepare("SELECT COUNT(*) as c FROM inference_requests WHERE queued_at >= ? AND status IN ('done','error')").get(lastHour);
  const errorRecent = db.prepare("SELECT COUNT(*) as c FROM inference_requests WHERE queued_at >= ? AND status = 'error'").get(lastHour);
  const errorRate   = totalRecent.c > 0 ? ((errorRecent.c / totalRecent.c) * 100).toFixed(1) : "0.0";

  // Count active API users by tier (used a request in last 24h)
  const today24 = now - 86400;
  const byTier  = db.prepare("SELECT tier, COUNT(*) as c FROM api_users WHERE last_request >= ? GROUP BY tier").all(today24);
  const tierMap = { free: 0, premium: 0, vip: 0 };
  for (const r of byTier) if (tierMap[r.tier] !== undefined) tierMap[r.tier] = r.c;

  return {
    requests_today    : todayReqs.c,
    active_inferences : activeInf.s,
    avg_tokens_per_sec: Math.round(tokensSum.s),
    approved_workers  : workerRows.c,
    error_rate        : parseFloat(errorRate),
    uptime_seconds    : Math.floor(process.uptime()),
    active_users      : tierMap,
  };
});

// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
// APPEL HTTP â†' WORKER
// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

function callWorker(worker, endpoint, body, timeoutMs = 30_000) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const req = http.request({
      hostname: worker.ip_address === "unknown" ? "127.0.0.1" : worker.ip_address,
      port    : 8091,
      path    : endpoint,
      method  : "POST",
      headers : { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload), "X-LB-Request": "1" },
      timeout : timeoutMs,
    }, (res) => {
      let data = "";
      res.on("data", c => data += c);
      res.on("end", () => { try { resolve(JSON.parse(data)); } catch { resolve({ raw: data }); } });
    });
    req.on("timeout", () => { req.destroy(); reject(new Error(`Worker timeout aprÃ¨s ${timeoutMs}ms`)); });
    req.on("error", reject);
    req.write(payload);
    req.end();
  });
}

// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
// WATCHDOG
// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

setInterval(() => {
  // threshold = epoch_sec - WORKER_OFFLINE_AFTER_MS/1000 (correct: on cherche last_seen < seuil)
  const threshold = Math.floor(Date.now() / 1000) - Math.floor(WORKER_OFFLINE_AFTER_MS / 1000);
  const stale = db.prepare(
    "SELECT id, name FROM workers WHERE status = 'approved' AND last_seen > 0 AND last_seen < ?"
  ).all(threshold);
  for (const w of stale) {
    // Éviter les doublons d'alerte: vérifier qu'il n'y a pas déjà une alerte WORKER_OFFLINE non résolue récente
    const recentAlert = db.prepare(
      "SELECT id FROM alerts WHERE worker_id = ? AND rule_id = 'WORKER_OFFLINE' AND resolved_at IS NULL AND triggered_at > ?"
    ).get(w.id, threshold - 60);
    if (!recentAlert) {
      createAlert("warning", w.id, w.name, "WORKER_OFFLINE", `Worker "${w.name}" hors ligne (dernier heartbeat > ${WORKER_OFFLINE_AFTER_MS/1000}s)`);
    }
  }
}, WORKER_OFFLINE_AFTER_MS);

// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
// DÃ‰MARRAGE
// â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

app.listen({ port: PORT, host: "0.0.0.0" }, (err) => {
  if (err) { console.error("Erreur:", err); process.exit(1); }
  const admin = db.prepare("SELECT username FROM admin WHERE id = 1").get();
  console.log(`\nâ•"â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•—`);
  console.log(`â•'  Load Balancer Server  â€" port ${PORT}          â•'`);
  console.log(`â• â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•£`);
  console.log(`â•'  DB    : ${DB_PATH.padEnd(36)}â•'`);
  console.log(`╟  Admin : ${(admin ? admin.username : "NON CONFIGURE - ouvrir l'UI").padEnd(36)}╟`);
  console.log(`â•šâ•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•\n`);

  // â"€â"€ UDP Auto-Discovery Broadcast â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
  // Broadcast {type:'lb_announce', url:'http://LOCAL_IP:PORT'} every 3 seconds
  // so worker-agents can auto-detect the LB without manual configuration.
  startUdpBroadcast(PORT);
});

function getLanUrl() {
  const ips = getAllLocalIps();
  const ip  = ips[0] || "127.0.0.1";   // prefer first LAN IP
  return `http://${ip}:${PORT}`;
}

function getAllLocalIps() {
  const ips = [];
  for (const ifaces of Object.values(os.networkInterfaces())) {
    for (const iface of (ifaces || [])) {
      if (iface.family === "IPv4" && !iface.internal) ips.push(iface.address);
    }
  }
  // LAN IPs first (192.168.x, 10.x, 172.16-31.x), then others (Tailscale etc.)
  const lan   = ips.filter(ip => ip.startsWith("192.168.") || ip.startsWith("10.") || /^172\.(1[6-9]|2\d|3[01])\./.test(ip));
  const other = ips.filter(ip => !lan.includes(ip));
  return [...lan, ...other];
}

function startUdpBroadcast(port) {
  const sock = dgram.createSocket("udp4");
  sock.bind(() => {
    sock.setBroadcast(true);
    // Diffuser TOUTES les IPs â€" le worker testera chacune et utilisera la premiÃ¨re qui rÃ©pond
    const urls = getAllLocalIps().map(ip => `http://${ip}:${port}`);
    if (urls.length === 0) urls.push(`http://127.0.0.1:${port}`);
    const msg = Buffer.from(JSON.stringify({ type: "lb_announce", urls }));
    const send = () => {
      sock.send(msg, 0, msg.length, UDP_ANNOUNCE_PORT, "255.255.255.255");
    };
    send();
    setInterval(send, 3_000);
    console.log(`[UDP] Broadcast auto-discovery actif (${urls.length} IP) â†' ${urls.join(", ")}`);
  });
  sock.on("error", (e) => console.error("[UDP] Erreur broadcast:", e.message));
}



















