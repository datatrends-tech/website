// Shared by the three receptionist endpoints: request checks, daily limits, alert emails.
export const LIMITS = { messagesPerDay: 150, messagesPerVisitor: 40, formsPerVisitor: 3, formsPerDay: 30, questionChars: 600, history: 8 };

export const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

// Reads a JSON POST that comes from our own pages. Returns { body } or { error: Response }.
export async function readPost(request) {
  const origin = request.headers.get('origin');
  if (origin !== new URL(request.url).origin) return { error: json({ error: 'origin' }, 403) };
  if (!(request.headers.get('content-type') || '').toLowerCase().startsWith('application/json')) return { error: json({ error: 'type' }, 415) };
  const raw = await request.text();
  if (raw.length > 20000) return { error: json({ error: 'size' }, 413) };
  try {
    const body = JSON.parse(raw);
    if (body && typeof body === 'object' && !Array.isArray(body)) return { body };
  } catch { /* falls through */ }
  return { error: json({ error: 'json' }, 400) };
}

// The visitor's IP address is never stored: only a one-way code that changes every day, deleted after a day.
async function visitorCode(request, env, day) {
  const text = `${day}|${env.ANTHROPIC_API_KEY || ''}|${request.headers.get('cf-connecting-ip') || 'none'}`;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].slice(0, 10).map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Counts one use against the day's total and this visitor's share. Returns '', 'day' or 'visitor'.
// KV counters can lag a little when messages arrive at the same moment, so the hard stop on money is
// the monthly spend limit on the API key's workspace in the Claude Console.
export async function useOne(kv, request, env, kind, perDay, perVisitor, now = Date.now()) {
  const day = new Date(now).toISOString().slice(0, 10);
  const total = `receptionist/count/${kind}/${day}`;
  const mine = `${total}/${await visitorCode(request, env, day)}`;
  const [a, b] = await Promise.all([kv.get(total), kv.get(mine)]);
  if (Number(a || 0) >= perDay) return 'day';
  if (Number(b || 0) >= perVisitor) return 'visitor';
  const put = (key, n) => kv.put(key, String(n), { expirationTtl: 172800 });
  const results = await Promise.allSettled([put(total, Number(a || 0) + 1), put(mine, Number(b || 0) + 1)]);
  // One key takes one write a second. If both counters failed, stop rather than run uncounted.
  return results.every((r) => r.status === 'rejected') ? 'day' : '';
}

const EMAIL_RE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;
export function person(body) {
  const clean = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
  const name = clean(body.name, 120);
  const email = clean(body.email, 254);
  const note = typeof body.note === 'string' ? body.note.replace(/\r\n?/g, '\n').trim().slice(0, 2000) : '';
  const zone = clean(body.zone, 60);
  if (!name) return { problem: 'name' };
  if (!EMAIL_RE.test(email)) return { problem: 'email' };
  return { name, email, note, zone };
}
// People never fill the hidden field, and nobody fills a form in under 3 seconds.
export const looksAutomated = (body) => Boolean(body.website) || !(Number(body.used) >= 3);

// Keeps a copy and emails Kanthi through the same mailer as the site's forms.
// The mailer puts data.name in the subject line, so the headline goes there.
export async function alertKanthi(env, request, form, headline, data) {
  const record = { form, at: new Date().toISOString(), page: (request.headers.get('referer') || '').slice(0, 300), country: (request.cf && request.cf.country) || '', data: { name: headline, ...data } };
  let kept = false;
  let mailed = false;
  try {
    await env.FORMS.put(`${form}/${record.at}-${crypto.randomUUID().slice(0, 8)}`, JSON.stringify(record), { expirationTtl: 400 * 24 * 3600 });
    kept = true;
  } catch (e) { console.error('receptionist store failed', e); }
  if (env.MAILER) {
    try {
      const r = await env.MAILER.fetch('https://mailer.internal/send', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(record) });
      if (r.ok) mailed = true; else console.error('receptionist mail failed', r.status);
    } catch (e) { console.error('receptionist mail failed', e); }
  }
  return { kept, mailed };
}
