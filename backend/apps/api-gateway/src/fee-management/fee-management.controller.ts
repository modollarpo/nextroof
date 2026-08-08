import { Controller, Get, Post, Body, Param, Query, UseGuards, ParseUUIDPipe, DefaultValuePipe, ParseIntPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { FeeManagementService } from './fee-management.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { CreateFeeStructureDto, CalculateFeeDto, CreateFeeAgreementDto, GenerateFeeInvoiceDto, RecordFeePaymentDto, CreateFeeDiscountDto, ValidateDiscountDto } from './dto/fee-management.dto';

@ApiTags('Fee Management') @ApiBearerAuth()
@Controller('fee-management') @UseGuards(JwtAuthGuard, RolesGuard)
export class FeeManagementController {
  constructor(private readonly svc: FeeManagementService) {}

  @Get('structures')
  getStructures(@AgencyId() agencyId: string) {
    return this.svc.getStructures(agencyId);
  }

  @Post('structures')
  @Roles('admin', 'super_admin')
  createStructure(@Body() dto: CreateFeeStructureDto) {
    return this.svc.createStructure(dto);
  }

  @Post('calculate')
  @Roles('agent','property_manager','admin','super_admin')
  calculateFee(@Body() dto: CalculateFeeDto) {
    return this.svc.calculateFee(dto);
  }

  @Get('agreements')
  getAgreements(@AgencyId() agencyId: string, @Query('clientId') clientId?: string) {
    return this.svc.getAgreements(agencyId, clientId);
  }

  @Post('agreements')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  createAgreement(@Body() dto: CreateFeeAgreementDto) {
    return this.svc.createAgreement(dto);
  }

  @Post('generate-invoice')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  generateInvoice(@Body() dto: GenerateFeeInvoiceDto) {
    return this.svc.generateInvoice(dto);
  }

  @Get('invoices')
  getInvoices(@AgencyId() agencyId: string, @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number, @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit: number) {
    return this.svc.getInvoices(agencyId, page, limit);
  }

  @Post('invoices/:id/payments')
  @Roles('agent','property_manager','admin','super_admin')
  recordPayment(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RecordFeePaymentDto) {
    return this.svc.recordPayment(id, dto);
  }

  @Get('discounts')
  getDiscounts(@AgencyId() agencyId: string) {
    return this.svc.getDiscounts(agencyId);
  }

  @Post('discounts')
  @Roles('admin', 'super_admin')
  createDiscount(@Body() dto: CreateFeeDiscountDto) {
    return this.svc.createDiscount(dto);
  }

  @Post('validate-discount')
  @Roles('agent','property_manager','admin','super_admin')
  validateDiscount(@Body() dto: ValidateDiscountDto) {
    return this.svc.validateDiscount(dto.code, dto.feeType, dto.amount);
  }

  @Get('revenue')
  @Roles('admin', 'super_admin')
  getRevenue(@AgencyId() agencyId: string) {
    return this.svc.getFeeRevenue(agencyId);
  }
}
