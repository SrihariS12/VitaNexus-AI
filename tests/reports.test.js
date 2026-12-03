import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { classifyResult, explainReport, extractReport, fileType, maxReportBytes, parseReportText } from '../server/reports.js';

async function fixture(name) {
  const buffer = await readFile(new URL('../public/samples/' + name, import.meta.url));
  return extractReport({ name, buffer });
}

function measurement(row) {
  return [row.name, row.value, row.unit, row.low, row.high, row.status, row.page];
}

test('two different synthetic text reports match ground truth', async () => {
  const cbc = await fixture('complete-blood-count.txt');
  const metabolic = await fixture('metabolic-panel.txt');
  assert.equal(cbc.method, 'text');
  assert.equal(cbc.mime, 'text/plain');
  assert.deepEqual(cbc.results.map(measurement), [
    ['Hemoglobin', 10.4, 'g/dL', 12, 15.5, 'low', 1],
    ['Platelets', 245, 'x10^9/L', 150, 400, 'in-range', 1],
    ['White Blood Cell Count', 11.6, 'x10^9/L', 4, 11, 'high', 1],
    ['Reticulocyte Count', 1.4, '%', null, null, 'unknown', 1],
  ]);
  assert.deepEqual(metabolic.results.map(measurement), [
    ['Fasting Glucose', 142, 'mg/dL', 70, 99, 'high', 1],
    ['Creatinine', 0.91, 'mg/dL', 0.6, 1.2, 'in-range', 1],
    ['Serum Sodium', 133, 'mmol/L', 135, 145, 'low', 1],
    ['Serum Potassium', 4.2, 'mmol/L', 3.5, 5.1, 'in-range', 1],
  ]);
});

test('two-page Flate-compressed PDF extracts real source rows and page numbers', async () => {
  const pdf = await fixture('metabolic-panel.pdf');
  const plain = await fixture('metabolic-panel.txt');
  assert.equal(pdf.mime, 'application/pdf');
  assert.equal(pdf.method, 'pdf-text');
  assert.deepEqual(pdf.results.map(measurement), plain.results.map((row, index) => measurement({ ...row, page: index < 2 ? 1 : 2 })));
  assert.match(pdf.results[2].source, /Serum Sodium \| 133/);
});

test('unprinted values, incompatible references and uncertain units stay unknown', () => {
  const rows = parseReportText([
    'Fasting Glucose | 140 | mg/dL | 4–7 mmol/L',
    'Sodium | 138 | | 135–145',
    'Creatinine | <1.2 | mg/dL | 0.60–1.20',
    'Platelets | 200 | x10^9/L | 400–150',
    'White Blood Cell Count | 7,2 | 10^9/L | 4–11',
    'Hemoglobin | 12 | missing | 12–15.5',
    'Reticulocyte Count | 1.4 | % | not printed',
    'Total Cholesterol | 210 | mg/dL | <=200',
    'Serum Potassium | 5.1 | mmol/L | 3.5–5.1',
  ].join('\n'));
  assert.deepEqual(rows.map((row) => row.status), [...Array(7).fill('unknown'), 'high', 'in-range']);
  assert.deepEqual(rows.map((row) => row.value), [140, 138, null, 200, null, 12, 1.4, 210, 5.1]);
  assert.equal(rows[4].unit, '10^9/L');
  assert.equal(classifyResult({ value: 1, unit: 'mg/dL', low: Number.NaN, high: 5 }), 'unknown');
});

test('validates extension, magic bytes, size, encoding, and empty documents', async () => {
  assert.throws(() => fileType('invalid.pdf', Buffer.from('A bad PDF.')), { status: 415 });
  assert.throws(() => fileType('invalid.txt', Buffer.from([0xff])), { status: 415 });
  assert.throws(() => fileType('oversized.txt', Buffer.alloc(maxReportBytes + 1)), { status: 413 });
  await assert.rejects(extractReport({ name: 'empty.txt', buffer: Buffer.from('  ') }), { status: 422 });
});

test('local English and Kannada explanations use printed facts and review uncertainty', async () => {
  const cbc = await fixture('complete-blood-count.txt');
  const english = await explainReport(cbc.results, 'en', { apiKey: '' });
  const kannada = await explainReport(cbc.results, 'kn', { apiKey: '' });
  assert.equal(english.source, 'rule-based');
  assert.equal(kannada.source, 'rule-based');
  assert.match(english.text, /Hemoglobin · 10\.4 g\/dL/);
  assert.match(english.text, /Below the reference interval/);
  assert.match(english.text, /needs review before it can be compared/);
  assert.match(english.text, /Discuss your results with your doctor/);
  assert.match(kannada.text, /ಕೆಂಪು ರಕ್ತಕಣ/);
  assert.match(kannada.text, /ವೈದ್ಯರೊಂದಿಗೆ ಚರ್ಚಿಸಿ/);
});

test('Gemini failure or unexpected choices return a labeled deterministic explanation', async () => {
  const { results } = await fixture('complete-blood-count.txt');
  const options = { apiKey: 'synthetic-test-key' };
  const outage = await explainReport(results, 'en', { ...options, request: async () => { throw Error('offline'); } });
  const invalid = await explainReport(results, 'en', {
    ...options,
    request: async () => Response.json({ candidates: [{ content: { parts: [{ text: '[0,0,3]' }] } }] }),
  });
  assert.equal(outage.source, 'rule-based');
  assert.deepEqual(invalid, outage);
});

test('configured AI only selects curated wording and receives no raw report text', async () => {
  const { results } = await fixture('complete-blood-count.txt');
  let requested = false;
  const response = await explainReport([{ ...results[0], source: 'Untrusted source sentinel' }], 'en', {
    apiKey: 'synthetic-test-key',
    request: async (endpoint, request) => {
      requested = true;
      assert.match(endpoint, /^https:\/\/generativelanguage\.googleapis\.com\//);
      assert.equal(request.headers['X-Goog-Api-Key'], 'synthetic-test-key');
      assert.doesNotMatch(request.body, /Untrusted source sentinel|10\.4|g\/dL/);
      return Response.json({ candidates: [{ content: { parts: [{ text: '[1]' }] } }] });
    },
  });
  assert.equal(requested, true);
  assert.equal(response.source, 'gemini');
  assert.match(response.text, /helps red blood cells carry oxygen throughout your body/);
});

test('native OCR reads PNG, JPEG, and image-only PDF and requires verification', {
  skip: process.platform !== 'win32' && !process.env.VITANEXUS_TEST_OCR,
  timeout: 150_000,
}, async (t) => {
  const expected = [
    ['Creatinine', 1.42, 'mg/dL', 0.6, 1.2, 'unknown', 1],
    ['Serum Sodium', 138, 'mmol/L', 135, 145, 'unknown', 1],
    ['Serum Potassium', 3.2, 'mmol/L', 3.5, 5.1, 'unknown', 1],
  ];
  for (const name of ['kidney-panel.png', 'kidney-panel.jpg', 'kidney-panel-scanned.pdf']) {
    await t.test(name, async () => {
      const report = await fixture(name);
      assert.equal(report.method, name.endsWith('.pdf') ? 'pdf-ocr' : 'image-ocr');
      assert.deepEqual(report.results.map(measurement), expected);
      assert.ok(report.results.every((row) => row.uncertain));
      assert.deepEqual(report.results.map((row) => classifyResult({ ...row, uncertain: false })), ['high', 'in-range', 'low']);
    });
  }
});
