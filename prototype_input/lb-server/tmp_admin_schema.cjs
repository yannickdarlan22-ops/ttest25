const path=require('path');
const os=require('os');
const { DatabaseSync } = require('node:sqlite');
const db=new DatabaseSync(path.join(os.homedir(), '.lb-server','lb.db'));
const schema=db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='admin'").get();
const rows=db.prepare("SELECT * FROM admin").all();
console.log(JSON.stringify({schema,rows}));
