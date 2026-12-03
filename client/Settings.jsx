import React from 'react';
import { useState } from 'react';
import { Bell,ClipboardCheck,FileText,HeartPulse,Languages,ShieldCheck,Stethoscope,Thermometer,Users,Wind } from 'lucide-react';
import { ActivityList } from './Overview.jsx';
import { VitalChart } from './Chart.jsx';
import { useLanguage,useT } from './i18n.js';
import { usePreferences,setPreference } from './preferences.js';
import { AnimatedHealthcareBackground } from './HealthcareVisual.jsx';
import { SignalPath } from './MedicalBackground.jsx';
import { Badge,byPatient,date,Dialog,Empty,FormError,LanguageSelect,Panel,PageHeading,RecordRow,TextLink,ThemeSelect,useSubmit,displayRecordTitle } from './shared.jsx';

export function PatientHome({data}) {
  const patient=data.patients[0],latest=data.vitals[0];
  const next=data.appointments.find(a=>!a.cancelledAt&&Date.parse(a.scheduledAt)>=Date.now());
  const language=useLanguage();
  const kannada=language==='kn';
  const t=useT();
  return <><div className="patient-welcome"><AnimatedHealthcareBackground/><SignalPath className="command-welcome__signal"/><PageHeading lang={kannada?'kn':undefined} eyebrow={t('PATIENT PORTAL')} title={t('My health overview')}
    description={t('Find reviewed results and upcoming visits here.')}/></div>
    {!patient?<Panel><Empty>{t('Your synthetic patient record is unavailable.')}</Empty></Panel>:<>
    <div className="vital-grid">
      {[[t('Heart rate'),'hr','bpm','heart',HeartPulse,latest?.hr],[t('Oxygen saturation'),'spo2','%','oxygen',Wind,latest?.spo2],[t('Temperature'),'temp','°C','thermal',Thermometer,latest?.temp]].map(([label,key,unit,tone,Icon,value])=>
        <div className="metric" key={key}>{(tone==='oxygen'||tone==='thermal')&&<span className={'metric-instrument metric-instrument--'+tone} aria-hidden="true"/>}<span className={'metric-icon tone-'+(tone==='thermal'?'orange':tone==='oxygen'?'blue':'teal')}><Icon size={18}/></span><span lang={kannada?'kn':undefined}>{label}</span><strong>{value??'—'} <small>{unit}</small></strong><small>{latest?date(latest.recordedAt)+' · '+t(latest.source):t('No readings')}</small></div>)}
    </div>
    <div className="dashboard-grid patient-journey"><Panel title={t('Your vital trends')} subtitle={t(data.liveSynthetic?'Live synthetic simulation':'Synthetic readings recorded by this demo.')}><VitalChart readings={data.vitals} live={data.liveSynthetic} labels={{hr:t('Heart rate'),temp:t('Temperature'),chartData:t('View measurement data')}}/></Panel>
      <Panel title={t('Your medical reports')} action={<TextLink href="/app/reports">{t('Open reports')}</TextLink>}>
        {data.reports.length?data.reports.slice(0,4).map(r=><RecordRow key={r.id} title={displayRecordTitle(r.title,t)} detail={date(r.reviewedAt)} meta={<Badge tone="teal">{t('Reviewed')}</Badge>} href={'/app/reports?report='+r.id}/>):<Empty>{t('No reviewed reports yet.')}</Empty>}</Panel>
      <Panel title={t('Next appointment')} action={<TextLink href="/app/appointments">{t('Appointments')}</TextLink>}>{next?<RecordRow title={t(next.title)} detail={date(next.scheduledAt)+' · '+next.location}/>:<Empty>{t('No upcoming appointment.')}</Empty>}</Panel>
      <Panel title={t('Latest notifications')} action={<TextLink href="/app/notifications">{t('Notifications')}</TextLink>}><ActivityList events={data.events.slice(0,3)}/></Panel>
    </div></>}
  </>;
}

export function Notifications({data}) {
  const t=useT();
  return <><PageHeading eyebrow={t('YOUR HEALTH RECORD')} title={t('Notifications')} description={t('Updates about your reviewed reports and appointments.')}/>
    <Panel title={t('Recent updates')} action={<Bell size={18}/>}><ActivityList events={data.events.filter(e=>e.type!=='Registration')}/></Panel></>;
}

const ruleFields = [['hrLow','Minimum pulse (bpm)'],['hrHigh','Maximum pulse (bpm)'],['spo2Low','SpO₂ review threshold (%)'],
  ['spo2HighPriority','SpO₂ high-priority threshold (%)'],['tempHigh','Temperature review threshold (°C)'],
  ['tempHighPriority','Temperature high-priority threshold (°C)'],['spo2Drop','Trend drop (percentage points)'],['trendMinutes','Trend window (minutes)']];

export function Settings({data,action}) {
  const t=useT();
  const language=useLanguage();
  const [reset,setReset]=useState(false);
  const preferences=usePreferences();
  const [languageBusy,setLanguageBusy]=useState(false);
  const [languageError,setLanguageError]=useState('');
  const [save,state]=useSubmit(async values=>action({action:'change-rules',rules:Object.fromEntries(ruleFields.map(([key])=>[key,Number(values.get(key))]))},t('Demo thresholds saved.')));
  const [doReset,resetState]=useSubmit(async()=>{await action({action:'reset-demo'},t('Demo state restored.'));setReset(false);});
  async function chooseLanguage(next){
    if(next===language)return;
    setLanguageBusy(true);setLanguageError('');
    try{await action({action:'set-language',language:next},t('Language preference saved.'));}
    catch(error){setLanguageError(error.message);}
    finally{setLanguageBusy(false);}
  }
  return <><PageHeading eyebrow={data.user.role==='patient'?t('YOUR HEALTH RECORD'):t('PREFERENCES AND DEMO')} title={data.user.role==='patient'?t('Profile and language'):t('Settings')}
    description={t('Manage this demo account and workspace preferences.')}/>
    <div className="dashboard-grid"><Panel title={t('Your profile')} subtitle={data.user.name+' · '+t(data.user.role==='doctor'?'Doctor':data.user.role==='nurse'?'Nurse':data.user.role==='patient'?'Patient':'Administrator')} action={<Languages size={18}/>}>
      <div className="preferences-choice language-choice">
        <label>{t('Preferred language')}</label>
        <LanguageSelect value={language} onChange={chooseLanguage} disabled={languageBusy} label={t('Preferred language')} />
        <p className="muted inline-meta">{t('The whole interface updates immediately and the preference is saved to this demo account.')}</p>
      </div>
      <FormError message={languageError}/>
    </Panel>
    <Panel title={t('Appearance and motion')}><div className="preferences-choice">
      <div className="theme-choice"><span>{t('Workspace theme')}</span><ThemeSelect/></div>
      <label className="checkbox"><input type="checkbox" checked={preferences.motion} onChange={event=>setPreference({motion:event.target.checked})}/>{t('Decorative motion')}</label>
      <a className="text-link" href="/demo">{t('Switch demo role')}</a>
    </div></Panel>
    {data.user.role==='doctor'&&<Panel title={t('Demonstration warning rules')} subtitle={t('Configure the deterministic demo score and trend thresholds.')}>
      <form className="stack" onSubmit={save}><div className="form-row rules-fields">{ruleFields.map(([key,label])=><label key={key}>{t(label)}<input name={key} defaultValue={data.rules[key]} required type="number" step="any"/></label>)}</div>
        <FormError message={state.message}/><button className="button primary" disabled={state.busy}>{t('Save warning rules')}</button></form></Panel>}
    {['doctor','admin'].includes(data.user.role)&&<Panel title={t('Reset demonstration')} subtitle={t('Restore starter patients, readings, reports and tasks. Shared demo changes will be removed.')}>
      <button className="button secondary" onClick={()=>setReset(true)}>{t('Reset demo')}</button></Panel>}
    </div>{reset&&<Dialog title={t('Reset synthetic workspace?')} onClose={()=>setReset(false)}><p>{t('This removes uploaded reports and changes made by demo users, then restores starter records.')}</p>
      <form className="stack" onSubmit={doReset}><FormError message={resetState.message}/><button className="button danger" disabled={resetState.busy}>{t('Confirm reset')}</button></form></Dialog>}</>;
}

export function Admin({data,page,action}) {
  const t=useT();
  if(page==='audit') return <><PageHeading eyebrow={t('ADMINISTRATION')} title={t('Audit logs')} description={t('Review who changed demo data, where the event originated and when it occurred.')}/>
    <Panel title={t('Recorded events')}>{data.events.length?data.events.map(e=><RecordRow key={e.id} title={t(e.type)}
      detail={[e.actor,e.patientId,t(e.source)].filter(Boolean).join(' · ')} meta={<small>{date(e.createdAt)}</small>}/>):<Empty>{t('No audit events.')}</Empty>}</Panel></>;
  if(page==='manage-patients') return <AdminPatients data={data} action={action}/>;
  if(page==='staff') return <AdminStaff data={data} action={action}/>;
  return <><PageHeading eyebrow={t('ADMINISTRATION')} title={t('System overview')} description={t('Manage synthetic roster and staff assignments.')}/>
    <div className="vital-grid clinical-metrics admin-metrics">{[['Active patients',data.patients.filter(p=>p.active).length],['Active clinicians',data.staff.filter(s=>s.active).length],['Patient assignments',data.assignments.length]].map(([label,value])=>
      <div key={label} className="metric"><span className="metric-icon tone-teal"><ShieldCheck size={18}/></span><span>{t(label)}</span><strong>{value}</strong></div>)}</div>
    <Panel className="admin-ops" title={t('Operational summary')} subtitle={t('Recorded workflow totals only. The prototype does not model finance, bed occupancy or staffing capacity.')}>
      <div className="vital-grid clinical-metrics admin-ops__grid">
        {[
          ['Open follow-ups', data.operational?.openTasks ?? '—', ClipboardCheck],
          ['Open alerts', data.operational?.openAlerts ?? '—', Bell],
          ['Pending reports', data.operational?.pendingReports ?? '—', FileText],
          ['Unassigned patients', data.operational?.unassignedPatients ?? '—', Users],
        ].map(([label, value, Icon]) => <div className="metric" key={label}><span className="metric-icon tone-teal"><Icon size={18}/></span><span>{t(label)}</span><strong>{value}</strong></div>)}
      </div>
      <div className="admin-workload">
        <h3>{t('Recorded workload by clinician')}</h3>
        {data.staff.length ? <ul className="intel-facts">{data.staff.map((member) => {
          const count = data.assignments.filter((item) => item.userId === member.id).length;
          return <li key={member.id}><span>{member.name} · {t(member.role === 'doctor' ? 'Doctor' : 'Nurse')}{!member.active ? ' (' + t('Inactive') + ')' : ''}</span><b>{count} {t('patients')}</b></li>;
        })}</ul> : <Empty>{t('No clinician records are available.')}</Empty>}
      </div>
    </Panel>
    <Panel title={t('Access and audit')}><RecordRow title={t('Manage staff')} href="/app/staff" detail={t('Create or update demo clinician profiles.')}/><RecordRow title={t('Manage patients')} href="/app/manage-patients" detail={t('Edit synthetic records and assigned clinicians.')}/><RecordRow title={t('View audit logs')} href="/app/audit" detail={t('Inspect recent timestamped events.')}/></Panel>
    <Panel title={t('Workspace map')} subtitle={t('Existing administration routes')} className="admin-map-panel">
      <div className="admin-map">
        <a href="/app/staff"><Stethoscope size={21}/><span><b>{t('Staff management')}</b><small>{data.staff.filter(s=>s.active).length} {t('Active clinicians')}</small></span></a>
        <a href="/app/manage-patients"><Users size={21}/><span><b>{t('Patient management')}</b><small>{data.patients.filter(p=>p.active).length} {t('Active patients')}</small></span></a>
        <a href="/app/audit"><ShieldCheck size={21}/><span><b>{t('Audit logs')}</b><small>{data.events.length} {t('Recorded events')}</small></span></a>
      </div>
    </Panel></>;
}

function AdminPatients({data,action}) {
  const t=useT();
  const [edit,setEdit]=useState(null);
  const [assignment,setAssignment]=useState(null);
  return <><PageHeading eyebrow={t('ADMINISTRATION')} title={t('Patient management')} description={t('Maintain synthetic registrations and clinician access.')}
    actions={<button className="button primary" onClick={()=>setEdit({active:1})}>{t('New patient')}</button>}/>
    <Panel title={t('Patient records')}>{data.patients.map(p=><div className="appointment" key={p.id}><RecordRow title={p.name} detail={p.id+' · '+p.ward} meta={<Badge tone={p.active?'teal':'muted'}>{t(p.active?'Active':'Archived')}</Badge>}/>
      <div className="shortcut-row"><button className="button secondary" onClick={()=>setEdit(p)}>{t('Edit patient')}</button><button className="button secondary" onClick={()=>setAssignment(p)}>{t('Manage access')}</button></div></div>)}</Panel>
    {edit&&<AdminEdit item={edit} type="patient" action={action} onClose={()=>setEdit(null)}/>}
    {assignment&&<Dialog title={t('Clinician access · {name}',{name:assignment.name})} onClose={()=>setAssignment(null)}><AssignmentForm data={data} patient={assignment} action={action}/></Dialog>}
  </>;
}

function AssignmentForm({data,patient,action}) {
  const t=useT();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  async function toggle(userId,assigned) {
    setBusy(true);setError('');
    try{await action({action:'set-assignment',userId,patientId:patient.id,assigned},t('Patient access updated.'));}
    catch(err){setError(err.message);}finally{setBusy(false);}
  }
  return <div className="stack"><FormError message={error}/>{data.staff.map(s=>{
    const assigned=data.assignments.some(a=>a.userId===s.id&&a.patientId===patient.id);
    return <label className="checkbox" key={s.id}><input type="checkbox" checked={assigned} disabled={busy||(!s.active&&!assigned)}
      onChange={e=>toggle(s.id,e.target.checked)}/>{s.name} · {t(s.role==='doctor'?'Doctor':'Nurse')}{!s.active?' ('+t('Inactive')+')':''}</label>;})}</div>;
}

function AdminStaff({data,action}) {
  const t=useT();
  const [edit,setEdit]=useState(null);
  return <><PageHeading eyebrow={t('ADMINISTRATION')} title={t('Staff management')} description={t('Manage clinician profiles and active status.')}
    actions={<button className="button primary" onClick={()=>setEdit({active:1})}>{t('New clinician')}</button>}/>
    <Panel title={t('Doctors and nurses')}>{data.staff.map(s=><RecordRow key={s.id} title={s.name} detail={t(s.role==='doctor'?'Doctor':'Nurse')} meta={<Badge tone={s.active?'teal':'muted'}>{t(s.active?'Active':'Inactive')}</Badge>} onClick={()=>setEdit(s)}/>)}</Panel>
    {edit&&<AdminEdit item={edit} type="staff" action={action} onClose={()=>setEdit(null)}/>}</>;
}

function AdminEdit({type,item,action,onClose}) {
  const t=useT();
  const patient=type==='patient';
  const [save,state]=useSubmit(async values=>{
    const base={name:values.get('name'),active:values.has('active')};
    const details=patient?{action:'save-patient',patientId:item.id,age:Number(values.get('age')),ward:values.get('ward'),symptoms:values.get('symptoms')}:
      {action:'update-staff',userId:item.id,role:item.role||values.get('role')};
    await action({...base,...details},t('Demo record saved.'));onClose();
  });
  return <Dialog title={(item.id?t('Edit'):t('New'))+' '+(patient?t('Patient'):t('Doctor'))} onClose={onClose}><form className="stack" onSubmit={save}>
    <label>{t('Name')}<input name="name" defaultValue={item.name} required maxLength="160"/></label>
    {patient?<><div className="form-row"><label>{t('Age')}<input type="number" name="age" min="0" max="125" defaultValue={item.age} required/></label>
      <label>{t('Ward')}<input name="ward" defaultValue={item.ward} required maxLength="160"/></label></div><label>{t('Recorded symptoms')}<textarea name="symptoms" defaultValue={item.symptoms} maxLength="1000"/></label></>:
      <label>{t('Role')}<select name="role" defaultValue={item.role||'doctor'} disabled={!!item.id}><option value="doctor">{t('Doctor')}</option><option value="nurse">{t('Nurse')}</option></select></label>}
    <label className="checkbox"><input type="checkbox" name="active" defaultChecked={!!item.active}/> {t('Active')}</label>
    <FormError message={state.message}/><button className="button primary" disabled={state.busy}>{t('Save record')}</button></form></Dialog>;
}
