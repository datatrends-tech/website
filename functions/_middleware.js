// Cloudflare Pages: handles the site's forms (the same HTML still works on Netlify).
// Runs only for POST requests. A POST that carries a known "form-name" is checked, saved to the
// FORMS KV namespace (if bound) and sent by email through the MAILER service binding (if bound),
// then the visitor is sent to the form's thank-you page. Anything else passes through untouched.
// A post that looks automated is not dropped: the visitor sees a page with one "Send my message"
// button, and only that click emails it. Unconfirmed posts stay in KV under "held/" for 60 days.

const FORMS = {
  enquiry: {
    fields: { name: 200, email: 254, firm: 200, interest: 100, message: 5000 },
    required: ['name', 'email'],
    next: '/thanks',
  },
  'audit-waitlist': {
    fields: { email: 254, company: 200, chatbot: 500 },
    required: ['email'],
    next: '/audit-waitlist-thanks',
  },
  'chatbot-checklist': {
    fields: { email: 254, company: 200 },
    required: ['email'],
    next: '/chatbot-checklist-thanks',
  },
  'converter-waitlist': {
    fields: { email: 254, banks: 300, volume: 50 },
    required: ['email'],
    next: '/statement-converter-thanks',
  },
};

const EMAIL_RE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

const MIN_SECONDS = 3;

// "What is your price?" in the languages of the common price-question spam. Only used on short messages.
const PRICE_RE = /(?<!\p{L})(price|pricing|cost|precio|preis|prix|prezzo|preço|prijs|pris|cena|cenu|ceny|cijen|цен|цін|hinta|hind|kain|fiyat|preț|pret|τιμή|árat|árát|árai|價格|价格|価格|harga|giá)/iu;

// Returns why a post looks automated, or '' if it looks fine.
function suspicion(formName, data, entry) {
  const used = String(data.get('used') || '');
  if (!/^\d{1,9}$/.test(used)) return 'no sign of a person using the page';
  if (Number(used) < MIN_SECONDS) return `sent ${used}s after the page opened`;
  if (formName === 'enquiry' && entry.message && entry.message.length < 80 && PRICE_RE.test(entry.message)) return 'short price question';
  return '';
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Only keep a page address that is on this site.
function ownPage(value, url) {
  try {
    const u = new URL(value);
    return u.origin === new URL(url).origin ? u.href.slice(0, 300) : '';
  } catch {
    return '';
  }
}

function confirmPage(request, formName, entry, from) {
  const hidden = Object.entries({ 'form-name': formName, ...entry, 'from-page': from })
    .map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join('');
  const body = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>One last click: DataTrends.tech</title><link rel="stylesheet" href="/styles.css"></head><body><main class="wrap prose" style="padding:48px 0"><h1>One last click to send it</h1><p>We get a lot of automated messages, so please confirm that you are a person. Your message has not been sent yet.</p><form method="POST" style="margin:24px 0" action="${esc(new URL(request.url).pathname)}">${hidden}<button class="btn btn-primary" type="submit" name="confirm" value="yes">Send my message</button></form><p class="small">Or email <a href="mailto:hello@datatrends.tech">hello@datatrends.tech</a>.</p></main></body></html>`;
  return new Response(body, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}

function page(status, text) {
  const body = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>DataTrends.tech</title><link rel="stylesheet" href="/styles.css"><main class="wrap prose" style="padding:48px 0"><h1>${text}</h1><p><a class="btn" href="javascript:history.back()">Go back</a> or email <a href="mailto:hello@datatrends.tech">hello@datatrends.tech</a>.</p></main></html>`;
  return new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}

function see(url, next) {
  return new Response(null, { status: 303, headers: { location: new URL(next, url).toString(), 'cache-control': 'no-store' } });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const type = (request.headers.get('content-type') || '').toLowerCase();
  if (!type.startsWith('application/x-www-form-urlencoded') && !type.startsWith('multipart/form-data')) {
    return context.next();
  }
  const length = Number(request.headers.get('content-length') || 0);
  if (length > 20000) return page(413, 'That message is too long.');

  let data;
  try {
    data = await request.clone().formData();
  } catch {
    return context.next();
  }
  const formName = String(data.get('form-name') || '');
  const form = Object.prototype.hasOwnProperty.call(FORMS, formName) ? FORMS[formName] : null;
  if (!form) return context.next();

  // Same-site posts only (browsers send Origin on form posts).
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return page(403, 'This form only works on our own site.');

  // Honeypot: people never fill the hidden field, bots often do. Pretend it worked.
  if (String(data.get('bot-field') || '').trim()) return see(request.url, form.next);

  const entry = {};
  for (const [field, max] of Object.entries(form.fields)) {
    const value = data.get(field);
    if (typeof value !== 'string') continue;
    const clean = value.replace(/\r\n?/g, '\n').trim();
    if (clean.length > max) return page(400, `The ${field} field is too long.`);
    if (clean) entry[field] = clean;
  }
  for (const field of form.required) {
    if (!entry[field]) return page(400, `Please fill in the ${field} field.`);
  }
  if (entry.email && !EMAIL_RE.test(entry.email)) return page(400, 'Please check the email address.');

  const confirmed = data.get('confirm') === 'yes';
  const record = {
    form: formName,
    at: new Date().toISOString(),
    page: (confirmed && ownPage(data.get('from-page'), request.url)) || request.headers.get('referer') || '',
    country: (request.cf && request.cf.country) || '',
    data: entry,
  };

  const reason = confirmed ? '' : suspicion(formName, data, entry);
  if (reason) {
    if (env.FORMS) {
      try {
        const key = `held/${formName}/${record.at}-${crypto.randomUUID().slice(0, 8)}`;
        await env.FORMS.put(key, JSON.stringify({ ...record, reason }), { expirationTtl: 60 * 60 * 24 * 60 });
      } catch (e) {
        console.error('held form store failed', e);
      }
    }
    return confirmPage(request, formName, entry, record.page);
  }

  let kept = false;
  if (env.FORMS) {
    try {
      const key = `${formName}/${record.at}-${crypto.randomUUID().slice(0, 8)}`;
      await env.FORMS.put(key, JSON.stringify(record), { expirationTtl: 60 * 60 * 24 * 400 });
      kept = true;
    } catch (e) {
      console.error('form store failed', e);
    }
  }
  if (env.MAILER) {
    try {
      const r = await env.MAILER.fetch('https://mailer.internal/send', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(record),
      });
      if (r.ok) kept = true;
      else console.error('form mail failed', r.status, await r.text());
    } catch (e) {
      console.error('form mail failed', e);
    }
  }
  if (!kept) return page(503, 'Sorry, the form is not working right now.');
  return see(request.url, form.next);
}
