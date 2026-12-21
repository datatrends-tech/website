"""Build DataTrends.tech guides.

Usage: python3 build_guides.py <site_src_dir> <out_dir>
  site_src_dir: website-v2-src (HEADER/FOOTER are read from its build.py)
  out_dir:      the built site folder (website-v2); guides go to out_dir/guides/

Each guide is src/guides/<slug>.html: a JSON block between <!--META and META-->,
then the article body (HTML). CTA blocks: {{CTA:chatbot}}, {{CTA:checklist}},
{{CTA:playbook}}, {{CTA:accuracy}}, {{CTA:converter}}, {{CTA:kids}}, {{CTA:kidsend}}, {{CTA:cra}}, {{CTA:legalai}}. Related links: {{RELATED}}.
"""
import json, re, sys, pathlib, datetime, html

HERE = pathlib.Path(__file__).resolve().parent
SITE_SRC = pathlib.Path(sys.argv[1]).resolve()
OUT = pathlib.Path(sys.argv[2]).resolve()

bsrc = (SITE_SRC / 'build.py').read_text()
HEADER = re.search(r"HEADER='''(.*?)'''", bsrc, re.S).group(1)
FOOTER = re.search(r"FOOTER='''(.*?)'''", bsrc, re.S).group(1)

def up(fragment):
    """Make root-relative site links work from /guides/."""
    return re.sub(r'(href|src)="(?!https?:|mailto:|#|/|\.\./)([^"]*)"', r'\1="../\2"', fragment)

hdr = up(HEADER.format(a='', s='', r='', t='', f='', b='').replace('{CTA}', '<a class="btn btn-primary" href="index.html#contact">Free 10-question test</a>'))
hdr = hdr.replace('<a href="../guides/">Guides</a><a href="../index.html#about">About</a>\n', '<a href="../guides/" aria-current="page">Guides</a><a href="../index.html#about">About</a>\n', 1)
# add a Guides link to the nav if the site build has not got one yet
if 'guides/' not in hdr:
    hdr = hdr.replace('<a href="../index.html#about">About</a>\n<a class="btn',
                      '<a href="../guides/" aria-current="page">Guides</a><a href="../index.html#about">About</a>\n<a class="btn', 1)
    hdr = hdr.replace('<a href="../index.html#about">About</a><a href="../index.html#faq">FAQ</a>',
                      '<a href="../guides/">Guides</a><a href="../index.html#about">About</a><a href="../index.html#faq">FAQ</a>', 1)
ftr = up(FOOTER)
if 'guides/' not in ftr:
    ftr = ftr.replace('<li><a href="../books.html">', '<li><a href="../guides/">Guides</a></li><li><a href="../books.html">', 1)

UTM = 'utm_source=datatrends.tech&utm_medium=guide&utm_campaign={slug}'
CHECKLIST = 'https://preview.mailerlite.io/forms/2838072/205665639486981354/share'
PLAYBOOK = 'https://booktrend.gumroad.com/l/bookkeepers-ai-playbook'
REPO = 'https://github.com/datatrends-tech/chatbot-checkup'
SHEET = REPO + '/raw/main/templates/Chatbot_Checkup_Quick_Check.xlsx'
KIDS = 'https://booktrend.gumroad.com/l/what-is-ai-kids'

def cta(kind, slug):
    u = UTM.format(slug=slug)
    if kind == 'chatbot':
        return (f'<aside class="callout guide-cta"><p><b>Test your own bot this week.</b> Chatbot Checkup is our free, open-source checker. '
                f'Start with the 10-question spreadsheet (it scores itself in Excel or Google Sheets), or run the full tool on your computer with no API key.</p>'
                f'<p class="btn-row"><a class="btn btn-primary" href="{SHEET}">Download the free spreadsheet</a> '
                f'<a class="btn" href="../free-tools.html">About Chatbot Checkup</a></p></aside>')
    if kind == 'accuracy':
        return ('<aside class="callout guide-cta"><p><b>Want a second pair of eyes?</b> Our AI Accuracy Check tests your assistant on 50 real customer questions, '
                'labels every answer, finds the cause of each failure and gives you a fix list. Start with a free 10-question test.</p>'
                '<p class="btn-row"><a class="btn btn-primary" href="../index.html#contact">Ask for a free 10-question test</a> '
                '<a class="btn" href="../sample-report.html">See a sample report</a></p></aside>')
    if kind == 'checklist':
        return (f'<aside class="callout guide-cta"><p><b>Free: the Client-Data AI Safety Checklist.</b> One page for bookkeeping and accounting firms: '
                f'which AI plan to use, what never to paste, and how to handle client documents.</p>'
                f'<p class="btn-row"><a class="btn btn-primary" href="{CHECKLIST}?{u}">Get the free checklist</a></p></aside>')
    if kind == 'playbook':
        return (f'<aside class="callout guide-cta"><p><b>The Bookkeeper\'s AI Playbook</b> gives you 12 tested AI workflows for a small firm '
                f'(bank statements, receipts, client emails, month-end notes and more), each with a copy-ready prompt and a quick check like the one on this page. '
                f'22 pages, PDF, US$47.</p>'
                f'<p class="btn-row"><a class="btn btn-primary" href="{PLAYBOOK}?{u}">See the Playbook</a></p></aside>')
    if kind == 'converter':
        return ('<aside class="callout guide-cta"><p><b>Free: convert a PDF statement to Excel without uploading it.</b> Our converter runs '
                'inside your browser, so the statement stays on your computer, and it runs the balance check and five more checks for you. '
                'Typed PDFs only; no sign-up.</p>'
                '<p class="btn-row"><a class="btn btn-primary" href="../statement-converter.html">Open the free converter</a></p></aside>')
    if kind == 'kids':
        return (f'<aside class="callout guide-cta"><p><b>Want this as a printable?</b> The What Is AI? Activity Pack has 16 screen-free activities for ages 8 to 12 '
                f'(sort it, be the AI, spot the mistake, fair or unfair and more), a fact-check poster and a quiz. 24 pages, PDF, US Letter and A4.</p>'
                f'<p class="btn-row"><a class="btn btn-primary" href="{KIDS}?{u}">See the activity pack</a></p></aside>')
    if kind == 'kidsend':
        return (f'<aside class="callout guide-cta"><p><b>Keep going after the monster cards.</b> The What Is AI? Activity Pack turns the next steps into 16 printable, '
                f'screen-free activities: how AI learns, why it can sound sure and still be wrong, unfair examples, and what never to type into a chatbot.</p>'
                f'<p class="btn-row"><a class="btn btn-primary" href="{KIDS}?{u}">Get the printable pack</a></p></aside>')
    if kind == 'cra':
        return ('<aside class="callout guide-cta"><p><b>Make devices, firmware or apps that sell into the EU?</b> We are collecting real questions from small makers, '
                'especially in India, to build a free plain-English Cyber Resilience Act starter checklist. Send us yours and tell us what you make. '
                'This is not legal advice and we do not certify products.</p>'
                '<p class="btn-row"><a class="btn btn-primary" href="../index.html#contact">Send your CRA question</a></p></aside>')
    if kind == 'legalai':
        return ('<aside class="callout guide-cta"><p><b>Want this test run on the AI tool your firm uses?</b> Our AI Accuracy Check builds a question set with known answers, '
                'runs it on your tool, labels every answer and gives you a fix list. We check AI accuracy, not the law: this is not legal advice. '
                'Start with a free 10-question test.</p>'
                '<p class="btn-row"><a class="btn btn-primary" href="../index.html#contact">Ask for a free 10-question test</a> '
                '<a class="btn" href="../sample-report.html">See a sample report</a></p></aside>')
    raise ValueError(kind)

AUTHOR = {"@type": "Person", "name": "Kanthi Kiran Sirra, PhD",
          "url": "https://datatrends.tech/#about",
          "sameAs": ["https://www.linkedin.com/in/kanthi-kiran-sirra/", "https://www.youtube.com/@KanthiKiranAI"]}

PAGE = '''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title_tag}</title>
<link rel="canonical" href="{url}">
<meta name="description" content="{desc}">
<meta property="og:type" content="article">
<meta property="og:title" content="{h1}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="https://datatrends.tech/og-image.png">
<link rel="icon" href="../favicon.ico">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Next:wght@400;500;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../styles.css">
<style>
.guide-meta{{color:var(--ink-2);font-size:.95rem;margin-top:14px}}
.answer-box{{border-left:4px solid var(--ink);padding:14px 20px;margin:8px 0 28px;background:#fff}}
.answer-box p{{margin:0}}
.prose ol{{padding-left:22px;display:grid;gap:8px;margin-top:10px}}
.prose pre{{white-space:pre-wrap;background:#f4f1ea;border-radius:10px;padding:14px 16px;font-size:.92rem;margin:14px 0;overflow-x:auto}}
.prose code{{font-size:.92em;background:#f4f1ea;padding:1px 5px;border-radius:4px}}
.prose pre code{{background:none;padding:0}}
.prose table.data{{margin:18px 0}}
.guide-cta .btn-row{{margin-top:12px}}
.related{{margin-top:40px}}
</style>
<script type="application/ld+json">{ld}</script>
</head>
<body>
{header}
<main id="main">
<article>
<section class="page-head"><div class="wrap prose"><p class="small"><a href="./">Guides</a> · {topic}</p><h1>{h1}</h1><p class="lede">{lede}</p>
<p class="guide-meta">By <a href="../index.html#about">Kanthi Kiran Sirra, PhD</a> (PhD in AI, founder of DataTrends.tech) · Updated <time datetime="{updated}">{updated_h}</time> · {minutes} min read</p></div></section>
<section class="band-tight" style="padding-top:0"><div class="wrap prose">
{body}
</div></section>
</article>
</main>
{footer}
</body>
</html>
'''

INDEX = '''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Guides: testing AI chatbots and using AI safely in small firms · DataTrends.tech</title>
<link rel="canonical" href="https://datatrends.tech/guides/">
<meta name="description" content="Practical, tested guides on checking AI chatbots for wrong answers and using AI safely with client documents. Written by Kanthi Kiran Sirra, PhD in AI.">
<link rel="icon" href="../favicon.ico">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Next:wght@400;500;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../styles.css">
<style>.guide-list{{list-style:none;padding:0;display:grid;gap:22px;margin-top:24px}}.guide-list li{{border-top:1px solid #ddd;padding-top:18px}}.guide-list h2{{font-size:1.25rem;margin:0 0 6px}}.guide-list p{{margin:0}}</style>
</head>
<body>
{header}
<main id="main">
<section class="page-head"><div class="wrap prose"><h1>Guides</h1><p class="lede">Practical guides on testing AI chatbots and using AI safely with client documents. Every guide is built on tests we ran ourselves, and says where those tests stop.</p></div></section>
<section class="band-tight" style="padding-top:0"><div class="wrap prose">
<ul class="guide-list">
{items}
</ul>
</div></section>
</main>
{footer}
</body>
</html>
'''

def load(p):
    t = p.read_text()
    m = re.match(r'\s*<!--META(.*?)META-->(.*)', t, re.S)
    meta = json.loads(m.group(1)); meta['body'] = m.group(2).strip(); meta['slug'] = p.stem
    return meta

def main():
    guides = [load(p) for p in sorted((HERE / 'guides').glob('*.html'))]
    guides = [g for g in guides if g.get('status', 'publish') == 'publish']
    guides.sort(key=lambda g: g['published'], reverse=True)
    by_slug = {g['slug']: g for g in guides}
    (OUT / 'guides').mkdir(parents=True, exist_ok=True)
    for g in guides:
        slug = g['slug']; url = f'https://datatrends.tech/guides/{slug}'
        body = g['body']
        body = re.sub(r'\{\{CTA:(\w+)\}\}', lambda m: cta(m.group(1), slug), body)
        rel = [by_slug[s] for s in g.get('related', []) if s in by_slug]
        rel_html = ''
        if rel:
            rel_html = '<nav class="related" aria-label="Related guides"><h2>Related guides</h2><ul>' + ''.join(
                f'<li><a href="{r["slug"]}.html">{html.escape(r["h1"])}</a></li>' for r in rel) + '</ul></nav>'
        body = body.replace('{{RELATED}}', rel_html)
        words = len(re.sub(r'<[^>]+>', ' ', body).split())
        ld = [{"@context": "https://schema.org", "@type": "Article", "headline": g['h1'], "description": g['desc'],
               "datePublished": g['published'], "dateModified": g.get('updated', g['published']),
               "author": AUTHOR, "publisher": {"@type": "Organization", "name": "DataTrends.tech", "url": "https://datatrends.tech/"},
               "mainEntityOfPage": url, "image": "https://datatrends.tech/og-image.png"}]
        if g.get('faq'):
            ld.append({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
                {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in g['faq']]})
        upd = g.get('updated', g['published'])
        page = PAGE.format(title_tag=html.escape(g['title']), url=url, desc=html.escape(g['desc'], quote=True), h1=html.escape(g['h1']),
                           lede=g['lede'], topic=html.escape(g['topic']), updated=upd,
                           updated_h=datetime.date.fromisoformat(upd).strftime('%-d %B %Y'),
                           minutes=max(3, round(words / 220)), body=body, header=hdr, footer=ftr,
                           ld=json.dumps(ld if len(ld) > 1 else ld[0], ensure_ascii=False))
        (OUT / 'guides' / f'{slug}.html').write_text(page)
        print('built guides/%s.html (%d words)' % (slug, words))
    items = '\n'.join(f'<li><p class="small">{html.escape(g["topic"])}</p><h2><a href="{g["slug"]}.html">{html.escape(g["h1"])}</a></h2><p>{html.escape(g["desc"])}</p></li>' for g in guides)
    (OUT / 'guides' / 'index.html').write_text(INDEX.format(header=hdr, footer=ftr, items=items))
    # sitemap + llms.txt
    sm = OUT / 'sitemap.xml'
    if sm.exists():
        s = re.sub(r'\s*<url><loc>https://datatrends.tech/guides/[^<]*</loc>.*?</url>', '', sm.read_text())
        add = f"  <url><loc>https://datatrends.tech/guides/</loc><lastmod>{guides[0]['published']}</lastmod></url>\n" + ''.join(
            f"  <url><loc>https://datatrends.tech/guides/{g['slug']}</loc><lastmod>{g.get('updated', g['published'])}</lastmod></url>\n" for g in guides)
        sm.write_text(s.replace('</urlset>', add + '</urlset>'))
    lt = OUT / 'llms.txt'
    if lt.exists():
        s = lt.read_text().split('\n## Guides')[0].rstrip() + '\n\n## Guides\n' + ''.join(
            f"- [{g['h1']}](https://datatrends.tech/guides/{g['slug']}): {g['desc']}\n" for g in guides)
        lt.write_text(s)
    print('updated sitemap.xml, llms.txt')

main()
