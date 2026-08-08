import {
  Controller, Get, Post, Param, Body, Query, HttpCode, HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { RraComplianceService } from './rra-compliance.service';
import {
  ServeSection8NoticeDto,
  ChallengeNoticeDto,
  EnrollOmbudsmanDto,
  GenerateTenantNoticeDto,
} from './dto/rra-compliance.dto';

@Controller('rra-compliance')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RraComplianceController {
  constructor(private readonly rraService: RraComplianceService) {}

  // ── Property Checks ──────────────────────────────────────

  @Post('check/:propertyId')
  @Roles('agent','property_manager','admin','super_admin')
  @HttpCode(HttpStatus.OK)
  runPropertyCheck(@Param('propertyId') propertyId: string) {
    return this.rraService.runPropertyCheck(propertyId);
  }

  @Get('report/:propertyId')
  getComplianceReport(@Param('propertyId') propertyId: string) {
    return this.rraService.generateComplianceReport(propertyId);
  }

  @Get('dashboard/:agencyId')
  getAgencyDashboard(@Param('agencyId') agencyId: string) {
    return this.rraService.getAgencyComplianceDashboard(agencyId);
  }

  @Get('non-compliant/:agencyId')
  getNonCompliantProperties(@Param('agencyId') agencyId: string) {
    return this.rraService.getNonCompliantProperties(agencyId);
  }

  @Get('notices')
  getAgencyNotices(
    @AgencyId() agencyId: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.rraService.getAgencyNotices(
      agencyId,
      status,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 50,
    );
  }

  @Post('notices')
  @Roles('agent','property_manager','admin','super_admin')
  createRraNotice(@Body() dto: ServeSection8NoticeDto) {
    return this.rraService.serveSection8Notice(dto);
  }

  @Get('stats')
  async getRraStats(@AgencyId() agencyId: string) {
    const d = await this.rraService.getAgencyComplianceDashboard(agencyId);
    return {
      total: d.totalProperties,
      compliant: d.compliant,
      nonCompliant: d.nonCompliant,
      partiallyCompliant: d.partiallyCompliant,
      pending: d.pendingReview,
      evictionNotices: d.evictionNotices,
      upcomingReviews: d.upcomingReviews,
      ombudsmanEnrolled: d.ombudsmanEnrolled,
    };
  }

  // ── Eviction Notices ──────────────────────────────────────

  @Post('section-8')
  @Roles('admin', 'super_admin', 'landlord', 'agent')
  serveSection8Notice(@Body() dto: ServeSection8NoticeDto) {
    return this.rraService.serveSection8Notice(dto);
  }

  @Post('section-8/:noticeId/challenge')
  @Roles('admin', 'super_admin', 'tenant')
  @HttpCode(HttpStatus.OK)
  challengeSection8(
    @Param('noticeId') noticeId: string,
    @Body() dto: ChallengeNoticeDto,
  ) {
    return this.rraService.challengeSection8(noticeId, dto);
  }

  @Get('evictions/:propertyId')
  getEvictionTimeline(@Param('propertyId') propertyId: string) {
    return this.rraService.getEvictionNotices(propertyId);
  }

  @Get('evictions/:noticeId/timeline')
  trackEvictionTimeline(@Param('noticeId') noticeId: string) {
    return this.rraService.trackEvictionTimeline(noticeId);
  }

  // ── Tenant Rights & Deposit ──────────────────────────────

  @Get('tenants/:tenantId/portability')
  checkPortability(@Param('tenantId') tenantId: string) {
    return this.rraService.checkPortabilityRights(tenantId);
  }

  @Get('deposit/:tenancyId/check')
  checkDepositCompliance(@Param('tenancyId') tenancyId: string) {
    return this.rraService.checkDepositCompliance(tenancyId);
  }

  @Get('right-to-rent/:tenantId')
  getRightToRent(@Param('tenantId') tenantId: string) {
    return this.rraService.getRightToRentCheck(tenantId);
  }

  // ── Ombudsman ─────────────────────────────────────────────

  @Post('ombudsman/:propertyId/enroll')
  @Roles('admin', 'super_admin', 'landlord', 'agent')
  @HttpCode(HttpStatus.OK)
  enrollOmbudsman(
    @Param('propertyId') propertyId: string,
    @Body() dto: EnrollOmbudsmanDto,
  ) {
    return this.rraService.enrollOmbudsman(propertyId, dto);
  }

  // ── Standards Checks ─────────────────────────────────────

  @Get('standards/dhs/:propertyId')
  checkDecentHomes(@Param('propertyId') propertyId: string) {
    return this.rraService.checkDecentHomesStandard(propertyId);
  }

  @Get('standards/awaabs/:propertyId')
  checkAwaabsLaw(@Param('propertyId') propertyId: string) {
    return this.rraService.checkAwaabsLaw(propertyId);
  }

  // ── Documents ─────────────────────────────────────────────

  @Post('documents/tenant-notice')
  @Roles('agent','property_manager','admin','super_admin')
  @HttpCode(HttpStatus.OK)
  generateTenantNotice(@Body() dto: GenerateTenantNoticeDto) {
    return this.rraService.generateTenantNoticeDocument(dto.tenantId, dto);
  }
}
