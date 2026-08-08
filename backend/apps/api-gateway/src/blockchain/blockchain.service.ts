import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';

const CATEGORY_ALIASES: Record<string, string> = {
  contracts: 'contracts',
  compliance: 'compliance',
  tenancy: 'tenancy',
  invoices: 'invoices',
  kyc: 'kyc',
  other: 'other',
  reports: 'reports',
  photos: 'photos',
  receipts: 'receipts',
};

@Injectable()
export class BlockchainService {
  private readonly log = new Logger(BlockchainService.name);
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async listDocuments(opts: { category?: string; search?: string; limit?: number } = {}) {
    const { category, search, limit = 50 } = opts;
    const params: any[] = [];
    let paramIdx = 1;
    const conds: string[] = [];
    const alias = category ? CATEGORY_ALIASES[category.toLowerCase()] : undefined;

    if (alias) {
      conds.push(`(category = $${paramIdx++})`);
      params.push(alias);
    }
    if (search) {
      conds.push(`(name ILIKE $${paramIdx} OR "documentType" ILIKE $${paramIdx})`);
      params.push(`%${search}%`);
      paramIdx++;
    }

    const whereClause = conds.length ? `WHERE ${conds.join(' AND ')}` : '';

    const sql = `
      SELECT * FROM (
        SELECT
          id, name, "documentType", status, "blockchainHash",
          "createdAt", size, url, category
        FROM (
          SELECT
            c.id::text AS id,
            COALESCE(NULLIF(c.title, ''), 'Contract') AS name,
            COALESCE(NULLIF(c.type, ''), 'contract') AS "documentType",
            COALESCE(NULLIF(c.status, ''), 'draft') AS status,
            NULL AS "blockchainHash",
            c."createdAt" AS "createdAt",
            NULL::int AS size,
            NULLIF(c."pdfUrl", '') AS url,
            'contracts' AS category
          FROM contracts.contracts c
          UNION ALL
          SELECT
            pd.id::text AS id,
            COALESCE(NULLIF(pd."fileName", ''), NULLIF(pd.label, ''), 'Document') AS name,
            COALESCE(NULLIF(pd.label, ''), NULLIF(pd."documentKey", ''), 'document') AS "documentType",
            COALESCE(NULLIF(pd.status, ''), 'verified') AS status,
            COALESCE(NULLIF(pd."verifiedAt"::text, ''), NULL) AS "blockchainHash",
            COALESCE(pd."uploadedAt", pd."updatedAt") AS "createdAt",
            pd."fileSizeBytes" AS size,
            NULLIF(pd."fileUrl", '') AS url,
            'compliance' AS category
          FROM compliance.property_documents pd
          UNION ALL
          SELECT
            td.id::text AS id,
            COALESCE(NULLIF(td.name, ''), 'Document') AS name,
            COALESCE(NULLIF(td.type, ''), 'document') AS "documentType",
            CASE WHEN td."sharedWithTenant" THEN 'verified' ELSE 'pending' END AS status,
            NULL AS "blockchainHash",
            td."createdAt" AS "createdAt",
            td."fileSize" AS size,
            NULLIF(td.url, '') AS url,
            'tenancy' AS category
          FROM kiki.tenant_documents td
          WHERE td."deletedAt" IS NULL
        ) d
      ) sub
      ${whereClause}
      ORDER BY "createdAt" DESC NULLS LAST
      LIMIT $${paramIdx++}
    `;
    params.push(limit);

    const rows = await this.ds.query(sql, params);
    const results = rows.map((r: any) => ({
      id: r.id,
      name: r.name,
      documentType: r.documentType,
      status: r.status,
      blockchainHash: r.blockchainHash,
      createdAt: r.createdAt,
      size: r.size != null ? Number(r.size) : null,
      url: r.url,
      category: r.category,
    }));

    return { results, total: results.length };
  }
}
