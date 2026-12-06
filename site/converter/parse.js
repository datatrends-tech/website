// DataTrends.tech private statement converter: parsing and checks.
// Pure functions, no network, no DOM. Runs in the browser and in Node (for tests).
// Input: pages = [{ items: [{ str, x, y, w, h }] }] in PDF coordinates (y grows upwards).

const MONTHS = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5,
  jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9,
  oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
  // German, French, Spanish short forms seen on statements
  januar: 1, 'jän': 1, februar: 2, 'märz': 3, mrz: 3, mai: 5, juni: 6, juli: 7,
  okt: 10, oktober: 10, dez: 12, dezember: 12,
  janv: 1, 'févr': 2, fevr: 2, avr: 4, juin: 6, juil: 7, 'août': 8, aout: 8, 'déc': 12,
  ene: 1, abr: 4, ago: 8, dic: 12,
};

const RE_ISO = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?![\d])/;
const RE_NUM = /^(\d{1,2})([/.-])(\d{1,2})(?:\2(\d{4}|\d{2}))?(\.)?(?![\d/.-]*\d)/;
const RE_DMON = /^(\d{1,2})(?:st|nd|rd|th)?[ \t.\-/]*([A-Za-zÀ-ÿ]{3,9})\.?(?:[ \t.\-/,]+(\d{4}|\d{2}))?(?![\dA-Za-z])/;
const RE_MOND = /^([A-Za-zÀ-ÿ]{3,9})\.?[ \t.-]*(\d{1,2})(?:st|nd|rd|th)?(?:,?[ \t.-]+(\d{4}))?(?![\d])/;

function monthOf(word) {
  const w = word.toLowerCase().replace(/\.$/, '');
  return MONTHS[w] || null;
}

// Try to read a date at the start of s. Returns null or { len, y, m, d, p1, p2, numeric, raw }.
export function parseDateAt(s) {
  let m = RE_ISO.exec(s);
  if (m) {
    const y = +m[1], mo = +m[2], d = +m[3];
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return { len: m[0].length, y, m: mo, d, numeric: false, raw: m[0] };
  }
  m = RE_NUM.exec(s);
  if (m) {
    const p1 = +m[1], p2 = +m[3], sep = m[2];
    let y = m[4] ? +m[4] : null;
    // "12.50" is an amount, not a date. A dotted date needs a year or a trailing dot.
    const okSep = sep !== '.' || y !== null || m[5];
    if (okSep && p1 >= 1 && p2 >= 1 && p1 <= 31 && p2 <= 31 && (p1 <= 12 || p2 <= 12)) {
      if (y !== null && y < 100) y += y < 70 ? 2000 : 1900;
      return { len: m[0].length, y, p1, p2, numeric: true, raw: m[0] };
    }
  }
  m = RE_DMON.exec(s);
  if (m && monthOf(m[2])) {
    const d = +m[1];
    let y = m[3] ? +m[3] : null;
    if (y !== null && y < 100) y += y < 70 ? 2000 : 1900;
    if (d >= 1 && d <= 31) return { len: m[0].length, y, m: monthOf(m[2]), d, numeric: false, raw: m[0] };
  }
  m = RE_MOND.exec(s);
  if (m && monthOf(m[1])) {
    const d = +m[2];
    const y = m[3] ? +m[3] : null;
    if (d >= 1 && d <= 31) return { len: m[0].length, y, m: monthOf(m[1]), d, numeric: false, raw: m[0] };
  }
  return null;
}

// Find every date inside a longer text (used for the statement period).
function findDates(text) {
  const out = [];
  for (let i = 0; i < text.length; i++) {
    if (i > 0 && /[\dA-Za-zÀ-ÿ.,]/.test(text[i - 1])) continue;
    if (!/[\dA-Za-zÀ-ÿ]/.test(text[i])) continue;
    const r = parseDateAt(text.slice(i));
    if (r) { out.push({ ...r, at: i }); i += r.len - 1; }
  }
  return out;
}

// ---------- money ----------
const CUR = '(?:US\\$|A\\$|C\\$|NZ\\$|R\\$|S\\$|HK\\$|Rs\\.?|INR|USD|GBP|EUR|AUD|CAD|NZD|SGD|ZAR|AED|CHF|JPY|[$£€¥₹R])';
const RE_MONEY_CELL = new RegExp(
  '^(?:' + CUR + '\\s?)?([-+−–])?\\s?(\\()?\\s?(?:' + CUR + '\\s?)?([-−–])?\\s?' +
  '(\\d{1,2}(?:,\\d{2})+,\\d{3}|\\d{1,3}(?:[,.\\s\\u00a0\\u202f\'’]\\d{3})+|\\d+)([.,]\\d{1,2})?' +
  '\\s?(\\))?\\s?(-|−|CR|DR|Cr|Dr|cr|dr|OD|od|D|\\+)?\\s?(?:' + CUR + ')?$');

// Parse a cell that holds only an amount. style is '.' or ',' (the decimal mark).
export function parseMoney(text, style, allowInteger) {
  // Some banks print the side in brackets after a balance: "1,23,456.78(Cr)".
  const t = text.trim().replace(/\s?\(\s?(CR|DR|Cr|Dr|cr|dr)\s?\)$/, ' $1');
  const m = RE_MONEY_CELL.exec(t);
  if (!m) return null;
  let intPart = m[4], dec = m[5] || '';
  if (dec && dec[0] !== style) {
    // "1,234" in a dot-decimal document is a grouped integer, not 1.234.
    if (dec.length === 4) { intPart += dec; dec = ''; } else return null;
  }
  if (!dec && !allowInteger) return null;
  if (dec && dec.length !== 3) return null; // need two decimals
  const groupSep = style === '.' ? /[,\s  '’]/g : /[.\s  '’]/g;
  if (/[.,]/.test(intPart) && ((style === '.' && /\./.test(intPart)) || (style === ',' && /,/.test(intPart)))) return null;
  const digits = intPart.replace(groupSep, '');
  if (!/^\d+$/.test(digits)) return null;
  let v = parseFloat(digits + (dec ? '.' + dec.slice(1) : ''));
  let neg = false, suffix = null;
  if (m[1] && m[1] !== '+') neg = true;
  if (m[3]) neg = true;
  if (m[2] && m[6]) neg = true;
  else if (m[2] || m[6]) return null;
  const sfx = m[7];
  if (sfx) {
    const u = sfx.toUpperCase();
    if (u === 'CR') suffix = 'CR';
    else if (u === 'DR' || u === 'OD' || u === 'D') { suffix = 'DR'; neg = true; }
    else if (u !== '+') neg = true;
  }
  return { value: Math.round((neg ? -v : v) * 100) / 100, neg, suffix, signed: neg || !!sfx || m[1] === '+' };
}

// Money inside running text, for summary lines like "Opening balance: $1,234.56".
function moneyIn(text, style) {
  if (style === 'int') return moneyInt(text);
  const dm = style === '.' ? '\\.' : ',';
  const gs = style === '.' ? '[, \\u00a0\\u202f\'’]' : '[. \\u00a0\\u202f\'’]';
  const re = new RegExp('(?:' + CUR + '\\s?)?[-−(]?\\s?(?:' + CUR + '\\s?)?(?:\\d{1,2}(?:,\\d{2})+,\\d{3}|\\d{1,3}(?:' + gs + '\\d{3})*)' + dm + '\\d{2}\\)?(?:\\s?(?:\\((?:CR|DR|Cr|Dr)\\)|CR|DR|Cr|Dr|OD|D\\b|-))?', 'g');
  const out = [];
  let m;
  while ((m = re.exec(text))) {
    const p = parseMoney(m[0], style, false);
    if (p) out.push({ ...p, at: m.index, end: m.index + m[0].length });
  }
  return out;
}

function moneyInt(text) {
  // currencies without decimals (yen, won): need a currency mark or digit grouping
  const re = new RegExp('(?:' + CUR + '\\s?)[-−]?\\d[\\d,]*|[-−]?\\d{1,3}(?:,\\d{3})+(?![\\d.])', 'g');
  const out = [];
  let m;
  while ((m = re.exec(text))) {
    const p = parseMoney(m[0], '.', true);
    if (p) out.push({ ...p, at: m.index, end: m.index + m[0].length });
  }
  return out;
}

export function detectDecimalStyle(pages) {
  let dot = 0, comma = 0;
  const sfx = '(?:\\s?(?:\\((?:CR|DR|Cr|Dr)\\)|CR|DR|Cr|Dr|OD|D|-|\\)))?(?:\\s?(?:€|EUR|£|\\$|kr|zł|CHF|Fr\\.?))?$';
  const reDot = new RegExp('\\d\\.\\d{2}' + sfx), reComma = new RegExp('\\d,\\d{2}' + sfx);
  for (const p of pages) for (const it of p.items) {
    const s = it.str.trim();
    if (/^\d{1,2}\.\d{1,2}\.(\d{2}|\d{4})?$/.test(s)) continue; // a date like 22.10.26, not an amount
    if (reDot.test(s)) dot++; else if (reComma.test(s)) comma++;
  }
  return comma > dot ? ',' : '.';
}

function hasDecimals(pages) {
  for (const p of pages) for (const it of p.items) if (/\d[.,]\d{2}(?!\d)/.test(it.str)) return true;
  return false;
}

// ---------- lines and cells ----------
export function buildLines(page) {
  const items = page.items
    .filter((i) => i.str && i.str.trim())
    .map((i) => ({ str: i.str.replace(/\s+/g, ' '), x: i.x, y: i.y, w: Math.max(0, i.w), h: Math.max(4, i.h || 10) }))
    .sort((a, b) => b.y - a.y || a.x - b.x);
  const lines = [];
  for (const it of items) {
    let target = null;
    for (let k = lines.length - 1; k >= Math.max(0, lines.length - 3); k--) {
      const l = lines[k];
      if (Math.abs(l.y - it.y) <= Math.max(2, Math.min(l.h, it.h) * 0.45)) { target = l; break; }
    }
    if (target) target.items.push(it);
    else lines.push({ y: it.y, h: it.h, items: [it] });
  }
  for (const l of lines) {
    l.items.sort((a, b) => a.x - b.x);
    const cells = [];
    for (const it of l.items) {
      const last = cells[cells.length - 1];
      const gap = last ? it.x - last.x1 : Infinity;
      if (last && gap < Math.max(it.h, last.h) * 0.4) {
        const joiner = gap > Math.max(it.h, last.h) * 0.12 && !/\s$/.test(last.text) && !/^\s/.test(it.str) ? ' ' : '';
        last.text += joiner + it.str;
        last.x1 = Math.max(last.x1, it.x + it.w);
        last.h = Math.max(last.h, it.h);
      } else {
        cells.push({ text: it.str, x0: it.x, x1: it.x + it.w, h: it.h });
      }
    }
    for (const c of cells) c.text = c.text.trim();
    l.cells = cells.filter((c) => c.text);
    l.text = l.cells.map((c) => c.text).join('  ');
  }
  return lines.filter((l) => l.cells.length);
}

// ---------- header ----------
function classifyHeader(text) {
  const t = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[()$£€₹:]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  if (/balance|saldo|solde|kontostand/.test(t)) return 'balance';
  if (/^(value|val\.?|valuta|wert)\s?(date|dt|datum)?$|^value\s?dt$|^post(ing|ed)?\s?date$|^wertstellung/.test(t)) return 'date2';
  if (/date|datum|\bdt\b|fecha|buchungstag|^day$|^tag$/.test(t) && !/description|details/.test(t)) return 'date';
  if (/description|details|particulars|narrat|^transactions?$|transaction details|memo|verwendungszweck|beschreibung|buchungstext|libelle|operation|concepto|payee|merchant|remarks|activity|^type$|payment type/.test(t)) return 'desc';
  if (/withdrawal|paid out|money out|^out$|debit|^dr$|charges|^payments?$|payments and withdrawals|soll|lastschrift|retrait|cargo|^spent$|^spend$|outgoing/.test(t)) return 'debit';
  if (/deposit|paid in|money in|^in$|credit|^cr$|receipts|versement|haben|gutschrift|abono|received|incoming/.test(t)) return 'credit';
  if (/amount|betrag|montant|importe|umsatz/.test(t)) return 'amount';
  if (/ref|cheque|chq|check|serial|instrument/.test(t)) return 'ref';
  return null;
}

function headerFromCells(cells) {
  const cols = [];
  for (const c of cells) {
    // A header cell may hold two labels ("Date Description") when columns are close.
    const kind = classifyHeader(c.text);
    if (kind) cols.push({ kind, x0: c.x0, x1: c.x1, label: c.text });
  }
  const kinds = new Set(cols.map((c) => c.kind));
  const money = ['debit', 'credit', 'amount', 'balance'].filter((k) => kinds.has(k)).length;
  const ok = kinds.has('date') && money >= 1 && (kinds.has('desc') || money >= 2) &&
    (kinds.has('debit') || kinds.has('credit') || kinds.has('amount'));
  if (!ok) return null;
  // keep the first date column as the date; later ones become date2
  let seenDate = false;
  for (const c of cols) {
    if (c.kind === 'date') { if (seenDate) c.kind = 'date2'; seenDate = true; }
  }
  return cols;
}

function mergeLines(a, b) {
  const cells = a.cells.map((c) => ({ ...c }));
  for (const c of b.cells) {
    const hit = cells.find((d) => Math.min(d.x1, c.x1) - Math.max(d.x0, c.x0) > -2);
    if (hit) { hit.text += ' ' + c.text; hit.x0 = Math.min(hit.x0, c.x0); hit.x1 = Math.max(hit.x1, c.x1); }
    else cells.push({ ...c });
  }
  return cells.sort((p, q) => p.x0 - q.x0);
}

function findHeader(lines) {
  const found = [];
  for (let i = 0; i < lines.length; i++) {
    let cols = headerFromCells(lines[i].cells);
    if (cols) { found.push({ index: i, span: 1, cols }); continue; }
    const n = lines[i + 1];
    if (n && Math.abs(lines[i].y - n.y) < lines[i].h * 2.4) {
      cols = headerFromCells(mergeLines(lines[i], n));
      if (cols) { found.push({ index: i, span: 2, cols }); i++; }
    }
  }
  // A summary box ("Opening balance, Money in, Money out") can look like a header;
  // the transaction table is the one with a description column.
  return found.find((h) => h.cols.some((c) => c.kind === 'desc')) || found[0] || null;
}

// ---------- markers ----------
const RE_OPEN = /(opening|starting|beginning|previous|start|prior|old)\s+balance|ancien\s+solde|solde\s+au\s+d[ée]but|(?<!closing\s|ending\s)balance\s+as\s+(on|of|at)\b|balance\s+(brought\s+forward|b\/?fwd|b\/f|forward|at\s+start|from\s+(last|previous)\s+statement)|brought\s+forward|\bb\/f\b|alter\s+kontostand|anfangssaldo|saldo\s+(anterior|inicial|vortrag)|solde\s+(pr[ée]c[ée]dent|initial|d[ée]but)/i;
const RE_CLOSE = /(closing|ending|end|new|final|statement)\s+bal(ance)?\b|balance\s+(carried\s+forward|c\/?fwd|c\/f|at\s+end)|carried\s+forward|\bc\/f\b|neuer\s+kontostand|endsaldo|saldo\s+(final|actual)|nouveau\s+solde|solde\s+(final|fin)/i;
const RE_ACCOUNT_INFO = /account\s*(no\b|number|holder|type)|\bifsc\b|\bmicr\b|\bbranch\s*(code|name|e-?mail|address)|e-?mail\s*id|interest\s+rate|\bckyc|customer\s*(id|no)|\bcif\b|nominee|currency\s*:/i;
// Account summary boxes print labelled amounts that are never transactions (SBI: Clear Balance, MOD Bal, Drawing Power...).
const RE_SUMMARY_LINE = /clear(ed)?\s+balance|uncleared|\bmod\s+bal|^\+?\s*limit\s*:|(avg|average)\.?\s+balance|drawing\s+power|available\s+balance|\b(hold|lien)\s+amount|sanction(ed)?\s+limit/i;
const RE_IGNORE_BAL = /available\s+balance|average|minimum|interest|limit|overdraft/i;
const RE_STOP = /^(page\s+\d+(\s+of\s+\d+)?|seite\s+\d+|continued( on next page)?|total(s)?\b|sub-?total)/i;
const RE_CARD = /credit\s+limit|minimum\s+(payment|amount)(\s+due)?|payment\s+due\s+date|available\s+credit|card\s*member|cardholder|new\s+balance|purchases|cash\s+advances/gi;

function markerValue(line, re, style, cols, next) {
  const pm = (t) => (style === 'int' ? parseMoney(t, '.', true) : parseMoney(t, style, false));
  const m = re.exec(line.text);
  if (!m) return null;
  if (RE_IGNORE_BAL.test(line.text.slice(Math.max(0, m.index - 12), m.index + m[0].length))) return null;
  // Prefer an amount sitting in the balance column, else the first amount after the words.
  if (cols && parseDateAt(line.cells[0].text)) {
    const bal = cols.find((c) => c.kind === 'balance');
    if (bal) {
      for (const c of line.cells) {
        const p = pm(c.text);
        if (p && Math.min(Math.abs(c.x1 - bal.x1), Math.abs((c.x0 + c.x1) / 2 - (bal.x0 + bal.x1) / 2)) < 40) return p.value;
      }
    }
  }
  const after = moneyIn(line.text.slice(m.index + m[0].length), style);
  if (after.length) return after[0].value;
  // Summary boxes often print the label above the amount.
  if (next && Math.abs(line.y - next.y) < line.h * 3) {
    let pos = 0, cell = null;
    for (const c of line.cells) { const end = pos + c.text.length; if (m.index < end + 2 && !cell) cell = c; pos = end + 2; }
    if (cell) {
      let best = null;
      for (const c of next.cells) {
        const p = pm(c.text);
        if (!p) continue;
        const ov = Math.min(c.x1, cell.x1) - Math.max(c.x0, cell.x0);
        const dist = Math.abs((c.x0 + c.x1) / 2 - (cell.x0 + cell.x1) / 2);
        if (ov > -4 && (!best || dist < best.dist)) best = { v: p.value, dist };
      }
      if (best) return best.v;
    }
  }
  return null;
}

// ---------- date resolution ----------
function ymd(y, m, d) {
  return y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
}
function dayNum(y, m, d) { return Date.UTC(y, m - 1, d) / 86400000; }
function validDate(y, m, d) {
  if (!(m >= 1 && m <= 12 && d >= 1)) return false;
  return d <= new Date(Date.UTC(y || 2024, m, 0)).getUTCDate();
}

function chooseOrder(dates, hintText) {
  const nums = dates.filter((d) => d && d.numeric);
  if (!nums.length) return { order: 'DMY', sure: true };
  const a = nums.some((d) => d.p1 > 12), b = nums.some((d) => d.p2 > 12);
  if (a && !b) return { order: 'DMY', sure: true };
  if (b && !a) return { order: 'MDY', sure: true };
  // Both readings possible: choose the one where dates run in order over the shortest span.
  const score = (order) => {
    const ds = nums.map((d) => (order === 'DMY' ? dayNum(d.y || 2024, d.p2, d.p1) : dayNum(d.y || 2024, d.p1, d.p2)));
    let up = 0, down = 0;
    for (let i = 1; i < ds.length; i++) { if (ds[i] > ds[i - 1]) up++; else if (ds[i] < ds[i - 1]) down++; }
    return Math.min(up, down) * 1000 + (Math.max(...ds) - Math.min(...ds));
  };
  const sd = score('DMY'), sm = score('MDY');
  if (sd < sm) return { order: 'DMY', sure: nums.length > 3 };
  if (sm < sd) return { order: 'MDY', sure: nums.length > 3 };
  const us = /\bUSD\b|United States|\b[A-Z]{2}\s\d{5}(-\d{4})?\b|\bFDIC\b|Member FDIC|routing/i.test(hintText);
  return { order: us ? 'MDY' : 'DMY', sure: false };
}

function resolveDate(d, order) {
  if (!d) return null;
  if (!d.numeric) return { y: d.y, m: d.m, d: d.d };
  return order === 'DMY' ? { y: d.y, m: d.p2, d: d.p1 } : { y: d.y, m: d.p1, d: d.p2 };
}

function fillYear(r, ref) {
  if (!r) return null;
  if (r.y && !ref) return validDate(r.y, r.m, r.d) ? r : null;
  if (r.y) return validDate(r.y, r.m, r.d) ? r : null;
  if (!ref) return null;
  // choose the year that puts the date nearest the statement period
  let best = null;
  for (const y of [ref.endY - 1, ref.endY, ref.endY + 1]) {
    if (!validDate(y, r.m, r.d)) continue;
    const t = dayNum(y, r.m, r.d);
    const dist = t < ref.start ? ref.start - t : t > ref.end ? t - ref.end : 0;
    if (!best || dist < best.dist) best = { y, dist };
  }
  return best ? { y: best.y, m: r.m, d: r.d, guessedYear: true } : null;
}

// ---------- main parse ----------
export function parseStatement(pages, opts = {}) {
  const style = opts.decimal && opts.decimal !== 'auto' ? opts.decimal : detectDecimalStyle(pages);
  const markStyle = hasDecimals(pages) ? style : 'int';
  const allLines = pages.map((p) => buildLines(p));
  const fullText = allLines.map((ls) => ls.map((l) => l.text).join('\n')).join('\n');
  const cardHits = new Set((fullText.match(RE_CARD) || []).map((s) => s.toLowerCase().replace(/\s+/g, ' ')));
  let kind = opts.kind && opts.kind !== 'auto' ? opts.kind : (cardHits.size >= 2 ? 'card' : 'bank');
  const kindAuto = !(opts.kind && opts.kind !== 'auto');

  const rows = [];
  const skipped = [];
  const perPage = [];
  let opening = null, closing = null, openingText = null, closingText = null, closingStrong = false;
  let cols = null, anyHeader = false;
  let periodRaw = null;
  const warnings = [];

  for (let pi = 0; pi < allLines.length; pi++) {
    const lines = allLines[pi];
    const hdr = findHeader(lines);
    let start = 0;
    if (hdr) { cols = hdr.cols; anyHeader = true; start = hdr.index + hdr.span; }
    let pageCount = 0;
    let cur = null; // current row on this page
    let lastLineY = null;
    let tableOver = false;
    let prefix = '';
    const firstMoneyX = () => {
      if (!cols) return Infinity;
      const xs = cols.filter((c) => ['debit', 'credit', 'amount', 'balance'].includes(c.kind)).map((c) => c.x0);
      return xs.length ? Math.min(...xs) : Infinity;
    };
    const descX0 = () => {
      if (!cols) return -Infinity;
      const d = cols.find((c) => c.kind === 'desc');
      return d ? d.x0 : -Infinity;
    };

    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      // period: two dates joined by "to" etc., anywhere
      if (!periodRaw) {
        const ds = findDates(line.text);
        for (let k = 0; k + 1 < ds.length; k++) {
          const between = line.text.slice(ds[k].at + ds[k].len, ds[k + 1].at);
          if (/^\s*:?\s*(to|-|–|—|through|thru|until|till|bis|au|al)\s*:?\s*$/i.test(between)) { periodRaw = [ds[k], ds[k + 1]]; break; }
        }
      }
      if (hdr && li >= hdr.index && li < start) continue;

      const isOpen = RE_OPEN.test(line.text), isClose = RE_CLOSE.test(line.text);
      if (isOpen || isClose) {
        if (isOpen) { const v = markerValue(line, RE_OPEN, markStyle, cols, lines[li + 1]); if (v !== null && opening === null) { opening = v; openingText = line.text; } }
        if (isClose) {
          const v = markerValue(line, RE_CLOSE, markStyle, cols, lines[li + 1]);
          // "carried forward" at a page end is weaker than a printed closing balance
          const weak = /carried|c\/f|c\/fwd/i.test(line.text) && !/(closing|ending|new|final)\s+balance/i.test(line.text);
          if (v !== null && (!weak || !closingStrong)) { closing = v; closingText = line.text; if (!weak) closingStrong = true; }
        }
        cur = null;
        if (li >= start && isClose) tableOver = true;
        // a summary box with labels above the amounts: the next line holds the amounts
        if (!moneyIn(line.text, markStyle).length && lines[li + 1] && moneyIn(lines[li + 1].text, markStyle).length && !parseDateAt(lines[li + 1].cells[0].text)) li++;
        continue;
      }
      if (li < start || tableOver) continue;
      if (RE_STOP.test(line.text)) { cur = null; continue; }

      // split the line into date / text / amounts
      let dateTok = null, descParts = [], amounts = [], refParts = [];
      const cellsLeft = [...line.cells];
      // a serial-number column ("S No.") before the date: drop the number
      if (cellsLeft.length > 2 && /^\d{1,4}\.?$/.test(cellsLeft[0].text.trim()) && parseDateAt(cellsLeft[1].text)) cellsLeft.shift();
      const c0 = cellsLeft[0];
      const dateCol = cols && cols.find((c) => c.kind === 'date');
      const inDateCol = !dateCol || c0.x0 < dateCol.x1 + 25;
      if (inDateCol) {
        const d = parseDateAt(c0.text);
        if (d) {
          dateTok = d;
          const rest = c0.text.slice(d.len).trim();
          cellsLeft.shift();
          if (rest) {
            // a second date right after (posting date) is dropped from the description
            const d2 = parseDateAt(rest);
            const rest2 = d2 ? rest.slice(d2.len).trim() : rest;
            if (rest2) cellsLeft.unshift({ ...c0, text: rest2, x0: c0.x0 + 1 });
          }
        }
        // a value date printed in its own cell right after the transaction date is not description
        const n0 = cellsLeft[0];
        const dv = d && n0 && cellsLeft.length > 1 && parseDateAt(n0.text.trim());
        if (dv && dv.len === n0.text.trim().length) cellsLeft.shift();
      }
      for (const c of cellsLeft) {
        let col = null;
        if (cols) {
          let best = null;
          for (const h of cols) {
            const dist = Math.min(Math.abs(c.x1 - h.x1), Math.abs((c.x0 + c.x1) / 2 - (h.x0 + h.x1) / 2), Math.abs(c.x0 - h.x0));
            if (!best || dist < best.dist) best = { h, dist };
          }
          col = best && best.h;
        }
        const isMoneyCol = col && ['debit', 'credit', 'amount', 'balance'].includes(col.kind);
        const p = parseMoney(c.text, style, !!isMoneyCol);
        if (p && (isMoneyCol || !cols)) { amounts.push({ ...p, col: col ? col.kind : null, x1: c.x1 }); continue; }
        // Two amounts printed so close they read as one cell ("2,44,500.98 12,35,407.99(Cr)"):
        // split them, the first goes to the column nearest its left edge, the last to this one.
        if (!p && isMoneyCol) {
          const parts = c.text.trim().split(/\s+/);
          const ps = parts.length === 2 ? parts.map((t) => parseMoney(t, style, false)) : [];
          if (ps.length === 2 && ps[0] && ps[1]) {
            const w = (c.x1 - c.x0) * parts[0].length / c.text.trim().length;
            let first = null;
            for (const h of cols) {
              const dist = Math.abs(c.x0 + w - h.x1);
              if (h !== col && ['debit', 'credit', 'amount', 'balance'].includes(h.kind) && (!first || dist < first.dist)) first = { h, dist };
            }
            if (first) {
              amounts.push({ ...ps[0], col: first.h.kind, x1: c.x0 + w });
              amounts.push({ ...ps[1], col: col.kind, x1: c.x1 });
              continue;
            }
          }
        }
        if (col && col.kind === 'date2' && parseDateAt(c.text)) continue;
        if (col && col.kind === 'date' && parseDateAt(c.text)) continue;
        // a reference number goes after the description, so a wrapped narration stays in one piece
        if (col && col.kind === 'ref' && dateTok) { refParts.push(c.text); continue; }
        descParts.push(c.text);
      }
      const desc = descParts.join(' ').trim();

      if (!dateTok && !amounts.length) {
        // continuation of the previous row's description
        const near = lastLineY !== null && lastLineY - line.y < line.h * 2.6;
        const xOk = line.cells[0].x0 >= descX0() - 6 && line.cells[0].x0 < firstMoneyX();
        // A line nearer the next row than the previous one belongs to the next row
        // (descriptions centred on the row put a line above the date).
        const nx = lines[li + 1];
        const nxRow = nx && (parseDateAt(nx.cells[0].text) || nx.cells.some((c) => parseMoney(c.text, style, false)));
        const toNext = nx ? line.y - nx.y : Infinity, toPrev = lastLineY === null ? Infinity : lastLineY - line.y;
        const curDone = !cur || cur.out !== null || cur.in !== null || cur.amt;
        // Without headings, only take a line above a row when it starts where that row's description starts.
        let alignOk = true;
        if (!cols && nx) {
          const nc = nx.cells.filter((c) => !parseDateAt(c.text.trim()) && !parseMoney(c.text, style, false));
          alignOk = !!nc.length && Math.abs(nc[0].x0 - line.cells[0].x0) < 8;
        }
        if (desc && xOk && alignOk && nxRow && curDone && toNext < line.h * 2.6 && toNext < toPrev - 0.5) {
          // Account details above the table (account number, IFSC, branch...) are never part of a transaction.
          if (RE_ACCOUNT_INFO.test(desc)) { prefix = ''; continue; }
          // Before the first row, with no column headings found, keep only the line right above it.
          prefix = (!cols && !rows.length) ? desc : (prefix + ' ' + desc).trim();
          continue;
        }
        if (cur && near && xOk && desc) { cur.desc = joinDesc(cur.desc, desc); lastLineY = line.y; }
        else if (desc && cur && near && !cols) { cur.desc = joinDesc(cur.desc, desc); lastLineY = line.y; }
        continue;
      }

      // sort amounts into out / in / balance
      let out = null, inn = null, bal = null, amt = null;
      if (cols) {
        for (const a of amounts) {
          if (a.col === 'debit') out = (out || 0) + Math.abs(a.value);
          else if (a.col === 'credit') inn = (inn || 0) + Math.abs(a.value);
          else if (a.col === 'balance') bal = a.value;
          else if (a.col === 'amount') amt = a;
        }
      } else {
        const list = amounts.slice();
        if (list.length >= 2) { bal = list.pop().value; amt = list.pop(); }
        else if (list.length === 1) amt = list.pop();
      }

      if (!dateTok && cur && cur.out === null && cur.in === null && cur.amt === null && (out !== null || inn !== null || amt)) {
        // amount printed on the last line of a multi-line description
        cur.out = out; cur.in = inn; cur.amt = amt; if (bal !== null) cur.bal = bal;
        if (desc) cur.desc = joinDesc(cur.desc, desc);
        lastLineY = line.y;
        continue;
      }
      if (!dateTok && cur && out === null && inn === null && !amt && bal !== null && cur.bal === null) {
        cur.bal = bal; lastLineY = line.y; continue;
      }
      if (!dateTok && !(out !== null || inn !== null || amt)) {
        if (amounts.length || desc) skipped.push({ page: pi + 1, text: line.text });
        continue;
      }
      const prevDate = rows.length ? rows[rows.length - 1].dateTok : null;
      if (!dateTok && !prevDate) { skipped.push({ page: pi + 1, text: line.text }); continue; }
      cur = {
        page: pi + 1,
        dateTok: dateTok || prevDate,
        dateRaw: dateTok ? dateTok.raw : '',
        dateCarried: !dateTok,
        desc: (prefix + ' ' + desc).trim(), ref: refParts.join(' '), out, in: inn, amt, bal,
        flags: [],
      };
      rows.push(cur);
      prefix = '';
      pageCount++;
      lastLineY = line.y;
    }
    perPage.push({ page: pi + 1, rows: pageCount });
  }

  // drop rows that never got an amount (headings, notes)
  const kept = [];
  for (const r of rows) {
    if (r.out === null && r.in === null && !r.amt) {
      skipped.push({ page: r.page, text: (r.dateRaw + ' ' + r.desc).trim() });
      const pp = perPage.find((p) => p.page === r.page); if (pp) pp.rows--;
      continue;
    }
    if (r.ref) r.desc = (r.desc + ' ' + r.ref).trim();
    delete r.ref;
    kept.push(r);
  }

  // dates
  const order = opts.dateOrder && opts.dateOrder !== 'auto' ? { order: opts.dateOrder, sure: true } : chooseOrder(kept.map((r) => r.dateTok).concat(periodRaw || []), fullText);
  if (!order.sure) warnings.push('The dates on this statement could be read as day/month or month/day. We used ' + (order.order === 'DMY' ? 'day/month' : 'month/day') + '. Change it in the settings if that is wrong.');
  let period = null;
  if (periodRaw) {
    const a = resolveDate(periodRaw[0], order.order), b = resolveDate(periodRaw[1], order.order);
    if (a && b && b.y && !a.y) a.y = (a.m > b.m || (a.m === b.m && a.d > b.d)) ? b.y - 1 : b.y;
    if (a && b && a.y && b.y && validDate(a.y, a.m, a.d) && validDate(b.y, b.m, b.d)) period = { start: ymd(a.y, a.m, a.d), end: ymd(b.y, b.m, b.d), s: dayNum(a.y, a.m, a.d), e: dayNum(b.y, b.m, b.d) };
  }
  let ref = null;
  if (period) ref = { start: period.s, end: period.e, endY: +period.end.slice(0, 4) };
  else {
    const withYear = kept.map((r) => resolveDate(r.dateTok, order.order)).filter((d) => d && d.y && validDate(d.y, d.m, d.d));
    const pool = withYear.length ? withYear : findDates(fullText).map((d) => resolveDate(d, order.order)).filter((d) => d && d.y && validDate(d.y, d.m, d.d));
    if (pool.length) {
      const ts = pool.map((d) => dayNum(d.y, d.m, d.d));
      const end = Math.max(...ts), startT = withYear.length ? Math.min(...ts) : end - 40;
      ref = { start: startT, end, endY: new Date(end * 86400000).getUTCFullYear() };
    } else {
      // No year anywhere: walk the rows and step the year where December turns into January,
      // then put the latest date no later than today.
      const md = kept.map((r) => resolveDate(r.dateTok, order.order));
      let up = 0, down = 0;
      for (let i = 1; i < md.length; i++) {
        if (!md[i] || !md[i - 1]) continue;
        const a = md[i - 1].m * 32 + md[i - 1].d, b = md[i].m * 32 + md[i].d;
        if (Math.abs(md[i].m - md[i - 1].m) <= 6) { if (b > a) up++; else if (b < a) down++; }
      }
      const asc = up >= down;
      let y = 0;
      const ys = md.map((d, i) => {
        if (i > 0 && d && md[i - 1]) {
          if (asc && md[i - 1].m - d.m > 6) y++;
          if (!asc && d.m - md[i - 1].m > 6) y--;
        }
        return y;
      });
      const now = opts.today ? new Date(opts.today) : new Date();
      const todayT = dayNum(now.getFullYear(), now.getMonth() + 1, now.getDate());
      let base = now.getFullYear() - Math.max(...ys);
      const latest = () => Math.max(...md.map((d, i) => (d ? dayNum(base + ys[i], d.m, Math.min(d.d, 28)) : -Infinity)));
      if (latest() > todayT) base--;
      kept.forEach((r, i) => { if (md[i]) r.yearGuess = base + ys[i]; });
      ref = null;
      warnings.push('No year is printed on this statement, so we guessed it (latest date no later than today). Check the dates.');
    }
  }
  for (const r of kept) {
    const rd = resolveDate(r.dateTok, order.order);
    if (rd && !rd.y && r.yearGuess) rd.y = r.yearGuess;
    const d = rd && rd.y ? fillYear(rd, ref) : fillYear(rd, ref);
    if (d) { r.date = ymd(d.y, d.m, d.d); r.t = dayNum(d.y, d.m, d.d); }
    else { r.date = ''; r.t = null; r.flags.push('CHECK: date not understood'); }
  }

  // directions for single "amount" columns
  const amtRows = kept.filter((r) => r.amt);
  const unsigned = amtRows.length > 0 && amtRows.every((r) => !r.amt.signed);
  // A single signed column reads the same arithmetic both ways, so decide card vs bank from the words:
  // card statements show mostly positive charges and a few negative payments.
  if (kindAuto && kind === 'bank' && amtRows.length >= 4) {
    const pos = amtRows.filter((r) => r.amt.value > 0).length, neg = amtRows.length - pos;
    const payNeg = amtRows.some((r) => r.amt.value < 0 && /payment|thank you|autopay|direct debit received/i.test(r.desc));
    if (cardHits.size >= 1 && pos > neg * 2 && payNeg) { kind = 'card'; warnings.push('We read this as a credit card statement (charges as money out). If it is a bank account, change "Statement type" in the settings.'); }
    else if (cardHits.size === 1) warnings.push('This might be a credit card statement. We read it as a bank account; if charges show as money in, change "Statement type" in the settings.');
  }
  for (const r of amtRows) {
    const a = r.amt;
    if (a.suffix === 'CR') r.in = Math.abs(a.value);
    else if (a.suffix === 'DR') r.out = Math.abs(a.value);
    else if (unsigned) { r.pending = Math.abs(a.value); }
    else if (kind === 'card') { if (a.value < 0) r.in = -a.value; else r.out = a.value; }
    else { if (a.value < 0) r.out = -a.value; else r.in = a.value; }
  }
  if (unsigned && amtRows.length) {
    const hasBal = kept.some((r) => r.bal !== null);
    if (hasBal) inferDirections(kept, opening, kind);
    for (const r of kept) {
      if (r.pending !== undefined) {
        r.out = r.pending;
        r.flags.push('CHECK: money in or out not printed; please confirm');
        delete r.pending;
      }
    }
  }
  for (const r of kept) {
    delete r.amt; delete r.dateTok;
    if (r.out !== null && r.in !== null && r.out !== 0 && r.in !== 0) r.flags.push('CHECK: both money in and money out on one row');
    if (!r.desc) r.flags.push('CHECK: no description');
    r.out = r.out === null ? null : Math.round(r.out * 100) / 100;
    r.in = r.in === null ? null : Math.round(r.in * 100) / 100;
  }
  if (!anyHeader) warnings.push('We could not find the column headings, so we read the columns by position. Check money in and money out carefully.');

  return { rows: kept, opening, closing, openingText, closingText, period, perPage, skipped, warnings, kind, decimal: style, dateOrder: order.order, headerFound: anyHeader };
}

// For unsigned amount columns, work out in/out from the printed balances.
// Wrapped narrations ("UPI/DR/" + "655301/SHOP") join without a space after a slash.
function joinDesc(a, b) {
  return (/\/$/.test(a) ? a + b : a + ' ' + b).trim();
}

function inferDirections(rows, opening, kind) {
  const sgn = kind === 'card' ? -1 : 1; // card: charges raise the balance
  const chrono = chronological(rows);
  let prev = opening;
  let block = [];
  for (const r of chrono) {
    block.push(r);
    if (r.bal === null) continue;
    if (prev !== null) {
      const pend = block.filter((x) => x.pending !== undefined);
      const fixed = block.filter((x) => x.pending === undefined).reduce((s, x) => s + sgn * ((x.in || 0) - (x.out || 0)), 0);
      const target = Math.round((r.bal - prev - fixed) * 100);
      if (pend.length && pend.length <= 12) {
        let found = null, count = 0;
        for (let mask = 0; mask < 1 << pend.length; mask++) {
          let s = 0;
          for (let k = 0; k < pend.length; k++) s += ((mask >> k) & 1 ? 1 : -1) * Math.round(pend[k].pending * 100) * sgn;
          if (s === target) { count++; if (!found) found = mask; if (count > 1) break; }
        }
        if (count === 1) {
          pend.forEach((x, k) => {
            const isIn = (found >> k) & 1;
            if (kind === 'card') { if (isIn) x.out = x.pending; else x.in = x.pending; }
            else { if (isIn) x.in = x.pending; else x.out = x.pending; }
            delete x.pending;
          });
        }
      }
    }
    prev = r.bal;
    block = [];
  }
}

function chronological(rows) {
  const ts = rows.map((r) => r.t).filter((t) => t !== null && t !== undefined);
  let up = 0, down = 0;
  for (let i = 1; i < ts.length; i++) { if (ts[i] > ts[i - 1]) up++; else if (ts[i] < ts[i - 1]) down++; }
  return down > up ? rows.slice().reverse() : rows.slice();
}

// ---------- the six checks ----------
const c2 = (v) => Math.round(v * 100) / 100;

export function runChecks(res) {
  const rows = res.rows;
  for (const r of rows) r.flags = r.flags.filter((f) => f.startsWith('CHECK'));
  const sgn = res.kind === 'card' ? -1 : 1;
  const chrono = chronological(rows);
  const reversed = chrono[0] !== rows[0] && rows.length > 1;
  const net = (r) => sgn * ((r.in || 0) - (r.out || 0));
  const totalIn = c2(rows.reduce((s, r) => s + (r.in || 0), 0));
  const totalOut = c2(rows.reduce((s, r) => s + (r.out || 0), 0));
  const checks = [];

  // 1. balance check
  let opening = res.opening, closing = res.closing, openingFrom = 'statement', closingFrom = 'statement';
  const firstBal = chrono.find((r) => r.bal !== null);
  if (opening === null && firstBal) {
    const before = chrono.slice(0, chrono.indexOf(firstBal) + 1).reduce((s, r) => s + net(r), 0);
    opening = c2(firstBal.bal - before); openingFrom = 'worked out from the first printed balance';
  }
  const lastBal = [...chrono].reverse().find((r) => r.bal !== null);
  if (closing === null && lastBal) {
    const after = chrono.slice(chrono.indexOf(lastBal) + 1).reduce((s, r) => s + net(r), 0);
    closing = c2(lastBal.bal + after); closingFrom = 'worked out from the last printed balance';
  }
  if (opening !== null && closing !== null) {
    const diff = c2(opening + rows.reduce((s, r) => s + net(r), 0) - closing);
    const both = openingFrom === 'statement' && closingFrom === 'statement';
    checks.push({ id: 1, name: 'Balance check', status: diff === 0 ? (both ? 'pass' : 'warn') : 'fail',
      detail: (res.kind === 'card' ? 'Opening + money out (charges) − money in (payments)' : 'Opening + money in − money out') + ' − closing = ' + fmt(diff) + '. ' +
        'Opening ' + fmt(opening) + ' (' + openingFrom + '), closing ' + fmt(closing) + ' (' + closingFrom + ').' +
        (diff === 0 ? (both ? '' : ' One of the two balances was not printed as a separate line, so this check is weaker.') : ' Something is missing, extra or misread. Check 2 shows where it starts.'),
      opening, closing });
  } else {
    checks.push({ id: 1, name: 'Balance check', status: 'na', detail: 'We could not find the opening and closing balance on this statement. Type them into the boxes below the table to run this check.' });
  }

  // 2. running balance
  const withBal = rows.filter((r) => r.bal !== null).length;
  let everyBalanceFollows = false;
  if (withBal) {
    let prev = res.opening, bad = [];
    for (const r of chrono) {
      const run = prev === null ? null : c2(prev + net(r));
      if (r.bal !== null) {
        if (run !== null && Math.abs(run - r.bal) > 0.004) { bad.push(r); r.flags.push('Running balance does not match (expected ' + fmt(run) + ')'); }
        prev = r.bal;
      } else prev = run;
    }
    everyBalanceFollows = !bad.length && withBal === rows.length && res.opening !== null;
    checks.push({ id: 2, name: 'Running balance on every row', status: bad.length ? 'fail' : 'pass',
      detail: bad.length ? bad.length + ' row(s) where the printed balance does not follow from the row before. The first one is where an error starts.' : 'All ' + withBal + ' printed balances follow from the rows before them.' + (reversed ? ' (This statement lists the newest transactions first; we checked it oldest first.)' : ''),
      rows: bad });
  } else {
    checks.push({ id: 2, name: 'Running balance on every row', status: 'na', detail: 'This statement does not print a balance on each row, so this check cannot run. Checks 1 and 5 matter more here.' });
  }

  // 3. dates in period and in order
  const out3 = [];
  if (res.period) {
    for (const r of rows) if (r.t !== null && (r.t < res.period.s || r.t > res.period.e)) { out3.push(r); r.flags.push('Date outside the statement period'); }
  }
  const jumps = [];
  for (let i = 1; i < chrono.length; i++) {
    if (chrono[i].t !== null && chrono[i - 1].t !== null && chrono[i].t < chrono[i - 1].t) { jumps.push(chrono[i]); chrono[i].flags.push('Date goes backwards'); }
  }
  const noDate = rows.filter((r) => r.t === null);
  checks.push({ id: 3, name: 'Every date inside the statement period', status: out3.length || noDate.length ? 'fail' : jumps.length ? 'warn' : (res.period ? 'pass' : 'warn'),
    detail: (res.period ? 'Period ' + res.period.start + ' to ' + res.period.end + '. ' + (out3.length ? out3.length + ' row(s) fall outside it.' : 'Every date is inside it.') : 'We could not find the statement period printed, so we only checked the order of the dates.') +
      (jumps.length ? ' ' + jumps.length + ' date(s) go backwards; worth a look (some banks print by posting date).' : '') +
      (noDate.length ? ' ' + noDate.length + ' date(s) could not be read.' : ''),
    rows: out3.concat(jumps, noDate) });

  // 4. duplicates
  const seen = new Map();
  for (const r of rows) {
    const k = r.date + '|' + (r.out || '') + '|' + (r.in || '');
    seen.set(k, (seen.get(k) || []).concat([r]));
  }
  const dups = [];
  for (const g of seen.values()) if (g.length > 1) for (const r of g) dups.push(r);
  if (dups.length && everyBalanceFollows) {
    // A row read twice would break the running balance, so with every balance following on these are real repeats.
    checks.push({ id: 4, name: 'Possible duplicates', status: 'info',
      detail: dups.length + ' rows share a date and amount with another row, but each has its own printed balance that follows from the row before (check 2). So these are real repeats on the statement, not rows read twice.',
      rows: [] });
  } else {
  for (const r of dups) r.flags.push('Possible duplicate (same date and amount)');
  checks.push({ id: 4, name: 'Possible duplicates', status: dups.length ? 'warn' : 'pass',
    detail: dups.length ? dups.length + ' rows share a date and amount with another row. Real repeats happen (two coffees in a day), so look, but never delete a row only because of this flag.' : 'No two rows share the same date and amount.',
    rows: dups });
  }

  // 5. rows per page and lines not used
  const skippedMoney = res.skipped.filter((s) => /\d[.,]\d{2}\b/.test(s.text) && !(RE_SUMMARY_LINE.test(s.text) && !parseDateAt(s.text.trim())));
  checks.push({ id: 5, name: 'Rows per page', status: skippedMoney.length ? 'warn' : 'info',
    detail: 'Rows read per page: ' + res.perPage.map((p) => 'page ' + p.page + ': ' + p.rows).join(', ') + '. Compare these with the PDF, especially at page breaks.' +
      (skippedMoney.length ? ' ' + skippedMoney.length + ' line(s) with an amount were not used as transactions (listed below the table). Make sure none of them is a transaction.' : ''),
    skipped: res.skipped });

  // 6. rows to read by eye
  const unclear = rows.filter((r) => r.flags.some((f) => f.startsWith('CHECK')));
  const pick = sample(rows.filter((r) => !unclear.includes(r)), 5, rows.length + Math.round(totalIn + totalOut));
  for (const r of pick) r.flags.push('Spot-check this description against the PDF');
  checks.push({ id: 6, name: 'Rows the checks cannot see', status: unclear.length ? 'warn' : 'info',
    detail: (unclear.length ? unclear.length + ' row(s) are marked CHECK because something was unclear. ' : 'No rows were unclear. ') +
      'No formula can tell a wrong payee name. We marked ' + pick.length + ' random rows for you to compare with the PDF.',
    rows: unclear.concat(pick) });

  return { checks, totals: { in: totalIn, out: totalOut }, opening, closing, reversed };
}

function sample(list, n, seed) {
  let s = (seed % 2147483646) + 1;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
}

export function fmt(v) {
  if (v === null || v === undefined || v === '') return '';
  const neg = v < 0;
  const s = Math.abs(v).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (neg ? '−' : '') + s;
}
