# Generates books.src.html (the datatrends.tech/books page). Edit the lists below, then run build.py.
import html
G='https://books.datatrends.tech/l/'; A='https://www.amazon.com/dp/'; UK='https://www.amazon.co.uk/dp/'
FREE_PACK='https://preview.mailerlite.io/forms/2838072/205656802957723646/share'
def card(title,blurb,links,tag='',img=''):
    ls=''.join(f'<a class="btn{" btn-primary" if i==0 else ""}" href="{u}" aria-label="{html.escape(title)}: {html.escape(t)}">{html.escape(t)}</a>' for i,(t,u) in enumerate(links))
    tg=f'<span class="bk-tag">{tag}</span>' if tag else ''
    cov=f'<a class="bk-cover" href="{links[0][1]}" tabindex="-1" aria-hidden="true"><img src="covers/{img}.webp" alt="" loading="lazy" width="120" height="160"></a>' if img else ''
    return f'<article class="bk-card{" has-cover" if img else ""}">{tg}{cov}<div class="bk-body"><h3>{html.escape(title)}</h3><p>{html.escape(blurb)}</p><div class="bk-links">{ls}</div></div></article>'
SECTIONS=[
('free','Free to download',[
 card('Screen-Free Coding & AI Starter Pack','6 pencil-and-paper activities that show kids 8 to 12 how computers and AI think. Notes and answers for grown-ups.',[('Get it free by email',FREE_PACK)],'Free',img='freepack'),
 card('Cursive Joke Pack','10 kid-safe jokes to trace in cursive, with dotted letters on every line. Ages 8 to 12.',[('Download free',G+'cursive-bonus')],'Free',img='cursivebonus'),
 card('Solid Sleep printable pages','A sleep diary and simple trackers to print at home.',[('Download free',G+'solid-sleep-pages')],'Free',img='sleep'),
 card('Guess vs Real printable pages','Planner pages that compare how long you think a task takes with how long it really takes.',[('Download free',G+'guess-vs-real-pages')],'Free',img='guess'),
]),
('kids','For curious kids and families',[
 card('Steady: AI, Robots and Your Child\'s Future','What the evidence actually says about AI and children, plus 52 things to do together. Ages 5 to 15.',[('Paperback $16.99',A+'8118438228'),('Hardcover $24.99',A+'8118438244'),('Kindle $7.99',A+'B0HRR4HT5B')],img='steady'),
 card('Coding Without a Computer: all 6 packs','120 screen-free coding puzzles on sequences, loops, if-then rules, patterns and debugging. Ages 8 to 10.',[('Printable PDF $19',G+'vqkmrm')],img='cwc'),
 card('What Is AI? Activity Pack','16 hands-on activities that explain AI, from patterns to spotting AI picture glitches. Ages 8 to 12.',[('Printable PDF $12',G+'what-is-ai-kids')],img='whatisai'),
 card('Big Bundle: What Is AI? + all 6 coding packs','The AI pack and all 120 coding puzzles together.',[('Printable PDF $26',G+'yhpewf')],img='bigbundle'),
 card('Cursive Handwriting with Jokes: Classroom Edition','Cursive practice that kids want to finish, built around jokes. Ages 8 to 12.',[('Printable PDF $12',G+'fczkr')],img='cursiveclass'),
 card('Brain Teasers and Logic Puzzles','Printable puzzles for kids 8 to 12.',[('Printable PDF $6',G+'crspx')],img='brain'),
 card('52 Screen-Free Activity Cards','One family activity a week, for ages 5 to 15.',[('Printable PDF $7',G+'ghkum')],img='cards'),
 card('Kids\' Detective Party Game','The Case of the Vanishing Birthday Cake: a printable mystery party for ages 7 to 12.',[('Printable PDF $7',G+'wghfls')],img='detective'),
 card('Christmas Family Game Night','14 printable games and a no-murder mystery for all ages.',[('Printable PDF $5',G+'kujkjd')],'Seasonal',img='xmas'),
 card('11+ Non-Verbal Reasoning: Learn and Practise','Teaching and practice for ages 9 to 10. Independent; not affiliated with any exam board.',[('Paperback £8.99',UK+'8118438201'),('Printable PDF $7',G+'jhdvg')],img='nvr_learn'),
 card('11+ Non-Verbal Reasoning Practice Tests','10 timed mock tests for ages 10 to 11. Independent; not affiliated with any exam board.',[('Paperback £8.99',UK+'811843821X'),('Printable PDF $7',G+'wjhurz')],img='nvr_tests'),
]),
('puzzles','Puzzle books for adults',[
 card('Dead Giveaway: A Murder Mystery Word Search','5 original murder cases told in 50 word searches. The leftover letters give the clues; you name the killer.',[('Paperback $11.99',A+'B0HT7YG93Y'),('Hardcover $19.99',A+'B0HTJ5KTRG')],'New',img='dg'),
 card('Large Print Puzzle Book: Gardens & Birds','Large-print word puzzles on gardens and birds.',[('Paperback $9.99',A+'B0HRR1TDMF'),('Printable PDF $6',G+'aqzpb')],img='gardens'),
 card('Large Print Cryptograms: 120 Famous Quotations','Crack the letter code to reveal lines from Shakespeare, Austen, Twain and more.',[('Paperback $10.99',A+'B0HRR27981'),('Printable PDF $6',G+'pttnl')],img='crypto'),
 card('Binary Puzzles for Adults','120 logic puzzles from easy to expert.',[('Paperback $9.99',A+'B0HRNCCDP1'),('Printable PDF $5',G+'cjeqjm')],img='binary'),
 card('Star Battle Puzzles for Adults','120 logic puzzles from easy to expert.',[('Paperback $9.99',A+'B0HRS2X3VP'),('Printable PDF $5',G+'wbrbje')],img='starbattle'),
]),
('gifts','Keepsakes and journals',[
 card('What I Love About You, My Daughter','A fill-in keepsake from Mom, Dad or both: 71 prompts, 8 "open when" letters and pages for photos.',[('Hardcover $16.99',A+'B0HTSXX3CL')],'New',img='daughter'),
 card('What Remains: A 12-Week Grief Journal','A gentle 12-week guided journal built on grief research. Not a substitute for professional support.',[('Hardcover $24.99',A+'8118438252'),('Printable PDF $9',G+'orzhar')],img='whatremains'),
]),
('work','For professionals',[
 card('The Bookkeeper\'s AI Playbook','12 tested AI workflows for small bookkeeping firms.',[('Guide $47',G+'bookkeepers-ai-playbook')],img='playbook'),
]),
]
SOON=[('Cursive Handwriting Workbook with Jokes','Paperback','December 2026'),('Vision Board 2027 Clip Art Book','Paperback','December 2026'),('Dead Giveaway Mysteries, Book 2','Paperback and hardcover','January 2027'),('What I Love About You, My Daughter','Paperback','January 2027')]
nav=''.join(f'<a href="#{k}">{html.escape(t)}</a>' for k,t,_ in SECTIONS)+'<a href="#soon">Coming soon</a>'
body=''.join(f'<section class="band-tight bk-sec" id="{k}"><div class="wrap"><h2>{html.escape(t)}</h2><div class="bk-grid">{"".join(cs)}</div></div></section>' for k,t,cs in SECTIONS)
soon=''.join(f'<li><b>{html.escape(t)}</b><span>{f} · {w}</span></li>' for t,f,w in SOON)
page=f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Books and printables: DataTrends Books</title>
<link rel="canonical" href="https://datatrends.tech/books">
<meta property="og:title" content="DataTrends Books: puzzle books, printables and free activities">
<meta property="og:url" content="https://datatrends.tech/books">
<meta property="og:image" content="https://datatrends.tech/og-image.png">
<meta name="description" content="Screen-free coding and AI activities for kids, puzzle books for adults, keepsakes and journals from DataTrends Books. Free printable packs to start.">
<link rel="icon" href="favicon.ico">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Next:wght@400;500;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="styles.css">
<style>
.bk-jump{{display:flex;flex-wrap:wrap;gap:8px 18px;margin-top:18px;font-weight:700}}
.bk-sec{{padding:36px 0}}
.bk-sec h2{{margin-bottom:20px}}
.bk-grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:18px}}
.bk-card{{background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:22px;display:flex;flex-direction:column;gap:10px;position:relative}}
.bk-card h3{{padding-right:64px}}
.bk-cover{{display:flex;justify-content:center;align-items:center;background:var(--canvas);border-radius:10px;height:220px;padding:14px}}
.bk-cover img{{max-height:192px;max-width:100%;width:auto;height:auto;object-fit:contain;border-radius:4px;box-shadow:0 3px 10px rgba(23,33,43,.2)}}
.bk-body{{display:flex;flex-direction:column;gap:10px;flex:1;min-width:0}}
@media (max-width:600px){{.bk-card.has-cover{{display:grid;grid-template-columns:96px 1fr;gap:14px;align-items:start}}.bk-cover{{height:auto;padding:0;background:none}}.bk-cover img{{max-height:140px}}}}
.bk-links{{display:flex;flex-wrap:wrap;gap:8px}}
.bk-links .btn{{padding:9px 14px;font-size:.92rem}}
.bk-tag{{position:absolute;top:18px;right:18px;font-size:.78rem;font-weight:800;background:var(--sun-wash);border-radius:6px;padding:3px 9px}}
.bk-soon{{list-style:none;display:grid;gap:10px;margin:0 0 20px}}
.bk-soon li{{background:var(--paper);border:1px solid var(--line);border-radius:12px;padding:14px 18px;display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px 18px}}
.bk-soon span{{color:var(--mute)}}
@media (max-width:420px){{.wrap{{padding:0 16px}}}}
</style>
</head>
<body>
{{{{HEADER}}}}
<main id="main">
<section class="page-head"><div class="wrap"><h1>DataTrends Books</h1>
<p class="lede">Pencil-and-paper activities for curious kids, puzzle books for adults, and keepsakes worth writing in. From DataTrends Books, the publishing side of DataTrends.</p>
<p class="btn-row"><a class="btn btn-primary" href="{FREE_PACK}">Get the free Coding &amp; AI Starter Pack</a> <a class="btn" href="https://books.datatrends.tech">Browse the printables shop</a></p>
<nav class="bk-jump" aria-label="Book sections">{nav}</nav></div></section>
{body}
<section class="band-tight bk-sec" id="soon"><div class="wrap"><h2>Coming soon</h2><p class="small" style="margin-bottom:14px">Planned release months; Amazon review can move them by a few days.</p>
<ul class="bk-soon">{soon}</ul>
<p>Want to know when they are out? <a href="{FREE_PACK}">Join the list</a> and get the free Starter Pack now. You get a short welcome series, then an email when a new book is out. Unsubscribe any time.</p></div></section>
<section class="band-tight"><div class="wrap"><p class="small">Paperbacks, hardcovers and Kindle books are sold on Amazon. Printable PDFs are sold through Gumroad at books.datatrends.tech. Amazon prices for the 11+ paperbacks are in pounds; all other prices are in US dollars, and your local price may differ. Questions or a mistake you spotted: <a href="mailto:books@datatrends.tech">books@datatrends.tech</a>.</p></div></section>
</main>
{{{{FOOTER}}}}
</body>
</html>
'''
open('books.src.html','w').write(page); print('wrote books.src.html')
