const path = require('path');
const os = require('os');
const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync(path.join(os.homedir(), '.lb-server', 'lb.db'));
const rows = db.prepare('SELECT id,name,status,last_seen FROM workers ORDER BY datetime(last_seen) DESC LIMIT 5').all();
console.log(JSON.stringify(rows));
