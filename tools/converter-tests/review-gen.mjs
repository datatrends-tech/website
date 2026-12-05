import fs from 'fs';
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require(process.env.PW || 'playwright');
let seed = 12345; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const MERCH = ['Northwind Grocers', 'Blue Heron Cafe', 'Pelham Fuel Stop', 'Marlow Pharmacy', 'Quill & Co Books', 'Tarn Electric Utility', 'Orchard Lane Rent', 'Zephyr Streaming', 'Halden Hardware', 'Birch Street Bakery', 'Corvid Taxi', 'Lumen Broadband', 'Ashby Dental', 'Fenwick Insurance'];
const INC = ['Salary Eastgate Ltd', 'Refund Halden Hardware', 'Transfer from savings', 'Client payment INV', 'Interest paid'];
const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const f2 = (c, sep = ',', dec = '.') => { const s = (Math.abs(c) / 100).toFixed(2); let [i, d] = s.split('.'); i = i.replace(/\B(?=(\d{3})+(?!\d))/g, sep); return i + dec + d; };
const fi = (c, sep = ',') => String(Math.round(Math.abs(c) / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
// generate txns: dates list of [y,m,d]
function mk(n, start, opening, opts = {}) {
  const rows = []; let bal = opening; let [y, m, d] = start;
  const dim = (yy, mm) => new Date(yy, mm, 0).getDate();
  for (let i = 0; i < n; i++) {
    d += ri(0, opts.step || 1); if (d > dim(y, m)) { d -= dim(y, m); m++; if (m > 12) { m = 1; y++; } }
    const isIn = rnd() < 0.3; const c = opts.big ? ri(5000, 900000) : ri(300, 250000);
    const desc = isIn ? INC[ri(0, INC.length - 1)] : MERCH[ri(0, MERCH.length - 1)];
    const extra = rnd() < 0.3 ? ' Ref ' + ri(10000, 99999) + '.' + ri(10, 99) : '';
    bal += isIn ? c : -c;
    rows.push({ date: iso(y, m, d), ymd: [y, m, d], desc: desc + extra, out: isIn ? null : c / 100, in: isIn ? c / 100 : null, bal: bal / 100, c: isIn ? c : -c, balc: bal });
  }
  return rows;
}
const css = `body{font-family:Arial,Helvetica,sans-serif;font-size:10.5px;margin:0;padding:0}h1{font-size:18px;margin:0 0 4px}.r{text-align:right}table{border-collapse:collapse;width:100%}th{background:#223;color:#fff;text-align:left;padding:5px}td{padding:4px 5px;vertical-align:top}.hdr{display:flex;justify-content:space-between;margin-bottom:10px}`;
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const L = {};

// 1 bordered table, multi-line descriptions, "d Mon yyyy", $ symbols in cells
L.bordered_multiline = () => {
  const open = 2450000; const rows = mk(28, [2026, 10, 1], open);
  const body = rows.map(r => `<tr><td>${r.ymd[2]} ${MON[r.ymd[1]-1]} ${r.ymd[0]}</td><td>${r.desc.split(' Ref')[0]}<br>Card ending 4417<br>${r.desc.includes('Ref')?'Ref'+r.desc.split(' Ref')[1]:'POS purchase'}</td><td class="r">${r.out?'$'+f2(r.out*100):''}</td><td class="r">${r.in?'$'+f2(r.in*100):''}</td><td class="r">$${f2(r.bal*100)}</td></tr>`).join('');
  const html = `<style>${css} td,th{border:1px solid #888}</style><div class="hdr"><div><h1>Alder Creek Savings Bank</h1>Account 7731-204-55<br>Statement period 1 Oct 2026 to 31 Oct 2026</div><div>Page 1</div></div>
<table><thead><tr><th>Date</th><th>Description</th><th class="r">Debit</th><th class="r">Credit</th><th class="r">Balance</th></tr></thead><tbody><tr><td>1 Oct 2026</td><td>Opening balance</td><td></td><td></td><td class="r">$${f2(open)}</td></tr>${body}<tr><td>31 Oct 2026</td><td>Closing balance</td><td></td><td></td><td class="r">$${f2(rows.at(-1).balc)}</td></tr></tbody></table>`;
  return { html, truth: { rows, opening: open/100, closing: rows.at(-1).bal } };
};
// 2 ISO dates, symbols, Withdrawals/Deposits, spans 2 yrs? single month Nov; no opening/closing lines but summary at top right
L.iso_symbols = () => {
  const open = 12000050; const rows = mk(34, [2026, 11, 1], open);
  const body = rows.map(r => `<tr><td>${r.date}</td><td>${r.desc}</td><td class="r">${r.out?'€'+f2(r.out*100):''}</td><td class="r">${r.in?'€'+f2(r.in*100):''}</td><td class="r">€${f2(r.bal*100)}</td></tr>`).join('');
  const html = `<style>${css}</style><h1>Tern Valley Credit Union</h1><p>Statement 2026-11-01 to 2026-11-30 &nbsp; IBAN XX00 0000 1234 5678 · Tel +44 20 7946 0958</p><p>Opening balance €${f2(open)} &nbsp; Closing balance €${f2(rows.at(-1).balc)}</p>
<table><thead><tr><th>Date</th><th>Details</th><th class="r">Withdrawals</th><th class="r">Deposits</th><th class="r">Balance</th></tr></thead><tbody>${body}</tbody></table>`;
  return { html, truth: { rows, opening: open/100, closing: rows.at(-1).bal } };
};
// 3 three pages, header repeated, "4 Nov" no year, period printed
L.three_pages_dmon = () => {
  const open = 8000000; const rows = mk(95, [2026, 10, 1], open, {step:2});
  let chunks = [rows.slice(0, 32), rows.slice(32, 64), rows.slice(64)];
  const tr = r => `<tr><td>${r.ymd[2]} ${MON[r.ymd[1]-1]}</td><td>${r.desc}</td><td class="r">${r.out?f2(r.out*100):''}</td><td class="r">${r.in?f2(r.in*100):''}</td><td class="r">${f2(r.bal*100)}</td></tr>`;
  const th = `<thead><tr><th>Date</th><th>Transaction details</th><th class="r">Money out</th><th class="r">Money in</th><th class="r">Balance</th></tr></thead>`;
  const html = `<style>${css}.pg{page-break-after:always}</style>` + chunks.map((c, i) => `<div class="pg"><h1>Wren Mutual</h1><p>Statement period 1 Oct 2026 to 31 Dec 2026 &nbsp;&nbsp; Page ${i+1} of 3</p>${i==0?`<p>Balance brought forward ${f2(open)}</p>`:''}<table>${th}<tbody>${c.map(tr).join('')}</tbody></table>${i<2?'<p>Continued on next page</p>':`<p>Closing balance ${f2(rows.at(-1).balc)}</p>`}</div>`).join('');
  return { html, truth: { rows, opening: open/100, closing: rows.at(-1).bal } };
};
// 4 UK style with D / OD markers, date once per day, overdrawn
L.uk_od = () => {
  const open = 30000; const rows = mk(30, [2026, 11, 20], open, { big: true });
  // make overdrawn: balances negative likely
  const fb = (c) => c < 0 ? f2(c) + ' OD' : f2(c);
  let last = ''; 
  const body = rows.map(r => { const ds = `${r.ymd[2]} ${MON[r.ymd[1]-1]} ${r.ymd[0]}`; const show = ds !== last; last = ds; return `<tr><td>${show?ds:''}</td><td>${r.desc}</td><td class="r">${r.out?f2(r.out*100):''}</td><td class="r">${r.in?f2(r.in*100):''}</td><td class="r">${show||true?fb(r.balc):''}</td></tr>`; }).join('');
  const html = `<style>${css}</style><h1>Kestrel Bank plc</h1><p>Your statement: 20 Nov 2026 to 31 Jan 2027</p><table><thead><tr><th>Date</th><th>Payment type and details</th><th class="r">Money out</th><th class="r">Money in</th><th class="r">Balance</th></tr></thead><tbody><tr><td></td><td>BALANCE BROUGHT FORWARD</td><td></td><td></td><td class="r">${fb(open)}</td></tr>${body}<tr><td></td><td>BALANCE CARRIED FORWARD</td><td></td><td></td><td class="r">${fb(rows.at(-1).balc)}</td></tr></tbody></table>`;
  return { html, truth: { rows, opening: open/100, closing: rows.at(-1).bal } };
};
// 5 credit card with CR payments, trans/post dates
L.card_cr = () => {
  const rows = []; let bal = 120000; const open = bal; let d = 1;
  for (let i = 0; i < 26; i++) { d += ri(0, 1); const pay = rnd() < 0.15; const c = ri(500, 90000); bal += pay ? -c : c; rows.push({ date: iso(2026, 11, d), ymd: [2026, 11, d], desc: pay ? 'PAYMENT THANK YOU' : MERCH[ri(0, MERCH.length - 1)].toUpperCase(), out: pay ? null : c/100, in: pay ? c/100 : null, bal: null, balc: bal }); }
  const body = rows.map(r => `<tr><td>${String(r.ymd[2]).padStart(2,'0')}/11</td><td>${String(r.ymd[2]).padStart(2,'0')}/11</td><td>${r.desc}</td><td class="r">${r.in?f2(r.in*100)+'CR':f2(r.out*100)}</td></tr>`).join('');
  const html = `<style>${css}</style><h1>Sable Card Services</h1><p>Statement date 30/11/2026 &nbsp; Statement period 01/11/2026 - 30/11/2026</p><p>Credit limit 5,000.00 &nbsp; Minimum payment due 25.00 &nbsp; Payment due date 25/12/2026</p><p>Previous balance ${f2(open)}</p><table><thead><tr><th>Trans date</th><th>Post date</th><th>Description</th><th class="r">Amount</th></tr></thead><tbody>${body}</tbody></table><p>New balance ${f2(bal)}</p>`;
  return { html, truth: { rows, opening: open/100, closing: bal/100, kind: 'card' } };
};
// 6 French
L.fr_bank = () => {
  const open = 4154320; const rows = mk(30, [2026, 10, 1], open);
  const body = rows.map(r => `<tr><td>${String(r.ymd[2]).padStart(2,'0')}/${String(r.ymd[1]).padStart(2,'0')}/${r.ymd[0]}</td><td>${r.desc}</td><td class="r">${r.out?f2(r.out*100,' ',','):''}</td><td class="r">${r.in?f2(r.in*100,' ',','):''}</td><td class="r">${f2(r.balc,' ',',')}</td></tr>`).join('');
  const html = `<style>${css}</style><h1>Banque du Pré Vert</h1><p>Relevé de compte du 01/10/2026 au 31/10/2026</p><table><thead><tr><th>Date</th><th>Libellé</th><th class="r">Débit</th><th class="r">Crédit</th><th class="r">Solde</th></tr></thead><tbody><tr><td></td><td>Solde précédent</td><td></td><td></td><td class="r">${f2(open,' ',',')}</td></tr>${body}<tr><td></td><td>Nouveau solde</td><td></td><td></td><td class="r">${f2(rows.at(-1).balc,' ',',')}</td></tr></tbody></table>`;
  return { html, truth: { rows, opening: open/100, closing: rows.at(-1).bal } };
};
// 7 summary box before table
L.summary_box = () => {
  const open = 9500000; const rows = mk(25, [2026, 11, 1], open);
  const tin = rows.reduce((s, r) => s + (r.in||0), 0), tout = rows.reduce((s, r) => s + (r.out||0), 0);
  const body = rows.map(r => `<tr><td>${String(r.ymd[2]).padStart(2,'0')}/11/2026</td><td>${r.desc}</td><td class="r">${r.out?f2(r.out*100):''}</td><td class="r">${r.in?f2(r.in*100):''}</td><td class="r">${f2(r.balc)}</td></tr>`).join('');
  const html = `<style>${css}.box{border:2px solid #333;padding:8px;display:flex;gap:24px;margin:10px 0}.box div{text-align:center}</style><h1>Moorfield Bank</h1><p>Statement for 01/11/2026 to 30/11/2026</p>
<div class="box"><div>Opening balance<br><b>${f2(open)}</b></div><div>Total money in<br><b>${f2(Math.round(tin*100))}</b></div><div>Total money out<br><b>${f2(Math.round(tout*100))}</b></div><div>Closing balance<br><b>${f2(rows.at(-1).balc)}</b></div></div>
<table><thead><tr><th>Date</th><th>Description</th><th class="r">Money out</th><th class="r">Money in</th><th class="r">Balance</th></tr></thead><tbody>${body}</tbody></table>`;
  return { html, truth: { rows, opening: open/100, closing: rows.at(-1).bal } };
};
// 8 JPY no decimals
L.jpy = () => {
  const open = 125000000; seed = 777; const rows = []; let bal = open; let d = 1;
  for (let i = 0; i < 24; i++) { d += ri(0, 1); const isIn = rnd() < 0.3; const c = ri(500, 60000) * 100; bal += isIn ? c : -c; rows.push({ date: iso(2026, 11, d), ymd: [2026, 11, d], desc: isIn ? INC[ri(0, 4)] : MERCH[ri(0, 13)], out: isIn ? null : c/100, in: isIn ? c/100 : null, bal: bal/100, balc: bal }); }
  const body = rows.map(r => `<tr><td>${r.date.replace(/-/g,'/')}</td><td>${r.desc}</td><td class="r">${r.out?'¥'+fi(r.out*100):''}</td><td class="r">${r.in?'¥'+fi(r.in*100):''}</td><td class="r">¥${fi(r.balc)}</td></tr>`).join('');
  const html = `<style>${css}</style><h1>Sakura Delta Bank</h1><p>Statement period 2026/11/01 - 2026/11/30</p><p>Opening balance ¥${fi(open)} &nbsp; Closing balance ¥${fi(bal)}</p><table><thead><tr><th>Date</th><th>Description</th><th class="r">Withdrawal</th><th class="r">Deposit</th><th class="r">Balance</th></tr></thead><tbody>${body}</tbody></table>`;
  return { html, truth: { rows, opening: open/100, closing: bal/100 } };
};
// 9 year-end crossing, newest first? "28 Dec" ... "3 Jan", no period printed, descending order, month-day names
L.yearend_desc_noperiod = () => {
  const open = 9000000; const rows = mk(26, [2026, 12, 20], open, {step:2}); const rev = rows.slice().reverse();
  const body = rev.map(r => `<tr><td>${MON[r.ymd[1]-1]} ${r.ymd[2]}</td><td>${r.desc}</td><td class="r">${r.out?f2(r.out*100):''}</td><td class="r">${r.in?f2(r.in*100):''}</td><td class="r">${f2(r.balc)}</td></tr>`).join('');
  const html = `<style>${css}</style><h1>Pinecrest Bank, N.A.</h1><p>Member FDIC &nbsp; Checking ending 8841 &nbsp; Call 1-800-555-0142</p><table><thead><tr><th>Date</th><th>Description</th><th class="r">Withdrawals</th><th class="r">Deposits</th><th class="r">Balance</th></tr></thead><tbody>${body}</tbody></table>`;
  return { html, truth: { rows: rev, opening: open/100, closing: rows.at(-1).bal, desc: true } };
};
// 10 single signed amount column with minus signs and parentheses, no balance column, US
L.us_signed_nobal = () => {
  const open = 5100000; seed = 4242; const rows = mk(22, [2026, 11, 2], open);
  const body = rows.map(r => `<tr><td>${String(r.ymd[1]).padStart(2,'0')}/${String(r.ymd[2]).padStart(2,'0')}/26</td><td>${r.desc}</td><td class="r">${r.out?'-'+f2(r.out*100):'+'+f2(r.in*100)}</td></tr>`).join('');
  const html = `<style>${css}</style><h1>Granite State Bank</h1><p>Beginning balance $${f2(open)}</p><p>Ending balance $${f2(rows.at(-1).balc)}</p><table><thead><tr><th>Date</th><th>Description</th><th class="r">Amount</th></tr></thead><tbody>${body}</tbody></table>`;
  return { html, truth: { rows, opening: open/100, closing: rows.at(-1).bal } };
};

L.uk_od_dips = () => {
  const open = 60000; const rows = mk(30, [2026, 11, 20], open, { big: true, step: 2 });
  const fb = (c) => c < 0 ? f2(c) + ' D' : f2(c);
  let last = '';
  const body = rows.map(r => { const ds = `${r.ymd[2]} ${MON[r.ymd[1]-1]} ${r.ymd[0]}`; const show = ds !== last; last = ds; return `<tr><td>${show?ds:''}</td><td>${r.desc}</td><td class="r">${r.out?f2(r.out*100):''}</td><td class="r">${r.in?f2(r.in*100):''}</td><td class="r">${fb(r.balc)}</td></tr>`; }).join('');
  const html = `<style>${css}</style><h1>Kestrel Bank plc</h1><p>Your statement: 20 Nov 2026 to 31 Jan 2027</p><table><thead><tr><th>Date</th><th>Payment type and details</th><th class="r">Money out</th><th class="r">Money in</th><th class="r">Balance</th></tr></thead><tbody><tr><td></td><td>BALANCE BROUGHT FORWARD</td><td></td><td></td><td class="r">${fb(open)}</td></tr>${body}<tr><td></td><td>BALANCE CARRIED FORWARD</td><td></td><td></td><td class="r">${fb(rows.at(-1).balc)}</td></tr></tbody></table>`;
  return { html, truth: { rows, opening: open/100, closing: rows.at(-1).bal } };
};

// 11 vertical-align middle multi-line descriptions (date/amount centred on the block)
L.vmiddle_multiline = () => {
  const open = 4000000; const rows = mk(20, [2026, 11, 1], open);
  const body = rows.map(r => `<tr><td>${r.ymd[2]}/${r.ymd[1]}/${r.ymd[0]}</td><td>${r.desc.split(' Ref')[0]}<br>Reference ${r.ymd[2]}${r.ymd[1]}AB<br>Branch Eastgate</td><td class="r">${r.out?f2(r.out*100):''}</td><td class="r">${r.in?f2(r.in*100):''}</td><td class="r">${f2(r.balc)}</td></tr>`).join('');
  const html = `<style>${css} td{vertical-align:middle;border-bottom:1px solid #aaa}</style><h1>Linden Trust</h1><p>Statement period 01/11/2026 to 30/11/2026</p><table><thead><tr><th>Date</th><th>Description</th><th class="r">Debit</th><th class="r">Credit</th><th class="r">Balance</th></tr></thead><tbody><tr><td></td><td>Opening balance</td><td></td><td></td><td class="r">${f2(open)}</td></tr>${body}<tr><td></td><td>Closing balance</td><td></td><td></td><td class="r">${f2(rows.at(-1).balc)}</td></tr></tbody></table>`;
  return { html, truth: { rows, opening: open/100, closing: rows.at(-1).bal } };
};
// 12 card with purchases positive, payments negative, only 1 card cue word
L.card_nocue = () => {
  const rows = []; let bal = 120000; const open = bal; let d = 1;
  for (let i = 0; i < 24; i++) { d += ri(0, 1); const pay = rnd() < 0.15; const c = ri(500, 90000); bal += pay ? -c : c; rows.push({ date: iso(2026, 11, d), ymd: [2026, 11, d], desc: pay ? 'PAYMENT RECEIVED' : MERCH[ri(0, 13)].toUpperCase(), out: pay ? null : c/100, in: pay ? c/100 : null, bal: null, balc: bal }); }
  const body = rows.map(r => `<tr><td>${String(r.ymd[2]).padStart(2,'0')}/11/2026</td><td>${r.desc}</td><td class="r">${r.in?'-'+f2(r.in*100):f2(r.out*100)}</td></tr>`).join('');
  const html = `<style>${css}</style><h1>Sable Card Services</h1><p>Statement period 01/11/2026 to 30/11/2026</p><p>Opening balance ${f2(open)} &nbsp; Minimum payment ${f2(2500)}</p><table><thead><tr><th>Date</th><th>Transaction</th><th class="r">Amount</th></tr></thead><tbody>${body}</tbody></table><p>Closing balance ${f2(bal)}</p>`;
  return { html, truth: { rows, opening: open/100, closing: bal/100, kind: 'card' } };
};
// 13 ascending Dec->Jan with period, no years in rows
L.dmon_yearcross = () => {
  const open = 5000000; const rows = mk(30, [2026, 12, 5], open, {step:2});
  const body = rows.map(r => `<tr><td>${r.ymd[2]} ${MON[r.ymd[1]-1]}</td><td>${r.desc}</td><td class="r">${r.out?f2(r.out*100):''}</td><td class="r">${r.in?f2(r.in*100):''}</td><td class="r">${f2(r.balc)}</td></tr>`).join('');
  const html = `<style>${css}</style><h1>Rowan Building Society</h1><p>Statement from 1 December 2026 to 31 January 2027</p><table><thead><tr><th>Date</th><th>Details</th><th class="r">Paid out</th><th class="r">Paid in</th><th class="r">Balance</th></tr></thead><tbody><tr><td></td><td>Balance brought forward</td><td></td><td></td><td class="r">${f2(open)}</td></tr>${body}</tbody></table><p>Balance carried forward ${f2(rows.at(-1).balc)}</p>`;
  return { html, truth: { rows, opening: open/100, closing: rows.at(-1).bal } };
};
// 14 italic/skewed descriptions + footer text
L.italic_desc = () => {
  const open = 4000000; const rows = mk(20, [2026, 11, 1], open);
  const body = rows.map(r => `<tr><td>${r.date}</td><td><i style="font-family:'DejaVu Sans Condensed';font-synthesis:style">${r.desc}</i></td><td class="r">${r.out?f2(r.out*100):''}</td><td class="r">${r.in?f2(r.in*100):''}</td><td class="r">${f2(r.balc)}</td></tr>`).join('');
  const html = `<style>${css}</style><h1>Linden Trust</h1><p>Statement period 2026-11-01 to 2026-11-30</p><table><thead><tr><th>Date</th><th>Description</th><th class="r">Debit</th><th class="r">Credit</th><th class="r">Balance</th></tr></thead><tbody><tr><td></td><td>Opening balance</td><td></td><td></td><td class="r">${f2(open)}</td></tr>${body}<tr><td></td><td>Closing balance</td><td></td><td></td><td class="r">${f2(rows.at(-1).balc)}</td></tr></tbody></table>`;
  return { html, truth: { rows, opening: open/100, closing: rows.at(-1).bal } };
};

L.fr_nobal = () => {
  const open = 4154320; const rows = mk(26, [2026, 10, 1], open);
  const body = rows.map(r => `<tr><td>${String(r.ymd[2]).padStart(2,'0')}/${String(r.ymd[1]).padStart(2,'0')}</td><td>${r.desc}</td><td class="r">${r.out?f2(r.out*100,' ',',')+' €':''}</td><td class="r">${r.in?f2(r.in*100,' ',',')+' €':''}</td></tr>`).join('');
  const html = `<style>${css}</style><h1>Banque du Pré Vert</h1><p>Relevé de compte du 01/10/2026 au 31/10/2026</p><p>Ancien solde au 30/09/2026 : ${f2(open,' ',',')} €</p><table><thead><tr><th>Date</th><th>Libellé</th><th class="r">Débit</th><th class="r">Crédit</th></tr></thead><tbody>${body}</tbody></table><p>Nouveau solde au 31/10/2026 : ${f2(rows.at(-1).balc,' ',',')} €</p>`;
  rows.forEach(r=>r.bal=null);
  return { html, truth: { rows, opening: open/100, closing: rows.at(-1).balc/100 } };
};
L.fr_nobal_plain = () => {
  const open = 4154320; const rows = mk(26, [2026, 10, 1], open);
  const body = rows.map(r => `<tr><td>${String(r.ymd[2]).padStart(2,'0')}/${String(r.ymd[1]).padStart(2,'0')}</td><td>${r.desc}</td><td class="r">${r.out?f2(r.out*100,' ',',')+'':''}</td><td class="r">${r.in?f2(r.in*100,' ',',')+'':''}</td></tr>`).join('');
  const html = `<style>${css}</style><h1>Banque du Pré Vert</h1><p>Relevé de compte du 01/10/2026 au 31/10/2026</p><p>Solde précédent : ${f2(open,' ',',')}</p><table><thead><tr><th>Date</th><th>Libellé</th><th class="r">Débit</th><th class="r">Crédit</th></tr></thead><tbody>${body}</tbody></table><p>Nouveau solde : ${f2(rows.at(-1).balc,' ',',')}</p>`;
  rows.forEach(r=>r.bal=null);
  return { html, truth: { rows, opening: open/100, closing: rows.at(-1).balc/100 } };
};

L.uk_od_recover = () => {
  const open = 60000; const rows = mk(24, [2026, 11, 3], open, { step: 1 });
  // make early rows dip below zero then recover with a salary at row 8
  let bal = open; rows.forEach((r, i) => { if (i === 8) { r.out = null; r.in = 4200; r.desc = 'Salary Eastgate Ltd'; } else { const c = (r.out || r.in || 10) ; if (i < 8) { r.out = Math.round(c*0.5*100)/100 + 90; r.in = null; } else if (r.out) r.out = Math.min(r.out, 300); else r.in = Math.min(r.in, 300); } const c = Math.round((r.in ? r.in : -r.out) * 100); bal += c; r.balc = bal; r.bal = bal / 100; });
  const fb = (c) => c < 0 ? f2(c) + ' OD' : f2(c);
  let last = '';
  const body = rows.map(r => { const ds = `${r.ymd[2]} ${MON[r.ymd[1]-1]} ${r.ymd[0]}`; const show = ds !== last; last = ds; return `<tr><td>${show?ds:''}</td><td>${r.desc}</td><td class="r">${r.out?f2(r.out*100):''}</td><td class="r">${r.in?f2(r.in*100):''}</td><td class="r">${fb(r.balc)}</td></tr>`; }).join('');
  const html = `<style>${css}</style><h1>Kestrel Bank plc</h1><p>Your statement: 3 Nov 2026 to 30 Nov 2026</p><table><thead><tr><th>Date</th><th>Payment type and details</th><th class="r">Money out</th><th class="r">Money in</th><th class="r">Balance</th></tr></thead><tbody><tr><td></td><td>BALANCE BROUGHT FORWARD</td><td></td><td></td><td class="r">${fb(open)}</td></tr>${body}<tr><td></td><td>BALANCE CARRIED FORWARD</td><td></td><td></td><td class="r">${fb(rows.at(-1).balc)}</td></tr></tbody></table>`;
  return { html, truth: { rows, opening: open/100, closing: rows.at(-1).bal } };
};
const b = await chromium.launch(); const pg = await b.newPage();
for (const [name, fn] of Object.entries(L)) {
  seed = 12345 + name.length * 31;
  const { html, truth } = fn();
  await pg.setContent('<!doctype html><html><body>' + html + '</body></html>');
  await pg.pdf({ path: `out/${name}.pdf`, format: 'A4', margin: { top: '15mm', bottom: '15mm', left: '12mm', right: '12mm' }, printBackground: true });
  truth.rows = truth.rows.map(r => ({ date: r.date, desc: r.desc, out: r.out, in: r.in, bal: r.bal === undefined || r.bal === null ? null : Math.round(r.bal * 100) / 100 }));
  if (name === 'card_cr' || name==='us_signed_nobal') truth.rows.forEach(r => { if (name==='card_cr') r.bal = null; });
  if (name === 'us_signed_nobal') truth.rows.forEach(r => r.bal = null);
  fs.writeFileSync(`out/${name}.json`, JSON.stringify(truth, null, 1));
}
await b.close();
