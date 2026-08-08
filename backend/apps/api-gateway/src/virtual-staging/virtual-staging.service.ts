import { InjectDataSource } from '@nestjs/typeorm';
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { StorageService } from '../common/storage/storage.interface';

@Injectable()
export class VirtualStagingService {
  private readonly logger = new Logger(VirtualStagingService.name);
  private readonly bucket: string;

  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly config: ConfigService,
    private readonly ai: AzureOpenAIClient,
    private readonly storage: StorageService,
  ) {
    this.bucket = this.config.get('STORAGE_STAGING_BUCKET', 'virtual-staging');
  }

  async stage(
    agencyId: string,
    userId: string,
    propertyId: string,
    mediaId: string,
    imageUrl: string,
    style: string,
    roomType: string,
  ) {
    const [existing] = await this.ds.query(
      `SELECT id FROM vision.virtual_staging
       WHERE "propertyId" = $1 AND "mediaId" = $2 AND status IN ('pending','completed')
       LIMIT 1`,
      [propertyId, mediaId],
    );
    if (existing) throw new BadRequestException('A staging job already exists for this image');

    const [row] = await this.ds.query(
      `INSERT INTO vision.virtual_staging
       ("agencyId", "propertyId", "mediaId", "originalImageUrl", "roomType", style, "requestedById")
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [agencyId, propertyId, mediaId, imageUrl, roomType, style, userId],
    );

    this.processStaging(row).catch(e => this.logger.error(`Staging ${row.id} failed: ${e instanceof Error ? e.message : e}`));

    return row;
  }

  private async processStaging(job: any) {
    try {
      const result = await this.ai.generateVirtualStaging(
        job.original_image_url,
        job.style as any,
        job.room_type,
      );

      if (!result) {
        await this.ds.query(
          `UPDATE vision.virtual_staging SET status = 'failed', "errorMessage" = 'AI image generation returned no result' WHERE id = $1`,
          [job.id],
        );
        return;
      }

      const imageResp = await fetch(result.stagedUrl);
      if (!imageResp.ok) throw new Error(`Failed to download staged image: ${imageResp.status}`);

      const buffer = Buffer.from(await imageResp.arrayBuffer());
      const key = `${job.property_id}/${job.id}_staged_${Date.now()}.png`;

      const stored = await this.storage.upload(this.bucket, key, buffer, {
        contentType: 'image/png',
        metadata: { agencyId: job.agency_id, propertyId: job.property_id, stagingId: job.id },
      });

      await this.ds.query(
        `UPDATE vision.virtual_staging
         SET status = 'completed', "stagedImageUrl" = $1, "stagedImageKey" = $2,
             "aiDescription" = $3, "revisedPrompt" = $4, "completedAt" = NOW()
         WHERE id = $5`,
        [stored.url, key, result.description, '', job.id],
      );

      this.logger.log(`Virtual staging completed: ${job.id}`);
    } catch (e) {
      const errMsg = e instanceof Error ? e.message : 'Unknown error';
      this.logger.error(`Virtual staging failed for ${job.id}: ${errMsg}`);
      await this.ds.query(
        `UPDATE vision.virtual_staging SET status = 'failed', "errorMessage" = $1 WHERE id = $2`,
        [errMsg, job.id],
      );
    }
  }

  async list(agencyId: string, q: { page?: number; limit?: number; propertyId?: string; status?: string }) {
    const { page = 1, limit = 20, propertyId, status } = q;
    const offset = (page - 1) * limit;
    const params: any[] = [agencyId];
    let where = 'WHERE s.agency_id = $1';
    if (propertyId) { params.push(propertyId); where += ` AND s.property_id = $${params.length}`; }
    if (status) { params.push(status); where += ` AND s.status = $${params.length}`; }
    params.push(limit, offset);
    const rows = await this.ds.query(
      `SELECT s.*, p."addressLine1", p.city, p.postcode
       FROM vision.virtual_staging s
       LEFT JOIN crm.properties p ON p.id = s."propertyId"
       ${where}
       ORDER BY s."createdAt" DESC LIMIT ${params.length - 1} OFFSET ${params.length}`,
      params,
    ).catch(() => []);
    const [{ count }] = await this.ds.query(
      `SELECT COUNT(*) FROM vision.virtual_staging s ${where}`,
      params.slice(0, params.length - 2),
    ).catch(() => [{ count: 0 }]);
    return { results: rows, total: parseInt(count), page: +page, limit: +limit };
  }

  async getOne(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `SELECT s.*, p."addressLine1", p.city, p.postcode, p.price
       FROM vision.virtual_staging s
       LEFT JOIN crm.properties p ON p.id = s."propertyId"
       WHERE s.id = $1 AND s."agencyId" = $2`,
      [id, agencyId],
    ).catch(() => []);
    if (!row) throw new NotFoundException('Virtual staging job not found');
    return row;
  }

  async delete(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `DELETE FROM vision.virtual_staging WHERE id = $1 AND "agencyId" = $2 RETURNING "stagedImageKey"`,
      [id, agencyId],
    ).catch(() => []);
    if (!row) throw new NotFoundException('Virtual staging job not found');
    if (row.staged_image_key) {
      try { await this.storage.delete(this.bucket, row.staged_image_key); } catch { /* orphan acceptable */ }
    }
  }

  async retry(id: string, agencyId: string) {
    const [job] = await this.ds.query(
      `SELECT * FROM vision.virtual_staging WHERE id = $1 AND "agencyId" = $2`,
      [id, agencyId],
    ).catch(() => []);
    if (!job) throw new NotFoundException('Virtual staging job not found');
    if (job.staged_image_key) {
      try { await this.storage.delete(this.bucket, job.staged_image_key); } catch { /* orphan acceptable */ }
    }
    const [updated] = await this.ds.query(
      `UPDATE vision.virtual_staging
       SET status = 'pending', "errorMessage" = NULL, "stagedImageUrl" = NULL, "stagedImageKey" = NULL, "completedAt" = NULL
       WHERE id = $1 RETURNING *`,
      [id],
    );
    this.processStaging(updated).catch(e => this.logger.error(`Staging retry ${id} failed: ${e instanceof Error ? e.message : e}`));
    return updated;
  }

  async getStats(agencyId: string) {
    const [stats] = await this.ds.query(
      `SELECT
         COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
         COUNT(*) FILTER (WHERE status = 'failed')::int AS failed,
         COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
         COUNT(DISTINCT "propertyId")::int AS unique_properties
       FROM vision.virtual_staging WHERE "agencyId" = $1`,
      [agencyId],
    ).catch(() => [{ total: 0, completed: 0, failed: 0, pending: 0, unique_properties: 0 }]);
    return stats;
  }
}
