# form-mailer (Cloudflare Worker)

Emails each website form entry to one verified address. The Pages project calls it through a
service binding named `MAILER`; it has no public route.

Set up after datatrends.tech is on Cloudflare DNS:

1. Email Service > Email Sending: onboard datatrends.tech. This adds records on `cf-bounce` and
   DKIM subdomains only; it does not touch the root MX records that Microsoft 365 uses.
2. Email Routing > Destination addresses: add and verify the address that should receive alerts.
3. Create a Worker named `form-mailer`, paste `worker.js`, and add:
   - binding `EMAIL` (Send email)
   - text variables `TO` (the verified address) and `FROM` (for example `forms@datatrends.tech`)
4. Pages project `datatrends` > Settings > Bindings: add a Service binding `MAILER` -> `form-mailer`,
   and a KV namespace binding `FORMS` (a backup copy of every entry, kept 400 days).

Until then the site's forms keep working on Netlify. On Cloudflare, entries are saved to `FORMS`
as soon as that binding exists.
