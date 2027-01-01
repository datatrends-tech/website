import random,re,pathlib
HEADER='''<a href="#main" class="skip">Skip to content</a>
<header class="site-header"><div class="wrap">
<a class="logo" href="index.html"><img src="mark.svg" alt="" width="44" height="29">DataTrends</a>
<nav class="site-nav" aria-label="Main">
<a href="index.html#services"{s}>Services</a><a href="chatbot-audit.html"{a}>Chatbot audit</a><a href="sample-report.html"{r}>Sample report</a><a href="trust.html"{t}>Security</a><a href="free-tools.html"{f}>Free tool</a><a href="guides/">Guides</a><a href="expert-book.html"{b}>Books</a><a href="index.html#about">About</a>
{{CTA}}
</nav></div>
<div class="wrap mobile-nav" aria-label="Pages"><a href="index.html#services">Services</a><a href="chatbot-audit.html">Chatbot audit</a><a href="sample-report.html">Sample report</a><a href="trust.html">Security</a><a href="free-tools.html">Free tool</a><a href="guides/">Guides</a><a href="expert-book.html">Books</a><a href="index.html#about">About</a><a href="index.html#faq">FAQ</a></div></header>'''
FOOTER='''<footer class="site-footer"><div class="wrap">
<div class="foot-grid">
<div><a class="logo" href="index.html" style="color:#fff">DataTrends</a><p style="margin-top:12px;max-width:36ch">AI, tested properly. Accuracy testing, fixes and document automation for professional firms. Led by Kanthi Kiran Sirra, PhD.</p></div>
<div><h3>Services</h3><ul><li><a href="chatbot-audit.html">Chatbot Accuracy Audit</a></li><li><a href="index.html#services">Client Document Autopilot</a></li><li><a href="sample-report.html">Sample report</a></li><li><a href="index.html#contact">Free 10-question test</a></li><li><a href="free-tools.html">Chatbot Checkup (free tool)</a></li><li><a href="guides/">Guides</a></li><li><a href="books.html">DataTrends Books</a></li><li><a href="expert-book.html">Expert Book Service</a></li><li><a href="video-ads.html">AI video ads</a></li></ul></div>
<div><h3>Company</h3><ul><li><a href="index.html#about">About</a></li><li><a href="trust.html">Security and trust</a></li><li><a href="privacy.html">Privacy notice</a></li><li><a href="https://www.linkedin.com/in/kanthi-kiran-sirra/">LinkedIn</a></li><li><a href="https://www.youtube.com/@KanthiKiranAI">YouTube</a></li></ul></div>
</div>
<div class="foot-base"><span>© 2026 DataTrends</span><span><a href="mailto:hello@datatrends.tech">hello@datatrends.tech</a></span></div>
</div></footer>'''
def strip(seed,n,red,hatch):
    random.seed(seed); cells=['']*n
    idx=random.sample(range(n),red+hatch)
    for i in idx[:red]: cells[i]='r'
    for i in idx[red:]: cells[i]='h'
    pct=round(100*(n-red-hatch)/n)
    return cells,pct
def strips():
    out=['<div class="strips">']
    for lab,seed,r,h in [('Assistant A',3,9,4),('Assistant B',7,3,2),('Assistant C',11,0,1)]:
        cells,pct=strip(seed,40,r,h)
        col='var(--green)' if pct>=95 else ('var(--red)' if pct<85 else 'var(--ink)')
        cs=''.join(f'<i class="{c}" style="animation-delay:{0.04*k:.2f}s"></i>' if c else f'<i style="animation-delay:{0.04*k:.2f}s"></i>' for k,c in enumerate(cells))
        out.append(f'<div class="strip-row"><span class="strip-lab">{lab}</span><div class="strip" style="grid-template-columns:repeat(40,1fr)" role="img" aria-label="{lab}: {pct}% correct">{cs}</div><span class="strip-pct" style="color:{col}">{pct}%</span></div>')
    out.append('</div>'); return '\n'.join(out)
# Pages with the AI receptionist's chat button (its own page shows the chat in the page).
# Never add statement-converter.html: that page promises that nothing is sent anywhere.
RECEPTIONIST_PAGES={'receptionist.html','index.html','chatbot-audit.html','trust.html','expert-book.html','video-ads.html'}
for src in pathlib.Path('.').glob('*.src.html'):  # run from src/, outputs to ../site
    name=src.name.replace('.src','')
    h=src.read_text()
    cur={'chatbot-audit.html':'a','index.html':'s','sample-report.html':'r','trust.html':'t','free-tools.html':'f','expert-book.html':'b'}.get(name,'')
    hdr=HEADER.format(**{k:(' aria-current="page"' if k==cur else '') for k in 'asrtfb'})
    cta='<a class="btn btn-primary" href="#contact">Get a Book Plan</a>' if cur=='b' else ('<a class="btn btn-primary" href="#contact">Free Lead Leak Check</a>' if name=='automations.html' else '<a class="btn btn-primary" href="#contact">Get a video ad</a>' if name=='video-ads.html' else '<a class="btn btn-primary" href="index.html#contact">Free 10-question test</a>')
    hdr=hdr.replace('{CTA}',cta)
    h=h.replace('{{HEADER}}',hdr).replace('{{FOOTER}}',FOOTER).replace('{{STRIPS}}',strips())
    if name in RECEPTIONIST_PAGES: h=h.replace('</body>','<script src="receptionist.js" defer></script>\n</body>')
    pathlib.Path('../site',name).write_text(h)
    print('built',name)
# crawl files (added 30 Nov 2026 after the site check)
W=pathlib.Path('../site')
W.joinpath('robots.txt').write_text("User-agent: *\nAllow: /\n\nSitemap: https://datatrends.tech/sitemap.xml\n")
import datetime; today=datetime.date.today().isoformat()
urls=''.join(f"  <url><loc>https://datatrends.tech/{u}</loc><lastmod>{today}</lastmod></url>\n" for u in ['','chatbot-audit','chatbot-checklist','sample-report','trust','free-tools','statement-converter','books','expert-book','video-ads','privacy'])
W.joinpath('sitemap.xml').write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}</urlset>\n')
W.joinpath('llms.txt').write_text("""# DataTrends
> DataTrends (datatrends.tech) is run by Dr Kanthi Kiran Sirra (PhD in AI). We test AI assistants and chatbots for accuracy before a firm's clients rely on them, and we build document automation for accounting and bookkeeping firms. Work is remote, for firms worldwide.

## Pages
- [Home and services](https://datatrends.tech/): AI Accuracy Check and Client Document Autopilot
- [Chatbot Accuracy Audit](https://datatrends.tech/chatbot-audit): fixed-price audit of a customer chatbot: Snapshot $1,500 (50 questions, 3 runs each, two-model scoring with human review, facts checked against the company's own pages), Full Audit from $3,500, Monitoring from $750 a month, free 10-question test
- [Sample accuracy report](https://datatrends.tech/sample-report): what a finished report looks like
- [Security and trust](https://datatrends.tech/trust): how client data is handled
- [Chatbot Checkup](https://datatrends.tech/free-tools): free, open-source chatbot accuracy checker (github.com/datatrends-tech/chatbot-checkup)
- [Private bank statement converter](https://datatrends.tech/statement-converter): free PDF bank and credit card statement to Excel/CSV converter that runs in the browser and uploads nothing, with six built-in accuracy checks (typed PDFs only)
- [DataTrends Books](https://datatrends.tech/books): puzzle books, printables, keepsakes and free activity packs from the publishing side of DataTrends
- [Expert Book Service](https://datatrends.tech/expert-book): done-for-you nonfiction book for experts from DataTrends Books: Book Plan $295 (title options, chapter list, chapter 1, cover), Short Book $950, Full Book $1,950; AI-assisted drafting stated openly, the client approves every chapter and publishes in their own Amazon KDP account
- [AI video ads](https://datatrends.tech/video-ads): short vertical video ads for apps, websites and online products, with an AI-made opening scene and the client's real screens: Short Ad $99, Full Ad $195, Ad Pack $350 (starting prices for the first five orders); sample ad on the page
- [Privacy notice](https://datatrends.tech/privacy)
""")
print('built robots.txt, sitemap.xml, llms.txt')
