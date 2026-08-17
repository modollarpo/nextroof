import {
  Controller, Get, Post, Body, Param, Query, UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/decorators';
import { ApiTags, ApiOperation, ApiQuery, ApiBearerAuth, ApiBody } from '@nestjs/swagger';
import { VerificationService } from './verification.service';

@ApiTags('Verification')
@ApiBearerAuth()
@Controller('verification')
@UseGuards(JwtAuthGuard, RolesGuard)
export class VerificationController {
  constructor(private readonly svc: VerificationService) {}

  // ─────────────────────────────────────────────────────────────────
  // ESTATE AGENT  (AML + Professional Membership + Identity)
  // ─────────────────────────────────────────────────────────────────

  @Get('aml/:agentId')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Check AML requirements for an estate agent' })
  @ApiQuery({ name: 'country', required: false, schema: { default: 'GB' } })
  verifyAML(
    @Param('agentId') agentId: string,
    @Query('country') country: string = 'GB',
  ) {
    return this.svc.verifyAML(agentId, country);
  }

  @Get('professional/:agentId')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Check professional membership bodies for an estate agent' })
  @ApiQuery({ name: 'country', required: false, schema: { default: 'GB' } })
  verifyProfessional(
    @Param('agentId') agentId: string,
    @Query('country') country: string = 'GB',
  ) {
    return this.svc.verifyProfessionalMembership(agentId, country);
  }

  @Post('identity/agent/:agentId')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Submit ID documents + optional selfie for AI identity verification (Estate Agent)',
    description:
      'Uses Azure Document Intelligence + Face API v1.2 (≥ 0.90 face confidence for agents). ' +
      'Selfie URL is used only for biometric matching and is NEVER persisted (GDPR).',
  })
  @ApiBody({
    schema: {
      properties: {
        documents: {
          type: 'array',
          items: { properties: { type: { type: 'string' }, url: { type: 'string' } } },
        },
        selfieUrl: { type: 'string', description: 'Temporary public URL for face match (not stored)' },
      },
    },
  })
  verifyAgentIdentity(
    @Param('agentId') agentId: string,
    @Body() body: { documents: { type: string; url: string }[]; selfieUrl?: string },
  ) {
    return this.svc.verifyIdentity(agentId, body.documents, body.selfieUrl);
  }

  @Get('trust-score/:agentId')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Get composite trust score for an estate agent' })
  getTrustScore(@Param('agentId') agentId: string) {
    return this.svc.calculateTrustScore(agentId);
  }

  // ─────────────────────────────────────────────────────────────────
  // CONTRACTOR  (Insurance + Identity)
  // ─────────────────────────────────────────────────────────────────

  @Get('contractor/:partnerId')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Verify contractor credentials (insurance + status)' })
  verifyContractor(@Param('partnerId') partnerId: string) {
    return this.svc.verifyPartner(partnerId, 'contractor');
  }

  @Post('identity/contractor/:contractorId')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Submit ID documents + optional selfie for AI identity verification (Contractor)',
    description: 'Uses Azure Document Intelligence + Face API v1.2 (≥ 0.85 face confidence for contractors).',
  })
  verifyContractorIdentity(
    @Param('contractorId') contractorId: string,
    @Body() body: { documents: { type: string; url: string }[]; selfieUrl?: string },
  ) {
    return this.svc.verifyContractorIdentity(contractorId, body.documents, body.selfieUrl);
  }

  // ─────────────────────────────────────────────────────────────────
  // INVESTOR / BUYER  (KYC for financial actors)
  // ─────────────────────────────────────────────────────────────────

  @Post('identity/investor/:investorId')
  @Roles('agent', 'property_manager', 'admin', 'super_admin', 'investor')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Submit ID documents + optional selfie for KYC (Investor / Buyer)',
    description:
      'Uses Azure Document Intelligence + Face API v1.2 (≥ 0.90 face confidence for investors). ' +
      'Required before submitting an offer or accessing financial projections.',
  })
  verifyInvestor(
    @Param('investorId') investorId: string,
    @Body() body: { documents: { type: string; url: string }[]; selfieUrl?: string },
  ) {
    return this.svc.verifyInvestor(investorId, body.documents, body.selfieUrl);
  }

  @Get('identity/status/:userId')
  @Roles('agent', 'property_manager', 'admin', 'super_admin', 'landlord', 'investor')
  @ApiOperation({ summary: 'Get the latest KYC verification status for a user' })
  getVerificationStatus(@Param('userId') userId: string) {
    return this.svc.getVerificationStatus(userId);
  }

  // ─────────────────────────────────────────────────────────────────
  // PARTNER (generic — landlord referral partners, mortgage brokers, etc.)
  // ─────────────────────────────────────────────────────────────────

  @Get('partner/:partnerId')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Verify a partner (generic — insurer, surveyor, broker, etc.)' })
  @ApiQuery({ name: 'type', required: true })
  verifyPartner(
    @Param('partnerId') partnerId: string,
    @Query('type') type: string,
  ) {
    return this.svc.verifyPartner(partnerId, type);
  }
}
