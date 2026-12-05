# Private statement converter

Runs entirely in the browser on https://datatrends.tech/statement-converter.html.

- `parse.js`: finds the transaction table, reads dates and amounts, and runs the six checks. Pure functions; no network, no DOM.
- `extract.js`: reads the text of each PDF page with pdf.js.
- `app.js`: the page (upload box, table, exports). The PDF is never sent anywhere; the page's Content-Security-Policy blocks any connection to other sites.
- `xlsx.js`: a small Excel and CSV writer.
- `pdfjs/`: pdf.js 6.5.438 legacy build from Mozilla (Apache-2.0, see `pdfjs/LICENSE`), with its character maps.

Tests: `tools/converter-tests/` (synthetic statements only, never real ones).
