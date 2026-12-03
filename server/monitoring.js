import { evaluateWarning, defaultRules } from './rules.js';
import { id, now, event, transaction } from './db.js';

export function getRules(db) {
  const record = db.prepare("SELECT value FROM config WHERE key = 'warning-rules'").get();
  return record ? JSON.parse(record.value) : defaultRules;
}

export function flagAlert(db, { patientId, actorId, rule, title, severity, details, source, at = now() }) {
  const existing = db.prepare("SELECT * FROM alerts WHERE patientId = ? AND rule = ? AND source = ? AND status != 'Resolved'").get(patientId,rule,source);
  if (existing) {
    db.prepare("UPDATE alerts SET count = count + 1, severity = ?, details = ?, updatedAt = ? WHERE id = ?")
      .run(existing.severity === 'high' ? 'high' : severity, details, at, existing.id);
    event(db,patientId,actorId,'Alert repeated',details,source,'staff',at);
    return existing.id;
  }
  const alertId = id();
  db.prepare(`INSERT INTO alerts(id,patientId,rule,title,severity,details,source,createdAt,updatedAt)
    VALUES (?,?,?,?,?,?,?,?,?)`).run(alertId,patientId,rule,title,severity,details,source,at,at);
  event(db,patientId,actorId,'Alert detected',details,source,'staff',at);
  return alertId;
}

export function recordVital(db, { patientId, actorId, hr, spo2, temp, source, recordedAt = now() }) {
  const previous = db.prepare(`SELECT * FROM vitals WHERE patientId = ? AND source = ? AND recordedAt < ?
    ORDER BY recordedAt DESC LIMIT 1`).get(patientId,source,recordedAt);
  const vitalId = id();
  db.prepare('INSERT INTO vitals VALUES (?,?,?,?,?,?,?,?)').run(vitalId,patientId,actorId,hr,spo2,temp,source,recordedAt);
  event(db,patientId,actorId,'Vital reading',`${hr} bpm · ${spo2}% SpO₂ · ${temp} °C`,source,'staff',recordedAt);
  const warning = evaluateWarning({ hr,spo2,temp,recordedAt,source },previous,getRules(db));
  if (warning.score) flagAlert(db, {
    patientId,actorId,rule:'vitals',title:'Vital readings need review',severity:warning.severity,
    details:`Demo score ${warning.score}. ${warning.triggers.map(trigger => trigger.text).join('. ')}.`,source,at:recordedAt,
  });
  return { vitalId, warning };
}

const scenarios = {
  stable: [[82,97,36.8],[84,98,36.9],[80,97,36.7]],
  deterioration: [[116,91,38.2],[124,88,38.8],[128,86,39.3],[130,85,39.4]],
  recovery: [[110,92,38.0],[97,94,37.8],[88,96,37.3],[82,98,36.9]],
};

export function simulationTick(db, at = now()) {
  if (!db.prepare('SELECT 1 FROM simulator WHERE paused=0 AND nextAt <= ? LIMIT 1').get(at)) return;
  transaction(db, () => {
    const due = db.prepare(`SELECT s.*, p.active AS patientActive,u.active AS userActive,a.userId AS assigned
      FROM simulator s JOIN patients p ON p.id=s.patientId JOIN users u ON u.id=s.actorId
      LEFT JOIN assignments a ON a.userId=s.actorId AND a.patientId=s.patientId WHERE s.paused=0 AND s.nextAt <= ?`).all(at);
    for (const item of due) {
      if (!item.patientActive || !item.userActive || !item.assigned) {
        db.prepare('DELETE FROM simulator WHERE patientId = ?').run(item.patientId);
        continue;
      }
      const elapsed=Date.parse(at)-Date.parse(item.nextAt);
      const readingAt=elapsed<item.intervalSeconds*1000?item.nextAt:at;
      const entry = { patientId:item.patientId,actorId:item.actorId,source:'simulator' };
      if (item.scenario === 'missing') {
        flagAlert(db,{ ...entry,rule:'missing',title:'Expected simulator reading missing',severity:'watch',
          details:`No synthetic reading arrived during the ${item.intervalSeconds}-second demonstration interval.`,at:readingAt });
      } else {
        const data = scenarios[item.scenario];
        const settings = JSON.parse(item.settings);
        const [hr,spo2,temp] = data ? data[Math.min(item.step,data.length-1)] : [settings.hr,settings.spo2,settings.temp];
        recordVital(db,{ ...entry,hr,spo2,temp,recordedAt:readingAt });
      }
      const nextAt = new Date(Date.parse(readingAt)+item.intervalSeconds*1000).toISOString();
      const step = item.scenario === 'stable' ? (item.step+1)%scenarios.stable.length : Math.min(item.step+1,1000);
      db.prepare('UPDATE simulator SET step = ?, nextAt = ? WHERE patientId = ?').run(step,nextAt,item.patientId);
    }
  });
}
