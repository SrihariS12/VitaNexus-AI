import React from 'react';
import { useState,useEffect,useRef } from 'react';
import { Activity,ArrowRight,Bell,CalendarDays,ClipboardCheck,FileText,HeartPulse,Plus,Search,Sparkles,Users } from 'lucide-react';
import { Avatar,Badge,Empty,Panel,PageHeading,RecordRow,TextLink,byPatient,date,openAlerts,shortDate,displayRecordTitle } from './shared.jsx';
import { VitalChart } from './Chart.jsx';
import { useReorder } from './motion.js';
import { AnimatedHealthcareBackground } from './HealthcareVisual.jsx';
import { SignalPath } from './MedicalBackground.jsx';
import { PatientIntelligenceJourney } from './Journey.jsx';
import { useT,useLanguage } from './i18n.js';
import { localizeClinicalDetail } from './messages.js';

export function patientLink(id,page='patients') { return '/app/'+page+'?patient='+encodeURIComponent(id); }
export function patientName(data,id) { return data.patients.find(p=>p.id===id)?.name||id; }

function Count({value}) {
  const reference=useRef(null);
  const prior=useRef(value);
  const [visible,setVisible]=useState(value);
  useEffect(()=>{
    const start=prior.current;
    prior.current=value;
    if(start===value||matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const begin=performance.now();
    function update(at) {
      const progress=Math.min(1,(at-begin)/260);
      setVisible(Math.round(start+(value-start)*progress));
      if(progress<1) reference.current=requestAnimationFrame(update);
    }
    reference.current=requestAnimationFrame(update);
    return ()=>cancelAnimationFrame(reference.current);
  },[value]);
  const current=matchMedia('(prefers-reduced-motion: reduce)').matches?value:visible;
  return <strong aria-label={String(value)}>{current}</strong>;
}

export function Overview({data,patientId}) {
  const t=useT();
  const active=openAlerts(data.alerts);
  const pending=data.reports.filter(r=>r.status==='pending');
  const followups=data.tasks.filter(t=>!t.completedAt);
  const queue=[...new Set(active.map(a=>a.patientId))];
  const queueRef=useRef(null);
  useReorder(queueRef,queue.join(','));
  const appointments=data.appointments.filter(a=>!a.cancelledAt && Date.parse(a.scheduledAt)>=Date.now());
  const [chartPatient,setChartPatient]=useState(patientId);
  const name=data.user.name.replace(/^Dr\. /,'').split(' ')[0];
  return <>
    <div className="command-welcome"><AnimatedHealthcareBackground/><SignalPath className="command-welcome__signal"/>
    <PageHeading eyebrow={t(data.user.role==='doctor'?'DOCTOR PORTAL':'NURSE PORTAL')} title={t(data.user.role==='doctor'?'Clinical command center':'Nursing workspace')}
      description={t('Welcome, {name}.',{name})+` ${new Intl.DateTimeFormat(document.documentElement.lang==='kn'?'kn-IN':undefined,{dateStyle:'full'}).format(new Date())}`}
      actions={<>{data.user.role==='doctor'&&<a className="button secondary" href={patientLink(patientId||'','intelligence')}><Sparkles size={16}/> {t('Nexus Intelligence')}</a>}<a className="button secondary" href={patientLink(patientId||'','monitoring')}><Activity size={16}/> {t('Monitor vitals')}</a>
        {data.user.role==='doctor'&&<a className="button primary" href={patientLink(patientId||'','reports')}><Plus size={17}/> {t('Upload report')}</a>}</>}/>
    </div>
    <div className="metric-grid clinical-metrics">
      {[
        ['Total patients',data.patients.length,Users,'blue','Assigned to you','patients'],
        ['Patients needing review',queue.length,HeartPulse,'orange','With an unresolved alert','patients'],
        ['Active alerts',active.length,Bell,'red',active.filter(a=>a.severity==='high').length+' '+t('high priority'),'alerts'],
        ['Pending reports',pending.length,FileText,'teal','Awaiting clinician review',data.user.role==='doctor'?'reports':'patients'],
        ['Pending follow-ups',followups.length,ClipboardCheck,'blue','Open care tasks','tasks'],
        ['Upcoming appointments',appointments.length,CalendarDays,'blue','Scheduled visits','appointments'],
      ].map(([label,value,Icon,tone,detail,page])=><a href={'/app/'+page} className="metric" key={label}><span className={'metric-icon tone-'+tone}><Icon size={18} aria-hidden="true"/></span><span>{t(label)}</span>{tone==='red'?<strong>{value}</strong>:<Count value={value}/>}<small>{t(detail)}</small></a>)}
    </div>
    <div className="overview-grid">
      <Panel className="priority-panel" title={t('Patient priority queue')} subtitle={t('Open alerts ordered by demonstration priority.')} action={<TextLink href="/app/alerts">{t('Alert center')}</TextLink>}>
        <div ref={queueRef}>{queue.length?queue.map((patientId,index)=>{
          const alert=active.find(a=>a.patientId===patientId);
          const patient=data.patients.find(p=>p.id===patientId);
          return <a className="queue-row" data-motion-key={patientId} key={patientId} href={patientLink(patientId,'alerts')}><Avatar name={patient.name} tone={index}/><div><strong>{patient.name}</strong><small>{patient.ward} · {t(alert.title)}</small></div><PulseSparkline readingList={byPatient(data.vitals,patientId)}/><Badge tone={alert.severity==='high'?'red':'orange'}>{t(alert.severity==='high'?'High priority':'Review')}</Badge><ArrowRight size={15}/></a>;
        }):<Empty>{t('No unresolved alerts for your patients.')}</Empty>}</div>
      </Panel>
      <Panel className="vital-panel" title={t('Vital trends')} subtitle={t('Recent recorded synthetic readings.')} action={<select className="trend-select" aria-label={t('Trend patient')} value={chartPatient||patientId||''} onChange={e=>setChartPatient(e.target.value)}>
        {data.patients.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>}>
        <VitalChart readings={byPatient(data.vitals,chartPatient||patientId)} live={data.simulations.some(s=>s.patientId===(chartPatient||patientId)&&!s.paused)} rules={data.rules}/>
      </Panel>
      <Panel className="activity-panel" title={t('Recent clinical activity')} action={<TextLink href="/app/history">{t('History')}</TextLink>}><ActivityList events={data.events.slice(0,5)}/></Panel>
      <Panel className="upcoming-panel" title={t('Upcoming appointments')} action={<TextLink href="/app/appointments">{t('Schedule')}</TextLink>}>
        {appointments.length?appointments.slice(0,4).map(a=><RecordRow key={a.id} title={t(a.title)} detail={patientName(data,a.patientId)+' · '+a.location} meta={<Badge tone="blue">{shortDate(a.scheduledAt)}</Badge>} href="/app/appointments"/>):<Empty>{t('No upcoming appointments.')}</Empty>}
      </Panel>
      {data.user.role==='doctor'&&<><Panel className="recent-report-panel" title={t('Recent medical reports')} action={<TextLink href="/app/reports">{t('Reports')}</TextLink>}>{data.reports.length?data.reports.slice(0,4).map(r=>
        <RecordRow key={r.id} title={displayRecordTitle(r.title,t)} detail={patientName(data,r.patientId)+' · '+shortDate(r.createdAt)} meta={<Badge tone={r.status==='reviewed'?'teal':'orange'}>{t(r.status)}</Badge>} href={patientLink(r.patientId,'reports')}/>):<Empty>{t('No reports uploaded.')}</Empty>}</Panel>
      <Panel className="briefings-panel" title={t('Doctor briefings')} action={<TextLink href="/app/briefing">{t('Briefings')}</TextLink>}>{data.documents.some(d=>d.kind==='briefing')?data.documents.filter(d=>d.kind==='briefing').slice(0,4).map(d=>
        <RecordRow key={d.id} title={patientName(data,d.patientId)} detail={date(d.createdAt)} meta={<Badge>{t(d.status)}</Badge>} href={patientLink(d.patientId,'briefing')}/>):<Empty>{t('Generate a briefing from recorded patient activity.')}</Empty>}</Panel></>}
    </div>
    <PatientIntelligenceJourney data={data} patientId={patientId||data.patients[0]?.id}/>
  </>;
}

export function ActivityList({events}) {
  const t=useT();
  const language=useLanguage();
  return events.length?<ul className="activity-list">{events.map(e=>{
    const Icon=e.type.startsWith('Alert')?Bell:e.type.startsWith('Report')?FileText:e.type.startsWith('Appointment')?CalendarDays:
      e.type.startsWith('Vital')?Activity:ClipboardCheck;
    return <li key={e.id}><span aria-hidden="true" className="activity-symbol"><Icon size={15}/></span>
      <details><summary><strong>{t(e.type)}</strong><small>{date(e.createdAt)} · {t(e.source)}</small></summary>
        <p>{localizeClinicalDetail(t(e.details),language)}</p>{e.actor&&<small>{e.actor}</small>}</details></li>;
  })}</ul>:<Empty>{t('No timeline entries match these filters.')}</Empty>;
}

export function Patients({data}) {
  const t=useT();
  const [search,setSearch]=useState('');
  const [filter,setFilter]=useState('all');
  const [sort,setSort]=useState('name');
  const [view,setView]=useState('list');
  const alerts=openAlerts(data.alerts);
  const rank=(id)=>alerts.some(a=>a.patientId===id&&a.severity==='high')?2:alerts.some(a=>a.patientId===id)?1:0;
  const patients=data.patients.filter(p=>(p.name+' '+p.id+' '+p.ward).toLowerCase().includes(search.toLowerCase())&&(filter==='all'||rank(p.id)>0))
    .sort((a,b)=>sort==='priority'?rank(b.id)-rank(a.id)||a.name.localeCompare(b.name):a.name.localeCompare(b.name));
  return <><PageHeading eyebrow={t('PATIENT DIRECTORY')} title={t(data.user.role==='nurse'?'Assigned patients':'Patients')} description={t('Open a patient workspace for readings, reports and care history.')}/>
    <Panel title={t('Patient roster')} subtitle={t('{count} matching patients',{count:patients.length})} action={<div className="segment"><button aria-pressed={view==='list'} onClick={()=>setView('list')}>{t('List')}</button><button aria-pressed={view==='grid'} onClick={()=>setView('grid')}>{t('Cards')}</button></div>}>
      <div className="form-row filters"><label><span className="sr-only">{t('Search patient name, ID or ward')}</span><span className="search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder={t('Search patient name, ID or ward')}/></span></label>
        <label><span className="sr-only">{t('All statuses')}</span><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">{t('All statuses')}</option><option value="review">{t('Needs review')}</option></select></label>
        <label><span className="sr-only">{t('Sort by name')}</span><select value={sort} onChange={e=>setSort(e.target.value)}><option value="name">{t('Sort by name')}</option><option value="priority">{t('Sort by priority')}</option></select></label></div>
      <div className={'directory directory-'+view}>{patients.length?patients.map((p,index)=><a className="queue-row patient-row" key={p.id} href={patientLink(p.id)}><Avatar name={p.name} tone={index}/><div><strong>{p.name}</strong><small>{p.id} · {p.age} · {p.ward}</small><small>{data.staff.find(staff=>staff.patientId===p.id&&staff.role==='doctor')?.name||t('No doctor assigned')}</small></div><DirectorySnapshot data={data} patientId={p.id}/><Badge tone={rank(p.id)>1?'red':rank(p.id)?'orange':'teal'}>{t(rank(p.id)>1?'High priority':rank(p.id)?'Review':'No open alerts')}</Badge><ArrowRight size={16}/></a>):<Empty>{t('No patient matches your search.')}</Empty>}</div>
    </Panel></>;
}

function PulseSparkline({readingList}) {
  const values=readingList.slice(0,10).reverse().map(row=>row.hr);
  if(values.length<2)return null;
  const min=Math.min(...values),span=Math.max(5,Math.max(...values)-min);
  const points=values.map((value,index)=>`${index/(values.length-1)*66+2},${20-(value-min)/span*17}`).join(' ');
  return <svg className="sparkline" viewBox="0 0 70 23" role="img" aria-label={'Recent heart rate: '+values.at(-1)+' beats per minute'}>
    <polyline points={points}/>
  </svg>;
}

function DirectorySnapshot({data,patientId}) {
  const t=useT();
  const reading=data.vitals.find(vital=>vital.patientId===patientId);
  const report=data.reports.find(item=>item.patientId===patientId);
  const pending=data.tasks.filter(item=>item.patientId===patientId&&!item.completedAt).length;
  return <div className="directory-snapshot"><span>{reading?reading.hr+' bpm · '+reading.spo2+'% SpO₂':t('No recent vitals')}</span><small>{report?displayRecordTitle(report.title,t):t('No report')} · {pending} {t('Open care tasks')}</small>{reading&&<small>{date(reading.recordedAt)}</small>}</div>;
}

export function PatientDetail({data,patient,action}) {
  const t=useT();
  return <><PageHeading eyebrow={patient.id+' / '+t('SYNTHETIC PATIENT')} title={patient.name} description={patient.age+' · '+patient.ward}
    actions={<a className="button secondary" href="/app/patients">{t('All patients')}</a>}/>
    <div className="shortcut-row">
      <a className="button primary" href={patientLink(patient.id,'monitoring')}><Activity size={16}/> {t('Monitoring')}</a>
      {data.user.role==='doctor'&&<><a className="button secondary" href={patientLink(patient.id,'reports')}><FileText size={16}/> {t('Reports')}</a><a className="button secondary" href={patientLink(patient.id,'briefing')}>{t('Doctor briefing')}</a><a className="button secondary" href={patientLink(patient.id,'intelligence')}><Sparkles size={16}/> {t('Nexus Intelligence')}</a></>}
      <a className="button secondary" href={patientLink(patient.id,'alerts')}><Bell size={16}/> {t('Alerts')}</a>
      <a className="button secondary" href={patientLink(patient.id,'tasks')}><ClipboardCheck size={16}/> {t('Follow-ups')}</a>
    </div>
    <PatientIntelligenceJourney data={data} patientId={patient.id}/>
    <div className="dashboard-grid">
      <Panel title={t('Health trends')}><VitalChart readings={byPatient(data.vitals,patient.id)} rules={data.rules}/></Panel>
      <Panel title={t('Clinical notes')} subtitle={patient.symptoms||t('No recorded symptoms.')}><NoteForm patientId={patient.id} action={action}/>
        {byPatient(data.notes,patient.id).map(n=><RecordRow key={n.id} title={n.text} detail={n.actor+' · '+date(n.createdAt)}/>)}</Panel>
      <Panel title={t('Recent reports')}>{byPatient(data.reports,patient.id).length?byPatient(data.reports,patient.id).slice(0,5).map(r=><RecordRow key={r.id} title={displayRecordTitle(r.title,t)} detail={date(r.createdAt)} meta={<Badge>{t(r.status)}</Badge>} href={data.user.role==='doctor'?patientLink(patient.id,'reports'):undefined}/>):<Empty>{t('No reports for this patient.')}</Empty>}</Panel>
      <Panel title={t('Patient timeline')} action={<TextLink href={patientLink(patient.id,'history')}>{t('Full history')}</TextLink>}><ActivityList events={byPatient(data.events,patient.id).slice(0,7)}/></Panel>
    </div></>;
}

function NoteForm({patientId,action}) {
  const t=useT();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  async function save(e) {
    e.preventDefault(); const form=e.currentTarget; const text=new FormData(form).get('text');
    setBusy(true); setError('');
    try { await action({action:'add-note',patientId,text},t('Clinical note saved.')); form.reset(); }
    catch(err) {setError(err.message);} finally {setBusy(false);}
  }
  return <form className="stack" onSubmit={save}><label>{t('New clinical note')}<textarea name="text" rows="2" required maxLength="4000"/></label>
    {error&&<p role="alert" className="form-error">{error}</p>}<button className="button secondary" disabled={busy}>{busy?t('Saving…'):t('Save note')}</button></form>;
}

export function History({data,patientId}) {
  const t=useT();
  const [type,setType]=useState('');
  const [from,setFrom]=useState('');
  const [to,setTo]=useState('');
  const events=patientId?byPatient(data.events,patientId):data.events;
  const days=(at)=>localDay(at);
  const filtered=events.filter(e=>(!type||e.type===type)&&(!from||days(e.createdAt)>=from)&&(!to||days(e.createdAt)<=to));
  return <><PageHeading eyebrow={t('PATIENT RECORDS')} title={t('Patient history')} description={patientId?t('Timeline for {name}',{name:patientName(data,patientId)}):t('Timestamped events across your assigned patient records.')}/>
    <Panel title={t('Unified timeline')}><div className="form-row filters"><label>{t('Event type')}<select value={type} onChange={e=>setType(e.target.value)}><option value="">{t('All events')}</option>{[...new Set(events.map(e=>e.type))].sort().map(type=><option key={type}>{t(type)}</option>)}</select></label>
      <label>{t('From')}<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>{t('Through')}<input type="date" value={to} min={from} onChange={e=>setTo(e.target.value)}/></label></div><ActivityList events={filtered}/></Panel></>;
}

function localDay(value) {
  const item=new Date(value);
  return new Date(item.getTime()-item.getTimezoneOffset()*60_000).toISOString().slice(0,10);
}
