import { Controller, Get, Post, Body, Param, Query, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { CommissionTrackingService } from './commission-tracking.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { CreateStructureDto, CalculateCommissionDto, ApproveCommissionDto, CreatePayoutDto, CreateSplitDto } from './dto/commission-tracking.dto';

@ApiTags('Commission Tracking') @ApiBearerAuth()
@Controller('commission-tracking') @UseGuards(JwtAuthGuard, RolesGuard)
export class CommissionTrackingController {
  constructor(private readonly svc: CommissionTrackingService) {}

  @Get('structures')
  getStructures(@AgencyId() agencyId: string) {
    return this.svc.getStructures(agencyId);
  }

  @Post('structures')
  @Roles('admin', 'super_admin')
  createStructure(@Body() dto: CreateStructureDto) {
    return this.svc.createStructure(dto);
  }

  @Post('calculate')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  calculateCommission(@Body() dto: CalculateCommissionDto) {
    return this.svc.calculateCommission(dto);
  }

  @Post(':id/approve')
  @Roles('admin', 'super_admin')
  approveCommission(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ApproveCommissionDto) {
    return this.svc.approveCommission(id, dto);
  }

  @Get('commissions')
  getCommissions(@AgencyId() agencyId: string, @Query('agentId') agentId?: string, @Query('status') status?: string) {
    return this.svc.getCommissions(agencyId, { agentId, status });
  }

  @Post('payouts')
  @Roles('admin', 'super_admin')
  createPayout(@Body() dto: CreatePayoutDto) {
    return this.svc.createPayout(dto);
  }

  @Get('payouts')
  getPayouts(@AgencyId() agencyId: string, @Query('agentId') agentId?: string) {
    return this.svc.getPayouts(agencyId, agentId);
  }

  @Get('summary')
  @Roles('admin', 'super_admin')
  getSummary(@AgencyId() agencyId: string) {
    return this.svc.getCommissionSummary(agencyId);
  }

  @Get('leaderboard')
  @Roles('admin', 'super_admin')
  getLeaderboard(@AgencyId() agencyId: string) {
    return this.svc.getAgentLeaderboard(agencyId);
  }

  @Get('splits')
  getSplits(@AgencyId() agencyId: string) {
    return this.svc.getSplits(agencyId);
  }

  @Post('splits')
  @Roles('admin', 'super_admin')
  createSplit(@Body() dto: CreateSplitDto) {
    return this.svc.createSplit(dto);
  }
}
