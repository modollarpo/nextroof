import { Controller, Get, Post, Body, Param, Query, UseGuards, DefaultValuePipe, ParseIntPipe, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { LeadFlowService } from './lead-flow.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('Lead Flow') @ApiBearerAuth()
@Controller('lead-flow') @UseGuards(JwtAuthGuard, RolesGuard)
export class LeadFlowAliasController {
  constructor(private readonly svc: LeadFlowService) {}

  private mapAssignment(a: any) {
    const lead = a.lead;
    const name = lead ? `${lead.firstName ?? ''} ${lead.lastName ?? ''}`.trim() || lead.source || 'Lead' : 'Lead';
    return {
      id: a.id,
      leadId: a.leadId,
      agentId: a.agentId,
      name,
      source: lead?.source,
      email: lead?.email,
      phone: lead?.phone,
      budget: lead?.budget,
      score: lead?.score,
      status: a.slaStatus === 'escalated' ? 'escalated' : a.acceptedAt ? 'assigned' : 'assigned',
      assignedAt: a.assignedAt,
      acceptedAt: a.acceptedAt,
      slaDeadline: a.slaDeadline,
    };
  }

  @Get('inbox')
  async getInbox(@AgencyId() agencyId: string, @Query('status') status?: string, @Query('page', new DefaultValuePipe(1), ParseIntPipe) page = 1, @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit = 50) {
    const slaStatus = status === 'escalated' ? 'escalated' : status && status !== 'all' && status !== 'unassigned' ? status : undefined;
    const { results, total } = await this.svc.getAssignments(agencyId, { slaStatus, page, limit } as any);
    return { leads: results.map(a => this.mapAssignment(a)), total, page, limit };
  }

  @Post('leads/:id/assign')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  assign(@Param('id', ParseUUIDPipe) id: string, @Body() dto: { agentId: string }, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string) {
    return this.svc.assignLead(id, dto.agentId || userId, agencyId);
  }

  @Get('stats')
  async getStats(@AgencyId() agencyId: string) {
    const { results } = await this.svc.getAssignments(agencyId, { page: 1, limit: 1000 } as any);
    const totalInbox = results.length;
    const pending = results.filter(a => a.slaStatus === 'pending').length;
    const escalated = results.filter(a => a.slaStatus === 'escalated').length;
    return {
      totalInbox,
      pending,
      assigned: totalInbox - pending - escalated,
      escalated,
      avgResponseTime: '-',
      autoResponseRate: 0,
      escalationRate: totalInbox > 0 ? Math.round((escalated / totalInbox) * 100) : 0,
    };
  }
}
