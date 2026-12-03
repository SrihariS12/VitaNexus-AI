import { createHash, randomBytes } from 'node:crypto';
import { demoUsers } from './seed.js';

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const hash = (token) => createHash('sha256').update(token).digest('hex');
const cookieName = 'vita_session';
const maxAge = 8 * 60 * 60;

function readToken(req) {
  return req.headers.cookie?.split(';').map(part => part.trim())
    .find(part => part.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
}

export function getUser(db, req) {
  const token = readToken(req);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  return db.prepare(`SELECT u.id,u.name,u.role,u.patientId,u.language FROM sessions s JOIN users u ON s.userId = u.id
    WHERE s.tokenHash = ? AND s.expiresAt > ? AND u.active = 1`).get(hash(token), new Date().toISOString()) ?? null;
}

export function requireUser(db, req) {
  const user = getUser(db, req);
  if (!user) throw new HttpError(401, 'Choose a demo role to continue.');
  return user;
}

export function login(db, req, res, role) {
  const userId = Object.hasOwn(demoUsers, role) ? demoUsers[role] : null;
  const user = userId && db.prepare('SELECT id,name,role,patientId,language FROM users WHERE id = ? AND active = 1').get(userId);
  if (!user) throw new HttpError(400, 'That demo role is unavailable.');
  const token = randomBytes(32).toString('hex');
  const previous = readToken(req);
  if (previous) db.prepare('DELETE FROM sessions WHERE tokenHash = ?').run(hash(previous));
  db.prepare('DELETE FROM sessions WHERE expiresAt <= ?').run(new Date().toISOString());
  db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(hash(token),user.id,new Date(Date.now()+maxAge*1000).toISOString());
  setCookie(req,res,token,maxAge);
  return user;
}

export function logout(db, req, res) {
  const token = readToken(req);
  if (token) db.prepare('DELETE FROM sessions WHERE tokenHash = ?').run(hash(token));
  setCookie(req,res,'',0);
}

function setCookie(req,res,token,age) {
  const secure = req.socket.encrypted || process.env.VITA_SECURE_COOKIE === '1';
  res.setHeader('Set-Cookie', `${cookieName}=${token}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`);
}

export function requireRole(user, ...roles) {
  if (!roles.includes(user.role)) throw new HttpError(403, 'This role cannot perform that action.');
}

export function requirePatient(db, user, patientId) {
  const patient = db.prepare('SELECT * FROM patients WHERE id = ? AND active = 1').get(patientId);
  if (!patient) throw new HttpError(404, 'Patient record is unavailable.');
  const allowed = user.role === 'patient' ? user.patientId === patientId :
    ['doctor','nurse'].includes(user.role) && db.prepare('SELECT 1 FROM assignments WHERE userId = ? AND patientId = ?').get(user.id, patientId);
  if (!allowed) throw new HttpError(404, 'Patient record is unavailable.');
  return patient;
}

export function assignedStaff(db, userId, patientId) {
  const user = db.prepare(`SELECT u.id,u.name,u.role FROM users u JOIN assignments a ON a.userId = u.id
    WHERE u.id = ? AND a.patientId = ? AND u.active = 1 AND u.role IN ('doctor','nurse')`).get(userId,patientId);
  if (!user) throw new HttpError(400, 'Choose an active clinician assigned to this patient.');
  return user;
}

export function requireReport(db,user,reportId) {
  const report = db.prepare('SELECT * FROM reports WHERE id = ?').get(reportId);
  if (!report) throw new HttpError(404, 'Report is unavailable.');
  requirePatient(db,user,report.patientId);
  if (user.role === 'patient' && report.status !== 'reviewed') throw new HttpError(404, 'Report is unavailable.');
  return report;
}
