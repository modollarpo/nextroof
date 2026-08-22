import {
  Controller, Get, Post, Patch, Delete, Body, Param, Query,
  UseGuards, ParseUUIDPipe, HttpCode,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { ContentService } from './content.service';
import { CreatePostDto, UpdatePostDto } from './dto/content.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('Content') @ApiBearerAuth()
@Controller('admin/content') @UseGuards(JwtAuthGuard, RolesGuard)
export class ContentController {
  constructor(private readonly content: ContentService) {}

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
