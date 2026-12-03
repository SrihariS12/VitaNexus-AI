import assert from 'node:assert/strict';
import { mkdir,mkdtemp,rm,writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { exportPdf } from '../server/pdf-export.js';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const quote = JSON.stringify;
export async function testWorkflow(browser, base) {
  const {send,evaluate,navigate,waitFor,resize,screenshot}=browser;
  const check=(value,label)=>{assert.ok(value,label);console.log('PASS '+label);};
  const $ = (selector)=>`document.querySelector(${quote(selector)})`;
  const contains=(selector,text)=>`${$(selector)}?.textContent.includes(${quote(text)})`;
  const click=(selector)=>evaluate(`${$(selector)}.click()`);
  const findButton=(text,selector='main button')=>`[...document.querySelectorAll(${quote(selector)})].find(b=>b.textContent.trim()===${quote(text)})`;
  const button=(text,selector)=>evaluate(`${findButton(text,selector)}.click()`);
  const nav=(page)=>evaluate(`(document.querySelector('.sidebar nav a[href="/app/${page}"]')||document.querySelector('.command-section a[href="/app/${page}"]')).click()`);
  const choose=(selector,value)=>evaluate(`(() => {const el=${$(selector)};el.value=${quote(value)};el.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  const fill=(selector,value)=>evaluate(`(() => {
    const el=${$(selector)};Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,${quote(value)});
    el.dispatchEvent(new Event('input',{bubbles:true}));
  })()`);
  const roleIds={Doctor:'doctor',Patient:'patient',Nurse:'nurse',Administrator:'admin'};
  async function enter(label, expected) {
    await navigate(base+'/demo',"Boolean(document.querySelector('.vn-login-role'))");
    await evaluate(`document.querySelector('[data-role=${quote(roleIds[label])}]').click()`);
    await waitFor(contains('.work-content h1',expected));
  }
  async function capture(name) {
    const dir=process.env.VITANEXUS_TEST_SCREENSHOTS;
    if(dir) { await mkdir(dir,{recursive:true});await screenshot(join(dir,name+'.png')); }
  }

  await send('Emulation.setEmulatedMedia',{features:[]});
  await resize(1440,950);
  await enter('Doctor','Clinical command center');
  check(await evaluate(contains('.metric-grid','Total patients')), 'Doctor signs in and views persisted dashboard metrics');
  check(await evaluate('getComputedStyle(document.querySelector(".workspace")).getPropertyValue("--canvas").trim().toLowerCase()==="#dcebf5"&&!!document.querySelector(".workspace-backdrop")'),'Ice-blue medical environment renders behind the workspace');
  const backdropSignal=await evaluate('getComputedStyle(document.querySelector(".workspace-circuit__pulse")).strokeDashoffset');
  await new Promise(resolve=>setTimeout(resolve,340));
  check(await evaluate('getComputedStyle(document.querySelector(".workspace-circuit__pulse")).strokeDashoffset')!==backdropSignal,'Background signal visibly travels through the workspace');
  await capture('doctor-desktop');
  const surfaceBefore=await evaluate('getComputedStyle(document.querySelector(".panel .clinical-surface__grid")).transform');
  await new Promise(resolve=>setTimeout(resolve,420));
  check(await evaluate('getComputedStyle(document.querySelector(".panel .clinical-surface__grid")).transform')!==surfaceBefore,
    'Foreground panel texture continues to move while the user is idle');
  check(await evaluate('document.querySelector(".clinical-surface")?.dataset.ambient==="on"'),'Visible clinical surfaces are observed and active');
  check(await evaluate('document.querySelectorAll(".journey-stage").length===7&&!!document.querySelector(".journey-panel .clinical-surface")'),'Patient Intelligence Journey renders seven evidence-backed stages inside a living panel');
  await evaluate('document.querySelectorAll(".journey-stage")[4].click()');
  await waitFor('document.querySelector(".journey__detail")?.textContent.includes("Action")');
  check(await evaluate('document.querySelector(".journey__detail").textContent.includes("persisted")||document.querySelector(".journey__detail").textContent.includes("recorded")||document.querySelector(".journey__detail").textContent.includes("Not recorded")'),
    'Journey stage selection exposes its recorded evidence state');
  await click('.sidebar a[href="/app/overview#command-history"]');
  await waitFor('location.hash==="#command-history"&&document.querySelector(".sidebar a[aria-current=location]").href.endsWith("#command-history")');
  check(await evaluate('document.querySelectorAll("[data-command-section]").length===10&&scrollY>200'),'Doctor workspace scrolls through all 10 sections and updates its navigation');
  check(await evaluate('document.querySelectorAll(".command-section__rule").length===9'),'Technical section dividers render in the continuous dashboard');
  await click('.command-top');
  await waitFor('location.hash==="#command-overview"&&scrollY<100');
  await nav('patients');
  await evaluate('history.back()');
  await waitFor(contains('main h1','Clinical command center'));
  await evaluate('history.forward()');
  await waitFor(contains('main h1','Patients'));
  await navigate(base+'/app/overview',contains('main h1','Clinical command center'));
  await send('Page.reload');
  await waitFor(contains('main h1','Clinical command center'));
  check(await evaluate('location.pathname==="/app/overview"'),'Back, forward, direct route and reload restore the authenticated workspace');

  await nav('settings');
  await waitFor('Boolean(document.querySelector(".language-choice"))');
  await click('.language-choice .vn-seg button:nth-of-type(2)');
  await waitFor('document.querySelector(".workspace").lang==="kn"');
  check(await evaluate('document.querySelector(\'.sidebar nav a[href="/app/patients"]\').textContent.includes("ರೋಗಿಗಳು")'),'Doctor workspace switches to Kannada immediately');
  await nav('overview');
  await waitFor('Boolean(document.querySelector(".activity-list"))');
  check(await evaluate('(()=>{const text=document.querySelector(".activity-list").textContent;return (text.includes("ಆರಂಭಿಕ")||text.includes("ಅನುಕರಣೆ")||text.includes("ಕೈಯಿಂದ"))&&!text.includes("Demo seed")&&!text.includes("simulator")})()'),'Kannada translates structured source labels');
  check(await evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'),'Kannada doctor workspace has no horizontal overflow');
  check(await evaluate('[...document.querySelectorAll(".sidebar nav a span")].every(el=>el.scrollWidth<=el.clientWidth+1)'),'Kannada sidebar labels wrap inside their navigation items');
  check(await evaluate('[...document.querySelectorAll(".journey-stage strong")].every(el=>el.scrollWidth<=el.clientWidth+1)'),'Kannada Patient Intelligence Journey labels stay inside their stages');
  await nav('settings');
  await waitFor('Boolean(document.querySelector(".language-choice"))');
  await click('.language-choice .vn-seg button:nth-of-type(1)');
  await waitFor('document.querySelector(".workspace").lang==="en"');
  await click('.vn-theme-toggle button:nth-of-type(2)');
  await waitFor('document.documentElement.dataset.vitaTheme==="dark"');
  await new Promise(resolve=>setTimeout(resolve,420));
  check(await evaluate('getComputedStyle(document.querySelector(".workspace")).backgroundColor==="rgb(6, 18, 30)"'),'Dark medical theme applies without a reload');
  await capture('doctor-dark');
  await click('.vn-theme-toggle button:nth-of-type(1)');
  await waitFor('document.documentElement.dataset.vitaTheme==="light"');
  await new Promise(resolve=>setTimeout(resolve,420));
  check(await evaluate('document.documentElement.dataset.vitaTheme==="light"&&getComputedStyle(document.querySelector(".workspace")).getPropertyValue("--canvas").trim().toLowerCase()==="#dcebf5"'),'Ice-blue light medical theme restores correctly');
  await nav('overview');
  await waitFor(contains('main h1','Clinical command center'));

  await nav('patients');
  await fill('input[placeholder="Search patient name, ID or ward"]','Asha');
  await waitFor('document.querySelectorAll(".patient-row").length===1');
  await click('.patient-row');
  await waitFor(contains('main h1','Asha Rao'));
  await click('main a[href^="/app/monitoring"]');
  await waitFor(contains('main h1','Vital signs'));
  await fill('input[name="hr"]','125');
  await fill('input[name="spo2"]','87');
  await fill('input[name="temp"]','39.3');
  await button('Save manual reading');
  await waitFor(contains('.vital-grid','125'));
  const simulator='section:has(select option[value="deterioration"])';
  await choose(simulator+' select','deterioration');
  await button('Start simulation');
  await waitFor(contains(simulator,'Running'));
  await waitFor(contains('.vital-grid','124'));
  check(await evaluate('document.querySelectorAll(".chart-hit").length>=2&&document.querySelectorAll(".chart-point").length===1'),'Chart keeps one latest marker and invisible hover targets');
  check(await evaluate('!!document.querySelector(".chart-latest-ring")&&!!document.querySelector(".chart-tooltip, .trend-svg .chart-unit")'),'Chart shows medical grid, latest-point highlight and unit label');
  await capture('monitor-desktop');
  await button('Pause simulation');
  await waitFor(contains(simulator,'Paused'));
  const readSim="fetch('/api/workspace').then(r=>r.json()).then(d=>d.vitals.filter(v=>v.patientId==='VN-101'&&v.source==='simulator').map(v=>Date.parse(v.recordedAt)))";
  const stamps=await evaluate(readSim);
  check(stamps.length>=2&&stamps[0]-stamps[1]===1000,'Persisted readings advance on a 1,000 ms schedule');
  await new Promise(resolve=>setTimeout(resolve,1150));
  assert.deepEqual(await evaluate(readSim),stamps);
  await button('Resume simulation');
  await waitFor(contains(simulator,'Running'));
  await waitFor(readSim+'.then(stamps=>stamps.length>'+stamps.length+')');
  await button('Stop simulation');
  await waitFor(contains(simulator,'Stopped'));
  check(await evaluate(contains('.vital-grid','simulator')),'Manual entry, live simulation, pause, resume and stop work from the monitor');
  await nav('overview');
  check(await evaluate(`${$('.priority-panel .queue-row:first-child')}?.textContent.includes('Asha Rao')`),'New warnings re-rank the priority queue');

  await nav('alerts');
  const alert=[...await evaluate(`[...document.querySelectorAll('.alert-panel')].map(x=>x.textContent)`)].findIndex(text=>text.includes('Source: manual'));
  assert.ok(alert>=0);
  const manualAlert='.alert-panel:has(.alert-details)';
  const locate = `[...document.querySelectorAll(${quote(manualAlert)})].find(a=>a.textContent.includes('Source: manual'))`;
  await evaluate(`(() => {const el=${locate}.querySelector('select');el.value='demo-doctor';el.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  async function step(buttonName,stage) {
    await evaluate(`${locate}.querySelector('button[type="submit"],form button.primary').click()`);
    await waitFor(`${locate}?.querySelector('[aria-current="step"]')?.textContent.includes(${quote(stage)})`);
    console.log('PASS '+buttonName);
  }
  await step('Assign detected alert','Assigned');
  await step('Acknowledge alert','Acknowledged');
  await evaluate(`(() => {const el=${locate}.querySelector('input[name="note"]');el.value='Synthetic observation reviewed';el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await step('Record review','Reviewed');
  await evaluate(`(() => {const panel=${locate};panel.querySelector('select').value='demo-doctor';panel.querySelector('input[name="note"]').value='Browser follow-up';})()`);
  await step('Create linked follow-up','Follow-up scheduled');
  check(await evaluate(`${locate}.querySelector('form button').disabled`),'Resolution is disabled while a linked follow-up remains open');

  await nav('reports');
  await waitFor(contains('main h1','Medical report analyzer'));
  await fill('.report-upload input[name="title"]','Browser CBC fixture');
  const root=(await send('DOM.getDocument')).root.nodeId;
  const fileInput=(await send('DOM.querySelector',{nodeId:root,selector:'input[type="file"]'})).nodeId;
  await send('DOM.setFileInputFiles',{nodeId:fileInput,files:[fileURLToPath(new URL('../public/samples/complete-blood-count.txt',import.meta.url))]});
  await waitFor(contains('.drop-zone','complete-blood-count.txt'));
  await button('Upload and extract');
  await waitFor("document.querySelector('.review-row input')?.value==='Hemoglobin'");
  check(await evaluate("Array.from(document.querySelectorAll('.review-row')).some(row=>[...row.querySelectorAll('input')].some(input=>input.value==='10.4'))"),'Uploaded sample extracts the known CBC value');
  await button('Original report');
  await waitFor('!!document.querySelector("dialog[open] iframe")');
  await click('dialog button[aria-label="Close dialog"]');
  await button('Verify and publish results');
  await waitFor(contains('.data-table','Hemoglobin'));
  check(await evaluate(contains('.data-table','Low')),'Reviewed report exposes abnormal-result text');
  await capture('report-desktop');
  await nav('intelligence');
  await waitFor(contains('main h1','Clinical assistance'));
  check(await evaluate('document.querySelectorAll(".intel-mode").length===3&&!!document.querySelector(".intel-card .clinical-surface")'),'Nexus Intelligence states its mode and renders living clinical surfaces');
  await waitFor('!document.querySelector(".intel-mode")?.textContent.includes("Checking provider")');
  check(await evaluate('document.querySelector(".intel-page, main").textContent.includes("no live model response is claimed")||document.querySelector(".intel-page, main").textContent.includes("A provider is configured")'),
    'Intelligence mode is described from configuration, not claimed as a live response');
  const aiStatus=await evaluate('fetch("/api/intelligence").then(r=>r.json())');
  check(aiStatus&&typeof aiStatus.providerConfigured==='boolean'&&!('apiKey' in aiStatus),'Intelligence status endpoint reports configuration without exposing credentials');
  await button('Explain report');
  await waitFor('!!document.querySelector(".report-intelligence .intel-output")',12000);
  check(await evaluate('document.querySelector(".report-intelligence .intel-output").textContent.includes("Hemoglobin")'),'Report explanation is grounded in the reviewed report values');
  check(await evaluate('/Rule-based response|Live model response/.test(document.querySelector(".report-intelligence .intel-source").textContent)'),'Explanation labels the path that produced it');
  check(await evaluate('document.querySelector(".report-intelligence .intel-output").textContent.includes("Reviewed values only")'),'Explanation carries a non-diagnostic review notice');
  await capture('intelligence-desktop');
  await nav('reports');
  await waitFor(contains('main h1','Medical report analyzer'));
  await verifyFreshReports({send,evaluate,waitFor,button,capture});

  await nav('patients');
  await click('.patient-row');
  await fill('textarea[name="text"]','Browser persistence note');
  await button('Save note');
  await waitFor(contains('main','Browser persistence note'));
  await nav('history');
  await waitFor(contains('main','Browser persistence note'));
  console.log('PASS Clinical note appears in the patient timeline');
  await nav('briefing');
  await button('Generate draft');
  await waitFor('document.querySelector("textarea")?.value.includes("Unresolved alerts")');
  await button('Approve document');
  await waitFor(contains('main','Clinician approved'));
  check(await evaluate(contains('.clinical-text','Browser follow-up')),'Approved briefing includes the unresolved follow-up');

  await nav('handover');
  await button('Generate draft');
  await waitFor('document.querySelector("textarea")?.value.includes("Situation")');
  check(await evaluate("document.querySelector('textarea').value.includes('Recommendation')"),'Structured handover includes recorded next actions');
  const priorDraft=await evaluate("document.querySelector('textarea').value");
  await fill('textarea',priorDraft+'\nReviewed by browser test.');
  await button('Save draft');
  await waitFor(contains('.toast','Draft updated.'));
  await button('Approve document');
  await waitFor(contains('.clinical-text','Reviewed by browser test.'));
  const handoverPdf=await evaluate("(async()=>{const response=await fetch(document.querySelector('a[href^=\"/api/documents/\"]').href);return response.ok&&(await response.text()).startsWith('%PDF-');})()");
  check(handoverPdf,'Handover edits persist through approval and PDF export');

  await nav('appointments');
  await button('New appointment');
  await waitFor('!!document.querySelector("dialog[open]")');
  await fill('dialog input[name="title"]','Browser follow-up appointment');
  await fill('dialog input[name="location"]','SNR District Hospital, Kolar');
  await button('Save appointment','dialog button');
  await waitFor(contains('main','Browser follow-up appointment'));
  await button('Calendar');
  await waitFor('!!document.querySelector(".calendar-grid")');
  await button('Share reminder');
  await waitFor(contains('dialog','Confirm and open WhatsApp'));
  check(await evaluate("document.querySelector('dialog a').href.startsWith('https://wa.me/')"),'Appointment calendar and confirmation-only reminder links work');
  await click('dialog button[aria-label="Close dialog"]');

  await enter('Patient','My health overview');
  await nav('reports');
  await waitFor(contains('main h1','Medical reports'));
  await click('[data-action="explain"]');
  await waitFor(contains('.explanation-text','Rule-based explanation'));
  await button('ಕನ್ನಡ');
  await waitFor(contains('main h1','ವೈದ್ಯಕೀಯ ವರದಿಗಳು'));
  await click('[data-action="explain"]');
  await waitFor('!!document.querySelector(".explanation-text [lang=kn]")');
  check(await evaluate('/[\u0C80-\u0CFF]/.test(document.querySelector(".explanation-text [lang=kn]").textContent)'), 'Patient sees reviewed results with English and Kannada explanations');
  check(await evaluate('document.querySelector(\'a[href$="summary.pdf"]\')?.getAttribute("download")?.includes("\u0CB5\u0CC8\u0CA6\u0CCD\u0CAF\u0C95\u0CC0\u0CAF \u0CB5\u0CB0\u0CA6\u0CBF\u0CAF \u0CB8\u0CBE\u0CB0\u0CBE\u0C82\u0CB6")'),'Kannada report download uses a readable filename');
  await send('Page.reload');
  await waitFor(contains('main h1','ವೈದ್ಯಕೀಯ ವರದಿಗಳು'));
  check(await evaluate('document.querySelector(".workspace").lang==="kn"'),'Kannada navigation and report labels survive a reload');
  for(const width of [1440,1024,768,390]){
    await resize(width,844);
    await waitFor('innerWidth==='+width);
    check(await evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'),'Report workbench fits '+width+' px');
  }
  check(await evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'),'Patient report page has no horizontal overflow at 390px');
  await click('.mobile-menu');
  await waitFor('document.querySelector(".workspace").classList.contains("is-mobile-open")');
  await nav('appointments');
  await waitFor(contains('main','Browser follow-up appointment'));
  check(await evaluate('document.querySelector("main").textContent.includes("ವರದಿಯ ಮುಂದಿನ ಪರಿಶೀಲನೆ")'),'Generated appointment titles translate while user-entered titles remain intact');
  check(await evaluate('!document.querySelector(".workspace").classList.contains("is-mobile-open")'),'Mobile navigation closes after choosing a working appointment page');
  await new Promise(resolve=>setTimeout(resolve,320));
  await capture('patient-mobile');

  await enter('Nurse','Nursing workspace');
  await click('.mobile-menu');
  await nav('monitoring');
  await waitFor(contains('main','Manual vital entry'));
  await navigate(base+'/app/settings','Boolean(document.querySelector(".language-choice"))');
  await click('.language-choice .vn-seg button:nth-of-type(2)');
  await waitFor('document.querySelector(".workspace").lang==="kn"');
  check(await evaluate('document.querySelector(\'.sidebar nav a[href="/app/monitoring"]\').textContent.includes("ಆರೋಗ್ಯ")'),'Nurse workspace switches to Kannada');
  await click('.language-choice .vn-seg button:nth-of-type(1)');
  await waitFor('document.querySelector(".workspace").lang==="en"');
  await enter('Administrator','System overview');
  check(await evaluate('document.querySelector(".workspace").classList.contains("role-admin")&&!!document.querySelector(".admin-map")'),'Administrator uses its distinct operational medical layout');
  await navigate(base+'/app/settings','Boolean(document.querySelector(".language-choice"))');
  await click('.language-choice .vn-seg button:nth-of-type(2)');
  await waitFor('document.querySelector(".workspace").lang==="kn"');
  check(await evaluate('document.querySelector(\'.sidebar nav a[href="/app/staff"]\').textContent.includes("ಸಿಬ್ಬಂದಿ")'),'Administrator workspace switches to Kannada');
  await click('.language-choice .vn-seg button:nth-of-type(1)');
  await waitFor('document.querySelector(".workspace").lang==="en"');
  await click('.mobile-menu');
  await nav('audit');
  await waitFor(contains('main','Report reviewed'));
  check(await evaluate(contains('main h1','Audit logs')),'Nurse and administrator open role-specific pages');
  await click('.mobile-menu');
  await nav('settings');
  await button('Reset demo');
  await waitFor(contains('dialog','Reset synthetic workspace?'));
  await button('Confirm reset','dialog button');
  await waitFor(contains('.toast','Demo state restored.'));
  const snapshot=await evaluate("fetch('/api/workspace').then(response=>response.json())");
  check(snapshot.user.role==='admin'&&snapshot.patients.length===5&&!snapshot.events.some(event=>event.type==='Report reviewed'&&event.source==='Report review'),
    'Demo reset restores the seed and retains the acting role');
  await click('.mobile-menu');
  await click('.sidebar-bottom button');
  await waitFor('location.pathname==="/demo"');
  assert.equal(await evaluate("fetch('/api/session').then(r=>r.json()).then(d=>d.user)"),null);
  await navigate(base+'/app/alerts');
  await waitFor('location.pathname==="/demo"&&location.search.includes("return")');
  await click('[data-role="doctor"]');
  await waitFor(contains('main h1','Alert center'));
  check(await evaluate('location.pathname==="/app/alerts"'),'Sign out clears the session and protected links resume after a valid role selection');
}

async function verifyFreshReports({send,evaluate,waitFor,button,capture}) {
  const directory=await mkdtemp(join(tmpdir(),'vitanexus-fresh-reports-'));
  const scenarios=[
    ['Magnesium recheck','Serum magnesium',2.8,'mg/dL','1.7 - 2.4','High'],
    ['Phosphate review','Serum phosphate',1.9,'mg/dL','2.5 - 4.5','Low'],
    ['Calcium follow-up','Ionized calcium',1.24,'mmol/L','1.10 - 1.35','In range'],
  ];
  try{
    for(const [title,name,value,unit,reference,status] of scenarios){
      const file=join(directory,title.replaceAll(' ','-')+'.pdf');
      await writeFile(file,exportPdf({kind:'Synthetic fixture',title,metadata:['Report title: '+title,'Report date: 2026-01-14'],
        sections:[{heading:'Result',lines:[name+' | '+value+' | '+unit+' | '+reference]}]}));
      const root=(await send('DOM.getDocument')).root.nodeId;
      const nodeId=(await send('DOM.querySelector',{nodeId:root,selector:'input[type="file"]'})).nodeId;
      await send('DOM.setFileInputFiles',{nodeId,files:[file]});
      await waitFor("document.querySelector('.drop-zone strong')?.textContent.endsWith('.pdf')");
      await button('Upload and extract');
      await waitFor("document.querySelector('.review-row input')?.value==="+JSON.stringify(name));
      assert.ok(await evaluate("[...document.querySelectorAll('.review-row input')].some(el=>el.value==="+JSON.stringify(String(value))+")"));
      await button('Verify and publish results');
      await waitFor("document.querySelector('.data-table')?.textContent.includes("+JSON.stringify(name)+")");
      assert.ok(await evaluate("document.querySelector('.data-table').textContent.includes("+JSON.stringify(status)+")"));
      await button('Explain report');
      await waitFor("document.querySelector('.explanation-text')?.textContent.includes("+JSON.stringify(name+" · "+value)+")");
      assert.ok(await evaluate("document.querySelector('main').textContent.includes('2026-01-14')"));
      const actual=await evaluate("(async()=>{const link=document.querySelector('a[href$=\"summary.pdf\"]');const response=await fetch(link.href);return {code:response.status,type:response.headers.get('content-type'),pdf:(await response.text()).startsWith('%PDF-')};})()");
      assert.deepEqual(actual,{code:200,type:'application/pdf',pdf:true});
      console.log('PASS Fresh password-free PDF, unique explanation and real PDF export for '+title);
    }
    await capture('report-new-pdf');
  }finally{
    await rm(directory,{recursive:true,force:true});
  }
}

