import { Controller, Get, Post, Put, Param, Query, Body, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { RentCollectionService } from './rent-collection.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/decorators';

@ApiTags('Rent Collection') @ApiBearerAuth()
@Controller('rent-collection') @UseGuards(JwtAuthGuard, RolesGuard)
export class RentCollectionController {
  constructor(private readonly svc: RentCollectionService) {}

  @Post('mandates')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Create a GoCardless mandate for a tenancy' })
  createMandate(@Body() dto: { tenancyId: string }, @AgencyId() agencyId: string) {
    return this.svc.createMandate(agencyId, dto.tenancyId);
  }

  @Get('mandates')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'List rent collection mandates' })
  listMandates(@AgencyId() agencyId: string, @Query() q: any) {
    return this.svc.listMandates(agencyId, q);
  }

  @Get('mandates/stats')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Rent collection statistics' })
  getStats(@AgencyId() agencyId: string) {
    return this.svc.getStats(agencyId);
  }

  @Get('mandates/:id')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'Get mandate detail' })
  getMandate(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.getMandate(id, agencyId);
  }

  @Put('mandates/:id/cancel')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Cancel a GoCardless mandate' })
  cancelMandate(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.cancelMandate(id, agencyId);
  }

  @Post('mandates/:id/collect')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Collect a payment via an active mandate' })
  collectPayment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: { amount?: number },
    @AgencyId() agencyId: string,
  ) {
    return this.svc.collectPayment(id, agencyId, dto.amount);
  }

  @Get('payments')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'List collected payments' })
  listPayments(@AgencyId() agencyId: string, @Query() q: any) {
    return this.svc.listPayments(agencyId, q);
  }

  @Post('payments/:id/sync')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Sync payment status from GoCardless' })
  syncPayment(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.syncPaymentStatus(id, agencyId);
  }

  @Post('mandates/complete')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Complete mandate setup after GoCardless redirect' })
  completeMandate(@Body() dto: { billingRequestId: string }, @AgencyId() agencyId: string) {
    return this.svc.completeMandate(dto.billingRequestId, agencyId);
  }
}
