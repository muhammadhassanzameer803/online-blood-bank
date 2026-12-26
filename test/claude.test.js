/** The Claude path, against a stand-in for the API, in its own process because the key is read at start. */
process.env.ANTHROPIC_API_KEY = 'test-key';
process.env.AI_DAILY_LIMIT = '4';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const seen = []; let next;
const fake = http.createServer((req, res) => {
  let body = ''; req.on('data', (d) => { body += d; }).on('end', () => {
    seen.push(JSON.parse(body));
    res.writeHead(next.status || 200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(next.status ? { type: 'error', error: { type: 'overloaded_error', message: 'busy' } }
      : { id: 'msg_1', type: 'message', role: 'assistant', model: 'x', stop_reason: next.stop || 'end_turn', content: [{ type: 'text', text: next.text }], usage: { input_tokens: 1, output_tokens: 1 } }));
  });
});
// Registered before the server's own start-up, which reads the address.
before(async () => {
  await new Promise((resolve) => fake.listen(0, '127.0.0.1', resolve));
  process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${fake.address().port}`;
});
const { person, day } = require('./support');
after(() => { fake.closeAllConnections(); fake.close(); });

test('uses Claude when it answers, checks what it says, and falls back when it does not', async () => {
  const a = await person();
  next = { text: JSON.stringify({ bloodGroup: 'B-', units: 99, patientName: null, hospital: ' Shifa ', city: 'Atlantis', urgency: 'Critical', neededBy: day(1) }) };
  let res = await a('POST', '/assistant/request', { text: 'B neg at shifa, call 0300 1234567' });
  assert.deepEqual(res.body, { bloodGroup: 'B-', units: null, patientName: null, hospital: 'Shifa', city: null, urgency: 'Critical', neededBy: day(1), ai: true });
  assert.ok(!JSON.stringify(seen[0]).includes('1234567'), 'phone numbers stay here');

  next = { text: 'About three months.' };
  res = await a('POST', '/assistant/ask', { question: 'How often?', history: [{ role: 'user', text: 'Hi' }, { role: 'assistant', text: 'Hello' }] });
  assert.deepEqual(res.body, { answer: 'About three months.', ai: true });
  assert.equal(seen[1].messages.length, 3);

  next = { status: 529 };
  res = await a('POST', '/assistant/ask', { question: 'How often can I donate?' });
  assert.equal(res.body.ai, false);
  assert.match(res.body.answer, /90 days/);

  next = { text: '', stop: 'refusal' };
  assert.equal((await a('POST', '/assistant/request', { text: 'O+ needed' })).body.bloodGroup, 'O+');

  next = { text: 'too many' };
  assert.equal((await a('POST', '/assistant/ask', { question: 'How often?' })).body.ai, false, 'the daily budget is respected');
  assert.equal(seen.length, 4);
});
