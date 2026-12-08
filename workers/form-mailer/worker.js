// Cloudflare Worker "form-mailer": emails each website form entry to one verified address.
// Called only by the Pages project through a service binding (no public route is needed).
// Bindings this Worker needs (set in the dashboard):
//   EMAIL  - Email Service "send email" binding (Free plan: verified destination addresses only)
//   TO     - text variable: the verified address that receives the alerts
//   FROM   - text variable: a sender on the onboarded domain, e.g. forms@datatrends.tech

const LABELS = {
  enquiry: 'Website enquiry',
  'converter-waitlist': 'Converter waitlist sign-up',
};

export default {
  async fetch(request, env) {
    if (request.method !== 'POST') return new Response('Not found', { status: 404 });
    let record;
    try {
      record = await request.json();
    } catch {
      return new Response('Bad request', { status: 400 });
    }
    const data = record && typeof record.data === 'object' ? record.data : {};
    const label = LABELS[record.form] || 'Website form';
    const who = data.name || data.email || 'someone';
    const lines = Object.entries(data).map(([k, v]) => `${k}: ${String(v)}`);
    lines.push('', `Sent: ${record.at}`, `Page: ${record.page}`, `Country: ${record.country}`);
    const msg = {
      from: env.FROM,
      to: env.TO,
      subject: `${label}: ${String(who).replace(/\s+/g, ' ').slice(0, 80)}`,
      text: lines.join('\n'),
    };
    if (data.email) msg.replyTo = data.email;
    await env.EMAIL.send(msg);
    return new Response('ok');
  },
};
