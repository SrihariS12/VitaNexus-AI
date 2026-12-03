import assert from 'node:assert/strict';
import { after,before,test } from 'node:test';
import { mkdtempSync,readFileSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../server/db.js';
import { evaluateWarning,nextStage } from '../server/rules.js';
import { createApi } from '../server/api.js';
import { makeServer } from '../server/index.js';

test('warning score couples deterministic bounds and recent same-source trends',()=>{
  const previous={hr:80,spo2:99,temp:36,source:'manual',recordedAt:'2026-12-01T09:00:00Z'};
  const record={hr:120,spo2:88,temp:39.3,source:'manual',recordedAt:'2026-12-01T09:10:00Z'};
  const warning=evaluateWarning(record,previous);
  assert.equal(warning.score,8);
  assert.equal(warning.severity,'high');
  assert.deepEqual(warning.triggers.map(t=>t.title),['Heart rate','Oxygen saturation','Temperature','SpO₂ trend']);
  assert.equal(evaluateWarning(record,{...previous,source:'simulator'}).score,7);
  assert.equal(evaluateWarning(record,{...previous,recordedAt:'2026-12-01T08:00:00Z'}).score,7);
  assert.equal(evaluateWarning(previous,null).score,0);
  assert.equal(nextStage('Acknowledged'),'Reviewed');
  assert.equal(nextStage('Resolved'),undefined);
});

let db, server, base, dir;
before(async()=>{
  dir=mkdtempSync(join(tmpdir(),'vitanexus-test-'));
  db=openDatabase(join(dir,'integration.sqlite'));
  server=makeServer({api:createApi(db)});
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  base='http://127.0.0.1:'+server.address().port;
});
after(async()=>{
  if(server)await new Promise(resolve=>server.close(resolve));
  if(dir)rmSync(dir,{recursive:true,force:true});
});

async function call(path,{method='GET',cookie,body,headers={}}={}) {
  const upload=body instanceof FormData;
  const response=await fetch(base+path,{
    method,headers:{...(cookie?{Cookie:cookie}:{}),...(body&&!upload?{'Content-Type':'application/json'}:{}),...headers},
    body:body&&!upload?JSON.stringify(body):body,
  });
  const output=(response.headers.get('content-type')||'').includes('json')?await response.json():Buffer.from(await response.arrayBuffer());
  return { status:response.status,output,headers:response.headers };
}
async function enter(role) {
  const result=await call('/api/session',{method:'POST',body:{role}});
  assert.equal(result.status,200);
  const cookie=result.headers.get('set-cookie');
  assert.match(cookie,/HttpOnly; SameSite=Strict/);
  return cookie.split(';')[0];
}
const read=(cookie)=>call('/api/workspace',{cookie});
const act=(cookie,action,details={})=>call('/api/actions',{method:'POST',cookie,body:{action,...details}});
const day=()=>new Date(Date.now()+86_400_000).toISOString();

test('intelligence status is authenticated and never exposes a credential',async()=>{
  assert.equal((await call('/api/intelligence')).status,401);
  const doctor=await enter('doctor');
  const result=await call('/api/intelligence',{cookie:doctor});
  assert.equal(result.status,200);
  assert.equal(typeof result.output.providerConfigured,'boolean');
  assert.ok(['gemini-configured','rule-based'].includes(result.output.mode));
  assert.ok(!('apiKey' in result.output)&&!('key' in result.output)&&!('token' in result.output));
  const admin=await enter('admin');
  const workspace=(await read(admin)).output;
  assert.equal(typeof workspace.operational.openTasks,'number');
  assert.equal(typeof workspace.operational.openAlerts,'number');
  assert.equal(typeof workspace.operational.pendingReports,'number');
  assert.equal(typeof workspace.operational.unassignedPatients,'number');
});

test('sessions and assignments enforce role and patient boundaries',async()=>{
  assert.equal((await read()).status,401);
  assert.equal((await call('/api/session',{method:'POST',body:{role:'superuser'}})).status,400);
  assert.equal((await call('/api/session',{method:'POST',body:{role:'doctor'},headers:{Origin:'https://elsewhere.invalid'}})).status,403);
  const patient=await enter('patient');
  const nurse=await enter('nurse');
  const admin=await enter('admin');
  const doctor=await enter('doctor');
  assert.deepEqual((await read(patient)).output.patients.map(p=>p.id),['VN-101']);
  assert.equal((await read(doctor)).output.patients.length,5);
  assert.equal((await read(nurse)).output.patients.length,3);
  assert.equal((await read(admin)).output.staff.length,2);
  assert.equal((await call('/api/reports/seed-lab-pending/file',{cookie:patient})).status,404);
  assert.equal((await act(nurse,'record-vital',{patientId:'VN-105',hr:80,spo2:98,temp:37})).status,404);
  assert.equal((await act(patient,'record-vital',{patientId:'VN-101',hr:80,spo2:98,temp:37})).status,403);
  assert.equal((await act(doctor,'record-vital',{patientId:'VN-101',hr:350,spo2:98,temp:37})).status,400);
  assert.equal((await call('/api/session',{method:'DELETE',cookie:patient})).status,200);
  assert.equal((await read(patient)).status,401);
});

test('known PDF verifies values, release, language, preview bytes and optimistic review',async()=>{
  const doctor=await enter('doctor');
  const patient=await enter('patient');
  const pdf=readFileSync(new URL('../public/samples/metabolic-panel.pdf',import.meta.url));
  const form=new FormData();
  form.set('patientId','VN-101');
  form.set('title','Integration metabolic panel');
  form.set('file',new File([pdf],'metabolic-panel.pdf',{type:'application/pdf'}));
  const received=await call('/api/reports',{method:'POST',cookie:doctor,body:form});
  assert.equal(received.status,201,JSON.stringify(received.output));
  const id=received.output.id;
  const report=(await read(doctor)).output.reports.find(r=>r.id===id);
  assert.deepEqual(report.results.map(r=>[r.value,r.status,r.page]),[[142,'high',1],[0.91,'in-range',1],[133,'low',2],[4.2,'in-range',2]]);
  assert.equal((await call(`/api/reports/${id}/file`,{cookie:patient})).status,404);
  const reviewed={reportId:id,version:report.version,results:report.results.map(r=>({...r,uncertain:!!r.uncertain}))};
  assert.equal((await act(doctor,'review-report',reviewed)).status,200);
  assert.equal((await act(doctor,'review-report',reviewed)).status,409);
  const original=await call(`/api/reports/${id}/file`,{cookie:patient});
  assert.deepEqual(original.output,pdf);
  assert.equal(original.headers.get('cache-control'),'no-store');
  for(const language of ['en','kn']){
    const explanation=await call(`/api/reports/${id}/explanation`,{cookie:patient,method:'POST',body:{language}});
    assert.equal(explanation.status,200);
    assert.match(explanation.output.text,language==='kn'?/[\u0C80-\u0CFF]/:/142/);
  }
  assert.equal((await act(patient,'set-language',{language:'kn'})).status,200);
  assert.equal((await read(patient)).output.user.language,'kn');
  assert.ok((await read(patient)).output.reports.some(r=>r.id===id));
});

test('manual readings group detections, and alert resolution requires completed linked care',async()=>{
  const doctor=await enter('doctor');
  const nurse=await enter('nurse');
  const patientId='VN-101';
  const details={patientId,hr:127,spo2:87,temp:39.3};
  for(let i=0;i<2;i++)assert.equal((await act(doctor,'record-vital',details)).status,200);
  const alert=(await read(doctor)).output.alerts.find(a=>a.source==='manual');
  assert.equal(alert.count,2);
  assert.equal(alert.severity,'high');
  const update=(stage,details={},cookie=doctor)=>act(cookie,'transition-alert',{alertId:alert.id,stage,...details});
  assert.equal((await update('Resolved',{note:'Skipping steps'})).status,409);
  assert.equal((await update('Assigned',{assigneeId:'demo-nurse'})).status,200);
  assert.equal((await update('Acknowledged')).status,403);
  assert.equal((await update('Acknowledged',{},nurse)).status,200);
  assert.equal((await update('Reviewed',{note:'Synthetic action recorded'})).status,200);
  assert.equal((await update('Follow-up scheduled',{assigneeId:'demo-nurse',note:'Check appointment availability',dueAt:day()})).status,200);
  assert.equal((await update('Resolved',{note:'Synthetic review closed'})).status,409);
  const linked=(await read(nurse)).output.tasks.find(t=>t.alertId===alert.id);
  assert.equal(linked.assigneeId,'demo-nurse');
  assert.equal((await act(nurse,'complete-task',{taskId:linked.id})).status,200);
  assert.equal((await update('Resolved',{note:'Synthetic review closed'})).status,200);
  assert.equal((await read(doctor)).output.alerts.find(a=>a.id===alert.id).status,'Resolved');
});

test('simulator persists, flags missing data, and stops',async()=>{
  const doctor=await enter('doctor');
  const patientId='VN-102';
  assert.equal((await act(doctor,'start-simulator',{patientId,scenario:'deterioration',intervalSeconds:2})).status,200);
  let data=(await read(doctor)).output;
  assert.ok(data.vitals.some(v=>v.patientId===patientId&&v.source==='simulator'));
  assert.equal((await act(doctor,'start-simulator',{patientId,scenario:'missing',intervalSeconds:2})).status,200);
  const deadline=Date.now()+5000;
  do{
    await new Promise(resolve=>setTimeout(resolve,150));
    data=(await read(doctor)).output;
  }while(!data.alerts.some(a=>a.patientId===patientId&&a.rule==='missing')&&Date.now()<deadline);
  assert.ok(data.alerts.some(a=>a.patientId===patientId&&a.rule==='missing'));
  assert.ok(!data.events.some(e=>e.type==='Simulation stopped'&&e.patientId===patientId));
  assert.equal((await act(doctor,'stop-simulator',{patientId})).status,200);
  assert.equal((await read(doctor)).output.simulations.length,0);
});

test('appointments and approved clinical summaries persist in SQLite',async()=>{
  const doctor=await enter('doctor');
  const patient=await enter('patient');
  const patientId='VN-101';
  const appointment={patientId,title:'Synthetic follow-up visit',scheduledAt:day(),location:'SNR District Hospital, Kolar'};
  const saved=await act(doctor,'save-appointment',appointment);
  assert.equal(saved.status,200,JSON.stringify(saved.output));
  assert.ok((await read(patient)).output.appointments.some(a=>a.id===saved.output.id));
  assert.equal((await act(doctor,'save-appointment',{...appointment,appointmentId:saved.output.id,title:'Rescheduled synthetic visit'})).status,200);
  assert.equal((await act(doctor,'cancel-appointment',{appointmentId:saved.output.id})).status,200);
  for(const kind of ['briefing','handover']){
    const draft=await act(doctor,'draft-document',{patientId,kind});
    assert.equal(draft.status,200,JSON.stringify(draft.output));
    const item=(await read(doctor)).output.documents.find(d=>d.id===draft.output.id);
    assert.match(item.text,/Asha Rao/);
    assert.ok(JSON.parse(item.sources).vitals.length);
    assert.equal((await act(doctor,'save-document',{documentId:item.id,text:item.text+'\nClinician reviewed.',approve:true})).status,200);
    assert.equal((await act(doctor,'save-document',{documentId:item.id,text:'Previously approved',approve:true})).status,409);
  }
  const reopened=openDatabase(join(dir,'integration.sqlite'));
  try {
    assert.equal(reopened.prepare("SELECT count(*) AS total FROM documents WHERE status='approved'").get().total,2);
    assert.ok(reopened.prepare('SELECT cancelledAt FROM appointments WHERE id=?').get(saved.output.id).cancelledAt);
  } finally { reopened.close(); }
});
