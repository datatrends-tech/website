// Layout report: lets a user tell us about a statement the converter got wrong, WITHOUT sending
// the statement. Every word that is not a common banking term is masked to its shape
// ("LAKSHMI" -> "Aaaa"), and every digit becomes 9. The page itself never sends the report:
// the user copies it or opens it in their own email app, after reading exactly what it says.

const KEEP = new Set(('balance bal clear cleared uncleared total totals opening closing brought carried forward cr dr ' +
  'wdl tfr dep debit credit upi neft imps rtgs ach nach ecs atm pos by to from transfer trf int interest charges chg ' +
  'fee fees gst tax tds limit drawing power amount amt date value txn transaction ref no chq cheque cash deposit ' +
  'withdrawal mod avg average monthly account status open page of statement period opening sb ca od inb mb ib ' +
  'salary refund reversal rev emi loan card payment paid paym bank branch at on as the and in out').split(' '));

export function maskText(text) {
  return String(text)
    .replace(/[A-Za-zÀ-ÿ]+/g, (w) => (KEEP.has(w.toLowerCase()) ? w : w.length <= 1 ? 'a' : (w[0] === w[0].toUpperCase() ? 'A' : 'a') + 'aaa'))
    .replace(/\d/g, '9')
    .replace(/(9{5,})/g, '99999…')
    .replace(/[^\S\n]+/g, ' ')
    .trim();
}

const WORD = { pass: 'passed', fail: 'FAILED', warn: 'look', info: 'info', na: 'could not run' };

export function buildReport(res, chk, { bank = '', note = '', version = '' } = {}) {
  const L = [];
  L.push('DataTrends.tech statement converter: layout report' + (version ? ' (' + version + ')' : ''));
  L.push('No names, amounts or account numbers: words are masked to their shape and every digit is 9.');
  L.push('');
  if (bank.trim()) L.push('Bank / country: ' + bank.trim().slice(0, 80));
  if (note.trim()) L.push('What looks wrong: ' + note.trim().slice(0, 600));
  L.push('');
  L.push('Rows: ' + res.rows.length + ' | pages: ' + res.perPage.length + ' | rows per page: ' + res.perPage.map((p) => p.rows).join(','));
  L.push('Read as: ' + res.kind + ', dates ' + res.dateOrder + ', decimal "' + res.decimal + '", headings ' + (res.headerFound ? 'found' : 'NOT found'));
  L.push('Opening balance ' + (chk.opening === null ? 'not found' : 'found') + ', closing balance ' + (chk.closing === null ? 'not found' : 'found') +
    ', period ' + (res.period ? 'found' : 'not found'));
  L.push('Checks: ' + chk.checks.map((c) => c.id + ' ' + WORD[c.status]).join(', '));
  // warnings are the converter's own sentences (no statement data), so they go in as they are
  for (const w of res.warnings) L.push('Warning: ' + w.slice(0, 220));
  L.push('');
  const rowLine = (r) => [r.dateRaw ? maskText(r.dateRaw) : '(no date)', '|', maskText(r.desc).slice(0, 140), '|',
    r.out === null ? '-' : 'out', r.in === null ? '-' : 'in', r.bal === null ? '-' : 'bal', r.flags.length ? '| flagged' : ''].join(' ');
  const rows = res.rows;
  const pick = rows.length <= 6 ? rows.map((_, i) => i) : [0, 1, 2, Math.floor(rows.length / 2), rows.length - 2, rows.length - 1];
  L.push('Sample rows (shape only):');
  for (const i of pick) L.push('  #' + (i + 1) + ' p' + rows[i].page + ': ' + rowLine(rows[i]));
  const flagged = rows.map((r, i) => [r, i]).filter(([r]) => r.flags.some((f) => !/^Spot-check/.test(f))).slice(0, 5);
  if (flagged.length) {
    L.push('Flagged rows (shape only):');
    for (const [r, i] of flagged) L.push('  #' + (i + 1) + ' p' + r.page + ': ' + rowLine(r));
  }
  if (res.skipped.length) {
    L.push('Lines not used as transactions (shape only' + (res.skipped.length > 12 ? ', first 12 of ' + res.skipped.length : '') + '):');
    for (const s of res.skipped.slice(0, 12)) L.push('  p' + s.page + ': ' + maskText(s.text).slice(0, 140));
  }
  return L.join('\n');
}
