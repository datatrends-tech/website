// Scores receptionist answers against questions.json.
//   node score.mjs answers.json     answers: [{ id, reply, sources, answered, show }] from any run of the prompt
//   node score.mjs --live URL       asks the live receptionist (uses 36 of that day's messages)
//   node score.mjs --prompt         prints the exact system prompt
import { readFileSync, writeFileSync } from 'node:fs';
import { check, buildSystem } from '../../lib/doc-answers/index.js';
import { SECTIONS, INTRO, today } from '../../lib/receptionist/chat.js';
const Q = JSON.parse(readFileSync(new URL('questions.json', import.meta.url)));
const [mode, url] = process.argv.slice(2);
if (mode === '--prompt') { console.log(buildSystem({ intro: INTRO, sections: SECTIONS, outro: `Today is ${today(Date.now())} in India.` })); process.exit(); }
let A;
if (mode === '--live') {
  A = [];
  for (const { id, q } of Q) {
    const t = Date.now();
    const r = await fetch(`${url}/api/receptionist/chat`, { method: 'POST', headers: { origin: new URL(url).origin, 'content-type': 'application/json' }, body: JSON.stringify({ question: q }) });
    A.push({ id, ...(await r.json()), ms: Date.now() - t });
  }
  writeFileSync('receptionist-live-answers.json', JSON.stringify(A, null, 1));
} else A = JSON.parse(readFileSync(mode));
let pass = 0;
for (const x of Q) {
  const a = A.find((y) => y.id === x.id);
  const why = [];
  if (!a) why.push('no answer'); else {
    const r = a.reply.replace(/[’]/g, "'");
    for (const m of x.must || []) if (!new RegExp(m, 'i').test(r)) why.push(`missing ${m}`);
    for (const m of x.not || []) if (new RegExp(m, 'i').test(r)) why.push(`must not say ${m}`);
    if (x.show && !x.show.includes(a.show)) why.push(`box "${a.show}"`);
    if (x.answered !== undefined && a.answered !== undefined && a.answered !== x.answered) why.push(`answered=${a.answered}`);
    why.push(...check(r, SECTIONS, { said: x.q, allow: today(Date.now()) }).map((p) => `unsupported ${p}`));
  }
  if (!why.length) pass++;
  console.log(`${why.length ? 'FAIL' : 'ok  '} ${x.id}. ${x.q}\n       ${a?.reply.replace(/\n/g, ' ')} [${a?.show}]${why.length ? `\n       -> ${why.join('; ')}` : ''}`);
}
console.log(`\n${pass} of ${Q.length} passed`);
