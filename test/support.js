/** Runs the real API on an embedded PostgreSQL. Each test file gets its own process and database. */
process.env.DATABASE_URL = '';
process.env.NODE_ENV = 'test';
const { before, after } = require('node:test');
const assert = require('node:assert/strict');
const db = require('../server/db');

let server; let base;
before(async () => {
  await db.init();
  server = require('../server/app')().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => { server.closeAllConnections(); server.close(); await db.close(); });

const client = (token) => async (method, path, body, headers = {}) => {
  const res = await fetch(base + path, {
    method, body: body && JSON.stringify(body),
    headers: { 'x-client': 'app', ...(token && { authorization: `Bearer ${token}` }), ...(body && { 'content-type': 'application/json' }), ...headers }
  });
  return { status: res.status, headers: res.headers, body: await res.json() };
};
let n = 0;
/** Signs up a person and returns their client. */
async function person(extra = {}) {
  n += 1;
  const form = { name: `Person Number${n}`, email: `p${n}@x.pk`, password: 'river-stone-42', bloodGroup: 'O-', phone: `0300 000 ${1000 + n}`, city: 'Lahore', lat: 31.5204, lng: 74.3587, ...extra };
  const res = await client()('POST', '/register', form);
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const call = client(res.body.token);
  return Object.assign(call, { form, recoveryCode: res.body.recoveryCode, id: (await call('GET', '/me')).body.id });
}
const day = require('../server/validate').day;
const need = (extra = {}) => ({ patientName: 'Test Patient', bloodGroup: 'A+', units: 1, hospital: 'Mayo Hospital', city: 'Lahore', lat: 31.57, lng: 74.31, urgency: 'Urgent', neededBy: day(2), ...extra });

module.exports = { db, client, person, need, day };
