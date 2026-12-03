export const defaultRules = {
  hrLow: 55, hrHigh: 114, spo2Low: 93, spo2HighPriority: 89,
  tempHigh: 38.1, tempHighPriority: 39.2, spo2Drop: 4, trendMinutes: 30,
};

export const stages = ['Detected','Assigned','Acknowledged','Reviewed','Follow-up scheduled','Resolved'];

export function evaluateWarning(reading, previous, config = defaultRules) {
  const triggers = [];
  if (reading.hr < config.hrLow || reading.hr > config.hrHigh) {
    triggers.push({ title: 'Heart rate', text: `${reading.hr} bpm outside demo bounds ${config.hrLow}–${config.hrHigh} bpm`, points: 1 });
  }
  if (reading.spo2 < config.spo2Low) {
    triggers.push({ title: 'Oxygen saturation', text: `${reading.spo2}% below demo threshold ${config.spo2Low}%`, points: reading.spo2 < config.spo2HighPriority ? 3 : 1 });
  }
  if (reading.temp >= config.tempHigh) {
    triggers.push({ title: 'Temperature', text: `${reading.temp} °C at or above demo threshold ${config.tempHigh} °C`, points: reading.temp >= config.tempHighPriority ? 3 : 1 });
  }
  const gap = previous && Date.parse(reading.recordedAt) - Date.parse(previous.recordedAt);
  if (gap > 0 && gap <= config.trendMinutes * 60_000 && previous.source === reading.source &&
      previous.spo2 - reading.spo2 >= config.spo2Drop) {
    triggers.push({ title: 'SpO₂ trend', text: `SpO₂ fell from ${previous.spo2}% to ${reading.spo2}% within the demo trend window`, points: 1 });
  }
  const score = triggers.reduce((sum, trigger) => sum + trigger.points, 0);
  return { score, severity: score >= 3 ? 'high' : 'watch', triggers };
}

export function nextStage(status) {
  const index = stages.indexOf(status);
  return index < 0 ? undefined : stages[index + 1];
}
