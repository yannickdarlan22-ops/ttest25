const path=require('path');
const os=require('os');
const { DatabaseSync } = require('node:sqlite');
const db=new DatabaseSync(path.join(os.homedir(), '.lb-server','lb.db'));
const rows=db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all();
console.log(JSON.stringify(rows));
