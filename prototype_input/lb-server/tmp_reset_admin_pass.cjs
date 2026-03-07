const path=require('path');
const os=require('os');
const { DatabaseSync } = require('node:sqlite');
const bcrypt=require('bcryptjs');
const db=new DatabaseSync(path.join(os.homedir(), '.lb-server','lb.db'));
const hash=bcrypt.hashSync('Admin#12345',10);
// ensure admin user exists and reset password deterministically for test
const row=db.prepare("SELECT id FROM admin_users WHERE username='admin'").get();
if(row){
  db.prepare("UPDATE admin_users SET password_hash=? WHERE username='admin'").run(hash);
} else {
  db.prepare("INSERT INTO admin_users (id,username,password_hash,role,created_at) VALUES (?,?,?,?,unixepoch())").run('adm_test','admin',hash,'admin');
}
console.log(JSON.stringify({ok:true,password:'Admin#12345'}));
