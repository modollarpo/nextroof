const fs = require('fs');
const path = require('path');
const { marked } = require('marked');

// ─── NextRoof Brand Tokens ────────────────────────────────────
const BRAND = {
  navy:        '#0F2942',
  navyMid:     '#113658',
  navyLight:   '#1A3D5C',
  teal:        '#0E7490',
  tealLight:   '#14B8A6',
  cyan:        '#2DD4BF',
  cyanPale:    '#CCFBF1',
  white:       '#FFFFFF',
  surface:     '#F8FAFC',
  surfaceAlt:  '#F1F5F9',
  textPrimary: '#0F172A',
  textSec:     '#334155',
  textMuted:   '#64748B',
  textFaint:   '#94A3B8',
  border:      '#E2E8F0',
  borderStrong:'#CBD5E1',
  success:     '#10B981',
  warning:     '#F59E0B',
  danger:      '#EF4444',
  font:        "'DM Sans', 'Segoe UI', system-ui, -apple-system, sans-serif",
  mono:        "'DM Mono', 'Fira Code', 'Consolas', monospace",
};

// ─── Configure marked ─────────────────────────────────────────
marked.setOptions({
  gfm: true,
  breaks: false,
});

// ─── HTML Template ────────────────────────────────────────────
function buildHTML(title, bodyHTML, meta = {}) {
  const now = new Date();
  const dateStr = now.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${title} — NextRoof Ltd</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700;1,9..40,400&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet" />
<style>
  /* ── Reset ─────────────────────────────────────── */
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  @page {
    size: A4;
    margin: 0;
  }

  body {
    font-family: ${BRAND.font};
    font-size: 10.5pt;
    line-height: 1.65;
    color: ${BRAND.textPrimary};
    background: ${BRAND.white};
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  /* ── Cover Page ─────────────────────────────────── */
  .cover {
    width: 210mm;
    height: 297mm;
    background: linear-gradient(160deg, ${BRAND.navy} 0%, ${BRAND.navyMid} 40%, ${BRAND.teal} 100%);
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: 60px 72px;
    page-break-after: always;
    position: relative;
    overflow: hidden;
  }

  .cover::before {
    content: '';
    position: absolute;
    inset: 0;
    background: radial-gradient(circle at 80% 20%, rgba(45,212,191,0.15) 0%, transparent 50%),
                radial-gradient(circle at 20% 80%, rgba(14,116,144,0.1) 0%, transparent 50%);
  }

  .cover::after {
    content: '';
    position: absolute;
    bottom: -80px;
    right: -80px;
    width: 400px;
    height: 400px;
    border-radius: 50%;
    background: rgba(45,212,191,0.08);
  }

  .cover * { position: relative; z-index: 1; }

  .cover-logo {
    font-size: 28pt;
    font-weight: 700;
    color: ${BRAND.white};
    letter-spacing: -0.5px;
    margin-bottom: 8px;
  }

  .cover-logo span { color: ${BRAND.cyan}; }

  .cover-tagline {
    font-size: 11pt;
    color: rgba(255,255,255,0.6);
    font-weight: 400;
    margin-bottom: 60px;
    letter-spacing: 0.5px;
  }

  .cover-title {
    font-size: 32pt;
    font-weight: 700;
    color: ${BRAND.white};
    line-height: 1.15;
    letter-spacing: -0.5px;
    margin-bottom: 16px;
    max-width: 500px;
  }

  .cover-subtitle {
    font-size: 13pt;
    color: rgba(255,255,255,0.7);
    font-weight: 400;
    max-width: 480px;
    line-height: 1.5;
    margin-bottom: 80px;
  }

  .cover-meta {
    font-size: 9pt;
    color: rgba(255,255,255,0.45);
    line-height: 1.8;
  }

  .cover-meta strong { color: rgba(255,255,255,0.7); font-weight: 500; }

  .cover-accent {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    height: 4px;
    background: linear-gradient(90deg, ${BRAND.cyan}, ${BRAND.tealLight}, ${BRAND.cyan});
  }

  /* ── Content Pages ──────────────────────────────── */
  .page {
    width: 210mm;
    min-height: 297mm;
    padding: 56px 64px 72px 64px;
    page-break-after: always;
    position: relative;
  }

  .page::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 3px;
    background: linear-gradient(90deg, ${BRAND.navy}, ${BRAND.teal}, ${BRAND.cyan});
  }

  .page-footer {
    position: absolute;
    bottom: 28px;
    left: 64px;
    right: 64px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 7.5pt;
    color: ${BRAND.textFaint};
    border-top: 1px solid ${BRAND.border};
    padding-top: 10px;
  }

  .page-footer .brand { font-weight: 600; color: ${BRAND.teal}; }

  /* ── Typography ─────────────────────────────────── */
  h1 {
    font-size: 22pt;
    font-weight: 700;
    color: ${BRAND.navy};
    letter-spacing: -0.3px;
    line-height: 1.2;
    margin: 0 0 24px 0;
    padding-bottom: 12px;
    border-bottom: 2px solid ${BRAND.cyan};
  }

  h2 {
    font-size: 15pt;
    font-weight: 700;
    color: ${BRAND.navy};
    letter-spacing: -0.2px;
    line-height: 1.25;
    margin: 32px 0 12px 0;
    padding-bottom: 8px;
    border-bottom: 1px solid ${BRAND.border};
  }

  h3 {
    font-size: 12pt;
    font-weight: 600;
    color: ${BRAND.teal};
    margin: 24px 0 8px 0;
    line-height: 1.3;
  }

  h4 {
    font-size: 10.5pt;
    font-weight: 600;
    color: ${BRAND.textPrimary};
    margin: 16px 0 6px 0;
  }

  p {
    margin: 0 0 10px 0;
    color: ${BRAND.textSec};
  }

  strong { color: ${BRAND.textPrimary}; font-weight: 600; }

  /* ── Lists ──────────────────────────────────────── */
  ul, ol {
    margin: 0 0 12px 0;
    padding-left: 22px;
    color: ${BRAND.textSec};
  }

  li {
    margin-bottom: 4px;
    line-height: 1.55;
  }

  li strong { color: ${BRAND.textPrimary}; }

  /* ── Tables ─────────────────────────────────────── */
  table {
    width: 100%;
    border-collapse: collapse;
    margin: 16px 0;
    font-size: 9pt;
  }

  thead th {
    background: ${BRAND.navy};
    color: ${BRAND.white};
    font-weight: 600;
    text-align: left;
    padding: 10px 12px;
    font-size: 8.5pt;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  thead th:first-child { border-radius: 6px 0 0 0; }
  thead th:last-child { border-radius: 0 6px 0 0; }

  tbody td {
    padding: 9px 12px;
    border-bottom: 1px solid ${BRAND.border};
    color: ${BRAND.textSec};
    vertical-align: top;
  }

  tbody tr:nth-child(even) { background: ${BRAND.surface}; }
  tbody tr:hover { background: ${BRAND.surfaceAlt}; }

  tbody td:first-child { font-weight: 500; color: ${BRAND.textPrimary}; }

  /* ── Code ───────────────────────────────────────── */
  code {
    font-family: ${BRAND.mono};
    font-size: 9pt;
    background: ${BRAND.surfaceAlt};
    color: ${BRAND.teal};
    padding: 2px 5px;
    border-radius: 4px;
  }

  pre {
    background: ${BRAND.navy};
    color: ${BRAND.cyanPale};
    padding: 16px 20px;
    border-radius: 8px;
    overflow-x: auto;
    margin: 12px 0;
    font-size: 8.5pt;
    line-height: 1.5;
  }

  pre code {
    background: transparent;
    color: inherit;
    padding: 0;
  }

  /* ── Blockquotes ────────────────────────────────── */
  blockquote {
    border-left: 3px solid ${BRAND.cyan};
    background: ${BRAND.surface};
    padding: 14px 18px;
    margin: 14px 0;
    border-radius: 0 6px 6px 0;
    font-style: italic;
    color: ${BRAND.textMuted};
  }

  blockquote p { margin-bottom: 0; color: inherit; }

  /* ── Horizontal Rules ───────────────────────────── */
  hr {
    border: none;
    height: 1px;
    background: ${BRAND.border};
    margin: 24px 0;
  }

  /* ── Callout Boxes ──────────────────────────────── */
  .callout {
    background: linear-gradient(135deg, rgba(14,116,144,0.06), rgba(45,212,191,0.04));
    border: 1px solid rgba(14,116,144,0.15);
    border-left: 3px solid ${BRAND.teal};
    padding: 14px 18px;
    border-radius: 0 8px 8px 0;
    margin: 14px 0;
  }

  /* ── Links ──────────────────────────────────────── */
  a {
    color: ${BRAND.teal};
    text-decoration: none;
  }

  /* ── Utility ────────────────────────────────────── */
  .text-navy { color: ${BRAND.navy}; }
  .text-teal { color: ${BRAND.teal}; }
  .text-cyan { color: ${BRAND.cyan}; }
  .text-muted { color: ${BRAND.textMuted}; }
  .font-bold { font-weight: 700; }
  .mt-0 { margin-top: 0; }
  .mb-0 { margin-bottom: 0; }

  /* ── Page Breaks ────────────────────────────────── */
  .page-break { page-break-before: always; }

  /* ── Print Specific ─────────────────────────────── */
  @media print {
    body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .cover { page-break-after: always; }
    .page { page-break-after: always; }
  }
</style>
</head>
<body>

<!-- ═══ Cover Page ═══ -->
<div class="cover">
  <div class="cover-logo">Next<span>Roof</span></div>
  <div class="cover-tagline">AI-POWERED PROPERTY MANAGEMENT</div>
  <div class="cover-title">${title}</div>
  <div class="cover-subtitle">${meta.subtitle || 'Comprehensive business documentation for NextRoof Ltd — the AI-powered property platform transforming how agents, landlords and tenants transact across six markets.'}</div>
  <div class="cover-meta">
    <strong>Company:</strong> NextRoof Ltd<br/>
    <strong>Website:</strong> nextroof.co.uk<br/>
    <strong>Date:</strong> ${dateStr}<br/>
    <strong>Classification:</strong> ${meta.classification || 'Confidential — For Internal Use'}
  </div>
  <div class="cover-accent"></div>
</div>

<!-- ═══ Content ═══ -->
${bodyHTML}

</body>
</html>`;
}

// ─── Post-process HTML for better page layout ────────────────
function postProcessHTML(html) {
  // Split content into pages at h1 boundaries
  const sections = html.split(/(?=<h1[^>]*>)/g);
  let output = '';
  let isFirstSection = true;

  for (const section of sections) {
    if (!section.trim()) continue;

    if (isFirstSection) {
      // First section starts on the first content page
      output += `<div class="page">`;
      output += section;
      output += `<div class="page-footer"><span class="brand">NextRoof</span> <span>nextroof.co.uk</span> <span>Confidential</span></div>`;
      output += `</div>`;
      isFirstSection = false;
    } else {
      // Subsequent sections start a new page
      output += `<div class="page page-break">`;
      output += section;
      output += `<div class="page-footer"><span class="brand">NextRoof</span> <span>nextroof.co.uk</span> <span>Confidential</span></div>`;
      output += `</div>`;
    }
  }

  return output;
}

// ─── Convert Markdown to branded PDF ─────────────────────────
async function convertToPDF(mdPath, outputPath) {
  const puppeteer = require('puppeteer');

  const mdContent = fs.readFileSync(mdPath, 'utf-8');
  const title = path.basename(mdPath, '.md')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());

  // Convert markdown to HTML
  const bodyHTML = marked.parse(mdContent);
  const paginatedHTML = postProcessHTML(bodyHTML);

  const fullHTML = buildHTML(title, paginatedHTML, {
    subtitle: getSubtitle(title),
    classification: 'Confidential — For Internal Use',
  });

  // Launch puppeteer with system Chrome
  const browser = await puppeteer.launch({
    headless: 'new',
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  const page = await browser.newPage();
  await page.setContent(fullHTML, { waitUntil: 'networkidle0', timeout: 30000 });

  // Wait for fonts to load
  await page.evaluateHandle('document.fonts.ready');

  await page.pdf({
    path: outputPath,
    format: 'A4',
    printBackground: true,
    margin: { top: 0, bottom: 0, left: 0, right: 0 },
    preferCSSPageSize: true,
  });

  await browser.close();
  console.log(`  ✓ ${path.basename(outputPath)}`);
}

// ─── Subtitles for each document ─────────────────────────────
function getSubtitle(title) {
  const subtitles = {
    'Business Plan': 'A comprehensive 10-year strategic plan covering market opportunity, product vision, go-to-market strategy, financial projections, and funding requirements for NextRoof Ltd.',
    'Financial Plan': 'Five-year financial projections, unit economics, cash flow analysis, scenario modelling, and funding roadmap for NextRoof Ltd across six international markets.',
    'Competitive Analysis': 'In-depth market landscape analysis covering 20+ competitors, feature comparison matrix, positioning strategy, and competitive advantages for NextRoof Ltd.',
    'Moat': 'Strategic defensibility analysis detailing seven MOAT layers — network effects, data advantages, AI/technology, switching costs, brand, regulatory compliance, and multi-market presence.',
    'Founders Agreement': 'Comprehensive legal framework for NextRoof Ltd co-founders covering equity structure, vesting schedules, intellectual property, exit provisions, and governance.',
    'Cofounder Job Description': 'Detailed role specifications for three co-founder positions — CTO, COO, and CPO — including responsibilities, requirements, compensation, and hiring process.',
    'Regulatory Compliance': 'Multi-jurisdiction regulatory compliance guide covering UK GDPR, AML/KYC, FCA requirements, and data protection laws across six operating markets.',
    'Go To Market Strategy': 'Complete go-to-market playbook with market segmentation, channel strategy, launch phases, sales processes, pricing strategy, and customer success framework.',
    'Pitch Deck Outline': 'Investor pitch deck structure with 12 slides plus appendix, including speaker notes, design guidelines, and financial detail for fundraising.',
  };
  return subtitles[title] || 'NextRoof Ltd — AI-Powered Property Management Platform.';
}

// ─── Main ────────────────────────────────────────────────────
async function main() {
  const dir = __dirname;
  const outputDir = path.join(dir, 'pdfs');

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const mdFiles = fs.readdirSync(dir)
    .filter(f => f.endsWith('.md') && f !== 'README.md')
    .sort();

  console.log(`\n  NextRoof PDF Generator`);
  console.log(`  ${'─'.repeat(40)}`);
  console.log(`  Converting ${mdFiles.length} documents...\n`);

  for (const file of mdFiles) {
    const mdPath = path.join(dir, file);
    const pdfName = file.replace('.md', '.pdf');
    const pdfPath = path.join(outputDir, pdfName);

    try {
      await convertToPDF(mdPath, pdfPath);
    } catch (err) {
      console.error(`  ✗ ${pdfName}: ${err.message}`);
    }
  }

  console.log(`\n  Done! PDFs saved to: ${outputDir}\n`);
}

main().catch(console.error);
