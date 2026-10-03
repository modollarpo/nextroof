import { InjectDataSource } from '@nestjs/typeorm';
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { StorageService } from '../common/storage/storage.interface';

export type AiImageAction = 'enhance' | 'hero' | 'tour';

interface AiImageJob {
  id: string;
  agency_id: string;
  property_id: string;
  action: AiImageAction;
  [key: string]: unknown;
}

@Injectable()
export class AiImagesService {
  private readonly logger = new Logger(AiImagesService.name);
  private readonly bucket: string;

  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly config: ConfigService,
    private readonly ai: AzureOpenAIClient,
    private readonly storage: StorageService,
  ) {
    this.bucket = this.config.get('STORAGE_AI_IMAGES_BUCKET', 'ai-images');
  }

  // ── Job creation ────────────────────────────────────────────
  async enhance(
    agencyId: string,
    userId: string,
    propertyId: string,
    imageUrl: string,
    style: string,
    roomType?: string,
  ) {
    const [row] = await this.ds.query(
      `INSERT INTO vision.ai_images
       ("agencyId", "propertyId", action, "originalImageUrl", style, "inputImages", "requestedById", prompt)
       VALUES ($1,$2,'enhance',$3,$4,'[]'::jsonb,$5,$6) RETURNING *`,
      [agencyId, propertyId, imageUrl, style, userId, this.buildEnhancePrompt(style, roomType)],
    );

    this.process(row).catch(e => this.logger.error(`AI enhance job ${row.id} failed: ${e instanceof Error ? e.message : e}`));
    return row;
  }

  async heroImage(
    agencyId: string,
    userId: string,
    propertyId: string,
    prompt?: string,
    style?: string,
  ) {
    const [row] = await this.ds.query(
      `INSERT INTO vision.ai_images
       ("agencyId", "propertyId", action, style, "inputImages", "requestedById", prompt)
       VALUES ($1,$2,'hero',$3,'[]'::jsonb,$4,$5) RETURNING *`,
      [agencyId, propertyId, style ?? 'modern', userId, prompt ?? this.buildHeroPrompt(style ?? 'modern')],
    );

    this.process(row).catch(e => this.logger.error(`AI hero job ${row.id} failed: ${e instanceof Error ? e.message : e}`));
    return row;
  }

  async virtualTour(
    agencyId: string,
    userId: string,
    propertyId: string,
    images: string[],
    style: string,
  ) {
    if (!Array.isArray(images) || images.length === 0) {
      throw new BadRequestException('At least one room image is required for a virtual tour');
    }

    const [row] = await this.ds.query(
      `INSERT INTO vision.ai_images
       ("agencyId", "propertyId", action, style, "inputImages", "requestedById", prompt)
       VALUES ($1,$2,'tour',$3,$4::jsonb,$5,$6) RETURNING *`,
      [agencyId, propertyId, style, JSON.stringify(images), userId, `Virtual tour of ${images.length} rooms (${style} styling)`],
    );

    this.process(row).catch(e => this.logger.error(`AI tour job ${row.id} failed: ${e instanceof Error ? e.message : e}`));
    return row;
  }

  // ── Async processing ────────────────────────────────────────
  private async process(job: AiImageJob) {
    try {
      await this.ds.query(`UPDATE vision.ai_images SET status = 'processing', "updatedAt" = NOW() WHERE id = $1`, [job.id]);

      if (job.action === 'enhance') {
        await this.processEnhance(job);
      } else if (job.action === 'hero') {
        await this.processHero(job);
      } else if (job.action === 'tour') {
        await this.processTour(job);
      }
    } catch (e) {
      const errMsg = e instanceof Error ? e.message : 'Unknown error';
      this.logger.error(`AI image job ${job.id} failed: ${errMsg}`);
      await this.ds.query(
        `UPDATE vision.ai_images SET status = 'failed', "errorMessage" = $1, "updatedAt" = NOW() WHERE id = $2`,
        [errMsg, job.id],
      );
    }
  }

  private async processEnhance(job: AiImageJob) {
    const original = String(job.original_image_url || '');
    const style = String(job.style || 'modern');

    const analysis = await this.ai.vision([
      {
        role: 'system',
        content: 'You are a professional real-estate photography director. Analyse this property photo: room type, lighting, composition, clutter/defects and what to improve. Be specific and concise.',
      },
      {
        role: 'user',
        content: [
          { type: 'text', text: `Analyse this property photo for enhancement (${style} style):` },
          { type: 'image_url', image_url: { url: original, detail: 'high' } },
        ],
      },
    ], { maxTokens: 400 });

    const description = analysis.content || 'A clean, well-lit room suitable for professional listing photography';

    const generated = await this.ai.generateImage(
      `Professionally enhance this real-estate photo of a ${style}-styled property.
Original photo analysis: ${description}

Requirements:
- Improve lighting, straighten perspective and remove clutter or glare
- Keep the EXACT same room, walls, flooring, windows and architecture
- Photorealistic, professional listing quality
- Landscape orientation
- NO text, watermarks or labels`,
      { size: '1792x1024', quality: 'hd' },
    );

    if (!generated) throw new Error('AI image generation returned no result');
    const stored = await this.downloadAndStore(generated.url, `enhance/${job.property_id}`, job.id, 'enhanced');

    await this.ds.query(
      `UPDATE vision.ai_images
       SET status = 'completed', "resultUrl" = $1, "resultKey" = $2, "revisedPrompt" = $3, "aiDescription" = $4, "completedAt" = NOW(), "updatedAt" = NOW()
       WHERE id = $5`,
      [stored.url, stored.key, generated.revisedPrompt, description, job.id],
    );
  }

  private async processHero(job: AiImageJob) {
    const generated = await this.ai.generateImage(String(job.prompt || this.buildHeroPrompt('modern')), {
      size: '1792x1024',
      quality: 'hd',
    });

    if (!generated) throw new Error('AI image generation returned no result');
    const stored = await this.downloadAndStore(generated.url, `hero/${job.property_id}`, job.id, 'hero');

    await this.ds.query(
      `UPDATE vision.ai_images
       SET status = 'completed', "resultUrl" = $1, "resultKey" = $2, "revisedPrompt" = $3, "completedAt" = NOW(), "updatedAt" = NOW()
       WHERE id = $4`,
      [stored.url, stored.key, generated.revisedPrompt, job.id],
    );
  }

  private async processTour(job: AiImageJob) {
    const images: string[] = Array.isArray(job.input_images) ? job.input_images : [];
    const style = String(job.style || 'modern');
    const frames: { index: number; originalUrl: string; stagedUrl: string; key: string }[] = [];

    for (let i = 0; i < images.length; i++) {
      const url = images[i];
      const staged = await this.ai.generateVirtualStaging(url, style as any, 'room');
      if (!staged) continue;

      const stored = await this.downloadAndStore(staged.stagedUrl, `tour/${job.property_id}`, `${job.id}-${i}`, 'frame');
      frames.push({ index: i, originalUrl: url, stagedUrl: stored.url, key: stored.key });

      await this.ds.query(
        `UPDATE vision.ai_images SET frames = $1::jsonb, "updatedAt" = NOW() WHERE id = $2`,
        [JSON.stringify(frames), job.id],
      );
    }

    if (frames.length === 0) throw new Error('No tour frames could be generated');

    await this.ds.query(
      `UPDATE vision.ai_images
       SET status = 'completed', frames = $1::jsonb, "resultUrl" = $2, "completedAt" = NOW(), "updatedAt" = NOW()
       WHERE id = $3`,
      [JSON.stringify(frames), frames[0].stagedUrl, job.id],
    );
  }

  private async downloadAndStore(url: string, keyPrefix: string, suffix: string, kind: string) {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`Failed to download AI image: ${resp.status}`);

    const contentType = resp.headers?.get('content-type') || 'image/png';
    const buffer = Buffer.from(await resp.arrayBuffer());
    const key = `${keyPrefix}/${suffix}_${kind}_${Date.now()}${this.guessExt(contentType)}`;

    return this.storage.upload(this.bucket, key, buffer, {
      contentType,
      metadata: { jobId: suffix },
      public: true,
    });
  }

  private guessExt(contentType: string): string {
    if (contentType.includes('jpeg')) return '.jpg';
    if (contentType.includes('webp')) return '.webp';
    if (contentType.includes('gif')) return '.gif';
    if (contentType.includes('avif')) return '.avif';
    return '.png';
  }

  private buildEnhancePrompt(style: string, roomType?: string): string {
    return `Enhance a property photo (${style} style${roomType ? `, ${roomType}` : ''}). Keep architecture identical, improve lighting and composition, photorealistic, no text or watermarks.`;
  }

  private buildHeroPrompt(style: string): string {
    return `Professional real-estate hero image for a ${style}-styled property. Showcase the exterior/drawing-room at golden hour, wide-angle, photorealistic, aspirational but accurate, no text or watermarks.`;
  }

  // ── Queries ─────────────────────────────────────────────────
  async list(agencyId: string, q: { page?: number; limit?: number; propertyId?: string; status?: string; action?: string }) {
    const { page = 1, limit = 20, propertyId, status, action } = q;
    const offset = (page - 1) * limit;
    const params: any[] = [agencyId];
    let where = 'WHERE s."agencyId" = $1';
    if (propertyId) { params.push(propertyId); where += ` AND s."propertyId" = $${params.length}`; }
    if (status) { params.push(status); where += ` AND s.status = $${params.length}`; }
    if (action) { params.push(action); where += ` AND s.action = $${params.length}`; }
    params.push(limit, offset);

    const rows = await this.ds.query(
      `SELECT s.*, p."addressLine1", p.city, p.postcode
       FROM vision.ai_images s
       LEFT JOIN crm.properties p ON p.id = s."propertyId"
       ${where}
       ORDER BY s."createdAt" DESC LIMIT ${params.length - 1} OFFSET ${params.length}`,
      params,
    ).catch(() => []);
    const [{ count }] = await this.ds.query(
      `SELECT COUNT(*)::int AS count FROM vision.ai_images s ${where}`,
      params.slice(0, params.length - 2),
    ).catch(() => [{ count: 0 }]);

    return { results: rows, total: count, page: +page, limit: +limit };
  }

  async getOne(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `SELECT s.*, p."addressLine1", p.city, p.postcode, p.price
       FROM vision.ai_images s
       LEFT JOIN crm.properties p ON p.id = s."propertyId"
       WHERE s.id = $1 AND s."agencyId" = $2`,
      [id, agencyId],
    ).catch(() => []);
    if (!row) throw new NotFoundException('AI image job not found');
    return row;
  }

  async remove(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `SELECT id, "resultKey", frames FROM vision.ai_images WHERE id = $1 AND "agencyId" = $2`,
      [id, agencyId],
    ).catch(() => []);
    if (!row) throw new NotFoundException('AI image job not found');

    const keys: string[] = [];
    if (row.result_key) keys.push(row.result_key);
    const frames: { key?: string }[] = Array.isArray(row.frames) ? row.frames : [];
    for (const f of frames) if (f?.key) keys.push(f.key);

    await this.ds.query(`DELETE FROM vision.ai_images WHERE id = $1 AND "agencyId" = $2`, [id, agencyId]);
    for (const key of keys) {
      try { await this.storage.delete(this.bucket, key); } catch { /* orphan acceptable */ }
    }
  }

  async getStats(agencyId: string) {
    const [stats] = await this.ds.query(
      `SELECT
         COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
         COUNT(*) FILTER (WHERE status = 'failed')::int AS failed,
         COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
         COUNT(*) FILTER (WHERE status = 'processing')::int AS processing,
         COUNT(DISTINCT "propertyId")::int AS unique_properties
       FROM vision.ai_images WHERE "agencyId" = $1`,
      [agencyId],
    ).catch(() => ({ total: 0, completed: 0, failed: 0, pending: 0, processing: 0, unique_properties: 0 }));
    return stats;
  }
}