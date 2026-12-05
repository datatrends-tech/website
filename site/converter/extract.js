// Read the text of every page with pdf.js. Nothing leaves the machine.
export async function extractPages(pdfjs, data, opts = {}) {
  const task = pdfjs.getDocument({
    data,
    isEvalSupported: false,
    useSystemFonts: true,
    disableFontFace: true,
    cMapUrl: opts.cMapUrl,
    cMapPacked: true,
    ...(opts.password ? { password: opts.password } : {}),
  });
  const doc = await task.promise;
  const pages = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const tc = await page.getTextContent();
    const items = [];
    let rotated = 0;
    for (const it of tc.items) {
      if (!it.str || !it.transform) continue;
      const [a, b, c, d, e, f] = it.transform;
      if (Math.abs(b) > 0.01 || Math.abs(c) > 0.01) { rotated++; continue; } // skip rotated text
      items.push({ str: it.str, x: e, y: f, w: it.width, h: Math.abs(d) || it.height || 10 });
    }
    pages.push({ items, rotated });
    page.cleanup();
  }
  await task.destroy();
  return pages;
}
