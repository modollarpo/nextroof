const fs = require('fs');
const readline = require('readline');

const CSV = 'C:/Users/USER/Downloads/nextroof-v24-final (1)/nextroof/docs/business/LEASES_COU_2026_08.csv';

function parseDate(raw) {
  const s = String(raw || '').trim();
  if (!s) return 'PARSE_NULL';
  const m = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (m) {
    const d = new Date(`${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`);
    return isNaN(d.getTime()) ? 'INVALID' : d.toISOString().split('T')[0];
  }
  const dm = s.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)\s+(\d{4})$/);
  if (dm) {
    const months = { january: 0, february: 1, march: 2, april: 3, may: 4, june: 5, july: 6, august: 7, september: 8, october: 9, november: 10, december: 11 };
    const mon = months[dm[2].toLowerCase()];
    if (mon !== undefined) {
      const d = new Date(parseInt(dm[3], 10), mon, parseInt(dm[1], 10));
      return isNaN(d.getTime()) ? 'INVALID' : d.toISOString().split('T')[0];
    }
    return 'BAD_MONTH:' + dm[2];
  }
  return 'NO_MATCH';
}

async function main() {
  const rl = readline.createInterface({ input: fs.createReadStream(CSV), crlfDelay: Infinity });
  const weird = new Map();
  let count = 0;
  let first = true;
  for await (const line of rl) {
    if (first) { first = false; continue; }
    count++;
    const cols = [];
    let cur = '', inQ = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (inQ) {
        if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
        else cur += c;
      } else {
        if (c === '"') inQ = true;
        else if (c === ',') { cols.push(cur); cur = ''; }
        else cur += c;
      }
    }
    cols.push(cur);
    if (cols.length < 12) continue;
    const dol = cols[10];
    const term = cols[11];
    // Parse term 'from' date
    const tm = term.match(/^(\d+)\s+years?(?:\s*\(?less\s+(\d+)\s+days?\)?)?\s+from\s+(.+)$/i);
    if (tm) {
      const fromDate = tm[3].trim();
      const parsed = parseDate(fromDate);
      if (parsed === 'NO_MATCH' || parsed === 'BAD_MONTH:' || parsed === 'INVALID' || parsed === 'PARSE_NULL') {
        const key = fromDate.substring(0, 60);
        weird.set(key, (weird.get(key) || 0) + 1);
      }
    }
    const parsedDol = parseDate(dol);
    if (parsedDol === 'NO_MATCH' || parsedDol === 'BAD_MONTH:' || parsedDol === 'INVALID') {
      const key = 'DATE_OF_LEASE:' + dol.substring(0, 60);
      weird.set(key, (weird.get(key) || 0) + 1);
    }
  }
  console.log('total data lines:', count);
  console.log('--- unparseable patterns ---');
  let n = 0;
  for (const [k, v] of weird) {
    console.log(v, '\t', k);
    if (++n >= 20) break;
  }
  if (n === 0) console.log('(none)');
}

main().catch((e) => { console.error('FATAL', e); process.exit(1); });
