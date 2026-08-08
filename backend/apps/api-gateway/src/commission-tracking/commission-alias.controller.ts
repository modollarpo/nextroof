import { Controller, Get, Post, Body, Param, Query, UseGuards, DefaultValuePipe, ParseIntPipe, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { CommissionTrackingService } from './commission-tracking.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';

@ApiTags('Commission Tracking') @ApiBearerAuth()
@Controller('commission') @UseGuards(JwtAuthGuard, RolesGuard)
export class CommissionAliasController {
  constructor(private readonly svc: CommissionTrackingService) {}

  @Get('stats')
  async getStats(@AgencyId() agencyId: string) {
    const s = await this.svc.getCommissionSummary(agencyId);
    return {
      totalEarned: Number(s?.totalCommission ?? 0),
      totalPaid: Number(s?.totalPaid ?? 0),
      pending: Number(s?.totalPending ?? 0),
      totalDeals: Number(s?.totalRecords ?? 0),
    };
  }

  @Get('commissions')
  async getCommissions(@AgencyId() agencyId: string, @Query('agentId') agentId?: string, @Query('status') status?: string, @Query('page', new DefaultValuePipe(1), ParseIntPipe) page = 1, @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit = 50) {
    const { data, total } = await this.svc.getCommissions(agencyId, { agentId, status });
    return { commissions: data, total, page, limit };
  }

  @Post('commissions/:id/payout')
  async payoutCommission(@Param('id', ParseUUIDPipe) id: string) {
    return this.svc.payoutRecord(id);
  }

  @Get('leaderboard')
  async getLeaderboard(@AgencyId() agencyId: string) {
    const rows = await this.svc.getAgentLeaderboard(agencyId);
    return rows.map(r => ({ agentId: r.agentId, deals: Number(r.dealCount ?? 0), totalCommission: Number(r.totalCommission ?? 0) }));
  }

  @Get('structures')
  getStructures(@AgencyId() agencyId: string) {
    return this.svc.getStructures(agencyId);
  }

  @Post('structures')
  @Roles('admin', 'super_admin')
  createStructure(@AgencyId() agencyId: string, @Body() dto: any) {
    const type = dto.type === 'fixed' ? 'flat' : dto.type || 'percentage';
    return this.svc.createStructure({
      agencyId,
      name: dto.name,
      type,
      applicability: dto.applicability || 'general',
      currency: dto.currency || 'GBP',
      flatRate: dto.rate != null ? Number(dto.rate) : dto.flatRate,
      tiers: dto.tiers,
    });
  }
}
