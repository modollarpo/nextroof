import { Controller, Get, Post, Delete, Put, Param, Query, Body, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { VirtualStagingService } from './virtual-staging.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId, CurrentUser } from '../common/decorators/decorators';

@ApiTags('Virtual Staging') @ApiBearerAuth()
@Controller('virtual-staging') @UseGuards(JwtAuthGuard, RolesGuard)
export class VirtualStagingController {
  constructor(private readonly svc: VirtualStagingService) {}

  @Post()
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Start a virtual staging job for a property photo' })
  create(
    @Body() dto: { propertyId: string; mediaId: string; imageUrl: string; style?: string; roomType?: string },
    @AgencyId() agencyId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.svc.stage(agencyId, userId, dto.propertyId, dto.mediaId, dto.imageUrl, dto.style ?? 'modern', dto.roomType ?? 'room');
  }

  @Get()
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'List virtual staging jobs' })
  list(@AgencyId() agencyId: string, @Query() q: any) {
    return this.svc.list(agencyId, q);
  }

  @Get('stats')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Virtual staging statistics' })
  getStats(@AgencyId() agencyId: string) {
    return this.svc.getStats(agencyId);
  }

  @Get(':id')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'Get virtual staging job detail' })
  getOne(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.getOne(id, agencyId);
  }

  @Delete(':id')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Delete a virtual staging job' })
  delete(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.delete(id, agencyId);
  }

  @Put(':id/retry')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Retry a failed virtual staging job' })
  retry(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.retry(id, agencyId);
  }
}
