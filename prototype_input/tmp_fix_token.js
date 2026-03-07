const path = require('path');
const os = require('os');
const fs = require('fs');
const crypto = require('crypto');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');

const dbPath = path.join(os.homedir(), '.lb-server', 'lb.db');
const cfgPath = path.join(os.homedir(), '.lb-worker', 'config.json');

const db = new Database(dbPath);
const token = crypto.randomBytes(32).toString('hex');
const tokenHash = bcrypt.hashSync(token, 10);
const hint = token.slice(0,6) + '...';
const id = crypto.randomUUID().replace(/-/g,'');
const label = 'auto-worker-token';

// revoke previous auto tokens
try { db.prepare("UPDATE worker_tokens SET revoked = 1 WHERE label = ?").run(label); } catch {}

db.prepare("INSERT INTO worker_tokens (id,label,token_hash,token_hint,created_at,revoked) VALUES (?,?,?,?,datetime('now'),0)")
  .run(id,label,tokenHash,hint);

let cfg = { lb_url:'http://127.0.0.1:8090', worker_token:token, worker_id:'', hostname:os.hostname(), mac:'00:50:56:c0:00:01', version:'1.0.0' };
if (fs.existsSync(cfgPath)) {
  cfg = { ...cfg, ...JSON.parse(fs.readFileSync(cfgPath,'utf8')) };
  cfg.lb_url = 'http://127.0.0.1:8090';
  cfg.worker_token = token;
}
cfg.worker_id = crypto.createHash('sha256').update(`${cfg.mac}:${cfg.hostname}:${token}`).digest('hex').slice(0,32);
fs.mkdirSync(path.dirname(cfgPath), { recursive: true });
fs.writeFileSync(cfgPath, JSON.stringify(cfg,null,2));

console.log(JSON.stringify({ok:true, token_hint:hint, worker_id:cfg.worker_id, cfgPath, dbPath}));
