const fs = require('fs');
const p = 'C:/Users/Nika/Documents/Projet/Crew ai/load_balancer/prototype_input/worker-agent/agent.js';
let c = fs.readFileSync(p, 'utf8');
const bad = 'const server = http.createServer((req, res) => {`r`n    res.setHeader("Access-Control-Allow-Origin", "*");`r`n    res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-LB-Request");`r`n    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");`r`n    if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }';
const good = 'const server = http.createServer((req, res) => {\n    res.setHeader("Access-Control-Allow-Origin", "*");\n    res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-LB-Request");\n    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");\n    if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }';
if (!c.includes(bad)) {
  console.log('BAD_NOT_FOUND');
  process.exit(1);
}
c = c.replace(bad, good);
fs.writeFileSync(p, c, 'utf8');
console.log('OK');
