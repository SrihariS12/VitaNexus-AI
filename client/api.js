import { localizeServerMessage } from './messages.js';

const roles=new Set(['doctor','patient','nurse','admin']);
const isUser=value=>value&&typeof value.id==='string'&&roles.has(value.role);
const isObject=value=>value&&typeof value==='object'&&!Array.isArray(value);

function validResponse(path,method,output) {
  if(!isObject(output))return false;
  if(path==='/api/session') {
    if(method==='DELETE')return output.signedOut===true;
    return isUser(output.user)||(method==='GET'&&output.user===null);
  }
  if(path==='/api/workspace')return isUser(output.user)&&Array.isArray(output.patients)&&Array.isArray(output.events);
  if(path==='/api/reports')return typeof output.id==='string';
  if(path.endsWith('/explanation'))return typeof output.text==='string'&&['gemini','rule-based'].includes(output.source);
  return true;
}

function requestError(message,status=0) {
  return Object.assign(new Error(localizeServerMessage(message)),{status});
}

export async function request(path,{method='GET',body,signal,retries=method==='GET'?1:0}={}) {
  const timeoutMs=body instanceof FormData?90000:12000;
  const multipart=body instanceof FormData;
  for(let attempt=0;;attempt++){
    const timeout=AbortSignal.timeout(timeoutMs);
    const combined=signal?AbortSignal.any([signal,timeout]):timeout;
    try {
      const response=await fetch(path,{
        method,signal:combined,credentials:'same-origin',cache:'no-store',
        headers:body&&!multipart?{'Content-Type':'application/json'}:undefined,
        body:body&&!multipart?JSON.stringify(body):body,
      });
      const contentType=response.headers.get('Content-Type')||'';
      const output=contentType.includes('application/json')?await response.json().catch(()=>null):null;
      if(!response.ok)throw requestError(
        typeof output?.error==='string'?output.error:'The VitaNexus service returned HTTP '+response.status+'.',response.status,
      );
      if(!validResponse(path,method,output))throw requestError('This page could not read the VitaNexus service response. Refresh the app and try again.',502);
      return output;
    }catch(error){
      if(signal?.aborted)throw error;
      const failure=timeout.aborted?requestError('The VitaNexus service took too long to respond. Check its terminal and try again.',408):
        typeof error.status==='number'?error:requestError('Cannot connect to VitaNexus. Keep the local server running, then try again.');
      if(method!=='GET'||attempt>=retries||![0,408,502,503,504].includes(failure.status))throw failure;
      await new Promise(resolve=>setTimeout(resolve,300));
      if(signal?.aborted)throw signal.reason;
    }
  }
}
