"""Turn the site's own pages into the documents the receptionist answers from.

Usage (build.sh runs it): python3 tools/build_receptionist_docs.py
Reads src/*.src.html and lib/receptionist/about.md, writes lib/receptionist/docs.js.
So a price changed on a page changes in the receptionist at the next build.
Left out on purpose: automations.html (unlisted page), thank-you pages, guides, the sample report (invented data).
"""
import json, pathlib, re
from html.parser import HTMLParser

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGES = [  # source, id, title, page address
    ('index', 'home', 'Home and services', '/'),
    ('chatbot-audit', 'audit', 'Chatbot Accuracy Audit', '/chatbot-audit'),
    ('video-ads', 'video', 'AI video ads', '/video-ads'),
    ('expert-book', 'book', 'Expert Book Service', '/expert-book'),
    ('free-tools', 'checkup', 'Chatbot Checkup (free tool)', '/free-tools'),
    ('statement-converter', 'converter', 'Bank statement converter (free tool)', '/statement-converter'),
    ('books', 'books', 'DataTrends Books', '/books'),
    ('trust', 'trust', 'Security and trust', '/trust'),
    ('privacy', 'privacy', 'Privacy notice', '/privacy'),
]
SKIP_TAGS = {'form', 'script', 'style', 'svg', 'video', 'noscript', 'nav', 'figure', 'select', 'button'}
SKIP_CLASS = {'gauge', 'log', 'strips', 'strip-legend', 'example-tag', 'st-app', 'btn-row'}
BLOCK = {'p', 'li', 'div', 'tr', 'h1', 'h3', 'h4', 'summary', 'details', 'section', 'ul', 'ol', 'table', 'dt', 'dd', 'blockquote'}
VOID = {'br', 'img', 'input', 'meta', 'link', 'hr', 'source', 'wbr'}


class Text(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out, self.skip, self.stack, self.main = [], 0, [], False

    def handle_starttag(self, tag, attrs):
        if tag == 'main':
            self.main = True
        if tag in VOID:
            if tag == 'br':
                self.out.append('\n')
            return
        cls = set((dict(attrs).get('class') or '').split())
        hide = tag in SKIP_TAGS or bool(cls & SKIP_CLASS) or 'hidden' in dict(attrs)
        self.stack.append((tag, hide))
        self.skip += hide
        if self.skip or not self.main:
            return
        if tag == 'h2':
            self.out.append('\n## ')
        elif tag in BLOCK:
            self.out.append('\n')
        else:
            self.out.append(' ')

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        while self.stack:
            t, hide = self.stack.pop()
            self.skip -= hide
            if t == tag:
                break
        if tag == 'main':
            self.main = False
        if not self.skip and self.main:
            self.out.append('\n' if tag in BLOCK or tag == 'h2' else ' ')

    def handle_data(self, data):
        if self.main and not self.skip:
            self.out.append(re.sub(r'\s+', ' ', data))


def text(path):
    p = Text()
    p.feed(path.read_text())
    lines = (re.sub(r' +([.,;:)])', r'\1', re.sub(r'\s+', ' ', x)).strip() for x in ''.join(p.out).split('\n'))
    return '\n'.join(x for x in lines if x and x != '##' and '{{' not in x)


docs = [{'id': i, 'title': t, 'url': u, 'text': text(ROOT / 'src' / f'{s}.src.html')} for s, i, t, u in PAGES]
docs.append({'id': 'call', 'title': 'Calls and this receptionist', 'url': '', 'text': (ROOT / 'lib/receptionist/about.md').read_text().strip()})
out = '// Built by tools/build_receptionist_docs.py from the site pages. Do not edit by hand.\nexport const DOCS = '
(ROOT / 'lib/receptionist/docs.js').write_text(out + json.dumps(docs, ensure_ascii=False, indent=1) + ';\n')
print('built lib/receptionist/docs.js,', sum(len(d['text']) for d in docs), 'characters')
