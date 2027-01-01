// Call times: 5:30 to 11:30 PM India time, Monday to Saturday, 30 minutes, at most 3 a day.
// India has no clock changes, so this is always 12:00 to 18:00 UTC on the same date.
const MIN = 60000;
const DAY = 86400000;
export const CALLS = { firstUtcMin: 12 * 60, lastUtcMin: 17 * 60 + 30, minutes: 30, perDay: 3, noticeMs: 12 * 60 * MIN, daysAhead: 14 };

const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
export const dayKey = (day) => `receptionist/calls/${day}`;

// Every time that follows the rules, before looking at what is taken.
export function possible(now = Date.now()) {
  const out = [];
  const start = Date.parse(`${dayOf(now)}T00:00:00Z`);
  for (let d = 0; d <= CALLS.daysAhead; d++) {
    const day = start + d * DAY;
    if (new Date(day).getUTCDay() === 0) continue;
    for (let m = CALLS.firstUtcMin; m <= CALLS.lastUtcMin; m += CALLS.minutes) {
      const t = day + m * MIN;
      if (t >= now + CALLS.noticeMs && t <= now + CALLS.daysAhead * DAY) out.push(new Date(t).toISOString());
    }
  }
  return out;
}

export async function booked(kv, day) {
  const list = await kv.get(dayKey(day), { type: 'json' });
  return Array.isArray(list) ? list : [];
}

export async function freeTimes(kv, now = Date.now()) {
  const all = possible(now);
  const days = [...new Set(all.map((t) => t.slice(0, 10)))];
  const taken = new Map(await Promise.all(days.map(async (d) => [d, await booked(kv, d)])));
  return all.filter((t) => {
    const b = taken.get(t.slice(0, 10));
    return b.length < CALLS.perDay && !b.some((x) => x.at === t);
  });
}

// Returns 'ok', 'taken' or 'invalid'. KV has no locks: two people booking within the same few
// seconds could both get through. Both still reach Kanthi by email, so neither is lost.
export async function book(kv, at, who, now = Date.now()) {
  if (!possible(now).includes(at)) return 'invalid';
  const day = at.slice(0, 10);
  const list = await booked(kv, day);
  if (list.length >= CALLS.perDay || list.some((x) => x.at === at)) return 'taken';
  list.push({ at, ...who });
  await kv.put(dayKey(day), JSON.stringify(list), { expirationTtl: 90 * 24 * 3600 });
  return 'ok';
}

export const indiaTime = (at) => `${new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(at))} India time`;
