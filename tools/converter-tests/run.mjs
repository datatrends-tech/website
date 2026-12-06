// Test the converter on the synthetic statements: node run.mjs DIR
import fs from 'fs';
import path from 'path';
import * as pdfjs from '../../site/converter/pdfjs/pdf.min.mjs';
import { extractPages } from '../../site/converter/extract.js';
import { parseStatement, runChecks } from '../../site/converter/parse.js';
import { buildReport } from '../../site/converter/feedback.js';

pdfjs.GlobalWorkerOptions.workerSrc = new URL('../../site/converter/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
const dir = process.argv[2] || 'out';
const only = process.argv[3];
let failures = 0;
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
  const name = f.replace('.json', '');
  if (only && name !== only) continue;
  const truth = JSON.parse(fs.readFileSync(path.join(dir, f)));
  const data = new Uint8Array(fs.readFileSync(path.join(dir, name + '.pdf')));
  const pages = await extractPages(pdfjs, data, {});
  const textItems = pages.reduce((s, p) => s + p.items.length, 0);
  if (truth.scanned) {
    const ok = textItems < 5;
    console.log((ok ? 'PASS ' : 'FAIL ') + name + ': text items ' + textItems + ' (scanned, should be ~0)');
    if (!ok) failures++;
    continue;
  }
  const res = parseStatement(pages, { today: '2026-12-05' });
  const chk = runChecks(res);
  const errs = [];
  if (res.rows.length !== truth.rows.length) errs.push(`rows ${res.rows.length} vs ${truth.rows.length}`);
  const n = Math.min(res.rows.length, truth.rows.length);
  let cellErr = 0;
  for (let i = 0; i < n; i++) {
    const a = res.rows[i], t = truth.rows[i];
    const bad = [];
    if (a.date !== t.date) bad.push('date ' + a.date + '/' + t.date);
    if ((a.out || null) !== (t.out || null)) bad.push('out ' + a.out + '/' + t.out);
    if ((a.in || null) !== (t.in || null)) bad.push('in ' + a.in + '/' + t.in);
    if (a.bal !== null && t.bal !== null && a.bal !== t.bal) bad.push('bal ' + a.bal + '/' + t.bal);
    if (!a.desc || !a.desc.toUpperCase().includes(t.desc.slice(0, 10).toUpperCase())) bad.push('desc "' + a.desc + '"/"' + t.desc + '"');
    if (bad.length) { cellErr++; if (cellErr <= 4) errs.push('row ' + (i + 1) + ': ' + bad.join(', ')); }
  }
  if (cellErr > 4) errs.push(`... ${cellErr} rows with errors`);
  if (res.opening !== truth.opening) errs.push(`opening ${res.opening} vs ${truth.opening}`);
  if (res.closing !== truth.closing) errs.push(`closing ${res.closing} vs ${truth.closing}`);
  if (truth.period && (!res.period || res.period.start !== truth.period[0] || res.period.end !== truth.period[1])) errs.push('period ' + JSON.stringify(res.period && [res.period.start, res.period.end]));
  if ((truth.kind || 'bank') !== res.kind) errs.push('kind ' + res.kind);
  const statuses = chk.checks.map((c) => c.id + ':' + c.status).join(' ');
  // every line with an amount that is not a transaction should be recognised (summary boxes etc.)
  if (!truth.skippedOk && chk.checks.some((c) => c.id === 5 && c.status === 'warn')) errs.push('check 5 warns: ' + res.skipped.map((s) => s.text).join(' | ').slice(0, 200));
  for (const c of chk.checks) if (c.status === 'fail') errs.push('check ' + c.id + ' failed: ' + c.detail);
  // mutation: drop one row in the middle, the checks must catch it
  const mut = { ...res, rows: res.rows.filter((_, i) => i !== Math.floor(res.rows.length / 2)).map((r) => ({ ...r, flags: [] })) };
  const mchk = runChecks(mut);
  const caught = mchk.checks.filter((c) => (c.id === 1 || c.id === 2) && c.status === 'fail').length;
  if (!caught) errs.push('a deleted row was NOT caught by checks 1-2');
  // mutation 2: swap in/out on one row
  const mut2 = { ...res, rows: res.rows.map((r, i) => (i === 3 ? { ...r, in: r.out, out: r.in, flags: [] } : { ...r, flags: [] })) };
  if (!runChecks(mut2).checks.some((c) => (c.id === 1 || c.id === 2) && c.status === 'fail')) errs.push('a swapped in/out was NOT caught');
  // the layout report must carry no statement data: no digit but 9 and no payee word in its row/line samples
  const rep = buildReport(res, chk, {}).split('\n').filter((l) => l.startsWith('  ')).map((l) => l.replace(/^\s+(#\d+ )?p\d+: /, '')).join('\n');
  if (/[0-8]/.test(rep)) errs.push('layout report shows a digit: ' + rep.match(/.*[0-8].*/)[0].slice(0, 80));
  const words = new Set(truth.rows.flatMap((t) => t.desc.split(/[^A-Za-z]+/)).filter((w) => w.length >= 5 && !/^(balance|transfer|deposit|interest|payment|salary|refund|charges|amount|branch|cheque|reversal|withdrawal)$/i.test(w)));
  const leak = [...words].find((w) => rep.includes(w));
  if (leak) errs.push('layout report shows the word "' + leak + '"');
  console.log((errs.length ? 'FAIL ' : 'PASS ') + name + ` (${res.rows.length} rows, ${res.perPage.length} pages, checks ${statuses})` + (res.warnings.length ? ' warnings: ' + res.warnings.join(' | ') : ''));
  for (const e of errs) console.log('    ' + e);
  if (errs.length) failures++;
}
console.log(failures ? failures + ' statement(s) failed' : 'all passed');
process.exitCode = failures ? 1 : 0;
