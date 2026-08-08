import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards, ParseUUIDPipe, HttpCode, DefaultValuePipe, ParseIntPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { PropertiesService } from './properties.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { CreateSavedSearchDto, CreatePropertyDto, UpdatePropertyDto, SaveVirtualTourDto } from './dto/properties.dto';

@ApiTags('Properties')
@Controller('properties') @UseGuards(JwtAuthGuard, RolesGuard)
export class PropertiesController {
  constructor(private readonly props: PropertiesService) {}

  @Get('search') @Public()
  search(@Query('regionCode') regionCode: string, @Query('currency') currency: string, @Query() q: any) {
    return this.props.search({ ...q, regionCode, currency });
  }

  @Get('saved') @ApiBearerAuth()
  getSaved(@CurrentUser('sub') uid: string, @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number) {
    return this.props.getSavedProperties(uid, page);
  }

  @Post('saved-searches') @ApiBearerAuth()
  createSavedSearch(@CurrentUser('sub') uid: string, @Body() dto: CreateSavedSearchDto) {
    return this.props.createSavedSearch(uid, dto.filters, (dto.alertFrequency ?? 'instant') as any);
  }

  @Get('saved-searches') @ApiBearerAuth()
  getSavedSearches(@CurrentUser('sub') uid: string) {
    return this.props.getSavedSearches(uid);
  }

  @Delete('saved-searches/:id') @ApiBearerAuth() @HttpCode(204)
  deleteSavedSearch(@CurrentUser('sub') uid: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.props.deleteSavedSearch(uid, id);
  }

  @Get('my') @ApiBearerAuth()
  getMy(@CurrentUser('sub') uid: string) {
    return this.props.getMyProperties(uid);
  }

  @Get(':id') @Public()
  getOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid?: string) {
    return this.props.getProperty(id, uid);
  }

  @Post() @ApiBearerAuth() @Roles('agent','property_manager','admin','super_admin','landlord')
  create(@Body() dto: CreatePropertyDto, @AgencyId() aid: string, @CurrentUser() user: any) {
    return this.props.createProperty(dto as any, aid, user);
  }

  @Patch(':id') @ApiBearerAuth() @Roles('agent','property_manager','admin','super_admin')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdatePropertyDto, @AgencyId() aid: string) { return this.props.updateProperty(id, dto as any, aid); }

  @Post(':id/publish') @ApiBearerAuth() @Roles('agent','property_manager','admin','super_admin')
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Body('portalChannels') portalChannels: string[],
    @AgencyId() aid: string,
  ) { return this.props.publishProperty(id, aid, portalChannels); }

  @Post(':id/unpublish') @ApiBearerAuth() @Roles('agent','property_manager','admin','super_admin')
  unpublish(@Param('id', ParseUUIDPipe) id: string, @Body('reason') reason: string, @AgencyId() aid: string) {
    return this.props.unpublishProperty(id, reason, aid);
  }

  @Post(':id/save') @ApiBearerAuth() @HttpCode(204)
  save(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid: string) { return this.props.saveProperty(id, uid); }

  @Delete(':id/save') @ApiBearerAuth() @HttpCode(204)
  unsave(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid: string) { return this.props.unsaveProperty(id, uid); }

  // ── Virtual Tour ──────────────────────────────────────────
  @Get(':id/virtual-tour') @Public()
  getVirtualTour(@Param('id', ParseUUIDPipe) id: string) {
    return this.props.getVirtualTour(id);
  }

  @Post(':id/virtual-tour') @ApiBearerAuth() @Roles('agent','property_manager', 'admin', 'super_admin')
  saveVirtualTour(
    @Param('id', ParseUUIDPipe) id:  string,
    @Body()                    dto: SaveVirtualTourDto,
    @AgencyId()                aid:  string,
  ) {
    return this.props.saveVirtualTour(id, dto, aid);
  }

  @Delete(':id/virtual-tour') @ApiBearerAuth() @Roles('agent','property_manager', 'admin', 'super_admin') @HttpCode(204)
  deleteVirtualTour(@Param('id', ParseUUIDPipe) id: string, @AgencyId() aid: string) {
    return this.props.deleteVirtualTour(id, aid);
  }
}
