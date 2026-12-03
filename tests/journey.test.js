import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deriveJourney, JOURNEY_STAGES } from '../client/journey.js';

const base = {
  patients: [{ id: 'VN-1', name: 'Test Patient' }],
  vitals: [], reports: [], alerts: [], tasks: [], notes: [], appointments: [], events: [],
};

test('journey never invents a stage when no records exist', () => {
  const journey = deriveJourney(base, 'VN-1');
  assert.equal(journey.stages.length, JOURNEY_STAGES.length);
  for (const stage of journey.stages) {
    assert.equal(stage.state, 'unavailable', stage.id);
    assert.equal(stage.evidence.length, 0);
    assert.ok(stage.summaryKey);
  }
});

test('journey derives monitor, analyze and follow-up from persisted records', () => {
  const now = new Date().toISOString();
  const later = new Date(Date.now() + 86_400_000).toISOString();
  const data = {
    ...base,
    vitals: [
      { patientId: 'VN-1', hr: 84, spo2: 97, temp: 36.8, source: 'simulator', recordedAt: now },
      { patientId: 'VN-1', hr: 80, spo2: 98, temp: 36.7, source: 'simulator', recordedAt: new Date(Date.now() - 60_000).toISOString() },
    ],
    reports: [
      { id: 'r1', patientId: 'VN-1', title: 'CBC', status: 'reviewed', createdAt: now, reviewedAt: now, version: 1 },
      { id: 'r2', patientId: 'VN-1', title: 'Metabolic', status: 'pending', createdAt: now, version: 0 },
    ],
    tasks: [
      { id: 't1', patientId: 'VN-1', title: 'Review results', dueAt: later, createdAt: now, completedAt: null, assignee: 'Nurse' },
    ],
    appointments: [{ id: 'a1', patientId: 'VN-1', title: 'Follow-up visit', scheduledAt: later }],
  };
  const journey = deriveJourney(data, 'VN-1');
  const byId = Object.fromEntries(journey.stages.map((stage) => [stage.id, stage]));
  assert.equal(byId.monitor.state, 'complete');
  assert.equal(byId.monitor.evidence.length, 2);
  assert.equal(byId.analyze.state, 'complete');
  assert.equal(byId.analyze.evidence[0].label, 'CBC');
  assert.equal(byId.followUp.state, 'current');
  assert.equal(byId.alert.state, 'unavailable');
  assert.equal(byId.resolve.state, 'unavailable');
});

test('journey marks closed-loop stages only from real alert progress', () => {
  const now = new Date().toISOString();
  const data = {
    ...base,
    alerts: [
      { id: 'x1', patientId: 'VN-1', title: 'Vital readings need review', status: 'Resolved', severity: 'high', updatedAt: now, createdAt: now, source: 'manual' },
    ],
    notes: [{ id: 'n1', patientId: 'VN-1', text: 'Reviewed synthetic alert', actor: 'Doctor', createdAt: now }],
  };
  const journey = deriveJourney(data, 'VN-1');
  const byId = Object.fromEntries(journey.stages.map((stage) => [stage.id, stage]));
  assert.equal(byId.alert.state, 'complete');
  assert.equal(byId.review.state, 'complete');
  assert.equal(byId.action.state, 'complete');
  assert.equal(byId.resolve.state, 'complete');
  assert.equal(byId.resolve.evidence[0].meta, 'Resolved');
});

test('journey keeps an open alert as an action-needed resolve stage', () => {
  const now = new Date().toISOString();
  const data = {
    ...base,
    alerts: [{ id: 'x2', patientId: 'VN-1', title: 'Open alert', status: 'Acknowledged', severity: 'watch', updatedAt: now, createdAt: now, source: 'manual' }],
  };
  const journey = deriveJourney(data, 'VN-1');
  const byId = Object.fromEntries(journey.stages.map((stage) => [stage.id, stage]));
  assert.equal(byId.review.state, 'current');
  assert.equal(byId.action.state, 'pending');
  assert.equal(byId.resolve.state, 'current');
});
