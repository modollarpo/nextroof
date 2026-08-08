import { Controller, Get, Post, Delete, Param, Query, Body, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { ReferralProgramService } from './referral-program.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/decorators';

@ApiTags('Referral Program') @ApiBearerAuth()
@Controller('referral-program') @UseGuards(JwtAuthGuard, RolesGuard)
export class ReferralProgramController {
  constructor(private readonly svc: ReferralProgramService) {}

  @Post('codes')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Generate a unique referral code' })
  generateCode(
    @Body() dto: { referrerId: string; referrerType?: string; commissionPercent?: number; commissionFlat?: number; maxUses?: number; expiresAt?: string },
    @AgencyId() agencyId: string,
  ) {
    return this.svc.generateCode(agencyId, dto.referrerId, dto);
  }

  @Get('codes')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'List referral codes' })
  listCodes(@AgencyId() agencyId: string, @Query() q: any) {
    return this.svc.listCodes(agencyId, q);
  }

  @Get('codes/stats')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Referral program statistics' })
  getStats(@AgencyId() agencyId: string) {
    return this.svc.getStats(agencyId);
  }

  @Get('codes/:id')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'Get a referral code by ID' })
  getCode(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.getCode(id, agencyId);
  }

  @Delete('codes/:id')
  @Roles('admin', 'super_admin')
  @ApiOperation({ summary: 'Delete a referral code' })
  deleteCode(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.deleteCode(id, agencyId);
  }

  @Post('earnings')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Record a referral earning using a code string' })
  recordEarning(
    @Body() dto: { code: string; referredTenancyId?: string; referredPropertyId?: string; amount: number; type?: string },
    @AgencyId() agencyId: string,
  ) {
    return this.svc.recordEarning(agencyId, dto.code, dto);
  }

  @Get('earnings')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'List referral earnings' })
  listEarnings(@AgencyId() agencyId: string, @Query() q: any) {
    return this.svc.listEarnings(agencyId, q);
  }

  @Get('earnings/:id')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Get a referral earning by ID' })
  getEarning(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.getEarning(id, agencyId);
  }
}
