const path=require('path');
const os=require('os');
const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync(path.join(os.homedir(), '.lb-server', 'lb.db'));
const row = db.prepare("SELECT id,name,status,last_seen FROM workers ORDER BY last_seen DESC LIMIT 1").get();
console.log(JSON.stringify(row || null));
