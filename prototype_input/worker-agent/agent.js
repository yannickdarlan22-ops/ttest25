#!/usr/bin/env node
/**
 * Worker Agent â€” AI Fleet Control v1.0.0
 *
 * UX: banner colorÃ©, vÃ©rifications systÃ¨me au dÃ©marrage (Ollama installÃ©,
 *     Ollama serve actif avec auto-dÃ©marrage, connexion LB), status live.
 *
 * SÃ©curitÃ© :
 *  - Token 64-char hex envoyÃ© dans X-Worker-Token Ã  chaque requÃªte LB
 *  - Worker ID dÃ©terministe : SHA256(mac:hostname:token).slice(0,32)
 *  - Config stockÃ©e dans ~/.lb-worker/config.json (mode 0o600)
 *  - /infer et /command â€” accessible depuis le rÃ©seau LAN (LB â†’ worker)
 */

'use strict';

const http       = require('http');
const https      = require('https');
const os         = require('os');
const fs         = require('fs');
const path       = require('path');
const crypto     = require('crypto');
const readline   = require('readline');
const dgram      = require('dgram');
const { exec, spawn } = require('child_process');
const { promisify } = require('util');

const execAsync = promisify(exec);

// â”€â”€â”€ Constants â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const AGENT_VERSION     = '1.0.0';
const INFER_PORT        = 8091;
const HEARTBEAT_MS      = 5_000;
const REGISTER_RETRY_MS = 10_000;
const OLLAMA_HOST       = '127.0.0.1';
const OLLAMA_PORT       = 11434;
const UDP_ANNOUNCE_PORT = 8888;  // mÃªme port que lb-server
const CONFIG_DIR        = path.join(os.homedir(), '.lb-worker');
const CONFIG_FILE       = path.join(CONFIG_DIR, 'config.json');

// â”€â”€â”€ UDP Discovery State â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
let discoveredLbUrl = null;  // URL reÃ§ue via UDP broadcast du LB

// â”€â”€â”€ ANSI Colors â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// DÃ©sactivÃ©s si la sortie n'est pas un terminal (redirection vers fichier, etc.)
const isTTY = Boolean(process.stdout.isTTY);
const _C = {
  reset  : '\x1b[0m',
  bold   : '\x1b[1m',
  dim    : '\x1b[2m',
  green  : '\x1b[32m',
  red    : '\x1b[31m',
  yellow : '\x1b[33m',
  blue   : '\x1b[34m',
  cyan   : '\x1b[36m',
  magenta: '\x1b[35m',
  gray   : '\x1b[90m',
};
const c = isTTY ? _C : Object.fromEntries(Object.keys(_C).map(k => [k, '']));

// â”€â”€â”€ Logger â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
let _statusActive = false;

function _clearStatus() {
  if (_statusActive && isTTY) {
    process.stdout.write('\x1b[2K\r');
    _statusActive = false;
  }
}

function ts() { return new Date().toISOString().replace('T', ' ').slice(0, 19); }

const log = {
  info : (...a) => { _clearStatus(); console.log (`${c.gray}[${ts()}]${c.reset} ${c.blue}â„¹${c.reset}`, ...a); },
  warn : (...a) => { _clearStatus(); console.warn(`${c.gray}[${ts()}]${c.reset} ${c.yellow}âš ${c.reset}`, ...a); },
  error: (...a) => { _clearStatus(); console.error(`${c.gray}[${ts()}]${c.reset} ${c.red}âœ—${c.reset}`, ...a); },
  ok   : (...a) => { _clearStatus(); console.log (`${c.gray}[${ts()}]${c.reset} ${c.green}âœ“${c.reset}`, ...a); },
  /** Ã‰crit une ligne de statut qui se rÃ©Ã©crit Ã  chaque heartbeat (sans saut de ligne) */
  status(line) {
    if (isTTY) {
      process.stdout.write(`\x1b[2K\r${line}`);
      _statusActive = true;
    } else {
      console.log(line);
    }
  },
};

// â”€â”€â”€ State â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
let config         = null;
let workerId       = null;
let registered     = false;
let approved       = false;
let ollamaProc     = null;
let cpuSamples     = [];
let heartbeatCount = 0;

// â”€â”€â”€ Helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function getPrimaryMac() {
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name]) {
      if (!iface.internal && iface.mac && iface.mac !== '00:00:00:00:00:00') {
        return iface.mac.toLowerCase();
      }
    }
  }
  return '00:00:00:00:00:00';
}

function deriveWorkerId(mac, hostname, token) {
  return crypto
    .createHash('sha256')
    .update(`${mac}:${hostname}:${token}`)
    .digest('hex')
    .slice(0, 32);
}

function loadConfig() {
  if (!fs.existsSync(CONFIG_FILE)) return null;
  try { return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')); }
  catch { return null; }
}

function saveConfig(cfg) {
  fs.mkdirSync(CONFIG_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2), { mode: 0o600 });
}

// â”€â”€â”€ Parse connection string â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Format: "AFC-<base64(JSON {url, token})>"

async function ensureLbUrlReachable() {
  if (!config?.lb_url) return;
  const okCurrent = await pingLb(config.lb_url);
  if (okCurrent) return;

  const fallbacks = [
    'http://127.0.0.1:8090',
    'http://localhost:8090',
  ];

  for (const url of fallbacks) {
    const ok = await pingLb(url);
    if (ok) {
      log.warn(`LB actuel indisponible (${config.lb_url}) -> bascule auto vers ${url}`);
      config.lb_url = url;
      saveConfig(config);
      return;
    }
  }
}
function parseConnectionString(raw) {
  try {
    const s = raw.trim();
    if (!s.startsWith('AFC-')) return null;
    const decoded = Buffer.from(s.slice(4), 'base64').toString('utf8');
    const obj = JSON.parse(decoded);
    if (typeof obj.url !== 'string' || typeof obj.token !== 'string') return null;
    if (!/^[0-9a-f]{64}$/i.test(obj.token)) return null;
    if (!obj.url.startsWith('http://') && !obj.url.startsWith('https://')) return null;
    return { url: obj.url.replace(/\/$/, ''), token: obj.token };
  } catch {
    return null;
  }
}

// â”€â”€â”€ Premier dÃ©marrage : wizard de configuration â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

async function runSetupWizard() {
  const rl  = readline.createInterface({ input: process.stdin, output: process.stdout });
  const ask = (q) => new Promise(res => rl.question(q, res));

  console.log(`\n${c.cyan}${c.bold}â•”â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•—${c.reset}`);
  console.log(`${c.cyan}${c.bold}â•‘${c.reset}  ${c.bold}AI Fleet Control${c.reset} â€” Configuration du Worker       ${c.cyan}${c.bold}â•‘${c.reset}`);
  console.log(`${c.cyan}${c.bold}â•šâ•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•${c.reset}`);
  console.log('');
  console.log(`  ${c.bold}Ã‰tape unique :${c.reset} collez le ${c.cyan}code de connexion${c.reset} gÃ©nÃ©rÃ© dans`);
  console.log(`  le dashboard admin â†’ ${c.cyan}Settings â†’ Worker Tokens${c.reset}\n`);

  let parsed = null;
  while (!parsed) {
    const raw = (await ask(`  ${c.cyan}â–¶${c.reset}  Code de connexion ${c.dim}(AFC-â€¦)${c.reset} : `)).trim();
    parsed = parseConnectionString(raw);
    if (!parsed) {
      console.log(`  ${c.red}âœ—${c.reset}  Code invalide â€” il doit commencer par ${c.cyan}AFC-${c.reset} et Ãªtre copiÃ© depuis le dashboard.\n`);
    }
  }

  const { url: lb_url, token: worker_token } = parsed;
  console.log(`\n  ${c.green}âœ“${c.reset}  Load Balancer : ${c.cyan}${lb_url}${c.reset}`);

  const mac      = getPrimaryMac();
  const hostname = os.hostname();
  const id       = deriveWorkerId(mac, hostname, worker_token);

  const cfg = { lb_url, worker_token, worker_id: id, hostname, mac, version: AGENT_VERSION };
  saveConfig(cfg);

  console.log(`  ${c.green}âœ“${c.reset}  Configuration sauvegardÃ©e`);
  console.log(`  ${c.gray}Worker ID :${c.reset} ${c.dim}${id}${c.reset}`);
  console.log(`  ${c.gray}HÃ´te      :${c.reset} ${hostname}\n`);

  rl.close();
  return cfg;
}

// â”€â”€â”€ HTTP Helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function fetchJSON(url, options = {}) {
  return new Promise((resolve, reject) => {
    const parsed  = new URL(url);
    const isHttps = parsed.protocol === 'https:';
    const lib     = isHttps ? https : http;
    const body    = options.body ? JSON.stringify(options.body) : undefined;

    const reqOptions = {
      hostname : parsed.hostname,
      port     : parsed.port || (isHttps ? 443 : 80),
      path     : parsed.pathname + parsed.search,
      method   : options.method || 'GET',
      headers  : {
        'Content-Type'    : 'application/json',
        'X-Worker-Token'  : config.worker_token,
        'X-Worker-Id'     : workerId,
        'X-Worker-Version': AGENT_VERSION,
        ...(body ? { 'Content-Length': Buffer.byteLength(body) } : {}),
        ...(options.headers || {}),
      },
      timeout: options.timeout || 10_000,
    };

    const req = lib.request(reqOptions, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode, body: data }); }
      });
    });

    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('Request timeout')); });
    if (body) req.write(body);
    req.end();
  });
}

// â”€â”€â”€ System Metrics â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

let _prevCpuTimes = null;

function getCpuUsage() {
  const cpus = os.cpus();
  let totalIdle = 0, totalTick = 0;
  for (const cpu of cpus) {
    for (const type of Object.keys(cpu.times)) totalTick += cpu.times[type];
    totalIdle += cpu.times.idle;
  }
  const avg = { idle: totalIdle / cpus.length, total: totalTick / cpus.length };
  if (!_prevCpuTimes) { _prevCpuTimes = avg; return 0; }
  const idleDiff  = avg.idle  - _prevCpuTimes.idle;
  const totalDiff = avg.total - _prevCpuTimes.total;
  _prevCpuTimes = avg;
  return totalDiff ? Math.round((1 - idleDiff / totalDiff) * 100) : 0;
}

function getRamUsage() {
  const total = os.totalmem();
  const free  = os.freemem();
  return Math.round(((total - free) / total) * 100);
}

async function getGpuTemp() {
  try {
    const { stdout } = await execAsync(
      'nvidia-smi --query-gpu=temperature.gpu --format=csv,noheader,nounits',
      { timeout: 2000 }
    );
    const val = parseInt(stdout.trim());
    return isNaN(val) ? null : val;
  } catch { return null; }
}

async function getGpuUsage() {
  try {
    const { stdout } = await execAsync(
      'nvidia-smi --query-gpu=utilization.gpu --format=csv,noheader,nounits',
      { timeout: 2000 }
    );
    const val = parseInt(stdout.trim());
    return isNaN(val) ? null : val;
  } catch { return null; }
}

async function getGpuVram() {
  try {
    const { stdout } = await execAsync(
      'nvidia-smi --query-gpu=memory.used,memory.total --format=csv,noheader,nounits',
      { timeout: 2000 }
    );
    const [used, total] = stdout.trim().split(',').map(s => parseInt(s.trim()));
    return { used, total };
  } catch { return null; }
}

async function getOllamaModels() {
  return new Promise((resolve) => {
    const req = http.request({
      hostname: OLLAMA_HOST, port: OLLAMA_PORT,
      path: '/api/tags', method: 'GET', timeout: 3000,
    }, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve((json.models || []).map(m => m.name));
        } catch { resolve([]); }
      });
    });
    req.on('error', () => resolve([]));
    req.on('timeout', () => { req.destroy(); resolve([]); });
    req.end();
  });
}

function rollingAvgCpu() {
  if (!cpuSamples.length) return 0;
  return Math.round(cpuSamples.reduce((a, b) => a + b, 0) / cpuSamples.length);
}

async function buildMetrics() {
  const cpu = getCpuUsage();
  cpuSamples.push(cpu);
  if (cpuSamples.length > 6) cpuSamples.shift();

  const [gpuTemp, gpuUsage, gpuVram, models] = await Promise.all([
    getGpuTemp(), getGpuUsage(), getGpuVram(), getOllamaModels(),
  ]);

  const ramTotal = Math.round(os.totalmem() / 1024 / 1024);
  const ramUsed  = Math.round((os.totalmem() - os.freemem()) / 1024 / 1024);

  return {
    worker_id     : workerId,
    hostname      : config.hostname,
    mac           : config.mac,
    version       : AGENT_VERSION,
    platform      : process.platform,
    arch          : process.arch,
    cpu_usage     : cpu,
    cpu_avg_30s   : rollingAvgCpu(),
    ram_used_mb   : ramUsed,
    ram_total_mb  : ramTotal,
    ram_pct       : getRamUsage(),
    gpu_temp      : gpuTemp,
    gpu_usage     : gpuUsage,
    gpu_vram_used : gpuVram?.used  ?? null,
    gpu_vram_total: gpuVram?.total ?? null,
    ollama_models : models,
    ollama_running: await isOllamaRunning(),
  };
}

// â”€â”€â”€ Ollama Management â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

async function isOllamaRunning() {
  return new Promise((resolve) => {
    const req = http.request({
      hostname: OLLAMA_HOST, port: OLLAMA_PORT,
      path: '/', method: 'HEAD', timeout: 2000,
    }, () => resolve(true));
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
    req.end();
  });
}

async function findOllamaBin() {
  // 1. Try PATH first
  try {
    const cmd = process.platform === 'win32' ? 'where ollama' : 'which ollama';
    const { stdout } = await execAsync(cmd, { timeout: 3000 });
    const bin = stdout.trim().split('\n')[0].trim();
    if (bin) return bin;
  } catch { /* not in PATH */ }

  // 2. Fallback â€” common install locations on Windows
  if (process.platform === 'win32') {
    const candidates = [
      path.join(os.homedir(), 'AppData', 'Local', 'Programs', 'Ollama', 'ollama.exe'),
      'C:\\Program Files\\Ollama\\ollama.exe',
      'C:\\Program Files (x86)\\Ollama\\ollama.exe',
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return null;
}

async function startOllama() {
  if (await isOllamaRunning()) return { success: true, message: 'Ollama dÃ©jÃ  actif' };

  const bin = await findOllamaBin();
  if (!bin) return { success: false, message: 'Binaire Ollama introuvable' };

  return new Promise((resolve) => {
    ollamaProc = spawn(bin, ['serve'], {
      detached: false,
      stdio   : 'ignore',
      env     : { ...process.env, OLLAMA_HOST: '0.0.0.0' },
    });
    ollamaProc.on('error', (err) => resolve({ success: false, message: err.message }));

    setTimeout(async () => {
      const running = await isOllamaRunning();
      if (running) resolve({ success: true, message: 'Ollama dÃ©marrÃ©' });
      else resolve({ success: false, message: 'Ollama n\'a pas dÃ©marrÃ© Ã  temps' });
    }, 3000);
  });
}

async function stopOllama() {
  if (ollamaProc) {
    ollamaProc.kill('SIGTERM');
    ollamaProc = null;
    return { success: true, message: 'Ollama arrÃªtÃ©' };
  }
  return { success: false, message: 'Ollama n\'est pas gÃ©rÃ© par l\'agent' };
}

async function pullModel(model) {
  const bin = await findOllamaBin();
  if (!bin) return { success: false, message: 'Binaire Ollama introuvable' };
  if (!await isOllamaRunning()) return { success: false, message: 'Ollama non actif' };

  return new Promise((resolve) => {
    const proc = spawn(bin, ['pull', model], { stdio: 'ignore' });
    proc.on('close', (code) => {
      if (code === 0) resolve({ success: true, message: `ModÃ¨le ${model} tÃ©lÃ©chargÃ©` });
      else resolve({ success: false, message: `Pull terminÃ© avec code ${code}` });
    });
    proc.on('error', (err) => resolve({ success: false, message: err.message }));
  });
}

async function unloadModel(model) {
  const bin = await findOllamaBin();
  if (!bin) return { success: false, message: 'Binaire Ollama introuvable' };
  try {
    await execAsync(`"${bin}" rm ${model}`, { timeout: 10_000 });
    return { success: true, message: `ModÃ¨le ${model} supprimÃ©` };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

// â”€â”€â”€ Simulate Load â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

let _loadTestChildren = [];

function startSimulateLoad(workers, durationSec) {
  // Kill any running load test first
  for (const c of _loadTestChildren) { try { c.kill('SIGTERM'); } catch {} }
  _loadTestChildren = [];

  const cpuCount = Math.min(workers, os.cpus().length);
  for (let i = 0; i < cpuCount; i++) {
    const child = spawn(process.execPath, ['-e', `
const end = Date.now() + ${durationSec * 1000};
while (Date.now() < end) { Math.sqrt(Math.random() * 1e10); }
`], { stdio: 'ignore' });
    _loadTestChildren.push(child);
  }

  log.info(`simulate_load: ${cpuCount} processus CPU pendant ${durationSec}s`);

  setTimeout(() => {
    for (const c of _loadTestChildren) { try { c.kill('SIGTERM'); } catch {} }
    _loadTestChildren = [];
    log.ok('simulate_load: terminÃ©');
  }, (durationSec + 1) * 1000);
}

// â”€â”€â”€ Network Throttle (Linux tc qdisc) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

async function applyNetworkThrottle(iface, rate, durationSec, clear) {
  // Remove any existing tbf qdisc first (may fail silently if none exists)
  await execAsync(`tc qdisc del dev ${iface} root 2>/dev/null`).catch(() => {});

  if (clear) {
    log.ok(`network_throttle: qdisc supprimÃ© sur ${iface}`);
    return;
  }

  try {
    await execAsync(`tc qdisc add dev ${iface} root tbf rate ${rate} burst 32kb latency 400ms`);
  } catch (err) {
    // tc requires CAP_NET_ADMIN â€” log warning but don't crash
    log.warn(`network_throttle: tc Ã©chouÃ© (root/CAP_NET_ADMIN requis?) â€” ${err.message}`);
    return;
  }

  log.info(`network_throttle: ${rate} actif sur ${iface} (${durationSec}s)`);

  setTimeout(async () => {
    await execAsync(`tc qdisc del dev ${iface} root 2>/dev/null`).catch(() => {});
    log.ok(`network_throttle: throttle supprimÃ© sur ${iface} aprÃ¨s ${durationSec}s`);
  }, durationSec * 1000);
}

// â”€â”€â”€ Registration & Heartbeat â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

async function register(quiet = false) {
  if (!quiet) log.info(`Enregistrement auprÃ¨s du LB (${config.lb_url})...`);
  try {
    const metrics = await buildMetrics();
    const res = await fetchJSON(`${config.lb_url}/api/register`, {
      method: 'POST',
      body  : metrics,
    });

    if (res.status === 200 || res.status === 201) {
      registered = true;
      approved   = res.body?.approved === true;
      return true;
    }
    if (res.status === 401 || res.status === 403) {
      log.error('Authentification refusÃ©e. VÃ©rifiez votre token worker.');
      process.exit(1);
    }
    if (!quiet) log.warn(`Enregistrement: HTTP ${res.status} â€” ${JSON.stringify(res.body)}`);
    return false;
  } catch (err) {
    if (!quiet) log.warn(`Enregistrement impossible: ${err.message}`);
    return false;
  }
}

async function heartbeat() {
  if (!registered) return;
  try {
    const metrics = await buildMetrics();
    const res = await fetchJSON(`${config.lb_url}/api/heartbeat`, {
      method: 'POST',
      body  : metrics,
    });

    if (res.status === 200) {
      const wasApproved = approved;
      approved = res.body?.approved === true;

      if (!wasApproved && approved) {
        log.ok(`${c.bold}${c.green}Worker APPROUVÃ‰ !${c.reset} Les requÃªtes d'infÃ©rence sont maintenant acceptÃ©es.`);
      }
      if (wasApproved && !approved) {
        log.warn(`Approbation ${c.red}rÃ©voquÃ©e${c.reset} par l'admin.`);
      }

      heartbeatCount++;

      // â”€ Status line (se rÃ©Ã©crit Ã  chaque heartbeat)
      const gpuStr   = metrics.gpu_usage != null
        ? ` â”‚ GPU:${metrics.gpu_usage}%${metrics.gpu_temp != null ? ` ${metrics.gpu_temp}Â°C` : ''}`
        : '';
      const ollamaIcon = metrics.ollama_running
        ? `${c.green}âœ“${c.reset}`
        : `${c.red}âœ—${c.reset}`;
      const stateIcon  = approved
        ? `${c.green}â—${c.reset}`
        : `${c.yellow}â—${c.reset}`;
      const stateStr   = approved
        ? `${c.green}APPROUVÃ‰${c.reset}`
        : `${c.yellow}EN ATTENTE${c.reset}`;

      log.status(
        `${c.gray}[${ts()}]${c.reset} ${stateIcon} ` +
        `â™¥ #${heartbeatCount} â”‚ ` +
        `CPU:${metrics.cpu_usage}% RAM:${metrics.ram_pct}%${gpuStr} â”‚ ` +
        `Ollama:${ollamaIcon} â”‚ ${stateStr}`
      );

    } else if (res.status === 404) {
      log.warn('LB a renvoyÃ© 404 â€” re-enregistrement...');
      registered = false;
      await register();
    } else if (res.status === 401 || res.status === 403) {
      log.error('Heartbeat refusÃ© â€” le token a peut-Ãªtre Ã©tÃ© rÃ©voquÃ©.');
      process.exit(1);
    }
  } catch (err) {
    log.warn(`Heartbeat Ã©chouÃ©: ${err.message}`);
  }
}

// â”€â”€â”€ /infer proxy â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

async function handleInfer(req, res) {
  let body = '';
  req.on('data', c => body += c);
  req.on('end', async () => {
    let payload;
    try { payload = JSON.parse(body); }
    catch {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Invalid JSON' }));
    }

    if (!await isOllamaRunning()) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Ollama not running' }));
    }

    const ollamaBody = JSON.stringify({
      model   : payload.model || 'llama3',
      messages: payload.messages || [{ role: 'user', content: payload.prompt || '' }],
      stream  : payload.stream === true,
      options : payload.options || {},
    });

    const ollamaReq = http.request({
      hostname: OLLAMA_HOST,
      port    : OLLAMA_PORT,
      path    : '/api/chat',
      method  : 'POST',
      headers : {
        'Content-Type'  : 'application/json',
        'Content-Length': Buffer.byteLength(ollamaBody),
      },
      timeout: 300_000,
    }, (ollamaRes) => {
      res.writeHead(ollamaRes.statusCode, {
        'Content-Type': ollamaRes.headers['content-type'] || 'application/json',
      });
      ollamaRes.pipe(res);
    });

    ollamaReq.on('error', (err) => {
      if (!res.headersSent) {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Ollama proxy error', detail: err.message }));
      }
    });

    ollamaReq.write(ollamaBody);
    ollamaReq.end();
  });
}

// â”€â”€â”€ /command handler â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

async function handleCommand(req, res) {
  let body = '';
  req.on('data', c => body += c);
  req.on('end', async () => {
    let payload;
    try { payload = JSON.parse(body); }
    catch {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Invalid JSON' }));
    }

    const { command, args } = payload;
    log.info(`Commande reÃ§ue: ${command}`, args || '');

    // â”€â”€ ollama_start : rÃ©pondre immÃ©diatement puis dÃ©marrer en arriÃ¨re-plan â”€â”€â”€â”€
    // findOllamaBin() + startOllama() peuvent prendre 5-10s ; si on attend,
    // la requÃªte HTTP expire cÃ´tÃ© dashboard avant la rÃ©ponse.
    if (command === 'ollama_start') {
      if (await isOllamaRunning()) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, message: 'Ollama dÃ©jÃ  actif' }));
        return;
      }
      // RÃ©pondre tout de suite â€” le polling /status captera le changement
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, message: 'DÃ©marrage Ollama en coursâ€¦' }));
      // DÃ©marrer en tÃ¢che de fond
      startOllama().then(r => {
        if (r.success) log.ok(`Ollama dÃ©marrÃ© : ${r.message}`);
        else            log.warn(`Ollama non dÃ©marrÃ© : ${r.message}`);
      }).catch(err => log.error('startOllama error:', err.message));
      return;
    }

    // â”€â”€ simulate_load : stress CPU fire-and-forget â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    if (command === 'simulate_load') {
      const workers  = Math.min(Math.max(1, parseInt(args?.workers       || '4')),  os.cpus().length);
      const duration = Math.min(Math.max(1, parseInt(args?.duration_sec  || '30')), 300);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, message: `Simulation charge: ${workers} worker(s) pendant ${duration}s` }));
      startSimulateLoad(workers, duration);
      return;
    }

    // â”€â”€ network_throttle : tc qdisc (Linux uniquement) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    if (command === 'network_throttle') {
      if (process.platform === 'win32') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: 'Throttling rÃ©seau non supportÃ© sur Windows' }));
        return;
      }
      // Sanitize inputs â€” prevent shell injection
      const rawIface = String(args?.interface    || 'eth0');
      const rawRate  = String(args?.rate         || '1mbit');
      const iface    = rawIface.replace(/[^a-z0-9_-]/gi, '').slice(0, 16) || 'eth0';
      const rate     = rawRate.replace(/[^0-9a-z]/gi,   '').slice(0, 16)  || '1mbit';
      const duration = Math.min(Math.max(1, parseInt(args?.duration_sec || '60')), 600);
      const clear    = args?.clear === true;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        success: true,
        message: clear
          ? `Throttle supprimÃ© sur ${iface}`
          : `Throttle ${rate} actif sur ${iface} pendant ${duration}s`,
      }));
      applyNetworkThrottle(iface, rate, duration, clear).catch(e => log.warn('network_throttle error:', e.message));
      return;
    }

    let result;
    switch (command) {
      case 'ollama_stop'  : result = await stopOllama();               break;
      case 'model_pull'   : result = await pullModel(args?.model || ''); break;
      case 'model_unload' : result = await unloadModel(args?.model || ''); break;
      case 'ping'         : result = { success: true, message: 'pong', version: AGENT_VERSION }; break;
      case 'restart_agent':
        result = { success: true, message: 'RedÃ©marrage de l\'agent...' };
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(result));
        log.warn('RedÃ©marrage demandÃ© par le LB. Sortie (le superviseur doit relancer).');
        setTimeout(() => process.exit(0), 500);
        return;
      default:
        result = { success: false, message: `Commande inconnue: ${command}` };
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result));
  });
}

// â”€â”€â”€ /status handler â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

async function handleStatus(req, res) {
  const metrics = await buildMetrics();
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({
    ...metrics,
    registered,
    approved,
    agent_version: AGENT_VERSION,
    uptime_s: Math.floor(process.uptime()),
  }));
}

// â”€â”€â”€ HTTP Server â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function startServer() {
  const server = http.createServer((req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-LB-Request");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
    const url = req.url?.split('?')[0];

    if (req.method === 'POST' && url === '/infer')   return handleInfer(req, res);
    if (req.method === 'POST' && url === '/command') return handleCommand(req, res);
    if (req.method === 'GET'  && url === '/status')  return handleStatus(req, res);
    if (req.method === 'GET'  && url === '/discover') {
      // Auto-discovery endpoint â€” retourne l'URL du LB dÃ©tectÃ©e par UDP
      res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      return res.end(JSON.stringify({ url: discoveredLbUrl }));
    }
    if (req.method === 'GET'  && (url === '/' || url === '/health')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ok: true, version: AGENT_VERSION }));
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
  });

  server.listen(INFER_PORT, '0.0.0.0', () => {
    log.ok(`Serveur infÃ©rence actif â†’ http://0.0.0.0:${INFER_PORT}`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      log.error(`Port ${INFER_PORT} dÃ©jÃ  utilisÃ©. Un autre agent est-il actif ?`);
      process.exit(1);
    }
    log.error('Erreur serveur:', err);
  });

  return server;
}

// â”€â”€â”€ Main â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

async function main() {
  // â”€â”€ Banner â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  console.log('');
  console.log(`${c.cyan}${c.bold}â•”â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•—${c.reset}`);
  console.log(`${c.cyan}${c.bold}â•‘${c.reset}  ${c.bold}AI Fleet Control${c.reset} â€” ${c.cyan}Worker Agent${c.reset} v${AGENT_VERSION}          ${c.cyan}${c.bold}â•‘${c.reset}`);
  console.log(`${c.cyan}${c.bold}â•šâ•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•${c.reset}`);
  console.log('');

  // â”€â”€ Config â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  config = loadConfig();
  if (!config) {
    // No UDP scanning â€” user pastes a connection string from the dashboard
    config = await runSetupWizard();
  } else {
    console.log(`  ${c.gray}HÃ´te      :${c.reset} ${c.bold}${config.hostname}${c.reset}`);
    console.log(`  ${c.gray}Worker ID :${c.reset} ${c.dim}${config.worker_id}${c.reset}`);
    console.log(`  ${c.gray}LB URL    :${c.reset} ${config.lb_url}`);
    console.log('');
  }

  workerId = config.worker_id;
  await ensureLbUrlReachable();

  // â”€â”€ DÃ©marrage du serveur HTTP local â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  startServer();

  // â”€â”€ VÃ©rifications systÃ¨me â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  console.log(`  ${c.bold}VÃ©rifications systÃ¨me${c.reset}`);
  console.log(`  ${'â”€'.repeat(50)}`);

  // 1. Ollama installÃ© ?
  const ollamaBin = await findOllamaBin();
  if (ollamaBin) {
    console.log(`  ${c.green}âœ“${c.reset}  Ollama installÃ©       ${c.dim}${ollamaBin}${c.reset}`);
  } else {
    console.log(`  ${c.yellow}âš ${c.reset}  Ollama ${c.yellow}non trouvÃ©${c.reset}        TÃ©lÃ©chargez Ollama sur ollama.com`);
  }

  // 2. Ollama serve actif ? Sinon, dÃ©marrage automatique
  const ollamaRunning = await isOllamaRunning();
  if (ollamaRunning) {
    const models   = await getOllamaModels();
    const modelStr = models.length
      ? models.slice(0, 3).join(', ') + (models.length > 3 ? ` +${models.length - 3}` : '')
      : 'aucun modÃ¨le';
    console.log(`  ${c.green}âœ“${c.reset}  Ollama serve          ${c.dim}${modelStr}${c.reset}`);
  } else if (ollamaBin) {
    console.log(`  ${c.yellow}âš ${c.reset}  Ollama non actif      DÃ©marrage automatique...`);
    const result = await startOllama();
    if (result.success) {
      const models   = await getOllamaModels();
      const modelStr = models.length ? models.slice(0, 3).join(', ') : 'aucun modÃ¨le';
      console.log(`  ${c.green}âœ“${c.reset}  Ollama dÃ©marrÃ©        ${c.dim}${modelStr}${c.reset}`);
    } else {
      console.log(`  ${c.red}âœ—${c.reset}  Ollama non dÃ©marrÃ©    ${result.message}`);
    }
  } else {
    console.log(`  ${c.red}âœ—${c.reset}  Ollama indisponible   Installez Ollama pour activer l'infÃ©rence`);
  }

  // 3. Connexion au Load Balancer
  process.stdout.write(`  ${c.yellow}â³${c.reset}  Load Balancer         Connexion en cours...`);

  let regOk = await register(true);
  let retries = 0;
  while (!regOk) {
    retries++;
    process.stdout.write(`\r  ${c.yellow}âš ${c.reset}  Load Balancer         Tentative ${retries} dans ${REGISTER_RETRY_MS / 1000}s... ${c.dim}(${config.lb_url})${c.reset}  `);
    await new Promise(r => setTimeout(r, REGISTER_RETRY_MS));
    regOk = await register(true);
  }
  process.stdout.write('\x1b[2K\r');

  console.log(`  ${c.green}âœ“${c.reset}  Load Balancer         ${c.dim}${config.lb_url}${c.reset}`);

  // 4. Statut d'approbation
  if (approved) {
    console.log(`  ${c.green}âœ“${c.reset}  Statut worker         ${c.green}${c.bold}APPROUVÃ‰${c.reset} â€” infÃ©rence active`);
  } else {
    console.log(`  ${c.yellow}âš ${c.reset}  Statut worker         ${c.yellow}EN ATTENTE${c.reset} â€” approuvez "${config.hostname}" dans le dashboard`);
  }

  console.log(`  ${'â”€'.repeat(50)}`);
  console.log('');
  log.info(`Agent actif. Ctrl+C pour arrÃªter.`);

  if (!approved) {
    log.warn(`En attente d'approbation admin. Le worker "${c.bold}${config.hostname}${c.reset}" apparaÃ®t dans la section "Worker Approvals" du dashboard.`);
  }

  // â”€â”€ Boucle heartbeat â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  setInterval(heartbeat, HEARTBEAT_MS);
}

// â”€â”€â”€ UDP Auto-Discovery â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Ã‰coute les broadcasts UDP du LB (port 8888) et stocke l'URL dÃ©couverte.
// Le SetupWizard interroge GET /discover sur localhost:8091 pour l'obtenir.

// Tester une URL LB â€” retourne true si /api/status rÃ©pond
function pingLb(url) {
  return new Promise((resolve) => {
    const parsed = new URL(`${url}/api/status`);
    const lib    = parsed.protocol === 'https:' ? https : http;
    const req    = lib.request(
      { hostname: parsed.hostname, port: parsed.port || 80, path: parsed.pathname, method: 'GET', timeout: 3000 },
      (res) => { resolve(res.statusCode < 500); }
    );
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
    req.end();
  });
}

function startUdpDiscovery() {
  const sock = dgram.createSocket('udp4');
  sock.on('error', (e) => {
    log.warn(`[UDP] Ã‰coute impossible: ${e.message}`);
    sock.close();
  });
  sock.on('message', async (buf) => {
    try {
      const msg = JSON.parse(buf.toString());
      if (msg.type !== 'lb_announce') return;

      // Nouveau format : urls[] (tableau) ou ancien format : url (chaÃ®ne)
      const candidates = Array.isArray(msg.urls) ? msg.urls : (msg.url ? [msg.url] : []);
      if (candidates.length === 0) return;

      // DÃ©jÃ  un LB confirmÃ© â€” ignorer
      if (discoveredLbUrl) return;

      // Tester chaque IP dans l'ordre â€” LAN d'abord (le LB les envoie dÃ©jÃ  triÃ©es)
      for (const url of candidates) {
        const ok = await pingLb(url);
        if (ok) {
          discoveredLbUrl = url;
          log.info(`[UDP] LB joignable â†’ ${url}`);
          break;
        }
      }
    } catch { /* ignore malformed packets */ }
  });
  sock.bind(UDP_ANNOUNCE_PORT, '0.0.0.0', () => {
    log.info(`[UDP] Ã‰coute auto-discovery sur port ${UDP_ANNOUNCE_PORT}`);
  });
}

// â”€â”€â”€ Graceful Shutdown â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

process.on('SIGINT',  () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

async function shutdown(signal) {
  _clearStatus();
  console.log('');
  log.warn(`Signal ${signal} reÃ§u â€” arrÃªt propre...`);
  if (ollamaProc) {
    ollamaProc.kill('SIGTERM');
    log.info('Processus Ollama gÃ©rÃ© par l\'agent arrÃªtÃ©.');
  }
  process.exit(0);
}

// â”€â”€â”€ Unhandled errors â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

process.on('unhandledRejection', (err) => {
  log.error('Rejet non gÃ©rÃ©:', err?.message || err);
});
process.on('uncaughtException', (err) => {
  log.error('Exception non capturÃ©e:', err.message);
});

main().catch(err => {
  console.error('[FATAL]', err);
  process.exit(1);
});





