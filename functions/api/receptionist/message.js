// POST { name, email, note } -> { ok } or { error }
import { alertKanthi, json, looksAutomated, person, readPost, useOne, LIMITS } from '../../../lib/receptionist/http.js';

export async function onRequestPost({ request, env }) {
  const { body, error } = await readPost(request);
  if (error) return error;
  const who = person(body);
  if (who.problem) return json({ error: who.problem }, 400);
  if (!who.note) return json({ error: 'note' }, 400);
  if (looksAutomated(body)) return json({ error: 'automated' }, 400);
  if (!env.FORMS) return json({ error: 'off' }, 503);
  if (await useOne(env.FORMS, request, env, 'form', LIMITS.formsPerDay, LIMITS.formsPerVisitor)) return json({ error: 'limit' }, 429);
  const { kept, mailed } = await alertKanthi(env, request, 'receptionist-message', `MESSAGE from ${who.name}`, { email: who.email, message: who.note, 'visitor time zone': who.zone });
  return kept || mailed ? json({ ok: true }) : json({ error: 'off' }, 503);
}
