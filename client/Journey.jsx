import React, { useEffect, useState } from 'react';
import { Activity, Bell, CalendarDays, ClipboardCheck, FileText, NotebookPen, ShieldCheck } from 'lucide-react';
import { Badge, Panel, date } from './shared.jsx';
import { JOURNEY_STATE_LABELS, deriveJourney } from './journey.js';
import { useT } from './i18n.js';

const icons = {
  monitor: Activity,
  analyze: FileText,
  alert: Bell,
  review: ClipboardCheck,
  action: NotebookPen,
  followUp: CalendarDays,
  resolve: ShieldCheck,
};

/*
 * The Patient Intelligence Journey connects the application's existing
 * workflows into one closed-loop view. It is evidence-driven: a stage is only
 * shown as recorded when a persisted record proves it.
 */
export function PatientIntelligenceJourney({ data, patientId, className = '' }) {
  const t = useT();
  const journey = deriveJourney(data, patientId);
  const [selected, setSelected] = useState('monitor');

  useEffect(() => {
    setSelected((current) => journey.stages.some((stage) => stage.id === current) ? current : 'monitor');
  }, [patientId, journey.stages.length]);

  const active = journey.stages.find((stage) => stage.id === selected) || journey.stages[0];
  const completed = journey.stages.filter((stage) => stage.state === 'complete').length;

  return (
    <Panel className={'journey-panel ' + className} surface="workflow"
      title={t('Patient Intelligence Journey')}
      subtitle={t('A closed-loop view of the records already saved for this patient.')}
      action={<Badge tone={completed === journey.stages.length ? 'teal' : 'blue'}>{completed}/{journey.stages.length} {t('recorded stages')}</Badge>}>
      <div className="journey">
        <div className="journey__rail" role="group" aria-label={t('Care journey stages')}>
          {journey.stages.map((stage) => {
            const Icon = icons[stage.id] || Activity;
            return (
              <button key={stage.id} type="button" className="journey-stage" data-state={stage.state}
                aria-pressed={selected === stage.id} onClick={() => setSelected(stage.id)}>
                <span className="journey-stage__dot"><Icon size={15} aria-hidden="true" /></span>
                <strong>{t(stage.title)}</strong>
                <small>{t(JOURNEY_STATE_LABELS[stage.state])}</small>
              </button>
            );
          })}
        </div>
        <div className="journey__detail" aria-live="polite">
          <div className="journey__detail-head">
            <strong>{t(active.title)}</strong>
            <span className="journey__state" data-state={active.state}>{t(JOURNEY_STATE_LABELS[active.state])}</span>
          </div>
          <p className="muted">{t(active.description)}</p>
          <p>{t(active.summaryKey, active.summaryParams)}</p>
          {active.evidence.length > 0 ? (
            <ul className="journey__evidence">
              {active.evidence.map((item, index) => (
                <li key={(item.at || '') + index}>
                  {item.href ? <a className="text-link" href={item.href}>{item.label}</a> : <span>{item.label}</span>}
                  <small>{[item.meta ? t(item.meta) : '', item.at ? date(item.at) : ''].filter(Boolean).join(' · ')}</small>
                </li>
              ))}
            </ul>
          ) : <p className="muted">{t('No recorded evidence for this stage.')}</p>}
        </div>
        <p className="journey__note">{t('Derived from persisted patient records only. No stage is completed automatically.')}</p>
      </div>
    </Panel>
  );
}
