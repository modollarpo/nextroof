import { Controller, Get, Post, Body, Param, Query, UseGuards, ParseUUIDPipe, DefaultValuePipe, ParseIntPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { RootPolicyholderService } from './services/root-policyholder.service';
import { RootQuoteService } from './services/root-quote.service';
import { RootPolicyService } from './services/root-policy.service';
import { RootClaimService } from './services/root-claim.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CreateQuoteDto, CreatePolicyholderDto, IssuePolicyDto, CreateClaimDto, CancelPolicyDto } from './dto/root-insurance.dto';

@ApiTags('Insurance') @ApiBearerAuth()
@Controller('insurance') @UseGuards(JwtAuthGuard, RolesGuard)
export class RootInsuranceController {
  constructor(
    private readonly policyholderSvc: RootPolicyholderService,
    private readonly quoteSvc: RootQuoteService,
    private readonly policySvc: RootPolicyService,
    private readonly claimSvc: RootClaimService,
  ) {}

  // ── Quotes ──────────────────────────────────────────────

  @Post('quote')
  @Roles('admin', 'super_admin')
  @ApiOperation({ summary: 'Generate insurance quotes from Root Platform' })
  createQuote(@AgencyId() agencyId: string, @CurrentUser('sub') userId: string, @Body() dto: CreateQuoteDto) {
    return this.quoteSvc.create(agencyId, dto);
  }

  @Get('quotes')
  @ApiOperation({ summary: 'List generated quotes' })
  getQuotes(
    @AgencyId() agencyId: string,
    @Query('productType') productType?: string,
  ) {
    return this.quoteSvc.findAll(agencyId, productType);
  }

  @Get('quotes/:id')
  getQuote(@Param('id', ParseUUIDPipe) id: string) {
    return this.quoteSvc.findOne(id);
  }

  // ── Policyholders ────────────────────────────────────────

  @Post('policyholders')
  @Roles('admin', 'super_admin')
  @ApiOperation({ summary: 'Create a policyholder on Root Platform' })
  createPolicyholder(
    @AgencyId() agencyId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreatePolicyholderDto,
  ) {
    return this.policyholderSvc.create(agencyId, userId, dto);
  }

  @Get('policyholders')
  @ApiOperation({ summary: 'List policyholders' })
  getPolicyholders(@AgencyId() agencyId: string) {
    return this.policyholderSvc.findAll(agencyId);
  }

  @Get('policyholders/:id')
  getPolicyholder(@Param('id', ParseUUIDPipe) id: string) {
    return this.policyholderSvc.findOne(id);
  }

  // ── Policies ─────────────────────────────────────────────

  @Post('policies/issue')
  @Roles('admin', 'super_admin')
  @ApiOperation({ summary: 'Issue an insurance policy from a quote + policyholder' })
  issuePolicy(
    @AgencyId() agencyId: string,
    @Body() dto: IssuePolicyDto,
  ) {
    return this.policySvc.issue(agencyId, dto);
  }

  @Get('policies')
  @ApiOperation({ summary: 'List insurance policies' })
  getPolicies(
    @AgencyId() agencyId: string,
    @Query('status') status?: string,
    @Query('productType') productType?: string,
  ) {
    return this.policySvc.findAll(agencyId, status, productType);
  }

  @Get('policies/:id')
  getPolicy(@Param('id', ParseUUIDPipe) id: string) {
    return this.policySvc.findOne(id);
  }

  @Post('policies/:id/cancel')
  @Roles('admin', 'super_admin')
  @ApiOperation({ summary: 'Cancel an insurance policy' })
  cancelPolicy(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelPolicyDto,
  ) {
    return this.policySvc.cancel(id, dto);
  }

  @Get('dashboard')
  @ApiOperation({ summary: 'Insurance dashboard summary' })
  getDashboard(@AgencyId() agencyId: string) {
    return this.policySvc.getDashboard(agencyId);
  }

  // ── Claims ───────────────────────────────────────────────

  @Post('claims')
  @Roles('admin', 'super_admin')
  @ApiOperation({ summary: 'Open an insurance claim' })
  createClaim(@AgencyId() agencyId: string, @Body() dto: CreateClaimDto) {
    return this.claimSvc.create(agencyId, dto);
  }

  @Get('claims')
  @ApiOperation({ summary: 'List insurance claims' })
  getClaims(
    @AgencyId() agencyId: string,
    @Query('status') status?: string,
  ) {
    return this.claimSvc.findAll(agencyId, status);
  }

  @Get('claims/:id')
  getClaim(@Param('id', ParseUUIDPipe) id: string) {
    return this.claimSvc.findOne(id);
  }

  @Get('claims/dashboard')
  @ApiOperation({ summary: 'Claims dashboard summary' })
  getClaimsDashboard(@AgencyId() agencyId: string) {
    return this.claimSvc.getDashboard(agencyId);
  }
}
