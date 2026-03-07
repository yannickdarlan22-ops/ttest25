const path=require('path');const os=require('os');const {DatabaseSync}=require('node:sqlite');
const db=new DatabaseSync(path.join(os.homedir(), '.lb-server','lb.db'));
const row=db.prepare("SELECT id FROM workers ORDER BY last_seen DESC LIMIT 1").get();
if(row){ db.prepare("UPDATE workers SET status='pending' WHERE id=?").run(row.id); console.log(JSON.stringify({ok:true,id:row.id,status:'pending'})); }
else { console.log(JSON.stringify({ok:false,error:'no worker'})); }
