// node tools/receptionist-tests/run.mjs   (no network: the model is a stand-in)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { book, freeTimes, indiaTime, possible } from '../../lib/receptionist/calls.js';
import { reply, SECTIONS } from '../../lib/receptionist/chat.js';
import { onRequestPost as chat } from '../../functions/api/receptionist/chat.js';
import { onRequestGet as times, onRequestPost as bookCall } from '../../functions/api/receptionist/calls.js';
import { onRequestPost as message } from '../../functions/api/receptionist/message.js';
import { LIMITS } from '../../lib/receptionist/http.js';

const SITE = 'https://datatrends.tech';
function kv() {
  const m = new Map();
  return { m, get: async (k, o) => (m.has(k) ? (o?.type === 'json' ? JSON.parse(m.get(k)) : m.get(k)) : null), put: async (k, v) => { m.set(k, v); } };
}
function env(extra = {}) {
  const mailed = [];
  return { FORMS: kv(), MAILER: { fetch: async (u, o) => { mailed.push(JSON.parse(o.body)); return new Response('ok'); } }, mailed, ...extra };
}
const req = (path, body, headers = {}) => new Request(`${SITE}/api/receptionist/${path}`, { method: 'POST', body: JSON.stringify(body), headers: { origin: SITE, 'content-type': 'application/json', 'cf-connecting-ip': '1.2.3.4', ...headers } });
const ann = { name: 'Ann Lee', email: 'ann@example.com', note: 'Our bot', zone: 'Europe/London', website: '', used: 20 };
const FRI = Date.parse('2027-01-01T14:00:00Z');

const T = {
  'call times follow the rules': () => {
    const p = possible(FRI);
    assert.equal(p[0], '2027-01-02T12:00:00.000Z');
    for (const t of p) {
      const d = new Date(t);
      const min = d.getUTCHours() * 60 + d.getUTCMinutes();
      assert.ok(d.getUTCDay() !== 0 && min >= 720 && min + 30 <= 1080, t);
      assert.ok(Date.parse(t) - FRI >= 12 * 3600e3 && Date.parse(t) - FRI <= 14 * 86400e3);
    }
    assert.match(indiaTime('2027-01-04T12:00:00.000Z'), /Mon,? 4 Jan 2027.* 5:30 pm India time/i);
    assert.match(indiaTime('2027-01-04T17:30:00.000Z'), /11:00 pm/i);
  },
  'a time can be booked once and a day takes three calls': async () => {
    const k = kv();
    const at = (h) => `2027-01-04T${h}:00.000Z`;
    assert.equal(await book(k, at('12:00'), {}, FRI), 'ok');
    assert.equal(await book(k, at('12:00'), {}, FRI), 'taken');
    assert.ok(!(await freeTimes(k, FRI)).includes(at('12:00')));
    await book(k, at('13:00'), {}, FRI); await book(k, at('14:00'), {}, FRI);
    assert.equal(await book(k, at('15:00'), {}, FRI), 'taken');
    assert.ok(!(await freeTimes(k, FRI)).some((t) => t.startsWith('2027-01-04')));
  },
  'times outside the rules are refused': async () => {
    for (const t of ['2027-01-03T12:00:00.000Z', '2027-01-04T11:30:00.000Z', '2027-01-04T18:00:00.000Z', '2027-01-04T12:10:00.000Z', '2027-02-04T12:00:00.000Z', 'x']) assert.equal(await book(kv(), t, {}, FRI), 'invalid');
  },
  'booking alerts Kanthi, with India time': async () => {
    const e = env();
    const { times: free } = await (await times({ env: e })).json();
    const r = await (await bookCall({ request: req('calls', { ...ann, at: free[0] }), env: e })).json();
    assert.equal(r.ok, true); assert.equal(r.mailed, true); assert.equal(e.mailed.length, 1);
    assert.match(e.mailed[0].data.name, /^CALL BOOKED .*India time: Ann Lee$/); assert.equal(e.mailed[0].data.email, 'ann@example.com');
    const again = await bookCall({ request: req('calls', { ...ann, at: free[0] }), env: e });
    assert.equal(again.status, 409); assert.equal(e.mailed.length, 1);
  },
  'bad forms are refused and send nothing': async () => {
    const e = env();
    for (const [b, h, s] of [[{ ...ann, email: 'x' }, {}, 400], [{ ...ann, name: '' }, {}, 400], [{ ...ann, note: '' }, {}, 400], [{ ...ann, website: 'spam' }, {}, 400], [{ ...ann, used: 1 }, {}, 400], [ann, { origin: 'https://evil.example' }, 403], [ann, { 'content-type': 'text/plain' }, 415]]) assert.equal((await message({ request: req('message', b, h), env: e })).status, s);
    assert.equal(e.mailed.length, 0);
    assert.equal((await message({ request: req('message', ann), env: e })).status, 200);
    assert.equal(e.mailed.length, 1);
  },
  'one visitor can send only a few forms a day': async () => {
    const e = env();
    for (let i = 0; i < LIMITS.formsPerVisitor; i++) assert.equal((await message({ request: req('message', ann), env: e })).status, 200);
    assert.equal((await message({ request: req('message', ann), env: e })).status, 429);
  },
  'without a key the chat is off but forms still work': async () => {
    const r = await (await chat({ request: req('chat', { question: 'Hi' }), env: env() })).json();
    assert.equal(r.off, true); assert.equal(r.show, 'message');
  },
  'daily and per-visitor limits stop before any AI call, and no IP address is stored': async () => {
    const e = env({ ANTHROPIC_API_KEY: 'k', ANTHROPIC_BASE_URL: 'http://127.0.0.1:9' });
    const day = new Date().toISOString().slice(0, 10);
    e.FORMS.m.set(`receptionist/count/chat/${day}`, String(LIMITS.messagesPerDay));
    const r = await (await chat({ request: req('chat', { question: 'Hi' }), env: e })).json();
    assert.match(r.reply, /limit for today/);
    await message({ request: req('message', ann), env: e });
    assert.ok(![...e.FORMS.m].flat().some((x) => x.includes('1.2.3.4')));
  },
  'an invented price never reaches the visitor': async () => {
    const model = async () => ({ reply: 'The Snapshot is $1,200 for you.', sources: ['audit#3'], answered: true, show: 'none' });
    const r = await reply({ question: 'Discount?', history: [], model });
    assert.ok(!r.reply.includes('1,200')); assert.equal(r.show, 'message'); assert.deepEqual(r.problems, ['price 1200']);
  },
  'documents match the site and leave out the unlisted page': () => {
    const all = SECTIONS.map((s) => s.text).join('\n');
    for (const p of ['$1,500', '$990', '$3,500', '$750', '$8,000', '$6,000', '$99', '$195', '$350', '$295', '$950', '$1,950']) assert.ok(all.includes(p), p);
    assert.ok(!/Lead Catcher|Invoice Chaser|\{\{/.test(all));
    const page = readFileSync(new URL('../../site/chatbot-audit.html', import.meta.url), 'utf8');
    assert.ok(page.includes('$1,500') && page.includes('$990'));
  },
  'the converter page never loads the receptionist': () => assert.ok(!readFileSync(new URL('../../site/statement-converter.html', import.meta.url), 'utf8').includes('receptionist')),
};
let bad = 0;
for (const [n, f] of Object.entries(T)) { try { await f(); console.log('ok   ' + n); } catch (e) { bad++; console.log('FAIL ' + n + '\n     ' + e.message); } }
process.exit(bad ? 1 : 0);
