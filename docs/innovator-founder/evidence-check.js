const fs = require('fs');
const path = require('path');
const { chromium } = require('C:/Users/USER/Downloads/nextroof-v24-final (1)/nextroof/backend/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const p = await b.newPage({ viewport: { width: 900, height: 1300 } });
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const file = 'C:/Users/USER/Downloads/nextroof-v24-final (1)/nextroof/docs/innovator-founder/evidence-pack.html';
  await p.goto('file:///' + file.split(path.sep).join('/'), { waitUntil: 'networkidle' });
  const r = await p.evaluate(() => ({
    sections: [...document.querySelectorAll('.section-head h2')].map(e => e.textContent.trim()),
    tables: document.querySelectorAll('table').length,
    rows: document.querySelectorAll('tr').length,
    live: document.querySelectorAll('.t-LIVE').length,
    draft: document.querySelectorAll('.t-DRAFT').length,
    todo: document.querySelectorAll('.t-TODO').length,
    cards: document.querySelectorAll('.card').length,
    wide: [...document.querySelectorAll('.page')].filter(pg => pg.scrollWidth > pg.clientWidth + 2).length,
    docWidth: document.body.scrollWidth,
  }));
  console.log(JSON.stringify(r, null, 1));
  console.log('console errors:', errs.length ? errs : 'none');
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });