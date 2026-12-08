/**
 * Bank Statement to Sheets, by DataTrends.tech.
 * The statement PDF is read inside the sidebar (in the user's browser) with pdf.js.
 * This script only receives the finished table and writes it into the open spreadsheet.
 * Scopes: this spreadsheet only, plus the sidebar. No Drive, no Gmail, no outside calls.
 */

function onInstall(e) { onOpen(e); }

function onOpen(e) {
  SpreadsheetApp.getUi().createAddonMenu()
    .addItem('Convert a bank statement PDF', 'showSidebar')
    .addToUi();
}

function showSidebar() {
  var html = HtmlService.createHtmlOutputFromFile('Sidebar').setTitle('Bank Statement to Sheets');
  SpreadsheetApp.getUi().showSidebar(html);
}

/** A sheet name that is free in this spreadsheet. */
function freeSheetName_(ss, base) {
  base = String(base || 'Statement').replace(/[\[\]\*\?\/\\:]/g, ' ').replace(/^'+|'+$/g, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Statement';
  var name = base, n = 2;
  while (ss.getSheetByName(name)) name = base + ' (' + (n++) + ')';
  return name;
}

var MAX_ROWS_ = 20000;
function text_(v) { return v === null || v === undefined ? '' : String(v); }
function num_(v) { return v === '' || v === null || v === undefined ? '' : (typeof v === 'number' && isFinite(v) ? v : ''); }

/**
 * Writes one converted statement into a new sheet.
 * payload = { name, head: [8 labels], rows: [[dateSerial|'', desc, out, in, bal, dateAsPrinted, page, notes], ...],
 *             checks: [[check, result, detail], ...], facts: [[label, value], ...] }
 * Text columns are set to plain-text format BEFORE writing, so nothing is read as a date, number or formula.
 */
function writeStatement(payload) {
  if (!payload || !payload.head || payload.head.length !== 8) throw new Error('Unexpected data from the sidebar.');
  var rows = payload.rows || [], checks = payload.checks || [], facts = payload.facts || [];
  if (rows.length > MAX_ROWS_) throw new Error('Too many rows (' + rows.length + ').');
  var clean = rows.map(function (r) {
    if (!r || r.length !== 8) throw new Error('Unexpected row from the sidebar.');
    return [num_(r[0]), text_(r[1]), num_(r[2]), num_(r[3]), num_(r[4]), text_(r[5]), num_(r[6]), text_(r[7])];
  });
  checks = checks.slice(0, 50).map(function (r) { return [text_(r[0]), text_(r[1]), text_(r[2])]; });
  facts = facts.slice(0, 50).map(function (r) { return [text_(r[0]), text_(r[1])]; });

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.insertSheet(freeSheetName_(ss, payload.name));
  var w = 8;
  sh.getRange(1, 1, 1, w).setNumberFormat('@').setValues([payload.head.map(text_)]).setFontWeight('bold').setBackground('#E6EDFC');
  if (clean.length) {
    var n = clean.length;
    sh.getRange(2, 1, n, 1).setNumberFormat('yyyy-mm-dd');
    sh.getRange(2, 2, n, 1).setNumberFormat('@');
    sh.getRange(2, 3, n, 3).setNumberFormat('#,##0.00;-#,##0.00');
    sh.getRange(2, 6, n, 1).setNumberFormat('@');
    sh.getRange(2, 7, n, 1).setNumberFormat('0');
    sh.getRange(2, 8, n, 1).setNumberFormat('@');
    sh.getRange(2, 1, n, w).setValues(clean);
  }
  sh.setFrozenRows(1);
  // Checks and totals to the right of the table, so each statement stays on one tab.
  var col = w + 2, r = 1;
  sh.getRange(r, col, 1, 3).setNumberFormat('@').setValues([['Check', 'Result', 'Detail']]).setFontWeight('bold').setBackground('#E6EDFC');
  if (checks.length) sh.getRange(r + 1, col, checks.length, 3).setNumberFormat('@').setValues(checks);
  r += checks.length + 2;
  if (facts.length) {
    sh.getRange(r, col, facts.length, 2).setNumberFormat('@').setValues(facts);
    sh.getRange(r, col, facts.length, 1).setFontWeight('bold');
  }
  r += facts.length + 1;
  sh.getRange(r, col).setNumberFormat('@').setValue('Made with Bank Statement to Sheets by DataTrends.tech. It copies what the statement says; it is not accounting or tax advice.');
  sh.autoResizeColumns(1, w);
  sh.setColumnWidth(2, 340);
  sh.setColumnWidth(col + 2, 420);
  ss.setActiveSheet(sh);
  return sh.getName();
}
