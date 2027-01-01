// node lib/doc-answers/test.mjs
import assert from 'node:assert/strict';
import { parseDocs, pick, check, answer, buildSystem } from './index.js';
const S = parseDocs([
  { id: 'fees', title: 'Fees', url: '/fees', text: 'Intro text.\n\n## Tax return\nA personal return costs $1,250. Ready in 7 working days.\n\n## Late papers\nPapers after 31 January add a 15% fee. Email help@firm.example or see https://firm.example/late/.' },
  { id: 'hours', title: 'Hours', text: '## Opening\nOpen Monday to Friday, 9:30 to 17:00.' },
]);
const say = (...outs) => { const seen = []; const f = async (r) => { seen.push(r); return outs[Math.min(seen.length, outs.length) - 1]; }; f.seen = seen; return f; };
const T = {
  'sections get ids, headings and links': () => { assert.deepEqual(S.map((s) => s.id), ['fees#1', 'fees#2', 'fees#3', 'hours#1']); assert.equal(S[1].heading, 'Tax return'); assert.equal(S[1].url, '/fees'); },
  'search finds the right section when space is short': () => { assert.equal(pick('When are you open on Friday?', S, 150)[0].id, 'hours#1'); assert.equal(pick('cost of a tax return', S, 150)[0].id, 'fees#2'); },
  'everything is kept when it fits': () => assert.equal(pick('x', S, 1e5).length, 4),
  'right figures pass, however written': () => assert.deepEqual(check('It is $1250, ready in 7 working days. 15% more after 31 January. We open at 9:30. help@firm.example, https://firm.example/late', S), []),
  'invented price, percentage, number, email, link fail': () => {
    assert.deepEqual(check('It is $1,300.', S), ['price 1300']);
    assert.deepEqual(check('We add 20%.', S), ['percentage 20']);
    assert.deepEqual(check('Ready in 5 days.', S), ['number 5']);
    assert.deepEqual(check('Write to info@firm.example', S), ['email info@firm.example']);
    assert.deepEqual(check('See www.other.example.', S), ['link other.example']);
  },
  'a price the person made up is not accepted, a plain number is': () => {
    assert.deepEqual(check('Yes, it is $500.', S, { said: 'Is it $500?' }), ['price 500']);
    assert.deepEqual(check('For your 12 staff, yes.', S, { said: 'we have 12 staff' }), []);
  },
  'a plain number in the documents does not pass as a price': () => assert.deepEqual(check('It costs $31.', S), ['price 31']),
  'numbered lists are fine': () => assert.deepEqual(check('1. Send papers\n2. Wait\n3. Sign', S), []),
  'good answer goes through with its source': async () => { const r = await answer({ question: 'Price?', sections: S, model: say({ reply: '$1,250.', sources: ['fees#2', 'nope'], answered: true }) }); assert.equal(r.sources.length, 1); assert.equal(r.answered, true); },
  'bad draft is retried once': async () => { const m = say({ reply: '$99.', sources: [], answered: true }, { reply: '$1,250.', sources: ['fees#2'], answered: true }); const r = await answer({ question: 'Price?', sections: S, model: m }); assert.equal(r.reply, '$1,250.'); assert.equal(m.seen.length, 2); assert.match(m.seen[1].messages.at(-1).content, /price 99/); },
  'two bad drafts give the fallback': async () => { const r = await answer({ question: 'Price?', sections: S, fallback: 'Not sure.', model: say({ reply: '$99.', sources: [], answered: true }) }); assert.equal(r.reply, 'Not sure.'); assert.equal(r.answered, false); },
  'refusal or broken output gives the fallback': async () => { assert.equal((await answer({ question: 'x', sections: S, model: say(null) })).answered, false); },
  'prompt holds rules and documents': () => assert.match(buildSystem({ intro: 'Hi', sections: S }), /never guess[\s\S]*fees#2[\s\S]*\$1,250/),
};
let bad = 0;
for (const [n, f] of Object.entries(T)) { try { await f(); console.log('ok   ' + n); } catch (e) { bad++; console.log('FAIL ' + n + '\n     ' + e.message); } }
process.exit(bad ? 1 : 0);
