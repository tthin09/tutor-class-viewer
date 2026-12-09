import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const localSecret = randomBytes(32).toString('hex');
const cookieName = 'admin_session';
const sessionDuration = 8 * 60 * 60 * 1000;

async function loadStudents() {
  if (process.env.STUDENTS_JSON) return JSON.parse(process.env.STUDENTS_JSON);
  return JSON.parse(await readFile(join(process.cwd(), 'data/students.json'), 'utf8'));
}

function signature(value) {
  return createHmac('sha256', process.env.ADMIN_SESSION_SECRET || localSecret).update(value).digest('hex');
}

function isAuthenticated(req) {
  const cookie = req.headers?.cookie || '';
  const token = cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
  if (!token) return false;
  const [expires, supplied] = token.split('.');
  if (!/^\d+$/.test(expires || '') || Number(expires) < Date.now() || !supplied) return false;
  const expected = Buffer.from(signature(expires));
  const actual = Buffer.from(supplied);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function setSessionCookie(res, value, maxAge) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${cookieName}=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secure}`);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const action = new URL(req.url, 'http://localhost').searchParams.get('action');
  if (req.method === 'POST' && action === 'login') {
    let body;
    try { body = typeof req.body === 'object' ? req.body : JSON.parse(req.body || '{}'); }
    catch { return res.status(400).json({ error: 'Invalid request' }); }
    const username = process.env.ADMIN_USERNAME || 'admin';
    const password = process.env.ADMIN_PASSWORD || '0000';
    if (body.username !== username || body.password !== password) {
      return res.status(401).json({ error: 'Sai tên đăng nhập hoặc mật khẩu.' });
    }
    const expires = String(Date.now() + sessionDuration);
    setSessionCookie(res, `${expires}.${signature(expires)}`, sessionDuration / 1000);
    return res.status(200).json({ ok: true });
  }

  if (req.method === 'POST' && action === 'logout') {
    setSessionCookie(res, '', 0);
    return res.status(200).json({ ok: true });
  }

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!isAuthenticated(req)) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const students = await loadStudents();
    return res.status(200).json({ students: students.map(({ studentID, name, calendarName }) => ({ studentID, name, calendarName })) });
  } catch {
    return res.status(500).json({ error: 'Could not load student schedules' });
  }
}
