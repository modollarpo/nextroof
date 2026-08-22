import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards, ParseUUIDPipe, DefaultValuePipe, ParseIntPipe, Req } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { MtdComplianceService } from './mtd-compliance.service';
import { DigitalRecordService } from './digital-record.service';
import { QuarterlySchedulerService } from './quarterly-scheduler.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CreateVatReturnDto, CreateIncomeTaxEstimateDto } from './dto/mtd-compliance.dto';
import { Request } from 'express';

@ApiTags('MTD Compliance') @ApiBearerAuth()
@Controller('mtd-compliance') @UseGuards(JwtAuthGuard, RolesGuard)
export class MtdComplianceController {
  constructor(
    private readonly svc: MtdComplianceService,
    private readonly digitalRecords: DigitalRecordService,
    private readonly scheduler: QuarterlySchedulerService,
  ) {}

  // ── VAT Returns (local) ──────────────────────────────────

  @Post('vat-returns')
  @Roles('admin', 'super_admin')
  createVatReturn(@Body() dto: CreateVatReturnDto) {
    return this.svc.createVatReturn(dto);
  }

  @Post('submit/:id')
  @Roles('admin', 'super_admin')
  @ApiOperation({ summary: 'Submit VAT return to HMRC' })
  submitVatReturn(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request) {
    return this.svc.submitVatReturn(id, agencyId, userId, req);
  }

  @Get('vat-returns')
  getVatReturns(@AgencyId() agencyId: string, @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number, @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit: number) {
    return this.svc.getVatReturns(agencyId, page, limit);
  }

  @Get('vat-returns/:id')
  getVatReturn(@Param('id', ParseUUIDPipe) id: string) {
    return this.svc.getVatReturn(id);
  }

  @Get('income-tax')
  getIncomeTax(@AgencyId() agencyId: string, @Query('userId') userId?: string) {
    return this.svc.getIncomeTaxEstimates(agencyId, userId);
  }

  @Post('income-tax')
  @Roles('admin', 'super_admin')
  createIncomeTax(@Body() dto: CreateIncomeTaxEstimateDto) {
    return this.svc.createIncomeTaxEstimate(dto);
  }

  @Get('submissions')
  getSubmissions(@AgencyId() agencyId: string, @Query('returnType') returnType?: string) {
    return this.svc.getSubmissionHistory(agencyId, returnType);
  }

  @Get('dashboard')
  getDashboard(@AgencyId() agencyId: string) {
    return this.svc.getMtdDashboard(agencyId);
  }

  // ── HMRC Connection ──────────────────────────────────────

  @Get('hmrc/status')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Check HMRC connection status' })
  async getHmrcStatus(@AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request) {
    return this.svc.checkHmrcConnection(agencyId, userId, req);
  }

  // ── VAT MTD ──────────────────────────────────────────────

  @Get('hmrc/vat/obligations/:vrn')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Retrieve VAT obligations from HMRC' })
  async getVatObligations(@Param('vrn') vrn: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request, @Query('status') status?: string, @Query('from') from?: string, @Query('to') to?: string) {
    return this.svc.retrieveVatObligations(vrn, agencyId, userId, req, status, from, to);
  }

  @Get('hmrc/vat/return/:vrn/:periodKey')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'View a submitted VAT return from HMRC' })
  async getViewVatReturn(@Param('vrn') vrn: string, @Param('periodKey') periodKey: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request) {
    return this.svc.viewVatReturn(vrn, periodKey, agencyId, userId, req);
  }

  @Get('hmrc/vat/liabilities/:vrn')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Retrieve VAT liabilities from HMRC' })
  async getVatLiabilities(@Param('vrn') vrn: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request, @Query('from') from: string, @Query('to') to: string) {
    return this.svc.retrieveVatLiabilities(vrn, agencyId, userId, req, from, to);
  }

  @Get('hmrc/vat/payments/:vrn')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Retrieve VAT payments from HMRC' })
  async getVatPayments(@Param('vrn') vrn: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request, @Query('from') from: string, @Query('to') to: string) {
    return this.svc.retrieveVatPayments(vrn, agencyId, userId, req, from, to);
  }

  @Get('hmrc/vat/penalties/:vrn')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Retrieve VAT penalties from HMRC' })
  async getVatPenalties(@Param('vrn') vrn: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request) {
    return this.svc.retrieveVatPenalties(vrn, agencyId, userId, req);
  }

  @Get('hmrc/vat/customer-info/:vrn')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Retrieve VAT customer information from HMRC' })
  async getVatCustomerInfo(@Param('vrn') vrn: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request) {
    return this.svc.retrieveVatCustomerInformation(vrn, agencyId, userId, req);
  }

  // ── VAT Lookup (application-restricted) ───────────────────

  @Get('hmrc/vat/lookup/:vrn')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Check a UK VAT number (application-restricted)' })
  async checkVatNumber(@Param('vrn') vrn: string) {
    return this.svc.checkVatNumber(vrn);
  }

  @Get('hmrc/vat/lookup/:vrn/:checkDate')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Check a UK VAT number with date (application-restricted)' })
  async checkVatNumberWithDate(@Param('vrn') vrn: string, @Param('checkDate') checkDate: string) {
    return this.svc.checkVatNumberWithDate(vrn, checkDate);
  }

  // ── Business Details ─────────────────────────────────────

  @Get('hmrc/businesses/:nino')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'List businesses linked to a NINO' })
  async listBusinesses(@Param('nino') nino: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request) {
    return this.svc.listBusinesses(nino, agencyId, userId, req);
  }

  @Get('hmrc/businesses/:nino/:businessId')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Get business details' })
  async getBusinessDetails(@Param('nino') nino: string, @Param('businessId') businessId: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request) {
    return this.svc.getBusinessDetails(nino, businessId, agencyId, userId, req);
  }

  // ── Self-Employment Business ─────────────────────────────

  @Get('hmrc/self-employment/:nino/:businessId/periods')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Get self-employment periodic summaries' })
  async getSelfEmploymentPeriods(@Param('nino') nino: string, @Param('businessId') businessId: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request, @Query('from') from?: string, @Query('to') to?: string) {
    return this.svc.getSelfEmploymentPeriodicSummaries(nino, businessId, agencyId, userId, req, from, to);
  }

  @Post('hmrc/self-employment/:nino/:businessId/period/:periodStart/:periodEnd')
  @Roles('admin', 'super_admin', 'accountant')
  @ApiOperation({ summary: 'Submit self-employment periodic summary' })
  async submitSelfEmploymentPeriod(@Param('nino') nino: string, @Param('businessId') businessId: string, @Param('periodStart') periodStart: string, @Param('periodEnd') periodEnd: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request, @Body() body: Record<string, unknown>) {
    return this.svc.submitSelfEmploymentPeriodicSummary(nino, businessId, periodStart, periodEnd, agencyId, userId, req, body);
  }

  @Get('hmrc/self-employment/:nino/:businessId/annual/:taxYear')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Get self-employment annual summary' })
  async getSelfEmploymentAnnual(@Param('nino') nino: string, @Param('businessId') businessId: string, @Param('taxYear') taxYear: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request) {
    return this.svc.getSelfEmploymentAnnualSummary(nino, businessId, taxYear, agencyId, userId, req);
  }

  @Put('hmrc/self-employment/:nino/:businessId/annual/:taxYear')
  @Roles('admin', 'super_admin', 'accountant')
  @ApiOperation({ summary: 'Submit self-employment annual summary' })
  async submitSelfEmploymentAnnual(@Param('nino') nino: string, @Param('businessId') businessId: string, @Param('taxYear') taxYear: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request, @Body() body: Record<string, unknown>) {
    return this.svc.submitSelfEmploymentAnnualSummary(nino, businessId, taxYear, agencyId, userId, req, body);
  }

  // ── Property Business ────────────────────────────────────

  @Get('hmrc/property/uk/:nino')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'List UK property businesses' })
  async listUkProperty(@Param('nino') nino: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request) {
    return this.svc.listUkPropertyBusinesses(nino, agencyId, userId, req);
  }

  @Get('hmrc/property/uk/:nino/:businessId/periods')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Get UK property periodic summaries' })
  async getUkPropertyPeriods(@Param('nino') nino: string, @Param('businessId') businessId: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request, @Query('from') from?: string, @Query('to') to?: string) {
    return this.svc.getUkPropertyPeriodicSummaries(nino, businessId, agencyId, userId, req, from, to);
  }

  @Post('hmrc/property/uk/:nino/:businessId/period/:periodStart/:periodEnd')
  @Roles('admin', 'super_admin', 'accountant')
  @ApiOperation({ summary: 'Submit UK property periodic summary' })
  async submitUkPropertyPeriod(@Param('nino') nino: string, @Param('businessId') businessId: string, @Param('periodStart') periodStart: string, @Param('periodEnd') periodEnd: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request, @Body() body: Record<string, unknown>) {
    return this.svc.submitUkPropertyPeriodicSummary(nino, businessId, periodStart, periodEnd, agencyId, userId, req, body);
  }

  @Get('hmrc/property/uk/:nino/:businessId/annual/:taxYear')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Get UK property annual summary' })
  async getUkPropertyAnnual(@Param('nino') nino: string, @Param('businessId') businessId: string, @Param('taxYear') taxYear: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request) {
    return this.svc.getUkPropertyAnnualSummary(nino, businessId, taxYear, agencyId, userId, req);
  }

  @Put('hmrc/property/uk/:nino/:businessId/annual/:taxYear')
  @Roles('admin', 'super_admin', 'accountant')
  @ApiOperation({ summary: 'Submit UK property annual summary' })
  async submitUkPropertyAnnual(@Param('nino') nino: string, @Param('businessId') businessId: string, @Param('taxYear') taxYear: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request, @Body() body: Record<string, unknown>) {
    return this.svc.submitUkPropertyAnnualSummary(nino, businessId, taxYear, agencyId, userId, req, body);
  }

  @Get('hmrc/property/foreign/:nino')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'List foreign property businesses' })
  async listForeignProperty(@Param('nino') nino: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request) {
    return this.svc.listForeignPropertyBusinesses(nino, agencyId, userId, req);
  }

  @Post('hmrc/property/foreign/:nino/:businessId/period/:periodStart/:periodEnd')
  @Roles('admin', 'super_admin', 'accountant')
  @ApiOperation({ summary: 'Submit foreign property periodic summary' })
  async submitForeignPropertyPeriod(@Param('nino') nino: string, @Param('businessId') businessId: string, @Param('periodStart') periodStart: string, @Param('periodEnd') periodEnd: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request, @Body() body: Record<string, unknown>) {
    return this.svc.submitForeignPropertyPeriodicSummary(nino, businessId, periodStart, periodEnd, agencyId, userId, req, body);
  }

  // ── Obligations ──────────────────────────────────────────

  @Get('hmrc/obligations/:nino/:businessId')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Retrieve business income source obligations' })
  async getObligations(@Param('nino') nino: string, @Param('businessId') businessId: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request, @Query('from') from?: string, @Query('to') to?: string) {
    return this.svc.retrieveObligations(nino, agencyId, userId, req, businessId, from, to);
  }

  @Get('hmrc/obligations/end-of-period/:nino')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Get end-of-period statement obligations' })
  async getEndOfPeriodObligations(@Param('nino') nino: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request, @Query('from') from?: string, @Query('to') to?: string) {
    return this.svc.getEndOfPeriodStatementObligations(nino, agencyId, userId, req, from, to);
  }

  @Post('hmrc/obligations/end-of-period/:nino/:businessId')
  @Roles('admin', 'super_admin', 'accountant')
  @ApiOperation({ summary: 'Submit end-of-period statement' })
  async submitEndOfPeriodStatement(@Param('nino') nino: string, @Param('businessId') businessId: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request, @Body() body: Record<string, unknown>) {
    return this.svc.submitEndOfPeriodStatement(nino, businessId, agencyId, userId, req, body);
  }

  @Get('hmrc/obligations/final-declaration/:nino/:taxYear')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Get final declaration obligations' })
  async getFinalDeclarationObligations(@Param('nino') nino: string, @Param('taxYear') taxYear: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request) {
    return this.svc.getFinalDeclarationObligations(nino, taxYear, agencyId, userId, req);
  }

  @Put('hmrc/obligations/final-declaration/:nino/:taxYear')
  @Roles('admin', 'super_admin', 'accountant')
  @ApiOperation({ summary: 'Submit final declaration' })
  async submitFinalDeclaration(@Param('nino') nino: string, @Param('taxYear') taxYear: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request, @Body() body: Record<string, unknown>) {
    return this.svc.submitFinalDeclaration(nino, taxYear, agencyId, userId, req, body);
  }

  // ── Calculations ─────────────────────────────────────────

  @Post('hmrc/calculation/:nino/:taxYear')
  @Roles('admin', 'super_admin', 'accountant')
  @ApiOperation({ summary: 'Trigger a self-assessment tax calculation' })
  async triggerCalculation(@Param('nino') nino: string, @Param('taxYear') taxYear: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request) {
    return this.svc.triggerCalculation(nino, taxYear, agencyId, userId, req);
  }

  @Get('hmrc/calculations/:nino/:taxYear')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'List self-assessment calculations' })
  async listCalculations(@Param('nino') nino: string, @Param('taxYear') taxYear: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request) {
    return this.svc.listCalculations(nino, taxYear, agencyId, userId, req);
  }

  @Get('hmrc/calculation/:nino/:taxYear/:calculationId')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Retrieve a specific self-assessment calculation' })
  async getCalculation(@Param('nino') nino: string, @Param('taxYear') taxYear: string, @Param('calculationId') calculationId: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request) {
    return this.svc.getCalculation(nino, taxYear, calculationId, agencyId, userId, req);
  }

  // ── Income Sources ───────────────────────────────────────

  @Get('hmrc/income/employments/:nino')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Get employment income' })
  async getEmploymentIncome(@Param('nino') nino: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request, @Query('taxYear') taxYear?: string) {
    return this.svc.getEmploymentIncome(nino, agencyId, userId, req, taxYear);
  }

  @Get('hmrc/income/self-employments/:nino')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Get self-employment income' })
  async getSelfEmploymentIncome(@Param('nino') nino: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request, @Query('taxYear') taxYear?: string) {
    return this.svc.getSelfEmploymentIncome(nino, agencyId, userId, req, taxYear);
  }

  @Get('hmrc/income/properties/:nino')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Get property income' })
  async getPropertyIncome(@Param('nino') nino: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request, @Query('taxYear') taxYear?: string) {
    return this.svc.getPropertyIncome(nino, agencyId, userId, req, taxYear);
  }

  // ── Individual Details ───────────────────────────────────

  @Get('hmrc/individual/:nino')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Get individual details (name, address, UTR)' })
  async getIndividualDetails(@Param('nino') nino: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request) {
    return this.svc.getIndividualDetails(nino, agencyId, userId, req);
  }

  // ── Losses ───────────────────────────────────────────────

  @Get('hmrc/losses/:nino')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'List losses' })
  async listLosses(@Param('nino') nino: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request, @Query('lossType') lossType?: string) {
    return this.svc.listLosses(nino, agencyId, userId, req, lossType);
  }

  @Get('hmrc/losses/:nino/:lossId')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Get loss details' })
  async getLossDetails(@Param('nino') nino: string, @Param('lossId') lossId: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request) {
    return this.svc.getLossDetails(nino, lossId, agencyId, userId, req);
  }

  @Post('hmrc/losses/:nino/carry-forward/:lossType/:taxYear')
  @Roles('admin', 'super_admin', 'accountant')
  @ApiOperation({ summary: 'Carry forward a loss' })
  async carryForwardLoss(@Param('nino') nino: string, @Param('lossType') lossType: string, @Param('taxYear') taxYear: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request, @Body() body: Record<string, unknown>) {
    return this.svc.carryForwardLoss(nino, lossType, taxYear, agencyId, userId, req, body);
  }

  @Put('hmrc/losses/:nino/:lossId')
  @Roles('admin', 'super_admin', 'accountant')
  @ApiOperation({ summary: 'Update loss amount' })
  async updateLossAmount(@Param('nino') nino: string, @Param('lossId') lossId: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request, @Body() body: { amount: number }) {
    return this.svc.updateLossAmount(nino, lossId, agencyId, userId, req, body);
  }

  @Delete('hmrc/losses/:nino/:lossId')
  @Roles('admin', 'super_admin', 'accountant')
  @ApiOperation({ summary: 'Delete a loss' })
  async deleteLoss(@Param('nino') nino: string, @Param('lossId') lossId: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request) {
    return this.svc.deleteLoss(nino, lossId, agencyId, userId, req);
  }

  @Get('hmrc/losses/:nino/brought-forward')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Get brought forward losses' })
  async getBroughtForwardLosses(@Param('nino') nino: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request) {
    return this.svc.getBroughtForwardLosses(nino, agencyId, userId, req);
  }

  @Post('hmrc/losses/:nino/:lossId/use/:taxYear')
  @Roles('admin', 'super_admin', 'accountant')
  @ApiOperation({ summary: 'Use a brought forward loss' })
  async useBroughtForwardLoss(@Param('nino') nino: string, @Param('lossId') lossId: string, @Param('taxYear') taxYear: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request, @Body() body: Record<string, unknown>) {
    return this.svc.useBroughtForwardLoss(nino, lossId, taxYear, agencyId, userId, req, body);
  }

  @Post('hmrc/losses/:nino/:lossType')
  @Roles('admin', 'super_admin', 'accountant')
  @ApiOperation({ summary: 'Create a loss' })
  async createLoss(@Param('nino') nino: string, @Param('lossType') lossType: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request, @Body() body: Record<string, unknown>) {
    return this.svc.createLoss(nino, lossType, agencyId, userId, req, body);
  }

  // ── Agent Authorisation ──────────────────────────────────

  @Post('hmrc/agent/authorise')
  @Roles('admin', 'super_admin', 'agent')
  @ApiOperation({ summary: 'Create an agent authorisation request' })
  async createAgentAuth(@AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request, @Body() body: { service: 'mtd-vat' | 'mtd-it'; clientIdentifier?: string }) {
    return this.svc.createAgentAuthRequest(agencyId, userId, req, body);
  }

  @Get('hmrc/agent/status/:authorisationId')
  @Roles('admin', 'super_admin', 'agent')
  @ApiOperation({ summary: 'Check agent authorisation status' })
  async getAgentAuthStatus(@Param('authorisationId') authorisationId: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request) {
    return this.svc.checkAgentAuthStatus(agencyId, userId, req, authorisationId);
  }

  @Post('hmrc/agent/cancel/:authorisationId')
  @Roles('admin', 'super_admin', 'agent')
  @ApiOperation({ summary: 'Cancel an agent authorisation request' })
  async cancelAgentAuth(@Param('authorisationId') authorisationId: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request) {
    return this.svc.cancelAgentAuthRequest(agencyId, userId, req, authorisationId);
  }

  // ── Self Assessment Accounts ─────────────────────────────

  @Get('hmrc/accounts/:nino')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Retrieve self-assessment accounts (liability breakdown)' })
  async getSaAccounts(@Param('nino') nino: string, @AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request) {
    return this.svc.getSelfAssessmentAccounts(nino, agencyId, userId, req);
  }

  // ── Fraud Prevention Headers ─────────────────────────────

  @Get('hmrc/fraud-headers/validate')
  @Roles('admin', 'super_admin')
  @ApiOperation({ summary: 'Validate fraud prevention headers against HMRC validator' })
  async validateFraudHeaders(@AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request) {
    return this.svc.validateFraudHeaders(req, userId);
  }

  @Get('hmrc/fraud-headers/sample')
  @Roles('admin', 'super_admin')
  @ApiOperation({ summary: 'Get sample fraud prevention headers for current request' })
  async getSampleFraudHeaders(@AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Req() req: Request) {
    return this.svc.getSampleFraudHeaders(req, userId);
  }

  // ── Digital Record-Keeping ──────────────────────────────

  @Post('digital-records')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Create a digital record (income or expense)' })
  async createDigitalRecord(
    @AgencyId() agencyId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: Record<string, unknown>,
  ) {
    return this.digitalRecords.create({ ...dto, transactionDate: dto.transactionDate || dto.date, agencyId, userId } as any);
  }

  @Get('digital-records/:taxYear')
  @ApiOperation({ summary: 'List digital records for a tax year' })
  async listDigitalRecords(
    @AgencyId() agencyId: string,
    @Param('taxYear') taxYear: string,
    @Query('recordType') recordType?: string,
    @Query('quarter') quarter?: string,
    @Query('category') category?: string,
    @Query('propertyId') propertyId?: string,
    @Query('businessId') businessId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.digitalRecords.list(agencyId, taxYear, {
      recordType, quarter, category, propertyId, businessId, from, to,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 50,
    });
  }

  @Get('digital-records/summary/:taxYear')
  @ApiOperation({ summary: 'Get digital record summary for a tax year' })
  async getDigitalRecordSummary(
    @AgencyId() agencyId: string,
    @Param('taxYear') taxYear: string,
    @Query('quarter') quarter?: string,
  ) {
    return this.digitalRecords.getSummary(agencyId, taxYear, quarter);
  }

  @Get('digital-records/quarterly/:taxYear')
  @ApiOperation({ summary: 'Get quarterly totals for digital records' })
  async getQuarterlyTotals(
    @AgencyId() agencyId: string,
    @Param('taxYear') taxYear: string,
  ) {
    return this.digitalRecords.getQuarterlyTotals(agencyId, taxYear);
  }

  @Get('digital-records/categories/:taxYear')
  @ApiOperation({ summary: 'Get category breakdown for digital records' })
  async getCategoryBreakdown(
    @AgencyId() agencyId: string,
    @Param('taxYear') taxYear: string,
    @Query('quarter') quarter?: string,
  ) {
    return this.digitalRecords.getCategoryBreakdown(agencyId, taxYear, quarter);
  }

  @Put('digital-records/:id')
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiOperation({ summary: 'Update a digital record' })
  async updateDigitalRecord(
    @AgencyId() agencyId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: Record<string, unknown>,
  ) {
    return this.digitalRecords.update(agencyId, id, dto as any);
  }

  @Post('digital-records/:id/exclude')
  @Roles('admin', 'super_admin', 'accountant')
  @ApiOperation({ summary: 'Exclude a digital record from MTD submissions' })
  async excludeDigitalRecord(
    @AgencyId() agencyId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body('reason') reason: string,
  ) {
    return this.digitalRecords.exclude(agencyId, id, reason);
  }

  @Post('digital-records/:id/include')
  @Roles('admin', 'super_admin', 'accountant')
  @ApiOperation({ summary: 'Include a previously excluded digital record' })
  async includeDigitalRecord(
    @AgencyId() agencyId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.digitalRecords.include(agencyId, id);
  }

  @Delete('digital-records/:id')
  @Roles('admin', 'super_admin')
  @ApiOperation({ summary: 'Delete a digital record' })
  async deleteDigitalRecord(
    @AgencyId() agencyId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.digitalRecords.delete(agencyId, id);
    return { deleted: true };
  }

  // ── Quarterly Deadlines ────────────────────────────────

  @Get('deadlines')
  @ApiOperation({ summary: 'Get quarterly deadlines' })
  async getDeadlines(
    @AgencyId() agencyId: string,
    @Query('taxYear') taxYear?: string,
  ) {
    return this.scheduler.getDeadlines(agencyId, taxYear);
  }

  @Post('deadlines/ensure/:taxYear')
  @Roles('admin', 'super_admin')
  @ApiOperation({ summary: 'Ensure quarterly deadlines exist for a tax year' })
  async ensureDeadlines(
    @AgencyId() agencyId: string,
    @Param('taxYear') taxYear: string,
  ) {
    return this.scheduler.ensureDeadlinesExist(agencyId, taxYear);
  }

  @Get('deadlines/upcoming')
  @ApiOperation({ summary: 'Get upcoming deadlines within N days' })
  async getUpcomingDeadlines(
    @AgencyId() agencyId: string,
    @Query('days') days?: string,
  ) {
    return this.scheduler.getUpcomingDeadlines(agencyId, days ? parseInt(days, 10) : 30);
  }

  @Get('deadlines/stats')
  @ApiOperation({ summary: 'Get deadline statistics' })
  async getDeadlineStats(@AgencyId() agencyId: string) {
    return this.scheduler.getDeadlineStats(agencyId);
  }

  @Put('deadlines/:id/status')
  @Roles('admin', 'super_admin', 'accountant')
  @ApiOperation({ summary: 'Update deadline status' })
  async updateDeadlineStatus(
    @AgencyId() agencyId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body('status') status: string,
    @Body('submissionId') submissionId?: string,
  ) {
    return this.scheduler.updateStatus(agencyId, id, status, submissionId);
  }
}
