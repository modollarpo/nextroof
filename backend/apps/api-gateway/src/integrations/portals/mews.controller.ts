import { Controller, Get, Post, Query, Body, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { MewsService } from './mews.service';

@ApiTags('Mews Integration') @ApiBearerAuth()
@Controller('mews') @UseGuards(JwtAuthGuard, RolesGuard)
export class MewsController {
  constructor(private readonly mews: MewsService) {}

  private getCredentials(req: any) {
    const clientToken = req.user?.mewsClientToken || process.env.MEWS_CLIENT_TOKEN;
    const accessToken = req.user?.mewsAccessToken || process.env.MEWS_ACCESS_TOKEN;
    return { clientToken, accessToken };
  }

  @Get('configuration')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Get Mews enterprise configuration' })
  getConfiguration(@Req() req: any) {
    const { clientToken, accessToken } = this.getCredentials(req);
    return this.mews.getConfiguration(clientToken, accessToken);
  }

  @Get('resources')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'List Mews resources (rooms/spaces)' })
  getResources(@Req() req: any) {
    const { clientToken, accessToken } = this.getCredentials(req);
    return this.mews.getResources(clientToken, accessToken);
  }

  @Get('services')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'List Mews services' })
  getServices(@Req() req: any) {
    const { clientToken, accessToken } = this.getCredentials(req);
    return this.mews.getServices(clientToken, accessToken);
  }

  @Get('rates')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'List Mews rates' })
  getRates(@Req() req: any) {
    const { clientToken, accessToken } = this.getCredentials(req);
    return this.mews.getRates(clientToken, accessToken);
  }

  @Get('reservations')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'List Mews reservations' })
  getReservations(
    @Req() req: any,
    @Query('states') states?: string,
  ) {
    const { clientToken, accessToken } = this.getCredentials(req);
    const stateArray = states ? states.split(',') : undefined;
    return this.mews.getReservations(clientToken, accessToken, stateArray);
  }

  @Get('customers')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'List Mews customers' })
  getCustomers(@Req() req: any) {
    const { clientToken, accessToken } = this.getCredentials(req);
    return this.mews.getCustomers(clientToken, accessToken);
  }

  @Get('resource-categories')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'List Mews resource categories' })
  getResourceCategories(@Req() req: any) {
    const { clientToken, accessToken } = this.getCredentials(req);
    return this.mews.getResourceCategories(clientToken, accessToken);
  }

  @Get('resource-features')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'List Mews resource features' })
  getResourceFeatures(@Req() req: any) {
    const { clientToken, accessToken } = this.getCredentials(req);
    return this.mews.getResourceFeatures(clientToken, accessToken);
  }

  @Get('occupancy')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Get resource occupancy state' })
  getOccupancy(
    @Req() req: any,
    @Query('resourceIds') resourceIds: string,
    @Query('start') start: string,
    @Query('end') end: string,
  ) {
    const { clientToken, accessToken } = this.getCredentials(req);
    const ids = resourceIds ? resourceIds.split(',') : [];
    return this.mews.getResourceOccupancy(clientToken, accessToken, ids, start, end);
  }

  @Post('sync/resources')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Sync Mews resources to local NextRoof properties' })
  syncResources(@Req() req: any) {
    const { clientToken, accessToken } = this.getCredentials(req);
    return this.mews.syncListingsToLocal(clientToken, accessToken);
  }
}
