# doc-answers

Answers questions only from documents you give it, and checks every price, number, percentage, email
address and link in the answer against those documents before anyone sees it. Plain JavaScript (ES
module), no packages, works in Node 18+ and Cloudflare. Used by the website receptionist
(`lib/receptionist`) and by the private AI assistant demo.

```js
import { parseDocs, answer } from './index.js';
const sections = parseDocs([{ id: 'fees', title: 'Fees', url: '', text: markdown }]);   // splits at "## "
const r = await answer({ question, history, sections, intro: 'You help staff at ...', model, maxChars: 12000 });
// r = { reply, sources: [{ id, title, heading, url }], answered, extra, problems, attempts }
```

- `model` is your function: `async ({ system, messages, schema }) => object matching schema`, or null.
  For a local model, send `schema` as the JSON output format your server supports and parse the reply.
- `maxChars` limits how much document text goes to the model (word search picks the best sections).
  Leave it out to send everything.
- A draft with an unsupported figure is retried once, then replaced by `fallback`. `problems` says why.
- Limit: the check catches invented figures and contacts. It does not catch a wrong sentence that has
  no figure in it, or a right figure used for the wrong thing. Test for those with real questions.

Tests: `node lib/doc-answers/test.mjs`
