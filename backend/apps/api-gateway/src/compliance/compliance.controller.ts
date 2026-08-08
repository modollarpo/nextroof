import {
  Controller, Get, Post, Patch, Param, Body, Query,
  UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { ComplianceService, RegionCode, ListingType } from './compliance.service';

@Controller('compliance')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ComplianceController {
  constructor(private readonly compliance: ComplianceService) {}

  // GET /compliance/summary — documents grouped by status
  @Get('summary')
  @Roles('agent','property_manager','admin','super_admin','landlord')
  getSummary(@AgencyId() aid: string, @Query('listingType') listingType: ListingType = 'rental') {
    return this.compliance.getAgencySummary(aid, listingType);
  }

  // GET /compliance/regions — summary of all region requirements
  @Get('regions')
  getRegionSummaries() {
    return this.compliance.getAllRegionSummaries();
  }

  // GET /compliance/regions/:region?listingType=rental
  @Get('regions/:region')
  getRequirements(
    @Param('region') region: string,
    @Query('listingType') listingType: ListingType = 'rental',
  ) {
    return this.compliance.getRequirements(region.toUpperCase() as RegionCode, listingType);
  }

  // GET /compliance/regions/:region/taxes?value=500000&currency=GBP
  @Get('regions/:region/taxes')
  calculateTaxes(
    @Param('region') region: string,
    @Query('value') value: string,
    @Query('currency') currency: string,
    @Query('nonResident') nonResident?: string,
  ) {
    return this.compliance.calculateAllTaxes(
      region.toUpperCase() as RegionCode,
      parseFloat(value),
      currency ?? 'GBP',
      nonResident === 'true',
    );
  }

  // GET /compliance/properties/:propertyId/status?listingType=sale
  @Get('properties/:propertyId/status')
  getStatus(
    @Param('propertyId') propertyId: string,
    @Query('listingType') listingType: ListingType = 'rental',
  ) {
    return this.compliance.getComplianceStatus(propertyId, listingType);
  }

  // POST /compliance/properties/:propertyId/documents
  @Post('properties/:propertyId/documents')
  @Roles('agent','property_manager','admin','super_admin')
  uploadDocument(
    @Param('propertyId') propertyId: string,
    @Body() body: { documentKey: string; fileUrl: string; issuedDate?: string; expiryDate?: string },
    @CurrentUser() user: any,
  ) {
    return this.compliance.uploadDocument(
      propertyId, body.documentKey, body.fileUrl,
      { issuedDate: body.issuedDate, expiryDate: body.expiryDate },
      user.sub,
    );
  }

  // PATCH /compliance/documents/:documentId/verify — admin/compliance officer only
  @Patch('documents/:documentId/verify')
  @Roles('admin', 'super_admin', 'compliance_officer')
  @HttpCode(HttpStatus.OK)
  verifyDocument(
    @Param('documentId') documentId: string,
    @Body() body: { approved: boolean; rejectionReason?: string },
    @CurrentUser() user: any,
  ) {
    return this.compliance.verifyDocument(documentId, user.sub, body.approved, body.rejectionReason);
  }

  // POST /compliance/properties/:propertyId/enforce — called before publishing
  @Post('properties/:propertyId/enforce')
  @Roles('agent','property_manager','admin','super_admin')
  @HttpCode(HttpStatus.OK)
  async enforce(
    @Param('propertyId') propertyId: string,
    @Query('listingType') listingType: ListingType = 'rental',
  ) {
    await this.compliance.enforceListing(propertyId, listingType);
    return { canList: true };
  }
}
