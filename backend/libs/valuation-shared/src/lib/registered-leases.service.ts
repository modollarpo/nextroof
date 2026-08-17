import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { Cron } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { firstValueFrom } from 'rxjs';
import * as csv from 'csv-parser';
import * as yauzl from 'yauzl';
import { createWriteStream, createReadStream, existsSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
export interface UseLandPropertyDataResource {
  file_count: number;
  file_name: string;
  file_size: string;
  format: string;
  name: string;
  row_count?: number;
}

export interface UseLandPropertyDataMetadata {
  description?: string;
  external?: boolean;
  fee?: string;
  file_count?: number;
  file_size?: string;
  format?: string;
  last_updated?: string;
  licence_id?: string;
  name?: string;
  private?: boolean;
  public_resources?: UseLandPropertyDataResource[];
  resources?: UseLandPropertyDataResource[];
  state?: string;
  tech_spec_url?: string;
  title?: string;
  type?: string;
  update_frequency?: string;
  version?: string;
}

export interface UseLandPropertyDataDownload {
  download_url: string;
  resource: string;
  valid_for_seconds: number;
}

export interface LeaseRecord {
  uniqueIdentifier: string;
  tenure: string;
  registerPropertyDescription: string;
  county: string;
  region: string;
  associatedPropertyDescriptionId: string;
  associatedPropertyDescription: string;
  osUprn: string;
  pricePaid: number | null;
  regOrder: number;
  dateOfLease: string;
  term: string;
  alienationClauseIndicator: string;
  changeIndicator?: string;
  changeDate?: string;
}

export interface ParsedTerm {
  termYears: number | null;
  termDays: number | null;
  leaseStart: string | null;
  leaseEnd: string | null;
}

@Injectable()
export class RegisteredLeasesService {
  private readonly logger = new Logger(RegisteredLeasesService.name);
  private readonly couUrl: string;
  private readonly fullUrl: string;
  private readonly ulpdBaseUrl: string;
  private readonly ulpdApiKey: string;

  constructor(
    private readonly http: HttpService,
    private readonly config: ConfigService,
    @InjectDataSource() private readonly ds: DataSource,
  ) {
    this.couUrl = this.config.get<string>('LAND_REGISTRY_LEASES_COU_URL') ?? '';
    this.fullUrl = this.config.get<string>('LAND_REGISTRY_LEASES_FULL_URL') ?? '';
    this.ulpdBaseUrl = (
      this.config.get<string>('LAND_REGISTRY_ULPD_BASE_URL') ??
      'https://use-land-property-data.service.gov.uk/api/v1/'
    ).replace(/\/+$/, '');
    this.ulpdApiKey = this.config.get<string>('LAND_REGISTRY_API_KEY') ?? '';
  }

  async ensureSchema(): Promise<void> {
    await this.ds.query(`
      CREATE TABLE IF NOT EXISTS land_registry_leases (
        unique_identifier TEXT PRIMARY KEY,
        tenure TEXT,
        register_property_description TEXT,
        county TEXT,
        region TEXT,
        associated_property_description_id TEXT,
        associated_property_description TEXT,
        os_uprn TEXT,
        price_paid BIGINT,
        reg_order INTEGER,
        date_of_lease DATE,
        term TEXT,
        term_years INTEGER,
        term_days INTEGER,
        lease_start DATE,
        lease_end DATE,
        alienation_clause_indicator TEXT,
        change_indicator TEXT,
        change_date DATE,
        updated_at TIMESTAMPTZ DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS idx_lrl_uprn ON land_registry_leases (os_uprn);
      CREATE INDEX IF NOT EXISTS idx_lrl_postcode ON land_registry_leases (register_property_description);
      CREATE INDEX IF NOT EXISTS idx_lrl_lease_end ON land_registry_leases (lease_end);
      CREATE INDEX IF NOT EXISTS idx_lrl_region ON land_registry_leases (region);
    `);
  }

  parseTerm(term: string): ParsedTerm {
    if (!term) return { termYears: null, termDays: null, leaseStart: null, leaseEnd: null };
    const cleaned = term.trim();
    const match = cleaned.match(/^(\d+)\s+years?(?:\s*\(?less\s+(\d+)\s+days?\)?)?\s+from\s+(.+)$/i);
    if (!match) return { termYears: null, termDays: null, leaseStart: null, leaseEnd: null };

    const termYears = parseInt(match[1], 10) || null;
    const termDays = match[2] ? parseInt(match[2], 10) : null;
    const leaseStart = this.parseDate(match[3].trim());
    let leaseEnd: string | null = null;
    if (leaseStart) {
      const start = new Date(leaseStart);
      const end = new Date(start);
      end.setFullYear(end.getFullYear() + (termYears ?? 0));
      if (termDays) end.setDate(end.getDate() - termDays);
      if (end.getUTCFullYear() > 9999) leaseEnd = '9999-12-31';
      else leaseEnd = end.toISOString().split('T')[0];
    }
    return { termYears, termDays, leaseStart, leaseEnd };
  }

  private parseDate(raw: string): string | null {
    const s = (raw ?? '').trim();
    if (!s) return null;
    let dmY = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
    if (dmY) {
      const d = new Date(`${dmY[3]}-${dmY[2].padStart(2, '0')}-${dmY[1].padStart(2, '0')}`);
      return this.sanitizeDate(d);
    }
    // Leading date only: "25 December 1913 renewable as therein mentioned" -> 25 December 1913
    dmY = s.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)\s+(\d{4})/);
    if (dmY) {
      const months: Record<string, number> = { january: 0, february: 1, march: 2, april: 3, may: 4, june: 5, july: 6, august: 7, september: 8, october: 9, november: 10, december: 11 };
      const mon = months[dmY[2].toLowerCase()];
      if (mon !== undefined) {
        const d = new Date(parseInt(dmY[3], 10), mon, parseInt(dmY[1], 10));
        return this.sanitizeDate(d);
      }
    }
    return this.sanitizeDate(new Date(s));
  }

  private sanitizeDate(d: Date): string | null {
    if (isNaN(d.getTime())) return null;
    const iso = d.toISOString().split('T')[0];
    return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : null;
  }

  private mapRow(row: any, hasChangeColumns: boolean): LeaseRecord {
    const get = (i: number): string => (row[i] ?? '').trim();
    const price = get(8);
    return {
      uniqueIdentifier: get(0),
      tenure: get(1),
      registerPropertyDescription: get(2),
      county: get(3),
      region: get(4),
      associatedPropertyDescriptionId: get(5),
      associatedPropertyDescription: get(6),
      osUprn: get(7),
      pricePaid: price ? (parseInt(price, 10) || null) : null,
      regOrder: parseInt(get(9), 10) || 0,
      dateOfLease: get(10),
      term: get(11),
      alienationClauseIndicator: get(12),
      changeIndicator: hasChangeColumns ? get(13) : undefined,
      changeDate: hasChangeColumns ? get(14) : undefined,
    };
  }

  async ingestCou(): Promise<{ ingested: number; error?: string }> {
    if (!this.couUrl) {
      const local = this.config.get<string>('LAND_REGISTRY_LEASES_COU_LOCAL');
      if (local) return this.ingestFromFile(local);
      try {
        const dl = await this.resolveApiDownload('Change Only File');
        return await this.ingestFromUrl(dl.download_url, true);
      } catch (err) {
        return { ingested: 0, error: `ULPD API resolve failed: ${err?.message}` };
      }
    }
    return this.ingestFromUrl(this.couUrl, true);
  }

  async ingestFull(): Promise<{ ingested: number; error?: string }> {
    if (!this.fullUrl) {
      const local = this.config.get<string>('LAND_REGISTRY_LEASES_FULL_LOCAL');
      if (local) return this.ingestFromFile(local);
      try {
        const dl = await this.resolveApiDownload('Full File');
        return await this.ingestFromUrl(dl.download_url, false);
      } catch (err) {
        return { ingested: 0, error: `ULPD API resolve failed: ${err?.message}` };
      }
    }
    return this.ingestFromUrl(this.fullUrl, false);
  }

  /**
   * Resolve the current monthly zip for a given resource of the `leases` dataset
   * via the Use Land and Property Data API. Download URLs are pre-signed and
   * only valid for a few seconds, so this must be called immediately before
   * downloading.
   */
  async resolveApiDownload(
    resourceName: 'Full File' | 'Change Only File',
  ): Promise<{ fileName: string; download_url: string }> {
    if (!this.ulpdApiKey) throw new Error('LAND_REGISTRY_API_KEY not configured');
    const headers = { Authorization: this.ulpdApiKey, Accept: 'application/json' };

    const meta = await firstValueFrom(
      this.http.get<{ result: UseLandPropertyDataMetadata }>(
        `${this.ulpdBaseUrl}/datasets/leases`,
        { headers },
      ),
    );
    const resource = (meta.data.result?.resources ?? []).find(r => r.name === resourceName);
    if (!resource) throw new Error(`Resource "${resourceName}" not found for leases dataset`);

    const dl = await firstValueFrom(
      this.http.get<{ result: UseLandPropertyDataDownload }>(
        `${this.ulpdBaseUrl}/datasets/leases/${encodeURIComponent(resource.file_name)}`,
        { headers },
      ),
    );
    if (!dl.data.result?.download_url) throw new Error(`No download URL for ${resource.file_name}`);
    return { fileName: resource.file_name, download_url: dl.data.result.download_url };
  }

  private async ingestFromFile(path: string): Promise<{ ingested: number }> {
    return this.ingestStream(createReadStream(path));
  }

  private async ingestFromUrl(url: string, hasChangeColumns: boolean): Promise<{ ingested: number }> {
    const isZip = /\.zip(?:\?|$)/i.test(url);
    if (isZip) return this.ingestFromZipUrl(url, hasChangeColumns);

    const res = await firstValueFrom(
      this.http.get(url, { responseType: 'stream', timeout: 900000 }),
    );
    return this.ingestStream(res.data as NodeJS.ReadableStream, hasChangeColumns);
  }

  private async ingestFromZipUrl(url: string, hasChangeColumns: boolean): Promise<{ ingested: number }> {
    const tmpPath = join(tmpdir(), `lr-leases-${Date.now()}.zip`);
    try {
      const res = await firstValueFrom(
        this.http.get(url, { responseType: 'stream', timeout: 3600000 }),
      );
      await new Promise<void>((resolve, reject) => {
        const ws = createWriteStream(tmpPath);
        (res.data as NodeJS.ReadableStream).on('error', reject);
        ws.on('finish', () => resolve());
        ws.on('error', reject);
        (res.data as NodeJS.ReadableStream).pipe(ws);
      });
      return await this.ingestZip(tmpPath, hasChangeColumns);
    } finally {
      if (existsSync(tmpPath)) rmSync(tmpPath, { force: true });
    }
  }

  private async ingestZip(zipPath: string, hasChangeColumns: boolean): Promise<{ ingested: number }> {
    return new Promise<{ ingested: number }>((resolve, reject) => {
      yauzl.open(zipPath, { lazyEntries: true }, (err, zipfile) => {
        if (err || !zipfile) return reject(err ?? new Error('Failed to open zip'));
        zipfile.on('entry', (entry: yauzl.Entry) => {
          if (!/\.csv$/i.test(entry.fileName)) {
            zipfile.readEntry();
            return;
          }
          zipfile.openReadStream(entry, async (streamErr, readStream) => {
            if (streamErr || !readStream) {
              zipfile.close();
              return reject(streamErr ?? new Error('Failed to open zip entry'));
            }
            try {
              const result = await this.ingestStream(readStream, hasChangeColumns);
              zipfile.close();
              resolve(result);
            } catch (ingestErr) {
              zipfile.close();
              reject(ingestErr);
            }
          });
        });
        zipfile.on('end', () => {
          reject(new Error('No CSV entry found in archive'));
        });
        zipfile.on('error', reject);
        zipfile.readEntry();
      });
    });
  }

  private async ingestStream(stream: NodeJS.ReadableStream, hasChangeColumns = true): Promise<{ ingested: number }> {
    await this.ensureSchema();
    const batchSize = 500;
    let batch: LeaseRecord[] = [];
    let ingested = 0;
    let firstLine = true;

    const flush = async () => {
      if (batch.length === 0) return;
      const toUpsert = batch;
      batch = [];
      await this.upsertBatch(toUpsert);
      ingested += toUpsert.length;
    };

    const parser = stream.pipe(csv({ headers: false }));
    for await (const row of parser) {
      if (firstLine) {
        firstLine = false;
        const h = String(row[0] ?? '').toLowerCase();
        if (h.includes('unique')) continue;
      }
      const rec = this.mapRow(row, hasChangeColumns);
      if (rec.changeIndicator === 'D') {
        await this.ds.query(`DELETE FROM land_registry_leases WHERE unique_identifier = $1`, [rec.uniqueIdentifier]);
      } else {
        batch.push(rec);
        if (batch.length >= batchSize) await flush();
      }
    }
    await flush();

    return { ingested };
  }

  private async upsertBatch(records: LeaseRecord[]): Promise<void> {
    // Dedupe by unique_identifier, keeping the last occurrence (COU emits D then A for same ID)
    const byId = new Map<string, LeaseRecord>();
    for (const r of records) byId.set(r.uniqueIdentifier, r);
    const deduped = Array.from(byId.values());
    const values: any[] = [];
    const params: any[] = [];
    deduped.forEach((r, i) => {
      const parsed = this.parseTerm(r.term);
      const b = i * 17;
      params.push(
        r.uniqueIdentifier, r.tenure, r.registerPropertyDescription, r.county, r.region,
        r.associatedPropertyDescriptionId, r.associatedPropertyDescription, r.osUprn,
        r.pricePaid, r.regOrder, this.parseDate(r.dateOfLease) || (r.dateOfLease || null), r.term,
        parsed.termYears, parsed.termDays, parsed.leaseStart, parsed.leaseEnd, r.changeIndicator ?? null,
      );
      values.push(`($${b + 1},$${b + 2},$${b + 3},$${b + 4},$${b + 5},$${b + 6},$${b + 7},$${b + 8},$${b + 9},$${b + 10},$${b + 11},$${b + 12},$${b + 13},$${b + 14},$${b + 15},$${b + 16},$${b + 17}, now())`);
    });
    await this.ds.query(
      `INSERT INTO land_registry_leases
         (unique_identifier, tenure, register_property_description, county, region,
          associated_property_description_id, associated_property_description, os_uprn,
          price_paid, reg_order, date_of_lease, term, term_years, term_days, lease_start, lease_end,
          change_indicator, updated_at)
       VALUES ${values.join(',')}
       ON CONFLICT (unique_identifier) DO UPDATE SET
         tenure = EXCLUDED.tenure,
         register_property_description = EXCLUDED.register_property_description,
         county = EXCLUDED.county,
         region = EXCLUDED.region,
         associated_property_description_id = EXCLUDED.associated_property_description_id,
         associated_property_description = EXCLUDED.associated_property_description,
         os_uprn = EXCLUDED.os_uprn,
         price_paid = EXCLUDED.price_paid,
         reg_order = EXCLUDED.reg_order,
         date_of_lease = EXCLUDED.date_of_lease,
         term = EXCLUDED.term,
         term_years = EXCLUDED.term_years,
         term_days = EXCLUDED.term_days,
         lease_start = EXCLUDED.lease_start,
         lease_end = EXCLUDED.lease_end,
         change_indicator = EXCLUDED.change_indicator,
         updated_at = now()`,
      params,
    );
  }

  async lookupByUprn(uprn: string): Promise<any[]> {
    return this.ds.query(
      `SELECT unique_identifier, tenure, register_property_description, county, region, os_uprn,
              price_paid, reg_order, date_of_lease, term, term_years, term_days, lease_start, lease_end
       FROM land_registry_leases
       WHERE os_uprn = $1
       ORDER BY reg_order ASC`,
      [uprn],
    );
  }

  async lookupByAddress(address: string): Promise<any[]> {
    const like = `%${(address ?? '').toUpperCase().trim()}%`;
    return this.ds.query(
      `SELECT unique_identifier, tenure, register_property_description, county, region, os_uprn,
              price_paid, reg_order, date_of_lease, term, term_years, term_days, lease_start, lease_end
       FROM land_registry_leases
       WHERE associated_property_description ILIKE $1 OR register_property_description ILIKE $1
       ORDER BY reg_order ASC
       LIMIT 50`,
      [like],
    );
  }

  async getShortLeases(maxYears = 80, limit = 100): Promise<any[]> {
    const cutoff = `(CURRENT_DATE + INTERVAL '${maxYears} years')`;
    return this.ds.query(
      `SELECT unique_identifier, tenure, register_property_description, county, region, os_uprn,
              price_paid, term_years, lease_start, lease_end,
              EXTRACT(YEAR FROM age(lease_end)) AS remaining_years
       FROM land_registry_leases
       WHERE lease_end IS NOT NULL
         AND lease_end < ${cutoff}
       ORDER BY lease_end ASC
       LIMIT ${limit}`,
    );
  }

  async getLeaseStats(): Promise<any> {
    const rows = await this.ds.query(`
      SELECT
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE lease_end IS NOT NULL) AS with_term,
        COUNT(*) FILTER (WHERE os_uprn IS NOT NULL AND os_uprn <> '') AS with_uprn,
        COUNT(*) FILTER (WHERE price_paid IS NOT NULL) AS with_price,
        MIN(lease_end) AS earliest_end,
        MAX(lease_end) AS latest_end
      FROM land_registry_leases
    `);
    return rows[0];
  }

  @Cron('0 6 2 * *')
  async handleMonthlyIngest(): Promise<void> {
    try {
      const stats = await this.getLeaseStats();
      const isEmpty = !stats?.total || stats.total === 0;
      if (isEmpty) {
        this.logger.log('Registered Leases table empty — running initial FULL ingest');
        const full = await this.ingestFull();
        this.logger.log(`Registered Leases FULL ingest: ${JSON.stringify(full)}`);
        if (full.ingested > 0) {
          const cou = await this.ingestCou();
          this.logger.log(`Registered Leases COU ingest: ${JSON.stringify(cou)}`);
        }
      } else {
        const result = await this.ingestCou();
        this.logger.log(`Registered Leases COU ingest: ${JSON.stringify(result)}`);
      }
    } catch (err) {
      this.logger.error(`Registered Leases monthly ingest failed: ${err?.message}`);
    }
  }
}
