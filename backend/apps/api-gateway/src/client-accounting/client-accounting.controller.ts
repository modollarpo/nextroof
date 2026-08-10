import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards, ParseUUIDPipe, DefaultValuePipe, ParseIntPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { ClientAccountingService } from './client-accounting.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { CreateLedgerDto, RecordEntryDto, CreateInvoiceDto, UpdateInvoiceDto, RecordInvoicePaymentDto, GenerateStatementDto } from './dto/client-accounting.dto';

@ApiTags('Client Accounting') @ApiBearerAuth()
@Controller('client-accounting') @UseGuards(JwtAuthGuard, RolesGuard)
export class ClientAccountingController {
  constructor(private readonly svc: ClientAccountingService) {}

  @Post('ledgers')
  @Roles('agent','senior_agent','property_manager','accountant','admin','super_admin')
  createLedger(@Body() dto: CreateLedgerDto) {
    return this.svc.getOrCreateLedger(dto.agencyId, dto.clientId, dto.clientType, dto.currency, dto.propertyId, dto.tenancyId);
  }

  @Get('ledgers/:id')
  getLedger(@Param('id', ParseUUIDPipe) id: string) {
    return this.svc.getLedger(id);
  }

  @Get('ledgers')
  getLedgers(@AgencyId() agencyId: string, @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number, @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit: number) {
    return this.svc.getLedgers(agencyId, page, limit);
  }

  @Get('ledgers/:id/entries')
  getLedgerEntries(@Param('id', ParseUUIDPipe) id: string, @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number, @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit: number) {
    return this.svc.getLedgerEntries(id, page, limit);
  }

  @Post('ledgers/:id/entries')
  @Roles('agent','senior_agent','property_manager','accountant','admin','super_admin')
  recordEntry(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RecordEntryDto) {
    return this.svc.recordEntry(id, dto);
  }

  @Post('invoices')
  @Roles('agent','senior_agent','property_manager','accountant','admin','super_admin')
  createInvoice(@Body() dto: CreateInvoiceDto) {
    return this.svc.createInvoice(dto);
  }

  @Patch('invoices/:id')
  @Roles('agent','senior_agent','property_manager','accountant','admin','super_admin')
  updateInvoice(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateInvoiceDto) {
    return this.svc.updateInvoice(id, dto);
  }

  @Post('invoices/:id/send')
  @Roles('agent','senior_agent','property_manager','accountant','admin','super_admin')
  sendInvoice(@Param('id', ParseUUIDPipe) id: string) {
    return this.svc.sendInvoice(id);
  }

  @Post('invoices/:id/payments')
  @Roles('agent','senior_agent','property_manager','accountant','admin','super_admin')
  recordPayment(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RecordInvoicePaymentDto) {
    return this.svc.recordInvoicePayment(id, dto);
  }

  @Get('invoices')
  async getInvoices(@AgencyId() agencyId: string, @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number, @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit: number) {
    const { data, total } = await this.svc.getInvoices(agencyId, page, limit);
    return { invoices: data, total, page, limit };
  }

  @Post('statements')
  @Roles('agent','senior_agent','property_manager','accountant','admin','super_admin')
  generateStatement(@Body() dto: GenerateStatementDto, @AgencyId() agencyId: string, @Query('clientId') clientId: string) {
    return this.svc.generateStatement(agencyId, clientId, new Date(dto.periodStart), new Date(dto.periodEnd));
  }

  @Get('financial-summary')
  @Roles('admin','super_admin','agent','senior_agent','property_manager','accountant')
  getFinancialSummary(@AgencyId() agencyId: string) {
    return this.svc.getAgencyFinancialSummary(agencyId);
  }

  @Get('aged-debtor')
  @Roles('admin','super_admin','agent','senior_agent','property_manager','accountant')
  async getAgedDebtor(@AgencyId() agencyId: string) {
    const rows = await this.svc.getAgedDebtorReport(agencyId);
    return { rows };
  }

  @Get('stats')
  @Roles('agent','senior_agent','property_manager','accountant','admin','super_admin')
  async getStats(@AgencyId() agencyId: string) {
    const s = await this.svc.getAgencyFinancialSummary(agencyId);
    return {
      totalLedgers: Number(s?.ledgerCount ?? 0),
      totalIncome: Number(s?.totalPaid ?? 0),
      totalExpenses: Math.abs(Number(s?.totalBalance ?? 0)),
      totalOwed: Number(s?.totalOutstanding ?? 0),
    };
  }

  @Get('export')
  exportLedger(@AgencyId() agencyId: string, @Query('clientId') clientId: string, @Query('format') format?: string) {
    return this.svc.exportLedger(agencyId, clientId, format);
  }
}
