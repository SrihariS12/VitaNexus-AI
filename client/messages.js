import { getLanguage } from './i18n.js';

/*
 * Presentation-layer translation for the small, stable set of server and
 * transport messages that can reach the interface. Unknown messages are left
 * untouched rather than being machine-translated: a clinical record must never
 * be altered just to change its display language.
 */
const exact = {
  'Choose a demo role to continue.': 'ಮುಂದುವರಿಯಲು ಡೆಮೊ ಪಾತ್ರವನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
  'That demo role is unavailable.': 'ಆ ಡೆಮೊ ಪಾತ್ರ ಲಭ್ಯವಿಲ್ಲ.',
  'This role cannot perform that action.': 'ಈ ಪಾತ್ರಕ್ಕೆ ಆ ಕ್ರಿಯೆಯನ್ನು ಮಾಡಲು ಅನುಮತಿ ಇಲ್ಲ.',
  'Patient record is unavailable.': 'ರೋಗಿ ದಾಖಲೆ ಲಭ್ಯವಿಲ್ಲ.',
  'Report is unavailable.': 'ವರದಿ ಲಭ್ಯವಿಲ್ಲ.',
  'That record is unavailable.': 'ಆ ದಾಖಲೆ ಲಭ್ಯವಿಲ್ಲ.',
  'Document is unavailable.': 'ದಾಖಲೆ ಲಭ್ಯವಿಲ್ಲ.',
  'Choose a patient and a supported report file.': 'ರೋಗಿ ಮತ್ತು ಬೆಂಬಲಿತ ವರದಿ ಫೈಲ್ ಆಯ್ಕೆಮಾಡಿ.',
  'Reports must be 4 MB or smaller.': 'ವರದಿಗಳು 4 MB ಅಥವಾ ಕಡಿಮೆ ಇರಬೇಕು.',
  'This upload exceeds the size limit.': 'ಈ ಅಪ್‌ಲೋಡ್ ಗಾತ್ರ ಮಿತಿಯನ್ನು ಮೀರಿದೆ.',
  'The uploaded report is empty.': 'ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ವರದಿ ಖಾಲಿಯಾಗಿದೆ.',
  'Upload a report under 5 MB.': '5 MB ಗಿಂತ ಕಡಿಮೆ ವರದಿಯನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.',
  'Choose a valid PDF, JPG, PNG, or UTF-8 text report.': 'ಸರಿಯಾದ PDF, JPG, PNG ಅಥವಾ UTF-8 ಪಠ್ಯ ವರದಿಯನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
  'Save your text report using UTF-8 encoding.': 'ನಿಮ್ಮ ಪಠ್ಯ ವರದಿಯನ್ನು UTF-8 ಎನ್‌ಕೋಡಿಂಗ್‌ನಲ್ಲಿ ಉಳಿಸಿ.',
  'Could not extract text from this report.': 'ಈ ವರದಿಯಿಂದ ಪಠ್ಯವನ್ನು ಹೊರತೆಗೆಯಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.',
  'No readable text was found. Try a clearer image or a text-based report.': 'ಓದಬಹುದಾದ ಪಠ್ಯ ಸಿಗಲಿಲ್ಲ. ಸ್ಪಷ್ಟವಾದ ಚಿತ್ರ ಅಥವಾ ಪಠ್ಯ ಆಧಾರಿತ ವರದಿಯನ್ನು ಪ್ರಯತ್ನಿಸಿ.',
  'Review this report before exporting it.': 'ರಫ್ತು ಮಾಡುವ ಮೊದಲು ಈ ವರದಿಯನ್ನು ಪರಿಶೀಲಿಸಿ.',
  'Review this report before generating an explanation.': 'ವಿವರಣೆ ರಚಿಸುವ ಮೊದಲು ಈ ವರದಿಯನ್ನು ಪರಿಶೀಲಿಸಿ.',
  'This report was edited. Reopen it to explain the latest reviewed results.': 'ಈ ವರದಿ ಸಂಪಾದಿಸಲಾಗಿದೆ. ಇತ್ತೀಚಿನ ಪರಿಶೀಲಿಸಿದ ಫಲಿತಾಂಶಗಳನ್ನು ವಿವರಿಸಲು ಅದನ್ನು ಮತ್ತೆ ತೆರೆಯಿರಿ.',
  'This report changed during export. Download it again.': 'ರಫ್ತಿನ ಸಮಯದಲ್ಲಿ ಈ ವರದಿ ಬದಲಾಗಿದೆ. ಮತ್ತೆ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.',
  'A newer review was saved. Reopen the report to review that version.': 'ಹೊಸ ಪರಿಶೀಲನೆಯನ್ನು ಉಳಿಸಲಾಗಿದೆ. ಆ ಆವೃತ್ತಿಯನ್ನು ಪರಿಶೀಲಿಸಲು ವರದಿಯನ್ನು ಮತ್ತೆ ತೆರೆಯಿರಿ.',
  'Choose English or Kannada.': 'ಇಂಗ್ಲಿಷ್ ಅಥವಾ ಕನ್ನಡ ಆಯ್ಕೆಮಾಡಿ.',
  'Choose a future follow-up time.': 'ಭವಿಷ್ಯದ ಅನುಸರಣೆ ಸಮಯವನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
  'Choose a future appointment date and time.': 'ಭವಿಷ್ಯದ ಭೇಟಿ ದಿನಾಂಕ ಮತ್ತು ಸಮಯವನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
  'Choose the clinician receiving this alert.': 'ಈ ಎಚ್ಚರಿಕೆ ಸ್ವೀಕರಿಸುವ ವೈದ್ಯರನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
  'The assigned clinician must acknowledge the alert.': 'ನಿಗದಿತ ವೈದ್ಯರು ಎಚ್ಚರಿಕೆಯನ್ನು ಸ್ವೀಕರಿಸಬೇಕು.',
  'Record the clinical action or resolution note.': 'ವೈದ್ಯಕೀಯ ಕ್ರಮ ಅಥವಾ ಪರಿಹಾರ ಟಿಪ್ಪಣಿಯನ್ನು ದಾಖಲಿಸಿ.',
  'Enter a follow-up title and date.': 'ಅನುಸರಣೆ ಶೀರ್ಷಿಕೆ ಮತ್ತು ದಿನಾಂಕವನ್ನು ನಮೂದಿಸಿ.',
  'Complete the linked follow-up before resolving the alert.': 'ಎಚ್ಚರಿಕೆಯನ್ನು ಬಗೆಹರಿಸುವ ಮೊದಲು ಸಂಬಂಧಿತ ಅನುಸರಣೆಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ.',
  'Refresh the alert and complete its current step first.': 'ಎಚ್ಚರಿಕೆಯನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ ಮತ್ತು ಮೊದಲು ಅದರ ಪ್ರಸ್ತುತ ಹಂತವನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ.',
  'Choose a report for this patient.': 'ಈ ರೋಗಿಗೆ ವರದಿಯನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
  'Choose an active clinician assigned to this patient.': 'ಈ ರೋಗಿಗೆ ನಿಗದಿತ ಸಕ್ರಿಯ ವೈದ್ಯರನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
  'Choose a doctor or nurse.': 'ವೈದ್ಯರು ಅಥವಾ ದಾದಿಯನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
  'Choose the existing staff role.': 'ಇರುವ ಸಿಬ್ಬಂದಿ ಪಾತ್ರವನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
  'This task belongs to a different clinician.': 'ಈ ಕಾರ್ಯ ಬೇರೆ ವೈದ್ಯರಿಗೆ ಸೇರಿದೆ.',
  'This document was already approved. Generate a new draft to revise it.': 'ಈ ದಾಖಲೆ ಈಗಾಗಲೇ ಅನುಮೋದಿಸಲಾಗಿದೆ. ಪರಿಷ್ಕರಿಸಲು ಹೊಸ ಕರಡು ರಚಿಸಿ.',
  'Close this clinician’s assigned alerts and follow-ups first.': 'ಮೊದಲು ಈ ವೈದ್ಯರಿಗೆ ನಿಗದಿತ ಎಚ್ಚರಿಕೆಗಳು ಮತ್ತು ಅನುಸರಣೆಗಳನ್ನು ಮುಚ್ಚಿ.',
  'Lower bound must be at or below the upper bound.': 'ಕೆಳ ಮಿತಿ ಮೇಲ್ ಮಿತಿಗಿಂತ ಕಡಿಮೆ ಅಥವಾ ಸಮನಾಗಿರಬೇಕು.',
  'Check that threshold bounds are in the expected order.': 'ಮಿತಿ ಮೌಲ್ಯಗಳು ನಿರೀಕ್ಷಿತ ಕ್ರಮದಲ್ಲಿವೆಯೇ ಪರಿಶೀಲಿಸಿ.',
  'Enter all three custom readings.': 'ಮೂರೂ ಕಸ್ಟಮ್ ಮಾಪನಗಳನ್ನು ನಮೂದಿಸಿ.',
  'Send a JSON request.': 'JSON ವಿನಂತಿಯನ್ನು ಕಳುಹಿಸಿ.',
  'Send a valid JSON body.': 'ಸರಿಯಾದ JSON ದೇಹವನ್ನು ಕಳುಹಿಸಿ.',
  'Cross-site requests are disabled.': 'ಅಡ್ಡ-ಸೈಟ್ ವಿನಂತಿಗಳನ್ನು ನಿಷ್ಕ್ರಿಯಗೊಳಿಸಲಾಗಿದೆ.',
  'The request origin does not match this service.': 'ವಿನಂತಿಯ ಮೂಲ ಈ ಸೇವೆಗೆ ಹೊಂದಿಕೆಯಾಗುವುದಿಲ್ಲ.',
  'The server could not complete the request.': 'ಸರ್ವರ್ ವಿನಂತಿಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.',
  'This API route is unavailable.': 'ಈ API ಮಾರ್ಗ ಲಭ್ಯವಿಲ್ಲ.',
  'The VitaNexus service took too long to respond. Check its terminal and try again.': 'VitaNexus ಸೇವೆ ಪ್ರತಿಕ್ರಿಯಿಸಲು ತುಂಬಾ ಸಮಯ ತೆಗೆದುಕೊಂಡಿತು. ಅದರ ಟರ್ಮಿನಲ್ ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  'Cannot connect to VitaNexus. Keep the local server running, then try again.': 'VitaNexus ಗೆ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗುತ್ತಿಲ್ಲ. ಸ್ಥಳೀಯ ಸರ್ವರ್ ಚಾಲನೆಯಲ್ಲಿರಿಸಿ, ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  'This page could not read the VitaNexus service response. Refresh the app and try again.': 'ಈ ಪುಟಕ್ಕೆ VitaNexus ಸೇವಾ ಪ್ರತಿಕ್ರಿಯೆಯನ್ನು ಓದಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಅಪ್ಲಿಕೇಶನ್ ರಿಫ್ರೆಶ್ ಮಾಡಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
};

const patterns = [
  [/^The VitaNexus service returned HTTP (\d+)\.$/i, (match) => 'VitaNexus ಸೇವೆ HTTP ' + match[1] + ' ಹಿಂತಿರುಗಿಸಿತು.'],
  [/^Choose a future follow-up time\.$/i, () => exact['Choose a future follow-up time.']],
  [/^This upload exceeds the size limit\.$/i, () => exact['This upload exceeds the size limit.']],
];

export function localizeServerMessage(message) {
  if (getLanguage() !== 'kn' || typeof message !== 'string' || !message) return message;
  const clean = message.trim();
  if (exact[clean]) return exact[clean];
  for (const [pattern, build] of patterns) {
    const match = clean.match(pattern);
    if (match) return build(match);
  }
  return message;
}

// Translate known deterministic clinical detail sentences without touching
// user-entered notes or original report text.
export function localizeClinicalDetail(text, language) {
  if (language !== 'kn' || typeof text !== 'string' || !text) return text;
  return text
    .replace(/Demo score (\d+)\./g, 'ಡೆಮೊ ಸ್ಕೋರ್ $1.')
    .replace(/(\d+(?:\.\d+)?) bpm outside demo bounds ([\d.]+)–([\d.]+) bpm/g, '$1 bpm ಡೆಮೊ ಮಿತಿ $2–$3 bpm ಹೊರಗಿದೆ')
    .replace(/(\d+(?:\.\d+)?)% below demo threshold ([\d.]+)%/g, '$1% ಡೆಮೊ ಮಿತಿ $2% ಕ್ಕಿಂತ ಕಡಿಮೆ')
    .replace(/(\d+(?:\.\d+)?) °C at or above demo threshold ([\d.]+) °C/g, '$1 °C ಡೆಮೊ ಮಿತಿ $2 °C ಗಿಂತ ಹೆಚ್ಚು ಅಥವಾ ಸಮ')
    .replace(/SpO₂ fell from ([\d.]+)% to ([\d.]+)% within the demo trend window/g, 'ಡೆಮೊ ಪ್ರವೃತ್ತಿ ಅವಧಿಯಲ್ಲಿ SpO₂ $1% ರಿಂದ $2% ಕ್ಕೆ ಇಳಿದಿದೆ')
    .replace(/No synthetic reading arrived during the ([\d.]+)-second demonstration interval\./g, '$1 ಸೆಕೆಂಡ್ ಪ್ರದರ್ಶನ ಮಧ್ಯಂತರದಲ್ಲಿ ಯಾವುದೇ ಕಾಲ್ಪನಿಕ ಮಾಪನ ಬರಲಿಲ್ಲ.')
    .replace(/^Assigned to (.+)$/, '$1 ಗೆ ನಿಗದಿಪಡಿಸಲಾಗಿದೆ');
}
