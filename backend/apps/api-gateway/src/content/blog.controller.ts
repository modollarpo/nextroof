import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { ContentService } from './content.service';

function readingTime(body: string): number {
  if (!body) return 1;
  const words = body.split(/\s+/).length;
  return Math.max(1, Math.ceil(words / 200));
}

@ApiTags('Blog')
@Controller('blog')
export class BlogController {
  constructor(private readonly content: ContentService) {}

  @Get()
  @ApiOperation({ summary: 'List published blog posts (public)' })
  async list(
    @Query('category') category?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.content.list({
      status: 'published',
      category,
      search,
      page,
      limit: limit || '20',
    });
  }

  @Get('trending')
  @ApiOperation({ summary: 'Get trending posts by view count (public)' })
  async trending(@Query('limit') limit?: string) {
    const n = Math.min(20, Math.max(1, parseInt(limit || '5', 10)));
    return this.content.trending(n);
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Get a single blog post by slug (public)' })
  async getBySlug(@Param('slug') slug: string) {
    const post = await this.content.getBySlug(slug);
    if (post.status !== 'published') {
      return { error: 'Post not found', statusCode: 404 };
    }
    await this.content.incrementViews(post.id);
    const related = await this.content.related(post.id, post.category, post.tags, 3);
    return {
      ...post,
      readingTime: readingTime(post.body),
      related: related.map(r => ({
        id: r.id,
        title: r.title,
        slug: r.slug,
        excerpt: r.excerpt,
        coverImageUrl: r.coverImageUrl,
        category: r.category,
        readingTime: readingTime(r.body),
      })),
    };
  }
}
