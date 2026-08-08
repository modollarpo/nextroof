import { Controller, Get, Post, Body, Param, Query, UseGuards, DefaultValuePipe, ParseIntPipe, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { LeadProspectingService } from './lead-prospecting.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('Lead Prospecting') @ApiBearerAuth()
@Controller('lead-prospecting') @UseGuards(JwtAuthGuard, RolesGuard)
export class LeadProspectingAliasController {
  constructor(private readonly svc: LeadProspectingService) {}

  private mapLead(t: any) {
    return {
      id: t.id,
      listId: t.listId,
      propertyId: t.propertyId,
      name: t.sellerName || (t.property ? `${t.property.addressLine1 ?? ''}${t.property.city ? ', ' + t.property.city : ''}` : ''),
      address: t.property ? `${t.property.addressLine1 ?? ''} ${t.property.city ?? ''} ${t.property.postcode ?? ''}`.trim() : '',
      score: Number(t.matchScore ?? 0),
      matchReasons: t.matchReasons ?? [],
      status: t.outreachStatus || 'not_contacted',
      outreachChannel: t.outreachChannel,
      estimatedValue: Number(t.estimatedValue ?? 0),
      estimatedFee: Number(t.estimatedFee ?? 0),
      contactAttempts: t.contactAttempts ?? 0,
      lastContactedAt: t.lastContactedAt,
      notes: t.notes,
      listName: t.list?.name,
    };
  }

  @Get('leads')
  async getLeads(@AgencyId() agencyId: string, @Query('status') status?: string, @Query('page', new DefaultValuePipe(1), ParseIntPipe) page = 1, @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit = 50) {
    const { results, total } = await this.svc.getTargets({ outreachStatus: status, page, limit } as any, agencyId);
    return { leads: results.map(t => this.mapLead(t)), total, page, limit };
  }

  @Get('leads/:id')
  async getLead(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.mapLead(await this.svc.getTarget(id, agencyId));
  }

  @Post('analyze')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  analyze(@Body() dto: any, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string) {
    return this.svc.analyzeArea(dto, agencyId, userId);
  }

  @Post('leads/:id/score')
  async score(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.mapLead(await this.svc.rescoreTarget(id, agencyId));
  }

  @Post('leads/:id/outreach')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  outreach(@Param('id', ParseUUIDPipe) id: string, @Body() dto: any, @AgencyId() agencyId: string) {
    return this.svc.sendOutreach(id, dto, agencyId);
  }

  @Get('stats')
  async getStats(@AgencyId() agencyId: string) {
    const { results } = await this.svc.getTargets({ page: 1, limit: 1000 } as any, agencyId);
    const totalLeads = results.length;
    return {
      totalLeads,
      hotLeads: results.filter(t => Number(t.matchScore) >= 70).length,
      warmLeads: results.filter(t => Number(t.matchScore) >= 40 && Number(t.matchScore) < 70).length,
      coldLeads: results.filter(t => Number(t.matchScore) < 40).length,
      contacted: results.filter(t => t.outreachStatus === 'contacted').length,
      converted: results.filter(t => t.outreachStatus === 'converted').length,
      avgResponseTime: '-',
    };
  }
}
