import { Controller, Get, Post, Body, Param, Query, UseGuards, ParseUUIDPipe, DefaultValuePipe, ParseIntPipe, Inject } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Public } from '../common/decorators/public.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { AiUsage } from '../common/decorators/ai-usage.decorator';
import { GenerateDescriptionDto, GenerateEmailDto, ScreenTenantDto, InvestorAnalyticsDto, PostcodeAvmDto } from './dto/kiki.dto';

@ApiTags('Kiki AI') @ApiBearerAuth()
@Controller('kiki') @UseGuards(JwtAuthGuard, RolesGuard)
export class KikiController {
  constructor(@Inject('KIKI_SERVICE') private readonly kikiClient: ClientProxy) {}

  @Get('valuation/:id') @Roles('agent','property_manager','admin','super_admin','landlord')
  valuate(@Param('id', ParseUUIDPipe) id: string) { 
    return firstValueFrom(this.kikiClient.send({ cmd: 'kiki.valuate' }, id)); 
  }

  @Get('lead/:id/score') @Roles('agent','property_manager','admin','super_admin')
  scoreLead(@Param('id', ParseUUIDPipe) id: string) { 
    return firstValueFrom(this.kikiClient.send({ cmd: 'kiki.scoreLead' }, id)); 
  }

  @Get('tenancy/:id/arrears') @Roles('agent','property_manager','admin','super_admin','landlord')
  arrears(@Param('id', ParseUUIDPipe) id: string) { 
    return firstValueFrom(this.kikiClient.send({ cmd: 'kiki.predictArrears' }, id)); 
  }

  @Get('fraud/:entityType/:entityId') @Roles('admin','super_admin')
  fraud(@Param('entityType') entityType: string, @Param('entityId') entityId: string) { 
    return firstValueFrom(this.kikiClient.send({ cmd: 'kiki.assessFraud' }, { entityType, entityId })); 
  }

  @Post('content/description') @Roles('agent','property_manager','admin','super_admin') @AiUsage({ rateLimitPerMinute: 5, dailySpendCap: 3.00 })
  description(@Body() dto: GenerateDescriptionDto) { 
    return firstValueFrom(this.kikiClient.send({ cmd: 'kiki.generatePropertyDescription' }, dto)); 
  }

  @Post('content/email') @Roles('agent','property_manager','admin','super_admin') @AiUsage({ rateLimitPerMinute: 5, dailySpendCap: 3.00 })
  email(@Body() dto: GenerateEmailDto) { 
    return firstValueFrom(this.kikiClient.send({ cmd: 'kiki.generateEmail' }, dto)); 
  }

  @Get('dynamic-price/:id') @Roles('agent','property_manager','admin','super_admin')
  dynamicPrice(@Param('id', ParseUUIDPipe) id: string) { 
    return firstValueFrom(this.kikiClient.send({ cmd: 'kiki.computeDynamicPrice' }, id)); 
  }

  @Get('fraud/alerts') @Roles('agent','property_manager','admin','super_admin','landlord')
  fraudAlerts(
    @Query('status') status: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
    @AgencyId() agencyId: string,
  ) {
    return firstValueFrom(this.kikiClient.send({ cmd: 'kiki.getFraudAlerts' }, { agencyId, status, page, limit }));
  }

  @Get('analytics') @Roles('agent','property_manager','admin','super_admin','landlord','accountant','investor','developer')
  analytics(@AgencyId() agencyId: string) {
    return firstValueFrom(this.kikiClient.send({ cmd: 'kiki.getDashboardAnalytics' }, agencyId));
  }

  @Get('listing/intelligence/:id') @Public()
  listingIntelligence(@Param('id', ParseUUIDPipe) id: string) {
    return firstValueFrom(this.kikiClient.send({ cmd: 'kiki.analyseListingIntelligence' }, id));
  }

  @Post('tenant/screen') @Roles('agent','property_manager','admin','super_admin') @AiUsage({ rateLimitPerMinute: 5, dailySpendCap: 5.00 })
  screenTenant(@Body() dto: ScreenTenantDto, @AgencyId() agencyId: string) {
    return firstValueFrom(this.kikiClient.send({ cmd: 'kiki.screenTenant' }, { ...dto, agencyId }));
  }

  @Get('contracts/audit') @Roles('agent','property_manager','admin','super_admin')
  contractAudit(@AgencyId() agencyId: string) {
    return firstValueFrom(this.kikiClient.send({ cmd: 'kiki.auditContractLifecycle' }, agencyId));
  }

  @Get('developer/inventory/:projectId') @Roles('agent','property_manager','admin','super_admin','developer')
  developerInventory(@Param('projectId', ParseUUIDPipe) projectId: string) {
    return firstValueFrom(this.kikiClient.send({ cmd: 'kiki.analyseProjectInventory' }, projectId));
  }

  @Post('investor/analytics') @Roles('agent','property_manager','admin','super_admin','landlord','buyer','investor')
  investorAnalytics(@Body() dto: InvestorAnalyticsDto, @AgencyId() agencyId: string) {
    return firstValueFrom(this.kikiClient.send({ cmd: 'kiki.computeInvestorAnalytics' }, { ...dto, agencyId }));
  }

  @Post('avm') @Roles('agent','property_manager','admin','super_admin','landlord','tenant','buyer','investor','developer','contractor') @AiUsage({ rateLimitPerMinute: 10, dailySpendCap: 5.00 })
  postcodeAvm(@Body() dto: PostcodeAvmDto) {
    return firstValueFrom(this.kikiClient.send({ cmd: 'kiki.postcodeAvm' }, dto));
  }
}
