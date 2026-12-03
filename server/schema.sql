CREATE TABLE IF NOT EXISTS patients (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, age INTEGER NOT NULL CHECK(age BETWEEN 0 AND 125),
  ward TEXT NOT NULL, symptoms TEXT NOT NULL DEFAULT '', createdAt TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1))
);
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('doctor','nurse','patient','admin')),
  patientId TEXT REFERENCES patients(id), language TEXT NOT NULL DEFAULT 'en' CHECK(language IN ('en','kn')),
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1))
);
CREATE TABLE IF NOT EXISTS assignments (
  userId TEXT NOT NULL REFERENCES users(id), patientId TEXT NOT NULL REFERENCES patients(id),
  PRIMARY KEY(userId,patientId)
);
CREATE TABLE IF NOT EXISTS vitals (
  id TEXT PRIMARY KEY, patientId TEXT NOT NULL REFERENCES patients(id), actorId TEXT NOT NULL REFERENCES users(id),
  hr REAL NOT NULL CHECK(hr BETWEEN 20 AND 250), spo2 REAL NOT NULL CHECK(spo2 BETWEEN 50 AND 100),
  temp REAL NOT NULL CHECK(temp BETWEEN 30 AND 45), source TEXT NOT NULL CHECK(source IN ('manual','simulator','seed')),
  recordedAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS vitals_by_patient_time ON vitals(patientId, recordedAt DESC);
CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY, patientId TEXT NOT NULL REFERENCES patients(id), authorId TEXT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL, fileName TEXT NOT NULL, mime TEXT NOT NULL, original BLOB NOT NULL, text TEXT NOT NULL, method TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','reviewed')), reviewedAt TEXT,
  reviewerId TEXT REFERENCES users(id), createdAt TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 0, reportedOn TEXT
);
CREATE INDEX IF NOT EXISTS reports_by_patient_time ON reports(patientId, createdAt DESC);
CREATE TABLE IF NOT EXISTS results (
  id INTEGER PRIMARY KEY, reportId TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE, name TEXT NOT NULL,
  value REAL, unit TEXT NOT NULL, low REAL, high REAL, status TEXT NOT NULL CHECK(status IN ('low','high','in-range','unknown')),
  source TEXT NOT NULL, page INTEGER, uncertain INTEGER NOT NULL DEFAULT 0 CHECK(uncertain IN (0,1)),
  CHECK(low IS NULL OR high IS NULL OR low <= high)
);
CREATE INDEX IF NOT EXISTS results_by_report ON results(reportId);
CREATE TABLE IF NOT EXISTS alerts (
  id TEXT PRIMARY KEY, patientId TEXT NOT NULL REFERENCES patients(id), rule TEXT NOT NULL, title TEXT NOT NULL,
  severity TEXT NOT NULL CHECK(severity IN ('high','watch')), status TEXT NOT NULL DEFAULT 'Detected'
    CHECK(status IN ('Detected','Assigned','Acknowledged','Reviewed','Follow-up scheduled','Resolved')),
  details TEXT NOT NULL, source TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 1 CHECK(count >= 1),
  assigneeId TEXT REFERENCES users(id), note TEXT NOT NULL DEFAULT '', createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS alerts_open_rule ON alerts(patientId, rule, source) WHERE status != 'Resolved';
CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY, patientId TEXT NOT NULL REFERENCES patients(id), alertId TEXT REFERENCES alerts(id),
  reportId TEXT REFERENCES reports(id), assigneeId TEXT NOT NULL REFERENCES users(id), creatorId TEXT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL, dueAt TEXT NOT NULL, completedAt TEXT, createdAt TEXT NOT NULL,
  CHECK(alertId IS NULL OR reportId IS NULL)
);
CREATE INDEX IF NOT EXISTS tasks_by_patient_due ON tasks(patientId,dueAt);
CREATE INDEX IF NOT EXISTS tasks_by_alert ON tasks(alertId);
CREATE TABLE IF NOT EXISTS appointments (
  id TEXT PRIMARY KEY, patientId TEXT NOT NULL REFERENCES patients(id), creatorId TEXT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL, scheduledAt TEXT NOT NULL, location TEXT NOT NULL, cancelledAt TEXT, createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS appointments_by_patient_time ON appointments(patientId, scheduledAt);
CREATE TABLE IF NOT EXISTS notes (
  id TEXT PRIMARY KEY, patientId TEXT NOT NULL REFERENCES patients(id), actorId TEXT NOT NULL REFERENCES users(id),
  text TEXT NOT NULL, createdAt TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY, patientId TEXT NOT NULL REFERENCES patients(id), authorId TEXT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL CHECK(kind IN ('briefing','handover')), text TEXT NOT NULL, sources TEXT NOT NULL, createdAt TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('draft','approved')), approvedAt TEXT, approverId TEXT REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY, patientId TEXT REFERENCES patients(id), actorId TEXT REFERENCES users(id),
  type TEXT NOT NULL, details TEXT NOT NULL, source TEXT NOT NULL, createdAt TEXT NOT NULL,
  audience TEXT NOT NULL DEFAULT 'staff' CHECK(audience IN ('staff','patient'))
);
CREATE INDEX IF NOT EXISTS events_by_patient_time ON events(patientId,createdAt DESC);
CREATE TABLE IF NOT EXISTS sessions (
  tokenHash TEXT PRIMARY KEY, userId TEXT NOT NULL REFERENCES users(id), expiresAt TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS simulator (
  patientId TEXT PRIMARY KEY REFERENCES patients(id), actorId TEXT NOT NULL REFERENCES users(id),
  scenario TEXT NOT NULL CHECK(scenario IN ('stable','deterioration','recovery','missing','custom')),
  intervalSeconds INTEGER NOT NULL CHECK(intervalSeconds BETWEEN 1 AND 120), nextAt TEXT NOT NULL,
  step INTEGER NOT NULL DEFAULT 0, settings TEXT NOT NULL DEFAULT '{}',
  paused INTEGER NOT NULL DEFAULT 0 CHECK(paused IN (0,1))
);
CREATE TABLE IF NOT EXISTS config (key TEXT PRIMARY KEY, value TEXT NOT NULL);
