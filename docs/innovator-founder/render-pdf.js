const fs = require('fs');
const path = require('path');

const dir = __dirname;
const parts = ['app-part1.html', 'app-part2.html', 'app-part3.html', 'app-part4.html', 'app-part5.html'];
let html = parts.map(p => fs.readFileSync(path.join(dir, p), 'utf8')).join('\n');
html = html.replace(/<!--PART\d-->/g, '');
fs.writeFileSync(path.join(dir, 'application.html'), html, 'utf8');
console.log('application.html written:', html.length, 'bytes');

const pw = require(path.join('C:\\Users\\USER\\Downloads\\nextroof-v24-final (1)\\nextroof\\backend\\node_modules\\playwright-core'));
const chrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

(async () => {
  const browser = await pw.chromium.launch({ executablePath: chrome, headless: true });
  const page = await browser.newPage();
  await page.goto('file:///' + path.join(dir, 'application.html').replace(/\\/g, '/'), { waitUntil: 'networkidle' });

  const out = path.join(dir, 'Innovator-Founder-Application-NextRoof.pdf');
  await page.pdf({
    path: out,
    format: 'A4',
    printBackground: true,
    margin: { top: '16mm', bottom: '16mm', left: '14mm', right: '14mm' },
    displayHeaderFooter: true,
    headerTemplate: '<div></div>',
    footerTemplate: `
      <div style="width:100%;font-family:'Segoe UI',Arial,sans-serif;font-size:8px;color:#5B6B7C;padding:0 14mm;">
        <table style="width:100%;border-collapse:collapse;">
          <tr>
            <td style="text-align:left;width:50%;">nextroof.co.uk &bull; Innovator Founder Endorsement Application</td>
            <td style="text-align:right;width:50%;">Page <span class="pageNumber"></span> of <span class="totalPages"></span></td>
          </tr>
        </table>
      </div>`,
  });
  await browser.close();
  console.log('PDF written:', out);
})().catch(e => { console.error(e); process.exit(1); });