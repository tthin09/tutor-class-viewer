import test from 'node:test';
import assert from 'node:assert/strict';
import handler from './admin.js';

function recorder() {
  return {
    statusCode: 200,
    headers: {},
    status(code) { this.statusCode = code; return this; },
    setHeader(name, value) { this.headers[name] = value; },
    json(body) { this.body = body; return this; },
  };
}

async function invoke(method, url, options = {}) {
  const res = recorder();
  await handler({ method, url, ...options }, res);
  return res;
}

test('admin schedules require a valid session', async () => {
  const res = await invoke('GET', '/api/admin');
  assert.equal(res.statusCode, 401);
});

test('admin login creates a session and returns only configured schedule links', async () => {
  const login = await invoke('POST', '/api/admin?action=login', {
    body: JSON.stringify({ username: 'admin', password: '0000' }),
  });
  assert.equal(login.statusCode, 200);
  const cookie = login.headers['Set-Cookie'].split(';')[0];
  const schedules = await invoke('GET', '/api/admin', { headers: { cookie } });
  assert.equal(schedules.statusCode, 200);
  assert.equal(schedules.body.students.length, 4);
  assert.equal('calendarId' in schedules.body.students[0], false);
});
