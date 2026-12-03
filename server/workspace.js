import { now } from './db.js';
import { getRules } from './monitoring.js';

export function workspace(db,user) {
  if (user.role === 'admin') {
    return {
      user,
      patients:db.prepare('SELECT id,name,age,ward,symptoms,active FROM patients ORDER BY name').all(),
      staff:db.prepare("SELECT id,name,role,active FROM users WHERE role IN ('doctor','nurse') ORDER BY name").all(),
      assignments:db.prepare('SELECT userId,patientId FROM assignments ORDER BY patientId').all(),
      events:db.prepare(`SELECT e.id,e.patientId,e.type,e.createdAt,e.source,u.name AS actor FROM events e
        LEFT JOIN users u ON e.actorId=u.id ORDER BY e.id DESC LIMIT 200`).all(),
      // Operational totals only; no financial, occupancy or staffing claims
      // beyond what the persisted workflow records actually support.
      operational:{
        openTasks:db.prepare('SELECT COUNT(*) AS total FROM tasks WHERE completedAt IS NULL').get().total,
        openAlerts:db.prepare("SELECT COUNT(*) AS total FROM alerts WHERE status != 'Resolved'").get().total,
        pendingReports:db.prepare("SELECT COUNT(*) AS total FROM reports WHERE status = 'pending'").get().total,
        unassignedPatients:db.prepare(`SELECT COUNT(*) AS total FROM patients p WHERE p.active = 1
          AND NOT EXISTS (SELECT 1 FROM assignments a WHERE a.patientId = p.id)`).get().total,
      },
    };
  }
  const isPatient = user.role === 'patient';
  const patients = isPatient
    ? db.prepare('SELECT id,name,age,ward,createdAt FROM patients WHERE id = ? AND active = 1').all(user.patientId)
    : db.prepare('SELECT p.* FROM patients p JOIN assignments a ON p.id = a.patientId WHERE a.userId = ? AND p.active = 1 ORDER BY p.name').all(user.id);
  const ids = patients.map(patient => patient.id);
  const marks = ids.length ? ids.map(() => '?').join(',') : 'NULL';
  const select = (sql) => db.prepare(sql.replaceAll('$PATIENTS',marks)).all(...ids);
  const reports = select(`SELECT id,patientId,title,fileName,mime,method,status,reviewedAt,createdAt,version,reportedOn FROM reports
    WHERE patientId IN ($PATIENTS) ${isPatient ? "AND status = 'reviewed'" : ''} ORDER BY createdAt DESC`);
  const resultRows = select(`SELECT x.* FROM results x JOIN reports r ON r.id=x.reportId WHERE r.patientId IN ($PATIENTS)
    ${isPatient ? "AND r.status='reviewed'" : ""} ORDER BY x.id`);
  const resultsByReport = Map.groupBy(resultRows, row => row.reportId);
  for (const report of reports) report.results = resultsByReport.get(report.id) || [];
  const vitals = select(`SELECT id,patientId,hr,spo2,temp,source,recordedAt FROM
    (SELECT *, ROW_NUMBER() OVER(PARTITION BY patientId ORDER BY recordedAt DESC) AS ranking FROM vitals WHERE patientId IN ($PATIENTS))
    WHERE ranking <= 90 ORDER BY recordedAt DESC`);
  const appointments = select('SELECT id,patientId,title,scheduledAt,location,cancelledAt FROM appointments WHERE patientId IN ($PATIENTS) ORDER BY scheduledAt');
  const events = select(`SELECT e.*,u.name AS actor FROM events e LEFT JOIN users u ON e.actorId=u.id
    WHERE e.patientId IN ($PATIENTS) ${isPatient ? "AND e.audience='patient'" : ""} ORDER BY e.createdAt DESC,e.id DESC LIMIT 300`);
  const shared = { user, patients, reports, vitals, appointments, events, serverTime:now() };
  if (isPatient) return {...shared,liveSynthetic:!!select("SELECT 1 FROM simulator WHERE patientId IN ($PATIENTS) AND paused=0 AND scenario!='missing'").length};
  const alerts = select(`SELECT a.*, u.name AS assignee FROM alerts a LEFT JOIN users u ON a.assigneeId=u.id
    WHERE a.patientId IN ($PATIENTS) ORDER BY a.status='Resolved', a.severity='high' DESC, a.updatedAt DESC`);
  const tasks = select(`SELECT t.*,u.name AS assignee FROM tasks t JOIN users u ON u.id=t.assigneeId
    WHERE t.patientId IN ($PATIENTS) ORDER BY t.completedAt IS NOT NULL,t.dueAt`);
  return {
    ...shared, alerts, tasks,
    simulations:select('SELECT patientId,scenario,intervalSeconds,nextAt,step,paused FROM simulator WHERE patientId IN ($PATIENTS)'),
    notes:select('SELECT n.*,u.name AS actor FROM notes n JOIN users u ON u.id=n.actorId WHERE n.patientId IN ($PATIENTS) ORDER BY n.createdAt DESC'),
    documents:select('SELECT d.*,u.name AS author FROM documents d JOIN users u ON u.id=d.authorId WHERE d.patientId IN ($PATIENTS) ORDER BY d.createdAt DESC'),
    staff:select(`SELECT u.id,u.name,u.role,a.patientId FROM assignments a JOIN users u ON u.id=a.userId
      WHERE a.patientId IN ($PATIENTS) AND u.active=1 ORDER BY u.name`),
    rules:getRules(db),
  };
}
