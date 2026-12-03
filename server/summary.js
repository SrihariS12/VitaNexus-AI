import { now } from './db.js';

export function buildDocument(db, patient, kind) {
  const patientId = patient.id;
  const vitals = db.prepare('SELECT * FROM vitals WHERE patientId = ? ORDER BY recordedAt DESC LIMIT 2').all(patientId);
  const reports = db.prepare('SELECT id,title,status,createdAt FROM reports WHERE patientId = ? ORDER BY createdAt DESC LIMIT 6').all(patientId);
  const flags = db.prepare(`SELECT r.id,r.title,r.reviewedAt,x.name,x.value,x.unit,x.status FROM results x
    JOIN reports r ON r.id=x.reportId WHERE r.patientId=? AND r.status='reviewed' AND x.status IN ('low','high')
    ORDER BY r.reviewedAt DESC LIMIT 6`).all(patientId);
  const alerts = db.prepare("SELECT * FROM alerts WHERE patientId = ? AND status != 'Resolved' ORDER BY updatedAt DESC LIMIT 8").all(patientId);
  const tasks = db.prepare('SELECT * FROM tasks WHERE patientId = ? AND completedAt IS NULL ORDER BY dueAt LIMIT 8').all(patientId);
  const notes = db.prepare('SELECT * FROM notes WHERE patientId = ? ORDER BY createdAt DESC LIMIT 4').all(patientId);
  const appointments = db.prepare('SELECT * FROM appointments WHERE patientId = ? AND scheduledAt >= ? AND cancelledAt IS NULL ORDER BY scheduledAt LIMIT 4').all(patientId,now());
  const describe = (rows,format) => rows.length ? rows.map(item => '- '+format(item)).join('\n') : '- No matching records.';
  const latestVitals = describe(vitals,v => `[${v.recordedAt}, ${v.source}] Pulse ${v.hr} bpm, SpO₂ ${v.spo2}%, temperature ${v.temp} °C.`);
  const delta = vitals.length === 2 && vitals[0].source === vitals[1].source ? 
    `Recorded change from previous reading: ${vitals[0].hr-vitals[1].hr} bpm pulse, ${vitals[0].spo2-vitals[1].spo2} percentage points SpO₂, ${(vitals[0].temp-vitals[1].temp).toFixed(1)} °C.\n` : '';
  const patientIntro = `${patient.name} · ${patient.id} · ${patient.ward}.\nRecorded symptoms: ${patient.symptoms || 'No information recorded.'}`;
  const reportText = describe(reports,r=>`[${r.createdAt}] ${r.title} (${r.status}).`) + '\n' + describe(flags,x=>`[${x.reviewedAt}, ${x.title}] ${x.name}: ${x.value} ${x.unit} (${x.status} vs. report interval).`);
  const alertText = describe(alerts,a=>`[${a.updatedAt}, ${a.source}] ${a.title} (${a.status}, ${a.count} detection(s)). ${a.details}`);
  const noteText = describe(notes,n=>`[${n.createdAt}] ${n.text}`);
  const future = describe(tasks,t=>`[Due ${t.dueAt}] ${t.title}.`) + '\n' + describe(appointments,a=>`[${a.scheduledAt}] ${a.title}.`);
  const text = kind === 'handover'
    ? `Situation\n${patientIntro}\n\nBackground\n${noteText}\n\nAssessment — recorded observations\n${latestVitals}\n${delta}${alertText}\n${reportText}\n\nRecommendation — recorded next actions\n${future}`
    : `Patient overview\n${patientIntro}\n\nVitals and changes\n${latestVitals}\n${delta}\nReport history and flags\n${reportText}\n\nRecent clinical notes\n${noteText}\n\nUnresolved alerts\n${alertText}\n\nTasks and appointments\n${future}`;
  return { text, sources: JSON.stringify({
    vitals: vitals.map(v => v.id), reports: reports.map(r => r.id), alerts: alerts.map(a => a.id),
    tasks: tasks.map(t => t.id), notes: notes.map(n => n.id), appointments: appointments.map(a => a.id),
  }) };
}
