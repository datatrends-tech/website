// Builds Sidebar.html (the file pasted into Apps Script) from Sidebar.src.html:
// inlines the converter code from site/converter and fills in the pdf.js fingerprints.
// node build.mjs
import fs from 'fs'; import crypto from 'crypto'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const conv = path.resolve(here, '../../site/converter');
const strip = (f) => fs.readFileSync(path.join(conv, f), 'utf8').replace(/^export\s+/gm, '');
const sri = (f) => 'sha384-' + crypto.createHash('sha384').update(fs.readFileSync(path.join(conv, f))).digest('base64');
let s = fs.readFileSync(path.join(here, 'Sidebar.src.html'), 'utf8');
const code = '// ---- from site/converter/extract.js ----\n' + strip('extract.js') + '\n// ---- from site/converter/parse.js ----\n' + strip('parse.js') + '\n// ---- end of converter code ----';
if (/<\/script/i.test(code)) throw new Error('converter code contains </script');
s = s.replace('/*@@CONVERTER@@*/', () => code).replace('@@SRI_PDF@@', sri('pdfjs/pdf.min.mjs')).replace('@@SRI_WORKER@@', sri('pdfjs/pdf.worker.min.mjs'));
fs.writeFileSync(path.join(here, 'Sidebar.html'), s);
console.log('Sidebar.html', s.length, 'bytes');
