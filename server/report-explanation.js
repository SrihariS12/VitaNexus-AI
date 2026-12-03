import { classifyResult } from './report-values.js';

// Controlled descriptions can be selected by the provider. The application renders all numerical
// comparisons locally and never sends the uploaded text, source passages, patient identity, or units.
const glossary = {
  hemoglobin: {
    names: ['hemoglobin', 'haemoglobin', 'hgb', 'hb'],
    en: ['Hemoglobin is the protein in red blood cells that carries oxygen.', 'Hemoglobin helps red blood cells carry oxygen throughout your body.'],
    kn: ['ಹಿಮೋಗ್ಲೋಬಿನ್ ಕೆಂಪು ರಕ್ತಕಣಗಳಲ್ಲಿ ಆಮ್ಲಜನಕವನ್ನು ಸಾಗಿಸುವ ಪ್ರೋಟೀನ್.', 'ಹಿಮೋಗ್ಲೋಬಿನ್ ದೇಹದಾದ್ಯಂತ ಆಮ್ಲಜನಕವನ್ನು ಸಾಗಿಸಲು ಕೆಂಪು ರಕ್ತಕಣಗಳಿಗೆ ಸಹಾಯ ಮಾಡುತ್ತದೆ.'],
  },
  glucose: {
    names: ['fasting glucose', 'fasting blood glucose', 'glucose', 'blood glucose'],
    en: ['Glucose measures the amount of sugar in the blood at the time of testing.', 'This result shows how much glucose, a type of sugar, was in the blood sample.'],
    kn: ['ಗ್ಲೂಕೋಸ್ ಪರೀಕ್ಷೆಯು ರಕ್ತದಲ್ಲಿರುವ ಸಕ್ಕರೆಯ ಪ್ರಮಾಣವನ್ನು ಅಳೆಯುತ್ತದೆ.', 'ಈ ಫಲಿತಾಂಶವು ರಕ್ತದ ಮಾದರಿಯಲ್ಲಿದ್ದ ಗ್ಲೂಕೋಸ್ ಎಂಬ ಸಕ್ಕರೆಯ ಪ್ರಮಾಣವನ್ನು ತಿಳಿಸುತ್ತದೆ.'],
  },
  platelets: {
    names: ['platelets', 'platelet count'],
    en: ['Platelets are small blood cells that help blood clot.', 'This test counts the platelets that help your blood clot.'],
    kn: ['ಪ್ಲೇಟ್‌ಲೆಟ್‌ಗಳು ರಕ್ತ ಹೆಪ್ಪುಗಟ್ಟಲು ಸಹಾಯ ಮಾಡುವ ಸಣ್ಣ ರಕ್ತಕಣಗಳು.', 'ರಕ್ತ ಹೆಪ್ಪುಗಟ್ಟಲು ಸಹಾಯ ಮಾಡುವ ಪ್ಲೇಟ್‌ಲೆಟ್‌ಗಳ ಸಂಖ್ಯೆಯನ್ನು ಈ ಪರೀಕ್ಷೆಯು ಅಳೆಯುತ್ತದೆ.'],
  },
  whiteCells: {
    names: ['white blood cell count', 'white blood cells', 'wbc', 'wbc count'],
    en: ['White blood cells help the body fight infections.', 'This test measures white blood cells, which are part of your immune system.'],
    kn: ['ಬಿಳಿ ರಕ್ತಕಣಗಳು ದೇಹಕ್ಕೆ ಸೋಂಕಿನ ವಿರುದ್ಧ ಹೋರಾಡಲು ಸಹಾಯ ಮಾಡುತ್ತವೆ.', 'ರೋಗನಿರೋಧಕ ವ್ಯವಸ್ಥೆಯ ಭಾಗವಾಗಿರುವ ಬಿಳಿ ರಕ್ತಕಣಗಳನ್ನು ಈ ಪರೀಕ್ಷೆಯು ಅಳೆಯುತ್ತದೆ.'],
  },
  creatinine: {
    names: ['creatinine', 'serum creatinine'],
    en: ['Creatinine is a waste product that the kidneys remove from the blood.', 'This test measures a waste product your kidneys usually filter out.'],
    kn: ['ಕ್ರಿಯಾಟಿನಿನ್ ಒಂದು ತ್ಯಾಜ್ಯ ಪದಾರ್ಥ. ಮೂತ್ರಪಿಂಡಗಳು ಅದನ್ನು ರಕ್ತದಿಂದ ಹೊರಹಾಕುತ್ತವೆ.', 'ಮೂತ್ರಪಿಂಡಗಳು ಸಾಮಾನ್ಯವಾಗಿ ಶೋಧಿಸುವ ತ್ಯಾಜ್ಯ ಪದಾರ್ಥವನ್ನು ಈ ಪರೀಕ್ಷೆಯು ಅಳೆಯುತ್ತದೆ.'],
  },
  sodium: {
    names: ['serum sodium', 'sodium'],
    en: ['Sodium helps regulate the amount of fluid in the body.', 'This test measures sodium, a mineral that helps balance body fluids.'],
    kn: ['ಸೋಡಿಯಂ ದೇಹದಲ್ಲಿರುವ ದ್ರವದ ಪ್ರಮಾಣವನ್ನು ನಿಯಂತ್ರಿಸಲು ಸಹಾಯ ಮಾಡುತ್ತದೆ.', 'ದೇಹದ ದ್ರವಗಳ ಸಮತೋಲನಕ್ಕೆ ಸಹಾಯ ಮಾಡುವ ಸೋಡಿಯಂ ಎಂಬ ಖನಿಜವನ್ನು ಈ ಪರೀಕ್ಷೆಯು ಅಳೆಯುತ್ತದೆ.'],
  },
  potassium: {
    names: ['serum potassium', 'potassium'],
    en: ['Potassium is a mineral that helps nerves and muscles work.', 'This test measures potassium, which your nerves and muscles use.'],
    kn: ['ಪೊಟ್ಯಾಸಿಯಂ ನರಗಳು ಮತ್ತು ಸ್ನಾಯುಗಳು ಕೆಲಸ ಮಾಡಲು ಸಹಾಯ ಮಾಡುವ ಖನಿಜ.', 'ನರಗಳು ಮತ್ತು ಸ್ನಾಯುಗಳಿಗೆ ಬೇಕಾಗುವ ಪೊಟ್ಯಾಸಿಯಂ ಪ್ರಮಾಣವನ್ನು ಈ ಪರೀಕ್ಷೆಯು ಅಳೆಯುತ್ತದೆ.'],
  },
  cholesterol: {
    names: ['total cholesterol', 'cholesterol'],
    en: ['Cholesterol is a waxy substance carried in the blood.', 'This test measures the amount of cholesterol in the blood sample.'],
    kn: ['ಕೊಲೆಸ್ಟ್ರಾಲ್ ರಕ್ತದಲ್ಲಿ ಸಾಗುವ ಮೇಣದಂಥ ಪದಾರ್ಥ.', 'ರಕ್ತದ ಮಾದರಿಯಲ್ಲಿರುವ ಕೊಲೆಸ್ಟ್ರಾಲ್ ಪ್ರಮಾಣವನ್ನು ಈ ಪರೀಕ್ಷೆಯು ಅಳೆಯುತ್ತದೆ.'],
  },
};

const languageCopy = {
  en: {
    marker: 'Measurement recorded in your report.',
    unknown: 'This measurement or its reference interval needs review before it can be compared.',
    low: 'Below the reference interval recorded for this result.',
    high: 'Above the reference interval recorded for this result.',
    'in-range': 'Within the reference interval recorded for this result.',
    note: 'Results outside an interval can have different causes. Discuss your results with your doctor.',
    empty: 'There are no extracted measurements to explain yet.',
    range: (value) => 'Reference interval: ' + value + '.',
  },
  kn: {
    marker: 'ನಿಮ್ಮ ವರದಿಯಲ್ಲಿ ದಾಖಲಾದ ಮಾಪನ.',
    unknown: 'ಹೋಲಿಕೆ ಮಾಡುವ ಮೊದಲು ಈ ಮಾಪನವನ್ನು ಅಥವಾ ಅದರ ಉಲ್ಲೇಖ ವ್ಯಾಪ್ತಿಯನ್ನು ಪರಿಶೀಲಿಸಬೇಕು.',
    low: 'ದಾಖಲಿಸಿದ ಉಲ್ಲೇಖ ವ್ಯಾಪ್ತಿಗಿಂತ ಕಡಿಮೆ.',
    high: 'ದಾಖಲಿಸಿದ ಉಲ್ಲೇಖ ವ್ಯಾಪ್ತಿಗಿಂತ ಹೆಚ್ಚು.',
    'in-range': 'ದಾಖಲಿಸಿದ ಉಲ್ಲೇಖ ವ್ಯಾಪ್ತಿಯ ಒಳಗಿದೆ.',
    note: 'ಉಲ್ಲೇಖ ವ್ಯಾಪ್ತಿಯ ಹೊರಗಿನ ಫಲಿತಾಂಶಗಳಿಗೆ ಹಲವು ಕಾರಣಗಳಿರಬಹುದು. ನಿಮ್ಮ ಫಲಿತಾಂಶಗಳನ್ನು ವೈದ್ಯರೊಂದಿಗೆ ಚರ್ಚಿಸಿ.',
    empty: 'ವಿವರಿಸಲು ಇನ್ನೂ ಯಾವುದೇ ಮಾಪನಗಳು ಲಭ್ಯವಿಲ್ಲ.',
    range: (value) => 'ಉಲ್ಲೇಖ ವ್ಯಾಪ್ತಿ: ' + value + '.',
  },
};

function normalizeMeasurement(name) {
  const normalized = name.toLowerCase().normalize('NFKC').trim().replace(/\s+/g, ' ');
  return Object.entries(glossary).find(([, info]) => info.names.includes(normalized))?.[0];
}

async function pickPhrasing(metrics, language, { apiKey, model, request }) {
  if (!apiKey || !metrics.length || !/^gemini-[\da-z.-]+$/i.test(model)) return null;
  try {
    const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent';
    const response = await request(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': apiKey },
      signal: AbortSignal.timeout(7_000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: 'Choose the clearest phrase for a general reader with no medical training. Return one JSON integer (0 or 1) per entry in original order. The candidates are approved wording. Do not write or modify any text.' }] },
        contents: [{ parts: [{ text: JSON.stringify(metrics.map((metric) => ({
          state: metric.status, alternatives: glossary[metric.key][language],
        }))) }] }],
        generationConfig: { responseMimeType: 'application/json', responseSchema: { type: 'ARRAY', items: { type: 'INTEGER' } }, temperature: 0 },
      }),
    });
    if (!response.ok) return null;
    const body = await response.json();
    const raw = body?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof raw !== 'string' || raw.length > 1000) return null;
    const choices = JSON.parse(raw);
    if (Array.isArray(choices) && choices.length === metrics.length && choices.every((choice) => choice === 0 || choice === 1)) return choices;
  } catch {
    // Network, malformed replies, and API failures all preserve the local explanation.
  }
  return null;
}

export async function explainReport(results, language, options = {}) {
  language = language === 'kn' ? 'kn' : 'en';
  const copy = languageCopy[language];
  const annotated = results.slice(0, 200).map((row) => ({
    row,
    key: normalizeMeasurement(row.name),
    status: classifyResult(row),
  }));
  const known = annotated.filter((entry) => entry.key);
  const choices = await pickPhrasing(known, language, {
    apiKey: options.offline ? null : (options.apiKey ?? process.env.GEMINI_API_KEY),
    model: options.model ?? process.env.GEMINI_MODEL ?? 'gemini-2.5-flash',
    request: options.request ?? fetch,
  });
  let selected = 0;
  const rows = annotated.map(({ row, key, status }) => {
    const title = row.name + (Number.isFinite(row.value) ? ' · ' + row.value + (row.unit ? ' ' + row.unit : '') : '');
    const description = key ? glossary[key][language][choices?.[selected++] ?? 0] : copy.marker;
    let range = '';
    if (status !== 'unknown') {
      if (row.low != null && row.high != null) range = ' ' + copy.range(row.low + '–' + row.high);
      else range = ' ' + copy.range(row.high != null ? '≤ ' + row.high : '≥ ' + row.low);
    }
    return title + '\n' + description + ' ' + copy[status] + range;
  });
  const tally=Object.fromEntries(['high','low','in-range','unknown'].map(status=>[status,annotated.filter(entry=>entry.status===status).length]));
  const overview=language==='kn'
    ? `ಫಲಿತಾಂಶಗಳ ಸಾರಾಂಶ: ${tally.high} ಹೆಚ್ಚು, ${tally.low} ಕಡಿಮೆ, ${tally['in-range']} ಮಿತಿಯೊಳಗೆ, ${tally.unknown} ಪರಿಶೀಲನೆ ಅಗತ್ಯ.`
    : `Results at a glance: ${tally.high} above range, ${tally.low} below range, ${tally['in-range']} in range, ${tally.unknown} need review.`;
  return { source: choices ? 'gemini' : 'rule-based', text: [overview,...(rows.length ? rows : [copy.empty]), copy.note].join('\n\n') };
}
