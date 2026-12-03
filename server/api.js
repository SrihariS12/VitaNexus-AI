import { z } from 'zod';
import { openDatabase,id,now,event,transaction } from './db.js';
import { getUser,requireUser,requireRole,requirePatient,requireReport,login,logout,HttpError } from './access.js';
import { validatedAction } from './actions.js';
import { workspace } from './workspace.js';
import { simulationTick } from './monitoring.js';
import { extractReport,explainReport } from './reports.js';
import { exportPdf,reportPdf } from './pdf-export.js';

const JSON_LIMIT = 384 * 1024;
const UPLOAD_LIMIT = 4 * 1024 * 1024;
const role = z.enum(['doctor','nurse','patient','admin']);
const language = z.enum(['en','kn']);

export function createApi(db = openDatabase()) {
  const explanations=new Map();
  const modelUsage=new Map();
  const MODEL_WINDOW_MS=60*60*1000;
  const MODEL_LIMIT_PER_USER=30;
  const MODEL_LIMIT_GLOBAL=120;
  let globalModelHits=[];
  // A bounded, in-memory budget for billable phrasing requests on a shared
  // public demo. Cached explanations never consume the budget.
  function allowModelRequest(userId){
    const at=Date.now();
    globalModelHits=globalModelHits.filter(stamp=>at-stamp<MODEL_WINDOW_MS);
    if(globalModelHits.length>=MODEL_LIMIT_GLOBAL)return false;
    const recent=(modelUsage.get(userId)||[]).filter(stamp=>at-stamp<MODEL_WINDOW_MS);
    if(recent.length>=MODEL_LIMIT_PER_USER)return false;
    recent.push(at);modelUsage.set(userId,recent);globalModelHits.push(at);
    return true;
  }
  const timer = setInterval(() => {
    try { simulationTick(db); } catch (error) { console.error('Simulation tick failed',error.message); }
  },500).unref();
  return { handle, close() { clearInterval(timer); db.close(); } };

  async function handle(req,res) {
    try {
      const url = new URL(req.url,'http://localhost');
      await route(req,res,url.pathname);
    } catch (error) {
      if (res.headersSent) { res.end(); return; }
      if (error instanceof HttpError || (Number.isInteger(error.status) && error.status >= 400 && error.status < 500)) {
        return json(res,error.status,{ error:error.message });
      }
      console.error('API request failed',error);
      json(res,500,{error:'The server could not complete the request.'});
    }
  }

  async function route(req,res,path) {
    const method=req.method;
    if (['POST','DELETE'].includes(method)) guardOrigin(req);
    if (path === '/api/health' && method === 'GET') {
      db.prepare('SELECT 1').get();
      return json(res,200,{ status:'ok',storage:'sqlite' });
    }
    if (path === '/api/session') {
      if (method === 'GET') return json(res,200,{ user:getUser(db,req) });
      if (method === 'POST') {
        const input = await readJson(req);
        const parsed = role.safeParse(input?.role);
        if (!parsed.success) throw new HttpError(400,'Choose a demo role.');
        return json(res,200,{ user:login(db,req,res,parsed.data) });
      }
      if (method === 'DELETE') {
        logout(db,req,res);
        return json(res,200,{ signedOut:true });
      }
    }
    const user=requireUser(db,req);
    if (path === '/api/workspace' && method === 'GET') return json(res,200,workspace(db,user));
    if (path === '/api/intelligence' && method === 'GET') {
      const configured=Boolean(process.env.GEMINI_API_KEY);
      const model=process.env.GEMINI_MODEL||'gemini-2.5-flash';
      return json(res,200,{
        providerConfigured:configured,
        model:configured?model:null,
        mode:configured?'gemini-configured':'rule-based',
        note:'Configuration alone is not proof of a live response. Responses are labelled by the path that produced them.',
      });
    }
    if (path === '/api/actions' && method === 'POST') {
      const input = await readJson(req);
      const current = requireUser(db,req);
      const result = validatedAction(db,current,input);
      if (result.reset) { explanations.clear(); login(db,req,res,current.role); }
      else if (input?.action === 'start-simulator') simulationTick(db);
      return json(res,200,result);
    }
    if (path === '/api/reports' && method === 'POST') {
      requireRole(user,'doctor','nurse');
      const reportId = await uploadReport(db,req);
      return json(res,201,{ id:reportId });
    }
    const match = /^\/api\/reports\/([a-zA-Z0-9-]+)\/(file|explanation|summary\.pdf)$/.exec(path);
    if (match && match[2] === 'file' && method === 'GET') {
      const report = requireReport(db,user,match[1]);
      const filename = encodeURIComponent(report.fileName).replace(/['()]/g, char => '%' + char.charCodeAt(0).toString(16));
      res.writeHead(200,{
        'Content-Type':report.mime==='text/plain'?'text/plain; charset=utf-8':report.mime, 'Content-Disposition':`inline; filename*=UTF-8''${filename}`,
        'Content-Length':report.original.byteLength,'Cache-Control':'no-store',
        'X-Content-Type-Options':'nosniff','Content-Security-Policy':'sandbox',
      });
      return res.end(report.original);
    }
    if (match && match[2] === 'summary.pdf' && method === 'GET') {
      const report=requireReport(db,user,match[1]);
      if(report.status!=='reviewed')throw new HttpError(409,'Review this report before exporting it.');
      const pdf=await reportPdf(db,report,explainReport);
      const current=requireReport(db,requireUser(db,req),match[1]);
      if(current.version!==report.version)throw new HttpError(409,'This report changed during export. Download it again.');
      return pdfResponse(res,pdf,'vitanexus-report-summary.pdf');
    }
    const documentMatch=/^\/api\/documents\/([a-zA-Z0-9-]+)\/summary\.pdf$/.exec(path);
    if(documentMatch&&method==='GET'){
      requireRole(user,'doctor','nurse');
      const document=db.prepare('SELECT * FROM documents WHERE id=?').get(documentMatch[1]);
      if(!document||(document.kind==='briefing'&&user.role!=='doctor'))throw new HttpError(404,'Document is unavailable.');
      const patient=requirePatient(db,user,document.patientId);
      const title=document.kind==='handover'?'Shift handover':'Doctor briefing';
      const pdf=exportPdf({kind:title,title:patient.name,metadata:[patient.id,'Status: '+document.status,'Created: '+document.createdAt],
        sections:[{heading:title,lines:[document.text]}]});
      return pdfResponse(res,pdf,'vitanexus-'+document.kind+'.pdf');
    }
    if (match && match[2] === 'explanation' && method === 'POST') {
      const input = await readJson(req);
      const selected = language.safeParse(input?.language);
      if (!selected.success) throw new HttpError(400,'Choose English or Kannada.');
      const report = requireReport(db,requireUser(db,req),match[1]);
      if (report.status !== 'reviewed') throw new HttpError(409,'Review this report before generating an explanation.');
      const results = db.prepare('SELECT name,value,unit,low,high,status,uncertain FROM results WHERE reportId = ? ORDER BY id').all(report.id);
      const cacheKey=JSON.stringify([report.id,report.version,selected.data]);
      const limitedKey=cacheKey+':limited';
      if(!explanations.has(cacheKey)){
        if(explanations.size>=160)explanations.delete(explanations.keys().next().value);
        const configured=Boolean(process.env.GEMINI_API_KEY);
        const withinBudget=!configured||allowModelRequest(user.id);
        if(configured&&!withinBudget&&explanations.has(limitedKey)){
          return json(res,200,{...await explanations.get(limitedKey),limited:true});
        }
        const output=explainReport(results,selected.data,withinBudget?{}:{offline:true});
        explanations.set(withinBudget?cacheKey:limitedKey,output);
        if(!withinBudget)return json(res,200,{...await output,limited:true});
      }
      const output = await explanations.get(cacheKey);
      const current = requireReport(db,requireUser(db,req),match[1]);
      if (current.version !== report.version) throw new HttpError(409,'This report was edited. Reopen it to explain the latest reviewed results.');
      return json(res,200,output);
    }
    throw new HttpError(404,'This API route is unavailable.');
  }
}

function guardOrigin(req) {
  if (req.headers['sec-fetch-site'] === 'cross-site') throw new HttpError(403,'Cross-site requests are disabled.');
  if (!req.headers.origin) return;
  let host;
  try { host = new URL(req.headers.origin).host; } catch { throw new HttpError(403,'Invalid request origin.'); }
  if (host !== req.headers.host) throw new HttpError(403,'The request origin does not match this service.');
}

async function readBody(req,maxBytes) {
  if (Number(req.headers['content-length']) > maxBytes) throw new HttpError(413,'This upload exceeds the size limit.');
  const chunks=[];
  let length=0;
  for await (const chunk of req.iterator({destroyOnReturn:false})) {
    length+=chunk.length;
    if(length>maxBytes) {
      req.resume();
      throw new HttpError(413,'This upload exceeds the size limit.');
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks,length);
}

async function readJson(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) throw new HttpError(415,'Send a JSON request.');
  const raw=await readBody(req,JSON_LIMIT);
  try { return JSON.parse(raw.toString('utf8')); } catch { throw new HttpError(400,'Send a valid JSON body.'); }
}

async function uploadReport(db,req) {
  const contentType = req.headers['content-type'] || '';
  if (!/^multipart\/form-data\s*;/i.test(contentType)) throw new HttpError(415,'Use the report upload form.');
  const body = await readBody(req,UPLOAD_LIMIT+65536);
  let data;
  try {
    data = await new Request('http://localhost/',{ method:'POST',headers:{'Content-Type':contentType},body }).formData();
  } catch { throw new HttpError(400,'The uploaded form could not be read.'); }
  const file=data.get('file');
  const parsed=z.object({patientId:z.string().min(1).max(100),title:z.string().trim().max(160).default('')}).safeParse({
    patientId:data.get('patientId'),title:data.get('title')??undefined,
  });
  if (!parsed.success || !(file instanceof File) || !file.size) throw new HttpError(400,'Choose a patient and a supported report file.');
  if (file.size>UPLOAD_LIMIT) throw new HttpError(413,'Reports must be 4 MB or smaller.');
  const { patientId }=parsed.data;
  requirePatient(db,requireUser(db,req),patientId);
  const original=Buffer.from(await file.arrayBuffer());
  const fileName=file.name.replace(/[\u0000-\u001f\u007f]/g,'').slice(-180);
  let extracted;
  try { extracted=await extractReport({ name:fileName,buffer:original }); }
  catch (error) {
    if (error.status) throw error;
    throw new HttpError(422,error.message || 'Could not extract text from this report.');
  }
  const current = requireUser(db,req);
  requireRole(current,'doctor','nurse');
  requirePatient(db,current,patientId);
  const reportId=id();
  const title=parsed.data.title||extracted.reportName||fileName.replace(/\.[^.]+$/,'');
  transaction(db,()=>{
    const timestamp=now();
    db.prepare(`INSERT INTO reports(id,patientId,authorId,title,fileName,mime,original,text,method,createdAt,reportedOn)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(reportId,patientId,current.id,title,fileName,extracted.mime,original,extracted.text,extracted.method,timestamp,extracted.reportedOn);
    const insert=db.prepare('INSERT INTO results(reportId,name,value,unit,low,high,status,source,page,uncertain) VALUES (?,?,?,?,?,?,?,?,?,?)');
    extracted.results.slice(0,100).forEach(row => insert.run(reportId,row.name,row.value,row.unit,row.low,row.high,row.status,row.source,row.page??null,Number(!!row.uncertain)));
    event(db,patientId,current.id,'Report uploaded',title,'Report upload','staff',timestamp);
  });
  return reportId;
}

function pdfResponse(res,data,filename){
  res.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="${filename}"`,
    'Cache-Control':'no-store','Content-Length':data.length});
  res.end(data);
}

function json(res,status,value) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end(JSON.stringify(value));
}
