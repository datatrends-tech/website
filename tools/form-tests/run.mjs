// Form handler tests, no dependencies: node tools/form-tests/run.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const root = new URL('../../', import.meta.url);
const code = readFileSync(new URL('functions/_middleware.js', root), 'utf8');
const { onRequestPost } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));

async function post(fields, path = '/thanks') {
  const saved = [], mailed = [];
  const env = {
    FORMS: { put: async (k, v) => { saved.push([k, JSON.parse(v)]); } },
    MAILER: { fetch: async (u, o) => { mailed.push(JSON.parse(o.body)); return new Response('ok'); } },
  };
  const request = new Request('https://datatrends.tech' + path, {
    method: 'POST', body: new URLSearchParams(fields),
    headers: { origin: 'https://datatrends.tech', referer: 'https://datatrends.tech/' },
  });
  const res = await onRequestPost({ request, env, next: () => new Response('next', { status: 405 }) });
  return { res, saved, mailed, html: await res.text() };
}
const person = { 'form-name': 'enquiry', name: 'Ann Lee', email: 'ann@example.com', firm: 'Lee & Co, UK', interest: 'AI Accuracy Check', message: 'Our bot is at example.com/help', used: '40' };
const sent = (r) => { assert.equal(r.res.status, 303); assert.equal(r.mailed.length, 1); assert.ok(!r.saved[0][0].startsWith('held/')); };
const held = (r) => { assert.equal(r.res.status, 200); assert.equal(r.mailed.length, 0); assert.ok(r.saved[0][0].startsWith('held/')); assert.match(r.html, /Send my message/); };

const tests = {
  'normal enquiry goes straight through': async () => sent(await post(person)),
  'empty message goes through': async () => sent(await post({ ...person, message: '' })),
  'long message about price goes through': async () => sent(await post({ ...person, message: 'We run a 40-person accounting firm in Leeds and want a price for testing our client help bot in January.' })),
  '"enterprise" is not a price word': async () => sent(await post({ ...person, message: 'Enterprise help bot' })),
  'the two real spam messages are held': async () => {
    for (const message of ['Hola, quería saber tu precio..', 'Hi, I wanted to know your price.']) {
      const spam = { ...person, name: 'Roberthow', firm: 'FBI', message };
      held(await post(spam));
      const { used, ...noScript } = spam;
      held(await post(noScript));
    }
  },
  'too fast is held': async () => held(await post({ ...person, used: '1' })),
  'confirm click sends the same details and page': async () => {
    const { used, ...noScript } = { ...person, message: 'Quote "A" <b> & more\nline 2' };
    const first = await post(noScript);
    held(first);
    const un = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n));
    const again = Object.fromEntries([...first.html.matchAll(/<input type="hidden" name="([^"]*)" value="([^"]*)">/g)].map((m) => [un(m[1]), un(m[2])]));
    const second = await post({ ...again, confirm: 'yes' });
    sent(second);
    assert.equal(second.mailed[0].data.message, noScript.message);
    assert.equal(second.mailed[0].page, 'https://datatrends.tech/');
  },
  'foreign from-page is ignored': async () => {
    const r = await post({ ...person, confirm: 'yes', 'from-page': 'https://evil.example/' });
    assert.equal(r.mailed[0].page, 'https://datatrends.tech/');
  },
  'trap field: nothing saved or mailed': async () => {
    const r = await post({ ...person, 'bot-field': 'x' });
    assert.equal(r.res.status, 303); assert.equal(r.saved.length + r.mailed.length, 0);
  },
  'every form on the site is routed to the handler and loads form-check.js': async () => {
    const include = JSON.parse(readFileSync(new URL('site/_routes.json', root), 'utf8')).include;
    let n = 0;
    for (const f of readdirSync(new URL('site/', root)).filter((x) => x.endsWith('.html'))) {
      const html = readFileSync(new URL('site/' + f, root), 'utf8');
      for (const m of html.matchAll(/<form[^>]*method="POST"[^>]*action="([^"]*)"/g)) {
        n++;
        assert.ok(include.includes(m[1]), `${f}: ${m[1]} is not in _routes.json`);
        assert.ok(html.includes('form-check.js'), `${f} does not load form-check.js`);
      }
    }
    assert.ok(n >= 7);
  },
};
let bad = 0;
for (const [name, fn] of Object.entries(tests)) {
  try { await fn(); console.log('ok   ' + name); } catch (e) { bad++; console.log('FAIL ' + name + '\n     ' + e.message); }
}
process.exit(bad ? 1 : 0);
