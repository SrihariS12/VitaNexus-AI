import React from 'react';
import { useState } from 'react';
import { Activity,HeartPulse,Pause,Play,Radio,RotateCcw,Square,Thermometer,Wind } from 'lucide-react';
import { VitalChart } from './Chart.jsx';
import { ClinicalSurface } from './ClinicalSurface.jsx';
import { Badge,byPatient,date,Empty,FollowStages,FormError,localInput,Panel,PageHeading,PatientSelect,StaffSelect,stages,useSubmit } from './shared.jsx';
import { patientName } from './Overview.jsx';
import { useT,useLanguage } from './i18n.js';
import { localizeClinicalDetail } from './messages.js';

const scenarios = [['stable','Stable'],['deterioration','Deterioration'],['recovery','Recovery'],['missing','Missing data'],['custom','Custom readings']];
const fields = [['hr','Heart rate (bpm)',20,250,1,84],['spo2','Oxygen saturation (%)',50,100,1,97],['temp','Temperature (°C)',30,45,.1,36.8]];
const getVitals = (form) => Object.fromEntries(fields.map(([key])=>[key,Number(form.get(key))]));

function VitalFields() {
  const t=useT();
  return <div className="form-row">{fields.map(([key,label,min,max,step,defaultValue])=><label key={key}>{t(label)}<input type="number" name={key} required min={min} max={max} step={step} defaultValue={defaultValue}/></label>)}</div>;
}

export function Monitoring({data,patientId,setPatient,action}) {
  const t=useT();
  const [scenario,setScenario]=useState('stable');
  const run=data.simulations.find(item=>item.patientId===patientId);
  const running=!!run&&!run.paused;
  const readings=byPatient(data.vitals,patientId);
  const newest=readings[0];
  const [manual,manualState]=useSubmit(async form=>action({action:'record-vital',patientId,...getVitals(form)},t('Manual synthetic reading saved.')));
  const [simulate,simulationState]=useSubmit(async form=>action({action:'start-simulator',patientId,scenario,
    intervalSeconds:1, ...(scenario==='custom'?getVitals(form):{})},t('Synthetic simulator started.')));
  const [control,controlState]=useSubmit(async(form,element,intent)=>action({action:intent,patientId}));
  return <><PageHeading eyebrow={t('HEALTH MONITORING')} title={t('Vital signs')} description={t('Record synthetic measurements or demonstrate how changing readings generate review alerts.')}/>
    <div className="page-patient"><PatientSelect patients={data.patients} value={patientId} onChange={setPatient} label={t('Patient')}/></div>
    <div className="monitor-body"><div className="monitor-canvas" data-running={running}><ClinicalSurface variant="ecg" intensity="rich"/><header className="monitor-heading"><span><Activity size={16}/> {t('Vital signal monitor')}</span><Badge tone={running?'teal':'muted'}>{running?t(run?.scenario==='missing'?'Missing-data scenario':'Live simulation'):run?t('Simulation paused'):t('Monitoring history')}</Badge></header>
    <div className="vital-grid">
      {[[HeartPulse,'Heart rate','hr','bpm','teal'],[Wind,'Oxygen saturation','spo2','%','blue'],[Thermometer,'Temperature','temp','°C','orange']].map(([Icon,label,key,unit,tone])=><div className="metric" key={key}>
        {key==='spo2'&&<span className="metric-instrument metric-instrument--oxygen" aria-hidden="true"/>}
        {key==='temp'&&<span className="metric-instrument metric-instrument--thermal" aria-hidden="true"/>}
        <span className={'metric-icon tone-'+tone}><Icon size={19}/></span><span>{t(label)}</span><strong>{newest?.[key]??'—'} <small>{unit}</small></strong>
        <small>{newest?new Date(newest.recordedAt).toLocaleTimeString(document.documentElement.lang==='kn'?'kn-IN':undefined)+' · '+t(newest.source):t('No reading')}</small></div>)}
    </div>
    <Panel title={t('Vital history')} subtitle={t('Synthetic trends · 90 recent readings')}><VitalChart readings={readings} live={running} rules={data.rules}/></Panel></div>
    <div className="monitor-controls">
      <Panel className="manual-control" title={t('Manual vital entry')} subtitle={t('Authorized staff entry · Synthetic values only')} action={<Activity size={19}/>}>
        <form className="stack" onSubmit={manual}><VitalFields/><FormError message={manualState.message}/><button className="button primary" disabled={!patientId||manualState.busy}>{manualState.busy?t('Saving…'):t('Save manual reading')}</button></form>
      </Panel>
      <Panel className="sim-control" title={t('Demo simulator')} subtitle={t('Software-generated synthetic readings')} action={<Badge tone={running?'teal':'muted'}>{t(running?'Running':run?'Paused':'Stopped')}</Badge>}>
        {run&&<div className="callout"><Radio size={16}/><div><strong>{t(scenarios.find(([id])=>id===run.scenario)?.[1]||'Stable')} {t('scenario')}</strong><p>{running?t('One scheduled reading per second'):t('Paused · recorded history retained')}</p></div></div>}
        <form className="stack" onSubmit={simulate}><div className="form-row"><label>{t('Scenario')}<select value={scenario} onChange={e=>setScenario(e.target.value)}>{scenarios.map(([id,label])=><option key={id} value={id}>{t(label)}</option>)}</select></label>
          <p className="inline-meta">{t('Updates every second when running.')}</p></div>
          {scenario==='custom'&&<VitalFields/>}<FormError message={simulationState.message}/>
          <button className="button primary" disabled={!patientId||simulationState.busy}><Play size={16}/>{t(run?'Restart scenario':'Start simulation')}</button>
        </form>
        {run&&<form className="stack push" onSubmit={control}><FormError message={controlState.message}/><div className="shortcut-row"><button name="intent" value={running?'pause-simulator':'resume-simulator'} className="button secondary" disabled={controlState.busy}>{running?<Pause size={15}/>:<Play size={15}/>} {t(running?'Pause simulation':'Resume simulation')}</button><button name="intent" value="stop-simulator" className="button secondary" disabled={controlState.busy}><Square size={15}/> {t('Stop simulation')}</button><button name="intent" value="reset-simulator" className="button subtle" disabled={controlState.busy} onClick={()=>setScenario('stable')}><RotateCcw size={15}/> {t('Reset simulator')}</button></div></form>}
      </Panel>
    </div></div>
  </>;
}

export function Alerts({data,filterPatient,action}) {
  const t=useT();
  const [status,setStatus]=useState('open');
  const [chosen,setChosen]=useState('');
  const shown=data.alerts.filter(a=>(status==='all'||(status==='open'?a.status!=='Resolved':a.status==='Resolved'))&&(!(chosen||filterPatient)||a.patientId===(chosen||filterPatient)));
  return <><PageHeading eyebrow={t('CLOSED-LOOP CARE')} title={t('Alert center')} description={t('Track who receives each alert, what staff record and which follow-up remains open.')}/>
    <div className="form-row filters standalone"><label>{t('Alert status')}<select value={status} onChange={e=>setStatus(e.target.value)}><option value="open">{t('Unresolved')}</option><option value="resolved">{t('Resolved')}</option><option value="all">{t('All alerts')}</option></select></label>
      <label>{t('Patient')}<select value={chosen||filterPatient||''} onChange={e=>setChosen(e.target.value||'all')}><option value={chosen==='all'?'all':''}>{t('All patients')}</option>{data.patients.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label></div>
    <div className="stack">{(chosen==='all'?data.alerts.filter(a=>status==='all'||(status==='open'?a.status!=='Resolved':a.status==='Resolved')):shown).map(alert=><Alert key={alert.id} alert={alert} data={data} action={action}/>)}
      {(chosen==='all'?data.alerts.filter(a=>status==='all'||(status==='open'?a.status!=='Resolved':a.status==='Resolved')):shown).length===0&&<Panel><Empty>{t('No alerts match this view.')}</Empty></Panel>}</div></>;
}

function Alert({alert,data,action}) {
  const t=useT();
  const language=useLanguage();
  const next=stages[stages.indexOf(alert.status)+1];
  const pending=data.tasks.filter(t=>t.alertId===alert.id&&!t.completedAt);
  const [submit,state]=useSubmit(async values=>{
    const payload={action:'transition-alert',alertId:alert.id,stage:next};
    for(const name of ['assigneeId','note','dueAt']) {
      const value=values.get(name);
      if(value)payload[name]=name==='dueAt'?new Date(value).toISOString():value;
    }
    await action(payload,t('Alert updated to {stage}.',{stage:t(next)}));
  });
  const allowed=next!=='Acknowledged'||alert.assigneeId===data.user.id;
  const button={
    Assigned:'Assign alert',Acknowledged:'Acknowledge alert',Reviewed:'Record review',
    'Follow-up scheduled':'Create linked follow-up',Resolved:'Resolve alert',
  }[next];
  return <Panel className="alert-panel" title={t(alert.title)} subtitle={patientName(data,alert.patientId)+' · '+date(alert.updatedAt)}
    action={<Badge tone={alert.status==='Resolved'?'teal':alert.severity==='high'?'red':'orange'}>{t(alert.status==='Resolved'?'Resolved':alert.severity==='high'?'High priority':'Review')}</Badge>}>
    <p className="alert-details">{localizeClinicalDetail(alert.details,language)}</p>
    <p className="muted inline-meta">{t('Source')}: {t(alert.source)} · {alert.count} {t(alert.count===1?'detection':'detections')}{alert.assignee&&' · '+t('Assigned to')+' '+alert.assignee}</p>
    <FollowStages status={alert.status}/>
    <div className="shortcut-row">{alert.rule.startsWith('report:')?<a className="text-link" href={'/app/reports?patient='+alert.patientId+'&report='+alert.rule.slice(7)}>{t('View linked report')}</a>:<a className="text-link" href={'/app/monitoring?patient='+alert.patientId}>{t('Inspect patient readings')}</a>}</div>
    {alert.note&&<p className="inline-meta"><strong>{t('Latest action')}</strong> · {alert.note}</p>}
    {pending.length>0&&<div className="callout"><div><strong>{t('Pending linked follow-up')}</strong><p>{pending.map(task=>task.title).join(', ')} · <a className="text-link" href="/app/tasks">{t('Open follow-up tasks')}</a></p></div></div>}
    {next&&allowed&&<form className="stack alert-form" key={next} onSubmit={submit}>
      {(next==='Assigned'||next==='Follow-up scheduled')&&<StaffSelect staff={data.staff} patientId={alert.patientId} label={t('Assigned clinician')}/>}
      {next==='Follow-up scheduled'&&<label>{t('Follow-up due')}<input required name="dueAt" type="datetime-local" defaultValue={localInput()}/></label>}
      {['Reviewed','Follow-up scheduled','Resolved'].includes(next)&&<label>{t(next==='Reviewed'?'Review and action note':next==='Resolved'?'Resolution note':'Follow-up title')}<input required name="note" maxLength={next==='Follow-up scheduled'?160:4000}/></label>}
      <FormError message={state.message}/><button className="button primary" disabled={state.busy||(next==='Resolved'&&pending.length>0)}>{state.busy?t('Saving…'):t(button)}</button>
    </form>}
    {!allowed&&<p className="muted">{t('Awaiting acknowledgment from {name}.',{name:alert.assignee})}</p>}
  </Panel>;
}
