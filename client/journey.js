/*
 * Deterministic Patient Intelligence Journey derivation.
 *
 * Every stage is computed only from records the server has already persisted
 * for the selected patient. Nothing here predicts, diagnoses or marks work as
 * complete on behalf of a clinician. When the data cannot prove a stage, it is
 * reported as pending or unavailable instead of being invented.
 */

export const JOURNEY_STAGES = [
  { id: 'monitor', title: 'Monitor', description: 'Recorded vital readings.' },
  { id: 'analyze', title: 'Analyze', description: 'Reviewed reports and reference intervals.' },
  { id: 'alert', title: 'Alert', description: 'Changes surfaced for clinical review.' },
  { id: 'review', title: 'Review', description: 'Assigned, acknowledged and reviewed alerts.' },
  { id: 'action', title: 'Action', description: 'Recorded clinical notes and next steps.' },
  { id: 'followUp', title: 'Follow up', description: 'Care tasks and scheduled visits.' },
  { id: 'resolve', title: 'Resolve', description: 'Alerts closed after linked care completed.' },
];

const REVIEWED_ALERT_STEPS = new Set(['Reviewed', 'Follow-up scheduled', 'Resolved']);
const date = (value) => value ? new Date(value).toISOString() : null;
const stamp = (row) => Date.parse(row.at || row.recordedAt || row.updatedAt || row.createdAt || row.dueAt || row.scheduledAt || 0);
const newest = (rows) => rows.slice().sort((a, b) => stamp(b) - stamp(a));

function stage(state, summaryKey, summaryParams, evidence = []) {
  return { state, summaryKey, summaryParams, evidence: evidence.slice(0, 3) };
}

export function deriveJourney(data, patientId) {
  const id = patientId || data?.patients?.[0]?.id;
  const scoped = (rows) => (rows || []).filter((row) => row.patientId === id);
  const vitals = newest(scoped(data?.vitals));
  const reports = scoped(data?.reports);
  const events = scoped(data?.events);
  const alerts = scoped(data?.alerts);
  const tasks = scoped(data?.tasks);
  const notes = scoped(data?.notes);
  const appointments = scoped(data?.appointments).filter((item) => !item.cancelledAt);

  const reviewedReports = reports.filter((report) => report.status === 'reviewed');
  const pendingReports = reports.filter((report) => report.status !== 'reviewed');
  const reviewedAlerts = alerts.filter((alert) => REVIEWED_ALERT_STEPS.has(alert.status));
  const resolvedAlerts = alerts.filter((alert) => alert.status === 'Resolved');
  const openAlerts = alerts.filter((alert) => alert.status !== 'Resolved');
  const completedTasks = tasks.filter((task) => task.completedAt);
  const openTasks = tasks.filter((task) => !task.completedAt);
  const upcoming = appointments.filter((item) => Date.parse(item.scheduledAt) >= Date.now());

  const monitor = vitals.length
    ? stage('complete', '{count} recorded vital readings for this patient.', { count: vitals.length }, vitals.slice(0, 3).map((row) => ({
      label: `${row.hr} bpm · ${row.spo2}% SpO₂ · ${row.temp} °C`,
      meta: row.source,
      at: date(row.recordedAt),
      href: `/app/monitoring?patient=${encodeURIComponent(id)}`,
    })))
    : stage('unavailable', 'No vital readings are recorded for this patient.', {}, []);

  const analyze = reviewedReports.length
    ? stage('complete', '{count} reviewed reports available.', { count: reviewedReports.length }, newest(reviewedReports).map((report) => ({
      label: report.title,
      meta: 'Reviewed',
      at: date(report.reviewedAt || report.createdAt),
      href: `/app/reports?patient=${encodeURIComponent(id)}&report=${encodeURIComponent(report.id)}`,
    })))
    : pendingReports.length
      ? stage('current', '{count} reports are awaiting clinician review.', { count: pendingReports.length }, newest(pendingReports).map((report) => ({
        label: report.title,
        meta: 'Pending review',
        at: date(report.createdAt),
        href: `/app/reports?patient=${encodeURIComponent(id)}&report=${encodeURIComponent(report.id)}`,
      })))
      : stage('unavailable', 'No medical report is recorded for this patient.', {}, []);

  const alert = alerts.length
    ? stage('complete', '{count} alerts recorded from persisted monitoring or review rules.', { count: alerts.length }, newest(alerts).map((item) => ({
      label: item.title,
      meta: item.status,
      at: date(item.updatedAt || item.createdAt),
      href: `/app/alerts?patient=${encodeURIComponent(id)}`,
    })))
    : stage('unavailable', 'No alert has been recorded for this patient.', {}, []);

  const review = reviewedAlerts.length
    ? stage('complete', '{count} alerts reached clinician review.', { count: reviewedAlerts.length }, newest(reviewedAlerts).map((item) => ({
      label: item.title,
      meta: item.status,
      at: date(item.updatedAt),
      href: `/app/alerts?patient=${encodeURIComponent(id)}`,
    })))
    : alerts.length
      ? stage('current', 'An alert is open and still needs clinician review.', {}, newest(alerts).slice(0, 2).map((item) => ({
        label: item.title,
        meta: item.status,
        at: date(item.updatedAt),
        href: `/app/alerts?patient=${encodeURIComponent(id)}`,
      })))
      : stage('unavailable', 'Review status cannot be shown until an alert exists.', {}, []);

  const actionEvents = events.filter((item) => ['Alert reviewed', 'Clinical note', 'Follow-up scheduled'].includes(item.type));
  const actionRows = [
    ...notes.map((note) => ({ title: note.text, at: note.createdAt, meta: note.actor, href: `/app/history?patient=${encodeURIComponent(id)}` })),
    ...tasks.map((task) => ({ title: task.title, at: task.completedAt || task.createdAt, meta: task.completedAt ? 'Completed' : 'Open task', href: `/app/tasks?patient=${encodeURIComponent(id)}` })),
    ...actionEvents.map((item) => ({ title: item.type, at: item.createdAt, meta: item.source, href: `/app/history?patient=${encodeURIComponent(id)}` })),
  ];
  const action = actionRows.length
    ? stage('complete', 'Clinical actions and next steps are recorded in the patient timeline.', {}, newest(actionRows).map((item) => ({
      label: item.title, meta: item.meta, at: date(item.at), href: item.href,
    })))
    : alerts.length
      ? stage('pending', 'No clinical action is recorded yet. The open alert must be reviewed first.', {}, [])
      : stage('unavailable', 'No clinical action is recorded for this patient.', {}, []);

  const followUp = tasks.length || upcoming.length
    ? (openTasks.length
      ? stage('current', '{count} follow-up tasks remain open.', { count: openTasks.length }, newest(openTasks).map((task) => ({
        label: task.title,
        meta: 'Due',
        at: date(task.dueAt),
        href: `/app/tasks?patient=${encodeURIComponent(id)}`,
      })))
      : stage('complete', '{count} follow-up actions are recorded for this patient.', { count: completedTasks.length + upcoming.length }, newest([...completedTasks, ...upcoming]).map((item) => ({
        label: item.title,
        meta: item.completedAt ? 'Completed' : 'Scheduled visit',
        at: date(item.completedAt || item.scheduledAt),
        href: item.completedAt ? `/app/tasks?patient=${encodeURIComponent(id)}` : '/app/appointments',
      }))))
    : stage('unavailable', 'No follow-up task or upcoming visit is recorded.', {}, []);

  const resolve = resolvedAlerts.length
    ? stage('complete', '{count} alerts resolved after clinician review.', { count: resolvedAlerts.length }, newest(resolvedAlerts).map((item) => ({
      label: item.title,
      meta: 'Resolved',
      at: date(item.updatedAt),
      href: `/app/alerts?patient=${encodeURIComponent(id)}`,
    })))
    : openAlerts.length
      ? stage('current', '{count} alerts are still open.', { count: openAlerts.length }, newest(openAlerts).map((item) => ({
        label: item.title,
        meta: item.status,
        at: date(item.updatedAt),
        href: `/app/alerts?patient=${encodeURIComponent(id)}`,
      })))
      : stage('unavailable', 'No resolved alert is recorded for this patient.', {}, []);

  return {
    patientId: id,
    stages: [
      { ...JOURNEY_STAGES[0], ...monitor },
      { ...JOURNEY_STAGES[1], ...analyze },
      { ...JOURNEY_STAGES[2], ...alert },
      { ...JOURNEY_STAGES[3], ...review },
      { ...JOURNEY_STAGES[4], ...action },
      { ...JOURNEY_STAGES[5], ...followUp },
      { ...JOURNEY_STAGES[6], ...resolve },
    ],
  };
}

export const JOURNEY_STATE_LABELS = {
  complete: 'Recorded',
  current: 'Action needed',
  pending: 'Awaiting prior step',
  unavailable: 'Not recorded',
};
