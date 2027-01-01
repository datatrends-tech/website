"""Make synthetic bank statements (typed PDFs) plus the true transactions as JSON.
All names, numbers and banks are made up. Run: python3 gen.py OUTDIR"""
import json, random, sys, datetime as dt, os
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4, letter

OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'
os.makedirs(OUT, exist_ok=True)

PAYEES_OUT = ['TESCO STORES 2231', 'SHELL FUEL', 'AMAZON MARKETPLACE', 'NETFLIX.COM', 'WATER BOARD DD', 'CITY COUNCIL TAX',
              'STARBUCKS 0412', 'OFFICE SUPPLIES LTD', 'UBER TRIP', 'ELECTRICITY CO', 'INSURANCE PREMIUM', 'RENT TRANSFER',
              'CARD PAYMENT TO CORNER CAFE', 'ATM WITHDRAWAL HIGH ST', 'MOBILE PHONE BILL']
PAYEES_IN = ['SALARY ACME LTD', 'TRANSFER FROM J SMITH', 'CLIENT PAYMENT INV 1043', 'REFUND AMAZON', 'INTEREST PAID', 'DEPOSIT']


def txns(seed, n, start, days, opening, big=False, pin=None, pout=None):
    r = random.Random(seed)
    pin = pin or PAYEES_IN; pout = pout or PAYEES_OUT
    out = []
    bal = opening
    dates = sorted(start + dt.timedelta(days=r.randrange(days)) for _ in range(n))
    for d in dates:
        if r.random() < 0.25:
            amt = round(r.uniform(50, 4000 if not big else 250000), 2); desc = r.choice(pin); kind = 'in'
        else:
            amt = round(r.uniform(2, 600 if not big else 60000), 2); desc = r.choice(pout); kind = 'out'
        bal = round(bal + (amt if kind == 'in' else -amt), 2)
        out.append({'date': d.isoformat(), 'desc': desc, 'out': amt if kind == 'out' else None, 'in': amt if kind == 'in' else None, 'bal': bal})
    return out


def sm(v, *a, **k):
    return ('-' if v < 0 else '') + money(v, *a, **k)


def money(v, dec='.', grp=',', indian=False):
    s = f'{abs(v):.2f}'
    ip, fp = s.split('.')
    if indian and len(ip) > 3:
        head, tail = ip[:-3], ip[-3:]
        parts = []
        while len(head) > 2:
            parts.insert(0, head[-2:]); head = head[:-2]
        if head: parts.insert(0, head)
        ip = grp.join(parts) + grp + tail
    else:
        ip = f'{int(ip):,}'.replace(',', grp)
    return ip + dec + fp


class Doc:
    def __init__(self, name, size=A4):
        self.c = canvas.Canvas(os.path.join(OUT, name + '.pdf'), pagesize=size)
        self.w, self.h = size
        self.name = name

    def text(self, x, y, s, size=9, bold=False, right=False):
        self.c.setFont('Helvetica-Bold' if bold else 'Helvetica', size)
        (self.c.drawRightString if right else self.c.drawString)(x, y, s)

    def save(self, truth):
        self.c.save()
        json.dump(truth, open(os.path.join(OUT, self.name + '.json'), 'w'), indent=1)


def table(doc, rows, cols, header_y, row_h=14, per_page=28, top_lines=None, fmt_row=None, page_top=None, footer=None,
          wrap_desc=None, cf_bf=None, first_gap=0):
    """cols: list of (label, x, right_aligned). fmt_row(row) -> list of cell strings (or list of lines for desc)."""
    pages = [rows[i:i + per_page] for i in range(0, len(rows), per_page)]
    for pi, chunk in enumerate(pages):
        y = header_y if pi == 0 else (page_top or doc.h - 80)
        if pi > 0 and top_lines:
            for (tx, ty, ts) in top_lines:
                doc.text(tx, ty, ts, 9)
        for label, x, right in cols:
            for k, part in enumerate(label.split('\n')):
                doc.text(x, y - k * 10, part, 9, bold=True, right=right)
        y -= 18 + 10 * (max(l.count('\n') for l, _, _ in cols))
        if pi == 0:
            y -= first_gap
        if cf_bf:
            y = cf_bf(doc, y, 'bf', pi)
        for r in chunk:
            cells = fmt_row(r)
            extra = 0
            for (label, x, right), val in zip(cols, cells):
                if isinstance(val, list):
                    for k, v in enumerate(val):
                        doc.text(x, y - k * 11, v, 9, right=right)
                    extra = max(extra, len(val) - 1)
                elif val:
                    doc.text(x, y, val, 9, right=right)
            y -= row_h + extra * 11
        if cf_bf and pi < len(pages) - 1:
            y = cf_bf(doc, y, 'cf', pi)
        doc.text(doc.w / 2, 30, f'Page {pi + 1} of {len(pages)}', 8)
        if footer:
            doc.text(40, 45, footer, 7)
        if pi < len(pages) - 1:
            doc.c.showPage()


def truth(rows, opening, closing, period, kind='bank'):
    return {'rows': rows, 'opening': opening, 'closing': closing, 'period': period, 'kind': kind}


# 1. US bank: MM/DD, single signed amount column, balance, summary with $ amounts.
def us_bank():
    d = Doc('us_bank', letter)
    op = 5000.00
    rows = txns(1, 44, dt.date(2026, 11, 1), 30, op)
    cl = rows[-1]['bal']
    d.text(40, 750, 'FIRST EXAMPLE BANK, N.A.  Member FDIC', 12, True)
    d.text(40, 732, 'Statement Period: November 1, 2026 through November 30, 2026')
    d.text(40, 718, 'Account: Business Checking ...4421')
    d.text(40, 700, 'Beginning Balance', bold=True); d.text(260, 700, '$' + money(op), right=True)
    d.text(40, 686, 'Ending Balance', bold=True); d.text(260, 686, '$' + money(cl), right=True)
    cols = [('Date', 40, False), ('Description', 90, False), ('Amount', 460, True), ('Balance', 560, True)]

    def f(r):
        a = r['in'] if r['in'] else -r['out']
        return [dt.date.fromisoformat(r['date']).strftime('%m/%d'), r['desc'], ('-' if a < 0 else '') + money(a), sm(r['bal'])]
    table(d, rows, cols, 650, fmt_row=f, per_page=30, page_top=740)
    d.save(truth(rows, op, cl, ['2026-11-01', '2026-11-30']))


# 2. UK bank: date once per day, balance only on last row of the day, multi-line details, b/f c/f rows,
#    summary labels printed above the amounts.
def uk_bank():
    d = Doc('uk_bank')
    op = 1250.40
    rows = txns(2, 46, dt.date(2026, 11, 1), 30, op)
    cl = rows[-1]['bal']
    tin = sum(r['in'] or 0 for r in rows); tout = sum(r['out'] or 0 for r in rows)
    d.text(40, 800, 'Example Building Society plc', 13, True)
    d.text(40, 782, 'Your statement 1 November to 30 November 2026')
    d.text(40, 768, 'Sort code 12-34-56  Account 01234567')
    for x, lab, v in [(40, 'Opening balance', op), (170, 'Money in', tin), (300, 'Money out', tout), (430, 'Closing balance', cl)]:
        d.text(x, 742, lab, 9, True); d.text(x, 728, '£' + money(v))
    cols = [('Date', 40, False), ('Payment type and details', 100, False), ('Paid out', 400, True), ('Paid in', 470, True), ('Balance', 550, True)]
    prev_date = [None]

    def f(r, idx={}):
        i = rows.index(r)
        show_date = r['date'] != (rows[i - 1]['date'] if i > 0 else None)
        last_of_day = i == len(rows) - 1 or rows[i + 1]['date'] != r['date']
        ds = dt.date.fromisoformat(r['date']).strftime('%d %b %y') if show_date else ''
        desc = ['DD ' + r['desc'], 'REF 00' + str(1000 + i)] if i % 5 == 0 else ('CR ' if r['in'] else 'VIS ') + r['desc']
        return [ds, desc, money(r['out']) if r['out'] else '', money(r['in']) if r['in'] else '', sm(r['bal']) if last_of_day else '']

    def cfbf(doc, y, which, pi):
        # balance before the first row of the next page
        idx = (pi + 1) * 24 - 1 if which == 'cf' else pi * 24 - 1
        b = rows[idx]['bal'] if idx >= 0 else op
        doc.text(100, y, 'BALANCE CARRIED FORWARD' if which == 'cf' else 'BALANCE BROUGHT FORWARD', 9, True)
        doc.text(550, y, sm(b), right=True)
        return y - 14
    table(d, rows, cols, 708, fmt_row=f, per_page=24, cf_bf=cfbf, page_top=790)
    d.save(truth(rows, op, cl, ['2026-11-01', '2026-11-30']))


# 3. Australian bank: DD/MM/YYYY, debit/credit/balance, balances with CR/DR, goes overdrawn.
def au_bank():
    d = Doc('au_bank')
    op = 820.00
    rows = txns(3, 30, dt.date(2026, 10, 1), 31, op)
    cl = rows[-1]['bal']
    d.text(40, 800, 'Example Mutual Bank Ltd  ABN 00 000 000 000', 12, True)
    d.text(40, 782, 'Statement period 01/10/2026 - 31/10/2026')
    cols = [('Date', 40, False), ('Transaction details', 110, False), ('Debit', 380, True), ('Credit', 460, True), ('Balance', 555, True)]

    def b(v):
        return '$' + money(v) + (' CR' if v >= 0 else ' DR')
    d.text(110, 740, 'Opening Balance', 9, True); d.text(555, 740, b(op), right=True)  # first row of the table

    def f(r):
        return [dt.date.fromisoformat(r['date']).strftime('%d/%m/%Y'), r['desc'], money(r['out']) if r['out'] else '', money(r['in']) if r['in'] else '', b(r['bal'])]
    table(d, rows, cols, 758, fmt_row=f, per_page=40, first_gap=14)
    d.text(110, 110, 'Closing Balance', 9, True); d.text(555, 110, b(cl), right=True)
    d.save(truth(rows, op, cl, ['2026-10-01', '2026-10-31']))


# 4. Indian bank: DD/MM/YY, narration + ref + value date, Indian digit grouping, summary at the end with labels above.
def in_bank():
    d = Doc('in_bank')
    op = 245678.50
    rows = txns(4, 36, dt.date(2026, 11, 1), 30, op, big=True)
    cl = rows[-1]['bal']
    d.text(40, 800, 'EXAMPLE BANK LTD', 13, True)
    d.text(40, 782, 'Statement From : 01/11/2026 To : 30/11/2026')
    cols = [('Date', 28, False), ('Narration', 72, False), ('Chq./Ref.No.', 218, False), ('Value Dt', 290, False),
            ('Withdrawal Amt.', 418, True), ('Deposit Amt.', 492, True), ('Closing Balance', 575, True)]

    def f(r):
        i = rows.index(r)
        ds = dt.date.fromisoformat(r['date']).strftime('%d/%m/%y')
        narr = ['UPI-' + r['desc'][:14], r['desc'][14:] or 'PAYMENT'] if i % 3 == 0 else r['desc'][:20]
        return [ds, narr, '0000' + str(48213 + i * 7), ds, money(r['out'], indian=True) if r['out'] else '', money(r['in'], indian=True) if r['in'] else '', money(r['bal'], indian=True)]
    table(d, rows, cols, 750, fmt_row=f, per_page=26, page_top=790)
    d.text(40, 120, 'STATEMENT SUMMARY :', 9, True)
    for x, lab, v in [(40, 'Opening Balance', money(op, indian=True)), (150, 'Dr Count', str(sum(1 for r in rows if r['out']))),
                      (230, 'Cr Count', str(sum(1 for r in rows if r['in']))), (310, 'Debits', money(sum(r['out'] or 0 for r in rows), indian=True)),
                      (400, 'Credits', money(sum(r['in'] or 0 for r in rows), indian=True)), (490, 'Closing Bal', money(cl, indian=True))]:
        d.text(x, 105, lab, 8, True); d.text(x, 92, v, 8)
    d.save(truth(rows, op, cl, ['2026-11-01', '2026-11-30']))


# 5. German bank: Buchungstag/Valuta "03.11.", comma decimals, signed Betrag, Alter/Neuer Kontostand.
def de_bank():
    d = Doc('de_bank')
    op = 3210.45
    rows = txns(5, 28, dt.date(2026, 11, 1), 30, op)
    cl = rows[-1]['bal']
    d.text(40, 800, 'Beispielbank AG', 13, True)
    d.text(40, 782, 'Kontoauszug Zeitraum 01.11.2026 bis 30.11.2026')
    d.text(40, 750, 'Alter Kontostand vom 31.10.2026', 9, True); d.text(555, 750, money(op, ',', '.') + ' EUR', right=True)
    cols = [('Buchungstag', 40, False), ('Valuta', 110, False), ('Verwendungszweck', 170, False), ('Betrag (EUR)', 555, True)]

    def f(r):
        x = dt.date.fromisoformat(r['date']).strftime('%d.%m.')
        a = r['in'] if r['in'] else -r['out']
        return [x, x, r['desc'].title(), ('-' if a < 0 else '+') + money(a, ',', '.')]
    table(d, rows, cols, 725, fmt_row=f, per_page=40)
    d.text(40, 110, 'Neuer Kontostand vom 30.11.2026', 9, True); d.text(555, 110, money(cl, ',', '.') + ' EUR', right=True)
    d.save(truth(rows, op, cl, ['2026-11-01', '2026-11-30']))


# 6. Canadian bank: newest first, "Nov 28", withdrawals/deposits columns with ($).
def ca_bank():
    d = Doc('ca_bank', letter)
    op = 2000.00
    rows = txns(6, 32, dt.date(2026, 11, 1), 30, op)
    cl = rows[-1]['bal']
    d.text(40, 750, 'Example Credit Union of Canada', 13, True)
    d.text(40, 732, 'Statement period: Nov 1, 2026 to Nov 30, 2026')
    d.text(40, 714, 'Opening balance on Nov 1, 2026', 9, True); d.text(300, 714, '$' + money(op), right=True)
    d.text(40, 700, 'Closing balance on Nov 30, 2026', 9, True); d.text(300, 700, '$' + money(cl), right=True)
    cols = [('Date', 40, False), ('Description', 100, False), ('Withdrawals ($)', 400, True), ('Deposits ($)', 480, True), ('Balance ($)', 565, True)]

    def f(r):
        return [dt.date.fromisoformat(r['date']).strftime('%b %d'), r['desc'], money(r['out']) if r['out'] else '', money(r['in']) if r['in'] else '', sm(r['bal'])]
    table(d, list(reversed(rows)), cols, 670, fmt_row=f, per_page=40)
    d.save(truth(list(reversed(rows)), op, cl, ['2026-11-01', '2026-11-30']))


# 7. US credit card: two dates per row, signed amounts (payments negative), previous/new balance.
def card_us():
    d = Doc('card_us', letter)
    op = 1534.20
    r = random.Random(7)
    rows = []
    bal = op
    dates = sorted(dt.date(2026, 10, 15) + dt.timedelta(days=r.randrange(30)) for _ in range(26))
    for i, x in enumerate(dates):
        if i in (5, 17):
            a = round(r.uniform(300, 900), 2); rows.append({'date': x.isoformat(), 'desc': 'PAYMENT - THANK YOU', 'out': None, 'in': a, 'bal': None}); bal -= a
        else:
            a = round(r.uniform(3, 250), 2); rows.append({'date': x.isoformat(), 'desc': r.choice(PAYEES_OUT), 'out': a, 'in': None, 'bal': None}); bal += a
    cl = round(bal, 2)
    d.text(40, 750, 'EXAMPLE CARD SERVICES  Platinum Card', 13, True)
    d.text(40, 732, 'Opening/Closing Date 10/15/26 - 11/13/26')
    d.text(40, 716, 'Previous Balance', 9, True); d.text(300, 716, '$' + money(op), right=True)
    d.text(40, 702, 'New Balance', 9, True); d.text(300, 702, '$' + money(cl), right=True)
    d.text(40, 688, 'Minimum Payment Due', 9); d.text(300, 688, '$35.00', right=True)
    d.text(40, 674, 'Payment Due Date 12/10/26     Credit Limit $10,000')
    cols = [('Trans Date', 40, False), ('Post Date', 100, False), ('Description', 160, False), ('Amount', 560, True)]

    def f(rr):
        x = dt.date.fromisoformat(rr['date'])
        p = x + dt.timedelta(days=1)
        a = rr['out'] if rr['out'] else -rr['in']
        return [x.strftime('%m/%d'), p.strftime('%m/%d'), rr['desc'], ('-' if a < 0 else '') + '$' + money(a)]
    table(d, rows, cols, 640, fmt_row=f, per_page=40)
    d.save(truth(rows, op, cl, ['2026-10-15', '2026-11-13'], 'card'))


# 8. Irish bank across a year end: "28 Dec 2026" style, debit/credit/balance, euro symbol.
def ie_bank():
    d = Doc('ie_bank')
    op = 640.10
    rows = txns(8, 34, dt.date(2026, 12, 15), 31, op)
    cl = rows[-1]['bal']
    d.text(40, 800, 'Example Bank Ireland', 13, True)
    d.text(40, 782, 'Statement date 14 January 2027')
    cols = [('Date', 40, False), ('Details', 120, False), ('Debit €', 400, True), ('Credit €', 470, True), ('Balance €', 555, True)]
    d.text(120, 742, 'Opening balance', 9, True); d.text(555, 742, money(op), right=True)

    def f(r):
        return [dt.date.fromisoformat(r['date']).strftime('%d %b %Y'), r['desc'], money(r['out']) if r['out'] else '', money(r['in']) if r['in'] else '', sm(r['bal'])]
    table(d, rows, cols, 760, fmt_row=f, per_page=42, first_gap=14)
    d.text(120, 100, 'Closing balance', 9, True); d.text(555, 100, money(cl), right=True)
    d.save(truth(rows, op, cl, None))


# 9. Unsigned single amount column with a balance (direction only from the balance).
def za_bank():
    d = Doc('za_bank')
    op = 15000.00
    rows = txns(9, 30, dt.date(2026, 11, 1), 30, op)
    cl = rows[-1]['bal']
    d.text(40, 800, 'Example Bank South Africa', 13, True)
    d.text(40, 782, 'Statement period: 2026-11-01 to 2026-11-30')
    d.text(40, 764, 'Opening balance R ' + money(op, '.', ' '))
    d.text(40, 750, 'Closing balance R ' + money(cl, '.', ' '))
    cols = [('Date', 40, False), ('Description', 120, False), ('Amount', 440, True), ('Balance', 555, True)]

    def f(r):
        a = r['in'] or r['out']
        return [r['date'], r['desc'], money(a, '.', ' '), sm(r['bal'], '.', ' ')]
    table(d, rows, cols, 720, fmt_row=f, per_page=40)
    d.save(truth(rows, op, cl, ['2026-11-01', '2026-11-30']))


# 10. Scanned statement: an image only, no text layer.
def scanned():
    from reportlab.lib.utils import ImageReader
    from PIL import Image, ImageDraw
    img = Image.new('L', (800, 1000), 255)
    dr = ImageDraw.Draw(img)
    for i in range(30):
        dr.text((40, 40 + i * 30), f'0{i % 9 + 1}/11/2026   GROCERY STORE      {12.5 + i:.2f}     {900 - i * 3:.2f}', fill=0)
    c = canvas.Canvas(os.path.join(OUT, 'scanned.pdf'), pagesize=A4)
    c.drawImage(ImageReader(img), 0, 0, *A4)
    c.save()
    json.dump({'scanned': True}, open(os.path.join(OUT, 'scanned.json'), 'w'))


# Indian layouts (all made up). Payees look like UPI/NEFT/IMPS narrations.
IN_OUT = ['UPI/DR/612345/SWIGGY', 'UPI/DR/698812/BIGBASKET', 'ATM WDL/VIZAG MAIN RD', 'POS/RELIANCE FRESH', 'ACH DR/LIC PREMIUM',
          'NEFT DR/RENT MR RAO', 'UPI/DR/655301/JIO RECHARGE', 'ELECTRICITY APEPDCL', 'IMPS DR/SCHOOL FEES']
IN_IN = ['NEFT CR/SALARY EXAMPLE CO', 'UPI/CR/700451/R KUMAR', 'IMPS CR/CLIENT INV 88', 'INT PD/SB INTEREST', 'BY CASH DEPOSIT']


# 11. SBI-style: "01 Nov 2026" dates, Txn Date + Value Date, Ref No., Debit/Credit/Balance, lakh commas.
def in_sbi():
    d = Doc('in_sbi')
    op = 687420.75
    rows = txns(11, 34, dt.date(2026, 11, 1), 30, op, big=True, pin=IN_IN, pout=IN_OUT)
    cl = rows[-1]['bal']
    d.text(40, 800, 'EXAMPLE STATE BANK', 13, True)
    d.text(40, 782, 'Account Statement from 1 Nov 2026 to 30 Nov 2026')
    d.text(40, 768, 'Balance as on 1 Nov 2026 : ' + money(op, indian=True))
    cols = [('Txn Date', 28, False), ('Value\nDate', 88, False), ('Description', 148, False), ('Ref No./Cheque\nNo.', 300, False),
            ('Debit', 440, True), ('Credit', 505, True), ('Balance', 575, True)]

    def f(r):
        i = rows.index(r)
        ds = dt.date.fromisoformat(r['date']).strftime('%d %b %Y')
        desc = [r['desc'][:22], r['desc'][22:] or 'TRANSFER'] if i % 4 == 1 else r['desc'][:26]
        return [ds, ds, desc, 'TXN' + str(912000 + i * 13), money(r['out'], indian=True) if r['out'] else '',
                money(r['in'], indian=True) if r['in'] else '', money(r['bal'], indian=True)]
    table(d, rows, cols, 740, fmt_row=f, per_page=25, page_top=790)
    d.text(40, 100, 'Closing Balance as on 30 Nov 2026 : ' + money(cl, indian=True), 9, True)
    d.save(truth(rows, op, cl, ['2026-11-01', '2026-11-30']))


# 12. ICICI-style: S No., Value Date, Transaction Date (dd/mm/yyyy), remarks over 2-3 lines, "(INR)" headers.
def in_icici():
    d = Doc('in_icici')
    op = 654210.00
    rows = txns(12, 30, dt.date(2026, 11, 1), 30, op, big=True, pin=IN_IN, pout=IN_OUT)
    cl = rows[-1]['bal']
    d.text(40, 800, 'EXAMPLE PRIVATE BANK', 13, True)
    d.text(40, 782, 'Statement of Transactions in Savings Account for the period 01/11/2026 - 30/11/2026')
    cols = [('S No.', 28, False), ('Value Date', 58, False), ('Transaction\nDate', 118, False), ('Transaction Remarks', 180, False),
            ('Withdrawal\nAmount (INR)', 430, True), ('Deposit\nAmount (INR)', 500, True), ('Balance (INR)', 575, True)]

    def f(r):
        i = rows.index(r)
        ds = dt.date.fromisoformat(r['date']).strftime('%d/%m/%Y')
        parts = r['desc'].split('/')
        remark = ['/'.join(parts[:2]) + '/', '/'.join(parts[2:]) or 'NA'] if len(parts) > 2 else r['desc']
        return [str(i + 1), ds, ds, remark, money(r['out'], indian=True) if r['out'] else '',
                money(r['in'], indian=True) if r['in'] else '', money(r['bal'], indian=True)]
    table(d, rows, cols, 750, fmt_row=f, per_page=24, page_top=790)
    d.text(40, 100, 'Opening Balance: ' + money(op, indian=True) + '    Closing Balance: ' + money(cl, indian=True), 9, True)
    d.save(truth(rows, op, cl, ['2026-11-01', '2026-11-30']))


# 13. Axis-style: one Amount column with a separate Dr/Cr column, balance printed with "Cr", dd-mm-yyyy dates.
def in_axis():
    d = Doc('in_axis')
    op = 598765.40
    rows = txns(13, 32, dt.date(2026, 11, 1), 30, op, big=True, pin=IN_IN, pout=IN_OUT)
    cl = rows[-1]['bal']
    d.text(40, 800, 'EXAMPLE AXIS-STYLE BANK', 13, True)
    d.text(40, 782, 'Statement of Account No :XXXXXXXX4412 for the period (From : 01-11-2026 To : 30-11-2026)')
    cols = [('Tran Date', 28, False), ('Chq No', 90, False), ('Particulars', 140, False), ('Amount', 420, True),
            ('Dr/Cr', 445, False), ('Balance', 560, True), ('Init.\nBr', 572, False)]

    def f(r):
        i = rows.index(r)
        ds = dt.date.fromisoformat(r['date']).strftime('%d-%m-%Y')
        amt = r['out'] if r['out'] else r['in']
        return [ds, '', r['desc'][:28], money(amt, indian=True), 'DR' if r['out'] else 'CR',
                money(r['bal'], indian=True) + ' Cr', '']
    d.text(28, 740, 'OPENING BALANCE', 9); d.text(560, 740, money(op, indian=True) + ' Cr', 9, right=True)
    table(d, rows, cols, 760, fmt_row=f, per_page=26, page_top=790, first_gap=14)
    d.text(28, 100, 'CLOSING BALANCE', 9); d.text(560, 100, money(cl, indian=True) + ' Cr', 9, right=True)
    d.save(truth(rows, op, cl, ['2026-11-01', '2026-11-30']))


# 14. Kotak-style: serial number, balance printed as "1,23,456.78(Cr)", UPI narrations over 3 lines.
def in_kotak():
    d = Doc('in_kotak')
    op = 713420.10
    rows = txns(14, 30, dt.date(2026, 11, 1), 30, op, big=True, pin=IN_IN, pout=IN_OUT)
    cl = rows[-1]['bal']
    d.text(40, 800, 'EXAMPLE MAHINDRA-STYLE BANK', 13, True)
    d.text(40, 782, 'Account Statement 01/11/2026 - 30/11/2026')
    cols = [('#', 28, False), ('Date', 48, False), ('Description', 120, False), ('Chq/Ref No.', 300, False),
            ('Withdrawal (Dr)', 440, True), ('Deposit (Cr)', 505, True), ('Balance', 575, True)]

    def f(r):
        i = rows.index(r)
        ds = dt.date.fromisoformat(r['date']).strftime('%d-%m-%Y')
        parts = r['desc'].split('/')
        desc = [parts[0] + '/' + parts[1] + '/', parts[2] + '/', '/'.join(parts[3:])] if len(parts) > 3 else r['desc']
        return [str(i + 1), ds, desc, 'UPI-' + str(633100 + i * 17), money(r['out'], indian=True) if r['out'] else '',
                money(r['in'], indian=True) if r['in'] else '', money(r['bal'], indian=True) + '(Cr)']
    d.text(40, 760, 'Opening Balance: ' + money(op, indian=True) + '(Cr)', 9)
    table(d, rows, cols, 740, fmt_row=f, per_page=22, page_top=790)
    d.text(40, 100, 'Closing Balance: ' + money(cl, indian=True) + '(Cr)', 9, True)
    d.save(truth(rows, op, cl, ['2026-11-01', '2026-11-30']))


# 15. PNB/BoB-style: one Amount column with Dr/Cr after the number, rupee sign, header repeated on every page.
def in_pnb():
    d = Doc('in_pnb')
    op = 412300.00
    rows = txns(15, 34, dt.date(2026, 11, 1), 30, op, big=True, pin=IN_IN, pout=IN_OUT)
    cl = rows[-1]['bal']
    d.text(40, 800, 'EXAMPLE NATIONAL BANK', 13, True)
    d.text(40, 782, 'Statement for the period 01/11/2026 to 30/11/2026')
    cols = [('Txn Date', 28, False), ('Narration', 95, False), ('Amount', 440, True), ('Balance', 560, True)]

    def f(r):
        ds = dt.date.fromisoformat(r['date']).strftime('%d/%m/%Y')
        amt = r['out'] if r['out'] else r['in']
        return [ds, r['desc'][:30], 'Rs. ' + money(amt, indian=True) + (' Dr' if r['out'] else ' Cr'), money(r['bal'], indian=True) + ' Cr']
    d.text(40, 762, 'Opening Balance : ' + money(op, indian=True) + ' Cr', 9)
    table(d, rows, cols, 740, fmt_row=f, per_page=24, page_top=790)
    d.text(40, 100, 'Closing Balance : ' + money(cl, indian=True) + ' Cr', 9, True)
    d.save(truth(rows, op, cl, ['2026-11-01', '2026-11-30']))



# SBI e-statement style where the column headings are not text (drawn as a picture), with the account
# details block right above the table and 3-line descriptions holding a second date and the branch.
def in_sbi_nohdr():
    d = Doc('in_sbi_nohdr')
    op = 41250.75
    rows = txns(31, 40, dt.date(2026, 6, 1), 60, op, big=False, pin=IN_IN, pout=IN_OUT)
    cl = rows[-1]['bal']
    d.text(40, 826, 'EXAMPLE STATE BANK', 13, True)
    d.text(300, 812, 'Account Statement from 1 Jun 2026 to 31 Jul 2026')
    y = 790
    for s in ['Account Name : MR A EXAMPLE', 'Address : 1-2-3 EXAMPLE STREET, EXAMPLE CITY',
              'Branch Email ID : branch.00001@example.in', 'Account Number : 00000000001',
              'IFSC Code : EXAM0000001', 'Currency : INR', 'Interest Rate : 2.50 % p.a.', 'CKYCR Number : Not Available']:
        d.text(40, y, s); y -= 13
    # SBI's account summary box on the right: labelled amounts that are not transactions
    for lab, val, rest in [('Clear Balance :', '1,111.11CR', 'Branch Phone : 0000000000'),
                           ('Uncleared Amount :', '0.00', 'CIF Number : 00000000000'), ('+MOD Bal :', '0.00', ''),
                           ('Limit :', '0.00', ''), ('Monthly Avg Balance :', '0.00', 'Account Status : OPEN'),
                           ('Drawing Power :', '0.00', 'MICR Code : 000000000')]:
        d.text(40, y, lab); d.text(150, y, val)
        if rest: d.text(330, y, rest)
        y -= 13
    d.text(40, 812, 'Balance as on 1 Jun 2026 : ' + money(op, indian=True)); y += 4
    # headings drawn as a filled box with no text layer (as when the heading row is an image)
    d.c.setFillGray(0.85); d.c.rect(25, y - 4, 555, 16, fill=1, stroke=0); d.c.setFillGray(0)
    cols = [('', 28, False), ('', 88, False), ('', 148, False), ('', 330, False),
            ('', 440, True), ('', 505, True), ('', 575, True)]

    def f(r):
        i = rows.index(r)
        ds = dt.date.fromisoformat(r['date']).strftime('%d/%m/%Y')
        kind = 'WDL TFR' if r['out'] else 'DEP TFR'
        desc = [kind, r['desc'][:24], 'AT 00001 EXAMPLE BRANCH']
        # the description is centred on the row: its first line sits above the dates and amounts
        mid = lambda v: ['', v, ''] if v else ''
        return [mid(ds), mid(ds), desc, mid('00001234' + str(50000 + i)),
                mid(money(r['out'], indian=True)) if r['out'] else '',
                mid(money(r['in'], indian=True)) if r['in'] else '', mid(money(r['bal'], indian=True))]
    table(d, rows, cols, y + 12, fmt_row=f, per_page=14, page_top=790, row_h=16)
    d.text(40, 100, 'Closing Balance as on 31 Jul 2026 : ' + money(cl, indian=True), 9, True)
    d.save(truth(rows, op, cl, ['2026-06-01', '2026-07-31']))


# NZ layout A: "DD Mon" dates with no year, period crosses New Year, Withdrawals/Deposits/Balance, NZ$ in summary.
def nz_dmon():
    d = Doc('nz_dmon')
    op = 1450.00
    rows = txns(21, 34, dt.date(2026, 12, 10), 40, op)
    cl = rows[-1]['bal']
    d.text(40, 800, 'Example Kiwi Bank Ltd  (made-up NZ bank)', 12, True)
    d.text(40, 782, 'Statement period 10 December 2026 to 18 January 2027')
    d.text(40, 768, 'Opening balance NZ$' + money(op) + '    Closing balance NZ$' + money(cl))
    cols = [('Date', 40, False), ('Transaction details', 100, False), ('Withdrawals', 400, True), ('Deposits', 480, True), ('Balance', 555, True)]
    d.text(100, 728, 'Opening balance', 9, True); d.text(555, 728, money(op), right=True)
    def f(r):
        return [dt.date.fromisoformat(r['date']).strftime('%d %b'), r['desc'], money(r['out']) if r['out'] else '', money(r['in']) if r['in'] else '', money(r['bal'])]
    table(d, rows, cols, 745, fmt_row=f, per_page=40, first_gap=14)
    d.save(truth(rows, op, cl, ['2026-12-10', '2027-01-18']))


# NZ layout B: DD/MM/YY, Particulars / Code / Reference columns (NZ payment fields), one signed Amount column.
def nz_pcr():
    d = Doc('nz_pcr')
    op = 3200.00
    rows = txns(22, 30, dt.date(2026, 11, 1), 30, op)
    cl = rows[-1]['bal']
    d.text(40, 800, 'Example Harbour Bank NZ  (made-up)', 12, True)
    d.text(40, 782, 'Statement from 01/11/26 to 30/11/26')
    cols = [('Date', 30, False), ('Details', 80, False), ('Particulars', 230, False), ('Code', 300, False), ('Reference', 350, False), ('Amount', 490, True), ('Balance', 565, True)]
    d.text(80, 728, 'OPENING BALANCE', 9, True); d.text(565, 728, money(op), right=True)
    def f(r):
        i = rows.index(r)
        amt = -r['out'] if r['out'] else r['in']
        return [dt.date.fromisoformat(r['date']).strftime('%d/%m/%y'), r['desc'][:22], 'INV' + str(100 + i), 'C' + str(i % 7), 'REF' + str(5000 + i), sm(amt), money(r['bal'])]
    table(d, rows, cols, 745, fmt_row=f, per_page=40, first_gap=14)
    d.text(80, 110, 'CLOSING BALANCE', 9, True); d.text(565, 110, money(cl), right=True)
    d.save(truth(rows, op, cl, ['2026-11-01', '2026-11-30']))


for fn in [us_bank, uk_bank, au_bank, in_bank, de_bank, ca_bank, card_us, ie_bank, za_bank, scanned, in_sbi, in_icici, in_axis, in_kotak, in_pnb, in_sbi_nohdr, nz_dmon, nz_pcr]:
    fn()
print('made', len(os.listdir(OUT)) // 2, 'statements in', OUT)
