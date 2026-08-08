import {
  Controller, Get, Post, Patch, Param, Body, UseGuards, Query,
} from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { RentReviewsService } from './rent-reviews.service';
import { CreateRentReviewDto } from './dto/create-rent-review.dto';
import { ProposeIncreaseDto } from './dto/propose-increase.dto';
import { RespondToProposalDto } from './dto/respond-to-proposal.dto';
import { ServeSection13NoticeDto, ServeCounterNoticeDto } from './dto/serve-notice.dto';
import { CompleteReviewDto } from './dto/complete-review.dto';

@Controller('rent-reviews')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RentReviewsController {
  constructor(private readonly svc: RentReviewsService) {}

  @Post()
  @Roles('agent','property_manager','admin','super_admin')
  initiateReview(@Body() dto: CreateRentReviewDto) {
    return this.svc.initiateReview(dto);
  }

  @Get('property/:propertyId')
  getReviewsByProperty(@Param('propertyId') propertyId: string) {
    return this.svc.getReviewsByProperty(propertyId);
  }

  @Get('tenancy/:tenancyId')
  getReviewsByTenancy(@Param('tenancyId') tenancyId: string) {
    return this.svc.getReviewsByTenancy(tenancyId);
  }

  @Get('upcoming/:agencyId')
  getUpcomingReviews(@Param('agencyId') agencyId: string) {
    return this.svc.getUpcomingReviews(agencyId);
  }

  @Get('stats')
  getStats(@Query('agencyId') agencyId: string, @AgencyId() fallbackAgencyId: string) {
    return this.svc.getStats(agencyId ?? fallbackAgencyId);
  }

  @Get()
  getReviews(
    @Query('agencyId') agencyId: string,
    @AgencyId() fallbackAgencyId: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.svc.getReviews(
      agencyId ?? fallbackAgencyId,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 50,
      status,
    );
  }

  @Get(':id')
  getReview(@Param('id') id: string) {
    return this.svc.getReviewById(id);
  }

  @Get(':id/eligibility')
  checkEligibility(@Query('tenancyId') tenancyId: string) {
    return this.svc.checkReviewEligibility(tenancyId);
  }

  @Get(':id/market-estimate')
  getMarketEstimate(@Query('propertyId') propertyId: string) {
    return this.svc.getMarketRentEstimate(propertyId);
  }

  @Patch(':id/propose')
  @Roles('agent','property_manager','admin','super_admin')
  proposeIncrease(@Param('id') id: string, @Body() dto: ProposeIncreaseDto) {
    return this.svc.proposeIncrease(id, dto);
  }

  @Patch(':id/respond')
  @Roles('agent','property_manager','admin','super_admin')
  respondToProposal(@Param('id') id: string, @Body() dto: RespondToProposalDto) {
    return this.svc.respondToProposal(id, dto);
  }

  @Post(':id/notice/section-13')
  @Roles('agent','property_manager','admin','super_admin')
  serveSection13(@Param('id') id: string, @Body() dto: ServeSection13NoticeDto) {
    return this.svc.serveSection13Notice(id, dto);
  }

  @Post(':id/notice/counter')
  @Roles('agent','property_manager','admin','super_admin')
  serveCounterNotice(@Param('id') id: string, @Body() dto: ServeCounterNoticeDto) {
    return this.svc.serveSection13CounterNotice(id, dto);
  }

  @Post(':id/refer-ttar')
  @Roles('agent','property_manager','admin','super_admin')
  referToTtar(@Param('id') id: string, @Body('reason') reason?: string) {
    return this.svc.referToTtar(id, reason);
  }

  @Patch(':id/complete')
  @Roles('agent','property_manager','admin','super_admin')
  completeReview(@Param('id') id: string, @Body() dto: CompleteReviewDto) {
    return this.svc.completeReview(id, dto);
  }

  @Get(':id/report')
  generateReport(@Param('id') id: string) {
    return this.svc.generateRentReviewReport(id);
  }

  @Get(':id/history')
  getAuditTrail(@Param('id') id: string) {
    return this.svc.getAuditTrail(id);
  }
}
