const API = "http://127.0.0.1:8090/api";
const KEY_SESSION = "lb_admin_session_jwt_v1";

type ApiState = "ok" | "auth" | "down";
let _apiState: ApiState = "ok";
export function getApiStateSnapshot(): ApiState { return _apiState; }
export class ApiError extends Error {
  status: number;
  data: any;
  constructor(status: number, message: string, data?: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export type LbConfig = {
  tier_weights: { vip: number; premium: number; free: number };
  sla_targets: { p50: number; p95: number; p99: number };
  max_queue_size: number;
  queue_timeout_sec: number;
  max_retries: number;
  circuit_breaker_threshold: number;
  health_check_interval_sec: number;
  auto_scale_enabled: boolean;
};

export const EMPTY_QUEUE_DATA = {
  vip: { count: 0, avgWaitTime: 0, requestsPerMin: 0, requests: [] },
  premium: { count: 0, avgWaitTime: 0, requestsPerMin: 0, requests: [] },
  free: { count: 0, avgWaitTime: 0, requestsPerMin: 0, requests: [] },
};

export const EMPTY_WORKERS: any[] = [];
export const EMPTY_ALERTS: any[] = [];
export const EMPTY_USERS: any[] = [];
export const EMPTY_PLAYBOOK_RULES: any[] = [];

export const EMPTY_LB_CONFIG: LbConfig = {
  tier_weights: { vip: 10, premium: 5, free: 1 },
  sla_targets: { p50: 200, p95: 500, p99: 1000 },
  max_queue_size: 10000,
  queue_timeout_sec: 30,
  max_retries: 3,
  circuit_breaker_threshold: 5,
  health_check_interval_sec: 5,
  auto_scale_enabled: true,
};

export const EMPTY_STATS = {
  requests_today: 0,
  active_inferences: 0,
  avg_tokens_per_sec: 0,
  error_rate: 0,
  active_users: { vip: 0, premium: 0, free: 0 },
  uptime_seconds: 0,
};

function authHeaders() {
  const token = localStorage.getItem(KEY_SESSION) || "";
  return token ? { Authorization: `Bearer ${token}` } : {};
}


export function logoutAdmin() {
  localStorage.removeItem(KEY_SESSION);
  window.dispatchEvent(new Event("lb_auth_invalid"));
}

async function getJson(url: string) {
  try {
    const r = await fetch(url, { headers: { ...authHeaders() } });
    if (!r.ok) {
      if (r.status === 401 || r.status === 403) {
        _apiState = "auth";
        localStorage.removeItem(KEY_SESSION);
        window.dispatchEvent(new Event("lb_auth_invalid"));
      } else {
        _apiState = "down";
      }
      throw new ApiError(r.status, `HTTP ${r.status}`);
    }
    _apiState = "ok";
    return r.json();
  } catch (e) {
    if (_apiState !== "auth") _apiState = "down";
    throw e;
  }
}

function normalizeStats(s: any) {
  if (!s || typeof s !== "object") return EMPTY_STATS;
  return {
    requests_today: Number(s.requests_today ?? s.requestsToday ?? 0),
    active_inferences: Number(s.active_inferences ?? s.activeInferences ?? 0),
    avg_tokens_per_sec: Number(s.avg_tokens_per_sec ?? s.avgTokensPerSec ?? 0),
    error_rate: Number(s.error_rate ?? s.errorRate ?? 0),
    active_users: {
      vip: Number(s.active_users?.vip ?? s.activeUsers?.vip ?? 0),
      premium: Number(s.active_users?.premium ?? s.activeUsers?.premium ?? 0),
      free: Number(s.active_users?.free ?? s.activeUsers?.free ?? 0),
    },
    uptime_seconds: Number(s.uptime_seconds ?? s.uptimeSec ?? 0),
  };
}

function normalizeStatus(s: string) {
  const v = (s || "").toLowerCase();
  if (v === "approved" || v === "running") return "running";
  if (v === "pending") return "starting";
  if (v === "ejected" || v === "rejected" || v === "offline") return "offline";
  if (v === "draining") return "draining";
  if (v === "crashed") return "crashed";
  return "starting";
}

function normalizeWorker(w: any) {
  const cpu = Number(w.cpu_usage ?? w.cpu ?? w.metrics?.cpu ?? 0);
  const ram = Number(w.ram_pct ?? w.ram ?? w.metrics?.ram ?? 0);
  const gpu = Number(w.gpu_usage ?? w.gpu ?? w.metrics?.gpu ?? 0);
  const gpuTemp = Number(w.gpu_temp ?? 0);
  const activeInferences = Number(w.active_inferences ?? 0);
  const tokensPerSec = Number(w.tokens_per_sec ?? 0);
  const latencyP50 = Number(w.latency_p50 ?? 0);

  const lastReqs = Array.isArray(w.last_requests) ? w.last_requests : [];
  const durations = lastReqs.map(r => Number(r?.duration_ms || 0)).filter(x => x > 0).sort((a,b)=>a-b);
  const p50d = durations.length ? durations[Math.floor((durations.length-1)*0.50)] : 0;
  const p95d = durations.length ? durations[Math.floor((durations.length-1)*0.95)] : 0;
  const derivedFromLastRequests = durations.length > 0;

  return {
    id: w.id,
    name: w.name || w.hostname || w.id,
    platform: (w.platform || "windows").toLowerCase().includes("win") ? "windows" : (w.platform || "").toLowerCase().includes("linux") ? "linux" : "mac",
    networkType: ((w.network_type || w.networkType || "wan") + "").toLowerCase() === "lan" ? "lan" : "wan",
    workerType: ((w.worker_type || w.workerType || "secondary") + "").toLowerCase() === "primary" ? "primary" : "secondary",
    status: (() => {
      const base = normalizeStatus(w.status);
      const online = !!w.online;
      if (!online) {
        // If the agent is not actively heartbeating, show OFFLINE regardless of "approved".
        return base === "crashed" ? "crashed" : "offline";
      }
      // Online: treat approved/pending as RUNNING once we have heartbeat.
      if (base === "offline" || base === "starting") return "running";
      return base;
    })(),
    cpu: Math.round(cpu),
    ram: Math.round(ram),
    ramAvailable: 0,
    gpu: Math.round(gpu),
    gpuTemp: Math.round(gpuTemp),
    activeInferences,
    maxParallel: 4,
    tokensPerSec: Math.round(tokensPerSec),
    errorRate: 0,
    latencyP50: Math.round(derivedFromLastRequests ? p50d : latencyP50),
    latencyP95: Math.round(derivedFromLastRequests ? p95d : latencyP50),
    latencyP99: Math.round(derivedFromLastRequests ? p95d : latencyP50),
    latencyToLb: 0,
    loadedModels: Array.isArray(w.models) ? w.models : (Array.isArray(w.ollama_models) ? w.ollama_models : (Array.isArray(w.loaded_models) ? w.loaded_models : [])),
    diskModels: Array.isArray(w.disk_models) ? w.disk_models : [],
    profile: "balanced",
    lastHeartbeat: String(w.last_seen || "n/a"),
    lastRequests: Array.isArray(w.last_requests) ? w.last_requests : [],
    _rawStatus: w.status,
    _stableOnline: !!w.online,
    _ollamaPath: w.ollama_path,
    _ollamaRunning: !!w.ollama_running,
    last_seen_ts: Number(w.last_seen || 0),
    lastSeenAgeSec: (() => {
      const ts = Number(w.last_seen || 0);
      if (!ts) return null;
      const age = (Date.now()/1000) - ts;
      return age < 0 ? 0 : Math.round(age);
    })(),
    ollamaRunning: !!w.ollama_running,
    ip_address: w.ip_address || w.ip || w.last_ip || "N/A",
    mac_address: w.mac_address || w.mac || "N/A",
  };
}

export async function getQueues() {
  try {
    const data = await getJson(`${API}/queues`);
    return data ?? EMPTY_QUEUE_DATA;
  } catch {
    return EMPTY_QUEUE_DATA;
  }
}

export async function getWorkers() {
  try {
    const data = await getJson(`${API}/workers`);
    return Array.isArray(data) ? data.map(normalizeWorker) : EMPTY_WORKERS;
  } catch {
    return EMPTY_WORKERS;
  }
}


export async function getWorkerDetail(workerId: string) {
  const res = await fetch(`${API}/workers/${encodeURIComponent(workerId)}`, {
    headers: authHeaders(),
  });
  if (res.status === 401) {
    window.dispatchEvent(new Event("lb_auth_invalid"));
    throw new Error("Unauthorized");
  }
  if (!res.ok) throw new Error(`Failed to fetch worker ${workerId}`);
  const w = await res.json();
  return normalizeWorker(w);
}

export async function getStats() {
  try {
    const data = await getJson(`${API}/stats`);
    return normalizeStats(data);
  } catch {
    return EMPTY_STATS;
  }
}

export async function getConfig(): Promise<LbConfig> {
  try {
    const data = await getJson(`${API}/config`);
    return data ?? EMPTY_LB_CONFIG;
  } catch {
    return EMPTY_LB_CONFIG;
  }
}

export async function updateConfig(next: LbConfig) {
  const r = await fetch(`${API}/config`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(next),
  });
  if (!r.ok) throw new Error(String(r.status));
  return r.json().catch(() => ({}));
}

async function post(url: string, body: any = {}) {
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(String(r.status));
  return r.json().catch(() => ({}));
}

async function put(url: string, body: any = {}) {
  const r = await fetch(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(String(r.status));
  return r.json().catch(() => ({}));
}

export async function approveWorker(id: string) { await post(`${API}/workers/${id}/approve`); }
export async function rejectWorker(id: string) { await post(`${API}/workers/${id}/reject`); }
export async function ejectWorker(id: string) { await post(`${API}/workers/${id}/eject`); }

export async function sendWorkerCommand(workerId: string, command: string, args?: Record<string, unknown>) {
  return post(`${API}/workers/${workerId}/command`, { command, args: args || {} });
}

export async function resolveAlert(alertId: string) {
  return post(`${API}/alerts/${alertId}/resolve`);
}

export async function resolveAllAlerts() {
  return post(`${API}/alerts/resolve-all`);
}

export async function getAdminMe() {
  const r = await fetch(`${API}/admin/me`, { headers: { ...authHeaders() } });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

export async function changeAdminPassword(currentPassword: string, newPassword: string) {
  return post(`${API}/admin/change-password`, { current_password: currentPassword, new_password: newPassword });
}

export async function getTokens() {
  try {
    const data = await getJson(`${API}/tokens`);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function createToken(label: string) {
  return post(`${API}/tokens`, { label });
}

export async function revokeToken(id: string) {
  return post(`${API}/tokens/${id}/revoke`);
}

export async function getAlerts() {
  try {
    const data = await getJson(`${API}/alerts`);
    return Array.isArray(data) ? data : EMPTY_ALERTS;
  } catch {
    return EMPTY_ALERTS;
  }
}

function normalizeUser(u: any) {
  const used = Number(u.credits_used ?? 0);
  const limit = Number(u.daily_limit ?? 0);
  const remaining = Math.max(0, limit - used);
  return {
    id: u.id,
    username: u.username,
    tier: u.tier || "free",
    creditsUsed: used,
    dailyLimit: limit,
    creditsRemaining: remaining,
    requestsToday: Number(u.requests_today ?? 0),
    lastActive: u.last_request ? new Date(Number(u.last_request) * 1000).toLocaleString("fr-FR") : "—",
    status: remaining <= 0 ? "quota_reached" : "active",
  };
}
export async function getUsers() {
  try {
    const data = await getJson(`${API}/users`);
    return Array.isArray(data) ? data.map(normalizeUser) : EMPTY_USERS;
  } catch {
    return EMPTY_USERS;
  }
}

export async function getPlaybookRules() {
  try {
    const data = await getJson(`${API}/playbook/rules`);
    return Array.isArray(data) ? data : EMPTY_PLAYBOOK_RULES;
  } catch {
    return EMPTY_PLAYBOOK_RULES;
  }
}








export async function resetAdminPasswordLocal(username: string, newPassword: string, resetKey: string) {
  return post(`${API}/admin/reset-password-local`, { username, new_password: newPassword, reset_key: resetKey });
}


export async function updateUserCredits(id: string, credits: number) {
  return put(`${API}/users/${id}/credits`, { credits });
}




