# Bank Statement to Sheets (Google Sheets add-on)

A free Editor add-on for Google Sheets. The sidebar reads a typed bank or card statement PDF **in the user's browser** with the same converter code as datatrends.tech/statement-converter.html, runs the same six checks, and writes the table into a new sheet of the open spreadsheet. The statement is never sent to DataTrends.tech.

Files to paste into Apps Script: `appsscript.json` (manifest), `Code.gs` (menu + writes the sheet), `Sidebar.html` (the UI, GENERATED: run `node build.mjs`). `build.mjs` inlines `site/converter/extract.js` and `parse.js` into `Sidebar.src.html` and fills in the SHA-384 fingerprints of pdf.js. Only pdf.js (too big to ship inside) is downloaded at run time from `https://datatrends.tech/converter/pdfjs/` and refused unless it matches the fingerprint (needs the `Access-Control-Allow-Origin: *` header from PR 10). After any parser fix or pdf.js update on the site, rebuild and publish a new add-on version.

## Scopes (no paid security review needed)
- `spreadsheets.currentonly`: only the spreadsheet the add-on is opened in.
- `script.container.ui`: show the sidebar.

## Test
    python3 ../../tools/converter-tests/gen.py /tmp/conv-out
    node test/run-sidebar.cjs /tmp/conv-out ../../tools/converter-tests/review-set

Run `node build.mjs` first. The test runs the sidebar in Chromium (pdf.js served from `site/`), checks every row against the truth files, then runs the real `Code.gs` against a fake spreadsheet that refuses formula-like text written into a cell not formatted as text.

## Publish (needs the owner's OK: account-level steps)
1. In Google Drive (owner's account), create a new spreadsheet, open Extensions > Apps Script, paste the three files (show `appsscript.json` via Project Settings > "Show manifest file").
2. Test with "Test deployments" (Editor add-on) on a real statement.
3. Create a Google Cloud project, link it in Apps Script Project Settings, set the OAuth consent screen (app name "Bank Statement to Sheets", support email, privacy link datatrends.tech/privacy.html, the two scopes above). No restricted scopes are used.
4. Enable "Google Workspace Marketplace SDK" in the Cloud project, fill the app configuration (Sheets add-on, the Apps Script deployment ID) and the store listing (icon 128x128, 32x32, screenshots 1280x800, banner 220x140), then submit for review. Public listings are reviewed by Google.
