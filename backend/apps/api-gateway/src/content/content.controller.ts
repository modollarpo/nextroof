import {
  Controller, Get, Post, Patch, Delete, Body, Param, Query,
  UseGuards, UseInterceptors, UploadedFile, ParseUUIDPipe, HttpCode,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { ContentService } from './content.service';
import { CreatePostDto, UpdatePostDto } from './dto/content.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { StorageService } from '../common/storage/storage.interface';

@ApiTags('Content') @ApiBearerAuth()
@Controller('admin/content') @UseGuards(JwtAuthGuard, RolesGuard)
export class ContentController {
  constructor(
    private readonly content: ContentService,
    private readonly storage: StorageService,
    private readonly config: ConfigService,
  ) {}

  // ── File upload (must come before :id routes) ────────────────────
  @Post('upload')
  @Roles('admin', 'super_admin')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 20 * 1024 * 1024 } }))
  @ApiOperation({ summary: 'Upload an image for a blog post (cover or inline)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } })
  async uploadFile(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('No file provided');
    if (!file.mimetype.startsWith('image/') && !file.mimetype.startsWith('video/')) {
      throw new BadRequestException('Only image and video files are allowed');
    }
    const bucket = this.config.get('STORAGE_CONTENT_BUCKET', 'content-images');
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `content/${Date.now()}-${safeName}`;
    const uploaded = await this.storage.upload(bucket, key, file.buffer, {
      contentType: file.mimetype,
      public: true,
    });
    return { url: uploaded.url, key: uploaded.key, size: file.size };
  }

  @Get()
  @Roles('admin', 'super_admin')
  list(@Query() q: any) {
    return this.content.list(q);
  }

  @Get('stats')
  @Roles('admin', 'super_admin')
  stats() {
    return this.content.getStats();
  }

  @Get(':id')
  @Roles('admin', 'super_admin')
  getById(@Param('id', ParseUUIDPipe) id: string) {
    return this.content.getById(id);
  }

  @Post()
  @Roles('admin', 'super_admin')
  create(@Body() dto: CreatePostDto, @CurrentUser('sub') authorId: string) {
    return this.content.create(dto, authorId);
  }

  @Patch(':id')
  @Roles('admin', 'super_admin')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdatePostDto) {
    return this.content.update(id, dto);
  }

  @Post(':id/publish')
  @Roles('admin', 'super_admin')
  publish(@Param('id', ParseUUIDPipe) id: string) {
    return this.content.publish(id);
  }

  @Post(':id/unpublish')
  @Roles('admin', 'super_admin')
  unpublish(@Param('id', ParseUUIDPipe) id: string) {
    return this.content.unpublish(id);
  }

  @Post(':id/schedule')
  @Roles('admin', 'super_admin')
  schedule(@Param('id', ParseUUIDPipe) id: string, @Body('scheduledFor') scheduledFor: string) {
    return this.content.schedule(id, scheduledFor);
  }

  @Post(':id/archive')
  @Roles('admin', 'super_admin')
  archive(@Param('id', ParseUUIDPipe) id: string) {
    return this.content.archive(id);
  }

  @Delete(':id')
  @Roles('super_admin')
  @HttpCode(204)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.content.remove(id);
  }
}
