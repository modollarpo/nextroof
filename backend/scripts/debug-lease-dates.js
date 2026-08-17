const fs = require('fs');
const readline = require('readline');

const CSV = 'C:/Users/USER/Downloads/nextroof-v24-final (1)/nextroof/docs/business/LEASES_COU_2026_08.csv';

function sanitize(d) {
  if (!d || isNaN(d.getTime())) return null;
  const iso = d.toISOString().split('T')[0];
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : null;
}
function parseDate(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  let m = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (m) {
    const d = new Date(`${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`);
    return sanitize(d);
  }
  m = s.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)\s+(\d{4})/);
  if (m) {
    const months = { january: 0, february: 1, march: 2, april: 3, may: 4, june: 5, july: 6, august: 7, september: 8, october: 9, november: 10, december: 11 };
    const mon = months[m[2].toLowerCase()];
    if (mon !== undefined) {
      const d = new Date(parseInt(m[3], 10), mon, parseInt(m[1], 10));
      return sanitize(d);
    }
  }
  return sanitize(new Date(s));
}
function parseTerm(term) {
  if (!term) return { years: null, days: null, start: null, end: null };
  const cleaned = term.trim();
  const m = cleaned.match(/^(\d+)\s+years?(?:\s*\(?less\s+(\d+)\s+days?\)?)?\s+from\s+(.+)$/i);
  if (!m) return { years: null, days: null, start: null, end: null };
  const years = parseInt(m[1], 10) || null;
  const days = m[2] ? parseInt(m[2], 10) : null;
  const start = parseDate(m[3].trim());
  let end = null;
  if (start) {
    const e = new Date(start);
    e.setFullYear(e.getFullYear() + (years || 0));
    if (days) e.setDate(e.getDate() - days);
    if (e.getUTCFullYear() > 9999) end = '9999-12-31';
    else end = e.toISOString().split('T')[0];
  }
  return { years, days, start, end };
}

function parseCsvLine(line) {
  const out = [];
  let cur = '', inQ = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inQ) {
      if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
      else cur += c;
    } else {
      if (c === '"') inQ = true;
      else if (c === ',') { out.push(cur); cur = ''; }
      else cur += c;
    }
  }
  out.push(cur);
  return out;
}

async function main() {
  const rl = readline.createInterface({ input: fs.createReadStream(CSV), crlfDelay: Infinity });
  let count = 0, first = true;
  const bad = new Map();
  for await (const line of rl) {
    if (first) { first = false; continue; }
    count++;
    const cols = parseCsvLine(line);
    if (cols.length < 13) continue;
    const term = cols[11].trim();
    const t = parseTerm(term);
    const checks = [
      ['date_of_lease', parseDate(cols[10])],
      ['term_start', t.start],
      ['term_end', t.end],
    ];
    for (const [name, v] of checks) {
      if (v !== null && !/^\d{4}-\d{2}-\d{2}$/.test(v)) {
        const key = `${name} => '${v}'  (term: ${term.substring(0, 80)})`;
        bad.set(key, (bad.get(key) || 0) + 1);
      }
    }
    if (count % 20000 === 0) console.log('scanned', count);
  }
  console.log('total:', count);
  console.log('BAD:', bad.size);
  for (const [k, v] of bad) console.log(v, k);
}
main().catch((e) => { console.error('FATAL', e); process.exit(1); });
