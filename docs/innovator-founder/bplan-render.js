const fs = require('fs');
const path = require('path');
const { chromium } = require('C:/Users/USER/Downloads/nextroof-v24-final (1)/nextroof/backend/node_modules/playwright-core');

const dir = __dirname;
const parts = ['bplan-part1.html', 'bplan-part2.html', 'bplan-part3.html', 'bplan-part4.html', 'bplan-part5.html', 'bplan-part6.html'];
const RE = /<!--PART[0-9]+-->|<!--PARTEND-->/g;

const html = parts.map((f) => fs.readFileSync(path.join(dir, f), 'utf8').replace(RE, '')).join('\n');
const master = path.join(dir, 'business-plan.html');
fs.writeFileSync(master, html);
console.log('business-plan.html written:', Buffer.byteLength(html), 'bytes');

const out = path.join(dir, 'Innovator-Founder-Business-Plan-NextRoof.pdf');
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

(async () => {
  const browser = await chromium.launch({ executablePath: chrome });
  const page = await browser.newPage({ viewport: { width: 900, height: 1300 }, deviceScaleFactor: 1 });
  await page.goto('file:///' + master.split(path.sep).join('/'), { waitUntil: 'networkidle' });
  const footer = `<div style="font-size:8px;color:#8FB0BF;width:100%;padding:0 16mm;display:flex;justify-content:space-between;align-items:center;"><span>NextRoof &middot; Business Plan &mdash; Go-To-Market &amp; Operations</span><span class="pageNumber"></span> / <span class="totalPages"></span></div>`;
  await page.pdf({ path: out, format: 'A4', printBackground: true, margin: { top: '16mm', bottom: '14mm', left: '16mm', right: '16mm' }, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: footer });
  await browser.close();
  console.log('PDF written:', out);
})().catch((e) => { console.error(e); process.exit(1); });