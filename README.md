# datatrends.tech

Source of https://datatrends.tech. Cloudflare Pages publishes the `site/` folder and runs `functions/` (no build command, so packages are not installed). A changed setting or secret takes effect at the next deploy.

- `src/`: page sources (`*.src.html`) and `build.py`, which writes the main pages into `site/`.
- `guides-src/`: guides (`guides/<slug>.html`) and `build_guides.py`, which writes `site/guides/` and updates `sitemap.xml` and `llms.txt`.
- `./build.sh` rebuilds everything. Commit `site/` with the sources.

## AI receptionist (/receptionist)

- `lib/doc-answers/`: answers from documents and checks every figure and link. Shared with the private assistant demo.
- `lib/receptionist/`: prompt, call times, limits. `docs.js` is built from the pages by `build.sh`, so a price changed on a page changes in the receptionist. `about.md` holds the facts that are not on a page.
- `functions/api/receptionist/`: `chat`, `calls`, `message`. Uses the existing `FORMS` and `MAILER` bindings.
- Cloudflare Pages settings: secret `ANTHROPIC_API_KEY`. Optional: `RECEPTIONIST_MODEL`, `RECEPTIONIST_EFFORT`. Without the key the chat says it is taking a break, and call booking and messages still work. Delete the key to switch the chat off.
- Limits (in `lib/receptionist/http.js`): 150 chat messages a day, 40 per visitor. Set a monthly spend limit on the key's workspace in the Claude Console as the hard stop.
- `lib/vendor/anthropic.js`: the official Claude SDK as one file, built by `tools/vendor-claude/build.sh` (Cloudflare does not install packages here).
- To show the chat button on more pages, add them to `RECEPTIONIST_PAGES` in `src/build.py`.
- Tests: `node lib/doc-answers/test.mjs`, `node tools/receptionist-tests/run.mjs`, and 36 questions with `node tools/receptionist-tests/score.mjs --live https://datatrends.tech` (needs the key in place).
