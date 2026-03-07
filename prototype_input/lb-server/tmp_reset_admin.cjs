const path=require('path');const os=require('os');const {DatabaseSync}=require('node:sqlite');const bcrypt=require('bcryptjs');
const db=new DatabaseSync(path.join(os.homedir(),'.lb-server','lb.db'));
const hash=bcrypt.hashSync('Admin#12345',12);
db.prepare("UPDATE admin SET username='admin', pass_hash=? WHERE id=1").run(hash);
console.log('OK');
