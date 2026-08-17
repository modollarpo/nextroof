import {
  Injectable, Logger, NotFoundException, ForbiddenException, BadRequestException,
} from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { randomBytes } from 'crypto';

@Injectable()
export class DeveloperService {
  private readonly logger = new Logger(DeveloperService.name);

  constructor(
    @InjectRedis()       private redis:      Redis,
    @InjectDataSource()  private dataSource: DataSource,
    private kafka: KafkaProducerService,
  ) {}

  // ── Projects ──────────────────────────────────────────────
  async listProjects(agencyId: string, filters: { status?: string; page?: number; limit?: number }) {
    const { status, page = 1, limit = 20 } = filters;
    const offset = (page - 1) * limit;
    const params: any[] = [agencyId, limit, offset];
    let where = 'WHERE p."agencyId" = $1';
    if (status) { params.splice(1, 0, status); where += ` AND p.status = $2`; }

    const rows = await this.dataSource.query(
      `SELECT p.*, 
        COUNT(DISTINCT u.id) FILTER (WHERE u.status = 'available') AS "availableUnits",
        COUNT(DISTINCT u.id) FILTER (WHERE u.status = 'reserved')  AS "reservedUnits",
        COUNT(DISTINCT u.id) FILTER (WHERE u.status = 'sold')      AS "soldUnits",
        COUNT(DISTINCT u.id)                                        AS "totalUnits",
        COALESCE(SUM(u.price) FILTER (WHERE u.status = 'sold'), 0) AS "revenueCollected"
       FROM developer.projects p
       LEFT JOIN developer.units u ON u."projectId" = p.id
       ${where}
       GROUP BY p.id
       ORDER BY p."createdAt" DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    ).catch(() => []);

    const total = rows.length;
    return { results: rows, total, page, limit };
  }

  async getProject(projectId: string, agencyId: string) {
    const rows = await this.dataSource.query(
      `SELECT p.*,
        COUNT(DISTINCT u.id) FILTER (WHERE u.status = 'available') AS "availableUnits",
        COUNT(DISTINCT u.id) FILTER (WHERE u.status = 'reserved')  AS "reservedUnits",
        COUNT(DISTINCT u.id) FILTER (WHERE u.status = 'sold')      AS "soldUnits",
        COUNT(DISTINCT u.id)                                        AS "totalUnits",
        SUM(u.price) FILTER (WHERE u.status = 'sold')              AS "revenueCollected"
       FROM developer.projects p
       LEFT JOIN developer.units u ON u."projectId" = p.id
       WHERE p.id = $1 AND p."agencyId" = $2
       GROUP BY p.id`,
      [projectId, agencyId],
    ).catch(() => []);

    if (!rows.length) throw new NotFoundException(`Project ${projectId} not found`);
    return rows[0];
  }

  async createProject(dto: any, agencyId: string, developerId: string): Promise<any> {
    const slug = `${dto.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${randomBytes(3).toString('hex')}`;
    const rows = await this.dataSource.query(
      `INSERT INTO developer.projects
         ("agencyId","developerId",name,slug,description,status,type,location,city,country,lat,lng,
          "totalUnits","completionDate","launchDate","minPrice","maxPrice",currency,"brochureUrl",photos,amenities)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
       RETURNING *`,
      [
        agencyId, developerId, dto.name, slug, dto.description ?? null,
        dto.status ?? 'planning', dto.type ?? 'residential',
        dto.location ?? null, dto.city ?? null, dto.country ?? 'GB',
        dto.lat ?? null, dto.lng ?? null, dto.totalUnits ?? 0,
        dto.completionDate ?? null, dto.launchDate ?? null,
        dto.minPrice ?? null, dto.maxPrice ?? null, dto.currency ?? 'GBP',
        dto.brochureUrl ?? null, JSON.stringify(dto.photos ?? []),
        dto.amenities ?? [],
      ],
    );
    await this.kafka.emit('developer.project.created', { projectId: rows[0].id, agencyId });
    return rows[0];
  }

  async updateProject(projectId: string, dto: any, agencyId: string): Promise<any> {
    const allowedFields = ['name','description','status','type','location','city','completionDate',
      'launchDate','minPrice','maxPrice','brochureUrl','photos','amenities'];
    const sets: string[] = [];
    const params: any[] = [projectId, agencyId];
    for (const [key, val] of Object.entries(dto)) {
      if (allowedFields.includes(key) && val !== undefined) {
        params.push(val);
        sets.push(`"${key}" = $${params.length}`);
      }
    }
    if (!sets.length) throw new BadRequestException('No valid fields to update');
    sets.push(`"updatedAt" = NOW()`);
    const rows = await this.dataSource.query(
      `UPDATE developer.projects SET ${sets.join(', ')} WHERE id = $1 AND "agencyId" = $2 RETURNING *`,
      params,
    );
    if (!rows.length) throw new NotFoundException('Project not found');
    return rows[0];
  }

  // ── Units ─────────────────────────────────────────────────
  async listUnits(projectId: string, agencyId: string, filters: { status?: string }) {
    const params: any[] = [projectId, agencyId];
    let where = 'WHERE u."projectId" = $1 AND u."agencyId" = $2';
    if (filters.status) { params.push(filters.status); where += ` AND u.status = $${params.length}`; }

    return this.dataSource.query(
      `SELECT u.* FROM developer.units u ${where} ORDER BY u.floor ASC, u."unitNumber" ASC`,
      params,
    ).catch(() => []);
  }

  async createUnit(projectId: string, dto: any, agencyId: string): Promise<any> {
    const rows = await this.dataSource.query(
      `INSERT INTO developer.units
         ("projectId","agencyId","unitNumber",type,floor,bedrooms,bathrooms,"floorAreaSqm",
          price,currency,status,features,floorplan,"completionDate")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       RETURNING *`,
      [
        projectId, agencyId, dto.unitNumber, dto.type ?? 'apartment',
        dto.floor ?? null, dto.bedrooms ?? 1, dto.bathrooms ?? 1,
        dto.floorAreaSqm ?? null, dto.price, dto.currency ?? 'GBP',
        'available', dto.features ?? [], dto.floorplan ?? null,
        dto.completionDate ?? null,
      ],
    );
    return rows[0];
  }

  async updateUnitStatus(unitId: string, status: string, agencyId: string, buyerId?: string): Promise<any> {
    const validTransitions: Record<string, string[]> = {
      available: ['reserved'],
      reserved:  ['available', 'sold'],
      sold:      [],
    };
    const unit = await this.dataSource.query(
      `SELECT * FROM developer.units WHERE id = $1 AND "agencyId" = $2`, [unitId, agencyId],
    ).then(r => r[0]);
    if (!unit) throw new NotFoundException('Unit not found');
    if (!validTransitions[unit.status]?.includes(status)) {
      throw new BadRequestException(`Cannot transition from ${unit.status} → ${status}`);
    }
    const rows = await this.dataSource.query(
      `UPDATE developer.units SET status = $1, "reservedAt" = $2, "soldAt" = $3, "buyerId" = $4, "updatedAt" = NOW()
       WHERE id = $5 RETURNING *`,
      [
        status,
        status === 'reserved' ? new Date() : null,
        status === 'sold' ? new Date() : null,
        buyerId ?? null,
        unitId,
      ],
    );
    await this.kafka.emit('developer.unit.status_changed', { unitId, status, agencyId, buyerId });
    return rows[0];
  }

  // ── Sales pipeline ────────────────────────────────────────
  async getSalesPipeline(agencyId: string, projectId?: string) {
    const params: any[] = [agencyId];
    let where = `WHERE sp."agencyId" = $1`;
    if (projectId) { params.push(projectId); where += ` AND sp."projectId" = $${params.length}`; }

    return this.dataSource.query(
      `SELECT sp.*, u."unitNumber", u.price, u.bedrooms, u.floor
       FROM developer.sales_pipeline sp
       JOIN developer.units u ON u.id = sp."unitId"
       ${where}
       ORDER BY sp."updatedAt" DESC`,
      params,
    ).catch(() => []);
  }

  async addToPipeline(dto: {
    unitId: string; projectId: string; buyerId: string; agentId?: string;
  }, agencyId: string): Promise<any> {
    const rows = await this.dataSource.query(
      `INSERT INTO developer.sales_pipeline
         ("unitId","projectId","agencyId","buyerId","agentId",stage)
       VALUES ($1,$2,$3,$4,$5,'enquiry')
       ON CONFLICT DO NOTHING RETURNING *`,
      [dto.unitId, dto.projectId, agencyId, dto.buyerId, dto.agentId ?? null],
    );
    return rows[0] ?? { message: 'Already in pipeline' };
  }

  async advancePipelineStage(pipelineId: string, stage: string, agencyId: string): Promise<any> {
    const valid = ['enquiry','reservation','deposit','exchange','legal','completion'];
    if (!valid.includes(stage)) throw new BadRequestException(`Invalid stage: ${stage}`);
    const rows = await this.dataSource.query(
      `UPDATE developer.sales_pipeline SET stage = $1, "updatedAt" = NOW()
       WHERE id = $2 AND "agencyId" = $3 RETURNING *`,
      [stage, pipelineId, agencyId],
    );
    if (!rows.length) throw new NotFoundException('Pipeline entry not found');
    await this.kafka.emit('developer.pipeline.stage_advanced', { pipelineId, stage, agencyId });
    return rows[0];
  }
}
