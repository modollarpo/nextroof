import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like } from 'typeorm';
import { CorporateOwnership } from '../common/entities/entities';

@Injectable()
export class CcodService {
  private readonly logger = new Logger(CcodService.name);

  constructor(
    @InjectRepository(CorporateOwnership)
    private readonly ccod: Repository<CorporateOwnership>,
  ) {}

  async search(params: {
    q?: string;
    postcode?: string;
    company?: string;
    titleNumber?: string;
    page?: number;
    limit?: number;
  }): Promise<{ results: any[]; total: number; page: number; limit: number }> {
    const { q, postcode, company, titleNumber, page = 1, limit = 20 } = params;
    const qb = this.ccod.createQueryBuilder('c');

    if (q) {
      qb.andWhere(
        `(c.postcode ILIKE :q OR c.property_address ILIKE :q OR c.proprietor_name_1 ILIKE :q OR c.title_number ILIKE :q)`,
        { q: `%${q}%` },
      );
    }
    if (postcode) {
      qb.andWhere('c.postcode ILIKE :postcode', { postcode: `%${postcode}%` });
    }
    if (company) {
      qb.andWhere(
        `(c.proprietor_name_1 ILIKE :company OR c.proprietor_name_2 ILIKE :company OR c.proprietor_name_3 ILIKE :company OR c.proprietor_name_4 ILIKE :company)`,
        { company: `%${company}%` },
      );
    }
    if (titleNumber) {
      qb.andWhere('c.title_number ILIKE :titleNumber', { titleNumber: `%${titleNumber}%` });
    }

    const total = await qb.getCount();
    const results = await qb
      .orderBy('c.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();

    return { results, total, page, limit };
  }

  async getByTitleNumber(titleNumber: string) {
    return this.ccod.findOne({ where: { titleNumber } });
  }

  async getStats() {
    const [stats] = await this.ccod.query(
      `SELECT
        COUNT(*)::int AS total_records,
        COUNT(DISTINCT postcode)::int AS unique_postcodes,
        COUNT(DISTINCT proprietor_name_1)::int AS unique_owners,
        COUNT(DISTINCT title_number)::int AS unique_titles
       FROM land_registry_ccod`,
    );
    return stats;
  }
}
