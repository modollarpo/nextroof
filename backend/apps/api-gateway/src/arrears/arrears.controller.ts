import { Controller, Get, Post, Body, Param, UseGuards, Req, Query } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { ArrearsService } from './arrears.service';

@Controller('arrears')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ArrearsController {
  constructor(private readonly svc: ArrearsService) {}

  @Get()
  getArrearsList(
    @AgencyId() agencyId: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.svc.listArrears(
      agencyId,
      status,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 50,
    );
  }

  @Get('tenancy/:tenancyId/assessment')
  assess(@Param('tenancyId') id: string) { return this.svc.assessTenancy(id); }

  @Get('tenancy/:tenancyId/risk')
  risk(@Param('tenancyId') id: string) {
    return this.svc.assessTenancy(id).then((r: any) => ({
      score: Math.round(r.compositeScore * 100),
      riskLevel: r.riskLevel,
    }));
  }

  @Post('open-banking/initiate')
  @Roles('agent','property_manager','admin','super_admin')
  initiateOb(@Body() body: { tenancyId: string; provider: string }, @Req() req: any) {
    return this.svc.initiateOpenBankingConsent(req.user.sub ?? req.user.id, body.tenancyId, body.provider);
  }

  @Post('open-banking/callback')
  @Roles('agent','property_manager','admin','super_admin')
  obCallback(@Body() body: { code: string; state: string }) {
    return this.svc.handleOpenBankingCallback(body.code, body.state);
  }
}
