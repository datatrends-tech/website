# Daily guide run (weekdays, 05:37 IST)

Goal: publish ONE high-quality guide on datatrends.tech/guides/ that targets a specific search question big sites answer badly, and leads readers to our products. Plan and rules: /mnt/project-files/money-plan/datatrends-guides/GUIDES_PLAN.md (read it first).

## Rules (hard)
- Brand spelling "DataTrends.tech". Byline is Kanthi Kiran Sirra, PhD (PhD in AI). He is NOT an accountant, lawyer or doctor: no accounting, tax, legal or medical advice. Stay on AI accuracy, testing and data checking.
- Every guide must contain something only we have: a small test we ran today (Claude via a subagent with model "haiku" acting as the bot; `claude -p` is NOT signed in inside the cloud container, so do not rely on it; synthetic data, cheap models first), real numbers from our earlier tests (chatbot-checkup demo reports, playbook prompt-tests), or a worked formula/prompt we verified. If no topic in the queue has such an angle today, SKIP publishing and say why in the report. Never pad, never invent numbers, quotes, studies or customers.
- Plain British-leaning English, short sentences, no em dashes, no hype. 900 to 1,600 words. Answer box at the top, FAQ at the end (3 items, also in META "faq").
- CTAs: use the markers {{CTA:chatbot}}, {{CTA:accuracy}}, {{CTA:checklist}}, {{CTA:playbook}}, {{CTA:converter}} (one mid-article where readers drop off, one at the end). End with {{RELATED}}.
- Weekly mix: Mon/Wed chatbot testing, Tue/Thu bookkeeping AI, Fri either (kids/teachers AI from week 3, linking the $9 What Is AI pack https://booktrend.gumroad.com/l/what-is-ai-kids).
- CRA test lane (his yes 18 Dec 2026): on Fri 25 Dec, Fri 1 Jan and Fri 8 Jan the Friday guide comes from the "Cyber Resilience Act test lane" in TOPICS.md (in that order), not the kids lane. After the third, tell the coordinator and go back to the normal mix.
- Commits authored as Kanthi Kiran Sirra <175076774+kanthi-datatrends@users.noreply.github.com>, with NO Claude co-author or session trailers.

## Statement converter (live and free since 5 Dec 2026; demand test runs to 2 Feb 2027)
- The free in-browser converter is live at site/statement-converter.html (code in site/converter/, tests in tools/converter-tests/). Its two forms (converter-waitlist, converter-price-interest; handled by functions/_middleware.js on Cloudflare) are the demand test: do not rename or remove them.
- The six "converter test" topics at the top of the Bookkeeping lane in TOPICS.md go first on Tue/Thu. Each ends with {{CTA:converter}} and keeps one {{CTA:playbook}} or {{CTA:checklist}} mid-article.
- We have no real bank statements. Test only on synthetic statements we make in a bank's general layout (tools/converter-tests/gen.py shows how), say so in the guide, and never claim a result for a real bank's statement. Do not use bank logos. Do not name or run down a competitor's product.
- A guide may show the converter's result on that synthetic statement, but only what you actually ran. If it gets rows wrong, say so honestly, log it in PUBLISH_LOG.md, and do not change the converter code in the daily run.
- The converter only reads typed PDFs. Never write that it reads scans, or that it is accounting advice.

## Steps
0. Check PUBLISH_LOG.md: if the previous weekday has no entry, publish that missing guide too (date it today, note "backfill" in the log), so no weekday is skipped.
1. Read guides-src/TOPICS.md. Pick the top unchecked topic for today's lane. If /mnt/project-files/money-plan/datatrends-guides/gsc/ has a recent Search Console export, prefer a query with impressions but few clicks (write a new guide or improve the matching one).
2. Search the web for the query; note what the top results miss.
3. Run the small test if the topic needs one; save inputs/outputs under /mnt/project-files/money-plan/datatrends-guides/tests/<slug>/.
4. Write guides-src/guides/<slug>.html (copy the META format of an existing guide; "published" = today's date; add "related" slugs).
5. Second-model check: spawn a subagent with model "sonnet" to review the built page against your data (claims, numbers, formulas, scope, slop, SEO). Apply its fixes; if it says REWRITE, rewrite once or skip.
6. Add the new slug to the "related" list of 1 or 2 older guides on the same lane (internal links), then run ./build.sh. Then run `git checkout site/books.html site/expert-book.html` (build.sh rebuilds both from a stale src and undoes live edits), unless they changed on purpose. `git status` should show only guide files, llms.txt and sitemap.xml under site/. Screenshot the page with Playwright at 390px and 1280px and look at it.
7. Commit (tick the topic in TOPICS.md in the same commit). Push to main: `git push origin HEAD:main`. Hosting moved to Cloudflare Pages on 8 Dec 2026 (the Netlify deploy hold is lifted): Pages builds main and serves site/ at datatrends.tech, and every other branch only gets a preview at <branch>.datatrends.pages.dev. Pages serves clean URLs (/guides/<slug>), so check the page there, not only the .html path.
8. Append one line to /mnt/project-files/money-plan/datatrends-guides/PUBLISH_LOG.md: date, slug, target query, test used, reviewer verdict.
