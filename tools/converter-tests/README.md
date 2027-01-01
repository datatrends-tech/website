# Converter tests

All statements here are made up. Never add a real statement to this public repo.

    python3 gen.py /tmp/conv-out      # reportlab statements (US, UK, AU, NZ x2, IN x6 incl. SBI/ICICI/Axis-style, DE, CA, IE, ZA, US card, scanned)
    node run.mjs /tmp/conv-out        # compare with the truth files, plus planted-error tests
    node run.mjs review-set           # 18 Chromium-printed statements from the independent review (review-gen.mjs)

Each statement must read with every row, date and amount correct, and the checks must catch a deleted row and a swapped amount.
