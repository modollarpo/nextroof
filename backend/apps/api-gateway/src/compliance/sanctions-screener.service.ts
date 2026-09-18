// ============================================================
// NextRoof — Sanctions Screening Service
// Screens names against the official OFAC SDN list (US) and the
// UK Office of Financial Sanctions Implementation (OFSI)
// consolidated list. Both are free public government feeds.
//
// FAULT POLICY — FAIL CLOSED:
//   Until at least one feed has loaded successfully, screening
//   returns 'review' (manual review required) — it NEVER returns
//   'clear' from an empty index. If a feed download fails the
//   previously loaded in-memory list is retained (stale-but-real).
// ============================================================
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';

export interface SanctionsScreen {
  result: 'clear' | 'match' | 'review';
  matched: string[];
  sources: string[];
  notes: string;
}

interface SanctionsEntry {
  name: string;
  tokens: string[];
  source: 'ofac' | 'ofsi';
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; } else { inQ = false; }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQ = true;
    } else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function normalizeName(s: string): string {
  return (s || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

@Injectable()
export class SanctionsScreenerService {
  private readonly logger = new Logger(SanctionsScreenerService.name);
  private entries: SanctionsEntry[] = [];
  private exactForms = new Set<string>();
  private lastLoadedAt: Date | null = null;
  private readonly ofacUrl = 'https://www.treasury.gov/ofac/downloads/sdn.csv';
  private readonly ofsiUrl = 'https://ofsistorage.blob.core.windows.net/publishlive/2022format/ConList.csv';

  constructor(private readonly config: ConfigService) {}

  async onApplicationBootstrap(): Promise<void> {
    if (this.config.get('SANCTIONS_FEEDS_DISABLED') !== 'true') {
      await this.refreshLists().catch(e => this.logger.error(`Initial sanctions load failed: ${e.message}`));
    }
  }

  @Cron(CronExpression.EVERY_DAY_AT_6AM)
  async refreshLists(): Promise<void> {
    const [ofac, ofsi] = await Promise.all([this.loadOfac(), this.loadOfsi()]);
    const newEntries = [...ofac.entries, ...ofsi.entries];
    const exact = new Set<string>();
    for (const e of newEntries) {
      exact.add(e.tokens.join(' '));
      exact.add([...e.tokens].reverse().join(' '));
    }
    if (newEntries.length > 0) {
      this.entries = newEntries;
      this.exactForms = exact;
      this.lastLoadedAt = new Date();
      this.logger.log(
        `Sanctions lists refreshed: ${ofac.entries.length} OFAC + ${ofsi.entries.length} OFSI = ${newEntries.length} entries`,
      );
    } else {
      this.logger.warn('Sanctions refresh produced 0 entries — retaining previous list (fail closed until load succeeds)');
    }
  }

  private async fetchText(url: string, timeoutMs = 60_000): Promise<string> {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) throw new Error(`GET ${url} -> ${res.status}`);
      return await res.text();
    } finally {
      clearTimeout(t);
    }
  }

  private async loadOfac(): Promise<{ entries: SanctionsEntry[] }> {
    const url = this.config.get('OFAC_SDN_URL', this.ofacUrl);
    const entries: SanctionsEntry[] = [];
    const text = await this.fetchText(url);
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const parts = parseCsvLine(line);
      const tokens = normalizeName(parts[1] ?? '').split(' ').filter(Boolean);
      if (tokens.length) entries.push({ name: parts[1], tokens, source: 'ofac' });
    }
    return { entries };
  }

  private async loadOfsi(): Promise<{ entries: SanctionsEntry[] }> {
    const url = this.config.get('OFSI_CONLIST_URL', this.ofsiUrl);
    const entries: SanctionsEntry[] = [];
    const text = await this.fetchText(url);
    const lines = text.split(/\r?\n/);
    // Line 0 = "Last Updated,<date>", line 1 = column header (Name 6, Name 1..5, ...)
    const data = lines.slice(2);
    for (const line of data) {
      if (!line.trim()) continue;
      const f = parseCsvLine(line);
      // Name columns: Name 6 fields[0], Name 1..5 fields[1..6]
      const nameParts = [f[1], f[2], f[3], f[4], f[5], f[6], f[0]]
        .map(n => (n || '').trim())
        .filter(Boolean);
      if (!nameParts.length) continue;
      const tokens = normalizeName(nameParts.join(' ')).split(' ').filter(Boolean);
      if (tokens.length) entries.push({ name: nameParts.join(' '), tokens, source: 'ofsi' });
    }
    return { entries };
  }

  isLoaded(): boolean {
    return !!this.lastLoadedAt && this.entries.length > 0;
  }

  getFeedStatus(): { loaded: boolean; entries: number; lastLoadedAt: string | null; sources: string[] } {
    return {
      loaded: this.isLoaded(),
      entries: this.entries.length,
      lastLoadedAt: this.lastLoadedAt?.toISOString() ?? null,
      sources: this.entries.length ? [...new Set(this.entries.map(e => e.source))] : [],
    };
  }

  /**
   * Screen an individual/organisation name.
   * result: 'clear' | 'review' | 'match'
   */
  async screenIndividual(name: string): Promise<SanctionsScreen> {
    const qt = normalizeName(name).split(' ').filter(Boolean);
    if (!qt.length) {
      return { result: 'review', matched: [], sources: this.getFeedStatus().sources, notes: 'No screenable name supplied' };
    }
    if (!this.isLoaded()) {
      return {
        result: 'review',
        matched: [],
        sources: this.getFeedStatus().sources,
        notes: 'Sanctions lists not yet loaded — fail closed pending manual review',
      };
    }

    const q = qt.join(' ');
    const qRev = [...qt].reverse().join(' ');
    if (this.exactForms.has(q) || this.exactForms.has(qRev)) {
      return { result: 'match', matched: [name], sources: this.getFeedStatus().sources, notes: 'Exact match on sanctions list' };
    }

    let best = 0;
    const medium: string[] = [];
    for (const e of this.entries) {
      let score = 0;
      if (qt.length >= 2 && qt.every(t => e.tokens.includes(t))) score = 0.9;
      else if (e.tokens.length >= 2 && qt.length >= 3 && e.tokens.every(t => qt.includes(t))) score = 0.8;
      if (score > best) {
        best = score;
        medium.length = 0;
        medium.push(e.name);
      } else if (score === best && score > 0) {
        medium.push(e.name);
      }
    }

    if (best >= 0.9) {
      return { result: 'match', matched: medium.slice(0, 10), sources: this.getFeedStatus().sources, notes: 'Name matches a sanctions list entry' };
    }
    if (best >= 0.8) {
      return { result: 'review', matched: medium.slice(0, 10), sources: this.getFeedStatus().sources, notes: 'Possible partial match — manual review required' };
    }
    return { result: 'clear', matched: [], sources: this.getFeedStatus().sources, notes: 'No sanctions list match' };
  }
}