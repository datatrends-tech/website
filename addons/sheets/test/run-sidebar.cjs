// Test the Sheets add-on sidebar in Chromium with the converter test statements.
// node run-sidebar.cjs DIR [DIR...]   (DIR holds NAME.pdf + NAME.json truth files)
// The sidebar loads the converter from datatrends.tech; here those requests are served from ../../../site.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), vm = require('vm');
const SITE = path.resolve(__dirname, '../../../site');
const SIDEBAR = fs.readFileSync(path.resolve(__dirname, '../Sidebar.html'), 'utf8'); if (SIDEBAR.includes('@@')) throw new Error('run build.mjs first');
const CODE = fs.readFileSync(path.resolve(__dirname, '../Code.gs'), 'utf8');

// A tiny fake of SpreadsheetApp, enough to run writeStatement.
function fakeSheets() {
  const sheets = {};
  const range = (sh, r, c, nr = 1, nc = 1) => ({
    setValues(v) { v.forEach((row, i) => row.forEach((x, j) => { if (typeof x === 'string' && /^[=+\-@]/.test(x) && sh.fmt[(r + i) + ',' + (c + j)] !== '@') throw new Error('formula-like text written without text format'); })); if (v.length !== nr || v.some((row) => row.length !== nc)) throw new Error('bad shape ' + nr + 'x' + nc); v.forEach((row, i) => row.forEach((x, j) => { sh.cells[(r + i) + ',' + (c + j)] = x; })); return this; },
    setValue(x) { sh.cells[r + ',' + c] = x; return this; },
    setFontWeight() { return this; }, setBackground() { return this; }, setNumberFormat(f) { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) sh.fmt[(r + i) + ',' + (c + j)] = f; return this; },
  });
  const ss = {
    getSheetByName: (n) => sheets[n] || null,
    insertSheet(n) { const sh = { name: n, cells: {}, fmt: {}, getRange: (r, c, nr, nc) => range(sh, r, c, nr, nc), setFrozenRows() {}, autoResizeColumns() {}, setColumnWidth() {}, getName: () => n }; sheets[n] = sh; return sh; },
    setActiveSheet() {},
  };
  return { ss, sheets };
}

(async () => {
  const dirs = process.argv.slice(2);
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  await ctx.route('https://datatrends.tech/converter/**', async (route) => {
    const p = path.join(SITE, new URL(route.request().url()).pathname);
    if (!fs.existsSync(p)) return route.fulfill({ status: 404, body: 'nf' });
    const type = p.endsWith('.mjs') || p.endsWith('.js') ? 'text/javascript' : 'application/octet-stream';
    route.fulfill({ status: 200, body: fs.readFileSync(p), headers: { 'content-type': type, 'access-control-allow-origin': '*' } });
  });
  await ctx.route('https://n-test-0lu-script.googleusercontent.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: SIDEBAR }));
  let fails = 0, total = 0;
  for (const dir of dirs) {
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
      const name = f.replace('.json', ''); const truth = JSON.parse(fs.readFileSync(path.join(dir, f)));
      total++;
      const page = await ctx.newPage();
      await page.addInitScript(() => { window.__sent = null; window.google = { script: { run: new Proxy({}, { get(t, k) { const api = { _ok: null, withSuccessHandler(fn) { this._ok = fn; return this; }, withFailureHandler() { return this; }, writeStatement(p) { window.__sent = p; setTimeout(() => this._ok && this._ok('Sheet'), 0); } }; return typeof api[k] === 'function' ? api[k].bind(api) : api[k]; } }) } }; });
      await page.goto('https://n-test-0lu-script.googleusercontent.com/sidebar');
      await page.setInputFiles('#file', path.join(dir, name + '.pdf'));
      await page.waitForFunction(() => !document.querySelector('#result').hidden || /bad/.test(document.querySelector('#status').className), null, { timeout: 30000 });
      const statusText = await page.textContent('#status');
      const errs = [];
      if (truth.scanned) {
        if (!/scanned/.test(statusText)) errs.push('scanned file not reported: ' + statusText);
      } else {
        await page.click('#insert');
        await page.waitForFunction(() => window.__sent, null, { timeout: 5000 });
        const p = await page.evaluate(() => window.__sent);
        if (p.rows.length !== truth.rows.length) errs.push('rows ' + p.rows.length + ' vs ' + truth.rows.length);
        const toIso = (s) => (s === '' ? '' : new Date((s - 25569) * 86400000).toISOString().slice(0, 10));
        let bad = 0;
        p.rows.forEach((r, i) => { const t = truth.rows[i]; if (!t) return;
          if (toIso(r[0]) !== t.date || (r[2] === '' ? null : r[2]) !== (t.out || null) || (r[3] === '' ? null : r[3]) !== (t.in || null)) { bad++; if (bad <= 2) errs.push('row ' + (i + 1) + ': ' + JSON.stringify(r.slice(0, 5)) + ' vs ' + JSON.stringify(t)); } });
        
        // run the real Code.gs against the fake spreadsheet, twice (second name must not clash)
        const { ss, sheets } = fakeSheets();
        const sandbox = { SpreadsheetApp: { getActiveSpreadsheet: () => ss } };
        vm.createContext(sandbox); vm.runInContext(CODE, sandbox);
        const n1 = sandbox.writeStatement(p), n2 = sandbox.writeStatement(p);
        if (n1 === n2) errs.push('sheet names clash');
        const sh = sheets[n1];
        if (sh.cells['1,1'] !== 'Date' || sh.cells[(p.rows.length + 1) + ',2'] !== p.rows[p.rows.length - 1][1]) errs.push('sheet content wrong');
      }
      console.log((errs.length ? 'FAIL ' : 'PASS ') + name + (errs.length ? ': ' + errs.join(' | ') : ''));
      if (errs.length) fails++;
      await page.close();
    }
  }
  await browser.close();
  console.log(fails ? fails + ' of ' + total + ' failed' : 'all ' + total + ' passed');
  process.exit(fails ? 1 : 0);
})();
