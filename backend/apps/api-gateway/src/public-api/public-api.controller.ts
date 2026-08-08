import { Controller, Get, Post, Patch, Delete, Param, Query, Body, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { PublicApiService } from './public-api.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/decorators';
import { AgencyId } from '../common/decorators/decorators';

@ApiTags('Public API Keys') @ApiBearerAuth()
@Controller('public-api/api-keys') @UseGuards(JwtAuthGuard, RolesGuard)
export class PublicApiController {
  constructor(private readonly svc: PublicApiService) {}

  @Post()
  @Roles('admin', 'super_admin')
  @ApiOperation({ summary: 'Generate a new API key' })
  create(
    @Body() dto: { name: string; scopes?: string[]; expiresAt?: string; rateLimit?: number },
    @AgencyId() agencyId: string,
  ) {
    return this.svc.generateApiKey(agencyId, dto);
  }

  @Get()
  @Roles('admin', 'super_admin')
  @ApiOperation({ summary: 'List API keys (key masked to last 8 chars)' })
  list(@AgencyId() agencyId: string, @Query() q: any) {
    return this.svc.listApiKeys(agencyId, q);
  }

  @Get('stats')
  @Roles('admin', 'super_admin')
  @ApiOperation({ summary: 'API key statistics' })
  getStats(@AgencyId() agencyId: string) {
    return this.svc.getStats(agencyId);
  }

  @Get(':id')
  @Roles('admin', 'super_admin')
  @ApiOperation({ summary: 'Get API key details' })
  getOne(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.getApiKey(id, agencyId);
  }

  @Patch(':id/revoke')
  @Roles('admin', 'super_admin')
  @ApiOperation({ summary: 'Revoke an API key' })
  revoke(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.revokeApiKey(id, agencyId);
  }

  @Delete(':id')
  @Roles('admin', 'super_admin')
  @ApiOperation({ summary: 'Delete an API key' })
  delete(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.deleteApiKey(id, agencyId);
  }
}
