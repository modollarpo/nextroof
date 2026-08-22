import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { ContentService } from './content.service';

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

  @Get(':slug')
  @ApiOperation({ summary: 'Get a single blog post by slug (public)' })
  async getBySlug(@Param('slug') slug: string) {
    const post = await this.content.getBySlug(slug);
    if (post.status !== 'published') {
      return { error: 'Post not found', statusCode: 404 };
    }
    await this.content.incrementViews(post.id);
    return post;
  }
}
