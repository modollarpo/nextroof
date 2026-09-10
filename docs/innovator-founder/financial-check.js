const path = require('path');
const dir = __dirname;
const pw = require(path.join('C:\\Users\\USER\\Downloads\\nextroof-v24-final (1)\\nextroof\\backend\\node_modules\\playwright-core'));
const chrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

(async () => {
  const browser = await pw.chromium.launch({ executablePath: chrome, headless: true });
  const page = await browser.newPage({ viewport: { width: 900, height: 1100 } });
  await page.emulateMedia({ media: 'screen' });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto('file:///' + path.join(dir, 'financial-analysis.html').replace(/\\/g, '/'), { waitUntil: 'networkidle' });

  const report = await page.evaluate(() => {
    const out = {};
    out.docTitle = document.title;
    out.documentScrollWidth = document.documentElement.scrollWidth;
    out.viewportWidth = document.documentElement.clientWidth;
    out.sectionCount = document.querySelectorAll('.section-head').length;
    out.svgCount = document.querySelectorAll('svg').length;
    out.chartCount = document.querySelectorAll('.chartframe').length;
    out.cardCount = document.querySelectorAll('.card').length;
    out.todoCount = document.querySelectorAll('.todo').length;
    out.pageCount = document.querySelectorAll('.page').length;
    // numeric anchors
    out.has14p7 = /£14\.7m/.test(document.body.innerText) || /£14,700/.test(document.body.innerText);
    out.has431 = /£431k/.test(document.body.innerText);
    out.hasRule40 = /Rule of 40/.test(document.body.innerText);
    out.hasBalance = /Total liabilities & equity/.test(document.body.innerText);
    out.hasSources = /Market Research Future/.test(document.body.innerText);
    // horizontal overflow check
    const wide = [];
    document.querySelectorAll('body *').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.width > document.documentElement.clientWidth + 1) {
        wide.push(el.tagName + '.' + (el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className) + ' w=' + Math.round(r.width));
      }
    });
    out.wideElements = wide.slice(0, 12);
    out.wideCount = wide.length;
    out.titles = [...document.querySelectorAll('.section-head h2')].map(h => h.textContent);
    return out;
  });

  console.log(JSON.stringify(report, null, 2));
  console.log('console errors:', errors.length ? errors : 'none');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });