import { Controller, Get, Post, Delete, Put, Param, Query, Body, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { InsuranceMarketplaceService } from './insurance-marketplace.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId, CurrentUser } from '../common/decorators/decorators';
import { CreatePolicyDto, UpdatePolicyDto } from './dto/insurance-marketplace.dto';

@ApiTags('Insurance Marketplace') @ApiBearerAuth()
@Controller('insurance-marketplace') @UseGuards(JwtAuthGuard, RolesGuard)
export class InsuranceMarketplaceController {
  constructor(private readonly svc: InsuranceMarketplaceService) {}

  @Get('providers')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'List all active insurance providers' })
  listProviders() {
    return this.svc.listProviders();
  }

  @Post('policies')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Create a new insurance policy' })
  createPolicy(
    @Body() dto: CreatePolicyDto,
    @AgencyId() agencyId: string,
  ) {
    return this.svc.createPolicy(agencyId, dto);
  }

  @Get('policies')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'List insurance policies with pagination and filtering' })
  listPolicies(@AgencyId() agencyId: string, @Query() q: any) {
    return this.svc.listPolicies(agencyId, q);
  }

  @Get('policies/stats')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Insurance policies statistics' })
  getStats(@AgencyId() agencyId: string) {
    return this.svc.getStats(agencyId);
  }

  @Get('quotes/:propertyId')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'Get insurance quotes for a property' })
  getQuotes(@Param('propertyId', ParseUUIDPipe) propertyId: string, @AgencyId() agencyId: string) {
    return this.svc.getQuotes(propertyId, agencyId);
  }

  @Get('policies/:id')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'Get a single insurance policy' })
  getPolicy(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.getPolicy(id, agencyId);
  }

  @Put('policies/:id')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Update an insurance policy' })
  updatePolicy(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePolicyDto,
    @AgencyId() agencyId: string,
  ) {
    return this.svc.updatePolicy(id, agencyId, dto);
  }

  @Delete('policies/:id')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Delete an insurance policy' })
  deletePolicy(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.deletePolicy(id, agencyId);
  }
}
