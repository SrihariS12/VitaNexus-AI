import React,{ useCallback,useEffect,useRef,useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeftRight,Bell,CheckCircle2,LogOut,Menu,PanelLeftClose,PanelLeftOpen,X } from 'lucide-react';
import Landing,{ DemoWorkspace,Logo } from './Landing.jsx';
import { request } from './api.js';
import { BRAND } from './brand.js';
import { navigation } from './navigation.js';
import { Overview,Patients,PatientDetail,History } from './Overview.jsx';
import { Monitoring,Alerts } from './Monitoring.jsx';
import { Reports } from './Reports.jsx';
import { Appointments,Tasks,Documents } from './Care.jsx';
import { Admin,PatientHome,Notifications,Settings } from './Settings.jsx';
import { Intelligence } from './Intelligence.jsx';
import { Avatar,Badge,Empty,Panel,PageHeading,prototype } from './shared.jsx';
import { setLanguage,useLanguage,useT } from './i18n.js';
import { useRouteEntrance,useSectionReveals } from './motion.js';
import { CommandSections,useCommandSection } from './CommandSections.jsx';
import { WorkspaceBackdrop } from './MedicalBackground.jsx';
import { useAmbientDirector } from './Ambient.jsx';
import { reducedMotion } from './preferences.js';
import './app.css';
import './redesign.css';
import './cinematic.css';
import './clinical-light.css';
import './medical.css';
import './living-surfaces.css';

function App() {
  const [location,setLocation]=useState(window.location.href);
  const [user,setUser]=useState(undefined);
  const [data,setData]=useState(null);
  const [error,setError]=useState('');
  const [loginError,setLoginError]=useState('');
  const [pending,setPending]=useState(false);
  const [notice,setNotice]=useState(null);
  const [mobile,setMobile]=useState(false);
  const [compact,setCompact]=useState(false);
  const serial=useRef(0);
  const mutations=useRef(0);
  const selectedPatient=useRef('');
  const main=useRef(null);
  const url=new URL(location);
  const signedArea=url.pathname==='/app'||url.pathname.startsWith('/app/');
  const demoPage=url.pathname==='/demo';
  const accountMode=({'/login':'login','/register':'register','/recovery':'recovery'})[url.pathname];
  const page=url.pathname.split('/')[2]||'overview';

  const go=useCallback((target,replace=false)=>{
    if(window.location.pathname+window.location.search+window.location.hash===target)return;
    const pathChanged=new URL(target,window.location.origin).pathname!==window.location.pathname;
    window.history[replace?'replaceState':'pushState']({},'',target);
    setLocation(window.location.href);setMobile(false);
    if(pathChanged&&!target.includes('#'))window.scrollTo({top:0,behavior:'instant'});
  },[]);
  useEffect(()=>{
    function onPop(){setLocation(window.location.href);setMobile(false);}
    function onLink(e) {
      if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
      const anchor=e.target.closest('a[href]');
      if(!anchor||anchor.target||anchor.hasAttribute('download'))return;
      const dest=new URL(anchor.href,window.location.origin);
      if(dest.origin!==window.location.origin||(dest.pathname!=='/'&&!/^\/(?:app(?:\/|$)|login$|demo$|register$|recovery$)/.test(dest.pathname)))return;
      if(dest.hash&&!dest.hash.startsWith('#command-'))return;
      e.preventDefault();
      if(dest.href===window.location.href&&dest.hash){document.getElementById(dest.hash.slice(1))?.scrollIntoView({behavior:reducedMotion()?'instant':'smooth'});setMobile(false);return;}
      go(dest.pathname+dest.search+dest.hash);
    }
    window.addEventListener('popstate',onPop);
    document.addEventListener('click',onLink);
    return ()=>{window.removeEventListener('popstate',onPop);document.removeEventListener('click',onLink);};
  },[go]);

  const restore=useCallback(async signal=>{
    const stamp=serial.current;
    try {
      const result=await request('/api/session',{signal});
      if(!signal?.aborted&&stamp===serial.current){setUser(result.user);setError('');setLoginError('');}
    }catch(error){
      if(!signal?.aborted&&stamp===serial.current){setError(error.message);setLoginError(error.message);}
    }
  },[]);
  useEffect(()=>{
    const controller=new AbortController();
    void restore(controller.signal);
    return ()=>controller.abort();
  },[restore]);

  const refresh=useCallback(async({signal,retries=1}={})=>{
    const stamp=++serial.current;
    try{
      const result=await request('/api/workspace',{signal,retries});
      if(stamp===serial.current){setData(result);setUser(result.user);setError('');}
      return result;
    } catch(error){
      if(!signal?.aborted&&stamp===serial.current){
        if(error.status===401){setData(null);setUser(null);}
        else setError(error.message);
      }
      throw error;
    }
  },[go]);

  const userId=user?.id;
  const language=useLanguage();
  const t=useT();
  useEffect(()=>{
    const profileLanguage=data?.user?.language||user?.language;
    if(profileLanguage)setLanguage(profileLanguage);
  },[data?.user?.language,user?.language]);
  const commandPage=signedArea&&page==='overview'&&['doctor','nurse'].includes(user?.role)&&data?.user.id===userId;
  const activeSection=useCommandSection(commandPage);
  useSectionReveals(main,commandPage);
  useEffect(()=>{
    if(!commandPage||!url.hash.startsWith('#command-'))return;
    const frame=requestAnimationFrame(()=>document.getElementById(url.hash.slice(1))?.scrollIntoView({behavior:reducedMotion()?'instant':'smooth'}));
    return ()=>cancelAnimationFrame(frame);
  },[commandPage,location]);
  useRouteEntrance(main,signedArea&&data?.user.id===userId?page+url.search+':'+language:null);
  useAmbientDirector(location);
  useEffect(()=>{
    if(!signedArea||!userId)return;
    const controller=new AbortController();
    let timer;
    async function poll() {
      if(!document.hidden&&!mutations.current)await refresh({signal:controller.signal,retries:0}).catch(()=>{});
      if(!controller.signal.aborted)timer=setTimeout(poll,1000);
    }
    void poll();
    return ()=>{controller.abort();clearTimeout(timer);serial.current++;};
  },[signedArea,userId,refresh]);
  useEffect(()=>{
    if(signedArea&&user===null)go('/demo?return='+encodeURIComponent(url.pathname+url.search+url.hash),true);
  },[signedArea,user,go,location]);
  // Account screens are intentionally not part of this prototype. Obsolete
  // routes land on the honest demo entry rather than an inert form.
  useEffect(()=>{
    if(accountMode)go('/demo',true);
  },[accountMode,go]);
  useEffect(()=>{
    if(!notice)return;
    const timer=setTimeout(()=>setNotice(null),4200);
    return ()=>clearTimeout(timer);
  },[notice]);
  const notify=useCallback(text=>setNotice({text}),[]);
  useEffect(()=>{
    const heading=navigation[user?.role]?.find(item=>item[0]===page)?.[1];
    document.title=(signedArea&&heading?t(heading)+' | ':demoPage?t('Demo access')+' | ':accountMode?t('Account access')+' | ':'')+BRAND.name;
  },[page,signedArea,demoPage,accountMode,user?.role,language,t]);

  async function signIn(role) {
    setPending(role);setLoginError('');
    try{
      const result=await request('/api/session',{method:'POST',body:{role}});
      setLanguage(result.user.language,{persist:false});
      const returnPath=url.searchParams.get('return');
      const returnPage=returnPath?.match(/^\/app\/([a-z-]+)(?:[?#]|$)/)?.[1];
      const destination=navigation[role].some(item=>item[0]===returnPage)?returnPath:'/app/overview';
      serial.current++;selectedPatient.current='';setData(null);setUser(result.user);go(destination,true);
    }catch(error){setLoginError(error.message);}
    finally{setPending(false);}
  }
  async function signOut() {
    mutations.current++;serial.current++;
    try{await request('/api/session',{method:'DELETE'});setUser(null);setData(null);go('/demo',true);}
    catch(error){setError(error.message);}
    finally{mutations.current--;}
  }
  async function action(body,message) {
    mutations.current++;serial.current++;
    try{
      const result=await request('/api/actions',{method:'POST',body});
      if(body.action==='set-language')setLanguage(body.language);
      await refresh().catch(()=>{});
      if(message)notify(message);
      return result;
    }finally{mutations.current--;}
  }

  if(demoPage)return <DemoWorkspace onLogin={signIn} error={loginError} pending={pending} suggested={url.searchParams.get('role')}/>;
  if(accountMode)return <DemoWorkspace onLogin={signIn} error={loginError} pending={pending} suggested={url.searchParams.get('role')}/>;
  if(!signedArea)return <Landing/>;
  if(!user || !data || data.user.id!==user.id) return <div className="loading-view"><Logo/><Panel title={error?'Workspace unavailable':'Opening your workspace'}>
    {error?<><p role="alert">{error}</p><button className="button primary" onClick={()=>user?refresh().catch(()=>{}):restore()}>Try again</button></>:<div className="skeleton" role="status" aria-label="Loading workspace"/>}</Panel></div>;

  const nav=navigation[user.role];
  const requestedPatient=url.searchParams.get('patient');
  const foundPatient=data.patients.find(p=>p.id===requestedPatient);
  if(foundPatient)selectedPatient.current=foundPatient.id;
  const patientId=foundPatient?.id||data.patients.find(patient=>patient.id===selectedPatient.current)?.id||data.patients[0]?.id;
  const setPatient=id=>go('/app/'+page+'?patient='+encodeURIComponent(id));
  const props={data,patientId,setPatient,filterPatient:foundPatient?.id,action,refresh,notify};
  let view;
  if(!nav.some(item=>item[0]===page))view=<Panel title="Page unavailable"><Empty>Choose a page available to your demo role.</Empty><a href="/app/overview" className="button primary">Workspace overview</a></Panel>;
  else if(user.role==='admin'&&page!=='settings')view=<Admin data={data} page={page} action={action}/>;
  else if(page==='overview')view=user.role==='patient'?<PatientHome data={data}/>:<><div id="command-overview" data-command-section="overview"><Overview {...props}/></div><CommandSections {...props}/></>;
  else if(page==='patients')view=foundPatient?<PatientDetail data={data} patient={foundPatient} action={action}/>:<Patients {...props}/>;
  else if(page==='monitoring')view=<Monitoring {...props}/>;
  else if(page==='reports')view=<Reports {...props} initialReport={url.searchParams.get('report')}/>;
  else if(page==='intelligence')view=<Intelligence {...props}/>;
  else if(page==='alerts')view=<Alerts {...props}/>;
  else if(page==='history')view=<History data={data} patientId={foundPatient?.id}/>;
  else if(page==='tasks')view=<Tasks {...props}/>;
  else if(page==='appointments')view=<Appointments {...props}/>;
  else if(page==='handover'||page==='briefing')view=<Documents {...props} kind={page}/>;
  else if(page==='notifications')view=<Notifications data={data}/>;
  else if(page==='settings')view=<Settings {...props}/>;

  const urgentAlerts=data.alerts?.filter(alert=>alert.severity==='high'&&alert.status!=='Resolved').length||0;
  const roleTitle=user.role==='admin'?'Administrator':user.role[0].toUpperCase()+user.role.slice(1);
  return <div lang={language} className={'workspace role-'+user.role+(compact?' is-compact':'')+(mobile?' is-mobile-open':'')}>
    <a className="skip-link" href="#main-workspace">{t('Skip to workspace')}</a>
    {mobile&&<button className="sidebar-backdrop" type="button" aria-label={t('Close navigation')} onClick={()=>setMobile(false)}/>}
    <aside className="sidebar" id="workspace-navigation">
      <a className="sidebar-brand" href="/" aria-label={t('VitaNexus AI home')}><Logo inverse compact={compact&&!mobile}/></a>
      <div className="sidebar-workspace"><span className="sidebar-role">{t(roleTitle)}</span><span className="sidebar-role-hint">{t('Clinical workspace')}</span></div>
      <nav aria-label={t('Workspace navigation')}>{nav.map(([key,label,Icon])=>{
        const embedded=commandPage&&!['settings','tasks','intelligence'].includes(key);
        const section=key;
        const active=embedded?section===activeSection:key===page;
        return <a key={key} href={embedded?'/app/overview#command-'+section:'/app/'+key} className={active?'current':''}
          aria-current={active?(embedded?'location':'page'):undefined} title={compact?t(label):undefined}><Icon size={18} aria-hidden="true"/><span>{t(label)}</span></a>;
      })}</nav>
      <div className="sidebar-bottom"><a href="/demo"><ArrowLeftRight size={17}/><span>{t('Switch demo role')}</span></a><button onClick={signOut}><LogOut size={17}/><span>{t('Sign out')}</span></button></div>
    </aside>
    <div className="workspace-main">
      <WorkspaceBackdrop role={user.role} page={page} />
      <header className="workbar">
        <div><button className="icon-button mobile-menu" aria-label={t(mobile?'Close navigation':'Open navigation')} aria-controls="workspace-navigation" aria-expanded={mobile} onClick={()=>setMobile(!mobile)}>{mobile?<X size={21}/>:<Menu size={21}/>}</button>
          <button className="icon-button desktop-menu" aria-label={t(compact?'Expand sidebar':'Collapse sidebar')} aria-expanded={!compact} onClick={()=>setCompact(!compact)}>{compact?<PanelLeftOpen size={19}/>:<PanelLeftClose size={19}/>}</button>
          <span className="workbar-crumb">{t('Workspace')} <span>/</span> <b key={page}>{t(nav.find(item=>item[0]===page)?.[1]||'Page')}</b></span></div>
        <div><Badge tone="teal">{t('Synthetic demo')}</Badge>
          {user.role!=='admin'&&<a className="icon-button notification-link" href={user.role==='patient'?'/app/notifications':'/app/alerts'} aria-label={t(user.role==='patient'?'Notifications':'Alert center')}><Bell size={18}/>{urgentAlerts>0&&<span className="bell-count" aria-label={urgentAlerts+' '+t('high priority alerts')}>{urgentAlerts}</span>}</a>}
          <a className="account" href="/app/settings"><Avatar name={data.user.name}/><span><strong>{data.user.name}</strong><small>{t(roleTitle+' portal')}</small></span></a></div>
      </header>
      <main ref={main} className="work-content" id="main-workspace" tabIndex="-1" key={user.id+':'+page}>
        <span className="route-sweep" aria-hidden="true"/>
        {error&&<p className="form-error" role="alert">{error}</p>}{view}
        {language==='kn'&&<p className="locale-note">{t('Some record titles, report terms, and integrations appear in English.')}</p>}
      </main>
      <footer className="work-footer">{t(prototype)}</footer>
    </div>
    {notice&&<div className="toast" role="status"><CheckCircle2 size={18}/><span>{notice.text}</span><button type="button" className="icon-button" aria-label={t('Dismiss notification')} onClick={()=>setNotice(null)}><X size={16}/></button></div>}
  </div>;
}

createRoot(document.getElementById('root')).render(<App/>);
