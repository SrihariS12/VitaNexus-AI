import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { seedDemo } from './seed.js';

export function openDatabase(location = process.env.VITA_DB || '.data/vitanexus.sqlite') {
  if (location !== ':memory:') mkdirSync(dirname(resolve(location)), { recursive: true });
  const db = new DatabaseSync(location);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL;');
  const schema=readFileSync(new URL('schema.sql', import.meta.url), 'utf8');
  db.exec(schema);
  migrateSimulator(db,schema);
  transaction(db, () => {
    if(!db.prepare('PRAGMA table_info(reports)').all().some(column=>column.name==='reportedOn'))db.exec('ALTER TABLE reports ADD COLUMN reportedOn TEXT');
    if (!db.prepare('SELECT 1 FROM config WHERE key = ?').get('seeded')) {
      seedDemo(db);
      db.prepare('INSERT INTO config VALUES (?,?)').run('seeded', '1');
    }
  });
  return db;
}

function migrateSimulator(db,schema) {
  if (db.prepare('PRAGMA table_info(simulator)').all().some(column=>column.name==='paused'))return;
  transaction(db,()=>{
    if (db.prepare('PRAGMA table_info(simulator)').all().some(column=>column.name==='paused'))return;
    db.exec('ALTER TABLE simulator RENAME TO simulator_previous');
    db.exec(schema);
    db.exec(`INSERT INTO simulator(patientId,actorId,scenario,intervalSeconds,nextAt,step,settings,paused)
      SELECT patientId,actorId,scenario,intervalSeconds,nextAt,step,settings,1 FROM simulator_previous;
      DROP TABLE simulator_previous;`);
  });
}

export function transaction(db, callback) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = callback();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export const now = () => new Date().toISOString();
export const id = () => randomUUID();

export function event(db, patientId, actor, type, details, source, audience = 'staff', at = now()) {
  db.prepare(`INSERT INTO events(patientId, actorId, type, details, source, createdAt, audience)
    VALUES (?,?,?,?,?,?,?)`).run(patientId, actor, type, details, source, at, audience);
}
