import { Controller, Get, Post, Delete, Param, Query, Body, UseGuards, ParseUUIDPipe, BadRequestException } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { AiImagesService } from './ai-images.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId, CurrentUser } from '../common/decorators/decorators';

@ApiTags('AI Images') @ApiBearerAuth()
@Controller('ai-images') @UseGuards(JwtAuthGuard, RolesGuard)
export class AiImagesController {
  constructor(private readonly svc: AiImagesService) {}

  @Post('enhance')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Analyse and regenerate an enhanced version of a property photo' })
  enhance(
    @Body() dto: { propertyId: string; imageUrl: string; style?: string; roomType?: string },
    @AgencyId() agencyId: string,
    @CurrentUser('id') userId: string,
  ) {
    if (!dto.imageUrl) {
      throw new BadRequestException('imageUrl is required');
    }
    return this.svc.enhance(agencyId, userId, dto.propertyId, dto.imageUrl, dto.style ?? 'modern', dto.roomType);
  }

  @Post('hero')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Generate a hero image for a property listing' })
  hero(
    @Body() dto: { propertyId: string; prompt?: string; style?: string },
    @AgencyId() agencyId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.svc.heroImage(agencyId, userId, dto.propertyId, dto.prompt, dto.style);
  }

  @Post('tour')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Generate virtual tour frames from room photos' })
  tour(
    @Body() dto: { propertyId: string; images: string[]; style?: string },
    @AgencyId() agencyId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.svc.virtualTour(agencyId, userId, dto.propertyId, dto.images ?? [], dto.style ?? 'modern');
  }

  @Get()
  @Roles('agent','property_manager','admin','super_admin','landlord')
  @ApiOperation({ summary: 'List AI image jobs' })
  list(@AgencyId() agencyId: string, @Query() q: any) {
    return this.svc.list(agencyId, q);
  }

  @Get('stats')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'AI image statistics' })
  stats(@AgencyId() agencyId: string) {
    return this.svc.getStats(agencyId);
  }

  @Get(':id')
  @Roles('agent','property_manager','admin','super_admin','landlord')
  @ApiOperation({ summary: 'Get AI image job detail' })
  getOne(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.getOne(id, agencyId);
  }

  @Delete(':id')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Delete an AI image job' })
  delete(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.remove(id, agencyId);
  }
}