import React,{useEffect,useState} from 'react';
import { ArrowUp,ArrowUpRight,Bell,CalendarDays,ClipboardCheck,FileText,HeartPulse,History,Network,NotebookPen,Stethoscope,Users } from 'lucide-react';
import { CARE_STEPS } from './brand.js';
import { Badge,RecordRow,Avatar,byPatient,date,openAlerts,displayRecordTitle } from './shared.jsx';
import { useT } from './i18n.js';

const labels=[
  ['patients','Assigned patients',Users,'cyan','Open patient directory'],
  ['monitoring','Live health monitoring',HeartPulse,'mint','Open monitoring'],
  ['reports','Medical report intelligence',FileText,'blue','Open report analysis'],
  ['alerts','Alerts and clinical review',Bell,'amber','Open alert center'],
  ['briefing','Doctor briefing',Stethoscope,'violet','Open briefings'],
  ['history','Patient history',History,'blue','Open full timeline'],
  ['appointments','Appointments and follow-ups',CalendarDays,'cyan','Open scheduling'],
  ['handover','Shift handover',NotebookPen,'violet','Open handover'],
  ['workflow','Connected care workflow',Network,'mint','Review active cases'],
];
const route=id=>'/app/'+(id==='workflow'?'alerts':id);

export function useCommandSection(enabled){
  const [active,setActive]=useState('overview');
  useEffect(()=>{
    if(!enabled){setActive('overview');return;}
    const items=[...document.querySelectorAll('[data-command-section]')];
    let frame=0;
    function read(){
      frame=0;
      const threshold=Math.min(window.innerHeight*.37,245);
      const section=items.findLast(item=>item.getBoundingClientRect().top<=threshold);
      setActive(section?.dataset.commandSection||'overview');
    }
    function queue(){if(!frame)frame=requestAnimationFrame(read);}
    queue();
    window.addEventListener('scroll',queue,{passive:true});
    window.addEventListener('resize',queue);
    return ()=>{window.removeEventListener('scroll',queue);window.removeEventListener('resize',queue);cancelAnimationFrame(frame);};
  },[enabled]);
  return active;
}

export function CommandSections({data,patientId}){
  const t=useT();
  const alerts=openAlerts(data.alerts);
  const readings=byPatient(data.vitals,patientId);
  const recent=readings[0];
  const patient=data.patients.find(person=>person.id===patientId);
  const name=id=>data.patients.find(person=>person.id===id)?.name||id;
  const docs=kind=>data.documents.filter(item=>item.kind===kind).slice(0,3);
  const roles=data.user.role==='doctor'?labels:labels.filter(([id])=>!['briefing','reports'].includes(id));
  const appointments=data.appointments.filter(item=>!item.cancelledAt&&Date.parse(item.scheduledAt)>Date.now());
  const pending=data.tasks.filter(item=>!item.completedAt);
  const nextDate=appointments[0]?.scheduledAt;
  const tracked=alerts[0];
  const stageByStatus={Detected:2,Assigned:2,Acknowledged:3,Reviewed:4,'Follow-up scheduled':5,Resolved:6};
  const trackedStage=stageByStatus[tracked?.status]??-1;
  const stats=(kind)=>docs(kind).length?docs(kind).map(doc=><RecordRow key={doc.id} title={name(doc.patientId)} detail={date(doc.createdAt)}
    meta={<Badge tone={doc.status==='approved'?'teal':'blue'}>{t(doc.status)}</Badge>} href={route(kind==='briefing'?'briefing':'handover')+'?patient='+doc.patientId}/>):<p className="muted">{t(kind==='briefing'?'No saved briefings yet.':'No saved handovers yet.')}</p>;
  const overview={
    patients:<div className="command-patients">{data.patients.slice(0,6).map(person=><a key={person.id} href={'/app/patients?patient='+person.id}><Avatar name={person.name}/><span><b>{person.name}</b><small>{person.id} · {person.ward}</small></span><ArrowUpRight size={15}/></a>)}</div>,
    monitoring:<><div className="command-signal">{[['Heart rate',recent?.hr,'bpm'],['SpO₂',recent?.spo2,'%'],['Temperature',recent?.temp,'°C']].map(([label,value,unit])=><div key={label}><small>{label}</small><strong>{value??'—'} <sub>{unit}</sub></strong></div>)}</div>
      <p className="muted">{patient?.name} {recent&&'· '+recent.source+' · '+date(recent.recordedAt)}</p></>,
    reports:data.reports.slice(0,4).map(item=><RecordRow key={item.id} title={displayRecordTitle(item.title,t)} detail={name(item.patientId)+' · '+date(item.createdAt)}
      meta={<Badge tone={item.status==='reviewed'?'teal':'orange'}>{item.status}</Badge>} href={'/app/reports?patient='+item.patientId+'&report='+item.id}/>),
    alerts:alerts.length?alerts.slice(0,4).map(item=><RecordRow key={item.id} title={t(item.title)} detail={name(item.patientId)+' · '+t(item.status)}
      meta={<Badge tone={item.severity==='high'?'red':'orange'}>{t(item.severity==='high'?'High priority':'Review')}</Badge>} href={'/app/alerts?patient='+item.patientId}/>):<p className="muted">{t('No open alerts.')}</p>,
    briefing:stats('briefing'),
    history:<ol className="command-events">{data.events.filter(item=>item.type!=='Vital reading').slice(0,5).map(item=><li key={item.id}><span/><b>{t(item.type)}</b><small>{date(item.createdAt)}</small></li>)}</ol>,
    appointments:<div className="command-schedule"><div><CalendarDays size={25}/><strong>{appointments.length}</strong><span>{t('Upcoming appointments')}</span>{nextDate&&<small>{date(nextDate)}</small>}</div><a href="/app/tasks"><ClipboardCheck size={25}/><strong>{pending.length}</strong><span>{t('Open follow-ups')}</span><small>{pending.filter(task=>Date.parse(task.dueAt)<Date.now()).length} {t('Overdue')}</small></a></div>,
    handover:stats('handover'),
    workflow:<><ol className="command-workflow">{CARE_STEPS.map((step,index)=><li key={step.title} data-state={index===trackedStage?'current':index<trackedStage?'complete':'pending'} aria-current={index===trackedStage?'step':undefined}><span>{index+1}</span>{t(step.title)}</li>)}</ol>{tracked&&<p>{name(tracked.patientId)} · {t(tracked.status)} · {date(tracked.updatedAt)}</p>}<p className="muted">{alerts.length} {t('open alerts')} · {pending.length} {t('follow-ups pending')}</p></>,
  };
  return <div className="command-stream">
    {roles.map(([id,title,Icon,tone,link])=><section data-command-section={id} data-section-reveal id={'command-'+id} key={id}
      className={'command-section command-section--'+id} data-accent={tone}>
      <div className="command-section__intro"><span className="command-section__icon"><Icon size={22}/></span><h2>{t(title)}</h2>
        <a className="text-link" href={route(id)}>{t(link)} <ArrowUpRight size={15}/></a></div>
      <span className="command-section__rule" aria-hidden="true" />
      <div className="command-section__preview">{overview[id]}</div>
    </section>)}
    <a className="button secondary command-top" href="#command-overview"><ArrowUp size={16}/> {t('Back to overview')}</a>
  </div>;
}
