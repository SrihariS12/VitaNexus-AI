import React from 'react';
import { useState } from 'react';
import { CalendarDays,Download,FileText,Mail,MapPin,MessageCircle,Plus,Printer } from 'lucide-react';
import { Badge,byPatient,date,Dialog,download,Empty,FormError,localInput,Panel,PageHeading,PatientSelect,printRecord,prototype,RecordRow,StaffSelect,useSubmit,displayRecordTitle } from './shared.jsx';
import { patientName } from './Overview.jsx';
import { useLanguage,useT } from './i18n.js';

export function Tasks({data,filterPatient,patientId,setPatient,action}) {
  const t=useT();
  const [view,setView]=useState('open');
  const staff=data.user.role;
  const tasks=(filterPatient?byPatient(data.tasks,filterPatient):data.tasks).filter(t=>
    (staff!=='nurse'||t.assigneeId===data.user.id)&&(view==='all'||(view==='closed'?t.completedAt:!t.completedAt)));
  const [create,state]=useSubmit(async (values,form)=>{
    await action({action:'create-task',patientId,assigneeId:values.get('assigneeId'),title:values.get('title'),
      dueAt:new Date(values.get('dueAt')).toISOString(),reportId:values.get('reportId')||undefined},t('Follow-up saved.'));
    form.reset();
  });
  return <><PageHeading eyebrow={t('CARE COORDINATION')} title={t('Follow-up tasks')} description={t('Keep track of responsible staff, due dates and open actions from alerts and reports.')}/>
    <div className="dashboard-grid">
      <Panel title={staff==='nurse'?t('My assigned tasks'):t('Reminder dashboard')} surface="workflow" action={<select value={view} onChange={e=>setView(e.target.value)} aria-label={t('All tasks')}>
        <option value="open">{t('Open')}</option><option value="closed">{t('Completed')}</option><option value="all">{t('All tasks')}</option></select>}>
        {tasks.length?<div className="task-board">{(view==='closed'?['Completed']:view==='open'?['Overdue','Pending']:['Overdue','Pending','Completed']).map(status=>{
          const entries=tasks.filter(task=>taskStatus(task)===status);
          return <section className="task-lane" data-status={status} key={status}><h3>{t(status)} <Badge>{entries.length}</Badge></h3>
            {entries.map(task=><Task key={task.id} task={task} action={action} data={data}/>)}</section>;
        })}</div>:<Empty>{t('No follow-ups match this view.')}</Empty>}
      </Panel>
      <Panel title={t('Create a follow-up')}><form onSubmit={create} className="stack">
        <PatientSelect patients={data.patients} value={patientId} onChange={setPatient} label={t('Patient')}/>
        <label>{t('Task title')}<input required name="title" maxLength="160"/></label>
        <StaffSelect staff={data.staff} patientId={patientId} key={patientId} label={t('Assigned clinician')}/>
        <label>{t('Due date and time')}<input required name="dueAt" type="datetime-local" defaultValue={localInput()}/></label>
        <label>{t('Link medical report')}<select name="reportId"><option value="">{t('No linked report')}</option>{byPatient(data.reports,patientId).map(r=><option key={r.id} value={r.id}>{r.title} · {date(r.createdAt)}</option>)}</select></label>
        <FormError message={state.message}/><button className="button primary" disabled={!patientId||state.busy}><Plus size={16}/> {t('Add follow-up')}</button></form>
      </Panel>
    </div></>;
}

const taskStatus=task=>task.completedAt?'Completed':Date.parse(task.dueAt)<Date.now()?'Overdue':'Pending';

function Task({task,data,action}) {
  const t=useT();
  const [submit,state]=useSubmit(async()=>action({action:'complete-task',taskId:task.id},t('Follow-up completed.')));
  const overdue=Date.parse(task.dueAt)<Date.now();
  const related=data.reports.find(r=>r.id===task.reportId);
  return <div className="task-item"><RecordRow title={task.title} detail={patientName(data,task.patientId)+' · '+task.assignee+' · '+date(task.dueAt)}
    meta={<Badge tone={task.completedAt?'teal':overdue?'red':'orange'}>{t(task.completedAt?'Completed':overdue?'Overdue':'Pending')}</Badge>}/>
    <small className="muted">{task.alertId?t('Linked to alert'):related?t('Linked report')+': '+displayRecordTitle(related.title,t):''}</small>
    {!task.completedAt&&<form onSubmit={submit}><FormError message={state.message}/><button className="button secondary" disabled={state.busy}>{t('Mark completed')}</button></form>}</div>;
}

const genericReminder = 'Appointment reminder from VitaNexus AI. Please check your schedule for the date and time.';
const calendarDate = (value)=>new Date(value).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
function calendar(item,title='Health appointment') {
  const start=calendarDate(item.scheduledAt);
  const end=calendarDate(Date.parse(item.scheduledAt)+30*60_000);
  return {
    link:'https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:title,dates:start+'/'+end}),
    body:['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//VitaNexus AI//Demo//EN','BEGIN:VEVENT',`UID:${item.id}@vitanexus.demo`,
      'DTSTAMP:'+calendarDate(Date.now()),'DTSTART:'+start,'DTEND:'+end,'SUMMARY:'+title,'END:VEVENT','END:VCALENDAR',''].join('\r\n'),
  };
}

export function Appointments({data,patientId,setPatient,action}) {
  const staff=data.user.role!=='patient';
  const t=useT();
  const language=useLanguage();
  const [edit,setEdit]=useState(null);
  const [share,setShare]=useState(false);
  const [layout,setLayout]=useState('list');
  const [showCancelled,setShowCancelled]=useState(false);
  const [month,setMonth]=useState(()=>{const d=new Date();return new Date(d.getFullYear(),d.getMonth(),1);});
  const items=data.appointments.filter(a=>showCancelled||!a.cancelledAt);
  return <><PageHeading eyebrow={t('SCHEDULING')} title={t('Appointments')} description={t('Manage follow-up visits and open appointment details in your preferred calendar.')}
    actions={staff&&<button className="button primary" onClick={()=>setEdit({})} disabled={!patientId}><Plus size={17}/> {t('New appointment')}</button>}/>
    <Panel title={t(layout==='calendar'?'Appointment calendar':'Scheduled visits')}
      action={<div className="segment"><button aria-pressed={layout==='list'} onClick={()=>setLayout('list')}>{t('List')}</button><button aria-pressed={layout==='calendar'} onClick={()=>setLayout('calendar')}><CalendarDays size={15}/> {t('Calendar')}</button></div>}>
      <label className="checkbox list-filter"><input type="checkbox" checked={showCancelled} onChange={e=>setShowCancelled(e.target.checked)}/> {t('Show cancelled appointments')}</label>
      {layout==='calendar'&&<Calendar month={month} setMonth={setMonth} items={items} language={language}/>}
      {items.length?items.map(item=><Appointment key={item.id} item={item} staff={staff} t={t} data={data} action={action} onEdit={()=>setEdit(item)} onShare={()=>setShare(true)}/>):
        <Empty>{t('No appointments are scheduled.')}</Empty>}
    </Panel>
    {edit&&<AppointmentDialog item={edit} patientId={patientId} patients={data.patients} action={action} onClose={()=>setEdit(null)}/>}
    {share&&<Dialog title={t('Share a generic reminder')} onClose={()=>setShare(false)}><p>{t(genericReminder)}</p>
      <a className="button primary" href={'https://wa.me/?text='+encodeURIComponent(t(genericReminder))} target="_blank" rel="noreferrer"><MessageCircle size={16}/> {t('Confirm and open WhatsApp')}</a>
      <a className="button secondary" href={'mailto:?subject=Appointment%20reminder&body='+encodeURIComponent(t(genericReminder))}><Mail size={16}/> {t('Open email draft')}</a></Dialog>}
  </>;
}

function Appointment({item,staff,t,data,action,onEdit,onShare}) {
  const [cancel,state]=useSubmit(async()=>action({action:'cancel-appointment',appointmentId:item.id},t('Appointment cancelled.')));
  const integrations=calendar(item,t('Health appointment'));
  const locations='https://www.google.com/maps/dir/?'+new URLSearchParams({api:'1',destination:item.location});
  return <article className="appointment"><RecordRow title={t(item.title)} detail={patientName(data,item.patientId)+' · '+date(item.scheduledAt)+' · '+item.location}
    meta={<Badge tone={item.cancelledAt?'muted':'blue'}>{t(item.cancelledAt?'Cancelled':'Scheduled')}</Badge>}/>
    {!item.cancelledAt&&<><div className="shortcut-row">
      <a className="button secondary" href={locations} target="_blank" rel="noreferrer"><MapPin size={15}/> {t('Directions')}</a>
      <a className="button secondary" href={integrations.link} target="_blank" rel="noreferrer">Google Calendar</a>
      <button className="button secondary" onClick={()=>download('health-appointment.ics',integrations.body,'text/calendar;charset=utf-8')}><Download size={15}/> ICS</button>
      <button className="button secondary" onClick={onShare}>{t('Share reminder')}</button>
      {staff&&<><button className="button subtle" onClick={onEdit}>{t('Edit')}</button><form onSubmit={e=>{if(confirm(t('Cancel this appointment?')))cancel(e);else e.preventDefault();}}><button className="button subtle" disabled={state.busy}>{t('Cancel appointment')}</button></form></>}
    </div><FormError message={state.message}/></>}
  </article>;
}

function AppointmentDialog({item,patientId,patients,action,onClose}) {
  const t=useT();
  const [patient,setPatient]=useState(item.patientId||patientId);
  const [submit,state]=useSubmit(async values=>{
    await action({action:'save-appointment',appointmentId:item.id,patientId:patient,title:values.get('title'),
      scheduledAt:new Date(values.get('scheduledAt')).toISOString(),location:values.get('location')},t('Appointment saved.'));
    onClose();
  });
  return <Dialog title={t(item.id?'Edit appointment':'New appointment')} onClose={onClose}><form className="stack" onSubmit={submit}>
    {item.id?<p>{patients.find(p=>p.id===patient)?.name}</p>:<PatientSelect value={patient} onChange={setPatient} patients={patients} label={t('Patient')}/>}
    <label>{t('Appointment title')}<input name="title" defaultValue={item.title} maxLength="160" required/></label>
    <label>{t('Date and time')}<input name="scheduledAt" type="datetime-local" defaultValue={localInput(item.scheduledAt)} required/></label>
    <label>{t('Hospital or clinic')}<input name="location" defaultValue={item.location} maxLength="160" required/></label>
    <FormError message={state.message}/><button className="button primary" disabled={state.busy}>{state.busy?t('Saving…'):t('Save appointment')}</button></form></Dialog>;
}

function Calendar({month,setMonth,items,language='en'}) {
  const t=useT();
  const year=month.getFullYear(),m=month.getMonth();
  const days=new Date(year,m+1,0).getDate();
  const offset=month.getDay();
  const weekdays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  return <div className="calendar">
    <div className="calendar-head"><button className="button secondary" aria-label="Previous month" onClick={()=>setMonth(new Date(year,m-1,1))}>‹</button>
      <strong>{month.toLocaleDateString(language==='kn'?'kn-IN':undefined,{month:'long',year:'numeric'})}</strong>
      <button className="button secondary" aria-label="Next month" onClick={()=>setMonth(new Date(year,m+1,1))}>›</button></div>
    <div className="calendar-grid">{weekdays.map(d=><strong key={d}>{t(d)}</strong>)}
      {Array.from({length:offset},(_,i)=><span key={'empty'+i}/>)}
      {Array.from({length:days},(_,i)=>{const day=i+1;const scheduled=items.filter(item=>{
        const date=new Date(item.scheduledAt);return date.getFullYear()===year&&date.getMonth()===m&&date.getDate()===day;
      });return <div key={day} data-has-items={scheduled.length>0} aria-label={day+', '+scheduled.length+' '+t('appointments')}>{day}{scheduled.length>0&&<small>{scheduled.length} {t('visits')}</small>}</div>;})}</div>
  </div>;
}

export function Documents({data,patientId,setPatient,kind,action,notify}) {
  const t=useT();
  const language=useLanguage();
  const name=t(kind==='briefing'?'Doctor briefing':'Shift handover');
  const [selected,setSelected]=useState('');
  const documents=byPatient(data.documents,patientId).filter(d=>d.kind===kind);
  const item=documents.find(d=>d.id===selected)||documents[0];
  const [draft,state]=useSubmit(async()=>{const result=await action({action:'draft-document',patientId,kind},name+' '+t('draft generated.'));setSelected(result.id);});
  return <><PageHeading eyebrow={t('CLINICAL DOCUMENTATION')} title={name} description={t(kind==='briefing'?'Assemble a patient briefing from timestamped records and open tasks.':'Create an SBAR-style handover from recorded observations and pending next steps.')}/>
    <div className="page-patient"><PatientSelect patients={data.patients} value={patientId} onChange={setPatient} label={t('Patient')}/></div>
    {language==='kn'&&<p className="inline-meta muted">{t('Stored briefings and handovers remain in English for clinician review. Patient report explanations are available in Kannada.')}</p>}
    <div className="report-layout"><Panel title={t('Saved documents')}>
      <form onSubmit={draft} className="stack"><FormError message={state.message}/><button className="button primary" disabled={!patientId||state.busy}><Plus size={16}/>{state.busy?t('Generating…'):t('Generate draft')}</button></form>
      {documents.length?documents.map(d=><RecordRow key={d.id} title={date(d.createdAt)} detail={d.author} meta={<Badge>{t(d.status)}</Badge>} onClick={()=>setSelected(d.id)}/>):<Empty>{t('No drafts for this patient.')}</Empty>}
    </Panel>{item?<Panel title={name} subtitle={patientName(data,patientId)} action={<Badge tone={item.status==='approved'?'teal':'orange'}>{t(item.status==='approved'?'Clinician approved':'Generated records-based draft')}</Badge>}>
      <DocumentEditor key={item.id+':'+item.status+':'+item.text} item={item} name={name} action={action} notify={notify}/></Panel>:<Panel><Empty>{t('Generate a draft to review and approve it here.')}</Empty></Panel>}</div></>;
}

function DocumentEditor({item,name,action,notify}) {
  const t=useT();
  const [text,setText]=useState(item.text);
  const [save,state]=useSubmit(async(values,form,intent)=>{
    const approve=intent==='approve';
    await action({action:'save-document',documentId:item.id,text,approve},t(approve?'Document approved.':'Draft updated.'));
  });
  const printable=(item.status==='approved'?t('Clinician approved')+' · '+date(item.approvedAt):t('Generated records-based draft')+' · '+t('Awaiting clinician approval'))+'\n\n'+item.text;
  return <>
    {item.status==='approved'?<pre className="clinical-text">{item.text}</pre>:
    <form className="stack" onSubmit={save}><label>{t('Review draft')}<textarea value={text} onChange={e=>setText(e.target.value)} rows="18" required maxLength="30000"/></label>
      <FormError message={state.message}/><div className="shortcut-row"><button className="button secondary" disabled={state.busy}>{t('Save draft')}</button>
      <button className="button primary" value="approve" disabled={state.busy}>{t('Approve document')}</button></div></form>}
    {item.kind==='handover'&&<details className="push"><summary>{t('SBAR preview')}</summary>{text.split('\n\n').map((block,index)=>{const [heading,...lines]=block.split('\n');return <div className="sb-card" key={index}><strong>{heading}</strong><p>{lines.join(' ')}</p></div>;})}</details>}
    <details className="push"><summary>{t('Recorded source references')}</summary><pre className="clinical-text">{JSON.stringify(JSON.parse(item.sources),null,2)}</pre></details>
    <div className="shortcut-row push"><a className="button secondary" href={'/api/documents/'+item.id+'/summary.pdf'} download={t(name)+'.pdf'}><Download size={16}/> {t('Download PDF')}</a>
      <button className="button secondary" onClick={()=>{if(!printRecord(name,printable))notify(t('Allow pop-ups to print this document.'));}}><Printer size={16}/> {t('Print / Save as PDF')}</button></div>
  </>;
}
