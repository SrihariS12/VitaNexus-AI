import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, ArrowUpRight, ClipboardCheck, FileText, Languages, Network,
  ShieldCheck, Sparkles, Stethoscope,
} from 'lucide-react';
import {
  Badge, byPatient, date, displayRecordTitle, Empty, FormError, Panel,
  PageHeading, PatientSelect,
} from './shared.jsx';
import { request } from './api.js';
import { useT,useLanguage } from './i18n.js';

const countByStatus = (results = []) => results.reduce((tally, row) => {
  const key = row.uncertain ? 'unknown' : row.status;
  tally[key] = (tally[key] || 0) + 1;
  return tally;
}, { high: 0, low: 0, 'in-range': 0, unknown: 0 });

function SourceBadge({ source, t }) {
  const config = {
    gemini: ['gemini', 'Live model response'],
    'rule-based': ['rule-based', 'Rule-based response'],
    configured: ['config', 'Provider configured · not yet used'],
    unavailable: ['unavailable', 'Live model unavailable'],
  }[source] || ['rule-based', 'Rule-based response'];
  return <span className="intel-source" data-source={config[0]}>{t(config[1])}</span>;
}

export function Intelligence({ data, patientId, setPatient, action }) {
  const t = useT();
  const appLanguage = useLanguage();
  const [language, setLanguage] = useState(appLanguage);
  const [status, setStatus] = useState({ loading: true });
  const [reportId, setReportId] = useState('');
  const [explanation, setExplanation] = useState(null);
  const [explainBusy, setExplainBusy] = useState(false);
  const [explainError, setExplainError] = useState('');
  const [documentBusy, setDocumentBusy] = useState('');
  const [documentResult, setDocumentResult] = useState(null);
  const cache = useRef({});

  const patient = data.patients.find((item) => item.id === patientId);
  const reports = byPatient(data.reports, patientId);
  const reviewed = reports.filter((report) => report.status === 'reviewed');
  const vitals = byPatient(data.vitals, patientId);
  const alerts = byPatient(data.alerts, patientId).filter((alert) => alert.status !== 'Resolved');
  const tasks = byPatient(data.tasks, patientId).filter((task) => !task.completedAt);
  const selectedReport = reviewed.find((report) => report.id === reportId) || reviewed[0];

  useEffect(() => {
    let active = true;
    request('/api/intelligence').then((result) => { if (active) setStatus(result); }).catch(() => { if (active) setStatus({ providerConfigured: false }); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    setLanguage(appLanguage);
    setExplanation(null);
  }, [appLanguage]);

  useEffect(() => {
    setExplanation(null);
    setExplainError('');
    setDocumentResult(null);
  }, [patientId]);

  const trend = useMemo(() => {
    const rows = vitals.slice(0, 10);
    if (!rows.length) return { empty: true };
    const latest = rows[0];
    const previous = rows[1];
    return {
      empty: false,
      latest,
      previous,
      sameSource: previous && previous.source === latest.source,
      deltaHr: previous ? latest.hr - previous.hr : null,
      deltaSpo2: previous ? latest.spo2 - previous.spo2 : null,
      deltaTemp: previous ? Number((latest.temp - previous.temp).toFixed(1)) : null,
    };
  }, [vitals]);

  async function explain() {
    if (!selectedReport || explainBusy) return;
    const key = `${selectedReport.id}:${selectedReport.version}:${language}`;
    if (cache.current[key]) {
      setExplanation(cache.current[key]);
      setExplainError('');
      return;
    }
    setExplainBusy(true);
    setExplainError('');
    try {
      const result = await request(`/api/reports/${encodeURIComponent(selectedReport.id)}/explanation`, {
        method: 'POST',
        body: { language },
      });
      cache.current[key] = result;
      setExplanation({ ...result, language });
    } catch (error) {
      setExplainError(error.message);
    } finally {
      setExplainBusy(false);
    }
  }

  async function generateDocument(kind) {
    if (documentBusy) return;
    setDocumentBusy(kind);
    setDocumentResult(null);
    try {
      const result = await action({ action: 'draft-document', patientId, kind }, t(kind === 'briefing' ? 'Records-based briefing generated.' : 'Shift handover draft generated.'));
      setDocumentResult({ kind, id: result.id });
    } catch (error) {
      setDocumentResult({ kind, error: error.message });
    } finally {
      setDocumentBusy('');
    }
  }

  const latest = vitals[0];
  const facts = selectedReport ? countByStatus(selectedReport.results) : null;

  return (
    <>
      <PageHeading eyebrow={t('NEXUS INTELLIGENCE')} title={t('Clinical assistance')}
        description={t('Understand which parts of the intelligence experience are live model assistance, which are deterministic rules, and which records support each statement.')} />
      <div className="page-patient"><PatientSelect patients={data.patients} value={patientId} onChange={setPatient} label={t('Patient')} /></div>

      <div className="intel-intro">
        <Panel className="intel-card" surface="network" title={t('How this workspace works')}
          subtitle={t('Every output is labelled by the path that actually produced it.')}>
          <div className="intel-mode-strip">
            <div className="intel-mode" data-state={explanation?.source === 'gemini' ? 'live' : status?.loading ? 'configured' : status?.providerConfigured ? 'configured' : 'offline'}>
              <strong><span className="intel-mode__dot" aria-hidden="true" />{t('Live model')}</strong>
              <small>{status?.loading
                ? t('Checking provider configuration…')
                : explanation?.source === 'gemini'
                  ? t('A live model response was verified for the current explanation.')
                  : status?.providerConfigured
                    ? t('A provider is configured. It is only marked live after a verified response.')
                    : t('No live provider is configured, so no live model response is claimed.')}</small>
            </div>
            <div className="intel-mode" data-state="live">
              <strong><span className="intel-mode__dot" aria-hidden="true" />{t('Deterministic rules')}</strong>
              <small>{t('Every number, comparison, alert score and workflow stage is computed locally from saved records.')}</small>
            </div>
            <div className="intel-mode" data-state="configured">
              <strong><span className="intel-mode__dot" aria-hidden="true" />{t('Human review')}</strong>
              <small>{t('Explanations and briefings remain drafts for clinician review. They never diagnose or change records.')}</small>
            </div>
          </div>
          <p className="intel-note">{t('VitaNexus never sends patient identifiers, uploaded report text or source passages to a model. When a model is used, it may only choose between approved phrasings; measurements and reference comparisons stay local.')}</p>
        </Panel>

        <Panel className="intel-card" surface="analytics" title={t('Current record snapshot')} subtitle={t('Grounded in persisted records only.')}>
          <ul className="intel-facts">
            <li><span>{t('Patient')}</span><b>{patient?.name || '—'}</b></li>
            <li><span>{t('Latest reading')}</span><b>{latest ? `${latest.hr} bpm · ${latest.spo2}% · ${latest.temp} °C` : t('No reading')}</b></li>
            <li><span>{t('Reviewed reports')}</span><b>{reviewed.length}</b></li>
            <li><span>{t('Open alerts')}</span><b>{alerts.length}</b></li>
            <li><span>{t('Open follow-ups')}</span><b>{tasks.length}</b></li>
            <li><span>{t('Live provider')}</span><b>{status?.loading ? t('Checking…') : status?.providerConfigured ? t('Configured') : t('Not configured')}</b></li>
          </ul>
        </Panel>
      </div>

      <div className="intel-grid">
        <div className="stack">
          <Panel className="intel-card report-intelligence" surface="document" title={t('Medical report explanation')}
            subtitle={t('Uses only reviewed values and the reference intervals recorded with this report.')}>
            {reviewed.length ? (
              <>
                <div className="intel-toolbar">
                  <label className="inline-field">{t('Reviewed report')}
                    <select value={selectedReport.id} onChange={(event) => { setReportId(event.target.value); setExplanation(null); }}>
                      {reviewed.map((report) => <option key={report.id} value={report.id}>{displayRecordTitle(report.title, t)} · {date(report.createdAt)}</option>)}
                    </select>
                  </label>
                  <label className="inline-field">{t('Explanation language')}
                    <select value={language} onChange={(event) => { setLanguage(event.target.value); setExplanation(null); }}>
                      <option value="en">English</option>
                      <option value="kn">ಕನ್ನಡ</option>
                    </select>
                  </label>
                  <button type="button" className="button primary" onClick={explain} disabled={explainBusy}>
                    <Sparkles size={16} />{t(explainBusy ? 'Preparing explanation…' : 'Explain report')}
                  </button>
                </div>
                <FormError message={explainError} />
                {explainBusy && <div className="intel-processing" role="status"><i aria-hidden="true" /><span>{t('Requesting a grounded explanation from the configured path…')}</span></div>}
                {explanation && (
                  <div className="intel-output" aria-live="polite" lang={explanation.language === 'kn' ? 'kn' : 'en'}>
                    <div className="intel-output__head">
                      <SourceBadge source={explanation.source} t={t} />
                      <span className="muted inline-meta">{t('Reviewed values only · no diagnostic advice')}</span>
                    </div>
                    <p>{explanation.text}</p>
                    {explanation.limited&&<p className="intel-note">{t('The live provider request limit was reached, so this explanation was produced by deterministic rules.')}</p>}
                    {facts && (
                      <ul className="intel-facts">
                        <li><span>{t('Above recorded interval')}</span><b>{facts.high}</b></li>
                        <li><span>{t('Below recorded interval')}</span><b>{facts.low}</b></li>
                        <li><span>{t('Within recorded interval')}</span><b>{facts['in-range']}</b></li>
                        <li><span>{t('Needs review')}</span><b>{facts.unknown}</b></li>
                      </ul>
                    )}
                  </div>
                )}
                {!explanation && !explainBusy && (
                  <div className="intel-note">{t('The explanation describes the recorded values, units and printed reference interval. It does not provide a diagnosis or change any extracted value.')}</div>
                )}
              </>
            ) : <Empty>{t('A reviewed report is required before an explanation can be generated.')}</Empty>}
          </Panel>

          <Panel className="intel-card" surface="ecg" title={t('Patient trend explanation')}
            subtitle={t('Compares only the readings present in this patient record.')}
            action={<Badge tone="blue">{t('Deterministic')}</Badge>}>
            {trend.empty ? <Empty>{t('No vital readings are recorded for this patient.')}</Empty> : (
              <>
                <div className="intel-output">
                  <div className="intel-output__head">
                    <span className="intel-source" data-source="rule-based">{t('Rule-based response')}</span>
                    <span className="muted inline-meta">{date(trend.latest.recordedAt)} · {t(trend.latest.source)}</span>
                  </div>
                  <p>{t('Latest recorded reading: {hr} bpm, {spo2}% oxygen saturation and {temp} °C.', {
                    hr: trend.latest.hr, spo2: trend.latest.spo2, temp: trend.latest.temp,
                  })}</p>
                  {trend.previous && trend.sameSource ? (
                    <p>{t('Compared with the previous reading from the same source, the recorded change is {hr} bpm, {spo2} percentage points and {temp} °C. This describes the record only and does not identify a cause.', {
                      hr: trend.deltaHr, spo2: trend.deltaSpo2, temp: trend.deltaTemp,
                    })}</p>
                  ) : trend.previous ? (
                    <p>{t('The previous reading came from a different source, so no change comparison is made.')}</p>
                  ) : (
                    <p>{t('Only one reading is recorded, so no change comparison is available.')}</p>
                  )}
                </div>
                <p className="intel-note">{t('Decorative waveforms in the interface are not electrocardiograms. Only the values and timestamps in this record are used.')}</p>
              </>
            )}
          </Panel>
        </div>

        <div className="stack">
          <Panel className="intel-card" surface="network" title={t('Doctor briefing')}
            subtitle={t('Assembled from timestamped records, alerts and open tasks.')}
            action={<Badge tone="blue">{t('Records-based')}</Badge>}>
            <p className="inline-meta muted">{t('A records-based briefing is deterministic. It is not a diagnosis and requires clinician review before use.')}</p>
            <button type="button" className="button primary push" onClick={() => generateDocument('briefing')} disabled={documentBusy === 'briefing' || !patientId}>
              <Stethoscope size={16} />{t(documentBusy === 'briefing' ? 'Generating…' : 'Generate records-based briefing')}
            </button>
            {documentResult?.kind === 'briefing' && (
              <div className="intel-note">
                {documentResult.error || `${t('Records-based draft generated. Clinician approval is still required.')} #${documentResult.id}`}
                {!documentResult.error && <> <a className="text-link" href={`/app/briefing?patient=${encodeURIComponent(patientId)}`}>{t('Open briefing')}<ArrowUpRight size={14} /></a></>}
              </div>
            )}
            <a className="text-link push" href={`/app/briefing?patient=${encodeURIComponent(patientId)}`}>{t('Open existing briefings')}<ArrowUpRight size={14} /></a>
          </Panel>

          <Panel className="intel-card" surface="workflow" title={t('Shift handover')}
            subtitle={t('SBAR-style draft from recorded observations and pending next steps.')}
            action={<Badge tone="blue">{t('Records-based')}</Badge>}>
            <button type="button" className="button secondary" onClick={() => generateDocument('handover')} disabled={documentBusy === 'handover' || !patientId}>
              <ClipboardCheck size={16} />{t(documentBusy === 'handover' ? 'Generating…' : 'Generate handover draft')}
            </button>
            {documentResult?.kind === 'handover' && (
              <div className="intel-note">
                {documentResult.error || `${t('Records-based draft generated. Clinician approval is still required.')} #${documentResult.id}`}
                {!documentResult.error && <> <a className="text-link" href={`/app/handover?patient=${encodeURIComponent(patientId)}`}>{t('Open handover')}<ArrowUpRight size={14} /></a></>}
              </div>
            )}
          </Panel>

          <Panel className="intel-card" surface="illumination" title={t('Grounded record questions')}
            subtitle={t('A limited question interface is not enabled in this prototype.')}>
            <p className="muted">{t('This workspace does not present an unrestricted medical chatbot. Only the reviewed-report explanation, trend summary and records-based documents above are available.')}</p>
            <ul className="intel-facts">
              <li><span><Network size={14} aria-hidden="true" /> {t('Patient scope')}</span><b>{t('Selected patient only')}</b></li>
              <li><span><ShieldCheck size={14} aria-hidden="true" /> {t('Data sent to model')}</span><b>{t('Approved phrasing choices only')}</b></li>
              <li><span><Languages size={14} aria-hidden="true" /> {t('Languages')}</span><b>English · ಕನ್ನಡ</b></li>
            </ul>
          </Panel>

          <Panel className="intel-card" surface="grid" title={t('Record sources')} subtitle={t('What each output is allowed to use.')}>
            <ul className="intel-facts">
              <li><span><Activity size={14} aria-hidden="true" /> {t('Vital readings')}</span><b>{vitals.length}</b></li>
              <li><span><FileText size={14} aria-hidden="true" /> {t('Reviewed reports')}</span><b>{reviewed.length}</b></li>
              <li><span><ClipboardCheck size={14} aria-hidden="true" /> {t('Open follow-ups')}</span><b>{tasks.length}</b></li>
            </ul>
            <p className="intel-note">{t('Missing information is reported as missing. No value or timestamp is invented.')}</p>
          </Panel>
        </div>
      </div>
    </>
  );
}
