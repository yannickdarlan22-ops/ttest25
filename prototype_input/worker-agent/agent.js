#!/usr/bin/env node
/**
 * Worker Agent Ã¢â‚¬â€ AI Fleet Control v1.0.0
 *
 * UX: banner colorÃƒÂ©, vÃƒÂ©rifications systÃƒÂ¨me au dÃƒÂ©marrage (Ollama installÃƒÂ©,
 *     Ollama serve actif avec auto-dÃƒÂ©marrage, connexion LB), status live.
 *
 * SÃƒÂ©curitÃƒÂ© :
 *  - Token 64-char hex envoyÃƒÂ© dans X-Worker-Token ÃƒÂ  chaque requÃƒÂªte LB
 *  - Worker ID dÃƒÂ©terministe : SHA256(mac:hostname:token).slice(0,32)
 *  - Config stockÃƒÂ©e dans ~/.lb-worker/config.json (mode 0o600)
 *  - /infer et /command Ã¢â‚¬â€ accessible depuis le rÃƒÂ©seau LAN (LB Ã¢â€ â€™ worker)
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

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ Constants Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
const AGENT_VERSION     = '1.0.0';
const INFER_PORT        = 8091;
const HEARTBEAT_MS      = 4_000;   // 4s — cohérent avec WORKER_OFFLINE_AFTER_MS=15s du LB (3 battements manqués)
const REGISTER_RETRY_MS = 10_000;
const OLLAMA_HOST       = '127.0.0.1';
const OLLAMA_PORT       = 11434;
const UDP_ANNOUNCE_PORT = 8888;  // mÃƒÂªme port que lb-server
const CONFIG_DIR        = path.join(os.homedir(), '.lb-worker');
const CONFIG_FILE       = path.join(CONFIG_DIR, 'config.json');

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ UDP Discovery State Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
let discoveredLbUrl = null;  // URL reÃƒÂ§ue via UDP broadcast du LB

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ ANSI Colors Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
// DÃƒÂ©sactivÃƒÂ©s si la sortie n'est pas un terminal (redirection vers fichier, etc.)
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

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ Logger Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
let _statusActive = false;
const runtimeLogs = [];
function pushRuntime(level, args){
  const msg = args.map(a => typeof a === "string" ? a : JSON.stringify(a)).join(" ");
  runtimeLogs.push({ ts: new Date().toISOString(), level, msg });
  if (runtimeLogs.length > 500) runtimeLogs.splice(0, runtimeLogs.length - 500);
}

function _clearStatus() {
  if (_statusActive && isTTY) {
    process.stdout.write('\x1b[2K\r');
    _statusActive = false;
  }
}

function ts() { return new Date().toISOString().replace('T', ' ').slice(0, 19); }

const log = {
  info : (...a) => { _clearStatus(); pushRuntime("info", a); console.log (`${c.gray}[${ts()}]${c.reset} ${c.blue}Ã¢â€žÂ¹${c.reset}`, ...a); },
  warn : (...a) => { _clearStatus(); pushRuntime("warn", a); console.warn(`${c.gray}[${ts()}]${c.reset} ${c.yellow}Ã¢Å¡Â ${c.reset}`, ...a); },
  error: (...a) => { _clearStatus(); pushRuntime("error", a); console.error(`${c.gray}[${ts()}]${c.reset} ${c.red}Ã¢Å“â€”${c.reset}`, ...a); },
  ok   : (...a) => { _clearStatus(); pushRuntime("ok", a); console.log (`${c.gray}[${ts()}]${c.reset} ${c.green}Ã¢Å“â€œ${c.reset}`, ...a); },
  /** Ãƒâ€°crit une ligne de statut qui se rÃƒÂ©ÃƒÂ©crit ÃƒÂ  chaque heartbeat (sans saut de ligne) */
  status(line) {
    if (isTTY) {
      process.stdout.write(`\x1b[2K\r${line}`);
      _statusActive = true;
    } else {
      console.log(line);
    }
  },
};

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ State Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
let config         = null;
let workerId       = null;
let registered     = false;
let approved       = false;
let ollamaProc     = null;
let cpuSamples     = [];
let heartbeatCount = 0;
let activeInferencesCurrent = 0;
let tokensPerSecCurrent = 0;
let lastLatencyP50 = 0;
let desiredOllamaState = 'running';
let ollamaRuntimeParams = { num_ctx: 2048, num_gpu_layers: 32, num_thread: 8, num_batch: 128, num_parallel: 4 };

const _tpsSamples = [];
const _latSamples = [];

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ Helpers Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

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

function getPrimaryIp() {
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name] || []) {
      if (!iface.internal && iface.family === 'IPv4' && iface.address) {
        return iface.address;
      }
    }
  }
  return '127.0.0.1';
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

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ Parse connection string Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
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

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ Premier dÃƒÂ©marrage : wizard de configuration Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

async function runSetupWizard() {
  const rl  = readline.createInterface({ input: process.stdin, output: process.stdout });
  const ask = (q) => new Promise(res => rl.question(q, res));

  console.log(`\n${c.cyan}${c.bold}Ã¢â€¢â€Ã¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢â€”${c.reset}`);
  console.log(`${c.cyan}${c.bold}Ã¢â€¢â€˜${c.reset}  ${c.bold}AI Fleet Control${c.reset} Ã¢â‚¬â€ Configuration du Worker       ${c.cyan}${c.bold}Ã¢â€¢â€˜${c.reset}`);
  console.log(`${c.cyan}${c.bold}Ã¢â€¢Å¡Ã¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢Â${c.reset}`);
  console.log('');
  console.log(`  ${c.bold}Ãƒâ€°tape unique :${c.reset} collez le ${c.cyan}code de connexion${c.reset} gÃƒÂ©nÃƒÂ©rÃƒÂ© dans`);
  console.log(`  le dashboard admin Ã¢â€ â€™ ${c.cyan}Settings Ã¢â€ â€™ Worker Tokens${c.reset}\n`);

  let parsed = null;
  while (!parsed) {
    const raw = (await ask(`  ${c.cyan}Ã¢â€“Â¶${c.reset}  Code de connexion ${c.dim}(AFC-Ã¢â‚¬Â¦)${c.reset} : `)).trim();
    parsed = parseConnectionString(raw);
    if (!parsed) {
      console.log(`  ${c.red}Ã¢Å“â€”${c.reset}  Code invalide Ã¢â‚¬â€ il doit commencer par ${c.cyan}AFC-${c.reset} et ÃƒÂªtre copiÃƒÂ© depuis le dashboard.\n`);
    }
  }

  const { url: lb_url, token: worker_token } = parsed;
  console.log(`\n  ${c.green}Ã¢Å“â€œ${c.reset}  Load Balancer : ${c.cyan}${lb_url}${c.reset}`);

  const mac      = getPrimaryMac();
  const hostname = os.hostname();
  const id       = deriveWorkerId(mac, hostname, worker_token);

  const cfg = { lb_url, worker_token, worker_id: id, hostname, mac, version: AGENT_VERSION };
  saveConfig(cfg);

  console.log(`  ${c.green}Ã¢Å“â€œ${c.reset}  Configuration sauvegardÃƒÂ©e`);
  console.log(`  ${c.gray}Worker ID :${c.reset} ${c.dim}${id}${c.reset}`);
  console.log(`  ${c.gray}HÃƒÂ´te      :${c.reset} ${hostname}\n`);

  rl.close();
  return cfg;
}

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ HTTP Helpers Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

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

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ System Metrics Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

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
    hostname      : os.hostname(),
    mac           : getPrimaryMac(),
    ip_address    : getPrimaryIp(),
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
    ollama_running: desiredOllamaState === 'stopped' ? false : await isOllamaRunning(),
    active_inferences: activeInferencesCurrent,
    tokens_per_sec: Math.round(tokensPerSecCurrent),
    latency_p50: Math.round(lastLatencyP50),
    ollama_params: ollamaRuntimeParams,
  };
}

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ Ollama Management Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

async function isOllamaProcessAlive() {
  try {
    if (process.platform === 'win32') {
      const { stdout } = await execAsync('tasklist /FI "IMAGENAME eq ollama.exe"', { timeout: 2000 });
      return /ollama.exe/i.test(stdout || '');
    }
    const { stdout } = await execAsync('pgrep -f "ollama serve"', { timeout: 2000 });
    return !!(stdout || '').trim();
  } catch {
    return false;
  }
}

async function isOllamaRunning() {
  return new Promise((resolve) => {
    const req = http.request({
      hostname: OLLAMA_HOST,
      port: OLLAMA_PORT,
      path: '/api/tags',
      method: 'GET',
      timeout: 2000,
    }, (res) => {
      let data = '';
      res.on('data', d => data += d);
      res.on('end', () => {
        if (res.statusCode !== 200) return resolve(false);
        try {
          const j = JSON.parse(data || '{}');
          resolve(Array.isArray(j.models));
        } catch {
          resolve(false);
        }
      });
    });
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

  // 2. Fallback Ã¢â‚¬â€ common install locations on Windows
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
  if (await isOllamaRunning()) return { success: true, message: 'Ollama dÃƒÂ©jÃƒÂ  actif' };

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
      if (running) resolve({ success: true, message: 'Ollama dÃƒÂ©marrÃƒÂ©' });
      else resolve({ success: false, message: 'Ollama n\'a pas dÃƒÂ©marrÃƒÂ© ÃƒÂ  temps' });
    }, 3000);
  });
}

async function stopOllama() {
  desiredOllamaState = 'stopped';
  if (ollamaProc) {
    try { ollamaProc.kill('SIGTERM'); } catch {}
    ollamaProc = null;
  }

  try {
    if (process.platform === 'win32') {
      await execAsync('taskkill /F /IM ollama.exe');
    } else {
      await execAsync('pkill -f "ollama serve"');
    }
  } catch {}

  // confirm stop is stable for a few seconds (avoid false success if auto-restart service is present)
  let everUp = false;
  for (let i = 0; i < 4; i++) {
    await new Promise(r => setTimeout(r, 1000));
    const running = await isOllamaRunning();
    if (running) everUp = true;
  }

  if (everUp) {
    return { success: false, message: "Ollama redÃ©marre automatiquement (service externe actif)" };
  }
  return { success: true, message: 'Ollama arrÃªtÃ©' };
}

async function pullModel(model) {
  const bin = await findOllamaBin();
  if (!bin) return { success: false, message: 'Binaire Ollama introuvable' };
  if (!await isOllamaRunning()) return { success: false, message: 'Ollama non actif' };

  return new Promise((resolve) => {
    const proc = spawn(bin, ['pull', model], { stdio: 'ignore' });
    proc.on('close', (code) => {
      if (code === 0) resolve({ success: true, message: `ModÃƒÂ¨le ${model} tÃƒÂ©lÃƒÂ©chargÃƒÂ©` });
      else resolve({ success: false, message: `Pull terminÃƒÂ© avec code ${code}` });
    });
    proc.on('error', (err) => resolve({ success: false, message: err.message }));
  });
}

async function unloadModel(model) {
  const bin = await findOllamaBin();
  if (!bin) return { success: false, message: 'Binaire Ollama introuvable' };
  try {
    await execAsync(`"${bin}" rm ${model}`, { timeout: 10_000 });
    return { success: true, message: `ModÃƒÂ¨le ${model} supprimÃƒÂ©` };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ Simulate Load Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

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
    log.ok('simulate_load: terminÃƒÂ©');
  }, (durationSec + 1) * 1000);
}

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ Network Throttle (Linux tc qdisc) Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

async function applyNetworkThrottle(iface, rate, durationSec, clear) {
  // Remove any existing tbf qdisc first (may fail silently if none exists)
  await execAsync(`tc qdisc del dev ${iface} root 2>/dev/null`).catch(() => {});

  if (clear) {
    log.ok(`network_throttle: qdisc supprimÃƒÂ© sur ${iface}`);
    return;
  }

  try {
    await execAsync(`tc qdisc add dev ${iface} root tbf rate ${rate} burst 32kb latency 400ms`);
  } catch (err) {
    // tc requires CAP_NET_ADMIN Ã¢â‚¬â€ log warning but don't crash
    log.warn(`network_throttle: tc ÃƒÂ©chouÃƒÂ© (root/CAP_NET_ADMIN requis?) Ã¢â‚¬â€ ${err.message}`);
    return;
  }

  log.info(`network_throttle: ${rate} actif sur ${iface} (${durationSec}s)`);

  setTimeout(async () => {
    await execAsync(`tc qdisc del dev ${iface} root 2>/dev/null`).catch(() => {});
    log.ok(`network_throttle: throttle supprimÃƒÂ© sur ${iface} aprÃƒÂ¨s ${durationSec}s`);
  }, durationSec * 1000);
}

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ Registration & Heartbeat Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

async function enforceDesiredOllamaState() {
  if (desiredOllamaState !== 'stopped') return;
  try {
    if (process.platform === 'win32') {
      await execAsync('taskkill /F /IM ollama.exe');
    } else {
      await execAsync('pkill -f "ollama serve"');
    }
  } catch {}
}

async function register(quiet = false) {
  if (!quiet) log.info(`Enregistrement auprÃƒÂ¨s du LB (${config.lb_url})...`);
  try {
    await enforceDesiredOllamaState();
    const metrics = await buildMetrics();
    const res = await fetchJSON(`${config.lb_url}/api/register`, {
      method: 'POST',
      body  : metrics,
    });

    if (res.status === 200 || res.status === 201) {
      registered = true;
      approved   = res.body?.status === "approved";
      return true;
    }
    if (res.status === 401 || res.status === 403) {
      log.error('Authentification refusÃƒÂ©e. VÃƒÂ©rifiez votre token worker.');
      process.exit(1);
    }
    if (!quiet) log.warn(`Enregistrement: HTTP ${res.status} Ã¢â‚¬â€ ${JSON.stringify(res.body)}`);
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
        log.ok(`${c.bold}${c.green}Worker APPROUVÃƒâ€° !${c.reset} Les requÃƒÂªtes d'infÃƒÂ©rence sont maintenant acceptÃƒÂ©es.`);
      }
      if (wasApproved && !approved) {
        log.warn(`Approbation ${c.red}rÃƒÂ©voquÃƒÂ©e${c.reset} par l'admin.`);
      }

      heartbeatCount++;

      // Ã¢â€â‚¬ Status line (se rÃƒÂ©ÃƒÂ©crit ÃƒÂ  chaque heartbeat)
      const gpuStr   = metrics.gpu_usage != null
        ? ` Ã¢â€â€š GPU:${metrics.gpu_usage}%${metrics.gpu_temp != null ? ` ${metrics.gpu_temp}Ã‚Â°C` : ''}`
        : '';
      const ollamaIcon = metrics.ollama_running
        ? `${c.green}Ã¢Å“â€œ${c.reset}`
        : `${c.red}Ã¢Å“â€”${c.reset}`;
      const stateIcon  = approved
        ? `${c.green}Ã¢â€”Â${c.reset}`
        : `${c.yellow}Ã¢â€”Â${c.reset}`;
      const stateStr   = approved
        ? `${c.green}APPROUVÃƒâ€°${c.reset}`
        : `${c.yellow}EN ATTENTE${c.reset}`;

      log.status(
        `${c.gray}[${ts()}]${c.reset} ${stateIcon} ` +
        `Ã¢â„¢Â¥ #${heartbeatCount} Ã¢â€â€š ` +
        `CPU:${metrics.cpu_usage}% RAM:${metrics.ram_pct}%${gpuStr} Ã¢â€â€š ` +
        `Ollama:${ollamaIcon} Ã¢â€â€š ${stateStr}`
      );

    } else if (res.status === 404) {
      log.warn('LB a renvoyÃƒÂ© 404 Ã¢â‚¬â€ re-enregistrement...');
      registered = false;
      await register();
    } else if (res.status === 401 || res.status === 403) {
      log.error('Heartbeat refusÃƒÂ© Ã¢â‚¬â€ le token a peut-ÃƒÂªtre ÃƒÂ©tÃƒÂ© rÃƒÂ©voquÃƒÂ©.');
      process.exit(1);
    }
  } catch (err) {
    log.warn(`Heartbeat ÃƒÂ©chouÃƒÂ©: ${err.message}`);
  }
}

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ /infer proxy Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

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

    const inferStart = Date.now();
    activeInferencesCurrent += 1;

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
      let outBytes = 0;
      ollamaRes.on("data", (chunk) => { outBytes += Buffer.byteLength(chunk); });

      
      if (payload.stream === true) {
        res.writeHead(ollamaRes.statusCode, {
          'Content-Type': ollamaRes.headers['content-type'] || 'application/json',
        });
        ollamaRes.pipe(res);
        ollamaRes.on('end', () => {
          const durMs = Math.max(1, Date.now() - inferStart);
          _latSamples.push(durMs);
          if (_latSamples.length > 50) _latSamples.shift();
          const sorted=[..._latSamples].sort((a,b)=>a-b);
          lastLatencyP50 = sorted[Math.floor(sorted.length*0.5)] || durMs;
          activeInferencesCurrent = Math.max(0, activeInferencesCurrent - 1);
        });
        return;
      }

      // Non-stream: buffer, parse JSON, attach metrics.
      const chunks = [];
      ollamaRes.on('data', (chunk) => { chunks.push(chunk); });
      ollamaRes.on('end', () => {
        const durMs = Math.max(1, Date.now() - inferStart);
        const raw = Buffer.concat(chunks).toString('utf8');
        let obj;
        try { obj = JSON.parse(raw); } catch { obj = { raw }; }

        // attach timing metrics
        obj._metrics = obj._metrics || {};
        obj._metrics.ollama_ms = durMs;

        // update rolling stats
        const outBytes = Buffer.byteLength(raw);
        const estTokens = Math.max(1, Math.round(outBytes / 4));
        const tps = (estTokens * 1000) / durMs;
        _tpsSamples.push(tps);
        if (_tpsSamples.length > 20) _tpsSamples.shift();
        tokensPerSecCurrent = _tpsSamples.reduce((a,b)=>a+b,0) / _tpsSamples.length;

        _latSamples.push(durMs);
        if (_latSamples.length > 50) _latSamples.shift();
        const sorted=[..._latSamples].sort((a,b)=>a-b);
        lastLatencyP50 = sorted[Math.floor(sorted.length*0.5)] || durMs;

        activeInferencesCurrent = Math.max(0, activeInferencesCurrent - 1);

        const bodyOut = JSON.stringify(obj);
        res.writeHead(ollamaRes.statusCode, {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(bodyOut),
        });
        res.end(bodyOut);
      });

    });

    ollamaReq.on('error', (err) => {
      activeInferencesCurrent = Math.max(0, activeInferencesCurrent - 1);
      if (!res.headersSent) {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Ollama proxy error', detail: err.message }));
      }
    });

    ollamaReq.write(ollamaBody);
    ollamaReq.end();
  });
}

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ /command handler Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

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
    log.info(`Commande reÃƒÂ§ue: ${command}`, args || '');

    // Ã¢â€â‚¬Ã¢â€â‚¬ ollama_start : rÃƒÂ©pondre immÃƒÂ©diatement puis dÃƒÂ©marrer en arriÃƒÂ¨re-plan Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
    // findOllamaBin() + startOllama() peuvent prendre 5-10s ; si on attend,
    // la requÃƒÂªte HTTP expire cÃƒÂ´tÃƒÂ© dashboard avant la rÃƒÂ©ponse.
    if (command === 'ollama_start') {
      desiredOllamaState = 'running';
      if (await isOllamaRunning()) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, message: 'Ollama dÃƒÂ©jÃƒÂ  actif' }));
        return;
      }
      // RÃƒÂ©pondre tout de suite Ã¢â‚¬â€ le polling /status captera le changement
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, message: 'DÃƒÂ©marrage Ollama en coursÃ¢â‚¬Â¦' }));
      // DÃƒÂ©marrer en tÃƒÂ¢che de fond
      startOllama().then(r => {
        if (r.success) log.ok(`Ollama dÃƒÂ©marrÃƒÂ© : ${r.message}`);
        else            log.warn(`Ollama non dÃƒÂ©marrÃƒÂ© : ${r.message}`);
      }).catch(err => log.error('startOllama error:', err.message));
      return;
    }

    // Ã¢â€â‚¬Ã¢â€â‚¬ simulate_load : stress CPU fire-and-forget Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
    if (command === 'simulate_load') {
      const workers  = Math.min(Math.max(1, parseInt(args?.workers       || '4')),  os.cpus().length);
      const duration = Math.min(Math.max(1, parseInt(args?.duration_sec  || '30')), 300);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, message: `Simulation charge: ${workers} worker(s) pendant ${duration}s` }));
      startSimulateLoad(workers, duration);
      return;
    }

    // Ã¢â€â‚¬Ã¢â€â‚¬ network_throttle : tc qdisc (Linux uniquement) Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
    if (command === 'network_throttle') {
      if (process.platform === 'win32') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: 'Throttling rÃƒÂ©seau non supportÃƒÂ© sur Windows' }));
        return;
      }
      // Sanitize inputs Ã¢â‚¬â€ prevent shell injection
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
          ? `Throttle supprimÃƒÂ© sur ${iface}`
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
      case 'set_params':
        ollamaRuntimeParams = {
          ...ollamaRuntimeParams,
          ...(args && typeof args === 'object' ? args : {}),
        };
        result = { success: true, message: 'Paramètres Ollama mis à jour', params: ollamaRuntimeParams };
        break;
      case 'restart_agent':
        result = { success: true, message: 'RedÃƒÂ©marrage de l\'agent...' };
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(result));
        log.warn('RedÃƒÂ©marrage demandÃƒÂ© par le LB. Sortie (le superviseur doit relancer).');
        setTimeout(() => process.exit(0), 500);
        return;
      default:
        result = { success: false, message: `Commande inconnue: ${command}` };
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result));
  });
}

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ /status handler Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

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

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ HTTP Server Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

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
    if (req.method === 'GET'  && url === '/ollama/logs') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ lines: runtimeLogs.slice(-200) }));
    }
    if (req.method === 'GET'  && url === '/discover') {
      // Auto-discovery endpoint Ã¢â‚¬â€ retourne l'URL du LB dÃƒÂ©tectÃƒÂ©e par UDP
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
    log.ok(`Serveur infÃƒÂ©rence actif Ã¢â€ â€™ http://0.0.0.0:${INFER_PORT}`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      log.error(`Port ${INFER_PORT} dÃƒÂ©jÃƒÂ  utilisÃƒÂ©. Un autre agent est-il actif ?`);
      process.exit(1);
    }
    log.error('Erreur serveur:', err);
  });

  return server;
}

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ Main Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

async function main() {
  // Ã¢â€â‚¬Ã¢â€â‚¬ Banner Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
  console.log('');
  console.log(`${c.cyan}${c.bold}Ã¢â€¢â€Ã¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢â€”${c.reset}`);
  console.log(`${c.cyan}${c.bold}Ã¢â€¢â€˜${c.reset}  ${c.bold}AI Fleet Control${c.reset} Ã¢â‚¬â€ ${c.cyan}Worker Agent${c.reset} v${AGENT_VERSION}          ${c.cyan}${c.bold}Ã¢â€¢â€˜${c.reset}`);
  console.log(`${c.cyan}${c.bold}Ã¢â€¢Å¡Ã¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢ÂÃ¢â€¢Â${c.reset}`);
  console.log('');

  // Ã¢â€â‚¬Ã¢â€â‚¬ Config Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
  config = loadConfig();
  if (!config) {
    // No UDP scanning Ã¢â‚¬â€ user pastes a connection string from the dashboard
    config = await runSetupWizard();
  } else {
    console.log(`  ${c.gray}HÃƒÂ´te      :${c.reset} ${c.bold}${config.hostname}${c.reset}`);
    console.log(`  ${c.gray}Worker ID :${c.reset} ${c.dim}${config.worker_id}${c.reset}`);
    console.log(`  ${c.gray}LB URL    :${c.reset} ${config.lb_url}`);
    console.log('');
  }

  workerId = config.worker_id;
  await ensureLbUrlReachable();

  // Ã¢â€â‚¬Ã¢â€â‚¬ DÃƒÂ©marrage du serveur HTTP local Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
  startServer();

  // Ã¢â€â‚¬Ã¢â€â‚¬ VÃƒÂ©rifications systÃƒÂ¨me Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
  console.log(`  ${c.bold}VÃƒÂ©rifications systÃƒÂ¨me${c.reset}`);
  console.log(`  ${'Ã¢â€â‚¬'.repeat(50)}`);

  // 1. Ollama installÃƒÂ© ?
  const ollamaBin = await findOllamaBin();
  if (ollamaBin) {
    console.log(`  ${c.green}Ã¢Å“â€œ${c.reset}  Ollama installÃƒÂ©       ${c.dim}${ollamaBin}${c.reset}`);
  } else {
    console.log(`  ${c.yellow}Ã¢Å¡Â ${c.reset}  Ollama ${c.yellow}non trouvÃƒÂ©${c.reset}        TÃƒÂ©lÃƒÂ©chargez Ollama sur ollama.com`);
  }

  // 2. Ollama serve actif ? Sinon, dÃƒÂ©marrage automatique
  const ollamaRunning = await isOllamaRunning();
  if (ollamaRunning) {
    const models   = await getOllamaModels();
    const modelStr = models.length
      ? models.slice(0, 3).join(', ') + (models.length > 3 ? ` +${models.length - 3}` : '')
      : 'aucun modÃƒÂ¨le';
    console.log(`  ${c.green}Ã¢Å“â€œ${c.reset}  Ollama serve          ${c.dim}${modelStr}${c.reset}`);
  } else if (ollamaBin) {
    console.log(`  ${c.yellow}Ã¢Å¡Â ${c.reset}  Ollama non actif      DÃƒÂ©marrage automatique...`);
    const result = await startOllama();
    if (result.success) {
      const models   = await getOllamaModels();
      const modelStr = models.length ? models.slice(0, 3).join(', ') : 'aucun modÃƒÂ¨le';
      console.log(`  ${c.green}Ã¢Å“â€œ${c.reset}  Ollama dÃƒÂ©marrÃƒÂ©        ${c.dim}${modelStr}${c.reset}`);
    } else {
      console.log(`  ${c.red}Ã¢Å“â€”${c.reset}  Ollama non dÃƒÂ©marrÃƒÂ©    ${result.message}`);
    }
  } else {
    console.log(`  ${c.red}Ã¢Å“â€”${c.reset}  Ollama indisponible   Installez Ollama pour activer l'infÃƒÂ©rence`);
  }

  // 3. Connexion au Load Balancer
  process.stdout.write(`  ${c.yellow}Ã¢ÂÂ³${c.reset}  Load Balancer         Connexion en cours...`);

  let regOk = await register(true);
  let retries = 0;
  while (!regOk) {
    retries++;
    process.stdout.write(`\r  ${c.yellow}Ã¢Å¡Â ${c.reset}  Load Balancer         Tentative ${retries} dans ${REGISTER_RETRY_MS / 1000}s... ${c.dim}(${config.lb_url})${c.reset}  `);
    const delayMs = Math.min(REGISTER_RETRY_MS * retries, 60_000);
    await new Promise(r => setTimeout(r, delayMs));
    regOk = await register(true);
  }
  process.stdout.write('\x1b[2K\r');

  console.log(`  ${c.green}Ã¢Å“â€œ${c.reset}  Load Balancer         ${c.dim}${config.lb_url}${c.reset}`);

  // 4. Statut d'approbation
  if (approved) {
    console.log(`  ${c.green}Ã¢Å“â€œ${c.reset}  Statut worker         ${c.green}${c.bold}APPROUVÃƒâ€°${c.reset} Ã¢â‚¬â€ infÃƒÂ©rence active`);
  } else {
    console.log(`  ${c.yellow}Ã¢Å¡Â ${c.reset}  Statut worker         ${c.yellow}EN ATTENTE${c.reset} Ã¢â‚¬â€ approuvez "${config.hostname}" dans le dashboard`);
  }

  console.log(`  ${'Ã¢â€â‚¬'.repeat(50)}`);
  console.log('');
  log.info(`Agent actif. Ctrl+C pour arrÃƒÂªter.`);

  if (!approved) {
    log.warn(`En attente d'approbation admin. Le worker "${c.bold}${config.hostname}${c.reset}" apparaÃƒÂ®t dans la section "Worker Approvals" du dashboard.`);
  }

  // Ã¢â€â‚¬Ã¢â€â‚¬ Boucle heartbeat Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
  setInterval(heartbeat, HEARTBEAT_MS);
}

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ UDP Auto-Discovery Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
// Ãƒâ€°coute les broadcasts UDP du LB (port 8888) et stocke l'URL dÃƒÂ©couverte.
// Le SetupWizard interroge GET /discover sur localhost:8091 pour l'obtenir.

// Tester une URL LB Ã¢â‚¬â€ retourne true si /api/status rÃƒÂ©pond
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
    log.warn(`[UDP] Ãƒâ€°coute impossible: ${e.message}`);
    sock.close();
  });
  sock.on('message', async (buf) => {
    try {
      const msg = JSON.parse(buf.toString());
      if (msg.type !== 'lb_announce') return;

      // Nouveau format : urls[] (tableau) ou ancien format : url (chaÃƒÂ®ne)
      const candidates = Array.isArray(msg.urls) ? msg.urls : (msg.url ? [msg.url] : []);
      if (candidates.length === 0) return;

      // DÃƒÂ©jÃƒÂ  un LB confirmÃƒÂ© Ã¢â‚¬â€ ignorer
      if (discoveredLbUrl) return;

      // Tester chaque IP dans l'ordre Ã¢â‚¬â€ LAN d'abord (le LB les envoie dÃƒÂ©jÃƒÂ  triÃƒÂ©es)
      for (const url of candidates) {
        const ok = await pingLb(url);
        if (ok) {
          discoveredLbUrl = url;
          log.info(`[UDP] LB joignable Ã¢â€ â€™ ${url}`);
          break;
        }
      }
    } catch { /* ignore malformed packets */ }
  });
  sock.bind(UDP_ANNOUNCE_PORT, '0.0.0.0', () => {
    log.info(`[UDP] Ãƒâ€°coute auto-discovery sur port ${UDP_ANNOUNCE_PORT}`);
  });
}

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ Graceful Shutdown Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

process.on('SIGINT',  () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

async function shutdown(signal) {
  _clearStatus();
  console.log('');
  log.warn(`Signal ${signal} reÃƒÂ§u Ã¢â‚¬â€ arrÃƒÂªt propre...`);
  if (ollamaProc) {
    ollamaProc.kill('SIGTERM');
    log.info('Processus Ollama gÃƒÂ©rÃƒÂ© par l\'agent arrÃƒÂªtÃƒÂ©.');
  }
  process.exit(0);
}

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ Unhandled errors Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

process.on('unhandledRejection', (err) => {
  log.error('Rejet non gÃƒÂ©rÃƒÂ©:', err?.message || err);
});
process.on('uncaughtException', (err) => {
  log.error('Exception non capturÃƒÂ©e:', err.message);
});

main().catch(err => {
  console.error('[FATAL]', err);
  process.exit(1);
});






