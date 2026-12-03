import React from 'react';
import { useEffect,useId,useRef,useState } from 'react';
import { ArrowUpRight,Check,ChevronRight,ClipboardList,Moon,Sun,X } from 'lucide-react';
import { ClinicalSurface,surfaceVariantFor } from './ClinicalSurface.jsx';
import { setPreference,usePreferences } from './preferences.js';
import { useT } from './i18n.js';

export const prototype = 'Hackathon prototype · Synthetic records only · Not intended for clinical use';
export const stages = ['Detected','Assigned','Acknowledged','Reviewed','Follow-up scheduled','Resolved'];
const locale = () => (typeof document !== 'undefined' && document.documentElement.lang === 'kn' ? 'kn-IN' : undefined);
export const date = (value) => value ? new Intl.DateTimeFormat(locale(),{dateStyle:'medium',timeStyle:'short'}).format(new Date(value)) : '—';
export const shortDate = (value) => value ? new Intl.DateTimeFormat(locale(),{month:'short',day:'numeric'}).format(new Date(value)) : '—';
export const clock = (value) => new Intl.DateTimeFormat(locale(),{hour:'numeric',minute:'2-digit'}).format(new Date(value));
export const initials = (value = '') => value.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase();
export const byPatient = (items,patientId) => items.filter(item=>item.patientId===patientId);
export const openAlerts = (alerts) => alerts.filter(item=>item.status!=='Resolved');
export const localInput = (value) => {
  const date=new Date(value||Date.now()+86_400_000);
  return new Date(date.getTime()-date.getTimezoneOffset()*60_000).toISOString().slice(0,16);
};
export function Panel({title,subtitle,action,children,className='',surface}) {
  const variant=surface===false?null:(typeof surface==='string'?surface:surfaceVariantFor(className,title));
  return <section className={'panel '+className+(variant?' has-clinical-surface':'')}>{variant&&<ClinicalSurface variant={variant}/>}{(title||action)&&<header className="panel-head"><div>{title&&<h2>{title}</h2>}{subtitle&&<p>{subtitle}</p>}</div>{action}</header>}{children}</section>;
}
export function Empty({children}) { return <div className="empty"><ClipboardList size={20} aria-hidden="true"/><p>{children}</p></div>; }
export function Badge({children,tone='muted'}) { return <span className={'badge tone-'+tone}>{children}</span>; }
export function Avatar({name,tone=0}) { return <span className={'avatar avatar-'+tone%4} aria-hidden="true">{initials(name)}</span>; }
export function TextLink({href,children}) { return <a className="text-link" href={href}>{children}<ArrowUpRight size={14} aria-hidden="true"/></a>; }
export function PageHeading({eyebrow,title,description,actions,lang}) { return <header className="page-heading"><div lang={lang}><p className="eyebrow">{eyebrow}</p><h1><span className="page-heading__mask"><span className="page-heading__line">{title}</span></span></h1><p>{description}</p></div>{actions&&<div className="heading-actions">{actions}</div>}</header>; }
export function PatientSelect({patients,value,onChange,label='Patient'}) { const t=useT(); return <label>{t(label)}<select value={value||''} onChange={e=>onChange(e.target.value)}>{!patients.length&&<option value="">{t('No assigned patients')}</option>}{patients.map(p=><option value={p.id} key={p.id}>{p.name} · {p.id}</option>)}</select></label>; }
export function StaffSelect({staff,patientId,name='assigneeId',label='Assigned clinician',value,onChange}) {
  const t=useT();
  return <label>{t(label)}<select name={name} required value={value} onChange={onChange}><option value="">{t('Select a clinician')}</option>{staff.filter(s=>s.patientId===patientId).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>;
}

export function FollowStages({status}) {
  const t=useT();
  const step=stages.indexOf(status);
  return <ol className="stages" aria-label={t('Care workflow')}>{stages.map((label,index)=><li key={label} data-done={index<=step} aria-current={index===step?'step':undefined}><span>{index<step?<Check size={11}/>:index+1}</span>{t(label)}</li>)}</ol>;
}

export function Dialog({title,onClose,children}) {
  const dialog=useRef(null);
  const label=useId();
  const t=useT();
  useEffect(()=> {
    const element=dialog.current;
    element.showModal();
    return ()=>element.close();
  },[]);
  return <dialog ref={dialog} className="dialog" aria-labelledby={label} onCancel={e=>{e.preventDefault();onClose();}}
    onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
    <div className="dialog-body"><header><h2 id={label}>{title}</h2><button type="button" className="icon-button" onClick={onClose} aria-label={t('Close dialog')}><X size={21}/></button></header>{children}</div>
  </dialog>;
}

export function useSubmit(callback) {
  const [state,setState]=useState({busy:false,message:''});
  async function submit(event) {
    event.preventDefault();
    const values=new FormData(event.currentTarget);
    setState({busy:true,message:''});
    try { await callback(values,event.currentTarget,event.nativeEvent.submitter?.value); setState({busy:false,message:''}); }
    catch(error) { setState({busy:false,message:error.message}); }
  }
  return [submit,state];
}
export function FormError({message}) { return message?<p className="form-error" role="alert">{message}</p>:null; }

export function LanguageSelect({value='en',onChange,label='Interface language',disabled=false}) {
  const t=useT();
  return <div className="vn-seg" data-index={value==='kn'?1:0} data-count="2" role="group" aria-label={t(label)}>
    <span className="vn-seg__indicator" aria-hidden="true" />
    <button type="button" disabled={disabled} aria-pressed={value==='en'} onClick={()=>onChange('en')}>English</button>
    <button type="button" lang="kn" disabled={disabled} aria-pressed={value==='kn'} onClick={()=>onChange('kn')}>ಕನ್ನಡ</button>
  </div>;
}

export function ThemeSelect() {
  const {theme}=usePreferences();
  const t=useT();
  function choose(next) {
    if(next===theme)return;
    document.documentElement.classList.add('is-theme-transition');
    setPreference({theme:next});
    window.setTimeout(()=>document.documentElement.classList.remove('is-theme-transition'),320);
  }
  return <div className="vn-seg vn-theme-toggle" data-index={theme==='dark'?1:0} data-count="2" role="group" aria-label={t('Workspace theme')}>
    <span className="vn-seg__indicator" aria-hidden="true" />
    <button type="button" aria-pressed={theme==='light'} onClick={()=>choose('light')}><Sun size={14}/>{t('Light')}</button>
    <button type="button" aria-pressed={theme==='dark'} onClick={()=>choose('dark')}><Moon size={14}/>{t('Dark')}</button>
  </div>;
}

export function RecordRow({title,detail,meta,href,onClick,children}) {
  const body=<><span className="record-main"><strong>{title}</strong>{detail&&<small>{detail}</small>}</span><span className="record-end">{meta}{(href||onClick)&&<ChevronRight size={16} aria-hidden="true"/>}{children}</span></>;
  return href?<a className="record-row" href={href}>{body}</a>:
    onClick?<button className="record-row" type="button" onClick={onClick}>{body}</button>:<div className="record-row">{body}</div>;
}

const generatedRecordTitles = {
  'vitanexus-report-summary': 'Medical report summary',
  'vitanexus-report': 'Medical report summary',
  'vitanexus-briefing': 'Doctor briefing summary',
  'vitanexus-handover': 'Shift handover',
};

// Generated export filenames remain untouched in storage and downloads. When
// they reach the interface, show a translatable human title instead.
export function displayRecordTitle(title, t) {
  const key = String(title || '').toLowerCase().replace(/\.(pdf|txt|png|jpe?g)$/i, '');
  const label = generatedRecordTitles[key];
  return label ? t(label) : title;
}

export function download(name,content,mime) {  const url=URL.createObjectURL(new Blob([content],{type:mime}));
  const anchor=Object.assign(document.createElement('a'),{href:url,download:name});
  anchor.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function printRecord(title,text) {
  const popup=window.open('','_blank','popup,width=820,height=780');
  if(!popup) return false;
  popup.document.title=title;
  const content=popup.document.createElement('main');
  content.style.cssText='max-width:700px;margin:48px auto;color:#0f172a;font:15px/1.6 system-ui;padding:0 24px';
  const heading=popup.document.createElement('h1');
  const warning=popup.document.createElement('p');
  const details=popup.document.createElement('p');
  heading.textContent=title;
  warning.textContent=prototype;
  details.textContent=text;
  details.style.whiteSpace='pre-wrap';
  content.append(heading,warning,details);
  popup.document.body.append(content);
  popup.focus();
  popup.print();
  return true;
}
