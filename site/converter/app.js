// DataTrends.tech private statement converter: page controller.
// The PDF is read with pdf.js inside this browser tab. It is never uploaded.
import * as pdfjs from './pdfjs/pdf.min.mjs';
import { extractPages } from './extract.js';
import { parseStatement, runChecks, fmt } from './parse.js';
import { makeXlsx, makeCsv, safeText } from './xlsx.js';
import { buildReport } from './feedback.js';

const WORKER = new URL('./pdfjs/pdf.worker.min.mjs', import.meta.url).href;
pdfjs.GlobalWorkerOptions.workerSrc = WORKER;
// Fetch the PDF reader's worker now, so the page keeps working if the internet goes off.
fetch(WORKER).then((r) => (r.ok ? r.blob() : null)).then((b) => {
  if (b) pdfjs.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([b], { type: 'text/javascript' }));
}).catch(() => {});
const CMAPS = new URL('./pdfjs/cmaps/', import.meta.url).href;

const $ = (s) => document.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== false && v !== null && v !== undefined) e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
};

const state = { file: null, data: null, pages: null, res: null, chk: null, password: null };

const drop = $('#cv-drop'), input = $('#cv-file'), status = $('#cv-status'), out = $('#cv-result');
const optDate = $('#cv-date'), optDec = $('#cv-dec'), optKind = $('#cv-kind');

function say(msg, kind = '') {
  status.className = 'cv-status ' + kind;
  status.textContent = msg;
}

input.addEventListener('change', () => { if (input.files[0]) load(input.files[0]); });
drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
// A file dropped next to the drop zone should not open in the tab.
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => { if (!drop.contains(e.target)) { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) load(f); } });
drop.addEventListener('drop', (e) => {
  e.preventDefault(); e.stopPropagation(); drop.classList.remove('over');
  const f = e.dataTransfer.files[0];
  if (f) load(f);
});
for (const s of [optDate, optDec, optKind]) s.addEventListener('change', () => { if (state.pages) reparse(); });

$('#cv-pw-form').addEventListener('submit', (e) => {
  e.preventDefault();
  state.password = $('#cv-pw').value;
  $('#cv-pw-box').hidden = true;
  read();
});

async function load(file) {
  const data = new Uint8Array(await file.arrayBuffer());
  const isPdf = data.length > 4 && data[0] === 0x25 && data[1] === 0x50 && data[2] === 0x44 && data[3] === 0x46; // %PDF
  if (!isPdf) { say('That file is not a PDF. Please choose the PDF statement.', 'bad'); return; }
  state.file = file; state.password = null; state.data = data;
  state.openOverride = state.closeOverride = null;
  read();
}

async function read() {
  out.hidden = true;
  state.pages = state.res = null;
  say('Reading ' + state.file.name + ' on this computer…');
  const t0 = performance.now();
  try {
    // pdf.js may detach the buffer it is given, so pass a copy
    state.pages = await extractPages(pdfjs, state.data.slice(), { cMapUrl: CMAPS, password: state.password || undefined });
  } catch (err) {
    if (err && err.name === 'PasswordException') {
      $('#cv-pw-box').hidden = false;
      $('#cv-pw').value = '';
      $('#cv-pw').focus();
      say(state.password ? 'That password did not open the file. Try again.' : 'This PDF has a password. Type it below; it stays on this computer.', 'warn');
      return;
    }
    say('This file could not be read as a PDF (' + (err && err.message ? err.message : 'unknown error') + ').', 'bad');
    return;
  }
  const items = state.pages.reduce((s, p) => s + p.items.length, 0);
  const rotated = state.pages.reduce((s, p) => s + (p.rotated || 0), 0);
  if (items < 40 && rotated > items) {
    say('The pages of this PDF are turned sideways. Open it, rotate the pages, save it, and try again.', 'bad');
    state.pages = null;
    return;
  }
  if (items < 15 * state.pages.length && items < 40) {
    state.pages = null;
    say('This looks like a scanned or photographed statement: there is no text inside the PDF to read. This version only reads typed PDFs, like the ones you download from online banking. Ask the client for the download, or a CSV export.', 'bad');
    return;
  }
  reparse(performance.now() - t0);
}

function reparse(ms) {
  state.res = parseStatement(state.pages, { dateOrder: optDate.value, decimal: optDec.value, kind: optKind.value });
  if (optDate.value === 'auto') optDate.dataset.found = state.res.dateOrder;
  if (!state.res.rows.length) {
    say('We could not find a transaction table in this PDF. If it is a bank or card statement, try the settings below; if it still fails, the layout is one we have not met yet.', 'bad');
    out.hidden = true;
    return;
  }
  say('Done' + (ms ? ' in ' + (ms / 1000).toFixed(1) + ' seconds' : '') + '. Read on this computer; nothing was uploaded.', 'ok');
  recheck();
  out.hidden = false;
}

function recheck() {
  const r = state.res;
  if (state.openOverride !== undefined && state.openOverride !== null) r.opening = state.openOverride;
  if (state.closeOverride !== undefined && state.closeOverride !== null) r.closing = state.closeOverride;
  state.chk = runChecks(r);
  render();
}

const ICON = { pass: '✓', fail: '✗', warn: '!', info: 'i', na: '–' };
const WORD = { pass: 'Passed', fail: 'Failed', warn: 'Look', info: 'Info', na: 'Could not run' };

function render() {
  const r = state.res, c = state.chk;
  const fails = c.checks.filter((x) => x.status === 'fail').length;
  const warns = c.checks.filter((x) => x.status === 'warn').length;
  const noBal = c.checks[0].status === 'na' && c.checks[1].status === 'na';
  const balWeak = c.checks[0].status !== 'pass' && c.checks[1].status !== 'pass';
  $('#cv-verdict').className = 'cv-verdict ' + (fails ? 'bad' : warns || noBal ? 'warn' : 'ok');
  $('#cv-verdict').textContent = fails
    ? fails + ' check' + (fails > 1 ? 's' : '') + ' failed. Fix the marked rows before you use this table.'
    : noBal ? 'The balance checks could not run: no balances were found. Type the opening and closing balance below, or compare the totals with the PDF by eye.'
    : balWeak ? 'No check failed, but the balance checks were weaker than usual. Read the notes below.'
    : warns ? 'The balance checks passed. A few rows are worth a look.' : 'Every check that could run passed.';

  const sum = $('#cv-summary');
  sum.replaceChildren(
    item('Transactions', r.rows.length),
    item('Statement period', r.period ? r.period.start + ' to ' + r.period.end : 'not printed'),
    item('Opening balance', c.opening === null ? 'not found' : fmt(c.opening)),
    item('Closing balance', c.closing === null ? 'not found' : fmt(c.closing)),
    item(r.kind === 'card' ? 'Payments and credits (in)' : 'Money in', fmt(c.totals.in)),
    item(r.kind === 'card' ? 'Charges (out)' : 'Money out', fmt(c.totals.out)),
  );
  $('#cv-read-as').textContent = 'Read as: ' + (r.kind === 'card' ? 'credit card statement' : 'bank account statement') + ', dates ' +
    (r.dateOrder === 'DMY' ? 'day/month' : 'month/day') + ', numbers like ' + (r.decimal === ',' ? '1.234,56' : '1,234.56') + '.';
  const warn = $('#cv-warnings');
  warn.replaceChildren(...r.warnings.map((w) => el('li', {}, w)));
  warn.hidden = !r.warnings.length;

  $('#cv-checks').replaceChildren(...c.checks.map((x) => el('li', { class: 'cv-check ' + x.status },
    el('span', { class: 'cv-badge', 'aria-hidden': 'true' }, ICON[x.status]),
    el('div', {}, el('b', {}, x.id + '. ' + x.name + ' '), el('span', { class: 'cv-word' }, '(' + WORD[x.status] + ')'), el('p', {}, x.detail)))));

  $('#cv-open').value = c.opening === null ? '' : c.opening.toFixed(2);
  $('#cv-close').value = c.closing === null ? '' : c.closing.toFixed(2);

  const tb = $('#cv-rows');
  const frag = document.createDocumentFragment();
  r.rows.forEach((row, i) => {
    const bad = row.flags.some((f) => /does not match|outside|backwards|CHECK/.test(f));
    const look = row.flags.length && !bad;
    const tr = el('tr', { class: bad ? 'bad' : look ? 'look' : '' },
      el('td', { class: 'num muted' }, String(i + 1)),
      cell(row, 'date', row.date),
      el('td', { class: 'muted' }, row.dateRaw || (row.dateCarried ? '(same day)' : '')),
      cell(row, 'desc', row.desc),
      cell(row, 'out', row.out === null ? '' : fmt(row.out), 'num'),
      cell(row, 'in', row.in === null ? '' : fmt(row.in), 'num'),
      cell(row, 'bal', row.bal === null ? '' : fmt(row.bal), 'num'),
      el('td', { class: 'num muted' }, String(row.page)),
      el('td', { class: 'flags' }, row.flags.join('; ')),
      el('td', {}, el('button', { class: 'cv-del', type: 'button', title: 'Delete row ' + (i + 1), 'aria-label': 'Delete row ' + (i + 1), onclick: () => { r.rows.splice(i, 1); recheck(); } }, '×')),
    );
    frag.append(tr);
  });
  tb.replaceChildren(frag);

  const sk = r.skipped;
  $('#cv-skipped-wrap').hidden = !sk.length;
  $('#cv-skipped-n').textContent = sk.length;
  $('#cv-skipped').replaceChildren(...sk.map((s) => el('li', {}, 'Page ' + s.page + ': ' + s.text)));
  fbUpdate();
}

// Layout report: built here, shown in full, and only leaves the page if the user copies or emails it.
function fbUpdate() {
  if (!state.res || !state.chk) return;
  $('#cv-fb-text').value = buildReport(state.res, state.chk, { bank: $('#cv-fb-bank').value, note: $('#cv-fb-note').value, version: 'web' });
}
for (const id of ['#cv-fb-bank', '#cv-fb-note']) $(id).addEventListener('input', fbUpdate);
$('#cv-fb').addEventListener('toggle', fbUpdate);
$('#cv-fb-copy').addEventListener('click', async () => {
  fbUpdate();
  try { await navigator.clipboard.writeText($('#cv-fb-text').value); say('Report copied. Paste it into an email to hello@datatrends.tech. Thank you!', 'ok'); }
  catch { $('#cv-fb-text').select(); say('Your browser blocked copying. The report is selected: press Ctrl+C to copy it.', 'warn'); }
});
$('#cv-fb-mail').addEventListener('click', () => {
  fbUpdate();
  let body = $('#cv-fb-text').value;
  // some email apps cut long links; the Copy button carries the full report
  if (body.length > 1800) body = body.slice(0, 1800) + '\n[report cut short: use "Copy the report" for the full text]';
  location.href = 'mailto:hello@datatrends.tech?subject=' + encodeURIComponent('Converter layout report') + '&body=' + encodeURIComponent(body);
});

function item(label, value) { return el('div', {}, el('dt', {}, label), el('dd', {}, String(value))); }

function cell(row, key, text, cls = '') {
  const td = el('td', { class: cls, contenteditable: 'true', spellcheck: 'false', 'data-key': key }, text);
  td.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); td.blur(); } });
  td.addEventListener('blur', () => {
    const v = td.textContent.trim();
    const before = key === 'desc' || key === 'date' ? row[key] : row[key] === null ? '' : fmt(row[key]);
    if (v === before) return;
    if (key === 'desc') row.desc = v;
    else if (key === 'date') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) { td.textContent = row.date; say('Type dates as YYYY-MM-DD, for example 2026-11-04.', 'warn'); return; }
      row.date = v; const [y, m, d] = v.split('-').map(Number); row.t = Date.UTC(y, m - 1, d) / 86400000;
    } else {
      const n = v === '' ? null : Number(v.replace(/[^\d.\-−]/g, '').replace('−', '-'));
      if (n !== null && !Number.isFinite(n)) { td.textContent = before; say('Type amounts as plain numbers, for example 1234.56.', 'warn'); return; }
      row[key] = n === null ? null : Math.round((key === 'bal' ? n : Math.abs(n)) * 100) / 100;
    }
    row.flags = row.flags.filter((f) => !f.startsWith('CHECK'));
    row.edited = true;
    recheck();
  });
  return td;
}

$('#cv-balances').addEventListener('submit', (e) => {
  e.preventDefault();
  const num = (s) => { if (s.trim() === '') return null; const n = Number(s.replace(/[^\d.\-]/g, '')); return Number.isFinite(n) ? n : NaN; };
  const o = num($('#cv-open').value), cl = num($('#cv-close').value);
  if (Number.isNaN(o) || Number.isNaN(cl)) { say('Type balances as plain numbers, for example 1234.56 or -50.00.', 'warn'); return; }
  state.openOverride = o;
  state.closeOverride = cl;
  recheck();
});

$('#cv-swap').addEventListener('click', () => {
  for (const r of state.res.rows) [r.in, r.out] = [r.out, r.in];
  recheck();
  say('Swapped money in and money out on every row. Check 1 tells you if that was right.', 'ok');
});

$('#cv-reset').addEventListener('click', () => {
  state.pages = state.res = state.data = null; state.openOverride = state.closeOverride = null;
  out.hidden = true; input.value = ''; say('');
  drop.scrollIntoView({ behavior: 'smooth' });
});

function baseName() { return (state.file ? state.file.name.replace(/\.pdf$/i, '') : 'statement') + ' (converted)'; }
function save(blob, name) {
  const a = el('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

const HEAD = ['Date', 'Description', 'Money out', 'Money in', 'Balance', 'Date as printed', 'Page', 'Notes'];

$('#cv-xlsx').addEventListener('click', () => {
  const r = state.res, c = state.chk;
  const rows = [HEAD.map((h) => ({ v: h, t: 's', s: 3 }))].concat(r.rows.map((x) => [
    x.date ? { v: x.date, t: 'd' } : { v: '', t: 's' },
    { v: safeText(x.desc), t: 's' },
    x.out === null ? null : { v: x.out, t: 'n' },
    x.in === null ? null : { v: x.in, t: 'n' },
    x.bal === null ? null : { v: x.bal, t: 'n' },
    { v: safeText(x.dateRaw), t: 's' },
    { v: x.page, t: 'n', s: 0 },
    { v: safeText(x.flags.join('; ') + (x.edited ? (x.flags.length ? '; ' : '') + 'edited by hand' : '')), t: 's' },
  ]));
  const s = (v) => ({ v: safeText(v), t: 's' });
  const n = (v) => (v === null || v === undefined ? s('not found') : { v, t: 'n' });
  const checks = [[{ v: 'Check', t: 's', s: 3 }, { v: 'Result', t: 's', s: 3 }, { v: 'Detail', t: 's', s: 3 }]]
    .concat(c.checks.map((x) => [s(x.id + '. ' + x.name), s(WORD[x.status]), s(x.detail)]))
    .concat([[], [s('Opening balance'), n(c.opening)], [s('Closing balance'), n(c.closing)], [s('Total money in'), n(c.totals.in)], [s('Total money out'), n(c.totals.out)],
      [s('Statement period'), s(r.period ? r.period.start + ' to ' + r.period.end : 'not printed')], [s('Source file'), s(state.file ? state.file.name : '')],
      [], [s('Made with the free DataTrends.tech statement converter, in the browser. It copies what the statement says; it is not accounting or tax advice.')]]);
  save(makeXlsx([
    { name: 'Transactions', rows, widths: [12, 48, 13, 13, 14, 14, 6, 50] },
    { name: 'Checks', rows: checks, widths: [34, 14, 110] },
  ]), baseName() + '.xlsx');
});

$('#cv-csv').addEventListener('click', () => {
  const r = state.res;
  const rows = [HEAD].concat(r.rows.map((x) => [x.date, safeText(x.desc), x.out === null ? '' : x.out.toFixed(2), x.in === null ? '' : x.in.toFixed(2), x.bal === null ? '' : x.bal.toFixed(2), safeText(x.dateRaw), x.page, safeText(x.flags.join('; '))]));
  save(makeCsv(rows), baseName() + '.csv');
});

$('#cv-copy').addEventListener('click', async () => {
  const r = state.res;
  const tsv = [HEAD.slice(0, 5).join('\t')].concat(r.rows.map((x) => [x.date, safeText(x.desc).replace(/\t/g, ' '), x.out === null ? '' : x.out.toFixed(2), x.in === null ? '' : x.in.toFixed(2), x.bal === null ? '' : x.bal.toFixed(2)].join('\t'))).join('\n');
  try { await navigator.clipboard.writeText(tsv); say('Copied ' + r.rows.length + ' rows. Paste into cell A1 of a new Google Sheet or Excel sheet.', 'ok'); }
  catch { say('Your browser blocked copying. Use the Excel or CSV download instead.', 'warn'); }
});
