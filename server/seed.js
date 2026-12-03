export const demoUsers = {
  doctor: 'demo-doctor', nurse: 'demo-nurse', patient: 'demo-patient', admin: 'demo-admin',
};

export const patients = [
  ['VN-101', 'Asha Rao', 52, 'Observation', 'Fictional intake note: fatigue reported.'],
  ['VN-102', 'Dev Mehta', 64, 'General medicine', 'Fictional intake note: intermittent cough reported.'],
  ['VN-103', 'Meera Gowda', 38, 'Outpatient', 'No symptoms recorded.'],
  ['VN-104', 'Kiran Shetty', 46, 'General medicine', 'Fictional intake note: recent fever reported.'],
  ['VN-105', 'Leela Menon', 58, 'Outpatient', 'No symptoms recorded.'],
];

const labValues = [
  { test: 'Hemoglobin', value: 10.8, unit: 'g/dL', low: 12, high: 15.5 },
  { test: 'White Blood Cell Count', value: 7300, unit: 'cells/uL', low: 4000, high: 11000 },
  { test: 'Platelets', value: 233000, unit: 'cells/uL', low: 150000, high: 450000 },
];

export function seedDemo(db) {
  const time = Date.now();
  const hours = (value) => new Date(time + value * 3_600_000).toISOString();
  const addPatient = db.prepare('INSERT INTO patients(id,name,age,ward,symptoms,createdAt) VALUES (?,?,?,?,?,?)');
  for (const patient of patients) addPatient.run(...patient, hours(-144));
  const addUser = db.prepare('INSERT INTO users(id,name,role,patientId) VALUES (?,?,?,?)');
  addUser.run(demoUsers.doctor, 'Dr. Ananya Sen', 'doctor', null);
  addUser.run(demoUsers.nurse, 'Nurse Kavya Prasad', 'nurse', null);
  addUser.run(demoUsers.patient, patients[0][1], 'patient', patients[0][0]);
  addUser.run(demoUsers.admin, 'Demo Administrator', 'admin', null);
  const assign = db.prepare('INSERT INTO assignments VALUES (?,?)');
  const vital = db.prepare('INSERT INTO vitals VALUES (?,?,?,?,?,?,?,?)');
  const timeline = db.prepare('INSERT INTO events(patientId,actorId,type,details,source,createdAt,audience) VALUES (?,?,?,?,?,?,?)');
  patients.forEach(([patientId], index) => {
    assign.run(demoUsers.doctor, patientId);
    if (index < 3) assign.run(demoUsers.nurse, patientId);
    timeline.run(patientId, demoUsers.doctor, 'Registration', 'Synthetic patient registered', 'Demo seed', hours(-144), 'patient');
    const pulse = [79, 83, 77, 89, 85, 82, 88];
    pulse.forEach((value, readingIndex) => {
      const stamp = hours((readingIndex - 7) / 3);
      vital.run(`seed-${index}-${readingIndex}`, patientId, demoUsers.nurse,
        value + index * 3, Math.min(99, 96 + readingIndex % 3 - Math.floor(index / 2)), 36.5 + (readingIndex % 3) / 10, 'seed', stamp);
      timeline.run(patientId, demoUsers.nurse, 'Vital reading', 'Baseline reading recorded', 'Demo seed', stamp, 'staff');
    });
  });
  db.prepare(`INSERT INTO alerts(id,patientId,rule,title,severity,status,details,source,count,assigneeId,createdAt,updatedAt)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run('seed-alert', 'VN-102', 'vitals', 'Vital readings need review', 'watch', 'Assigned',
      'Historical synthetic entry recorded a pulse of 116 bpm, above the demonstration threshold of 114 bpm.',
      'seed', 1, demoUsers.doctor, hours(-2), hours(-1));
  timeline.run('VN-102', demoUsers.doctor, 'Alert assigned', 'Assigned to Dr. Ananya Sen', 'Demo seed', hours(-1), 'staff');
  const report = db.prepare(`INSERT INTO reports(id,patientId,authorId,title,fileName,mime,original,text,method,status,reviewedAt,reviewerId,createdAt)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const addResult = db.prepare('INSERT INTO results(reportId,name,value,unit,low,high,status,source,page) VALUES (?,?,?,?,?,?,?,?,1)');
  for (const [reportId, patientId, offset, status, shift] of [
    ['seed-lab-current', 'VN-101', -24, 'reviewed', 0], ['seed-lab-previous', 'VN-101', -96, 'reviewed', 1],
    ['seed-lab-pending', 'VN-103', -2, 'pending', 2],
  ]) {
    const rows = labValues.map((row, i) => ({ ...row, value: i ? row.value - shift * 150 : Number((row.value + shift).toFixed(1)) }));
    const lines = rows.map(({ test, value, unit, low, high }) => `${test} | ${value} | ${unit} | ${low} - ${high}`);
    const original = ['VitaNexus synthetic complete blood count', ...lines].join('\n');
    report.run(reportId, patientId, demoUsers.doctor, 'Complete blood count', 'synthetic-cbc.txt', 'text/plain',
      Buffer.from(original), original, 'text', status, status === 'reviewed' ? hours(offset + 1) : null,
      status === 'reviewed' ? demoUsers.doctor : null, hours(offset));
    rows.forEach(({ test, value, unit, low, high }, i) => addResult.run(reportId, test, value, unit, low, high,
      value < low ? 'low' : value > high ? 'high' : 'in-range', lines[i]));
    timeline.run(patientId, demoUsers.doctor, 'Report uploaded', 'Complete blood count', 'Demo seed', hours(offset), 'staff');
    if (status === 'reviewed') timeline.run(patientId, demoUsers.doctor, 'Report reviewed', 'Complete blood count available', 'Demo seed', hours(offset + 1), 'patient');
  }
  db.prepare('INSERT INTO notes VALUES (?,?,?,?,?)').run('seed-note','VN-101',demoUsers.doctor,'Synthetic care note: reviewed the baseline sample report and scheduled a discussion.',hours(-20));
  timeline.run('VN-101', demoUsers.doctor, 'Clinical note', 'Reviewed the baseline sample report and scheduled a discussion.', 'Demo seed', hours(-20), 'staff');
  db.prepare(`INSERT INTO tasks(id,patientId,reportId,assigneeId,creatorId,title,dueAt,createdAt)
    VALUES (?,?,?,?,?,?,?,?)`).run('seed-task','VN-101','seed-lab-current',demoUsers.nurse,demoUsers.doctor,'Confirm follow-up availability',hours(6),hours(-20));
  db.prepare(`INSERT INTO appointments(id,patientId,creatorId,title,scheduledAt,location,createdAt)
    VALUES (?,?,?,?,?,?,?)`).run('seed-appointment','VN-101',demoUsers.doctor,'Report follow-up',hours(30),'SNR District Hospital, Kolar',hours(-10));
  timeline.run('VN-101', demoUsers.doctor, 'Appointment scheduled', 'Report follow-up', 'Demo seed', hours(-10), 'patient');
}

export function resetDemo(db) {
  db.exec('DELETE FROM simulator; DELETE FROM events; DELETE FROM documents; DELETE FROM notes; DELETE FROM appointments; DELETE FROM tasks; DELETE FROM alerts; DELETE FROM results; DELETE FROM reports; DELETE FROM vitals; DELETE FROM assignments; DELETE FROM sessions; DELETE FROM users; DELETE FROM patients; DELETE FROM config;');
  seedDemo(db);
  db.prepare('INSERT INTO config VALUES (?,?)').run('seeded', '1');
}
