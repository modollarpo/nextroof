import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { Cron } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { firstValueFrom } from 'rxjs';
import * as csv from 'csv-parser';

export interface PricePaidRecord {
  transactionId: string;
  price: number;
  transferDate: string;
  postcode: string;
  propertyType: string;
  newBuild: boolean;
  tenure: string;
  paon: string;
  saon: string;
  street: string;
  locality: string;
  town: string;
  district: string;
  county: string;
  ppdCategory: string;
  recordStatus: string;
}

@Injectable()
export class PricePaidService {
  private readonly logger = new Logger(PricePaidService.name);
  private readonly sourceUrl: string;
  private readonly downloadUrl: string;

  constructor(
    private readonly http: HttpService,
    private readonly config: ConfigService,
    @InjectDataSource() private readonly ds: DataSource,
  ) {
    this.sourceUrl = this.config.get<string>('LAND_REGISTRY_PPD_URL')
      ?? 'https://prod.publicdata.landregistry.gov.uk.s3-website-eu-west-1.amazonaws.com/pp-monthly-update-new-version.csv';
    this.downloadUrl = this.config.get<string>('LAND_REGISTRY_PPD_DOWNLOAD_URL') ?? this.sourceUrl;
  }

  async ensureSchema(): Promise<void> {
    await this.ds.query(`
      CREATE TABLE IF NOT EXISTS land_registry_price_paid (
        transaction_id TEXT PRIMARY KEY,
        price INTEGER NOT NULL,
        transfer_date DATE NOT NULL,
        postcode TEXT NOT NULL,
        property_type TEXT,
        new_build BOOLEAN,
        tenure TEXT,
        paon TEXT,
        saon TEXT,
        street TEXT,
        locality TEXT,
        town TEXT,
        district TEXT,
        county TEXT,
        ppd_category TEXT,
        record_status TEXT,
        updated_at TIMESTAMPTZ DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS idx_lrpp_postcode ON land_registry_price_paid (postcode);
      CREATE INDEX IF NOT EXISTS idx_lrpp_postcode_date ON land_registry_price_paid (postcode, transfer_date DESC);
      CREATE TABLE IF NOT EXISTS land_registry_ingest_meta (
        name TEXT PRIMARY KEY,
        value TEXT,
        updated_at TIMESTAMPTZ DEFAULT now()
      );
    `);
  }

  private async lastIngested(): Promise<Date | null> {
    const rows = await this.ds.query(
      `SELECT value FROM land_registry_ingest_meta WHERE name = 'price_paid_last_run'`,
    );
    return rows?.[0]?.value ? new Date(rows[0].value) : null;
  }

  private async downloadWithRetry(url: string, attempts = 3): Promise<import('axios').AxiosResponse> {
    let lastErr: Error;
    for (let i = 1; i <= attempts; i++) {
      try {
        return await firstValueFrom(
          this.http.get(url, { responseType: 'stream', timeout: 300000 }),
        );
      } catch (err) {
        lastErr = err;
        const delay = 30_000 * Math.pow(2, i - 1);
        this.logger.warn(
          `Price Paid download attempt ${i}/${attempts} failed (${err?.message}); retrying in ${delay / 1000}s`,
        );
        if (i < attempts) await new Promise((r) => setTimeout(r, delay));
      }
    }
    throw lastErr;
  }

  async ingestMonthly(force = false): Promise<{ ingested: number; skipped: boolean; error?: string }> {
    await this.ensureSchema();
    const last = await this.lastIngested();
    const now = new Date();
    if (!force && last && last.getUTCFullYear() === now.getUTCFullYear() && last.getUTCMonth() === now.getUTCMonth()) {
      return { ingested: 0, skipped: true };
    }

    const res = await this.downloadWithRetry(this.downloadUrl);
    const stream = res.data as NodeJS.ReadableStream;

    const batchSize = 500;
    let batch: PricePaidRecord[] = [];
    let ingested = 0;

    const flush = async () => {
      if (batch.length === 0) return;
      await this.upsertBatch(batch);
      ingested += batch.length;
      batch = [];
    };

    await new Promise<void>((resolve, reject) => {
      stream
        .pipe(csv({ headers: false }))
        .on('data', async (row: string[]) => {
          stream.pause();
          const rec = this.mapRow(row);
          if (rec.recordStatus === 'D') {
            await this.ds.query(`DELETE FROM land_registry_price_paid WHERE transaction_id = $1`, [rec.transactionId]);
          } else {
            batch.push(rec);
            if (batch.length >= batchSize) await flush();
          }
          stream.resume();
        })
        .on('end', async () => {
          await flush();
          await this.ds.query(
            `INSERT INTO land_registry_ingest_meta (name, value) VALUES ('price_paid_last_run', $1)
             ON CONFLICT (name) DO UPDATE SET value = $1, updated_at = now()`,
            [now.toISOString()],
          );
          resolve();
        })
        .on('error', reject);
    });

    return { ingested, skipped: false };
  }

  private async upsertBatch(records: PricePaidRecord[]): Promise<void> {
    const values: string[] = [];
    const params: (string | number | boolean)[] = [];
    records.forEach((r, i) => {
      const b = i * 17;
      params.push(
        r.transactionId, r.price, r.transferDate, r.postcode, r.propertyType,
        r.newBuild, r.tenure, r.paon, r.saon, r.street, r.locality, r.town,
        r.district, r.county, r.ppdCategory, r.recordStatus,
      );
      values.push(`($${b + 1},$${b + 2},$${b + 3},$${b + 4},$${b + 5},$${b + 6},$${b + 7},$${b + 8},$${b + 9},$${b + 10},$${b + 11},$${b + 12},$${b + 13},$${b + 14},$${b + 15},$${b + 16}, now())`);
    });
    await this.ds.query(
      `INSERT INTO land_registry_price_paid
         (transaction_id, price, transfer_date, postcode, property_type, new_build, tenure,
          paon, saon, street, locality, town, district, county, ppd_category, record_status, updated_at)
       VALUES ${values.join(',')}
       ON CONFLICT (transaction_id) DO UPDATE SET
         price = EXCLUDED.price,
         transfer_date = EXCLUDED.transfer_date,
         postcode = EXCLUDED.postcode,
         property_type = EXCLUDED.property_type,
         new_build = EXCLUDED.new_build,
         tenure = EXCLUDED.tenure,
         paon = EXCLUDED.paon,
         saon = EXCLUDED.saon,
         street = EXCLUDED.street,
         locality = EXCLUDED.locality,
         town = EXCLUDED.town,
         district = EXCLUDED.district,
         county = EXCLUDED.county,
         ppd_category = EXCLUDED.ppd_category,
         record_status = EXCLUDED.record_status,
         updated_at = now()`,
      params,
    );
  }

  private mapRow(row: any): PricePaidRecord {
    const get = (i: number): string => (row[i] ?? '').trim();
    return {
      transactionId: get(0).replace(/[{}]/g, ''),
      price: parseInt(get(1), 10) || 0,
      transferDate: get(2).split(' ')[0],
      postcode: get(3),
      propertyType: get(4),
      newBuild: get(5) === 'Y',
      tenure: get(6),
      paon: get(7),
      saon: get(8),
      street: get(9),
      locality: get(10),
      town: get(11),
      district: get(12),
      county: get(13),
      ppdCategory: get(14),
      recordStatus: get(15),
    };
  }

  async getComparables(params: {
    postcode: string;
    propertyType?: string;
    months?: number;
    limit?: number;
  }): Promise<PricePaidRecord[]> {
    const raw = (params.postcode || '').replace(/\s+/g, '').toUpperCase();
    const normalized = this.normalizePostcode(params.postcode); // full postcode or ''
    const isOutcode = /^[A-Z]{1,2}\d[A-Z\d]?$/.test(raw);
    const outcode = normalized ? normalized.split(' ')[0] : isOutcode ? raw : '';
    if (!outcode) return [];

    const months = params.months ?? 36;
    const limit = Math.min(params.limit ?? 100, 1000);
    const propertyType = params.propertyType ? this.mapPropertyType(params.propertyType) : null;

    // Build the postcode predicate so a bare outcode (e.g. "SE1") still matches
    // every property in that district via `postcode LIKE 'SE1%'`.
    let idx = 0;
    const conds: string[] = [];
    const args: (string | number)[] = [];
    if (normalized) { idx++; conds.push(`postcode = $${idx}`); args.push(normalized); }
    if (outcode && outcode !== normalized) { idx++; conds.push(`postcode LIKE $${idx}`); args.push(outcode + '%'); }
    idx++; const monthsIdx = idx; args.push(months);
    let propIdx = 0;
    if (propertyType) { idx++; propIdx = idx; args.push(propertyType); }
    idx++; const limitIdx = idx; args.push(limit);

    const query = `
      SELECT price, transfer_date, property_type, tenure, paon, saon, street, locality,
             town, district, county, postcode
      FROM land_registry_price_paid
      WHERE (${conds.join(' OR ')})
        AND transfer_date >= (CURRENT_DATE - INTERVAL '1 month' * $${monthsIdx})
        ${propertyType ? `AND property_type = $${propIdx}` : ''}
      ORDER BY transfer_date DESC
      LIMIT $${limitIdx}
    `;
    return this.ds.query(query, args);
  }

  async getRecentTransactionCount(params: { postcode: string; months?: number }): Promise<number> {
    const raw = (params.postcode || '').replace(/\s+/g, '').toUpperCase();
    const normalized = this.normalizePostcode(params.postcode);
    const outcode = normalized ? normalized.split(' ')[0] : /^[A-Z]{1,2}\d[A-Z\d]?$/.test(raw) ? raw : '';
    if (!outcode) return 0;

    const months = params.months ?? 12;
    const idx = 0;
    const conds: string[] = [];
    const args: (string | number)[] = [];
    if (normalized) { conds.push('postcode = $1'); args.push(normalized); }
    if (outcode) { conds.push('postcode LIKE $' + (conds.length + 1)); args.push(outcode + '%'); }
    const monthsIdx = conds.length + 1;
    args.push(months);

    const result = await this.ds.query(`
      SELECT count(*) AS n
      FROM land_registry_price_paid
      WHERE (${conds.join(' OR ')})
        AND transfer_date >= (CURRENT_DATE - INTERVAL '1 month' * $${monthsIdx})
    `, args);
    return parseInt(result?.[0]?.n ?? '0', 10);
  }

  async getWindowMedian(params: {
    postcode: string;
    monthsFrom: number;
    monthsTo: number;
  }): Promise<{ median: number; count: number } | null> {
    const raw = (params.postcode || '').replace(/\s+/g, '').toUpperCase();
    const normalized = this.normalizePostcode(params.postcode);
    const outcode = normalized ? normalized.split(' ')[0] : /^[A-Z]{1,2}\d[A-Z\d]?$/.test(raw) ? raw : '';
    if (!outcode) return null;

    const conds: string[] = [];
    const args: (string | number)[] = [];
    if (normalized) { conds.push('postcode = $' + (conds.length + 1)); args.push(normalized); }
    if (outcode) { conds.push('postcode LIKE $' + (conds.length + 1)); args.push(outcode + '%'); }
    const fromIdx = conds.length + 1;
    const toIdx = conds.length + 2;
    args.push(params.monthsFrom, params.monthsTo);

    const rows = await this.ds.query(`
      SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY price) AS med,
             count(*) AS n
      FROM land_registry_price_paid
      WHERE (${conds.join(' OR ')})
        AND transfer_date >= (CURRENT_DATE - INTERVAL '1 month' * $${fromIdx})
        AND transfer_date <  (CURRENT_DATE - INTERVAL '1 month' * $${toIdx})
    `, args);
    if (!rows?.[0]) return null;
    return {
      median: parseFloat(rows[0].med ?? '0'),
      count: parseInt(rows[0].n ?? '0', 10),
    };
  }

  async getPriceHistory(params: { postcode: string; street?: string; paon?: string }): Promise<PricePaidRecord[]> {
    const normalized = this.normalizePostcode(params.postcode);
    if (!normalized) return [];
    let query = `
      SELECT transaction_id, price, transfer_date, postcode, property_type, new_build, tenure,
             paon, saon, street, locality, town, district, county
      FROM land_registry_price_paid
      WHERE postcode = $1
    `;
    const args: string[] = [normalized];
    let n = 2;
    if (params.street) {
      query += ` AND street ILIKE $${n++}`;
      args.push(`%${params.street}%`);
    }
    if (params.paon) {
      query += ` AND paon = $${n++}`;
      args.push(params.paon);
    }
    query += ` ORDER BY transfer_date ASC`;
    return this.ds.query(query, args);
  }

  normalizePostcode(raw: string): string {
    const upper = (raw ?? '').replace(/\s+/g, '').toUpperCase();
    if (upper.length < 5) return '';
    return upper.slice(0, -3) + ' ' + upper.slice(-3);
  }

  mapPropertyType(type: string): string {
    const mapping: Record<string, string> = {
      flat: 'F', house: 'T', 'semi-detached': 'S', detached: 'D', other: 'O',
    };
    return mapping[type?.toLowerCase()] ?? null;
  }

  // HM Land Registry publishes the monthly update file around the 20th,
  // so run after publication on the 25th rather than the 1st.
  @Cron('0 6 25 * *')
  async handleMonthlyIngest(): Promise<void> {
    try {
      const result = await this.ingestMonthly();
      this.logger.log(`Price Paid monthly ingest: ${JSON.stringify(result)}`);
    } catch (err) {
      this.logger.error(`Price Paid monthly ingest failed: ${err?.message}`);
    }
  }

  // Weekly recovery: if the monthly run failed (last_run not updated), retry.
  // Self-skips when the month's ingest already succeeded.
  @Cron('0 6 * * 1')
  async handleWeeklyRetry(): Promise<void> {
    try {
      const result = await this.ingestMonthly();
      this.logger.log(`Price Paid weekly retry: ${JSON.stringify(result)}`);
    } catch (err) {
      this.logger.error(`Price Paid weekly retry failed: ${err?.message}`);
    }
  }
}
