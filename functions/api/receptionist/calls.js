// GET -> { times: [ISO], minutes }   POST { at, name, email, note, zone } -> { ok } or { error }
import { book, freeTimes, indiaTime, CALLS } from '../../../lib/receptionist/calls.js';
import { alertKanthi, json, looksAutomated, person, readPost, useOne, LIMITS } from '../../../lib/receptionist/http.js';

export async function onRequestGet({ env }) {
  if (!env.FORMS) return json({ error: 'off' }, 503);
  return json({ times: await freeTimes(env.FORMS), minutes: CALLS.minutes });
}

export async function onRequestPost({ request, env }) {
  const { body, error } = await readPost(request);
  if (error) return error;
  if (!env.FORMS) return json({ error: 'off' }, 503);
  const who = person(body);
  if (who.problem) return json({ error: who.problem }, 400);
  if (looksAutomated(body)) return json({ error: 'automated' }, 400);
  if (await useOne(env.FORMS, request, env, 'form', LIMITS.formsPerDay, LIMITS.formsPerVisitor)) return json({ error: 'limit' }, 429);
  const at = String(body.at || '');
  const result = await book(env.FORMS, at, who);
  if (result !== 'ok') return json({ error: result }, 409);
  const end = new Date(Date.parse(at) + CALLS.minutes * 60000).toISOString();
  const stamp = (t) => t.replace(/[-:]|\.\d{3}/g, '');
  const invite = `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: `DataTrends call: ${who.name}`, dates: `${stamp(at)}/${stamp(end)}`, add: who.email, details: who.note })}`;
  const { mailed } = await alertKanthi(env, request, 'receptionist-call', `CALL BOOKED ${indiaTime(at)}: ${who.name}`, {
    email: who.email, call: `${indiaTime(at)}, ${CALLS.minutes} minutes`, 'visitor time zone': who.zone, about: who.note || '(nothing written)',
    'to do': `Send ${who.name} the meeting link. This opens a ready calendar invitation: ${invite}`,
  });
  return json({ ok: true, at, end, mailed });
}
