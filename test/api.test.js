const { test } = require('node:test');
const assert = require('node:assert/strict');
const { db, client, person, need, day } = require('./support');
const { canGive, donorsFor } = require('../server/blood');

test('blood compatibility follows the red cell rules', () => {
  assert.deepEqual(donorsFor('O-'), ['O-']);
  assert.equal(donorsFor('AB+').length, 8);
  assert.deepEqual(donorsFor('A-').sort(), ['A-', 'O-']);
  assert.deepEqual(donorsFor('B+').sort(), ['B+', 'B-', 'O+', 'O-']);
  assert.equal(canGive('A+', 'A-'), false);
  assert.equal(canGive('AB-', 'A+'), false);
});

test('everything but sign-in needs an account, and other sites cannot write', async () => {
  for (const path of ['me', 'donors?group=A%2B', 'requests', 'chats', 'home', 'history', 'notifications', 'blocks', 'places']) {
    assert.equal((await client()('GET', `/${path}`)).status, 401, path);
  }
  const a = await person();
  assert.equal((await a('POST', '/notifications/read', {}, { 'sec-fetch-site': 'cross-site' })).status, 403);
});

test('accounts: hashed secrets, cookie for browsers, wrong password, limits, recovery, deletion', async () => {
  const a = await person({ email: 'Sara@X.pk' });
  const row = await db.one('SELECT password, recovery, lat FROM users WHERE id = $1', [a.id]);
  assert.ok(!row.password.includes('river') && !row.recovery.includes(a.recoveryCode));
  assert.equal(row.lat, 31.52, 'the stored position is rounded');
  const web = await client()('POST', '/login', { email: 'sara@x.pk', password: a.form.password }, { 'x-client': 'web' });
  assert.equal(web.body.token, undefined);
  assert.match(web.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
  assert.equal((await client()('POST', '/register', { ...a.form })).status, 409);
  assert.equal((await client()('POST', '/login', { email: 'sara@x.pk', password: 'nope' })).body.error, 'Wrong email or password.');

  assert.equal((await client()('POST', '/recover', { email: 'sara@x.pk', code: 'AAAA-AAAA-AAAA-AAAA', password: 'new-password-1' })).status, 401);
  const back = await client()('POST', '/recover', { email: 'sara@x.pk', code: a.recoveryCode.toLowerCase(), password: 'new-password-1' });
  assert.equal(back.status, 200);
  assert.equal((await a('GET', '/me')).status, 401, 'old sessions end');
  assert.equal((await client()('POST', '/recover', { email: 'sara@x.pk', code: a.recoveryCode, password: 'new-password-2' })).status, 401, 'a code works once');
  const again = client(back.body.token);
  assert.equal((await again('POST', '/me/delete', { currentPassword: 'wrong' })).status, 400);
  assert.equal((await again('POST', '/me/delete', { currentPassword: 'new-password-1' })).status, 200);
  assert.equal(await db.one('SELECT 1 FROM users WHERE id = $1', [a.id]), null);

  let last;
  for (let i = 0; i < 9; i += 1) last = await client()('POST', '/login', { email: 'target@x.pk', password: 'x' });
  assert.equal(last.status, 429);
});

test('bad input gives a readable 400', async () => {
  const a = await person();
  for (const extra of [{ units: 0 }, { units: 'x' }, { bloodGroup: 'C' }, { neededBy: day(-1) }, { neededBy: '2026-02-31' }, { lat: 'x' }, { lat: null }, { patientName: 7 }]) {
    const res = await a('POST', '/requests', need(extra));
    assert.equal(res.status, 400, JSON.stringify(extra));
    assert.ok(!/syntax|column/.test(res.body.error));
  }
  assert.equal((await a('GET', '/requests/abc')).status, 400);
});

test('donor search: compatible, near, ready, and private', async () => {
  const seeker = await person({ bloodGroup: 'A+', city: 'Quetta', lat: 30.18, lng: 66.99 });
  const near = { city: 'Quetta', lat: 30.2, lng: 67.01 };
  const good = await person({ ...near, name: 'Hina Qureshi' });
  const wrong = await person({ ...near, bloodGroup: 'B+' });
  const busy = await person({ ...near, available: false });
  const recent = await person({ ...near, lastDonation: day(-30) });
  const rested = await person({ ...near, lastDonation: day(-90) });
  const { body } = await seeker('GET', '/donors?group=A%2B&km=50');
  const ids = body.map((d) => d.id);
  assert.deepEqual([good, wrong, busy, recent, rested].map((p) => ids.includes(p.id)), [true, false, false, false, true]);
  const found = body.find((d) => d.id === good.id);
  assert.equal(found.name, 'Hina Q.');
  assert.ok(!('phone' in found) && !('email' in found));
  assert.equal((await seeker('GET', '/donors?group=A%2B&exact=1')).body.length, 0);
  assert.equal((await recent('GET', '/me')).body.canDonate, false);
});

test('full donation: request, offer, accept, chat, donate, history', async () => {
  const [owner, donor, other] = [await person({ bloodGroup: 'A+' }), await person(), await person({ bloodGroup: 'B+' })];
  const { id } = (await owner('POST', '/requests', need())).body;
  assert.ok((await donor('GET', '/notifications')).body.some((n) => n.link === `/request/${id}`), 'a near, suitable donor is told');
  assert.ok(!(await other('GET', '/notifications')).body.some((n) => n.link === `/request/${id}`));
  assert.ok((await donor('GET', '/home')).body.nearby.some((r) => r.id === id));

  let seen = (await donor('GET', `/requests/${id}`)).body;
  assert.equal(seen.exactPlace, false, 'a typed name is never shown as an exact place');
  assert.equal(seen.patientName, null);
  assert.equal(seen.ownerPhone, null);
  assert.equal((await other('POST', `/requests/${id}/offer`)).status, 400, 'an unsuitable group is refused');
  assert.equal((await owner('POST', `/requests/${id}/offer`)).status, 404);
  const offer = (await donor('POST', `/requests/${id}/offer`)).body;
  assert.equal((await donor('POST', `/requests/${id}/offer`)).status, 409);
  assert.equal((await owner('GET', `/requests/${id}`)).body.offers[0].phone, null);
  assert.equal((await donor('GET', `/chats/${offer.id}`)).status, 404, 'no chat before both agree');
  assert.equal((await donor('PATCH', `/offers/${offer.id}`, { action: 'accept' })).status, 409, 'nobody answers their own offer');
  assert.equal((await other('PATCH', `/offers/${offer.id}`, { action: 'accept' })).status, 404);
  assert.equal((await owner('PATCH', `/offers/${offer.id}`, { action: 'accept' })).status, 200);

  seen = (await donor('GET', `/requests/${id}`)).body;
  assert.equal(seen.patientName, 'Test Patient');
  assert.equal(seen.ownerPhone, owner.form.phone);
  assert.equal((await donor('POST', `/chats/${offer.id}`, { body: 'On my way' })).status, 201);
  assert.equal((await owner('GET', '/counts')).body.messages, 1);
  assert.equal((await other('GET', `/chats/${offer.id}`)).status, 404);
  assert.equal((await owner('GET', `/chats/${offer.id}`)).body.messages[0].body, 'On my way');
  assert.equal((await owner('GET', '/counts')).body.messages, 0);

  assert.equal((await donor('PATCH', `/offers/${offer.id}`, { action: 'donated' })).status, 409, 'a donor cannot confirm their own donation');
  assert.equal((await owner('PATCH', `/offers/${offer.id}`, { action: 'donated', units: 1 })).status, 200);
  assert.equal((await owner('GET', `/requests/${id}`)).body.status, 'Fulfilled');
  assert.equal((await donor('GET', '/history')).body.donated.length, 1);
  assert.equal((await owner('GET', '/history')).body.received.length, 1);
  assert.equal((await donor('GET', '/me')).body.canDonate, false, 'the rest period starts');
});

test('invitation, decline, withdraw and offer again, cancel', async () => {
  const [owner, donor, second] = [await person({ bloodGroup: 'A+' }), await person(), await person()];
  const { id } = (await owner('POST', '/requests', need({ units: 3 }))).body;
  const pinned = (await owner('POST', '/requests', need({ exactPlace: true }))).body;
  assert.equal((await owner('GET', `/requests/${pinned.id}`)).body.exactPlace, true);
  const invite = (await owner('POST', `/requests/${id}/invite`, { donorId: donor.id })).body;
  assert.equal((await owner('PATCH', `/offers/${invite.id}`, { action: 'accept' })).status, 409, 'only the invited donor answers');
  assert.equal((await donor('PATCH', `/offers/${invite.id}`, { action: 'decline' })).status, 200);
  assert.equal((await owner('POST', `/requests/${id}/invite`, { donorId: donor.id })).status, 409, 'a decline is respected');
  assert.equal((await donor('POST', `/requests/${id}/invite`, { donorId: second.id })).status, 404);

  const offer = (await second('POST', `/requests/${id}/offer`)).body;
  assert.equal((await second('PATCH', `/offers/${offer.id}`, { action: 'withdraw' })).status, 200);
  assert.equal((await second('POST', `/requests/${id}/offer`)).status, 201);
  assert.equal((await second('PATCH', `/requests/${id}/cancel`)).status, 409);
  assert.equal((await owner('PATCH', `/requests/${id}/cancel`)).status, 200);
  assert.equal((await second('GET', `/requests/${id}`)).body.myOffer.status, 'Withdrawn');
  assert.equal((await second('POST', `/requests/${id}/offer`)).status, 409);
});

test('blocking hides both people from each other and ends the chat', async () => {
  const [a, b] = [await person({ bloodGroup: 'A+' }), await person()];
  const { id } = (await a('POST', '/requests', need())).body;
  const offer = (await b('POST', `/requests/${id}/offer`)).body;
  await a('PATCH', `/offers/${offer.id}`, { action: 'accept' });
  await b('POST', `/chats/${offer.id}`, { body: 'hello' });
  assert.equal((await a('POST', `/blocks/${b.id}`)).status, 200);
  assert.equal((await b('POST', `/chats/${offer.id}`, { body: 'still there?' })).status, 409);
  assert.equal((await b('GET', `/chats/${offer.id}`)).body.phone, null);
  assert.equal((await b('GET', `/requests/${id}`)).status, 404);
  assert.ok(!(await a('GET', '/donors?group=A%2B')).body.some((d) => d.id === b.id));
  assert.equal((await b('GET', `/donors/${a.id}`)).status, 404);
  assert.equal((await a('DELETE', `/blocks/${b.id}`)).status, 200);
  assert.equal((await b('GET', `/requests/${id}`)).status, 200);
});

test('hospitals: tidied, looked up once per area, and limited per person', async () => {
  const real = globalThis.fetch;
  let lookups = 0;
  globalThis.fetch = (url, options) => {
    if (!String(url).includes('overpass')) return real(url, options);
    lookups += 1;
    return Promise.resolve(Response.json({ elements: [
      { type: 'node', id: 1, lat: 31.5, lon: 74.3, tags: { amenity: 'hospital', name: 'Mayo Hospital', phone: '042 111' } },
      { type: 'way', id: 2, center: { lat: 31.6, lon: 74.4 }, tags: { healthcare: 'blood_donation' } }, { type: 'way', id: 3, tags: {} }] }));
  };
  try {
    const a = await person();
    const { body } = await a('GET', '/places?lat=31.5204&lng=74.3587');
    assert.deepEqual(body.map((p) => [p.name, p.kind, p.lat]), [['Mayo Hospital', 'hospital', 31.5], ['Blood bank', 'bank', 31.6]]);
    for (let i = 0; i < 39; i += 1) await a('GET', '/places?lat=31.52&lng=74.36');
    assert.equal(lookups, 1);
    assert.equal((await a('GET', '/places')).status, 429);
  } finally { globalThis.fetch = real; }
});
