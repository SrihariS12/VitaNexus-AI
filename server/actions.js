import { z } from 'zod';
import { id,now,event,transaction } from './db.js';
import { HttpError,requireRole,requirePatient,requireReport,assignedStaff } from './access.js';
import { recordVital,flagAlert } from './monitoring.js';
import { stages,nextStage } from './rules.js';
import { buildDocument } from './summary.js';
import { classifyResult } from './reports.js';
import { resetDemo } from './seed.js';

const key = z.string().min(1).max(100);
const title = z.string().trim().min(1).max(160);
const note = z.string().trim().min(1).max(4000);
const time = z.iso.datetime({ offset:true }).transform(value => new Date(value).toISOString());
const measurements = { hr:z.number().min(20).max(250), spo2:z.number().min(50).max(100), temp:z.number().min(30).max(45) };
const row = z.object({
  name:z.string().trim().min(1).max(160), value:z.number().nullable(),
  unit:z.string().trim().max(48), low:z.number().nullable(), high:z.number().nullable(),
  source:z.string().max(1500).default('Entered during clinician review'),
  page:z.number().int().positive().nullable().optional(), uncertain:z.boolean().default(false),
}).refine(r=>r.low===null || r.high===null || r.low<=r.high,'Lower bound must be at or below the upper bound.');
const rules = z.object({
  hrLow:z.number().min(20).max(200),hrHigh:z.number().min(30).max(250),
  spo2Low:z.number().min(50).max(100),spo2HighPriority:z.number().min(50).max(100),
  tempHigh:z.number().min(30).max(45),tempHighPriority:z.number().min(30).max(45),
  spo2Drop:z.number().min(1).max(30),trendMinutes:z.number().int().min(1).max(120),
}).refine(r=>r.hrLow<r.hrHigh && r.spo2HighPriority<=r.spo2Low && r.tempHigh<=r.tempHighPriority,'Check that threshold bounds are in the expected order.');

const schemas = z.discriminatedUnion('action',[
  z.object({ action:z.literal('record-vital'),patientId:key,...measurements }),
  z.object({ action:z.literal('start-simulator'),patientId:key,scenario:z.enum(['stable','deterioration','recovery','missing','custom']),
    intervalSeconds:z.number().int().min(1).max(120).default(1),hr:measurements.hr.optional(),spo2:measurements.spo2.optional(),temp:measurements.temp.optional()
  }).refine(a=>a.scenario!=='custom' || [a.hr,a.spo2,a.temp].every(value=>value!==undefined),'Enter all three custom readings.'),
  z.object({ action:z.enum(['stop-simulator','pause-simulator','resume-simulator','reset-simulator']),patientId:key }),
  z.object({ action:z.literal('change-rules'),rules }),
  z.object({ action:z.literal('transition-alert'),alertId:key,stage:z.enum(stages),assigneeId:key.optional(),note:note.optional(),dueAt:time.optional() }),
  z.object({ action:z.literal('review-report'),reportId:key,version:z.number().int().nonnegative(),results:z.array(row).min(1).max(100) }),
  z.object({ action:z.literal('add-note'),patientId:key,text:note }),
  z.object({ action:z.literal('create-task'),patientId:key,assigneeId:key,title,dueAt:time,reportId:key.optional() }),
  z.object({ action:z.literal('complete-task'),taskId:key }),
  z.object({ action:z.literal('save-appointment'),appointmentId:key.optional(),patientId:key,title,scheduledAt:time,location:title }),
  z.object({ action:z.literal('cancel-appointment'),appointmentId:key }),
  z.object({ action:z.literal('draft-document'),patientId:key,kind:z.enum(['briefing','handover']) }),
  z.object({ action:z.literal('save-document'),documentId:key,text:z.string().trim().min(1).max(30000),approve:z.boolean() }),
  z.object({ action:z.literal('set-language'),language:z.enum(['en','kn']) }),
  z.object({ action:z.literal('reset-demo') }),
  z.object({ action:z.literal('set-assignment'),patientId:key,userId:key,assigned:z.boolean() }),
  z.object({ action:z.literal('save-patient'),patientId:key.optional(),name:title,age:z.number().int().min(0).max(125),ward:title,symptoms:z.string().trim().max(1000),active:z.boolean() }),
  z.object({ action:z.literal('update-staff'),userId:key.optional(),name:title,role:z.enum(['doctor','nurse']),active:z.boolean() }),
]);

export function validatedAction(db,user,input) {
  const parsed = schemas.safeParse(input);
  if (!parsed.success) throw new HttpError(400, parsed.error.issues.map(issue =>
    (issue.path.length ? issue.path.join('.') + ' — ' : '') + issue.message).join(' '));
  return transaction(db, () => applyAction(db,user,parsed.data));
}

function fetchRecord(db, table, recordId) {
  const record = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(recordId);
  if (!record) throw new HttpError(404, 'That record is unavailable.');
  return record;
}

function addTask(db,user,action) {
  const { patientId,assigneeId,title,dueAt,reportId,alertId } = action;
  const assignee = assignedStaff(db,assigneeId,patientId);
  if (Date.parse(dueAt) <= Date.now()) throw new HttpError(400,'Choose a future follow-up time.');
  if (reportId && requireReport(db,user,reportId).patientId !== patientId) throw new HttpError(400,'Choose a report for this patient.');
  const taskId = id();
  db.prepare(`INSERT INTO tasks(id,patientId,alertId,reportId,assigneeId,creatorId,title,dueAt,createdAt)
    VALUES (?,?,?,?,?,?,?,?,?)`).run(taskId,patientId,alertId??null,reportId??null,assigneeId,user.id,title,dueAt,now());
  event(db,patientId,user.id,'Follow-up scheduled',`${title} · ${assignee.name} · Due ${dueAt}`,'Care coordination');
  return taskId;
}

function advanceAlert(db,user,action) {
  const alert = fetchRecord(db,'alerts',action.alertId);
  requirePatient(db,user,alert.patientId);
  if (nextStage(alert.status) !== action.stage) throw new HttpError(409,'Refresh the alert and complete its current step first.');
  let assigneeId = alert.assigneeId;
  let detail = action.note || '';
  if (action.stage === 'Assigned') {
    if (!action.assigneeId) throw new HttpError(400,'Choose the clinician receiving this alert.');
    const assignee = assignedStaff(db,action.assigneeId,alert.patientId);
    assigneeId = assignee.id;
    detail = 'Assigned to ' + assignee.name;
  }
  if (action.stage === 'Acknowledged' && assigneeId !== user.id) throw new HttpError(403,'The assigned clinician must acknowledge the alert.');
  if (['Reviewed','Resolved'].includes(action.stage) && !action.note) throw new HttpError(400,'Record the clinical action or resolution note.');
  if (action.stage === 'Follow-up scheduled') {
    if (!action.dueAt || !action.note) throw new HttpError(400,'Enter a follow-up title and date.');
    addTask(db,user,{ ...action,patientId:alert.patientId,alertId:alert.id,assigneeId:action.assigneeId||assigneeId,title:action.note.slice(0,160) });
  }
  if (action.stage === 'Resolved' && db.prepare('SELECT 1 FROM tasks WHERE alertId = ? AND completedAt IS NULL').get(alert.id)) {
    throw new HttpError(409,'Complete the linked follow-up before resolving the alert.');
  }
  const at = now();
  db.prepare('UPDATE alerts SET status=?,assigneeId=?,note=?,updatedAt=? WHERE id=?')
    .run(action.stage,assigneeId,action.note || alert.note,at,alert.id);
  event(db,alert.patientId,user.id,'Alert '+action.stage.toLowerCase(),detail||alert.title,'Care coordination','staff',at);
  return { id:alert.id };
}

function saveReviewedReport(db,user,action) {
  requireRole(user,'doctor');
  const report = requireReport(db,user,action.reportId);
  if (report.version !== action.version) throw new HttpError(409,'A newer review was saved. Reopen the report to review that version.');
  const at = now();
  db.prepare('DELETE FROM results WHERE reportId=?').run(report.id);
  const insert = db.prepare('INSERT INTO results(reportId,name,value,unit,low,high,status,source,page,uncertain) VALUES (?,?,?,?,?,?,?,?,?,?)');
  const flags = [];
  for (const result of action.results) {
    const status = classifyResult(result);
    insert.run(report.id,result.name,result.value,result.unit,result.low,result.high,status,result.source,result.page??null,Number(result.uncertain));
    if (status==='low'||status==='high') flags.push(`${result.name}: ${result.value} ${result.unit} (${status} vs. report interval)`);
  }
  db.prepare("UPDATE reports SET status='reviewed',reviewedAt=?,reviewerId=?,version=version+1 WHERE id=?").run(at,user.id,report.id);
  event(db,report.patientId,user.id,'Report reviewed',report.title+' is available','Report review','patient',at);
  if (flags.length) {
    const details = flags.join('; ');
    event(db,report.patientId,user.id,'Abnormal result flag',details,'Report review','staff',at);
    flagAlert(db,{ patientId:report.patientId,actorId:user.id,rule:'report:'+report.id,title:'Reviewed report has outside-range results',
      severity:'watch',details,source:'report',at });
  }
  return { id:report.id };
}

function applyAction(db,user,a) {
  const at = now();
  if (a.action === 'set-language') {
    db.prepare('UPDATE users SET language=? WHERE id=?').run(a.language,user.id);
    return {};
  }
  if (a.action === 'reset-demo') {
    requireRole(user,'admin','doctor');
    resetDemo(db);
    return { reset:true };
  }
  if (a.action === 'save-patient' || a.action === 'update-staff' || a.action === 'set-assignment') return adminAction(db,user,a,at);
  requireRole(user,'doctor','nurse');
  switch (a.action) {
    case 'record-vital':
      requirePatient(db,user,a.patientId);
      return recordVital(db,{ ...a,actorId:user.id,source:'manual',recordedAt:at });
    case 'start-simulator':
      requirePatient(db,user,a.patientId);
      db.prepare(`INSERT INTO simulator(patientId,actorId,scenario,intervalSeconds,nextAt,step,settings) VALUES (?,?,?,?,?,0,?)
        ON CONFLICT(patientId) DO UPDATE SET actorId=excluded.actorId,scenario=excluded.scenario,intervalSeconds=excluded.intervalSeconds,
        nextAt=excluded.nextAt,step=0,settings=excluded.settings,paused=0`).run(a.patientId,user.id,a.scenario,a.intervalSeconds,
          a.scenario === 'missing' ? new Date(Date.parse(at)+a.intervalSeconds*1000).toISOString() : at,JSON.stringify({hr:a.hr,spo2:a.spo2,temp:a.temp}));
      event(db,a.patientId,user.id,'Simulation started',a.scenario+' scenario','Simulator');
      return {};
    case 'pause-simulator':
    case 'resume-simulator': {
      requirePatient(db,user,a.patientId);
      const pause=a.action==='pause-simulator';
      const config=db.prepare('SELECT intervalSeconds FROM simulator WHERE patientId=?').get(a.patientId);
      if(!config)throw new HttpError(409,'Start the simulator first.');
      const next=new Date(Date.parse(at)+config.intervalSeconds*1000).toISOString();
      const changed=db.prepare('UPDATE simulator SET paused=?,nextAt=? WHERE patientId=? AND paused!=?')
        .run(Number(pause),next,a.patientId,Number(pause));
      if(changed.changes)event(db,a.patientId,user.id,pause?'Simulation paused':'Simulation resumed','Synthetic monitoring','Simulator');
      return {};
    }
    case 'stop-simulator':
    case 'reset-simulator':
      requirePatient(db,user,a.patientId);
      if (db.prepare('DELETE FROM simulator WHERE patientId=?').run(a.patientId).changes)
        event(db,a.patientId,user.id,a.action==='reset-simulator'?'Simulation reset':'Simulation stopped','Synthetic monitoring stopped. Recorded history retained.','Simulator');
      return {};
    case 'change-rules':
      requireRole(user,'doctor');
      db.prepare("INSERT INTO config VALUES ('warning-rules',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(JSON.stringify(a.rules));
      event(db,null,user.id,'Warning rules updated','Demo threshold configuration saved','Settings');
      return {};
    case 'transition-alert':
      return advanceAlert(db,user,a);
    case 'review-report':
      return saveReviewedReport(db,user,a);
    case 'add-note':
      requirePatient(db,user,a.patientId);
      db.prepare('INSERT INTO notes VALUES (?,?,?,?,?)').run(id(),a.patientId,user.id,a.text,at);
      event(db,a.patientId,user.id,'Clinical note',a.text,'Clinician');
      return {};
    case 'create-task':
      requirePatient(db,user,a.patientId);
      return { id:addTask(db,user,a) };
    case 'complete-task': {
      const task = fetchRecord(db,'tasks',a.taskId);
      requirePatient(db,user,task.patientId);
      if (task.assigneeId !== user.id && user.role !== 'doctor') throw new HttpError(403,'This task belongs to a different clinician.');
      if (!task.completedAt) {
        db.prepare('UPDATE tasks SET completedAt=? WHERE id=?').run(at,task.id);
        event(db,task.patientId,user.id,'Follow-up completed',task.title,'Care coordination');
      }
      return { id:task.id };
    }
    case 'save-appointment': {
      requirePatient(db,user,a.patientId);
      if (Date.parse(a.scheduledAt)<=Date.now()) throw new HttpError(400,'Choose a future appointment date and time.');
      const appointmentId = a.appointmentId || id();
      if (a.appointmentId) {
        const item = fetchRecord(db,'appointments',a.appointmentId);
        requirePatient(db,user,item.patientId);
        if (item.patientId!==a.patientId || item.cancelledAt) throw new HttpError(409,'That appointment is closed or belongs to a different patient.');
        db.prepare('UPDATE appointments SET title=?,scheduledAt=?,location=? WHERE id=?').run(a.title,a.scheduledAt,a.location,appointmentId);
      } else {
        db.prepare('INSERT INTO appointments VALUES (?,?,?,?,?,?,NULL,?)').run(appointmentId,a.patientId,user.id,a.title,a.scheduledAt,a.location,at);
      }
      event(db,a.patientId,user.id,a.appointmentId?'Appointment updated':'Appointment scheduled',a.title,'Scheduling','patient');
      return { id:appointmentId };
    }
    case 'cancel-appointment': {
      const item = fetchRecord(db,'appointments',a.appointmentId);
      requirePatient(db,user,item.patientId);
      if (!item.cancelledAt) {
        db.prepare('UPDATE appointments SET cancelledAt=? WHERE id=?').run(at,item.id);
        event(db,item.patientId,user.id,'Appointment cancelled',item.title,'Scheduling','patient');
      }
      return {};
    }
    case 'draft-document': {
      if (a.kind==='briefing') requireRole(user,'doctor');
      const patient = requirePatient(db,user,a.patientId);
      const document = buildDocument(db,patient,a.kind);
      if(a.kind==='briefing'){
        const prior=db.prepare(`SELECT id FROM documents WHERE patientId=? AND authorId=? AND kind='briefing' AND text=? AND sources=? ORDER BY createdAt DESC LIMIT 1`)
          .get(a.patientId,user.id,document.text,document.sources);
        if(prior)return {id:prior.id,reused:true};
      }
      const documentId = id();
      db.prepare("INSERT INTO documents VALUES (?,?,?,?,?,?,?,'draft',NULL,NULL)").run(documentId,a.patientId,user.id,a.kind,document.text,document.sources,at);
      event(db,a.patientId,user.id,a.kind==='briefing'?'Briefing drafted':'Shift handover drafted','Generated from persisted records','Clinical documentation');
      return { id:documentId };
    }
    case 'save-document': {
      const document = fetchRecord(db,'documents',a.documentId);
      if (document.kind==='briefing') requireRole(user,'doctor');
      requirePatient(db,user,document.patientId);
      if (document.status==='approved') throw new HttpError(409,'This document was already approved. Generate a new draft to revise it.');
      db.prepare('UPDATE documents SET text=?,status=?,approvedAt=?,approverId=? WHERE id=?').run(a.text,a.approve?'approved':'draft',a.approve?at:null,a.approve?user.id:null,document.id);
      event(db,document.patientId,user.id,document.kind+(a.approve?' approved':' edited'),'Clinician saved the document','Clinical documentation');
      return { id:document.id };
    }
  }
}

function adminAction(db,user,a,at) {
  requireRole(user,'admin');
  if (a.action==='save-patient') {
    const patientId = a.patientId || 'VN-'+id().slice(0,8).toUpperCase();
    if (a.patientId) fetchRecord(db,'patients',patientId);
    db.prepare(`INSERT INTO patients VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
      name=excluded.name,age=excluded.age,ward=excluded.ward,symptoms=excluded.symptoms,active=excluded.active`)
      .run(patientId,a.name,a.age,a.ward,a.symptoms,at,Number(a.active));
    event(db,patientId,user.id,a.patientId?'Patient record updated':'Registration','Synthetic registration updated','Admin','patient');
    return { id:patientId };
  }
  if (a.action==='update-staff') {
    const userId = a.userId || 'staff-'+id();
    if (a.userId) {
      const existing=fetchRecord(db,'users',userId);
      if (!['doctor','nurse'].includes(existing.role) || existing.role!==a.role) throw new HttpError(400,'Choose the existing staff role.');
    }
    db.prepare(`INSERT INTO users(id,name,role,active) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET
      name=excluded.name,active=excluded.active`).run(userId,a.name,a.role,Number(a.active));
    event(db,null,user.id,'Staff record updated',a.name,'Admin');
    return { id:userId };
  }
  fetchRecord(db,'patients',a.patientId);
  const staff=fetchRecord(db,'users',a.userId);
  if (!['doctor','nurse'].includes(staff.role)) throw new HttpError(400,'Choose a doctor or nurse.');
  if (a.assigned) db.prepare('INSERT OR IGNORE INTO assignments VALUES (?,?)').run(a.userId,a.patientId);
  else {
    if (db.prepare("SELECT 1 FROM alerts WHERE patientId=? AND assigneeId=? AND status!='Resolved'").get(a.patientId,a.userId) ||
        db.prepare('SELECT 1 FROM tasks WHERE patientId=? AND assigneeId=? AND completedAt IS NULL').get(a.patientId,a.userId)) {
      throw new HttpError(409,'Close this clinician’s assigned alerts and follow-ups first.');
    }
    db.prepare('DELETE FROM assignments WHERE userId=? AND patientId=?').run(a.userId,a.patientId);
  }
  event(db,a.patientId,user.id,a.assigned?'Patient assigned':'Assignment removed',staff.name,'Admin');
  return {};
}
