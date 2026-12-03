import React from 'react';
import { useEffect,useState } from 'react';
import { Download,ExternalLink,FileText,Languages,Plus,UploadCloud,Volume2 } from 'lucide-react';
import { byPatient,Badge,date,Dialog,Empty,FormError,Panel,PageHeading,PatientSelect,RecordRow,useSubmit,displayRecordTitle } from './shared.jsx';
import { TrendChart } from './Chart.jsx';
import { request } from './api.js';
import { translate,useLanguage,useT } from './i18n.js';
import { LanguageSelect } from './shared.jsx';

const statusLabels = {high:'High',low:'Low','in-range':'In range',unknown:'Needs review'};
const statusTone = {high:'red',low:'orange','in-range':'teal',unknown:'muted'};
const statuses = ({status}) => <Badge tone={statusTone[status]}>{statusLabels[status]}</Badge>;
const normalize = (value) => value.trim().replace(/\s+/g,' ').toLowerCase();
const testKey = r => JSON.stringify([normalize(r.name),r.unit.trim()]);
const blank = () => ({name:'',value:'',unit:'',low:'',high:'',uncertain:true,source:'Entered during clinician review',page:null});

export function Reports({data,patientId,setPatient,action,refresh,notify,initialReport}) {
  const patient=data.user.role==='patient';
  const t=useT();
  const language=useLanguage();
  const [selected,setSelected]=useState(initialReport||'');
  const reports=byPatient(data.reports,patientId);
  const report=reports.find(r=>r.id===selected)||reports[0];
  const [file,setFile]=useState(null);
  const [drag,setDrag]=useState(false);
  const [formError,setFormError]=useState('');
  const [busy,setBusy]=useState(false);
  const [preview,setPreview]=useState(false);
  async function upload(e) {
    e.preventDefault();
    if(!file) return setFormError(t('Choose a synthetic report to upload.'));
    if(file.size>4*1024*1024) return setFormError(t('Reports must be 4 MB or smaller.'));
    const form=e.currentTarget;
    const payload=new FormData(form);
    payload.set('file',file);
    payload.set('patientId',patientId);
    setBusy(true);setFormError('');
    try {
      const output=await request('/api/reports',{method:'POST',body:payload});
      setSelected(output.id);setFile(null);form.reset();notify(t('Report extracted and ready for review.'));
      await refresh().catch(()=>{});
    } catch(error){setFormError(error.message);} finally{setBusy(false);}
  }
  const uploadPanel=!patient&&<><div className="page-patient"><PatientSelect patients={data.patients} value={patientId} onChange={setPatient}/></div>
    <Panel title={t('Upload a synthetic report')} subtitle={t('PDF, JPG, PNG or TXT · 4 MB maximum')} className="push-bottom">
      <form onSubmit={upload} className="report-upload">
        <label className={'drop-zone'+(drag?' is-dragging':'')} onDragOver={e=>{e.preventDefault();setDrag(true);}} onDragLeave={()=>setDrag(false)}
          onDrop={e=>{e.preventDefault();setDrag(false);setFile(e.dataTransfer.files[0]||null);}}>
          <UploadCloud size={23} aria-hidden="true"/><strong>{file?.name||t('Drop a report here or choose a file')}</strong><input type="file" name="file" accept=".pdf,.jpg,.jpeg,.png,.txt" aria-label={t('Select report file')} onChange={e=>setFile(e.target.files[0]||null)}/>
        </label>
        <div className="stack"><label>{t('Report title (optional)')}<input name="title" maxLength="160" placeholder={t('e.g. Complete blood count')}/></label>
        <button disabled={!patientId||busy} className="button primary"><UploadCloud size={16}/>{busy?t('Extracting report…'):t('Upload and extract')}</button>
        <p className="inline-meta muted">{t('Try an example.')} <a className="text-link" href="/samples/complete-blood-count.txt" download>{t('CBC text')}</a> · <a className="text-link" href="/samples/metabolic-panel.pdf" download>{t('Metabolic PDF')}</a> · <a className="text-link" href="/samples/kidney-panel.png" download>{t('Kidney PNG')}</a></p></div>
      </form><FormError message={formError}/>{busy&&<div className="skeleton" role="status" aria-label={t('Extracting report…')}/>}
    </Panel></>;
  return <><PageHeading eyebrow={patient?t('YOUR HEALTH RECORD'):t('MEDICAL REPORT ANALYZER')} title={patient?t('Medical reports'):t('Medical report analyzer')}
    description={patient?t('Read reviewed results, explanations and comparable report trends.'):t('Extract values and printed reference intervals, then verify each finding before sharing.')}/>
    <div className="report-layout report-workbench"><aside className="report-rail">{uploadPanel}
      <Panel title={patient?t('Reviewed reports'):t('Patient reports')}>
        {reports.length?reports.map(r=><RecordRow key={r.id} title={displayRecordTitle(r.title,t)} detail={date(r.createdAt)} onClick={()=>setSelected(r.id)}
          meta={<Badge tone={r.status==='reviewed'?'teal':'orange'}>{t(r.status==='reviewed'?'Reviewed':'Pending')}</Badge>}/>):<Empty>{patient?t('No reviewed reports available.'):t('No reports available.')}</Empty>}
      </Panel>
      {report&&!patient&&<Panel title={t('Source document')} subtitle={displayRecordTitle(report.fileName,t)} className="report-source"><details><summary>{t('Preview document inline')}</summary><ReportOriginal report={report} t={t}/></details></Panel>}
    </aside>
      {report?<Panel title={displayRecordTitle(report.title,t)} subtitle={t('Uploaded')+' '+date(report.createdAt)+' · '+t('Report date')+' '+(report.reportedOn||t('Unverified'))}
        action={<button className="button secondary" type="button" onClick={()=>setPreview(true)}><FileText size={16}/> {t('Original report')}</button>}>
        {!patient&&<p className="callout"><FileText size={16}/> {t('Verify the extracted values and intervals against the original file. Mark unreadable fields as uncertain.')}</p>}
        {data.user.role==='doctor'?<Review key={report.id+':'+report.version} report={report} action={action}/>:<ResultTable results={report.results} t={t}/>}
        {report.status==='reviewed'&&<>
          <Explanation key={report.id+':'+report.version} report={report} language={language} action={action} patient={patient}/>
          <a className="button secondary" href={'/api/reports/'+report.id+'/summary.pdf'} download={t('Medical report summary')+'.pdf'}><Download size={16}/> {t('Download PDF summary (English)')}</a>
        </>}
      </Panel>:<Panel><Empty>{t('Select a report to see its findings.')}</Empty></Panel>}
    </div>
    <Panel title={t('Historical test trends')} subtitle={t('Reviewed measurements with matching test labels and units.')} className="push"><TestTrends reports={reports} t={t}/></Panel>
    {report&&preview&&<Dialog title={report.fileName} onClose={()=>setPreview(false)}>
      <ReportOriginal report={report} t={t}/>
    </Dialog>}
  </>;
}

function ReportOriginal({report,t}) {
  const url='/api/reports/'+report.id+'/file';
  return <>{report.mime.startsWith('image/')?<img className="original-image" loading="lazy" alt={t('Original report')} src={url}/>:<iframe className="original-preview" loading="lazy" title={t('Original report')} src={url}/>}
    <a href={url} target="_blank" rel="noreferrer" className="text-link">{t('Open original')}<ExternalLink size={15}/></a></>;
}

function referenceLabel({low,high,uncertain}, t=translate('en')) {
  if (uncertain || (low===null && high===null)) return t('Unverified');
  if (low===null) return '≤ '+high;
  if (high===null) return '≥ '+low;
  return low+' – '+high;
}

function ResultTable({results,t=translate('en')}) {
  if(!results.length)return <Empty>{t('No structured results were extracted.')}</Empty>;
  return <div className="table-wrap"><table className="data-table">
    <thead><tr><th>{t('Test')}</th><th>{t('Result')}</th><th>{t('Report interval')}</th><th>{t('Status')}</th></tr></thead>
    <tbody>{results.map((r,i)=><tr key={r.id??i}><td>{r.name}{r.page&&<small>{t('Page')} {r.page}</small>}</td><td>{r.value??'—'} {r.unit}</td>
      <td>{referenceLabel(r,t)}<ReferenceBar row={r}/></td><td><Badge tone={statusTone[r.status]}>{t(statusLabels[r.status])}</Badge></td></tr>)}</tbody></table></div>;
}

function ReferenceBar({row}) {
  if(row.uncertain||row.value===null||row.low===null||row.high===null||row.high<=row.low)return null;
  const fraction=(row.value-row.low)/(row.high-row.low);
  const position=Math.min(95,Math.max(5,30+fraction*40));
  return <span className="reference-bar" aria-hidden="true"><i style={{left:position+'%'}}/></span>;
}

function Review({report,action}) {
  const t=useT();
  const [editing,setEditing]=useState(report.status==='pending');
  const [rows,setRows]=useState(()=>report.results.length?report.results.map(r=>({...r,uncertain:!!r.uncertain})): [blank()]);
  const update=(index,field,value)=>setRows(current=>current.map((r,i)=>i===index?{...r,[field]:value}:r));
  const [save,state]=useSubmit(async ()=>{
    const results=rows.map(row=>({...row,...Object.fromEntries(['value','low','high'].map(key=>[key,row[key]===''||row[key]===null?null:Number(row[key])]))}));
    await action({action:'review-report',reportId:report.id,version:report.version,results},t('Report reviewed. The patient can now read it.').replace('Report reviewed. The patient can now read it.','Report reviewed. The patient can now read it.'));
    setEditing(false);
  });
  if(!editing)return <><ResultTable results={report.results} t={t}/><button type="button" className="button secondary push" onClick={()=>setEditing(true)}>{t('Edit reviewed results')}</button></>;
  return <form onSubmit={save} className="stack review-form">
    {rows.map((row,index)=><fieldset className="review-row" key={index}><legend>{t('Result {number}',{number:index+1})}{row.page&&' · '+t('Page')+' '+row.page}</legend>
      <div className="form-row"><label>{t('Test name')}<input required maxLength="160" value={row.name} onChange={e=>update(index,'name',e.target.value)}/></label>
      <label>{t('Unit')}<input value={row.unit} maxLength="48" onChange={e=>update(index,'unit',e.target.value)}/></label></div>
      <div className="form-row">{[['value','Measured value'],['low','Lower bound'],['high','Upper bound']].map(([key,label])=><label key={key}>{t(label)}<input type="number" step="any" value={row[key]??''} onChange={e=>update(index,key,e.target.value)}/></label>)}</div>
      <div className="review-meta"><label className="checkbox"><input type="checkbox" checked={row.uncertain} onChange={e=>update(index,'uncertain',e.target.checked)}/> {t('Uncertain · needs review')}</label>
        {row.status&&statuses(row)}{rows.length>1&&<button type="button" className="button subtle" onClick={()=>setRows(current=>current.filter((_,i)=>i!==index))}>{t('Remove result')}</button>}</div>
      <details><summary>{t('Source passage')}</summary><p>{row.source}</p></details></fieldset>)}
    <FormError message={state.message}/>
    <div className="shortcut-row"><button type="button" className="button secondary" onClick={()=>setRows(old=>[...old,blank()])} disabled={rows.length>=100}><Plus size={16}/> {t('Add result')}</button>
    <button className="button primary" disabled={state.busy}>{state.busy?t('Saving…'):t('Verify and publish results')}</button>
    {report.status==='reviewed'&&<button type="button" className="button subtle" onClick={()=>setEditing(false)}>{t('Cancel edit')}</button>}</div>
  </form>;
}

function Explanation({report,language,action,patient}) {
  const t=useT();
  const [selected,setSelected]=useState(language);
  const [results,setResults]=useState({});
  const result=results[selected];
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [speaking,setSpeaking]=useState(false);
  useEffect(()=>{setSelected(language);},[language]);
  useEffect(()=>()=>window.speechSynthesis?.cancel(),[]);
  async function generate() {
    if(result)return;
    setBusy(true);setError('');
    try {const response=await request('/api/reports/'+report.id+'/explanation',{method:'POST',body:{language:selected}});setResults(previous=>({...previous,[selected]:response}));}
    catch(err){setError(err.message);}finally{setBusy(false);}
  }
  function choose(value) {
    window.speechSynthesis?.cancel();setSpeaking(false);
    setSelected(value);setError('');
    action({action:'set-language',language:value}).catch(error=>setError(error.message));
  }
  function narrate() {
    if(speaking){window.speechSynthesis.cancel();setSpeaking(false);return;}
    const voices=window.speechSynthesis.getVoices();
    const voice=voices.find(v=>v.lang.toLowerCase().startsWith(selected));
    if(selected==='kn'&&!voice){setError(t('A Kannada speech voice is unavailable in this browser.'));return;}
    const speech=new SpeechSynthesisUtterance(result.text);
    speech.lang=selected==='kn'?'kn-IN':'en-IN';
    if(voice)speech.voice=voice;
    speech.onend=()=>setSpeaking(false);
    speech.onerror=()=>setSpeaking(false);
    setSpeaking(true);window.speechSynthesis.speak(speech);
  }
  return <section className="explanation" aria-label={t('Plain-language explanation')}><h3><Languages size={18}/> {t('Plain-language explanation')}</h3>
    <div className="shortcut-row"><LanguageSelect value={selected} onChange={choose} disabled={busy} label={t('Explanation language')} />
      <button type="button" className="button primary" data-action="explain" disabled={busy} onClick={generate}>{t(busy?'Preparing explanation…':'Explain report')}</button>
      {result&&window.speechSynthesis&&<button type="button" className="button secondary" onClick={narrate}><Volume2 size={16}/>{t(speaking?'Stop narration':'Read aloud')}</button>}</div>
    <FormError message={error}/>
    {busy&&<div className="intel-processing" role="status"><i aria-hidden="true"/><span>{t('Preparing explanation…')}</span></div>}
    {result&&<div className="explanation-text" aria-live="polite"><Badge tone={result.source==='gemini'?'teal':'blue'}>{t(result.source==='gemini'?'Live model-assisted explanation':'Rule-based explanation')}</Badge>
      <p lang={selected==='kn'?'kn':'en'}>{result.text}</p>
      {result.limited&&<p className="inline-meta muted">{t('The live provider request limit was reached, so this explanation was produced by deterministic rules.')}</p>}</div>}
  </section>;
}

function TestTrends({reports,t}) {
  const [selection,setSelection]=useState('');
  const entries=reports.filter(r=>r.status==='reviewed').flatMap(r=>{
    const rows=r.results.filter(x=>x.value!==null&&x.unit.trim()&&!x.uncertain);
    const counts=Map.groupBy(rows,testKey);
    return rows.filter(x=>counts.get(testKey(x)).length===1).map(x=>({...x,at:r.createdAt}));
  });
  const grouped=Map.groupBy(entries,testKey);
  const comparisons=[...grouped].filter(([,rows])=>rows.length>1);
  if(!comparisons.length)return <Empty>{t('At least two reviewed reports with the same test and unit are needed.')}</Empty>;
  const key=grouped.has(selection)&&grouped.get(selection).length>1?selection:comparisons[0][0];
  const rows=grouped.get(key).slice().sort((a,b)=>a.at.localeCompare(b.at));
  return <><label className="inline-field">{t('Test')}<select value={key} onChange={e=>setSelection(e.target.value)}>
    {comparisons.map(([key,rows])=><option key={key} value={key}>{rows[0].name} · {rows[0].unit}</option>)}</select></label>
    <TrendChart key={key} rows={rows} legend={rows[0].name} unit={rows[0].unit} labels={{chartData:t('View measurement data')}} dateLabels/></>;
}
