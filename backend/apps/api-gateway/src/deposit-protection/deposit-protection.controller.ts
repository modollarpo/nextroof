import { Controller, Get, Post, Put, Param, Query, Body, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { DepositProtectionService } from './deposit-protection.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/decorators';

@ApiTags('Deposit Protection') @ApiBearerAuth()
@Controller('deposit-protection') @UseGuards(JwtAuthGuard, RolesGuard)
export class DepositProtectionController {
  constructor(private readonly svc: DepositProtectionService) {}

  @Post()
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Protect a deposit with a UK scheme' })
  protect(@Body() dto: { tenancyId: string; scheme?: string }, @AgencyId() agencyId: string) {
    return this.svc.protectDeposit(agencyId, dto.tenancyId, dto.scheme);
  }

  @Get()
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'List deposit protections' })
  list(@AgencyId() agencyId: string, @Query() q: any) {
    return this.svc.list(agencyId, q);
  }

  @Get('stats')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Deposit protection statistics' })
  getStats(@AgencyId() agencyId: string) {
    return this.svc.getStats(agencyId);
  }

  @Get(':id')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'Get deposit detail' })
  getOne(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.getOne(id, agencyId);
  }

  @Put(':id/release')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Release a protected deposit' })
  release(@Param('id', ParseUUIDPipe) id: string, @Body() dto: { amount?: number }, @AgencyId() agencyId: string) {
    return this.svc.releaseDeposit(id, agencyId, dto.amount);
  }

  @Post(':id/bank-transfer')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Mark deposit for bank transfer (DPS bulk payment)' })
  markForBankTransfer(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: { allocationReference?: string },
    @AgencyId() agencyId: string,
  ) {
    return this.svc.markForBankTransfer(agencyId, id, dto?.allocationReference);
  }
}
