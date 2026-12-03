import { openDatabase,transaction } from './db.js';
import { resetDemo } from './seed.js';
const db=openDatabase();
if (process.argv.includes('--reset')) transaction(db,()=>resetDemo(db));
const total=db.prepare('SELECT COUNT(*) AS total FROM patients').get().total;
console.log(`SQLite is ready with ${total} patient records.`);
db.close();
