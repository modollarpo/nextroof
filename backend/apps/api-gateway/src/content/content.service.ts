import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThanOrEqual } from 'typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ContentPost } from './entities/content-post.entity';
import { CreatePostDto, UpdatePostDto } from './dto/content.dto';

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 120);
}

@Injectable()
export class ContentService {
  private readonly logger = new Logger(ContentService.name);

  constructor(
    @InjectRepository(ContentPost)
    private readonly posts: Repository<ContentPost>,
  ) {}

  async list(params: {
    status?: string;
    category?: string;
    search?: string;
    featured?: string;
    page?: string;
    limit?: string;
    sort?: string;
  }) {
    const page = Math.max(1, parseInt(params.page || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(params.limit || '20', 10)));
    const sort = params.sort === 'oldest' ? 'ASC' : 'DESC';

    const qb = this.posts.createQueryBuilder('p');

    if (params.status) {
      qb.andWhere('p.status = :status', { status: params.status });
    }
    if (params.category) {
      qb.andWhere('p.category = :category', { category: params.category });
    }
    if (params.featured === 'true') {
      qb.andWhere('p.featured = true');
    }
    if (params.search) {
      qb.andWhere('(p.title ILIKE :s OR p.excerpt ILIKE :s)', {
        s: `%${params.search}%`,
      });
    }

    const [results, total] = await qb
      .orderBy(`p."createdAt"`, sort)
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const enriched = results.map(r => ({
      ...r,
      readingTime: r.body ? Math.max(1, Math.ceil(r.body.split(/\s+/).length / 200)) : 1,
    }));

    return { results: enriched, total, page, limit, pages: Math.ceil(total / limit) };
  }

  async getStats() {
    const rows = await this.posts
      .createQueryBuilder('p')
      .select([
        `COUNT(*)::int AS total`,
        `COUNT(*) FILTER (WHERE status='draft')::int AS draft`,
        `COUNT(*) FILTER (WHERE status='published')::int AS published`,
        `COUNT(*) FILTER (WHERE status='scheduled')::int AS scheduled`,
        `COUNT(*) FILTER (WHERE status='archived')::int AS archived`,
        `COUNT(*) FILTER (WHERE "featured" = true)::int AS featured`,
      ])
      .getRawOne();

    return {
      total: rows.total,
      draft: rows.draft,
      published: rows.published,
      scheduled: rows.scheduled,
      archived: rows.archived,
      featured: rows.featured,
    };
  }

  async getById(id: string) {
    const post = await this.posts.findOne({ where: { id } });
    if (!post) throw new NotFoundException('Post not found');
    return post;
  }

  async getBySlug(slug: string) {
    const post = await this.posts.findOne({ where: { slug } });
    if (!post) throw new NotFoundException('Post not found');
    return post;
  }

  async create(dto: CreatePostDto, authorId: string) {
    const slug = dto.slug ? slugify(dto.slug) : slugify(dto.title);

    const existing = await this.posts.findOne({ where: { slug } });
    if (existing) throw new BadRequestException('A post with this slug already exists');

    const post = this.posts.create({
      ...dto,
      slug,
      authorId,
      status: dto.status || 'draft',
      publishedAt: dto.status === 'published' ? new Date() : null,
      scheduledFor: dto.scheduledFor ? new Date(dto.scheduledFor) : null,
    });

    return this.posts.save(post);
  }

  async update(id: string, dto: UpdatePostDto) {
    const post = await this.getById(id);

    if (dto.title && !dto.slug) {
      dto.slug = slugify(dto.title);
    }

    if (dto.slug) {
      const dup = await this.posts.findOne({ where: { slug: dto.slug } });
      if (dup && dup.id !== id) {
        throw new BadRequestException('A post with this slug already exists');
      }
    }

    Object.assign(post, {
      ...dto,
      scheduledFor: dto.scheduledFor ? new Date(dto.scheduledFor) : post.scheduledFor,
    });

    return this.posts.save(post);
  }

  async publish(id: string) {
    const post = await this.getById(id);
    if (post.status === 'published') {
      throw new BadRequestException('Post is already published');
    }
    post.status = 'published';
    post.publishedAt = new Date();
    post.scheduledFor = null;
    return this.posts.save(post);
  }

  async unpublish(id: string) {
    const post = await this.getById(id);
    if (post.status !== 'published') {
      throw new BadRequestException('Post is not published');
    }
    post.status = 'draft';
    post.publishedAt = null;
    return this.posts.save(post);
  }

  async schedule(id: string, scheduledFor: string) {
    const post = await this.getById(id);
    if (!scheduledFor) {
      throw new BadRequestException('scheduledFor date is required');
    }
    const date = new Date(scheduledFor);
    if (date <= new Date()) {
      throw new BadRequestException('Scheduled date must be in the future');
    }
    post.status = 'scheduled';
    post.scheduledFor = date;
    return this.posts.save(post);
  }

  async archive(id: string) {
    const post = await this.getById(id);
    post.status = 'archived';
    return this.posts.save(post);
  }

  async remove(id: string) {
    const post = await this.getById(id);
    await this.posts.remove(post);
    return { deleted: true };
  }

  async incrementViews(id: string) {
    await this.posts.increment({ id }, 'viewCount', 1);
  }

  async trending(limit: number) {
    return this.posts.find({
      where: { status: 'published' },
      order: { viewCount: 'DESC' },
      take: limit,
    });
  }

  async related(id: string, category: string, tags: string[], limit: number) {
    const qb = this.posts.createQueryBuilder('p')
      .where('p.status = :status', { status: 'published' })
      .andWhere('p.id != :id', { id })
      .orderBy('p.publishedAt', 'DESC')
      .take(limit * 2);

    if (category) {
      qb.orWhere('p.category = :category', { category });
    }

    const candidates = await qb.getMany();

    const scored = candidates.map(c => {
      let score = 0;
      if (c.category === category) score += 3;
      if (c.tags && tags) {
        const overlap = c.tags.filter((t: string) => tags.includes(t)).length;
        score += overlap;
      }
      return { post: c, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map(s => s.post);
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async publishScheduled() {
    const now = new Date();
    const scheduled = await this.posts.find({
      where: { status: 'scheduled', scheduledFor: LessThanOrEqual(now) },
    });

    let count = 0;
    for (const post of scheduled) {
      post.status = 'published';
      post.publishedAt = new Date();
      post.scheduledFor = null;
      await this.posts.save(post);
      count++;
    }
    if (count > 0) {
      this.logger.log(`Auto-published ${count} scheduled post(s)`);
    }
    return { published: count };
  }
}
